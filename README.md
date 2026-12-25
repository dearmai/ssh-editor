# SSH Editor

현재 버전: **0.2.3** · [버전 수정 내역](CHANGELOG.md) · [0.2.3 작업내역서](docs/work-log-0.2.3.md) · [0.2.3 회고록](docs/retrospective-0.2.3.md) · [0.2.2 작업내역서](docs/work-log-0.2.2.md) · [0.2.1 작업내역서](docs/work-log-0.2.1.md) · [0.2.0 작업내역서](docs/work-log-0.2.0.md) · [0.2.0 회고록](docs/retrospective-0.2.0.md)

VSCode 스타일의 **SSH 원격 파일 에디터**. Tauri v2 + React + Monaco Editor + Rust(russh) 기반으로, 원격 서버의 파일을 로컬 에디터처럼 탐색·편집하고 통합 터미널을 사용할 수 있는 데스크탑 앱입니다.

## 주요 기능

- **SFTP 파일 탐색·편집** — 원격 디렉토리 트리 지연 로딩, Monaco 에디터로 열기/편집/저장(⌘S), 파일 생성·삭제·이름변경
- **외부 변경 감지** — 서버 파일이 바뀌면 자동 감지. 로컬 수정이 없으면 조용히 재로드, 수정 중이면 재로드/백업 선택창
- **에디터 분할** — 가로(좌우) / 세로(위아래) Split pane
- **통합 터미널** — xterm.js 기반 멀티 세션 PTY 터미널 (VSCode처럼 탭으로 여러 개)
- **로그 패널** — 프로그램 동작 로그를 레벨 필터(Info/Warn/Error)와 함께 출력
- **서버 관리** — 자체 서버 목록 관리, `~/.ssh/config`에서 가져오기(`Include` 파일 포함), SSH Agent/키 파일/비밀번호 인증
- **점프 호스트 · 프록시** — ProxyJump 체인(홉별 인증), HTTP/HTTPS(CONNECT)·SOCKS5 프록시(선택 인증). `~/.ssh/config`의 `ProxyJump`도 가져옴
- **서버별 연결 옵션** — SFTP 전용 서버, SSH 별도 세션 연결(한 연결에 채널 하나만 허용하는 서버용), 대용량 파일 열기·`tail -f` 사용(기본 꺼짐)
- **복수 시작 디렉토리** — 서버별로 여러 base 디렉토리를 등록하고 빠르게 전환
- **접속 중단** — 접속 중 창에서 경과 시간을 확인하고 바로 중단 (Esc)
- **서버 색상** — 저장된 서버마다 구분 색 지정. 서버 목록·탐색기 머리글·상태바에 표시 (서버 카드 우클릭 → 색상, 또는 접속 정보 수정)
- **테마** — Dark / Light / System, **서버·폴더별 오버라이드** 지원 (상태바에서 즉시 전환)
- **폰트 설정** — 기본(sans-serif) / 에디터·터미널(monospace) 폰트 패밀리·크기
- **다중 창** — 새 창으로 여러 서버에 동시 접속
- **상태바** — 연결 정보 + 서버 시간 + ping(왕복 지연) 실시간 표시
- **CLI 실행** — `sshe user@host:/path` 형식 인자로 바로 접속/파일 열기

## 상태바 통계와 인코딩

편집기 상태바에는 현재 행·파일의 글자 수, 바이트 수, 단어 수가 표시됩니다. 텍스트를 선택하면 선택 영역 통계를 우선 표시하고, 폭이 부족하면 행·파일 통계는 생략합니다. 글자는 공백과 줄바꿈을 포함한 유니코드 코드 포인트 기준, 단어는 공백 기준입니다. 바이트는 현재 인코딩 기준이며 파일 통계에는 BOM을 포함합니다. 구간 편집에서는 전체 파일 대신 열린 구간의 통계를 표시합니다.

상태바의 인코딩을 클릭하면 **다른 인코딩으로 다시 읽기** 또는 **인코딩 변환 후 저장**을 선택할 수 있습니다. UTF-8·UTF-8 BOM·CP949/EUC-KR·UTF-16을 상단에 배치하고, 구분선 아래에 기타 인코딩과 검색 기능을 제공합니다. 처음 열 때는 BOM, UTF-8, CP949 순으로 판별하며 CP949와 EUC-KR은 호환 문자 집합을 사용합니다. 구분이 불명확한 파일은 읽기 인코딩을 직접 지정하세요. 변환할 수 없는 문자는 저장 전에 거부하며, 미저장 내용을 다시 읽을 때는 확인합니다. 구간 편집 탭에서는 파일 전체를 연 뒤 인코딩을 변경해야 합니다.

## 로컬 대용량 파일과 구간 편집

환경설정의 **파일 열기** 탭에서 로컬·원격 파일의 일반 열기 한도와 대용량 한도를 각각 지정합니다. 대용량 텍스트는 열기 확인 창에서 **보기 모드로 열기**를 선택할 수 있습니다. 원격 파일은 서버 설정에서 **대용량 파일 열기 사용**을 켠 경우에만 열 수 있으며(기본 꺼짐), 꺼진 서버에서는 다운로드만 안내합니다.

로컬 보기 모드는 보이는 줄 주변만 읽어 연속 스크롤로 표시합니다. 줄 번호 이동, 가로 스크롤, 파일 전체 검색과 검색 결과 이동, `tail -f`를 지원합니다. **이 위치부터 편집**을 누르면 보이는 첫 줄부터 최대 5,000줄·8MB를 별도 편집 탭으로 엽니다. UTF-8 텍스트 구간만 편집할 수 있으며, 줄 번호는 원본 기준으로 표시합니다.

구간 탭에서 저장하면 해당 바이트 구간을 교체하고 앞뒤 내용은 유지합니다. 임시 파일을 통해 원본과 교체하므로 원본 크기만큼의 여유 디스크 공간이 필요합니다. 원본의 크기나 수정 시각이 달라졌으면 저장을 거부합니다. 저장 후 보기 화면은 줄 색인을 다시 만듭니다.

바이너리 파일은 **Hex 보기**로 16KB씩 읽을 수 있습니다. 탭 바의 메모리 해제 버튼은 수정되지 않은 비활성 편집 탭의 내용을 비우고, 다시 선택하면 읽어 옵니다. 구간 편집 탭은 메모리 해제에서 제외합니다.

환경설정의 **기능** 탭에서는 로컬 파일 **보관/해제**와 확장자를 설정할 수 있습니다. Windows 탐색기 우클릭 메뉴에서도 사용할 수 있으며, 폴더 안의 파일까지 합쳐 5개 이상이면 처리를 거부합니다. 보관은 비밀번호 기반 암호화이며 비밀번호를 잃으면 복구할 수 없습니다.

## 기술 스택

| 영역 | 선택 |
|------|------|
| 데스크탑 | Tauri v2 |
| 프론트엔드 | React 19 + TypeScript + Vite 6 |
| 에디터 | @monaco-editor/react |
| SSH/SFTP | Rust `russh 0.61` + `russh-sftp` |
| 터미널 | `@xterm/xterm` + addon(fit, web-links) |
| 레이아웃 | `allotment` (리사이저블 스플릿) |
| 상태관리 | `zustand 5` (+ persist) |
| 스타일 | Tailwind CSS v4 + CSS 변수(테마 토큰) |
| 설정 저장 | `tauri-plugin-store` (서버 프로필), localStorage (UI 설정) |

## 사전 준비

Windows 무설치판: `npm run tauri:portable`. 결과는
`build/windows-portable/`의 `ssh-editor.exe`와 `app/`(화면 파일)입니다. 실행파일 옆 `data/`에 서버 목록과
UI 설정·웹뷰 데이터를 저장합니다. [사용 안내](docs/windows-build.md#포터블-무설치-빌드).

폐쇄망용 NSIS: `npm run tauri:build -- --config src-tauri/tauri.offline.conf.json --bundles nsis`.
WebView2 오프라인 설치 프로그램을 포함하며, 릴리스 빌드에는 Monaco 편집기도 내장합니다.
포터블 실행파일 옆 `WebView2/`에 Microsoft 고정 런타임을 배치하면 해당 런타임을 사용합니다.

셀프 인증서 서명 빌드(설치판 + 포터블): `npm run tauri:signed` (또는 `make signed`).
설치판·포터블·`install-cert.cmd`·공개 인증서가 `build/windows-signed/`에 함께 모이며,
대상 PC에서는 그 폴더의 `install-cert.cmd`로 공개 인증서를 등록합니다.
인증서·개인 키 관리와 서명 절차: [docs/codesign.md](docs/codesign.md).

- macOS (Apple Silicon/Intel) 또는 Linux
- [Node.js](https://nodejs.org/) 22+ (현재 검증 환경: 24)
- [Rust](https://rustup.rs/) (stable)
- macOS: Xcode Command Line Tools / Linux: GTK 3 및 WebKitGTK 4.1 개발 패키지

```bash
npm install
```

## 리눅스 개발 환경 및 실행

```bash
make env-setup        # 시스템 개발 패키지, Rust, npm 의존성 설치
make env-check        # 실제 빌드 환경 점검
make dev              # 프론트엔드 + Rust debug 빌드 후 GUI 실행
make install          # release 빌드 후 사용자 계정에 설치 (sudo 불필요)
```

`make install`은 Linux에서 바이너리를 `~/.local/share/ssh-editor/`, 실행기를
`~/.local/bin/ssh-editor`, 앱 메뉴 항목을 `~/.local/share/applications/`에 설치합니다.
`XDG_DATA_HOME`을 설정했다면 데이터 및 앱 메뉴는 해당 경로를 사용합니다.
설치 후 앱 메뉴에서 **SSH Editor**를 선택하거나 `~/.local/bin/ssh-editor`를 실행하세요.
Rocky 9에서는 설치된 실행기가 Podman을 사용하며, 프로젝트 폴더와 Rust 개발 도구 없이도
실행할 수 있습니다. 기존 컨테이너의 앱 설정은 유지됩니다.
로컬 설치는 release 바이너리를 사용하고, 배포용 DEB/RPM/AppImage 생성은
별도로 `npm run native:bundle`을 사용합니다. 기존 Podman 이미지의 번들 의존성을
갱신하려면 `bash scripts/linux-container.sh setup`을 실행하세요.

Ubuntu/Debian 및 Fedora에서는 배포판 개발 패키지를 설치합니다.
Rocky/RHEL 9는 저장소에 WebKitGTK 4.1이 없으므로 **Podman의 Debian Bookworm 환경**을 자동으로 사용합니다.
`scripts/Containerfile.linux`에 Node.js 24와 네이티브 개발 라이브러리를 정의하며,
Rust는 사용자 홈의 rustup 설치를 공유합니다. 요구 라이브러리는 [Tauri 공식 사전 준비 문서](https://v2.tauri.app/start/prerequisites/#linux)를 참고하세요.

Rocky Linux에서는 Podman 및 호스트의 `curl`이 필요합니다. Node.js가 호스트에 없으면
`make env-setup`이 컨테이너에서 npm 의존성을 설치하며, 이후 명령도 아래 래퍼로 실행할 수 있습니다.

```bash
bash scripts/linux-container.sh                 # 빌드 후 GUI 실행
bash scripts/linux-container.sh npm run tauri -- dev  # Vite HMR 개발
bash scripts/linux-container.sh bash -c 'node --test tests/*.test.mjs'
make verify                                    # 프론트엔드 빌드 + cargo check
npm run native:release                         # release 바이너리 빌드
bash scripts/linux-container.sh /workspace/build/release/ssh-editor  # 재빌드 없이 실행
```

일반 Linux 산출물은 `build/debug/ssh-editor` 또는 `build/release/ssh-editor`입니다.
컨테이너에서 빌드한 바이너리는 Rocky 9 호스트에서 직접 실행하지 않고 위 래퍼로 실행합니다.
컨테이너의 Rust 빌드 캐시는 `src-tauri/target/linux-container/`, 앱 설정은
Podman 볼륨 `ssh-editor-linux-home`에 보존됩니다.

컨테이너에서는 Mesa/Skia GPU 충돌을 피하도록 CPU 렌더링을 사용하고 가속 합성을
비활성화합니다. Linux에서 WebKit 화면 프로세스가 비정상 종료되면 네이티브 오류
안내를 표시하며, 확인하면 해당 창을 닫습니다. 다른 창은 유지되지만 충돌한 창의
미저장 편집 내용은 복구되지 않을 수 있습니다.

컨테이너 GUI 실행에는 X11 또는 XWayland의 `DISPLAY`와 X 인증 파일
(`XAUTHORITY`, 기본값 `~/.Xauthority`)이 필요합니다. 실행 스크립트는 X 소켓과 인증 파일을
연결하며, `SSH_AUTH_SOCK`이 있으면 SSH Agent도 연결합니다. 호스트의 `~/.ssh`가 있으면
읽기 전용으로 연결하여 서버 추가 화면에서 `config`의 호스트를 제안합니다.
Linux에서는 macOS의 ⌘ 단축키 대신 Ctrl을 사용합니다.

컨테이너의 `~/Downloads`는 호스트의 다운로드 폴더(`xdg-user-dir DOWNLOAD`, 미설정 시
`~/Downloads`)와 읽기·쓰기로 공유됩니다. 파일·압축 다운로드 저장 창은 이 폴더에서 시작하며,
저장한 파일은 호스트 파일 관리자에서도 바로 확인할 수 있습니다. 그 외 컨테이너 내부 경로는
호스트의 같은 이름 경로와 공유되지 않습니다.

## 개발

```bash
npm run tauri:dev      # 개발 모드 (HMR). custom-protocol 강제로 macOS 16 Tahoe 패닉 회피
```

> macOS 16(Tahoe)에서는 devUrl 모드(`--no-default-features`)로 실행 시 `tao`가 패닉합니다.
> `tauri:dev`는 `--features custom-protocol`을 강제하여 번들된 자산을 사용하므로 이 문제를 피합니다.

## 빌드 & 네이티브 실행

`scripts/native.sh`가 프론트엔드 + Rust를 빌드합니다. macOS에서는 **단일 바이너리를 최소 `.app`으로 래핑**하여 터미널창 없이 GUI로 실행하고, Linux에서는 바이너리를 직접 실행합니다.

```bash
npm run native           # debug 빌드 후 .app 으로 실행 (터미널창 안 뜸)
npm run native:debug     # debug 빌드만        → build/debug/
npm run native:release   # release 빌드만      → build/release/
npm run native:run       # release 빌드 후 실행
npm run native:bundle    # tauri 정식 .app 번들 (배포용, 느림)
```

빌드 결과:

```
build/debug/   (또는 release/)
├── SSH Editor.app   ← 더블클릭 / open 으로 실행 (터미널창 없음)
└── ssh-editor       ← 단일 바이너리 (CLI 인자 테스트용)
```

스크립트 직접 사용:

```bash
./scripts/native.sh release --run            # 빌드 후 실행
./scripts/native.sh debug --run -- djb-vm:/home   # CLI 인자 전달
./scripts/native.sh --help
```

## 사용 라이선스 (키 발급)

릴리스 빌드는 PC마다 발급한 라이선스 키가 있어야 실행됩니다(디버그 빌드·`npm run native`는 검사하지 않음).
라이선스가 없으면 에디터 대신 **라이선스 등록 화면**이 뜨고, 백엔드도 라이선스 관련 명령 외에는 모두 거부합니다.

- **기기 코드**: 8자리(예: `7K3M-Q9TX`). 등록 화면과 **환경설정 → 기능 → 라이선스**에 표시됩니다.
  - Windows: `MachineGuid` 레지스트리 값 / macOS: `IOPlatformUUID` / Linux: `/etc/machine-id`
- **키**: UUID 형식(32자리 16진수) = 발급 번호 + 만료일 + HMAC-SHA256 서명(기기 코드 포함). 만료일 당일(UTC 기준)까지 유효합니다.
- **키 파일 위치** (`ssh-editor.lic`, 앞쪽이 우선):
  1. 실행 파일 옆 — macOS는 `.app`이 들어 있는 폴더 (관리자가 파일로 배포할 때)
  2. 사용자 데이터 폴더 — 등록 화면에서 입력한 키를 저장 (Windows 포터블판은 실행 파일 옆 `data/`)

```bash
make license-secret                                   # 처음 한 번: .env에 LICENSE_SECRET 생성
make license MACHINE=7K3M-Q9TX EXPIRES=2027-12-31     # 키 발급 (SERIAL=12 로 발급 번호 지정 가능)
# make 없이: node scripts/license.mjs --machine 7K3M-Q9TX --expires 2027-12-31
```

서명용 비밀값 `LICENSE_SECRET`은 저장소에 커밋하지 않습니다(`.env`는 `.gitignore` 대상). 환경 변수 → `.env` → `.envrc`
순서로 읽으며, **릴리스 빌드에 비밀값이 없으면 빌드가 실패**합니다. 비밀값을 바꾸면 기존 키가 모두 무효가 되므로
처음 생성한 값을 안전한 곳에 백업하세요. 모든 OS의 빌드 머신이 같은 값을 써야 같은 키가 통합니다.

## CLI 사용

```bash
ssh-editor user@host:/path/to/file    # user@host 에 접속 후 경로 열기
ssh-editor host:/path                 # 사용자명 생략 (현재 OS 사용자)
ssh-editor --profile <id> /path       # 저장된 프로필로 접속
```

## 프로젝트 구조

```
ssh-editor/
├── src/                          # React 프론트엔드
│   ├── components/
│   │   ├── SidePanel/            # 서버 헤더 + 파일 트리(FileTreePanel)
│   │   ├── EditorArea/           # 탭 + Monaco + 분할 + WelcomeScreen
│   │   ├── BottomPanel/          # 로그 패널 + 멀티세션 터미널
│   │   ├── ThemePicker/          # 테마(전역/서버/폴더) 드롭다운
│   │   └── Dialogs/              # 새 연결 / 환경설정
│   ├── stores/                   # zustand: connection/fileTree/editor/terminal/log/settings
│   ├── ipc/                      # invoke/listen 래퍼
│   └── types/
├── src-tauri/src/                # Rust 백엔드
│   ├── ssh/                      # connection(연결풀·ping·점프), proxy, sftp, terminal
│   ├── commands/                 # #[tauri::command] 핸들러
│   ├── config/                   # ConnectionProfile, ~/.ssh/config 파싱
│   └── lib.rs                    # 앱 빌더, 메뉴바, 커맨드 등록
└── scripts/native.sh             # 네이티브 빌드 & .app 래핑
```

## 단축키 / 메뉴

- **⌘P / Ctrl+P** — 경로로 파일 열기. 선택한 SSH 서버 또는 로컬에서 절대 경로, 상대 경로, `~/`를 입력하고 현재 작업 폴더 밖의 파일도 열 수 있습니다. 상대 경로 기준은 같은 연결의 활성 파일 폴더(없으면 작업 폴더)입니다. ↑↓로 자동완성 항목 선택, Tab으로 경로 완성, Enter로 파일 열기/폴더 이동, Esc로 닫습니다. **파일 → 경로로 파일 열기** 메뉴에서도 실행할 수 있습니다.
- **⌘S** — 현재 파일 저장
- **터미널에서 ⌘W / Ctrl+W** — 확인 후 포커스된 터미널 닫기. 원격 셸에서 `exit`로 세션을 종료하면 해당 터미널 탭도 자동으로 닫힙니다.
- **⌘+ / ⌘- / ⌘0** (Windows·Linux는 Ctrl) — 화면 확대 / 축소 / 100%로 되돌리기. **보기** 메뉴에서도 실행할 수 있고, 배율은 저장됩니다. 100%가 아니면 상태바에 배율이 표시되며 클릭하면 되돌립니다. 파일이 열린 에디터 영역에서는 단축키가 에디터 글자 크기만 1px씩 바꿉니다(⌘0은 기본 14px).
- **⌘,** — 환경설정
- **⌘⇧N** — 새 창
- **Shift+Enter** — SSH 터미널의 Codex / Claude Code CLI에서 줄바꿈 (일반 Enter는 전송)
- **Alt/Option+Enter** — CLI의 대체 줄바꿈 단축키
- **터미널에서 ⌘V / Ctrl+Shift+V** — 클립보드 이미지 미리보기 → 확인 후 SSH 서버에 업로드 → 원격 이미지 경로 입력. 설명을 추가하고 Enter로 CLI에 전송합니다. PNG/JPEG/WebP/GIF를 지원하며, 업로드 파일은 서버의 `/tmp/ssh-editor-*`에 보관됩니다(시스템 임시 파일 정리 시 삭제될 수 있음).
- 파일 트리 우클릭 — 새 파일/폴더, 새로 고침, 삭제
- 상태바 — 새 창 버튼, 테마 전환(서버·폴더별)

## 라이선스

Private.

### 로컬 파일 연결

**Windows**: 설치파일은 어떤 확장자도 자동으로 연결하지 않습니다. **환경설정 → 파일 연결** 탭에서
연결할 확장자를 직접 체크하면 파일 탐색기의 **연결 프로그램** 목록에 SSH Editor가 추가됩니다
(현재 사용자 HKCU, 관리자 권한·재설치 불필요). 기본 앱 지정은 Windows 정책상 앱이 직접 바꿀 수 없어
같은 탭의 **Windows 기본 앱 설정 열기** 버튼으로 Windows 설정에서 선택합니다.
앱을 제거하면 등록한 연결도 함께 정리됩니다(업데이트 설치 시에는 유지).

macOS/Linux: 설치 후 파일 탐색기의 **연결 프로그램 → SSH Editor**로 텍스트/소스 파일을 열 수 있습니다.
파일의 **상위 폴더가 로컬 작업 폴더로 열리고, 해당 파일이 선택된 편집 탭**으로 표시됩니다.
더블클릭으로 열려면 운영체제에서 해당 파일 형식의 기본 앱을 SSH Editor로 선택하세요.
앱 왼쪽의 **로컬 → 폴더 열기 / 파일 열기**도 같은 작업 폴더 기능을 사용합니다.

등록 형식: TXT, Markdown, JSON, YAML, TOML, XML, HTML, CSS, JS/TS, Python,
Shell, C/C++, Rust, Go, Java, Ruby, PHP, SQL 및 주요 소스·설정 확장자.
로컬 편집은 UTF-8 텍스트(최대 16 MiB)를 지원하며 저장, 외부 변경 감지,
충돌 확인은 기존 편집 탭과 동일하게 동작합니다. 로컬 트리는 폴더 탐색과 파일 열기를 지원합니다.

macOS/Linux의 확장자 등록 변경은 `make install`로 다시 설치해야 반영됩니다.
Linux 컨테이너 실행 환경에서는 파일 연결로 전달받은 파일의 상위 폴더를 함께 마운트합니다.
