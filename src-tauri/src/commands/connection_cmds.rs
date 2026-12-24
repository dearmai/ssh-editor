use crate::config::{parse_ssh_config, ConnectionProfile, SshConfigHost};
use crate::error::{AppError, AppResult};
use crate::ssh::shell_fs::StatTool;
use crate::ssh::{check_alive, ping_server, reconnect_session, ssh_connect_inner, PingInfo, SshConnectionPool};
use dashmap::DashMap;
use serde::{Deserialize, Serialize};
use std::future::Future;
use std::sync::Arc;
use tauri::{State, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_store::StoreExt;
use tokio::sync::Notify;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActiveConnection {
    pub session_id: String,
    pub profile: ConnectionProfile,
}

/// 진행 중인 최초 접속 (connect_id → 중단 신호)
#[derive(Default)]
pub struct ConnectCancelState(DashMap<String, Arc<Notify>>);

impl ConnectCancelState {
    /// 접속 작업을 실행하되 cancel(id) 이 오면 즉시 버린다 (소켓·핸들도 함께 닫힘).
    async fn run<T>(&self, id: &str, work: impl Future<Output = AppResult<T>>) -> AppResult<T> {
        let signal = Arc::new(Notify::new());
        self.0.insert(id.to_string(), signal.clone());
        let result = tokio::select! {
            result = work => result,
            _ = signal.notified() => Err(AppError::Other("접속을 중단했습니다.".into())),
        };
        self.0.remove(id);
        result
    }

    fn cancel(&self, id: &str) {
        if let Some(signal) = self.0.get(id) {
            signal.notify_one();
        }
    }
}

#[tauri::command]
pub fn ssh_cancel_connect(connect_id: String, connects: State<'_, ConnectCancelState>) {
    connects.cancel(&connect_id);
}

#[tauri::command]
pub async fn ssh_connect(
    profile: ConnectionProfile,
    connect_id: String,
    pool: State<'_, SshConnectionPool>,
    connects: State<'_, ConnectCancelState>,
) -> AppResult<String> {
    let session = connects.run(&connect_id, ssh_connect_inner(profile)).await?;
    let id = session.id.clone();
    pool.sessions.insert(id.clone(), session);
    Ok(id)
}

#[tauri::command]
pub async fn ssh_disconnect(
    session_id: String,
    pool: State<'_, SshConnectionPool>,
) -> AppResult<()> {
    pool.sessions
        .remove(&session_id)
        .ok_or_else(|| AppError::ConnectionNotFound { id: session_id })?;
    Ok(())
}

#[tauri::command]
pub async fn get_active_connections(
    pool: State<'_, SshConnectionPool>,
) -> AppResult<Vec<ActiveConnection>> {
    let conns = pool
        .sessions
        .iter()
        .map(|r| ActiveConnection {
            session_id: r.key().clone(),
            profile: r.value().profile.clone(),
        })
        .collect();
    Ok(conns)
}

#[tauri::command]
pub async fn ssh_ping(
    session_id: String,
    pool: State<'_, SshConnectionPool>,
) -> AppResult<PingInfo> {
    let session = pool.get(&session_id)?;
    ping_server(&session).await
}

/// 세션 생존 여부 점검. 5초 내 exec 채널이 왕복하면 true, 아니면(끊김/타임아웃/세션 없음) false.
/// 창 복귀 시 연결 끊김을 빠르게 감지하기 위한 용도.
#[tauri::command]
pub async fn ssh_health_check(
    session_id: String,
    pool: State<'_, SshConnectionPool>,
) -> AppResult<bool> {
    let session = match pool.sessions.get(&session_id) {
        Some(s) => s.value().clone(),
        None => return Ok(false),
    };
    Ok(check_alive(&session).await)
}

/// 동일한 sessionId를 유지한 채 재접속한다 (핸들/SFTP 교체).
#[tauri::command]
pub async fn ssh_reconnect(
    session_id: String,
    pool: State<'_, SshConnectionPool>,
) -> AppResult<()> {
    let session = pool.get(&session_id)?;
    reconnect_session(&session).await
}

/// 세션의 파일 접근 방식: "sftp" 또는 셸 대체 경로("shell-gnu" | "shell-bsd" | "shell-perl")
#[tauri::command]
pub async fn ssh_file_access(
    session_id: String,
    pool: State<'_, SshConnectionPool>,
) -> AppResult<String> {
    let session = pool.get(&session_id)?;
    if session.sftp.lock().await.is_some() {
        return Ok("sftp".to_string());
    }
    let mode = match *session.stat_tool.lock().await {
        StatTool::Gnu => "shell-gnu",
        StatTool::Bsd => "shell-bsd",
        StatTool::Perl => "shell-perl",
    };
    Ok(mode.to_string())
}

#[tauri::command]
pub async fn open_new_window(app: tauri::AppHandle) -> AppResult<()> {
    let label = format!("win-{}", uuid::Uuid::new_v4());
    WebviewWindowBuilder::new(&app, &label, WebviewUrl::App("index.html".into()))
        .title("SSH Editor")
        .inner_size(1400.0, 900.0)
        .min_inner_size(960.0, 640.0)
        // HTML5 드래그앤드롭(탭 이동/분할)이 동작하도록 네이티브 drag-drop 핸들러 비활성화
        .disable_drag_drop_handler()
        .build()
        .map_err(|e| AppError::Other(format!("새 창 생성 실패: {}", e)))?;
    Ok(())
}

#[tauri::command]
pub async fn load_ssh_config() -> AppResult<Vec<SshConfigHost>> {
    parse_ssh_config()
}

#[tauri::command]
pub async fn load_profiles(app: tauri::AppHandle) -> AppResult<Vec<ConnectionProfile>> {
    let store = app
        .store(crate::storage::profiles_path()?)
        .map_err(|e| AppError::Other(format!("Store 오류: {}", e)))?;
    let profiles = store
        .get("connections")
        .and_then(|v| serde_json::from_value(v.clone()).ok())
        .unwrap_or_default();
    Ok(profiles)
}

#[tauri::command]
pub async fn save_profile(
    profile: ConnectionProfile,
    app: tauri::AppHandle,
) -> AppResult<()> {
    let store = app
        .store(crate::storage::profiles_path()?)
        .map_err(|e| AppError::Other(format!("Store 오류: {}", e)))?;
    let mut profiles: Vec<ConnectionProfile> = store
        .get("connections")
        .and_then(|v| serde_json::from_value(v.clone()).ok())
        .unwrap_or_default();

    // 기존 항목 업데이트 또는 추가
    if let Some(existing) = profiles.iter_mut().find(|p| p.id == profile.id) {
        *existing = profile;
    } else {
        profiles.push(profile);
    }

    store.set("connections", serde_json::to_value(&profiles)?);
    store
        .save()
        .map_err(|e| AppError::Other(format!("Store 저장 실패: {}", e)))?;
    Ok(())
}

#[tauri::command]
pub async fn delete_profile(id: String, app: tauri::AppHandle) -> AppResult<()> {
    let store = app
        .store(crate::storage::profiles_path()?)
        .map_err(|e| AppError::Other(format!("Store 오류: {}", e)))?;
    let mut profiles: Vec<ConnectionProfile> = store
        .get("connections")
        .and_then(|v| serde_json::from_value(v.clone()).ok())
        .unwrap_or_default();

    profiles.retain(|p| p.id != id);
    store.set("connections", serde_json::to_value(&profiles)?);
    store
        .save()
        .map_err(|e| AppError::Other(format!("Store 저장 실패: {}", e)))?;
    Ok(())
}

#[cfg(test)]
mod connect_cancel_tests {
    use super::*;
    use crate::config::AuthMethod;
    use std::time::Duration;

    /// TCP 는 받지만 SSH 응답이 없는 서버: 중단하면 30초를 기다리지 않고 끝나며 소켓도 닫힌다.
    #[tokio::test]
    async fn cancel_stops_pending_connect_and_closes_socket() {
        use tokio::io::AsyncReadExt;

        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = listener.local_addr().unwrap().port();
        let profile: ConnectionProfile = serde_json::from_value(serde_json::json!({
            "id": "t", "name": "t", "hostname": "127.0.0.1", "port": port,
            "username": "u", "authType": "agent", "lastPath": null
        }))
        .unwrap();
        assert!(matches!(profile.auth, AuthMethod::Agent));

        let state = Arc::new(ConnectCancelState::default());
        let running = state.clone();
        let job = tokio::spawn(async move {
            running.run("a", ssh_connect_inner(profile)).await.map(|_| ())
        });
        let (mut socket, _) = listener.accept().await.unwrap();
        state.cancel("other");
        tokio::time::sleep(Duration::from_millis(100)).await;
        assert!(!job.is_finished());

        state.cancel("a");
        let result = tokio::time::timeout(Duration::from_secs(2), job).await.unwrap().unwrap();
        assert!(result.unwrap_err().to_string().contains("중단"));
        assert!(state.0.is_empty());

        let mut sent = Vec::new();
        tokio::time::timeout(Duration::from_secs(2), socket.read_to_end(&mut sent))
            .await
            .expect("중단 후 소켓이 닫혀야 한다")
            .ok();
    }
}
