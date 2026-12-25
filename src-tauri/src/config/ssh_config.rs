use crate::error::{AppError, AppResult};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

/// Include 중첩 한도 (OpenSSH와 같음)
const MAX_INCLUDE_DEPTH: usize = 16;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SshConfigHost {
    pub alias: String,
    pub hostname: String,
    pub user: Option<String>,
    pub port: Option<u16>,
    pub identity_file: Option<String>,
    pub proxy_jump: Option<String>,
}

pub fn parse_ssh_config() -> AppResult<Vec<SshConfigHost>> {
    let home = dirs::home_dir()
        .ok_or_else(|| AppError::Config("홈 디렉토리를 찾을 수 없습니다".to_string()))?;
    parse_config_file(&home)
}

fn parse_config_file(home: &Path) -> AppResult<Vec<SshConfigHost>> {
    let config_path = home.join(".ssh").join("config");

    if !config_path.exists() {
        return Ok(vec![]);
    }

    let content = fs::read_to_string(&config_path)?;
    let mut parser = Parser::new(home);
    parser.stack.push(canonical(&config_path));
    parser.parse(&content);
    Ok(parser.finish())
}

fn canonical(path: &Path) -> PathBuf {
    fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf())
}

struct Parser<'a> {
    home: &'a Path,
    hosts: Vec<SshConfigHost>,
    /// 지금 읽는 Host 블록 (`hosts`의 위치)
    current: Option<usize>,
    /// 지금 읽고 있는 파일들 — 순환 Include 방지
    stack: Vec<PathBuf>,
}

impl<'a> Parser<'a> {
    fn new(home: &'a Path) -> Self {
        Self { home, hosts: Vec::new(), current: None, stack: Vec::new() }
    }

    fn parse(&mut self, content: &str) {
        for line in content.lines() {
            let trimmed = line.trim();
            if trimmed.is_empty() || trimmed.starts_with('#') {
                continue;
            }

            let Some((key, value)) = trimmed.split_once(char::is_whitespace) else {
                continue;
            };
            let value = value.trim().to_string();

            match key.to_lowercase().as_str() {
                "include" => self.include(&value),
                "host" => {
                    self.hosts.push(SshConfigHost {
                        alias: value,
                        hostname: String::new(),
                        user: None,
                        port: None,
                        identity_file: None,
                        proxy_jump: None,
                    });
                    self.current = Some(self.hosts.len() - 1);
                }
                key => {
                    let Some(h) = self.current.map(|i| &mut self.hosts[i]) else {
                        continue;
                    };
                    match key {
                        "hostname" => h.hostname = value,
                        "user" => h.user = Some(value),
                        "port" => h.port = value.parse().ok(),
                        "identityfile" => {
                            h.identity_file = Some(value.replace('~', &self.home.to_string_lossy()))
                        }
                        "proxyjump" => h.proxy_jump = Some(value),
                        _ => {}
                    }
                }
            }
        }
    }

    /// Include 대상 파일을 그 자리에 펼쳐 읽는다. 없거나 못 읽는 파일은 건너뛴다.
    fn include(&mut self, value: &str) {
        // 포함된 파일의 Host 블록은 그 파일 안에서만 유효하다
        let outer = self.current;
        let paths: Vec<PathBuf> =
            split_args(value).iter().flat_map(|p| self.resolve_include(p)).collect();
        for path in paths {
            let real = canonical(&path);
            if self.stack.len() > MAX_INCLUDE_DEPTH || self.stack.contains(&real) {
                log::warn!("ssh config Include 건너뜀(순환 또는 중첩 초과): {}", path.display());
                continue;
            }
            match fs::read_to_string(&path) {
                Ok(content) => {
                    self.stack.push(real);
                    self.parse(&content);
                    self.stack.pop();
                    self.current = outer;
                }
                Err(e) => log::warn!("ssh config Include 읽기 실패: {}: {e}", path.display()),
            }
        }
    }

    /// `~`는 홈, 상대 경로는 `~/.ssh` 기준. 와일드카드(`conf.d/*`)는 이름순으로 펼친다.
    fn resolve_include(&self, pattern: &str) -> Vec<PathBuf> {
        let escaped = |dir: &Path| glob::Pattern::escape(&dir.to_string_lossy());
        let full = if let Some(rest) = pattern.strip_prefix("~/") {
            format!("{}/{rest}", escaped(self.home))
        } else if Path::new(pattern).is_absolute() {
            pattern.to_string()
        } else {
            format!("{}/{pattern}", escaped(&self.home.join(".ssh")))
        };
        let options = glob::MatchOptions {
            case_sensitive: true,
            require_literal_separator: true,
            require_literal_leading_dot: true,
        };
        match glob::glob_with(&full, options) {
            Ok(paths) => paths.flatten().filter(|p| p.is_file()).collect(),
            Err(e) => {
                log::warn!("ssh config Include 패턴 오류: {pattern}: {e}");
                vec![]
            }
        }
    }

    fn finish(self) -> Vec<SshConfigHost> {
        let mut result: Vec<SshConfigHost> = Vec::new();
        for mut h in self.hosts {
            // 와일드카드 제외. 같은 별칭은 ssh처럼 먼저 나온 것을 쓴다.
            if h.alias.contains(['*', '?']) || result.iter().any(|r| r.alias == h.alias) {
                continue;
            }
            // HostName이 없으면 ssh처럼 별칭이 곧 주소
            if h.hostname.is_empty() {
                h.hostname = h.alias.split_whitespace().next().unwrap_or_default().to_string();
            }
            result.push(h);
        }
        result
    }
}

/// 공백으로 나누되 큰따옴표로 묶은 부분은 하나로 본다.
fn split_args(value: &str) -> Vec<String> {
    let mut args = Vec::new();
    let mut current = String::new();
    let mut quoted = false;
    for c in value.chars() {
        match c {
            '"' => quoted = !quoted,
            c if c.is_whitespace() && !quoted => {
                if !current.is_empty() {
                    args.push(std::mem::take(&mut current));
                }
            }
            c => current.push(c),
        }
    }
    if !current.is_empty() {
        args.push(current);
    }
    args
}

#[cfg(test)]
mod tests {
    use super::*;

    struct TempHome(PathBuf);

    impl TempHome {
        fn new(files: &[(&str, &str)]) -> Self {
            let home = std::env::temp_dir().join(format!("ssh-config-test-{}", uuid::Uuid::new_v4()));
            for (name, content) in files {
                let path = home.join(".ssh").join(name);
                fs::create_dir_all(path.parent().unwrap()).unwrap();
                fs::write(path, content).unwrap();
            }
            Self(home)
        }

        fn hosts(&self) -> Vec<SshConfigHost> {
            parse_config_file(&self.0).unwrap()
        }

        fn aliases(&self) -> Vec<String> {
            self.hosts().into_iter().map(|h| h.alias).collect()
        }
    }

    impl Drop for TempHome {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn includes_relative_file() {
        let home = TempHome::new(&[
            ("config", "# 주석\nInclude terma.conf\n\nHost main\n  HostName m.example\n"),
            ("terma.conf", "Host ovh\n  HostName o.example\n  Port 40022\n  User me\n"),
        ]);
        let hosts = home.hosts();
        assert_eq!(home.aliases(), ["ovh", "main"]);
        assert_eq!(hosts[0].hostname, "o.example");
        assert_eq!(hosts[0].port, Some(40022));
        assert_eq!(hosts[0].user.as_deref(), Some("me"));
    }

    #[test]
    fn includes_globs_quotes_home_paths_and_nested_files() {
        let home = TempHome::new(&[
            ("config", "Include conf.d/*.conf \"my hosts\" ~/.ssh/tilde missing\n"),
            ("conf.d/b.conf", "Host b\n"),
            ("conf.d/a.conf", "Host a\nInclude nested\n"),
            ("conf.d/skip.txt", "Host skip\n"),
            ("nested", "Host n\n"),
            ("my hosts", "Host q\n"),
            ("tilde", "Host t\n"),
        ]);
        assert_eq!(home.aliases(), ["a", "n", "b", "q", "t"]);
    }

    #[test]
    fn include_inside_host_keeps_outer_block() {
        let home = TempHome::new(&[
            ("config", "Host outer\n  Include common\n  Port 2222\n"),
            ("common", "User shared\nHost inner\n  Port 1\n"),
        ]);
        let hosts = home.hosts();
        assert_eq!(hosts[0].user.as_deref(), Some("shared"));
        assert_eq!(hosts[0].port, Some(2222));
        assert_eq!(hosts[1].port, Some(1));
    }

    #[test]
    fn circular_include_and_duplicate_alias_are_ignored() {
        let home = TempHome::new(&[
            ("config", "Include loop\nHost a\n  HostName second\n"),
            ("loop", "Include config loop\nHost a\n  HostName first\nHost *\n  User x\n"),
        ]);
        let hosts = home.hosts();
        assert_eq!(hosts.len(), 1);
        assert_eq!(hosts[0].hostname, "first");
    }
}
