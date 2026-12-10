import { useEffect, useRef, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { writeText } from '@tauri-apps/plugin-clipboard-manager';
import { licenseRegister, type LicenseStatus } from '../../ipc/commands';
import styles from './LicenseScreen.module.css';

const REASONS: Record<string, string> = {
  missing: '등록된 라이선스가 없습니다.',
  malformed: '라이선스 파일의 키 형식이 올바르지 않습니다.',
  mismatch: '이 PC용 라이선스가 아닙니다.',
  machine: '이 PC의 기기 코드를 읽지 못했습니다. 관리자에게 문의하세요.',
};

/** 라이선스 사유 문구 */
export function licenseReasonText(status: LicenseStatus): string {
  if (status.reason === 'expired') return `라이선스가 ${status.expires ?? ''}에 만료되었습니다.`;
  return REASONS[status.reason ?? ''] ?? '라이선스를 확인하지 못했습니다.';
}

/** 라이선스가 없을 때 에디터 대신 표시하는 등록 화면 */
export default function LicenseScreen({ status, loadError }: { status: LicenseStatus; loadError?: string }) {
  const [key, setKey] = useState('');
  const [error, setError] = useState(loadError ?? '');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    // 다른 창에서 등록하면 이 창도 다시 불러온다
    const unlisten = listen('license-registered', () => window.location.reload());
    return () => {
      void unlisten.then((fn) => fn());
    };
  }, []);

  const copyMachine = async () => {
    if (!status.machine) return;
    try {
      await writeText(status.machine);
    } catch {
      await navigator.clipboard?.writeText(status.machine).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await licenseRegister(key);
      // 등록 성공 — 앱을 처음부터 다시 그린다 (에디터 화면으로 전환)
      window.location.reload();
    } catch (err) {
      setError(String(err));
      setBusy(false);
    }
  };

  return (
    <div className={styles.screen}>
      <div className={styles.card}>
        <div className={styles.brand}>SSH Editor</div>
        <h1 className={styles.title}>라이선스 등록</h1>
        <p className={styles.reason} role="status">
          {licenseReasonText(status)}
        </p>
        <p className={styles.help}>
          아래 기기 코드를 관리자에게 전달하고 발급받은 라이선스 키를 입력하세요.
        </p>

        <div className={styles.machine}>
          <span className={styles.machineLabel}>기기 코드</span>
          <strong className={styles.machineCode}>{status.machine ?? '—'}</strong>
          {status.machine && (
            <button type="button" className={styles.copyBtn} onClick={copyMachine}>
              {copied ? '복사됨' : '복사'}
            </button>
          )}
        </div>

        {status.machine && (
          <form className={styles.form} onSubmit={submit}>
            <label className={styles.label}>
              라이선스 키
              <input
                ref={inputRef}
                className={styles.input}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                required
                autoComplete="off"
                spellCheck={false}
                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              />
            </label>
            <button type="submit" className={styles.submitBtn} disabled={busy || !key.trim()}>
              {busy ? '확인 중...' : '등록'}
            </button>
          </form>
        )}

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {status.path && <p className={styles.path}>확인한 파일: {status.path}</p>}
      </div>
    </div>
  );
}
