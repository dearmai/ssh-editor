use crate::error::{AppError, AppResult};
use crate::ssh::connection::check_alive;
use crate::ssh::SshConnectionPool;
use base64::{engine::general_purpose::STANDARD as BASE64, Engine};
use dashmap::DashMap;
use russh::client::Msg;
use russh::{Channel, ChannelMsg};
use serde::Serialize;
use std::sync::Arc;
use tauri::{AppHandle, Emitter};
use tokio::sync::mpsc::{self, UnboundedSender};

/// PTY 채널 태스크로 보내는 명령. 채널 자체는 태스크가 소유하므로 명령으로 전달한다.
pub enum PtyCommand {
    /// stdin 바이트 전송
    Data(Vec<u8>),
    /// 창 크기 변경 (window-change 요청)
    Resize { cols: u32, rows: u32 },
}

/// PTY 채널로 명령을 보내는 핸들. 세션 id는 `TerminalPool.sessions`의 키가 대신한다.
pub struct TerminalSession {
    pub cmd_tx: UnboundedSender<PtyCommand>,
}

pub struct TerminalPool {
    pub sessions: Arc<DashMap<String, TerminalSession>>,
}

impl TerminalPool {
    pub fn new() -> Self {
        Self {
            sessions: Arc::new(DashMap::new()),
        }
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct TerminalDataEvent {
    terminal_id: String,
    data: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct TerminalExitEvent {
    terminal_id: String,
    /// 원격 셸 종료 코드 (서버가 보낸 경우)
    exit_status: Option<u32>,
    /// 시그널로 종료된 경우 시그널 이름
    exit_signal: Option<String>,
    /// 종료 직전까지의 출력 끝부분 (진단용, 손실 허용 UTF-8)
    output_tail: String,
}

/// 진단용으로 보관하는 마지막 출력 바이트 수
const OUTPUT_TAIL_BYTES: usize = 2048;

fn push_tail(tail: &mut Vec<u8>, data: &[u8]) {
    tail.extend_from_slice(data);
    if tail.len() > OUTPUT_TAIL_BYTES {
        tail.drain(..tail.len() - OUTPUT_TAIL_BYTES);
    }
}

/// want_reply 요청의 응답을 기다린다. 서버가 거부하거나 채널을 닫으면 원인을 담은 에러.
async fn wait_reply(
    channel: &mut Channel<Msg>,
    what: &str,
    early: &mut Vec<u8>,
) -> AppResult<()> {
    let wait = async {
        let mut status: Option<u32> = None;
        loop {
            match channel.wait().await {
                Some(ChannelMsg::Success) => return Ok(()),
                Some(ChannelMsg::Failure) => {
                    return Err(format!("서버가 {what} 요청을 거부했습니다"))
                }
                Some(ChannelMsg::Data { data }) | Some(ChannelMsg::ExtendedData { data, .. }) => {
                    push_tail(early, &data)
                }
                Some(ChannelMsg::ExitStatus { exit_status }) => status = Some(exit_status),
                Some(ChannelMsg::Close) | None => {
                    let code = status.map(|c| format!(" (종료 코드 {c})")).unwrap_or_default();
                    let out = String::from_utf8_lossy(early);
                    let out = out.trim();
                    return Err(if out.is_empty() {
                        format!("{what} 요청 중 채널이 닫혔습니다{code}")
                    } else {
                        format!("{what} 요청 중 채널이 닫혔습니다{code}: {out}")
                    });
                }
                _ => {}
            }
        }
    };
    tokio::time::timeout(std::time::Duration::from_secs(15), wait)
        .await
        .map_err(|_| AppError::Other(format!("{what} 요청 응답 시간 초과 (15초)")))?
        .map_err(AppError::Other)
}

pub async fn create_terminal(
    app: AppHandle,
    pool: &SshConnectionPool,
    terminal_pool: &TerminalPool,
    connection_id: &str,
    cols: u32,
    rows: u32,
) -> AppResult<String> {
    let session = pool.get(connection_id)?;
    session.ensure_shell_allowed("터미널")?;
    let terminal_id = uuid::Uuid::new_v4().to_string();

    let mut channel = session.open_channel().await?;
    // 전용 연결을 쓰는 터미널이 혼자 끊겼는지 판별할 때만 쓴다. 세션 수명은 늘리지 않는다.
    let separate = session.profile.separate_sessions.then(|| Arc::downgrade(&session));
    // 응답을 확인해 PTY/셸 거부를 "시작 직후 종료"가 아닌 명확한 에러로 보고한다.
    let mut early: Vec<u8> = Vec::new();
    channel
        .request_pty(true, "xterm-256color", cols, rows, 0, 0, &[])
        .await?;
    wait_reply(&mut channel, "PTY 할당", &mut early).await?;
    channel.request_shell(true).await?;
    wait_reply(&mut channel, "셸 시작", &mut early).await?;

    let (cmd_tx, mut cmd_rx) = mpsc::unbounded_channel::<PtyCommand>();
    let tid = terminal_id.clone();
    let app_clone = app.clone();
    let sessions = Arc::clone(&terminal_pool.sessions);
    // 태스크가 즉시 종료되어도 종료된 핸들을 뒤늦게 등록하지 않는다.
    sessions.insert(terminal_id.clone(), TerminalSession { cmd_tx });

    // 단일 태스크에서 stdin/stdout 모두 처리
    tokio::spawn(async move {
        let mut shell_exited = false;
        let mut exit_status: Option<u32> = None;
        let mut exit_signal: Option<String> = None;
        let mut tail = early;
        if !tail.is_empty() {
            let _ = app_clone.emit(
                "terminal-data",
                TerminalDataEvent { terminal_id: tid.clone(), data: BASE64.encode(&tail) },
            );
        }
        loop {
            tokio::select! {
                cmd = cmd_rx.recv() => {
                    let Some(cmd) = cmd else {
                        // UI에서 핸들을 제거하면 실제 원격 PTY도 닫는다.
                        let _ = channel.close().await;
                        break;
                    };
                    match cmd {
                        PtyCommand::Data(data) => {
                            if channel.data(data.as_slice()).await.is_err() {
                                break;
                            }
                        }
                        PtyCommand::Resize { cols, rows } => {
                            // 픽셀 크기는 0(미지정) — 원격은 문자 단위 cols/rows를 사용
                            if channel.window_change(cols, rows, 0, 0).await.is_err() {
                                break;
                            }
                        }
                    }
                }
                msg = channel.wait() => {
                    match msg {
                        Some(ChannelMsg::Data { data }) | Some(ChannelMsg::ExtendedData { data, .. }) => {
                            push_tail(&mut tail, &data);
                            let encoded = BASE64.encode(&data[..]);
                            let _ = app_clone.emit(
                                "terminal-data",
                                TerminalDataEvent {
                                    terminal_id: tid.clone(),
                                    data: encoded,
                                },
                            );
                        }
                        Some(ChannelMsg::ExitStatus { exit_status: code }) => {
                            // 종료 직전 출력이 ExitStatus 뒤에 올 수 있어 Close까지 짧게 더 받는다.
                            exit_status = Some(code);
                            shell_exited = true;
                            drain_until_close(&mut channel, &mut tail).await;
                            break;
                        }
                        Some(ChannelMsg::ExitSignal { signal_name, error_message, .. }) => {
                            let msg = error_message.trim();
                            exit_signal = Some(if msg.is_empty() {
                                format!("{signal_name:?}")
                            } else {
                                format!("{signal_name:?} ({msg})")
                            });
                            shell_exited = true;
                            drain_until_close(&mut channel, &mut tail).await;
                            break;
                        }
                        Some(ChannelMsg::Close) => {
                            shell_exited = true;
                            break;
                        }
                        None => break,
                        _ => {}
                    }
                }
            }
        }
        let was_live = sessions.remove(&tid).is_some();
        // 터미널 전용 연결만 끊기면 재접속 흐름이 돌지 않아 죽은 탭이 남는다.
        // 기본 연결이 살아 있으면 종료로 알리고, 함께 끊겼으면 재접속 복원에 맡긴다.
        if !shell_exited && was_live {
            if let Some(session) = separate.and_then(|s| s.upgrade()) {
                if check_alive(&session).await {
                    shell_exited = true;
                    push_tail(&mut tail, "\n터미널 전용 SSH 연결이 끊어졌습니다".as_bytes());
                }
            }
        }
        // 통신 장애(None/전송 실패)는 재접속 시 복원할 수 있게 탭을 남긴다.
        if shell_exited && was_live {
            let _ = app_clone.emit(
                "terminal-exit",
                TerminalExitEvent {
                    terminal_id: tid,
                    exit_status,
                    exit_signal,
                    output_tail: String::from_utf8_lossy(&tail).into_owned(),
                },
            );
        }
    });

    Ok(terminal_id)
}

/// 종료 통지 이후 남은 출력을 최대 1초 동안 수집 (진단용 tail 보강)
async fn drain_until_close(channel: &mut Channel<Msg>, tail: &mut Vec<u8>) {
    let drain = async {
        loop {
            match channel.wait().await {
                Some(ChannelMsg::Data { data }) | Some(ChannelMsg::ExtendedData { data, .. }) => {
                    push_tail(tail, &data)
                }
                Some(ChannelMsg::Close) | None => return,
                _ => {}
            }
        }
    };
    let _ = tokio::time::timeout(std::time::Duration::from_secs(1), drain).await;
}

pub fn terminal_write(pool: &TerminalPool, terminal_id: &str, data_b64: &str) -> AppResult<()> {
    let session = pool
        .sessions
        .get(terminal_id)
        .ok_or_else(|| AppError::TerminalNotFound { id: terminal_id.to_string() })?;

    let data = BASE64
        .decode(data_b64)
        .map_err(|e| AppError::Other(format!("Base64 디코드 실패: {}", e)))?;
    session
        .cmd_tx
        .send(PtyCommand::Data(data))
        .map_err(|e| AppError::Other(format!("stdin 전송 실패: {}", e)))?;
    Ok(())
}

pub fn terminal_close(pool: &TerminalPool, terminal_id: &str) -> AppResult<()> {
    // 원격 exit와 사용자 닫기가 경합해도 성공으로 처리한다.
    pool.sessions.remove(terminal_id);
    Ok(())
}

pub async fn terminal_resize(
    _ssh_pool: &SshConnectionPool,
    terminal_pool: &TerminalPool,
    terminal_id: &str,
    cols: u32,
    rows: u32,
) -> AppResult<()> {
    let session = terminal_pool
        .sessions
        .get(terminal_id)
        .ok_or_else(|| AppError::TerminalNotFound { id: terminal_id.to_string() })?;
    session
        .cmd_tx
        .send(PtyCommand::Resize { cols, rows })
        .map_err(|e| AppError::Other(format!("리사이즈 전송 실패: {}", e)))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn closing_terminal_drops_command_sender_and_is_idempotent() {
        let pool = TerminalPool::new();
        let (cmd_tx, mut cmd_rx) = mpsc::unbounded_channel();
        pool.sessions.insert("test".into(), TerminalSession { cmd_tx });
        terminal_close(&pool, "test").unwrap();
        assert!(pool.sessions.is_empty());
        assert!(matches!(cmd_rx.try_recv(), Err(mpsc::error::TryRecvError::Disconnected)));
        terminal_close(&pool, "test").unwrap();
    }
}
