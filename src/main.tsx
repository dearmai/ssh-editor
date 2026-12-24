import React from 'react';
import ReactDOM from 'react-dom/client';
import { getCurrentWindow } from '@tauri-apps/api/window';
import App from './App';
import SealWindow from './components/SealWindow';
import LicenseScreen from './components/License/LicenseScreen';
import { licenseStatus, takeCryptoRequest, type LicenseStatus } from './ipc/commands';
import { applyUiFont, effectiveTheme, useSettingsStore } from './stores/settingsStore';
import { installZoom } from './utils/webviewZoom';
import { applyColorTheme, getTheme } from './themes';
import './styles/globals.css';
import './monaco';

/** 탐색기 "보관/해제"로 실행된 메인 창이면 에디터 대신 단독 보관/해제 화면을 그린다 */
async function cryptoRequest() {
  if (getCurrentWindow().label !== 'main') return null;
  try {
    return await takeCryptoRequest();
  } catch {
    return null;
  }
}

/** 라이선스 확인. 실패하면 백엔드가 다른 명령을 모두 거부하므로 등록 화면만 그린다. */
async function checkLicense(): Promise<{ status: LicenseStatus; error?: string }> {
  try {
    return { status: await licenseStatus() };
  } catch (e) {
    const status: LicenseStatus = {
      valid: false, enforced: true, machine: null, expires: null, reason: 'error', path: null,
    };
    return { status, error: String(e) };
  }
}

/** 어떤 화면(라이선스 포함)이든 그리기 전에 저장된 테마·UI 글꼴을 적용한다 */
function applySavedAppearance() {
  const s = useSettingsStore.getState();
  const resolved = effectiveTheme(s);
  s.setResolvedTheme(resolved);
  applyColorTheme(getTheme(resolved === 'dark' ? s.darkTheme : s.lightTheme, resolved));
  applyUiFont(s);
}

void (async () => {
  applySavedAppearance();
  installZoom();
  const root = ReactDOM.createRoot(document.getElementById('root')!);
  const license = await checkLicense();
  if (!license.status.valid) {
    root.render(
      <React.StrictMode>
        <LicenseScreen status={license.status} loadError={license.error} />
      </React.StrictMode>,
    );
    return;
  }
  const req = await cryptoRequest();
  root.render(
    <React.StrictMode>{req ? <SealWindow paths={req.paths} /> : <App />}</React.StrictMode>,
  );
})();
