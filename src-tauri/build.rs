fn main() {
    let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("..");
    write_license_secret(&root);
    tauri_build::build()
}

/// LICENSE_SECRET을 환경 변수 → .env → .envrc 순으로 읽어 마스킹한 상태로 바이너리에 넣는다.
/// 릴리스 빌드에 비밀값이 없으면 빌드를 실패시킨다 (라이선스 검증이 무력화된 배포본 방지).
fn write_license_secret(root: &std::path::Path) {
    println!("cargo:rerun-if-env-changed=LICENSE_SECRET");
    let mut secret = std::env::var("LICENSE_SECRET").ok();
    for name in [".env", ".envrc"] {
        let path = root.join(name);
        println!("cargo:rerun-if-changed={}", path.display());
        if secret.is_some() || !path.is_file() {
            continue;
        }
        let text = std::fs::read_to_string(&path).unwrap_or_default();
        secret = text.lines().find_map(|line| {
            let line = line.trim();
            let line = line.strip_prefix("export ").unwrap_or(line);
            let value = line.strip_prefix("LICENSE_SECRET=")?.trim();
            Some(value.trim_matches(['"', '\'']).to_owned())
        });
    }
    let secret = secret.filter(|value| !value.is_empty());
    let release = std::env::var("PROFILE").as_deref() == Ok("release");
    let secret = match secret {
        Some(value) if value.len() >= 16 => value,
        Some(_) => panic!("LICENSE_SECRET은 16자 이상이어야 합니다."),
        None if release => panic!(
            "LICENSE_SECRET이 없습니다. make license-secret 으로 .env에 생성한 뒤 다시 빌드하세요."
        ),
        None => "ssh-editor-development-secret".to_owned(),
    };
    let masked: Vec<String> = secret
        .bytes()
        .enumerate()
        .map(|(index, byte)| (byte ^ mask(index)).to_string())
        .collect();
    let out = std::path::PathBuf::from(std::env::var("OUT_DIR").unwrap());
    std::fs::write(
        out.join("license_secret.rs"),
        format!(
            "const SECRET_MASKED: [u8; {}] = [{}];\n",
            masked.len(),
            masked.join(", ")
        ),
    )
    .expect("라이선스 비밀값 파일을 쓰지 못했습니다");
}

/// src/license.rs 의 `mask`와 같아야 한다.
fn mask(index: usize) -> u8 {
    (index as u8).wrapping_mul(73).wrapping_add(0xa5) ^ 0x3c
}
