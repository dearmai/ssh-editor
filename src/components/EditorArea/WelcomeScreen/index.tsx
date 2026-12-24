import * as ContextMenu from '@radix-ui/react-context-menu';
import {
  Check,
  ChevronRight,
  Copy,
  FolderOpen,
  Loader2,
  Palette,
  Pencil,
  Plug,
  Plus,
  Server,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { ConnectCancelledError, useConnectionStore } from '../../../stores/connectionStore';
import { confirm } from '../../../stores/confirmStore';
import { useFileTreeStore } from '../../../stores/fileTreeStore';
import type { ConnectionProfile } from '../../../types';
import NewConnectionDialog from '../../Dialogs/NewConnectionDialog';
import { useColorTheme } from '../../../hooks/useColorTheme';
import { readableOn } from '../../../themes';
import { SERVER_COLORS, serverColor } from '../../../utils/serverColor';
import { cn } from '../../../styles/ui';
import styles from './WelcomeScreen.styles';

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
  const { profiles, activeConnections, selectedSessionId, connect, removeProfile, updateProfile } =
    useConnectionStore();
  const { setRootPath, loadDir } = useFileTreeStore();
  const colorTheme = useColorTheme();

  const [showDialog, setShowDialog] = useState(false);
  const [editTarget, setEditTarget] = useState<ConnectionProfile | null>(null);
  const connecting = useConnectionStore((s) => s.connecting?.profileId ?? null);
  const [error, setError] = useState<string | null>(null);

  const isConnected =
    !!selectedSessionId && activeConnections.some((c) => c.sessionId === selectedSessionId);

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
    setError(null);
    try {
      const rootPath =
        startPath ??
        profile.directories?.[0] ??
        profile.lastPath ??
        `/home/${profile.username || 'root'}`;
      const sessionId = await connect(profile, rootPath);
      setRootPath(sessionId, rootPath);
      await loadDir(sessionId, rootPath);
    } catch (e) {
      if (!(e instanceof ConnectCancelledError)) setError(String(e));
    }
  };

  const handleColor = (profile: ConnectionProfile, color: string) => {
    updateProfile({ ...profile, color: color || undefined }).catch((e) =>
      setError(`색상 저장 실패: ${String(e)}`),
    );
  };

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
                const color = serverColor(profile);
                const shownColor = color && readableOn(colorTheme, color);
                return (
                  <ContextMenu.Root key={profile.id}>
                    <ContextMenu.Trigger asChild>
                      <div className={cn(styles.card, isConn && styles.connecting)}>
                        {shownColor && (
                          <span className={styles.cardColor} style={{ background: shownColor }} />
                        )}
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
                            <Server
                              size={14}
                              className={styles.cardIcon}
                              style={{ color: shownColor }}
                            />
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
                        <ContextMenu.Sub>
                          <ContextMenu.SubTrigger className={styles.ctxItem}>
                            <Palette size={12} /> 색상
                            <ChevronRight size={12} className={styles.ctxEnd} />
                          </ContextMenu.SubTrigger>
                          <ContextMenu.Portal>
                            <ContextMenu.SubContent className={styles.ctxMenu}>
                              {[{ value: '', label: '없음' }, ...SERVER_COLORS].map((c) => (
                                <ContextMenu.Item
                                  key={c.value}
                                  className={styles.ctxItem}
                                  onSelect={() => handleColor(profile, c.value)}
                                >
                                  <span
                                    className={styles.ctxDot}
                                    style={{ background: c.value || 'transparent' }}
                                  />
                                  {c.label}
                                  {(color ?? '') === c.value && (
                                    <Check size={12} className={styles.ctxEnd} />
                                  )}
                                </ContextMenu.Item>
                              ))}
                            </ContextMenu.SubContent>
                          </ContextMenu.Portal>
                        </ContextMenu.Sub>
                        <ContextMenu.Separator className={styles.ctxSeparator} />
                        <ContextMenu.Item
                          className={cn(styles.ctxItem, styles.ctxDanger)}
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
