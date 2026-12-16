//! 포터블 전용: 화면 파일을 exe에 넣지 않고 exe 옆 `app\` 폴더에서 읽는다.
//! 화면만 바뀐 업데이트는 exe를 다시 배포하지 않고 `app\`의 바뀐 파일만 덮어쓰면 된다.
//! exe에는 `app\`이 없을 때 보여 줄 안내 페이지(`portable-stub/`)만 들어 있다.
use std::borrow::Cow;
use std::path::{Component, Path, PathBuf};
use tauri::utils::assets::{AssetKey, AssetsIter, CspHash};
use tauri::{Assets, Runtime};

struct FolderAssets<R: Runtime> {
    root: PathBuf,
    stub: Box<dyn Assets<R>>,
}

/// 요청 경로를 `root` 아래 파일로 바꾼다. 상위 폴더·드라이브 지정 등 `root`를 벗어나는 경로는 거부한다.
fn resolve(root: &Path, key: &str) -> Option<PathBuf> {
    let relative = Path::new(key.trim_start_matches('/'));
    let safe = !key.contains(':')
        && relative.components().next().is_some()
        && relative.components().all(|c| matches!(c, Component::Normal(_)));
    safe.then(|| root.join(relative))
}

impl<R: Runtime> Assets<R> for FolderAssets<R> {
    fn get(&self, key: &AssetKey) -> Option<Cow<'_, [u8]>> {
        if !self.root.join("index.html").is_file() {
            return self.stub.get(key);
        }
        std::fs::read(resolve(&self.root, key.as_ref())?).ok().map(Cow::Owned)
    }

    fn iter(&self) -> Box<AssetsIter<'_>> {
        self.stub.iter()
    }

    fn csp_hashes(&self, html_path: &AssetKey) -> Box<dyn Iterator<Item = CspHash<'_>> + '_> {
        self.stub.csp_hashes(html_path)
    }
}

pub fn install<R: Runtime>(context: &mut tauri::Context<R>) -> std::io::Result<()> {
    let exe = std::env::current_exe()?;
    let root = exe.parent().unwrap_or(Path::new(".")).join("app");
    struct Empty;
    impl<R: Runtime> Assets<R> for Empty {
        fn get(&self, _: &AssetKey) -> Option<Cow<'_, [u8]>> {
            None
        }
        fn iter(&self) -> Box<AssetsIter<'_>> {
            Box::new(std::iter::empty())
        }
        fn csp_hashes(&self, _: &AssetKey) -> Box<dyn Iterator<Item = CspHash<'_>> + '_> {
            Box::new(std::iter::empty())
        }
    }
    let stub = context.set_assets(Box::new(Empty));
    context.set_assets(Box::new(FolderAssets { root, stub }));
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::resolve;
    use std::path::Path;

    #[test]
    fn resolves_only_inside_the_app_folder() {
        let root = Path::new(r"C:\ssh\app");
        assert_eq!(resolve(root, "/assets/index.js"), Some(root.join("assets/index.js")));
        for bad in ["/", "", "/../data/ssh-editor.json", "/assets/../../x", r"/..\data\x", "/C:/Windows/win.ini", "/a.txt:stream"] {
            assert_eq!(resolve(root, bad), None, "{bad}");
        }
    }
}
