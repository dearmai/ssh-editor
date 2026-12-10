# SSH Editor 0.2.2 작업내역서

| 항목 | 내용 |
| --- | --- |
| 작업일 | 2026-12-10 |
| 대상 버전 | 0.2.1 → 0.2.2 |
| 대상 환경 | Windows, Tauri v2 / React / Rust(russh) |
| 작업 범위 | DOMPurify 보안 업데이트, 2차 폐쇄망 반입 배포본 교체 |

## 1. DOMPurify 보안 업데이트

`make install`의 `npm install` 단계에서 `npm audit`이 취약점 2건(높음 1, 보통 1)을 보고했습니다. 원인은 직접 의존성 `dompurify` 3.4.17 하나이며, Monaco 0.57.0이 `overrides`로 같은 패키지를 쓰기 때문에 2건으로 집계되었습니다.

| 권고 | 내용 | 영향 범위 |
| --- | --- | --- |
| GHSA-qm7q-q8h9-jg8q | `SAFE_FOR_TEMPLATES` 우회 — 정화 결과를 다시 해석하면 템플릿 표현식이 재조립됨(중첩 `<form>`, 고아 종료 태그) | `< 3.4.18` |
| GHSA-hrxw-jjj6-2g2j | `SAFE_FOR_TEMPLATES` 우회 — 중첩 `<form>`으로 템플릿 표현식 재조립 | `< 3.5.0` |

- `npm audit fix --force`는 Monaco를 0.53.0으로 낮추는 파괴적 변경이라 사용하지 않았습니다.
- `dompurify`를 `^3.5.1`로 올렸습니다. `overrides`(`"dompurify": "$dompurify"`)로 Monaco도 같은 3.5.1을 사용합니다(`npm ls dompurify` 확인). 작업 후 `npm audit` 결과는 취약점 0건입니다.
- 앱은 `SAFE_FOR_TEMPLATES`를 쓰지 않으므로 실제 노출 가능성은 낮았지만, 폐쇄망 반입본에 알려진 취약 버전을 남기지 않기 위해 버전을 올려 다시 배포했습니다.
- 기능 변경은 없습니다.

## 2. 버전 정리와 2차 반입 배포본 교체

- npm·Cargo·Tauri 설정, 잠금 파일, `native.sh`의 버전을 0.2.2로 올리고 CHANGELOG·README를 갱신했습니다.
- `scripts\build-signed.ps1 -Portable`로 서명 포터블을 다시 빌드했습니다(서명 인증서는 0.2.1·1차 반입과 같은 셀프 인증서, 지문 `A07D75A4…`, DigiCert 타임스탬프).
- 2차 반입 폴더의 `SSH Editor_0.2.1_x64-portable.exe`를 `SSH Editor_0.2.2_x64-portable.exe`로 교체했습니다. 인증서와 `SSH-Editor-install-cert.cmd`는 바뀌지 않았습니다.
- 라이선스 서명 비밀값은 0.2.1과 같으므로 0.2.1용으로 발급한 키를 그대로 쓸 수 있습니다. 기기 코드도 바뀌지 않습니다.

## 3. 검증 결과와 제한

| 검증 | 결과 |
| --- | --- |
| `npm audit` | 취약점 0건 |
| 프런트 타입·프로덕션 빌드 | 통과 (Monaco 내장 구버전 정화 모듈 혼입·수정 모듈 누락 시 실패하는 번들 검사 포함) |
| 번들 내 DOMPurify 버전 | `dist/assets`에서 `version="3.5.1"` 확인 |
| 프런트 전체 테스트 | 126개 통과 |
| 서명 포터블 | 서명자 지문·타임스탬프 확인, 작업 PC에서 8초 기동 확인 |
| 라이선스 화면·편집기 Markdown 미리 보기 GUI | 미검증 |
