//! 가벼운 라이선스 확인 — 일반 사용자의 무단 사용을 막는 수준이며, 작정한 공격자까지 막지는 않는다.
//!
//! 키(UUID 형식, 128비트) = 발급 번호(16) | 만료일(16, 2025-01-01 기준 일수) | HMAC-SHA256 태그(96).
//! 태그는 발급 번호·만료일·PC 기기 코드를 LICENSE_SECRET으로 서명한다.
//! scripts/license.mjs 가 같은 알고리즘으로 키를 발급한다. (win-tools와 같은 방식, 앱 구분 문자열·비밀값만 다름)
//!
//! 기기 코드 원천 (OS별):
//! - Windows: HKLM\SOFTWARE\Microsoft\Cryptography\MachineGuid
//! - macOS:   IOPlatformExpertDevice 의 IOPlatformUUID (ioreg)
//! - Linux:   /etc/machine-id (없으면 /var/lib/dbus/machine-id)

use serde::Serialize;
use sha2::{Digest, Sha256};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Emitter, Manager};

include!(concat!(env!("OUT_DIR"), "/license_secret.rs"));

pub const FILE_NAME: &str = "ssh-editor.lic";
/// Crockford Base32 (I, L, O, U 제외) — 읽고 입력하기 쉬운 문자만 사용
const ALPHABET: &[u8; 32] = b"0123456789ABCDEFGHJKMNPQRSTVWXYZ";
/// 디버그 빌드(개발·`npm run native`)는 라이선스를 강제하지 않는다.
const ENFORCED: bool = !cfg!(debug_assertions);

/// build.rs 의 `mask`와 같아야 한다.
fn mask(index: usize) -> u8 {
    (index as u8).wrapping_mul(73).wrapping_add(0xa5) ^ 0x3c
}

fn secret() -> Vec<u8> {
    SECRET_MASKED
        .iter()
        .enumerate()
        .map(|(index, byte)| byte ^ mask(index))
        .collect()
}

fn sha256(parts: &[&[u8]]) -> [u8; 32] {
    let mut hasher = Sha256::new();
    for part in parts {
        hasher.update(part);
    }
    hasher.finalize().into()
}

fn hmac(key: &[u8], message: &[u8]) -> [u8; 32] {
    let mut block = [0u8; 64];
    if key.len() > block.len() {
        block[..32].copy_from_slice(&sha256(&[key]));
    } else {
        block[..key.len()].copy_from_slice(key);
    }
    let inner_pad = block.map(|byte| byte ^ 0x36);
    let outer_pad = block.map(|byte| byte ^ 0x5c);
    let inner = sha256(&[&inner_pad, message]);
    sha256(&[&outer_pad, &inner])
}

/// 8자리 기기 코드 (기기 고유 ID 해시의 40비트). 예: `7K3M-Q9TX`
pub fn machine_code_from(id: &str) -> String {
    let digest = sha256(&[b"ssh-editor-machine-v1:", id.trim().to_lowercase().as_bytes()]);
    let value = digest[..5]
        .iter()
        .fold(0u64, |value, byte| value << 8 | u64::from(*byte));
    let code: String = (0..8)
        .rev()
        .map(|index| ALPHABET[(value >> (index * 5) & 31) as usize] as char)
        .collect();
    format!("{}-{}", &code[..4], &code[4..])
}

#[cfg(windows)]
fn machine_id() -> Option<String> {
    use winreg::enums::{HKEY_LOCAL_MACHINE, KEY_READ, KEY_WOW64_64KEY};
    let key = winreg::RegKey::predef(HKEY_LOCAL_MACHINE)
        .open_subkey_with_flags(r"SOFTWARE\Microsoft\Cryptography", KEY_READ | KEY_WOW64_64KEY)
        .ok()?;
    let guid: String = key.get_value("MachineGuid").ok()?;
    Some(guid).filter(|g| !g.trim().is_empty())
}

#[cfg(target_os = "macos")]
fn machine_id() -> Option<String> {
    let out = std::process::Command::new("/usr/sbin/ioreg")
        .args(["-rd1", "-c", "IOPlatformExpertDevice"])
        .output()
        .ok()?;
    parse_ioreg_uuid(&String::from_utf8_lossy(&out.stdout))
}

/// ioreg 출력에서 `"IOPlatformUUID" = "XXXXXXXX-..."` 값을 꺼낸다.
#[cfg(any(target_os = "macos", test))]
fn parse_ioreg_uuid(text: &str) -> Option<String> {
    let line = text.lines().find(|l| l.contains("\"IOPlatformUUID\""))?;
    let value = line.split('=').nth(1)?.trim().trim_matches('"').trim();
    Some(value.to_string()).filter(|v| !v.is_empty())
}

#[cfg(all(unix, not(target_os = "macos")))]
fn machine_id() -> Option<String> {
    ["/etc/machine-id", "/var/lib/dbus/machine-id"]
        .iter()
        .filter_map(|path| std::fs::read_to_string(path).ok())
        .map(|text| text.trim().to_string())
        .find(|id| !id.is_empty())
}

pub fn machine_code() -> Option<String> {
    machine_id().map(|id| machine_code_from(&id))
}

/// 2025-01-01 기준 일수 (키 발급기 scripts/license.mjs `dayNumber`와 같은 계산 — 테스트로 검증)
#[cfg(test)]
pub fn day_number(year: i64, month: i64, day: i64) -> i64 {
    // Howard Hinnant의 days_from_civil, 기준일을 2025-01-01로 이동
    let year = if month <= 2 { year - 1 } else { year };
    let era = year.div_euclid(400);
    let year_of_era = year - era * 400;
    let day_of_year = (153 * ((month + 9) % 12) + 2) / 5 + day - 1;
    let day_of_era = year_of_era * 365 + year_of_era / 4 - year_of_era / 100 + day_of_year;
    era * 146_097 + day_of_era - 719_468 - 20_089
}

pub fn date_text(days: i64) -> String {
    let z = days + 20_089 + 719_468;
    let era = z.div_euclid(146_097);
    let day_of_era = z - era * 146_097;
    let year_of_era =
        (day_of_era - day_of_era / 1460 + day_of_era / 36_524 - day_of_era / 146_096) / 365;
    let day_of_year = day_of_era - (365 * year_of_era + year_of_era / 4 - year_of_era / 100);
    let month_index = (5 * day_of_year + 2) / 153;
    let day = day_of_year - (153 * month_index + 2) / 5 + 1;
    let month = if month_index < 10 { month_index + 3 } else { month_index - 9 };
    let year = year_of_era + era * 400 + i64::from(month <= 2);
    format!("{year:04}-{month:02}-{day:02}")
}

/// 오늘 (UTC 날짜 기준, 2025-01-01부터의 일수). OS별 로컬 시간 API 없이 모든 OS에서 동일하게 동작한다.
fn today() -> i64 {
    let secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    secs.div_euclid(86_400) - 20_089
}

fn signed(secret: &[u8], machine: &str, head: &[u8; 4]) -> [u8; 32] {
    let message = [b"ssh-editor-license-v1|".as_slice(), head, b"|", machine.as_bytes()].concat();
    hmac(secret, &message)
}

#[cfg(test)]
pub fn issue(secret: &[u8], machine: &str, serial: u16, expiry: u16) -> String {
    let mut head = [0u8; 4];
    head[..2].copy_from_slice(&serial.to_be_bytes());
    head[2..].copy_from_slice(&expiry.to_be_bytes());
    let mut key = head.to_vec();
    key.extend_from_slice(&signed(secret, machine, &head)[..12]);
    let hex: String = key.iter().map(|byte| format!("{byte:02x}")).collect();
    format!("{}-{}-{}-{}-{}", &hex[..8], &hex[8..12], &hex[12..16], &hex[16..20], &hex[20..])
}

#[derive(Debug, PartialEq)]
pub enum Check {
    Valid { expires: String },
    Malformed,
    Mismatch,
    Expired { expires: String },
}

pub fn verify(secret: &[u8], machine: &str, key: &str, today: i64) -> Check {
    let hex: String = key
        .chars()
        .filter(|c| !matches!(c, '-' | '{' | '}') && !c.is_whitespace())
        .collect();
    if hex.len() != 32 || !hex.chars().all(|c| c.is_ascii_hexdigit()) {
        return Check::Malformed;
    }
    let bytes: Vec<u8> = (0..16)
        .map(|index| u8::from_str_radix(&hex[index * 2..index * 2 + 2], 16).unwrap())
        .collect();
    let head: [u8; 4] = bytes[..4].try_into().unwrap();
    if signed(secret, machine, &head)[..12] != bytes[4..] {
        return Check::Mismatch;
    }
    let expiry = i64::from(u16::from_be_bytes([head[2], head[3]]));
    let expires = date_text(expiry);
    if today > expiry {
        Check::Expired { expires }
    } else {
        Check::Valid { expires }
    }
}

/// 라이선스 파일을 찾는 위치 (앞에서부터 우선).
/// ① 관리자가 배포하기 쉬운 실행 파일 옆 — macOS는 .app 번들 안이 아니라 .app 이 있는 폴더
/// ② 사용자 데이터 폴더 — 앱에서 등록한 키는 여기에 저장한다 (포터블판은 실행 파일 옆 data/)
fn candidates(app: &AppHandle) -> Vec<PathBuf> {
    let mut paths = Vec::new();
    if let Some(dir) = beside_exe_dir() {
        paths.push(dir.join(FILE_NAME));
    }
    if let Some(dir) = user_dir(app) {
        let path = dir.join(FILE_NAME);
        if !paths.contains(&path) {
            paths.push(path);
        }
    }
    paths
}

fn beside_exe_dir() -> Option<PathBuf> {
    let exe = std::env::current_exe().ok()?;
    let dir = exe.parent()?.to_path_buf();
    #[cfg(target_os = "macos")]
    {
        // .../SSH Editor.app/Contents/MacOS/ssh-editor → .app 이 들어 있는 폴더
        if dir.ends_with("Contents/MacOS") {
            return dir.parent()?.parent()?.parent().map(PathBuf::from);
        }
    }
    Some(dir)
}

/// 앱에서 등록한 키를 저장할 폴더 (번들 서명을 깨지 않도록 .app 내부에는 쓰지 않는다)
fn user_dir(app: &AppHandle) -> Option<PathBuf> {
    #[cfg(all(windows, feature = "portable"))]
    {
        let _ = app;
        return crate::storage::data_dir().ok();
    }
    #[cfg(not(all(windows, feature = "portable")))]
    {
        app.path().app_local_data_dir().ok()
    }
}

/// 라이선스 화면에 돌려주는 현재 상태
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LicenseStatus {
    pub valid: bool,
    pub enforced: bool,
    /// 이 PC의 기기 코드 (읽지 못하면 None)
    pub machine: Option<String>,
    /// 만료일 YYYY-MM-DD
    pub expires: Option<String>,
    /// 무효 사유: missing | malformed | mismatch | expired | machine
    pub reason: Option<String>,
    /// 사용 중인 라이선스 파일 경로
    pub path: Option<String>,
}

fn evaluate(app: &AppHandle) -> LicenseStatus {
    let machine = machine_code();
    let mut status = LicenseStatus {
        valid: false,
        enforced: ENFORCED,
        machine: machine.clone(),
        expires: None,
        reason: None,
        path: None,
    };
    let Some(machine) = machine else {
        status.valid = !ENFORCED;
        status.reason = Some("machine".into());
        return status;
    };
    status.reason = Some("missing".into());
    for path in candidates(app) {
        let Ok(key) = std::fs::read_to_string(&path) else { continue };
        let (reason, expires) = match verify(&secret(), &machine, key.trim(), today()) {
            Check::Valid { expires } => {
                status.valid = true;
                status.reason = None;
                status.expires = Some(expires);
                status.path = Some(path.to_string_lossy().into_owned());
                return status;
            }
            Check::Malformed => ("malformed", None),
            Check::Mismatch => ("mismatch", None),
            Check::Expired { expires } => ("expired", Some(expires)),
        };
        status.reason = Some(reason.into());
        status.expires = expires;
        status.path = Some(path.to_string_lossy().into_owned());
    }
    if !ENFORCED {
        status.valid = true;
    }
    status
}

/// 시작 시 판정한 라이선스 유효 여부. IPC 차단에 사용한다.
pub struct LicenseState(pub AtomicBool);

impl LicenseState {
    pub fn is_licensed(&self) -> bool {
        self.0.load(Ordering::SeqCst)
    }
}

/// 앱 시작 시 한 번 판정해 상태에 반영한다.
pub fn initialize(app: &AppHandle) {
    let status = evaluate(app);
    app.state::<LicenseState>().0.store(status.valid, Ordering::SeqCst);
}

/// 라이선스 없이도 호출할 수 있는 명령 (라이선스 화면·종료 절차용)
pub fn is_open_command(command: &str) -> bool {
    command.starts_with("license_") || command.starts_with("plugin:")
}

#[tauri::command]
pub fn license_status(app: AppHandle) -> LicenseStatus {
    let status = evaluate(&app);
    app.state::<LicenseState>().0.store(status.valid, Ordering::SeqCst);
    status
}

#[tauri::command]
pub fn license_register(app: AppHandle, key: String) -> Result<LicenseStatus, String> {
    let machine = machine_code().ok_or("이 PC의 기기 코드를 읽지 못했습니다.")?;
    match verify(&secret(), &machine, &key, today()) {
        Check::Valid { .. } => {}
        Check::Malformed => {
            return Err("라이선스 키 형식이 올바르지 않습니다. 32자리 16진수(UUID 형식)를 입력하세요.".into())
        }
        Check::Mismatch => {
            return Err("이 PC용 라이선스 키가 아닙니다. 기기 코드와 키를 다시 확인하세요.".into())
        }
        Check::Expired { expires } => return Err(format!("{expires}에 만료된 라이선스 키입니다.")),
    }
    let dir = user_dir(&app).ok_or("라이선스 파일을 저장할 위치를 찾지 못했습니다.")?;
    std::fs::create_dir_all(&dir).map_err(|e| format!("라이선스 폴더를 만들지 못했습니다. {e}"))?;
    let path = dir.join(FILE_NAME);
    std::fs::write(&path, format!("{}\n", key.trim()))
        .map_err(|e| format!("라이선스 파일을 저장하지 못했습니다. {e}"))?;
    let status = license_status(app.clone());
    if !status.valid {
        // 실행 파일 옆의 무효한 파일이 우선 적용되는 경우 등
        return Err(match status.path {
            Some(p) => format!("저장은 했지만 우선 적용되는 라이선스 파일이 유효하지 않습니다: {p}"),
            None => "저장한 라이선스 파일을 확인하지 못했습니다.".into(),
        });
    }
    // 열려 있는 다른 창(라이선스 화면)도 새로 고치도록 알린다
    let _ = app.emit("license-registered", ());
    Ok(status)
}

#[cfg(test)]
mod tests {
    use super::*;

    const SECRET: &[u8] = b"test-secret-0123456789";

    #[test]
    fn hmac_matches_rfc_4231_vector() {
        let tag = hmac(b"Jefe", b"what do ya want for nothing?");
        let hex: String = tag.iter().map(|byte| format!("{byte:02x}")).collect();
        assert_eq!(hex, "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
    }

    #[test]
    fn dates_round_trip_from_epoch() {
        assert_eq!(day_number(2025, 1, 1), 0);
        assert_eq!(day_number(2027, 12, 31), 1094);
        for days in [0, 59, 365, 1094, 65_535] {
            let text = date_text(days);
            let parts: Vec<i64> = text.split('-').map(|part| part.parse().unwrap()).collect();
            assert_eq!(day_number(parts[0], parts[1], parts[2]), days, "{text}");
        }
        assert!(today() > day_number(2026, 1, 1));
    }

    #[test]
    fn machine_codes_are_short_and_stable() {
        let code = machine_code_from("3F2504E0-4F89-11D3-9A0C-0305E82C3301");
        assert_eq!(code, machine_code_from(" 3f2504e0-4f89-11d3-9a0c-0305e82c3301 "));
        assert_eq!(code.len(), 9);
        assert!(code.bytes().all(|byte| byte == b'-' || ALPHABET.contains(&byte)));
        // 실제 OS에서 기기 ID를 읽을 수 있어야 한다 (Windows/macOS/Linux)
        assert!(machine_code().is_some_and(|code| code.len() == 9));
    }

    #[test]
    fn parses_macos_ioreg_output() {
        let text = r#"+-o J314sAP  <class IOPlatformExpertDevice, id 0x100000202>
    {
      "IOPlatformSerialNumber" = "ABCDEF123"
      "IOPlatformUUID" = "3F2504E0-4F89-11D3-9A0C-0305E82C3301"
    }"#;
        assert_eq!(
            parse_ioreg_uuid(text).as_deref(),
            Some("3F2504E0-4F89-11D3-9A0C-0305E82C3301")
        );
        assert_eq!(parse_ioreg_uuid("nothing"), None);
    }

    #[test]
    fn keys_verify_only_for_their_machine_and_period() {
        let expiry = day_number(2027, 12, 31) as u16;
        let key = issue(SECRET, "ABCD-EFGH", 7, expiry);
        assert_eq!(key.len(), 36);
        let today = day_number(2026, 12, 10);
        let valid = Check::Valid { expires: "2027-12-31".into() };
        assert_eq!(verify(SECRET, "ABCD-EFGH", &key, today), valid);
        assert_eq!(verify(SECRET, "ABCD-EFGH", &key.to_uppercase().replace('-', ""), today), valid);
        assert_eq!(verify(SECRET, "ABCD-EFGJ", &key, today), Check::Mismatch);
        assert_eq!(verify(b"other-secret-01234", "ABCD-EFGH", &key, today), Check::Mismatch);
        assert_eq!(verify(SECRET, "ABCD-EFGH", &key, expiry.into()), valid, "만료일 당일은 유효");
        assert_eq!(
            verify(SECRET, "ABCD-EFGH", &key, i64::from(expiry) + 1),
            Check::Expired { expires: "2027-12-31".into() }
        );
        assert_eq!(verify(SECRET, "ABCD-EFGH", "1234", today), Check::Malformed);
        let mut forged = key.clone();
        forged.replace_range(35.., if key.ends_with('0') { "1" } else { "0" });
        assert_eq!(verify(SECRET, "ABCD-EFGH", &forged, today), Check::Mismatch);
    }

    #[test]
    fn keys_match_the_node_generator() {
        // scripts/license.mjs: issueKey('test-secret-0123456789', 'ABCD-EFGH', 7, 1094) 결과와 같아야 한다
        // (tests/license.test.mjs 도 같은 벡터를 검증한다)
        assert_eq!(issue(SECRET, "ABCD-EFGH", 7, 1094), "00070446-df08-118e-8578-118f957e9c7f");
        assert_eq!(machine_code_from("3F2504E0-4F89-11D3-9A0C-0305E82C3301"), "QD6B-QQZD");
    }

    #[test]
    fn license_and_plugin_commands_stay_open() {
        assert!(is_open_command("license_status"));
        assert!(is_open_command("license_register"));
        assert!(is_open_command("plugin:event|listen"));
        assert!(!is_open_command("ssh_connect"));
        assert!(!is_open_command("exit_vote"));
    }
}
