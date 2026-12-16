//! Live regression test against tests/ssh-no-sftp (never a mock SSH server).
use super::{connection::*, sftp};
use crate::config::ConnectionProfile;
use russh::{Channel, ChannelMsg};
use std::sync::Arc;
use tokio::time::{timeout, Duration};

async fn terminal(session: &SshSession) -> SessionChannel {
    let mut channel = session.open_channel().await.unwrap();
    channel
        .request_pty(true, "xterm-256color", 80, 24, 0, 0, &[])
        .await
        .unwrap();
    request_succeeded(&mut channel).await;
    channel.request_shell(true).await.unwrap();
    request_succeeded(&mut channel).await;
    channel
}

async fn request_succeeded(channel: &mut Channel<russh::client::Msg>) {
    loop {
        match channel.wait().await {
            Some(ChannelMsg::Success) => return,
            Some(ChannelMsg::Failure | ChannelMsg::Close) | None => {
                panic!("PTY/shell request rejected")
            }
            _ => {}
        }
    }
}

async fn terminal_echo(channel: &mut Channel<russh::client::Msg>, marker: &str) {
    // Split the marker so terminal input echo cannot satisfy the assertion.
    let command = format!("printf '%s%s\\n' '{}' '{}'\n", &marker[..4], &marker[4..]);
    channel.data(command.as_bytes()).await.unwrap();
    timeout(Duration::from_secs(10), async {
        let mut output = String::new();
        while let Some(msg) = channel.wait().await {
            if let ChannelMsg::Data { data } = msg {
                output.push_str(&String::from_utf8_lossy(&data));
                if output.contains(marker) {
                    return;
                }
            }
        }
        panic!("terminal exited without output: {output}");
    })
    .await
    .expect("terminal response timed out");
}

#[tokio::test]
#[ignore = "requires Podman no-SFTP fixture on localhost:22222"]
async fn no_sftp_live_files_and_terminals() {
    timeout(Duration::from_secs(90), exercise(false))
        .await
        .expect("live test timed out");
}

/// SFTP가 막힌 서버에서 분리 모드: 파일 작업마다 별도 연결로 셸 명령을 실행한다.
#[tokio::test]
#[ignore = "requires Podman no-SFTP fixture on localhost:22222"]
async fn no_sftp_live_separate_connections() {
    timeout(Duration::from_secs(90), exercise(true))
        .await
        .expect("live test timed out");
}

async fn exercise(separate: bool) {
    let profile: ConnectionProfile = serde_json::from_value(serde_json::json!({
        "id": "no-sftp-test", "name": "Podman no SFTP", "hostname": "127.0.0.1",
        "port": 22222, "username": "tester", "authType": "password",
        "password": "test-only-password", "lastPath": null, "separateSessions": separate
    }))
    .unwrap();
    let session = ssh_connect_inner(profile).await.unwrap();
    assert!(
        session.sftp.lock().await.is_none(),
        "fixture must reject SFTP"
    );
    println!("PASS: SSH connected with SFTP rejected, shell fallback selected");
    let root = format!("/home/tester/regression-{}", uuid::Uuid::new_v4());
    sftp::create_dir(&session, &root).await.unwrap();
    // Several open editor documents issue independent backend requests.
    let mut jobs = Vec::new();
    for i in 0..8 {
        let session = Arc::clone(&session);
        let path = format!("{root}/파일 {i}'s.txt");
        jobs.push(tokio::spawn(async move {
            let original = format!("original {i}\n한글\n");
            sftp::write_file(&session, &path, &original).await.unwrap();
            assert_eq!(sftp::read_file(&session, &path).await.unwrap(), original);
            let edited = format!("edited {i}\n저장 확인\n");
            let stat = sftp::write_file(&session, &path, &edited).await.unwrap();
            assert_eq!(stat.size, edited.len() as u64);
            assert_eq!(sftp::read_file(&session, &path).await.unwrap(), edited);
        }));
    }
    for job in jobs {
        job.await.unwrap();
    }
    assert_eq!(sftp::list_dir(&session, &root).await.unwrap().len(), 8);
    println!("PASS: 8 concurrent file open/edit/save/readbacks, Unicode and quoted paths");
    let mut terminals = Vec::new();
    for i in 0..3 {
        let mut channel = terminal(&session).await;
        terminal_echo(&mut channel, &format!("READY_TERMINAL_{i}")).await;
        terminals.push(channel);
    }
    let path = format!("{root}/파일 0's.txt");
    sftp::write_file(&session, &path, "saved with three terminals\n")
        .await
        .unwrap();
    assert_eq!(
        sftp::read_file(&session, &path).await.unwrap(),
        "saved with three terminals\n"
    );
    ping_server(&session).await.unwrap();
    println!("PASS: 3 live PTYs plus file save/read and ping");
    let fourth = terminal(&session).await;
    assert_eq!(
        sftp::read_file(&session, &path).await.unwrap(),
        "saved with three terminals\n"
    );
    println!("PASS: additional fourth PTY and file read");
    fourth.close().await.unwrap();
    drop(fourth);
    timeout(Duration::from_secs(10), async {
        loop {
            if sftp::read_file(&session, &path).await.is_ok() {
                break;
            }
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
    })
    .await
    .expect("channel slot not reclaimed");
    let mut replacement = terminal(&session).await;
    terminal_echo(&mut replacement, "RECOVERED_TERMINAL").await;
    replacement.close().await.unwrap();
    drop(replacement);
    for channel in terminals {
        channel.close().await.unwrap();
    }
    // Wait for the remote close acknowledgements before the cleanup exec.
    timeout(Duration::from_secs(10), async {
        loop {
            if let Ok((_, 0)) =
                run_command(&session, &format!("rm -rf {}", shell_quote(&root))).await
            {
                break;
            }
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
    })
    .await
    .unwrap();
    println!("PASS: file access remains available after terminal close; replacement PTY works");
}

/// 한 연결에 세션 채널을 하나만 허용하는 서버(MaxSessions 1 + SFTP)에서 분리 모드를 검증한다.
#[tokio::test]
#[ignore = "requires Podman single-session fixture on localhost:22223"]
async fn single_session_live_separate_connections() {
    timeout(Duration::from_secs(90), exercise_separate())
        .await
        .expect("live test timed out");
}

fn single_session_profile(separate: bool) -> ConnectionProfile {
    serde_json::from_value(serde_json::json!({
        "id": "single-session-test", "name": "Podman single session", "hostname": "127.0.0.1",
        "port": 22223, "username": "tester", "authType": "password",
        "password": "test-only-password", "lastPath": null, "separateSessions": separate
    }))
    .unwrap()
}

/// 서버에서 본 현재 로그인 연결 수 (조회용 연결 자신 포함)
async fn connection_count(session: &SshSession) -> usize {
    let cmd = "cat /proc/[0-9]*/cmdline 2>/dev/null | tr '\\0' '\\n' | grep -c '^sshd: tester'";
    let (out, _) = run_command(session, cmd).await.unwrap();
    String::from_utf8_lossy(&out).trim().parse().unwrap()
}

async fn exercise_separate() {
    // 대조군: 기본 모드에서는 SFTP가 유일한 채널을 차지해 터미널을 열 수 없다.
    let shared = ssh_connect_inner(single_session_profile(false)).await.unwrap();
    assert!(shared.sftp.lock().await.is_some(), "fixture must allow SFTP");
    assert!(shared.open_channel().await.is_err(), "fixture must allow one channel only");
    drop(shared);

    let session = ssh_connect_inner(single_session_profile(true)).await.unwrap();
    assert!(session.sftp.lock().await.is_some());
    let mut first = terminal(&session).await;
    let mut second = terminal(&session).await;
    terminal_echo(&mut first, "FIRST_TERMINAL").await;
    terminal_echo(&mut second, "SECOND_TERMINAL").await;

    let path = format!("/home/tester/separate-{}.txt", uuid::Uuid::new_v4());
    sftp::write_file(&session, &path, "0123456789").await.unwrap();
    assert_eq!(sftp::read_range(&session, &path, 3, 4).await.unwrap(), b"3456");
    assert_eq!(sftp::read_range(&session, &path, 8, 100).await.unwrap(), b"89");
    assert!(sftp::read_range(&session, &path, 10, 100).await.unwrap().is_empty());

    for _ in 0..3 {
        assert!(check_alive(&session).await);
        let ping = ping_server(&session).await.unwrap();
        let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap();
        assert!((ping.epoch - now.as_secs() as i64).abs() < 60);
    }
    let jobs: Vec<_> = (0..8)
        .map(|_| {
            let session = Arc::clone(&session);
            tokio::spawn(async move { run_command(&session, "echo ok").await.unwrap() })
        })
        .collect();
    for job in jobs {
        assert_eq!(job.await.unwrap().0, b"ok\n");
    }

    // 명령 실행용 연결은 끝나면 닫힌다: 기본 + 터미널 2 + 조회 자신만 남아야 한다.
    tokio::time::sleep(Duration::from_secs(1)).await;
    let busy = connection_count(&session).await;
    drop((first, second));
    tokio::time::sleep(Duration::from_secs(1)).await;
    let idle = connection_count(&session).await;
    println!("connections: with 2 terminals = {busy}, after close = {idle}");
    // 연결마다 sshd 프로세스 2개(monitor, user), 기본 연결에는 internal-sftp 1개가 더 있다.
    assert_eq!((busy, idle), (9, 5));

    reconnect_session(&session).await.unwrap();
    assert!(check_alive(&session).await);
    assert_eq!(sftp::read_file(&session, &path).await.unwrap(), "0123456789");
    run_command(&session, &format!("rm -f {}", shell_quote(&path))).await.unwrap();
}
