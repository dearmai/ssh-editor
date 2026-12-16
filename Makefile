# ============================================================================
#  SSH Editor - 크로스플랫폼 빌드 환경 Makefile
#  개발환경 점검/세팅(env-*)과 설치파일 빌드/설치(setup)를 제공한다.
#
#  주요 타깃:
#    make              도움말
#    make env-check    개발 도구 설치 여부 점검 (누락 시 비정상 종료)
#    make env-setup    개발 도구 자동 설치 (Win: D:/devtools 에 직접 다운로드 / mac: brew+rustup)
#    make deps         npm 의존성 설치
#    make install      빌드 후 설치
#                        Win: NSIS/MSI 무인 설치
#                        mac: .app 빌드 후 /Applications 에 설치
#    make dev          개발 모드 실행
#    make build        배포 빌드 (Win: build/windows/ 설치판 / mac·Linux: build/release/)
#    make portable     무설치(포터블) 실행파일 빌드 → build/windows-portable/ (Windows 전용)
#    make signed       코드사인 배포 빌드 (Windows 전용, 설치판+포터블)
#    make setup        make install 별칭 (하위호환)
#    make verify       타입 검증 (tsc + cargo check)
#    make clean        빌드 산출물 정리
#    make license-secret             라이선스 서명 비밀값(LICENSE_SECRET)을 .env에 생성 (처음 한 번)
#    make license MACHINE=XXXX-XXXX EXPIRES=YYYY-MM-DD [SERIAL=N]  라이선스 키 발급
#
#  ⚠ Windows에는 make가 기본 탑재되지 않음:
#       env-setup 스크립트가 D:/devtools/make 에 설치함 (아래 첫 명령)
#     make 없이 직접 실행할 수도 있음:
#       powershell -ExecutionPolicy Bypass -File scripts/check-env.ps1
#       powershell -ExecutionPolicy Bypass -File scripts/setup-env.ps1
#       powershell -ExecutionPolicy Bypass -File scripts/install-app.ps1
# ============================================================================

# ── OS 감지 ────────────────────────────────────────────────────────────────
ifeq ($(OS),Windows_NT)
  PLATFORM := windows
else
  UNAME_S := $(shell uname -s)
  ifeq ($(UNAME_S),Darwin)
    PLATFORM := macos
  else
    PLATFORM := linux
  endif
endif

.DEFAULT_GOAL := help
.PHONY: help env-check env-setup setup install deps dev build portable signed native verify frontend rust clean license license-secret

# ============================================================================
#  Windows
# ============================================================================
ifeq ($(PLATFORM),windows)

PS := powershell -NoProfile -ExecutionPolicy Bypass -File

env-check:
	@$(PS) scripts/check-env.ps1

env-setup:
	@$(PS) scripts/setup-env.ps1

deps:
	npm install

# 빌드 후 무인 설치 (NSIS /S, MSI /qn /norestart)
install: deps
	@$(PS) scripts/install-app.ps1

# 하위호환: 기존 make setup 은 make install 과 동일
setup: install

dev:
	npm run tauri:dev

# 설치판: build/windows/ (NSIS *-setup.exe, *.msi)
build:
	@$(PS) scripts/build-installer.ps1

# 무설치판: build/windows-portable/ssh-editor.exe + app/ (설정·WebView2 데이터는 옆 data/ 폴더)
portable:
	npm run tauri:portable

# 셀프 인증서로 서명한 설치판(NSIS)+포터블 빌드 (처음 한 번 scripts/codesign-cert.ps1 필요)
signed:
	npm run tauri:signed

native: build

verify:
	npm run build
	cd src-tauri && cargo check

clean:
	@powershell -NoProfile -ExecutionPolicy Bypass -Command "if (Test-Path build) { Remove-Item -Recurse -Force build }; if (Test-Path src-tauri/target) { Remove-Item -Recurse -Force src-tauri/target }; if (Test-Path dist) { Remove-Item -Recurse -Force dist }"

# ============================================================================
#  macOS / Linux
# ============================================================================
else

env-check:
	@bash scripts/check-env.sh

env-setup:
	@bash scripts/setup-env.sh

deps:
	npm install

# macOS: /Applications / Linux: 사용자 홈에 바이너리와 앱 메뉴 설치
install: deps
	@bash scripts/install-app.sh

# 하위호환: 기존 make setup 은 make install 과 동일
setup: install

dev:
	npm run native

build:
	npm run native:release

native: build

verify:
	npm run build
	@if [ "$(PLATFORM)" = linux ] && ! pkg-config --exists webkit2gtk-4.1; then \
		bash scripts/linux-container.sh cargo check --locked --manifest-path src-tauri/Cargo.toml; \
	else \
		if [ -f "$$HOME/.cargo/env" ]; then . "$$HOME/.cargo/env"; fi; \
		cd src-tauri && cargo check --locked; \
	fi

portable:
	@echo "make portable 은 Windows 전용입니다." && exit 1

signed:
	@echo "make signed 는 Windows 전용입니다." && exit 1

clean:
	rm -rf build src-tauri/target dist

endif

# ============================================================================
#  공통: 라이선스 (모든 OS 동일 — node 사용)
# ============================================================================
license:
	@node scripts/license.mjs --machine "$(MACHINE)" --expires "$(EXPIRES)" $(if $(SERIAL),--serial "$(SERIAL)")

license-secret:
	@node scripts/license.mjs --init

# ============================================================================
#  공통: 도움말
# ============================================================================
help:
	@echo ""
	@echo "SSH Editor - 빌드 환경 (감지된 플랫폼: $(PLATFORM))"
	@echo ""
	@echo "  make env-check   개발 도구 설치 여부 점검"
	@echo "  make env-setup   개발 도구 자동 설치"
	@echo "  make deps        npm 의존성 설치"
	@echo "  make install     빌드 후 설치 (mac: /Applications, Linux: ~/.local)"
	@echo "  make dev         개발 모드 실행"
	@echo "  make build       배포 빌드 (설치파일/번들 생성)"
	@echo "  make portable    무설치(포터블) 실행파일 빌드 (Windows 전용)"
	@echo "  make signed      코드사인 배포 빌드 (Windows 전용)"
	@echo "  make setup       make install 별칭 (하위호환)"
	@echo "  make verify      타입 검증 (tsc + cargo check)"
	@echo "  make clean       빌드 산출물 정리"
	@echo "  make license-secret   라이선스 서명 비밀값 생성 (.env, 처음 한 번)"
	@echo "  make license MACHINE=XXXX-XXXX EXPIRES=YYYY-MM-DD   라이선스 키 발급"
	@echo ""
