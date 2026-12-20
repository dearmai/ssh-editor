import * as ContextMenu from '@radix-ui/react-context-menu';
import { Copy, FolderOpen, Loader2, Pencil, Plug, Plus, Server, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useConnectionStore } from '../../../stores/connectionStore';
import { confirm } from '../../../stores/confirmStore';
import { useFileTreeStore } from '../../../stores/fileTreeStore';
import type { ConnectionProfile } from '../../../types';
import NewConnectionDialog from '../../Dialogs/NewConnectionDialog';
import styles from './WelcomeScreen.module.css';

const CANCEL_SHOW_DELAY = 3000;
const CONNECT_TIMEOUT = 30000;

function ConnectedEmptyState() {
  const { activeConnections, selectedSessionId } = useConnectionStore();
  const conn = activeConnections.find((c) => c.sessionId === selectedSessionId);

  return (
    <div className={styles.screen}>
      <div className={styles.appHeader}>
        <FolderOpen size={36} className={styles.appIcon} />
        <h1 className={styles.appTitle}>{conn ? conn.profile.name : '연결됨'}</h1>
        <p className={styles.appSub}>좌측 파일 트리에서 파일을 선택하세요</p>
      </div>
    </div>
  );
}

export default function WelcomeScreen() {
  const { profiles, activeConnections, selectedSessionId, connect, removeProfile } =
    useConnectionStore();
  const { setRootPath, loadDir } = useFileTreeStore();

  const [showDialog, setShowDialog] = useState(false);
  const [editTarget, setEditTarget] = useState<ConnectionProfile | null>(null);
  const [connecting, setConnecting] = useState<string | null>(null);
  const [showCancel, setShowCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancelledRef = useRef(false);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const isConnected =
    !!selectedSessionId && activeConnections.some((c) => c.sessionId === selectedSessionId);

  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  };

  const handleCancel = () => {
    cancelledRef.current = true;
    clearTimers();
    setConnecting(null);
    setShowCancel(false);
  };

  const handleDelete = async (profile: ConnectionProfile) => {
    const ok = await confirm({
      title: '서버 삭제',
      message: (
        <>
          <strong>{profile.name}</strong> 서버를 목록에서 삭제할까요?
        </>
      ),
      confirmLabel: '삭제',
      danger: true,
    });
    if (ok) removeProfile(profile.id);
  };

  const handleConnect = async (profile: ConnectionProfile, startPath?: string) => {
    cancelledRef.current = false;
    setConnecting(profile.id);
    setShowCancel(false);
    setError(null);

    timersRef.current.push(
      setTimeout(() => {
        if (!cancelledRef.current) setShowCancel(true);
      }, CANCEL_SHOW_DELAY),
    );
    timersRef.current.push(
      setTimeout(() => {
        if (!cancelledRef.current) {
          cancelledRef.current = true;
          setConnecting(null);
          setShowCancel(false);
          setError('연결 시간이 초과되었습니다 (30초).');
        }
      }, CONNECT_TIMEOUT),
    );

    try {
      const rootPath =
        startPath ??
        profile.directories?.[0] ??
        profile.lastPath ??
        `/home/${profile.username || 'root'}`;
      const sessionId = await connect(profile, rootPath);
      if (cancelledRef.current) return;
      setRootPath(sessionId, rootPath);
      await loadDir(sessionId, rootPath);
    } catch (e) {
      if (!cancelledRef.current) setError(String(e));
    } finally {
      clearTimers();
      if (!cancelledRef.current) {
        setConnecting(null);
        setShowCancel(false);
      }
    }
  };

  useEffect(() => () => clearTimers(), []);

  if (isConnected) {
    return <ConnectedEmptyState />;
  }

  return (
    <div className={styles.screen}>
      <div className={styles.appHeader}>
        <Server size={36} className={styles.appIcon} />
        <h1 className={styles.appTitle}>SSH Editor</h1>
        <p className={styles.appSub}>연결할 서버를 선택하세요</p>
      </div>

      {error && (
        <div className={styles.error} onClick={() => setError(null)}>
          {error}
        </div>
      )}

      {connecting && (
        <div className={styles.connectingBanner}>
          <Loader2 size={16} className={styles.spinner} />
          <span>
            <strong>{profiles.find((p) => p.id === connecting)?.name ?? connecting}</strong>에 연결
            중...
          </span>
          {showCancel && (
            <button className={styles.cancelBtn} onClick={handleCancel}>
              <X size={14} />
              취소
            </button>
          )}
        </div>
      )}

      {profiles.length === 0 ? (
        <div className={styles.empty}>
          <p>저장된 서버가 없습니다.</p>
          <p>아래 버튼으로 새 연결을 추가하세요.</p>
        </div>
      ) : (
        <div className={styles.connections}>
          <div className={styles.group}>
            <div className={styles.groupTitle}>저장된 서버</div>
            <div className={styles.cards}>
              {profiles.map((profile) => {
                const shortName = profile.name;
                const isConn = connecting === profile.id;
                const dirs = profile.directories ?? [];
                const address = `${profile.username}@${profile.hostname}${
                  profile.port !== 22 ? `:${profile.port}` : ''
                }`;
                const busy = !!connecting;
                return (
                  <ContextMenu.Root key={profile.id}>
                    <ContextMenu.Trigger asChild>
                      <div className={`${styles.card} ${isConn ? styles.connecting : ''}`}>
                        <div className={styles.cardActions}>
                          <button
                            className={styles.cardActionBtn}
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditTarget(profile);
                            }}
                            disabled={!!connecting}
                            title="접속 정보 수정"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            className={styles.cardActionBtn}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(profile);
                            }}
                            disabled={!!connecting}
                            title="서버 삭제"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                        <button
                          className={styles.cardMain}
                          onClick={() => handleConnect(profile)}
                          disabled={!!connecting}
                        >
                          {isConn ? (
                            <Loader2 size={14} className={styles.cardSpinner} />
                          ) : (
                            <Server size={14} className={styles.cardIcon} />
                          )}
                          <span className={styles.cardName} title={profile.name}>
                            {shortName}
                          </span>
                          <span className={styles.cardMeta}>{address}</span>
                        </button>
                        {dirs.length > 0 && (
                          <div className={styles.dirChips}>
                            {dirs.map((dir) => (
                              <button
                                key={dir}
                                className={styles.dirChip}
                                onClick={() => handleConnect(profile, dir)}
                                disabled={!!connecting}
                                title={`${dir} 에서 열기`}
                              >
                                <FolderOpen size={11} />
                                {dir.split('/').filter(Boolean).pop() ?? dir}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </ContextMenu.Trigger>
                    <ContextMenu.Portal>
                      <ContextMenu.Content className={styles.ctxMenu}>
                        <ContextMenu.Item
                          className={styles.ctxItem}
                          disabled={busy}
                          onSelect={() => handleConnect(profile)}
                        >
                          <Plug size={12} /> 연결
                        </ContextMenu.Item>
                        <ContextMenu.Separator className={styles.ctxSeparator} />
                        <ContextMenu.Item
                          className={styles.ctxItem}
                          disabled={busy}
                          onSelect={() => setEditTarget(profile)}
                        >
                          <Pencil size={12} /> 접속 정보 수정
                        </ContextMenu.Item>
                        <ContextMenu.Item
                          className={styles.ctxItem}
                          onSelect={() => navigator.clipboard?.writeText(address).catch(() => {})}
                        >
                          <Copy size={12} /> 접속 주소 복사
                        </ContextMenu.Item>
                        <ContextMenu.Separator className={styles.ctxSeparator} />
                        <ContextMenu.Item
                          className={`${styles.ctxItem} ${styles.ctxDanger}`}
                          disabled={busy}
                          onSelect={() => handleDelete(profile)}
                        >
                          <Trash2 size={12} /> 서버 삭제
                        </ContextMenu.Item>
                      </ContextMenu.Content>
                    </ContextMenu.Portal>
                  </ContextMenu.Root>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <button className={styles.addBtn} onClick={() => setShowDialog(true)}>
        <Plus size={14} />새 서버 추가
      </button>

      <NewConnectionDialog open={showDialog} onClose={() => setShowDialog(false)} />
      <NewConnectionDialog
        open={!!editTarget}
        editProfile={editTarget}
        onClose={() => setEditTarget(null)}
      />
    </div>
  );
}
