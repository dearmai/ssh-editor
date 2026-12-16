use crate::error::{AppError, AppResult};
use crate::ssh::connection::{run_command, shell_quote};
use crate::ssh::shell_fs;
use crate::ssh::SshSession;
use serde::{Deserialize, Serialize};
use tokio::io::{AsyncReadExt, AsyncWriteExt};

/// 테스트용 기본 한도 — 앱은 설정값을 read_file_limited 로 넘긴다
#[cfg(test)]
const MAX_FILE_SIZE: u64 = 10 * 1024 * 1024; // 10MB

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileEntry {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub size: u64,
    pub modified: Option<u64>,
    pub permissions: Option<u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileStat {
    pub size: u64,
    pub mtime: Option<u64>,
}

pub async fn list_dir(session: &SshSession, path: &str) -> AppResult<Vec<FileEntry>> {
    let sftp_guard = session.sftp.lock().await;
    let Some(sftp) = sftp_guard.as_ref() else {
        drop(sftp_guard);
        let tool = *session.stat_tool.lock().await;
        let mut result = shell_fs::list_dir(session, tool, path).await?;
        sort_entries(&mut result);
        return Ok(result);
    };

    let entries = sftp.read_dir(path).await?;
    let mut result: Vec<FileEntry> = entries
        .into_iter()
        .filter(|e| e.file_name() != "." && e.file_name() != "..")
        .map(|e| {
            let attrs = e.metadata();
            let is_dir = attrs.is_dir();
            let name = e.file_name().to_string();
            let full_path = if path.ends_with('/') {
                format!("{}{}", path, name)
            } else {
                format!("{}/{}", path, name)
            };
            FileEntry {
                name,
                path: full_path,
                is_dir,
                size: attrs.size.unwrap_or(0),
                modified: attrs.mtime.map(|t| t as u64),
                permissions: attrs.permissions,
            }
        })
        .collect();

    sort_entries(&mut result);
    Ok(result)
}

/// 폴더 우선, 이름 대소문자 무시 정렬
fn sort_entries(entries: &mut [FileEntry]) {
    entries.sort_by(|a, b| {
        b.is_dir
            .cmp(&a.is_dir)
            .then(a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });
}

fn decode_text(content: Vec<u8>) -> AppResult<String> {
    String::from_utf8(content)
        .map_err(|_| AppError::Other("바이너리 파일은 편집할 수 없습니다".to_string()))
}

#[cfg(test)]
pub async fn read_file(session: &SshSession, path: &str) -> AppResult<String> {
    read_file_limited(session, path, MAX_FILE_SIZE).await
}

/// 크기 한도(바이트)를 지정해 텍스트 파일 전체를 읽는다 (앱 설정의 원격 대용량 파일 한도)
pub async fn read_file_limited(session: &SshSession, path: &str, limit: u64) -> AppResult<String> {
    decode_text(read_bytes_limited(session, path, limit).await?)
}

pub async fn read_bytes_limited(session: &SshSession, path: &str, limit: u64) -> AppResult<Vec<u8>> {
    let sftp_guard = session.sftp.lock().await;
    let Some(sftp) = sftp_guard.as_ref() else {
        drop(sftp_guard);
        let tool = *session.stat_tool.lock().await;
        let size = shell_fs::stat(session, tool, path).await?.size;
        if size > limit {
            return Err(AppError::FileTooLarge { size });
        }
        let bytes = shell_fs::read_bytes(session, path).await?;
        if bytes.len() as u64 > limit { return Err(AppError::FileTooLarge { size: bytes.len() as u64 }); }
        return Ok(bytes);
    };

    // 크기 먼저 확인
    let stat = sftp.metadata(path).await?;
    if let Some(size) = stat.size {
        if size > limit {
            return Err(AppError::FileTooLarge { size });
        }
    }

    let file = sftp.open(path).await?;
    let mut content = Vec::new();
    file.take(limit + 1).read_to_end(&mut content).await?;
    if content.len() as u64 > limit { return Err(AppError::FileTooLarge { size: content.len() as u64 }); }
    Ok(content)
}

pub async fn stat(session: &SshSession, path: &str) -> AppResult<FileStat> {
    let sftp_guard = session.sftp.lock().await;
    let Some(sftp) = sftp_guard.as_ref() else {
        drop(sftp_guard);
        let tool = *session.stat_tool.lock().await;
        return shell_fs::stat(session, tool, path).await;
    };

    let m = sftp.metadata(path).await?;
    Ok(FileStat {
        size: m.size.unwrap_or(0),
        mtime: m.mtime.map(|t| t as u64),
    })
}

pub async fn write_file(session: &SshSession, path: &str, content: &str) -> AppResult<FileStat> {
    write_bytes(session, path, content.as_bytes()).await
}

pub async fn write_bytes(session: &SshSession, path: &str, content: &[u8]) -> AppResult<FileStat> {
    let sftp_guard = session.sftp.lock().await;
    let Some(sftp) = sftp_guard.as_ref() else {
        drop(sftp_guard);
        shell_fs::write_bytes(session, path, content, false).await?;
        let tool = *session.stat_tool.lock().await;
        return shell_fs::stat(session, tool, path).await;
    };

    let mut file = sftp.create(path).await?;
    file.write_all(content).await?;
    file.flush().await?;
    drop(file);

    let m = sftp.metadata(path).await?;
    Ok(FileStat {
        size: m.size.unwrap_or(0),
        mtime: m.mtime.map(|t| t as u64),
    })
}

pub async fn create_file(session: &SshSession, path: &str) -> AppResult<()> {
    let sftp_guard = session.sftp.lock().await;
    let Some(sftp) = sftp_guard.as_ref() else {
        drop(sftp_guard);
        return shell_fs::create_file(session, path).await;
    };

    let mut file = sftp.create(path).await?;
    file.flush().await?;
    Ok(())
}

pub async fn delete_path(session: &SshSession, path: &str) -> AppResult<()> {
    let sftp_guard = session.sftp.lock().await;
    let Some(sftp) = sftp_guard.as_ref() else {
        drop(sftp_guard);
        return shell_fs::delete_path(session, path).await;
    };

    let stat = sftp.metadata(path).await?;
    if stat.is_dir() {
        sftp.remove_dir(path).await?;
    } else {
        sftp.remove_file(path).await?;
    }
    Ok(())
}

pub async fn rename_path(session: &SshSession, from: &str, to: &str) -> AppResult<()> {
    let sftp_guard = session.sftp.lock().await;
    let Some(sftp) = sftp_guard.as_ref() else {
        drop(sftp_guard);
        return shell_fs::rename_path(session, from, to).await;
    };

    sftp.rename(from, to).await?;
    Ok(())
}

/// 경로 복사(파일/디렉토리 모두, 재귀). 원격 셸의 `cp -a` 사용 —
/// SFTP 만으로는 디렉토리 재귀 복사를 클라이언트가 직접 순회해야 해 대용량에서 느림.
pub async fn copy_path(session: &SshSession, from: &str, to: &str) -> AppResult<()> {
    let (out, code) = run_command(
        session,
        &format!("cp -a {} {}", shell_quote(from), shell_quote(to)),
    )
    .await?;
    if code != 0 {
        let msg = String::from_utf8_lossy(&out);
        return Err(AppError::Other(format!("복사 실패: {}", msg.trim())));
    }
    Ok(())
}

/// 파일의 바이트 구간 읽기 (로그 보기·Hex 보기). 파일 끝을 넘는 부분은 잘린다.
/// 기본은 셸 명령이지만, 분리 모드에서는 1초 주기 tail마다 로그인하지 않도록 열려 있는 SFTP를 쓴다.
pub async fn read_range(session: &SshSession, path: &str, offset: u64, len: u64) -> AppResult<Vec<u8>> {
    use tokio::io::{AsyncReadExt, AsyncSeekExt};

    if session.profile.separate_sessions {
        let guard = session.sftp.lock().await;
        if let Some(sftp) = guard.as_ref() {
            let mut file = sftp.open(path).await?;
            file.seek(std::io::SeekFrom::Start(offset)).await?;
            let mut out = Vec::new();
            file.take(len).read_to_end(&mut out).await?;
            return Ok(out);
        }
    }
    let cmd = format!("tail -c +{} -- {} | head -c {}", offset + 1, shell_quote(path), len);
    Ok(run_command(session, &cmd).await?.0)
}

/// 경로 존재 여부 (업로드/이동 전 이름 충돌 사전 점검용)
pub async fn exists(session: &SshSession, path: &str) -> AppResult<bool> {
    let sftp_guard = session.sftp.lock().await;
    let Some(sftp) = sftp_guard.as_ref() else {
        drop(sftp_guard);
        return shell_fs::exists(session, path).await;
    };

    Ok(sftp.metadata(path).await.is_ok())
}

/// 실효 쓰기 권한 확인. 디렉토리는 항목 접근을 위한 실행 권한도 필요하다.
pub async fn check_write_access(session: &SshSession, dir: &str) -> AppResult<bool> {
    // SFTP 전용 서버는 셸 점검이 불가 — 사전 점검을 건너뛰고 실제 작업의 오류로 판단한다.
    if session.profile.sftp_only {
        return Ok(true);
    }
    let q = shell_quote(dir);
    let (_, code) = run_command(session, &format!("test -w {q} && {{ ! test -d {q} || test -x {q}; }}")).await?;
    Ok(code == 0)
}

pub async fn create_dir(session: &SshSession, path: &str) -> AppResult<()> {
    let sftp_guard = session.sftp.lock().await;
    let Some(sftp) = sftp_guard.as_ref() else {
        drop(sftp_guard);
        return shell_fs::create_dir(session, path).await;
    };

    sftp.create_dir(path).await?;
    Ok(())
}
