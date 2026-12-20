# SSH Editor 0.2.4 작업내역서 (작업 중)

| 항목 | 내용 |
| --- | --- |
| 작업일 | 2026-12-21 |
| 대상 버전 | 0.2.3 → 0.2.4 (미배포, 버전 번호 미변경) |
| 대상 환경 | macOS·Windows, Tauri v2 / React / Monaco |
| 작업 범위 | TOML 문법 강조, UI·에디터·터미널 줄 높이 설정, 서버 카드 우클릭 메뉴 |

## 1. TOML 문법 강조

Monaco에는 TOML 언어가 내장돼 있지 않아 `.toml` 파일이 일반 텍스트로 보였습니다. Caddyfile과 같은 방식으로 Monarch 토크나이저를 등록했습니다.

- `src/utils/tomlLang.ts`의 `registerTomlLanguage()`를 `MonacoPane`의 `beforeMount`에서 Caddy 등록과 함께 호출합니다.
- 언어 ID는 기존 `languageDetect.ts`의 `toml` 매핑을 그대로 사용합니다. 추가로 `Cargo.lock`, `Pipfile`, `poetry.lock`, `uv.lock` 파일 이름을 등록했습니다.
- 강조 대상과 토큰은 아래와 같습니다. 커스텀 테마(`src/themes/index.ts`)에 규칙이 있는 토큰만 사용해 모든 테마에서 색이 적용됩니다.

| 대상 | 토큰 |
| --- | --- |
| 테이블 헤더 `[table]`, `[[array]]` | `type` |
| 키 (bare, 따옴표 키, `a.b.c` 점 구분 키) | `attribute.name` |
| 문자열 `"…"`, `'…'`, `"""…"""`, `'''…'''`, 이스케이프 | `string`, `string.escape` |
| 정수·실수, 16진·8진·2진, `inf`/`nan`, 날짜·시간(RFC 3339) | `number` 계열 |
| `true` / `false` | `keyword` |
| `#` 주석 | `comment` |

- 주석 토글(`#`)과 괄호·따옴표 자동 닫기를 설정했습니다.
- `3.14` 같은 실수를 키로 오인하지 않도록, 키 뒤의 `.` 다음에 숫자가 오면 키로 보지 않습니다.
- 줄 끝에서 상태를 빠져나오는 규칙은 Monarch에서 동작이 불안정해 쓰지 않고, 여러 줄 문자열 외에는 상태 하나로 처리합니다.

## 2. 줄 높이 설정

환경설정의 폰트 항목에서 UI·에디터·터미널 줄 높이를 각각 바꿀 수 있습니다.

- 설정 값은 글꼴 크기의 배수(`uiLineHeight`, `editorLineHeight`, `terminalLineHeight`)로 저장하고, 화면에는 백분율(100–300%, 10% 단위)로 표시합니다. 입력 칸은 `LineHeightField` 하나로 통일했습니다.
- 새 기본값은 `DEFAULT_LINE_HEIGHT = 1.1`입니다. 에디터 기본값도 1.5에서 1.1로 바뀌었고, 이미 저장된 설정 값은 그대로 유지됩니다.
- UI: `applyUiFont()`가 `--line-height-ui` CSS 변수를 설정하고 `globals.css`의 `html, body, #root`에 적용합니다.
- 터미널: xterm `lineHeight` 옵션에 반영하고, 값이 바뀌면 다시 측정해 `fit` 합니다. 미리보기에 한글 줄을 추가해 줄 간격을 확인할 수 있게 했습니다.
- 대용량 파일 보기(`LargeFileViewer`)는 고정 1.5 대신 에디터 줄 높이 설정을 따릅니다.

## 3. 서버 카드 우클릭 메뉴

시작 화면의 서버 카드에서 우클릭하면 Tauri 기본 메뉴(Reload, Inspect Element)만 나왔습니다. 수정·삭제 버튼은 카드에 마우스를 올려야 보여 찾기 어려웠습니다. 에디터 탭과 같은 Radix `ContextMenu`로 카드 전용 메뉴를 추가했습니다.

| 항목 | 동작 |
| --- | --- |
| 연결 | 카드 클릭과 같음 (첫 시작 디렉토리 → 마지막 경로 → 홈) |
| 접속 정보 수정 | 연필 버튼과 같은 `NewConnectionDialog` 편집 창 |
| 접속 주소 복사 | `user@host[:port]` 복사 (포트 22면 생략) |
| 서버 삭제 | 확인 창 후 삭제, 위험 색(`--error`) 표시 |

- 다른 서버에 연결하는 동안에는 연결·수정·삭제를 비활성화합니다. 주소 복사는 항상 쓸 수 있습니다.
- 카드에 표시하는 주소와 복사하는 주소는 같은 문자열을 씁니다.
- 메뉴 스타일은 `WelcomeScreen.module.css`에 추가했고 색은 CSS 변수를 사용합니다.
- `WelcomeScreen/index.tsx`를 Prettier(작은따옴표, 100자)로 정리하면서 기능과 무관한 줄바꿈·끝 쉼표 일부도 바뀌었습니다.

## 4. 검증 결과와 제한

| 검증 | 결과 |
| --- | --- |
| 프런트 타입·프로덕션 빌드 (`npm run build`) | 통과 |
| 프런트 전체 테스트 (`node --test tests/*.test.mjs`) | 128개 통과 |
| `.toml` 파일 실제 강조 화면 | 미검증 |
| 줄 높이 변경의 실제 화면(UI·에디터·터미널) | 미검증 |
| 서버 카드 우클릭 메뉴 실제 동작 | 미검증 |

알려진 제한: 여러 줄 배열 안에서 줄 맨 앞에 오는 원소 하나짜리 중첩 배열(예: `[1]`)은 테이블 헤더 색으로 보일 수 있습니다.
