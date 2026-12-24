import * as Dialog from '@radix-ui/react-dialog';
import { ChevronDown, Download, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ConnectCancelledError, useConnectionStore } from '../../stores/connectionStore';
import { useFileTreeStore } from '../../stores/fileTreeStore';
import type { AuthType, ConnectionProfile, ProxyType, SshConfigHost } from '../../types';
import { parseProxyJump } from '../../utils/proxyJump';
import { serverColor } from '../../utils/serverColor';
import { cn } from '../../styles/ui';
import styles from './Dialog.styles';
import PasswordInput from './PasswordInput';
import ServerColorPicker from './ServerColorPicker';

interface JumpForm {
  hostname: string;
  port: string;
  username: string;
  authType: AuthType;
  password: string;
  identityFile: string;
}

interface ProxyForm {
  type: 'none' | ProxyType;
  host: string;
  port: string;
  username: string;
  password: string;
  insecure: boolean;
}

const EMPTY_PROXY: ProxyForm = {
  type: 'none', host: '', port: '', username: '', password: '', insecure: false,
};

const DEFAULT_PROXY_PORT: Record<ProxyType, number> = { http: 8080, https: 443, socks5: 1080 };

const PROXY_TYPES: { value: ProxyForm['type']; label: string }[] = [
  { value: 'none', label: '없음' },
  { value: 'http', label: 'HTTP' },
  { value: 'https', label: 'HTTPS' },
  { value: 'socks5', label: 'SOCKS5' },
];

const emptyJump = (): JumpForm => ({
  hostname: '', port: '22', username: '', authType: 'agent', password: '', identityFile: '',
});

interface Props {
  open: boolean;
  onClose: () => void;
  /** 지정 시 편집 모드 — 해당 프로필을 수정/저장 (연결하지 않음) */
  editProfile?: ConnectionProfile | null;
}

export default function NewConnectionDialog({ open, onClose, editProfile }: Props) {
  const { addProfile, updateProfile, connect, sshConfigHosts, loadAll } = useConnectionStore();
  const { setRootPath, loadDir } = useFileTreeStore();
  const isEdit = !!editProfile;

  const [form, setForm] = useState({
    name: '',
    hostname: '',
    port: '22',
    username: '',
    authType: 'agent' as 'password' | 'publicKey' | 'agent',
    password: '',
    identityFile: '',
    saveProfile: true,
    sftpOnly: false,
    separateSessions: false,
    largeFileView: false,
    color: '',
  });
  // 접속 실패·중단 후 다시 시도해도 같은 서버가 중복 저장되지 않도록 창을 열 때 한 번만 정한다
  const draftId = useRef('');
  const [directories, setDirectories] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [jumps, setJumps] = useState<JumpForm[]>([]);
  const [proxy, setProxy] = useState<ProxyForm>(EMPTY_PROXY);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    if (open && sshConfigHosts.length === 0) {
      loadAll();
    }
  }, [open]);

  // 다이얼로그가 열릴 때 폼 초기화 — 편집 모드면 프로필 값으로 채움
  useEffect(() => {
    if (!open) return;
    draftId.current = crypto.randomUUID();
    setError('');
    setShowImport(false);
    if (editProfile) {
      setForm({
        name: editProfile.name ?? '',
        hostname: editProfile.hostname ?? '',
        port: String(editProfile.port ?? 22),
        username: editProfile.username ?? '',
        authType: editProfile.authType,
        password: editProfile.password ?? '',
        identityFile: editProfile.identityFile ?? '',
        saveProfile: true,
        sftpOnly: !!editProfile.sftpOnly,
        separateSessions: !!editProfile.separateSessions,
        largeFileView: !!editProfile.largeFileView,
        color: serverColor(editProfile) ?? '',
      });
      setDirectories(editProfile.directories ?? []);
      setJumps(
        (editProfile.jumpHosts ?? []).map((j) => ({
          hostname: j.hostname,
          port: String(j.port ?? 22),
          username: j.username ?? '',
          authType: j.authType,
          password: j.password ?? '',
          identityFile: j.identityFile ?? '',
        })),
      );
      const p = editProfile.proxy;
      setProxy(
        p
          ? {
              type: p.type,
              host: p.host,
              port: String(p.port),
              username: p.username ?? '',
              password: p.password ?? '',
              insecure: !!p.insecure,
            }
          : EMPTY_PROXY,
      );
      setShowAdvanced(!!p || (editProfile.jumpHosts?.length ?? 0) > 0);
    } else {
      setForm({
        name: '', hostname: '', port: '22', username: '',
        authType: 'agent', password: '', identityFile: '', saveProfile: true, sftpOnly: false,
        separateSessions: false, largeFileView: false, color: '',
      });
      setDirectories([]);
      setJumps([]);
      setProxy(EMPTY_PROXY);
      setShowAdvanced(false);
    }
  }, [open, editProfile]);

  const handleImport = (host: SshConfigHost) => {
    setForm((prev) => ({
      ...prev,
      name: prev.name || host.alias,
      hostname: host.hostname,
      port: String(host.port ?? 22),
      username: host.user ?? prev.username,
      authType: host.identityFile ? 'publicKey' : 'agent',
      identityFile: host.identityFile ?? prev.identityFile,
    }));
    const jumpHosts = parseProxyJump(host.proxyJump, sshConfigHosts);
    setJumps(
      jumpHosts.map((j) => ({
        hostname: j.hostname,
        port: String(j.port),
        username: j.username,
        authType: j.authType,
        password: '',
        identityFile: j.identityFile ?? '',
      })),
    );
    if (jumpHosts.length > 0) setShowAdvanced(true);
    setShowImport(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.hostname.trim()) {
      setError('호스트를 입력하세요.');
      return;
    }

    if (proxy.type !== 'none' && !proxy.host.trim()) {
      setError('프록시 호스트를 입력하세요.');
      return;
    }

    setLoading(true);
    setError('');

    const jumpHosts = jumps
      .filter((j) => j.hostname.trim())
      .map((j) => ({
        hostname: j.hostname.trim(),
        port: parseInt(j.port) || 22,
        username: j.username.trim(),
        authType: j.authType,
        password: j.authType === 'password' ? j.password : undefined,
        identityFile: j.authType === 'publicKey' ? j.identityFile.trim() : undefined,
      }));
    const proxyConfig =
      proxy.type === 'none'
        ? null
        : {
            type: proxy.type,
            host: proxy.host.trim(),
            port: parseInt(proxy.port) || DEFAULT_PROXY_PORT[proxy.type],
            username: proxy.username.trim() || undefined,
            password: proxy.username.trim() ? proxy.password : undefined,
            insecure: proxy.type === 'https' ? proxy.insecure : undefined,
          };

    const dirs = directories.map((d) => d.trim()).filter(Boolean);
    const profile: ConnectionProfile = {
      id: editProfile?.id ?? draftId.current,
      name: form.name || `${form.username}@${form.hostname}`,
      hostname: form.hostname.trim(),
      port: parseInt(form.port) || 22,
      username: form.username.trim(),
      authType: form.authType,
      password: form.authType === 'password' ? form.password : undefined,
      identityFile: form.authType === 'publicKey' ? form.identityFile.trim() : undefined,
      lastPath: editProfile?.lastPath,
      directories: dirs,
      jumpHosts,
      proxy: proxyConfig,
      sftpOnly: form.sftpOnly,
      separateSessions: form.separateSessions,
      largeFileView: form.largeFileView,
      color: form.color || undefined,
    };

    try {
      // 편집 모드: 저장만 하고 연결하지 않음
      if (isEdit) {
        await updateProfile(profile);
        onClose();
        return;
      }
      if (form.saveProfile) {
        await addProfile(profile);
      }
      const rootPath = dirs[0] ?? `/home/${profile.username || 'root'}`;
      const sessionId = await connect(profile, rootPath);
      setRootPath(sessionId, rootPath);
      await loadDir(sessionId, rootPath);
      onClose();
    } catch (e) {
      if (!(e instanceof ConnectCancelledError)) setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  const set = (field: keyof typeof form, value: string | boolean) =>
    setForm((prev) => ({ ...prev, [field]: value }));
  const setJump = (i: number, patch: Partial<JumpForm>) =>
    setJumps((arr) => arr.map((j, k) => (k === i ? { ...j, ...patch } : j)));
  const setProxyField = (patch: Partial<ProxyForm>) => setProxy((prev) => ({ ...prev, ...patch }));

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.content}>
          <div className={styles.header}>
            <Dialog.Title className={styles.title}>{isEdit ? 'SSH 연결 수정' : '새 SSH 연결'}</Dialog.Title>
            <Dialog.Close className={styles.closeBtn}>
              <X size={16} />
            </Dialog.Close>
          </div>

          {/* .ssh/config 가져오기 */}
          {sshConfigHosts.length > 0 && (
            <div className={styles.importSection}>
              <button
                type="button"
                className={styles.importToggle}
                onClick={() => setShowImport((v) => !v)}
              >
                <Download size={13} />
                .ssh/config에서 가져오기
                <ChevronDown
                  size={13}
                  style={{ transform: showImport ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}
                />
              </button>
              {showImport && (
                <div className={styles.importList}>
                  {sshConfigHosts.map((host) => (
                    <button
                      key={host.alias}
                      type="button"
                      className={styles.importItem}
                      onClick={() => handleImport(host)}
                    >
                      <span className={styles.importName}>{host.alias}</span>
                      <span className={styles.importMeta}>
                        {host.user ? `${host.user}@` : ''}{host.hostname}
                        {host.port && host.port !== 22 ? `:${host.port}` : ''}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className={styles.form}>
            <div className={styles.field}>
              <label className={styles.label}>연결 이름 (선택)</label>
              <input
                value={form.name}
                onChange={(e) => set('name', e.target.value)}
                placeholder="예: 개발 서버"
              />
            </div>

            <div className={styles.field}>
              <span className={styles.label}>색상 (선택)</span>
              <ServerColorPicker value={form.color} onChange={(color) => set('color', color)} />
            </div>

            <div className={styles.row}>
              <div className={styles.field} style={{ flex: 1 }}>
                <label className={styles.label}>호스트 *</label>
                <input
                  value={form.hostname}
                  onChange={(e) => set('hostname', e.target.value)}
                  placeholder="192.168.1.100"
                  required
                />
              </div>
              <div className={styles.field} style={{ width: 'calc(var(--ui-scale) * 80px)' }}>
                <label className={styles.label}>포트</label>
                <input
                  type="number"
                  value={form.port}
                  onChange={(e) => set('port', e.target.value)}
                  min={1}
                  max={65535}
                />
              </div>
            </div>

            <div className={styles.field}>
              <label className={styles.label}>사용자명</label>
              <input
                value={form.username}
                onChange={(e) => set('username', e.target.value)}
                placeholder="ubuntu"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>인증 방식</label>
              <div className={styles.radioGroup}>
                <label className={styles.radio}>
                  <input
                    type="radio"
                    name="authType"
                    value="agent"
                    checked={form.authType === 'agent'}
                    onChange={() => set('authType', 'agent')}
                  />
                  SSH 키 (기본)
                </label>
                <label className={styles.radio}>
                  <input
                    type="radio"
                    name="authType"
                    value="publicKey"
                    checked={form.authType === 'publicKey'}
                    onChange={() => set('authType', 'publicKey')}
                  />
                  키 파일 지정
                </label>
                <label className={styles.radio}>
                  <input
                    type="radio"
                    name="authType"
                    value="password"
                    checked={form.authType === 'password'}
                    onChange={() => set('authType', 'password')}
                  />
                  비밀번호
                </label>
              </div>
            </div>

            {form.authType === 'password' && (
              <div className={styles.field}>
                <label className={styles.label}>비밀번호</label>
                <PasswordInput
                  value={form.password}
                  onChange={(e) => set('password', e.target.value)}
                  autoComplete="current-password"
                />
              </div>
            )}

            {form.authType === 'publicKey' && (
              <div className={styles.field}>
                <label className={styles.label}>키 파일 경로</label>
                <input
                  value={form.identityFile}
                  onChange={(e) => set('identityFile', e.target.value)}
                  placeholder="~/.ssh/id_ed25519"
                />
              </div>
            )}

            {/* 점프 호스트 · 프록시 */}
            <button
              type="button"
              className={styles.importToggle}
              onClick={() => setShowAdvanced((v) => !v)}
            >
              점프 호스트 · 프록시
              {(jumps.length > 0 || proxy.type !== 'none') && (
                <span className={styles.importMeta}>
                  {[
                    jumps.length > 0 ? `점프 ${jumps.length}` : '',
                    proxy.type !== 'none' ? proxy.type.toUpperCase() : '',
                  ].filter(Boolean).join(' · ')}
                </span>
              )}
              <ChevronDown
                size={13}
                style={{ transform: showAdvanced ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}
              />
            </button>

            {showAdvanced && (
              <div className={styles.advanced}>
                <div className={styles.field}>
                  <label className={styles.label}>점프 호스트 (ProxyJump · 위에서부터 순서대로 경유)</label>
                  {jumps.map((j, i) => (
                    <div key={i} className={styles.jumpCard}>
                      <div className={styles.row} style={{ gap: 6 }}>
                        <input
                          value={j.username}
                          onChange={(e) => setJump(i, { username: e.target.value })}
                          placeholder="사용자"
                          style={{ width: 'calc(var(--ui-scale) * 90px)' }}
                        />
                        <input
                          value={j.hostname}
                          onChange={(e) => setJump(i, { hostname: e.target.value })}
                          placeholder="bastion.example.com"
                          style={{ flex: 1, minWidth: 0 }}
                        />
                        <input
                          type="number"
                          value={j.port}
                          onChange={(e) => setJump(i, { port: e.target.value })}
                          min={1}
                          max={65535}
                          style={{ width: 'calc(var(--ui-scale) * 64px)' }}
                        />
                        <button
                          type="button"
                          className={styles.iconRemoveBtn}
                          onClick={() => setJumps((arr) => arr.filter((_, k) => k !== i))}
                          title="제거"
                        >
                          <X size={14} />
                        </button>
                      </div>
                      <div className={styles.row} style={{ gap: 6 }}>
                        <select
                          className={styles.select}
                          value={j.authType}
                          onChange={(e) => setJump(i, { authType: e.target.value as AuthType })}
                        >
                          <option value="agent">SSH 키 (기본)</option>
                          <option value="publicKey">키 파일 지정</option>
                          <option value="password">비밀번호</option>
                        </select>
                        {j.authType === 'password' && (
                          <PasswordInput
                            value={j.password}
                            onChange={(e) => setJump(i, { password: e.target.value })}
                            placeholder="비밀번호"
                            style={{ flex: 1, minWidth: 0 }}
                          />
                        )}
                        {j.authType === 'publicKey' && (
                          <input
                            value={j.identityFile}
                            onChange={(e) => setJump(i, { identityFile: e.target.value })}
                            placeholder="~/.ssh/id_ed25519"
                            style={{ flex: 1, minWidth: 0 }}
                          />
                        )}
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    className={styles.addDirBtn}
                    onClick={() => setJumps((arr) => [...arr, emptyJump()])}
                  >
                    <Plus size={13} />
                    점프 호스트 추가
                  </button>
                </div>

                <div className={styles.field}>
                  <label className={styles.label}>프록시 (첫 번째 접속 구간에 적용)</label>
                  <div className={styles.segGroup}>
                    {PROXY_TYPES.map((t) => (
                      <button
                        key={t.value}
                        type="button"
                        className={cn(styles.segBtn, proxy.type === t.value && styles.segActive)}
                        onClick={() => setProxyField({ type: t.value })}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {proxy.type !== 'none' && (
                  <>
                    <div className={styles.row}>
                      <div className={styles.field} style={{ flex: 1 }}>
                        <label className={styles.label}>프록시 호스트 *</label>
                        <input
                          value={proxy.host}
                          onChange={(e) => setProxyField({ host: e.target.value })}
                          placeholder="proxy.example.com"
                        />
                      </div>
                      <div className={styles.field} style={{ width: 'calc(var(--ui-scale) * 80px)' }}>
                        <label className={styles.label}>포트</label>
                        <input
                          type="number"
                          value={proxy.port}
                          onChange={(e) => setProxyField({ port: e.target.value })}
                          placeholder={String(DEFAULT_PROXY_PORT[proxy.type])}
                          min={1}
                          max={65535}
                        />
                      </div>
                    </div>
                    <div className={styles.row}>
                      <div className={styles.field} style={{ flex: 1 }}>
                        <label className={styles.label}>프록시 사용자 (선택)</label>
                        <input
                          value={proxy.username}
                          onChange={(e) => setProxyField({ username: e.target.value })}
                          autoComplete="off"
                        />
                      </div>
                      <div className={styles.field} style={{ flex: 1 }}>
                        <label className={styles.label}>프록시 비밀번호</label>
                        <PasswordInput
                          value={proxy.password}
                          onChange={(e) => setProxyField({ password: e.target.value })}
                          autoComplete="off"
                        />
                      </div>
                    </div>
                    {proxy.type === 'https' && (
                      <label className={styles.checkLabel}>
                        <input
                          type="checkbox"
                          checked={proxy.insecure}
                          onChange={(e) => setProxyField({ insecure: e.target.checked })}
                        />
                        프록시 인증서 검증 생략 (자체 서명 인증서)
                      </label>
                    )}
                  </>
                )}
              </div>
            )}

            {/* 시작 디렉토리 (복수) */}
            <div className={styles.field}>
              <label className={styles.label}>
                시작 디렉토리 (선택, 복수 가능 · 첫 번째가 기본)
              </label>
              {directories.map((dir, i) => (
                <div key={i} className={styles.row} style={{ gap: 6 }}>
                  <input
                    value={dir}
                    onChange={(e) =>
                      setDirectories((arr) => arr.map((d, j) => (j === i ? e.target.value : d)))
                    }
                    placeholder="/var/www 또는 /home/ubuntu/project"
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    className={styles.iconRemoveBtn}
                    onClick={() => setDirectories((arr) => arr.filter((_, j) => j !== i))}
                    title="제거"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className={styles.addDirBtn}
                onClick={() => setDirectories((arr) => [...arr, ''])}
              >
                <Plus size={13} />
                디렉토리 추가
              </button>
            </div>

            <label className={styles.checkLabel} title="셸 로그인이 막힌 서버(ForceCommand internal-sftp 등)">
              <input
                type="checkbox"
                checked={form.sftpOnly}
                onChange={(e) => set('sftpOnly', e.target.checked)}
              />
              SFTP 전용 서버 (터미널 사용 안 함)
            </label>

            <label
              className={styles.checkLabel}
              title="보안 프로그램 등으로 한 SSH 연결에서 여러 채널을 열 수 없는 서버용. 터미널과 명령 실행마다 SSH에 따로 로그인합니다."
            >
              <input
                type="checkbox"
                checked={form.separateSessions}
                onChange={(e) => set('separateSessions', e.target.checked)}
              />
              SSH를 별도 세션으로 연결 (터미널과 SFTP 분리)
            </label>

            <label
              className={styles.checkLabel}
              title="끄면 환경설정의 원격 일반 파일 한도를 넘는 파일은 열지 않고 다운로드만 안내합니다."
            >
              <input
                type="checkbox"
                checked={form.largeFileView}
                onChange={(e) => set('largeFileView', e.target.checked)}
              />
              대용량 파일 열기 사용 (보기 모드 · tail -f · 서버 검색)
            </label>

            {!isEdit && (
              <label className={styles.checkLabel}>
                <input
                  type="checkbox"
                  checked={form.saveProfile}
                  onChange={(e) => set('saveProfile', e.target.checked)}
                />
                서버 목록에 저장
              </label>
            )}

            {error && <div className={styles.error}>{error}</div>}

            <div className={styles.buttons}>
              <Dialog.Close className={styles.cancelBtn}>취소</Dialog.Close>
              <button type="submit" className={styles.submitBtn} disabled={loading}>
                {isEdit ? '저장' : loading ? '연결 중...' : '연결'}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
