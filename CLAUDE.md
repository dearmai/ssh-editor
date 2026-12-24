# CLAUDE.md

이 파일은 이 저장소에서 작업하는 Claude Code(및 개발자)를 위한 가이드입니다.

## 프로젝트 개요

VSCode 스타일 SSH 원격 파일 에디터. **Tauri v2 + React 19 + TypeScript** 프론트엔드와 **Rust(russh)** 백엔드. macOS 대상.

자세한 기능/구조는 `README.md` 참고.

## 자주 쓰는 명령어

```bash
npm run tauri:dev        # 개발 모드 (HMR) — custom-protocol 강제 필수 (아래 Tahoe 패닉 참고)
npm run native           # debug 네이티브 빌드 + .app 실행 (터미널창 없음)
npm run native:release   # release 빌드 → build/release/
npm run build            # 프론트엔드만 (tsc + vite) — 타입 검증용
cd src-tauri && cargo check   # Rust 타입 검증

make install             # 번들 빌드 → /Applications 설치 (scripts/install-app.sh, setup 은 별칭)
make portable            # Windows 무설치판 → build/windows-portable/ (ssh-editor.exe + 화면 파일 app/)
make deps                # npm 의존성 설치
make                     # 전체 타깃 도움말
npm run icons            # icons/icon.svg → icns/ico/png 재생성 (tauri icon)
```

빌드 산출물: `build/debug/` · `build/release/` (`SSH Editor.app` + `ssh-editor` 바이너리). Windows: 설치판 `build/windows/`, 포터블 `build/windows-portable/`, 서명판 `build/windows-signed/`.

## 아키텍처

- **IPC 경계**: 프론트는 `src/ipc/commands.ts`(invoke)·`events.ts`(listen)만 통해 Rust와 통신. 새 백엔드 기능은 ① `src-tauri/src/commands/*`에 `#[tauri::command]` 추가 → ② `lib.rs`의 `generate_handler!`에 등록 → ③ `ipc/commands.ts`에 래퍼 추가 순서.
- **상태관리(zustand)**: `connectionStore`(연결/프로필/디렉토리), `fileTreeStore`(트리 캐시·rootPath), `editorStore`(탭·분할), `terminalStore`(터미널 세션), `logStore`(동작 로그), `settingsStore`(폰트·테마, persist).
- **연결 풀**: Rust `SshConnectionPool`(DashMap)이 백엔드 프로세스에 sessionId로 세션 보관. **여러 창이 같은 백엔드를 공유**하므로 sessionId는 전역.
- **SSH 채널**: 셸·exec 채널은 항상 `session.open_channel()`로 열 것(`session.handle`에 직접 `channel_open_session` 금지). 프로필의 `separateSessions`가 켜지면 채널마다 별도 SSH 연결을 만들고 채널과 함께 닫는다. 이 모드에서는 exec 한 번이 로그인 한 번이므로 주기적 작업은 SFTP나 keepalive로 처리.
- **로그**: 스토어 밖에서도 `import { log } from 'stores/logStore'` → `log.info/warn/error(...)`. 주요 동작(연결, 파일 열기/저장, 터미널 생성)에 이미 연결됨.

## ⚠️ 핵심 주의사항 (반복 실수 방지)

### macOS 16 (Tahoe) 패닉
- `tao` 0.35.x는 devUrl 모드(`--no-default-features`)에서 `applicationDidFinishLaunching` 패닉.
- **해결**: 항상 `custom-protocol` feature 사용 → 번들 자산 사용. `tauri:dev`와 `native.sh`는 이미 강제함. devUrl 모드로 돌리지 말 것.

### russh 0.61 (AFIT)
- `client::Handler` 구현에 **`#[async_trait]` 쓰지 말 것** — russh 0.61은 AFIT(네이티브 async trait, Rust 1.75+). `async_trait` 매크로와 충돌.
- 공개키 인증: **`russh::keys::PrivateKeyWithHashAlg`** 사용 (`russh_keys::key::...`와 다른 타입). `russh::keys::load_secret_key` + `PrivateKeyWithHashAlg::new(Arc::new(key), None)` (이 `new`는 `Result`가 아니라 `Self` 반환).
- `AuthMethod::Agent`는 에이전트 대신 `~/.ssh/id_ed25519`, `id_ecdsa`, `id_rsa` … 순서로 기본 키 파일 시도.

### russh-sftp `FileAttributes`
- `mtime: Option<u32>` (u64 아님) → `FileEntry.modified`로 변환 시 `.map(|t| t as u64)`.
- `permissions: Option<u32>` — 메서드가 아니라 필드.

### Tauri v2 세부
- `app.emit(...)` 쓰려면 **`use tauri::Emitter;`** 필요.
- 다중 창: 새 창 라벨은 `win-<uuid>`. `capabilities/default.json`의 `"windows"`에 **`"win-*"` 글로브**가 있어야 새 창 프론트가 invoke 가능.
- 메뉴 이벤트를 전역 `emit`하면 **모든 창이 수신** → 새 창 생성은 메뉴 핸들러(`lib.rs`)에서 직접 `WebviewWindowBuilder`로 처리(이벤트 라운드트립 금지).

### 네이티브 실행 = .app 래핑
- macOS는 `.app`이 아닌 단일 바이너리를 더블클릭하면 Terminal.app을 띄움. `native.sh`가 바이너리를 최소 `.app`(Info.plist + ad-hoc 서명)으로 감싸 터미널 없이 실행되게 함.
- `main.rs`의 `windows_subsystem = "windows"`는 **Windows 전용**, macOS 무관.

## 라이선스 (`src-tauri/src/license.rs`)

- 릴리스 빌드만 강제(`!debug_assertions`). 미등록이면 `main.tsx`가 `LicenseScreen`만 그리고, `lib.rs`의 `invoke_handler` 래퍼가 `license_*` 외 명령을 거부. 새 명령은 자동으로 게이트 대상.
- 비밀값은 `build.rs`가 `LICENSE_SECRET`(env → `.env` → `.envrc`)을 마스킹해 삽입. **릴리스 빌드에 없으면 빌드 실패.** 키 발급기 `scripts/license.mjs`와 알고리즘·벡터 테스트(`tests/license.test.mjs` ↔ `keys_match_the_node_generator`)를 함께 유지.
- 기기 ID: Windows `MachineGuid`(winreg) / macOS `ioreg IOPlatformUUID` / Linux `/etc/machine-id`. macOS는 `.app` 내부에 파일을 쓰지 말 것(서명 깨짐) — 등록 키는 `app_local_data_dir`.
- 미등록 상태의 종료는 `start_exit_flow`가 즉시 `app.exit(0)` (exit_vote가 막혀 있으므로).

## 설정·테마 모델 (`settingsStore.ts`)

- zustand `persist`(localStorage, key `ssh-editor-settings`). `resolvedTheme`는 런타임 전용이라 `partialize`로 영속 제외.
- **테마 해석 순서**: 폴더 오버라이드 → 서버 오버라이드 → 전역. 스코프 키: `srv:<profileId>`, `dir:<profileId>:<path>`.
- 적용: `applyColorTheme()`(`themes/index.ts`)가 `<html>`에 색 변수와 `data-theme`을 넣는다. 첫 렌더 전에는 `main.tsx`가 저장된 테마로 한 번 적용. Monaco/xterm은 `resolvedTheme`로 테마 prop 전환.
- **대비 보정**: 팔레트 원본 색을 `mk()`가 `ensureContrast()`로 보정(본문 9:1, 보조 7:1, 흐린 글자 5:1, 선택 배경 위 4.5:1). 새 테마는 팔레트만 추가하면 되고 테스트가 전 테마를 검사한다. 터미널은 xterm `minimumContrastRatio: 4.5`.
- 시작 디렉토리 변경/추가는 `connectionStore.saveActiveDirectories` → 활성 스냅샷 갱신 + `saveProfile` 영속화.

## 코드 컨벤션

- UI 텍스트·주석·로그는 **한국어**.
- 스타일은 **Tailwind v4**. 컴포넌트 옆 `X.styles.ts`에 `defineStyles({ 이름: '클래스…' })`로 모으고, 공용 조각(버튼·메뉴·다이얼로그·상태바)은 `styles/ui.ts`의 `ui`를 쓴다. 조건부 클래스는 `cn(...)`(tailwind-merge, 뒤가 우선).
- 색은 `globals.css` `@theme`의 토큰만 사용: 배경 `canvas/panel/raised/hover/active`, 글자 `fg/fg-dim/fg-muted`, 선 `line/line-strong`, `accent`(글자·선) / `accent-solid`+`on-accent`(채운 배경), `danger/success/warning/info`. Tailwind 기본 팔레트는 비워 뒀고, 직접 쓴 색은 `tests/themeContrast.test.mjs`가 막는다.
- 전역 CSS는 반드시 `@layer base` 안에. 레이어 밖 규칙은 유틸리티를 항상 이긴다. preflight는 Monaco·xterm 때문에 쓰지 않는다. Tailwind v4는 Safari 16.4 이상 WebKit이 필요하다.
- UI 치수는 글자 크기를 따라간다: `--ui-scale`(글자·폭, 13px 기준), `--ui-space`(여백·아이콘·높이). 고정 폭은 `w-[calc(var(--ui-scale)*460px)]`처럼 쓰고, lucide 아이콘의 `size`는 배율 적용 전 값이다.
- **흐린 글자를 `opacity`로 만들지 말 것**(대비 보정이 무효가 됨) — `text-fg-dim`/`text-fg-muted` 사용. opacity는 비활성·hover 표시 전용.
- **텍스트 선택**: `#root`는 `user-select: none`(드래그 시 앱 크롬 전체가 네이티브 선택되는 것 방지). 선택 가능해야 하는 영역(에디터·터미널·로그)만 `user-select: text`로 opt-in.
- 상태바는 중립 배경이고 맨 왼쪽 접속 주소(`host`)만 채운 색을 쓴다.
- 에러: Rust `AppError`가 String으로 Serialize → 프론트는 `catch (e) { String(e) }`.

## 검증

변경 후 최소한:
```bash
npm run build                 # 프론트 타입
cd src-tauri && cargo check   # Rust 타입
```
가능하면 `npm run native`로 실제 실행(패닉 없는지) 스모크 테스트.
