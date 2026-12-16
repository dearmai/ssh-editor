use crate::config::{AuthMethod, ConnectionProfile};
use crate::error::{AppError, AppResult};
use crate::ssh::proxy;
use crate::ssh::shell_fs::{self, StatTool};
use dashmap::DashMap;
use russh::client;
use russh::client::{AuthResult, Msg};
use russh::Channel;
use russh_sftp::client::SftpSession;
use std::sync::Arc;
use tokio::sync::{Mutex, Semaphore};

pub struct SshClientHandler;

impl client::Handler for SshClientHandler {
    type Error = russh::Error;

    async fn check_server_key(
        &mut self,
        _server_public_key: &ssh_key::PublicKey,
    ) -> Result<bool, Self::Error> {
        Ok(true)
    }
}

/// 분리 모드에서 동시에 진행할 추가 연결의 로그인 수 (sshd MaxStartups·보안 프로그램 차단 방지)
const MAX_PARALLEL_LOGINS: usize = 3;

/// 인증까지 마친 SSH 연결 (점프 호스트 터널 포함). 버리면 연결도 닫힌다.
struct Transport {
    handle: client::Handle<SshClientHandler>,
    jumps: Vec<client::Handle<SshClientHandler>>,
}

/// 세션 채널. 분리 모드에서는 채널 전용 SSH 연결을 함께 소유해, 채널을 버리면 그 연결도 닫힌다.
pub struct SessionChannel {
    channel: Channel<Msg>,
    _transport: Option<Transport>,
}

impl std::ops::Deref for SessionChannel {
    type Target = Channel<Msg>;
    fn deref(&self) -> &Self::Target {
        &self.channel
    }
}

impl std::ops::DerefMut for SessionChannel {
    fn deref_mut(&mut self) -> &mut Self::Target {
        &mut self.channel
    }
}

/// 분리 모드에서 한 번만 조회해 두는 서버 시각 정보
#[derive(Clone, Copy)]
pub struct ServerClock {
    /// 서버 시각 - 로컬 시각 (초)
    offset_secs: i64,
    tz_offset_minutes: i32,
}

pub struct SshSession {
    pub id: String,
    pub profile: ConnectionProfile,
    /// 기본 연결. 분리 모드에서는 SFTP 채널 전용이므로 여기서 채널을 직접 열지 말고 `open_channel`을 쓴다.
    pub handle: Mutex<client::Handle<SshClientHandler>>,
    /// None이면 SFTP 서브시스템을 쓸 수 없는 서버 — 파일 작업은 셸 대체 경로(`shell_fs`) 사용
    pub sftp: Mutex<Option<SftpSession>>,
    /// 셸 대체 경로의 파일 정보 조회 수단 (SFTP 사용 시 의미 없음)
    pub stat_tool: Mutex<StatTool>,
    /// 점프 호스트 핸들 — 최종 세션의 터널이 살아 있도록 보관만 한다
    pub jumps: Mutex<Vec<client::Handle<SshClientHandler>>>,
    /// 분리 모드: 추가 연결의 동시 로그인 제한
    login_gate: Semaphore,
    /// 분리 모드: 서버 시각 캐시. 조회에 실패하면 `Some(None)` — 재접속 전까지 다시 시도하지 않는다.
    clock: Mutex<Option<Option<ServerClock>>>,
}

impl SshSession {
    /// SFTP 전용 서버에서 셸/명령 실행이 필요한 기능을 막는다.
    pub fn ensure_shell_allowed(&self, feature: &str) -> AppResult<()> {
        if self.profile.sftp_only {
            return Err(AppError::Other(format!(
                "SFTP 전용 서버에서는 {feature} 기능을 사용할 수 없습니다"
            )));
        }
        Ok(())
    }

    /// 셸·명령 실행용 세션 채널을 연다.
    /// 분리 모드에서는 기존 연결에 채널을 추가하지 않고 새 SSH 연결을 만들어 그 위에 연다.
    /// 기본 모드의 핸들 락은 채널 열기까지만 잡아, 긴 명령이 다른 요청을 막지 않게 한다.
    pub async fn open_channel(&self) -> AppResult<SessionChannel> {
        if !self.profile.separate_sessions {
            let handle = self.handle.lock().await;
            let channel = handle.channel_open_session().await?;
            return Ok(SessionChannel { channel, _transport: None });
        }
        let _permit = self
            .login_gate
            .acquire()
            .await
            .map_err(|e| AppError::Other(e.to_string()))?;
        let open = async {
            let transport = connect_transport(&self.profile).await?;
            let channel = transport.handle.channel_open_session().await?;
            Ok::<_, AppError>(SessionChannel { channel, _transport: Some(transport) })
        };
        tokio::time::timeout(std::time::Duration::from_secs(20), open)
            .await
            .map_err(|_| AppError::Other("별도 SSH 연결 시간 초과 (20초)".to_string()))?
            .map_err(|e| AppError::Other(format!("별도 SSH 연결 실패: {e}")))
    }

    /// 채널을 열지 않고 SSH keepalive 왕복으로 기본 연결이 살아 있는지 확인한다.
    async fn ping_transport(&self) -> AppResult<()> {
        let handle = self.handle.lock().await;
        handle.send_ping().await?;
        // send_ping은 응답 대기 중 연결이 끊겨도 Ok를 반환하므로 상태를 다시 본다.
        if handle.is_closed() {
            return Err(AppError::Other("SSH 연결이 끊어짐".to_string()));
        }
        Ok(())
    }
}

pub struct SshConnectionPool {
    pub sessions: DashMap<String, Arc<SshSession>>,
}

impl SshConnectionPool {
    pub fn new() -> Self {
        Self {
            sessions: DashMap::new(),
        }
    }

    pub fn get(&self, id: &str) -> AppResult<Arc<SshSession>> {
        self.sessions
            .get(id)
            .map(|r| r.value().clone())
            .ok_or_else(|| AppError::ConnectionNotFound { id: id.to_string() })
    }
}

async fn try_publickey_auth(
    handle: &mut client::Handle<SshClientHandler>,
    username: &str,
    key_path: &std::path::Path,
) -> AppResult<bool> {
    let key = russh::keys::load_secret_key(key_path, None)
        .map_err(|e| AppError::Config(format!("키 로드 실패 {:?}: {}", key_path, e)))?;
    let key_with_hash = russh::keys::PrivateKeyWithHashAlg::new(Arc::new(key), None);
    let result = handle
        .authenticate_publickey(username, key_with_hash)
        .await?;
    Ok(matches!(result, AuthResult::Success))
}

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PingInfo {
    /// 서버 UTC epoch (초)
    pub epoch: i64,
    /// 서버 타임존 오프셋 (분)
    pub tz_offset_minutes: i32,
    /// 왕복 지연 (ms)
    pub ping_ms: u64,
}

/// SSH exec로 `date`를 실행해 서버 시각과 왕복 지연(ping)을 측정한다.
/// 끊긴 연결에서 핸들 락이 영원히 잡히는 것을 막기 위해 내부 타임아웃을 둔다.
pub async fn ping_server(session: &SshSession) -> AppResult<PingInfo> {
    // SFTP 전용 서버는 exec가 막혀 있어(또는 sftp-server가 떠서) 응답 없이 대기만 한다.
    session.ensure_shell_allowed("서버 시각 조회")?;
    if session.profile.separate_sessions {
        return ping_separate(session).await;
    }
    tokio::time::timeout(
        std::time::Duration::from_secs(8),
        ping_server_inner(session),
    )
    .await
    .map_err(|_| AppError::Other("ping 시간 초과 (8초)".to_string()))?
}

/// `%s`(epoch)·`%z`는 GNU/BSD 확장이라 AIX 등 POSIX `date`에서 동작하지 않는다.
/// POSIX 필드만 사용해 UTC 시각과 로컬 시각을 함께 받고, 차이로 타임존 오프셋을 계산한다.
const PING_DATE_CMD: &str = "date -u '+%Y %m %d %H %M %S'; date '+%Y %m %d %H %M %S'";

fn local_epoch() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

/// 분리 모드 ping. 몇 초마다 호출되므로 매번 로그인하지 않도록 서버 시각은 접속당 한 번만 조회하고,
/// 왕복 지연은 기본 연결의 keepalive로 측정한다.
async fn ping_separate(session: &SshSession) -> AppResult<PingInfo> {
    let clock = {
        let mut cached = session.clock.lock().await;
        match *cached {
            Some(clock) => clock,
            None => {
                let query = tokio::time::timeout(
                    std::time::Duration::from_secs(30),
                    ping_server_inner(session),
                );
                let clock = match query.await {
                    Ok(Ok(info)) => Some(ServerClock {
                        offset_secs: info.epoch - local_epoch(),
                        tz_offset_minutes: info.tz_offset_minutes,
                    }),
                    _ => None,
                };
                *cached = Some(clock);
                clock
            }
        }
    }
    .ok_or_else(|| AppError::Other("서버 시각을 조회할 수 없습니다".to_string()))?;

    let start = std::time::Instant::now();
    tokio::time::timeout(std::time::Duration::from_secs(8), session.ping_transport())
        .await
        .map_err(|_| AppError::Other("ping 시간 초과 (8초)".to_string()))??;
    Ok(PingInfo {
        epoch: local_epoch() + clock.offset_secs,
        tz_offset_minutes: clock.tz_offset_minutes,
        ping_ms: start.elapsed().as_millis() as u64,
    })
}

async fn ping_server_inner(session: &SshSession) -> AppResult<PingInfo> {
    use russh::ChannelMsg;

    let start = std::time::Instant::now();
    let mut channel = session.open_channel().await?;
    channel.exec(true, PING_DATE_CMD).await?;

    let mut out: Vec<u8> = Vec::new();
    loop {
        match channel.wait().await {
            Some(ChannelMsg::Data { data }) => out.extend_from_slice(&data),
            Some(ChannelMsg::Eof) | Some(ChannelMsg::Close) => break,
            None => return Err(AppError::Other("ping 채널이 끊어짐".to_string())),
            _ => {}
        }
    }
    let ping_ms = start.elapsed().as_millis() as u64;

    let text = String::from_utf8_lossy(&out);
    let (epoch, tz_offset_minutes) = parse_date_output(&text)
        .ok_or_else(|| AppError::Other(format!("date 출력 파싱 실패: {:?}", text.trim())))?;

    Ok(PingInfo {
        epoch,
        tz_offset_minutes,
        ping_ms,
    })
}

/// 세션 생존 여부만 확인한다. 명령 출력 형식과 무관하게 exec 채널이 왕복하면 살아 있는 것으로 본다.
/// (서버 시각 파싱 실패 같은 호환성 문제를 연결 끊김으로 오판하지 않기 위함)
pub async fn check_alive(session: &SshSession) -> bool {
    use russh::ChannelMsg;

    if session.profile.separate_sessions {
        return matches!(
            tokio::time::timeout(std::time::Duration::from_secs(5), session.ping_transport()).await,
            Ok(Ok(()))
        );
    }

    if session.profile.sftp_only {
        // SFTP 전용: exec 대신 SFTP 요청 왕복으로 확인
        let probe = async {
            let guard = session.sftp.lock().await;
            guard.as_ref()?.canonicalize(".").await.ok()
        };
        return matches!(
            tokio::time::timeout(std::time::Duration::from_secs(5), probe).await,
            Ok(Some(_))
        );
    }

    let probe = async {
        let mut channel = session.open_channel().await.ok()?;
        channel.exec(true, "exit 0").await.ok()?;
        loop {
            match channel.wait().await {
                Some(
                    ChannelMsg::Success
                    | ChannelMsg::Failure
                    | ChannelMsg::ExitStatus { .. }
                    | ChannelMsg::Eof
                    | ChannelMsg::Close,
                ) => return Some(()),
                None => return None,
                _ => {}
            }
        }
    };
    matches!(
        tokio::time::timeout(std::time::Duration::from_secs(5), probe).await,
        Ok(Some(()))
    )
}

/// "YYYY MM DD HH MM SS" 두 줄(UTC, 로컬) → (UTC epoch, 타임존 오프셋 분)
fn parse_date_output(text: &str) -> Option<(i64, i32)> {
    let mut lines = text.lines().map(str::trim).filter(|l| !l.is_empty());
    let utc = parse_civil_seconds(lines.next()?)?;
    let local = lines.next().and_then(parse_civil_seconds).unwrap_or(utc);
    // 두 date 호출 사이 초 경계를 넘을 수 있으므로 15분 단위로 반올림
    let diff_min = (local - utc) as f64 / 60.0;
    let offset = ((diff_min / 15.0).round() * 15.0) as i32;
    Some((utc, offset))
}

/// "YYYY MM DD HH MM SS" → 1970-01-01 기준 초 (타임존 해석 없이 달력 그대로)
fn parse_civil_seconds(line: &str) -> Option<i64> {
    let f: Vec<i64> = line
        .split_whitespace()
        .map(|s| s.parse::<i64>().ok())
        .collect::<Option<_>>()?;
    let [y, mo, d, h, mi, s] = f[..] else { return None };
    if !(1..=12).contains(&mo) || !(1..=31).contains(&d) {
        return None;
    }
    // Howard Hinnant의 days_from_civil
    let y = if mo <= 2 { y - 1 } else { y };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let mp = (mo + 9) % 12;
    let doy = (153 * mp + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    let days = era * 146097 + doe - 719468;
    Some(days * 86400 + h * 3600 + mi * 60 + s)
}

/// 원격에서 명령을 실행하고 stdout(문자열)과 종료 코드를 반환
pub async fn run_command(session: &SshSession, cmd: &str) -> AppResult<(Vec<u8>, i32)> {
    use russh::ChannelMsg;

    // SFTP 전용 서버에서는 exec가 응답 없이 대기만 할 수 있어 즉시 실패시킨다.
    session.ensure_shell_allowed("원격 명령 실행이 필요한")?;

    let mut channel = session.open_channel().await?;
    channel.exec(true, cmd).await?;

    let mut out: Vec<u8> = Vec::new();
    let mut code: i32 = 0;
    loop {
        match channel.wait().await {
            Some(ChannelMsg::Data { data }) => out.extend_from_slice(&data),
            Some(ChannelMsg::ExitStatus { exit_status }) => code = exit_status as i32,
            Some(ChannelMsg::Eof) | Some(ChannelMsg::Close) | None => break,
            _ => {}
        }
    }
    Ok((out, code))
}

/// 셸 인용 (작은따옴표로 감싸고 내부 ' 는 '\'' 로 이스케이프)
pub fn shell_quote(s: &str) -> String {
    let mut q = String::with_capacity(s.len() + 2);
    q.push('\'');
    for ch in s.chars() {
        if ch == '\'' {
            q.push_str("'\\''");
        } else {
            q.push(ch);
        }
    }
    q.push('\'');
    q
}

pub async fn ssh_connect_inner(profile: ConnectionProfile) -> AppResult<Arc<SshSession>> {
    tokio::time::timeout(
        std::time::Duration::from_secs(30),
        ssh_connect_impl(profile),
    )
    .await
    .map_err(|_| AppError::Other("SSH 연결 시간 초과 (30초)".to_string()))?
}

async fn ssh_connect_impl(profile: ConnectionProfile) -> AppResult<Arc<SshSession>> {
    let (handle, files, jumps) = establish(&profile).await?;
    let id = uuid::Uuid::new_v4().to_string();
    let session = Arc::new(SshSession {
        id,
        profile,
        handle: Mutex::new(handle),
        sftp: Mutex::new(files.sftp),
        stat_tool: Mutex::new(files.stat_tool),
        jumps: Mutex::new(jumps),
        login_gate: Semaphore::new(MAX_PARALLEL_LOGINS),
        clock: Mutex::new(None),
    });
    Ok(session)
}

/// 접속 경로상의 한 SSH 홉 (점프 호스트 또는 최종 대상)
struct Hop<'a> {
    hostname: &'a str,
    port: u16,
    username: &'a str,
    auth: &'a AuthMethod,
}

/// 접속 시 판정한 파일 접근 방식
struct FileAccess {
    sftp: Option<SftpSession>,
    stat_tool: StatTool,
}

type Established = (
    client::Handle<SshClientHandler>,
    FileAccess,
    Vec<client::Handle<SshClientHandler>>,
);

/// SFTP 서브시스템 열기. 거부 응답을 직접 확인해 막힌 서버에서 오래 기다리지 않는다.
async fn open_sftp(handle: &client::Handle<SshClientHandler>) -> Result<SftpSession, String> {
    use russh::ChannelMsg;

    let init = async {
        let mut channel = handle.channel_open_session().await.map_err(|e| e.to_string())?;
        channel
            .request_subsystem(true, "sftp")
            .await
            .map_err(|e| e.to_string())?;
        loop {
            match channel.wait().await {
                Some(ChannelMsg::Success) => break,
                Some(ChannelMsg::Failure) => return Err("서버가 sftp 서브시스템을 거부함".to_string()),
                Some(ChannelMsg::Eof | ChannelMsg::Close) | None => {
                    return Err("sftp 채널이 닫힘".to_string())
                }
                _ => {}
            }
        }
        SftpSession::new(channel.into_stream())
            .await
            .map_err(|e| e.to_string())
    };
    tokio::time::timeout(std::time::Duration::from_secs(10), init)
        .await
        .map_err(|_| "SFTP 초기화 시간 초과 (10초)".to_string())?
}

/// SFTP → 셸 대체 경로 순으로 파일 접근 수단을 판정한다. 둘 다 안 되면 접속 실패.
/// SFTP 전용 서버는 셸 대체 경로를 시도하지 않는다 (명령 실행이 막혀 있어 대기만 길어짐).
async fn detect_file_access(
    handle: &client::Handle<SshClientHandler>,
    profile: &ConnectionProfile,
) -> AppResult<FileAccess> {
    let sftp_err = match open_sftp(handle).await {
        Ok(sftp) => return Ok(FileAccess { sftp: Some(sftp), stat_tool: StatTool::Gnu }),
        Err(e) => e,
    };
    if profile.sftp_only {
        return Err(AppError::Other(format!(
            "SFTP 전용 서버로 설정되어 있으나 SFTP를 사용할 수 없습니다: {}",
            sftp_err
        )));
    }
    // 분리 모드에서는 SFTP 시도로 이미 채널을 쓴 연결을 재사용하지 않는다.
    let probed = if profile.separate_sessions {
        match connect_transport(profile).await {
            Ok(transport) => shell_fs::probe(&transport.handle).await,
            Err(e) => Err(format!("별도 SSH 연결 실패: {e}")),
        }
    } else {
        shell_fs::probe(handle).await
    };
    match probed {
        Ok(stat_tool) => Ok(FileAccess { sftp: None, stat_tool }),
        Err(shell_err) => Err(AppError::Other(format!(
            "원격 파일 접근 불가 — SFTP: {} / 셸 대체 경로: {}",
            sftp_err, shell_err
        ))),
    }
}

/// 프로필로 새 SSH 핸들과 SFTP 세션을 생성한다 (프록시·점프 호스트 경유 + 인증 + SFTP 초기화).
/// 최초 접속과 재접속에서 공통으로 사용한다. 점프 호스트 핸들은 터널 유지를 위해 함께 반환한다.
async fn establish(profile: &ConnectionProfile) -> AppResult<Established> {
    let Transport { handle, jumps } = connect_transport(profile).await?;
    let files = detect_file_access(&handle, profile).await?;
    Ok((handle, files, jumps))
}

/// 프록시·점프 호스트를 거쳐 대상 서버에 접속하고 인증까지 마친다 (채널은 열지 않음).
async fn connect_transport(profile: &ConnectionProfile) -> AppResult<Transport> {
    let mut config = client::Config::default();
    // 유휴 연결(서버 다운/슬립 후 복귀 등)을 능동적으로 감지하기 위한 keepalive.
    // 응답 없는 keepalive가 누적되면 러스시 이벤트 루프가 종료되어 채널 작업이 빠르게 실패한다.
    config.keepalive_interval = Some(std::time::Duration::from_secs(15));
    config.keepalive_max = 3;
    let config = Arc::new(config);

    let hops: Vec<Hop> = profile
        .jump_hosts
        .iter()
        .map(|j| Hop {
            hostname: &j.hostname,
            port: j.port,
            username: &j.username,
            auth: &j.auth,
        })
        .chain(std::iter::once(Hop {
            hostname: &profile.hostname,
            port: profile.port,
            username: &profile.username,
            auth: &profile.auth,
        }))
        .collect();

    // 첫 홉은 (프록시를 경유한) TCP, 이후 홉은 이전 홉의 direct-tcpip 채널 위에서 접속
    let first = &hops[0];
    let stream = proxy::open_stream(profile.proxy.as_ref(), first.hostname, first.port).await?;
    let mut handle = client::connect_stream(config.clone(), stream, SshClientHandler).await?;
    authenticate(&mut handle, first).await?;

    let mut jumps = Vec::new();
    for hop in &hops[1..] {
        let channel = handle
            .channel_open_direct_tcpip(hop.hostname, hop.port as u32, "127.0.0.1", 0)
            .await
            .map_err(|e| {
                AppError::Other(format!(
                    "점프 호스트에서 {}:{} 터널 생성 실패: {}",
                    hop.hostname, hop.port, e
                ))
            })?;
        let mut next =
            client::connect_stream(config.clone(), channel.into_stream(), SshClientHandler)
                .await?;
        authenticate(&mut next, hop).await?;
        jumps.push(std::mem::replace(&mut handle, next));
    }

    Ok(Transport { handle, jumps })
}

async fn authenticate(handle: &mut client::Handle<SshClientHandler>, hop: &Hop<'_>) -> AppResult<()> {
    // username이 비어있으면 현재 OS 사용자 사용
    let username = if hop.username.is_empty() {
        std::env::var("USER")
            .or_else(|_| std::env::var("LOGNAME"))
            .or_else(|_| std::env::var("USERNAME"))
            .unwrap_or_else(|_| "root".to_string())
    } else {
        hop.username.to_string()
    };

    let authenticated = match hop.auth {
        AuthMethod::Password { password } => {
            let result = handle.authenticate_password(&username, password).await?;
            matches!(result, AuthResult::Success)
        }
        AuthMethod::PublicKey { identity_file } => {
            try_publickey_auth(handle, &username, std::path::Path::new(identity_file)).await?
        }
        AuthMethod::Agent => {
            // SSH 에이전트 미지원 → 기본 키 파일들을 순서대로 시도
            let home = dirs::home_dir()
                .ok_or_else(|| AppError::Config("홈 디렉토리를 찾을 수 없습니다".to_string()))?;
            let default_keys = [
                "id_ed25519",
                "id_ecdsa",
                "id_rsa",
                "id_ecdsa_sk",
                "id_ed25519_sk",
            ];
            let mut ok = false;
            for key_name in &default_keys {
                let key_path = home.join(".ssh").join(key_name);
                if !key_path.exists() {
                    continue;
                }
                if let Ok(true) = try_publickey_auth(handle, &username, &key_path).await {
                    ok = true;
                    break;
                }
            }
            ok
        }
    };

    if !authenticated {
        return Err(AppError::AuthFailed(format!(
            "{}@{} 인증 실패",
            username, hop.hostname
        )));
    }
    Ok(())
}

/// 기존 세션을 동일한 sessionId로 재접속한다 (핸들/SFTP를 새 연결로 교체).
/// sessionId가 그대로이므로 에디터 탭·파일트리 등 프론트의 connectionId 참조가 유지된다.
pub async fn reconnect_session(session: &SshSession) -> AppResult<()> {
    let (handle, files, jumps) = tokio::time::timeout(
        std::time::Duration::from_secs(20),
        establish(&session.profile),
    )
    .await
    .map_err(|_| AppError::Other("재접속 시간 초과 (20초)".to_string()))??;

    *session.handle.lock().await = handle;
    *session.sftp.lock().await = files.sftp;
    *session.stat_tool.lock().await = files.stat_tool;
    *session.jumps.lock().await = jumps;
    *session.clock.lock().await = None;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_posix_date_output_with_offset() {
        // 2024-01-02 03:04:05 UTC, 로컬 +09:00
        let (epoch, tz) = parse_date_output("2024 01 02 03 04 05\n2024 01 02 12 04 05\n").unwrap();
        assert_eq!(epoch, 1_704_164_645);
        assert_eq!(tz, 540);
    }

    #[test]
    fn tolerates_second_boundary_and_negative_offset() {
        // 두 호출 사이 1초가 지나도 -05:30 으로 반올림
        let (_, tz) = parse_date_output("2024 03 01 00 00 59\n2024 02 29 18 31 00\n").unwrap();
        assert_eq!(tz, -330);
    }

    #[test]
    fn falls_back_to_utc_when_local_line_missing() {
        let (epoch, tz) = parse_date_output("1970 01 01 00 00 10").unwrap();
        assert_eq!((epoch, tz), (10, 0));
    }

    #[test]
    fn rejects_unsupported_format_output() {
        assert!(parse_date_output("%s|+0900").is_none());
        assert!(parse_date_output("").is_none());
    }
}
