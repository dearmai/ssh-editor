import {
  Moon,
  Plus,
  SquareTerminal,
  SplitSquareHorizontal,
  SplitSquareVertical,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useConnectionStore } from '../../../stores/connectionStore';
import { useSettingsStore } from '../../../stores/settingsStore';
import {
  collectTermIds,
  parentDirection,
  useTerminalStore,
  type TermDropSide,
} from '../../../stores/terminalStore';
import { cn } from '../../../styles/ui';
import styles from './TerminalSidebar.styles';

/**
 * VSCode식 터미널 탭 사이드바 (우측). 분할 그룹별로 묶어 세로 목록으로 관리.
 * compact = 상위 패널에 이미 "터미널" 타이틀바가 있는 경우(우측 도킹) 라벨만 줄인다.
 * iconOnly = 폭이 좁은 우측 도킹 — 이름 대신 아이콘 레일로 표시한다.
 */
export default function TerminalSidebar({
  compact = false,
  iconOnly = false,
}: {
  compact?: boolean;
  iconOnly?: boolean;
}) {
  const sessions = useTerminalStore((s) => s.sessions);
  const groups = useTerminalStore((s) => s.groups);
  const activeGroupId = useTerminalStore((s) => s.activeGroupId);
  const activeSessionId = useTerminalStore((s) => s.activeSessionId);
  const focusTerminal = useTerminalStore((s) => s.focusTerminal);
  const createSession = useTerminalStore((s) => s.createSession);
  const splitNewTerminal = useTerminalStore((s) => s.splitNewTerminal);
  const splitTerminal = useTerminalStore((s) => s.splitTerminal);
  const requestCloseSession = useTerminalStore((s) => s.requestCloseSession);
  const renameTerminal = useTerminalStore((s) => s.renameTerminal);
  const setTerminalTheme = useTerminalStore((s) => s.setTerminalTheme);
  const setDraggingTerminal = useTerminalStore((s) => s.setDraggingTerminal);
  const selectedSessionId = useConnectionStore((s) => s.selectedSessionId);
  // SFTP 전용 서버는 셸이 없어 터미널을 만들 수 없다
  const selectedSftpOnly = useConnectionStore(
    (s) => !!s.activeConnections.find((c) => c.sessionId === s.selectedSessionId)?.profile.sftpOnly
  );
  const resolvedTheme = useSettingsStore((s) => s.resolvedTheme);

  // 사이드바 내 드래그 재배치 시 삽입 위치 (before=위/앞, after=아래/뒤)
  const [dropAt, setDropAt] = useState<{ id: string; before: boolean } | null>(null);
  // 이름 변경 중인 터미널
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const clear = () => setDropAt(null);
    window.addEventListener('dragend', clear);
    window.addEventListener('drop', clear);
    return () => {
      window.removeEventListener('dragend', clear);
      window.removeEventListener('drop', clear);
    };
  }, []);

  useEffect(() => {
    if (editingId) inputRef.current?.select();
  }, [editingId]);

  const titleOf = (id: string) => sessions.find((s) => s.id === id)?.title ?? id;
  const activeTerminal = sessions.find((s) => s.id === activeSessionId);
  const activeTheme = activeTerminal?.theme ?? resolvedTheme;

  const isBefore = (e: React.DragEvent, el: HTMLElement): boolean => {
    const r = el.getBoundingClientRect();
    return e.clientY - r.top < r.height / 2;
  };

  /** 목록에서의 삽입 위치 → 대상이 속한 분할 방향에 맞는 드롭 side */
  const sideForTarget = (targetId: string, before: boolean): TermDropSide => {
    const g = groups.find((x) => collectTermIds(x.root).includes(targetId));
    const dir = g ? parentDirection(g.root, targetId) : null;
    if (dir === 'vertical') return before ? 'top' : 'bottom';
    return before ? 'left' : 'right';
  };

  const startRename = (id: string) => {
    setEditingId(id);
    setDraft(titleOf(id));
  };

  const commitRename = () => {
    if (editingId) renameTerminal(editingId, draft);
    setEditingId(null);
  };

  const handleClose = (id: string) => { void requestCloseSession(id); };

  return (
    <div className={cn(styles.sidebar, iconOnly && styles.iconRail)}>
      <div className={styles.head}>
        {!iconOnly && <span className={styles.headTitle}>{compact ? '목록' : '터미널'}</span>}
        <div className={styles.headActions}>
          {activeTerminal && (
            <button
              className={styles.iconBtn}
              onClick={() =>
                setTerminalTheme(activeTerminal.id, activeTheme === 'light' ? 'dark' : 'light')
              }
              title="이 터미널 라이트/다크 전환"
            >
              {activeTheme === 'light' ? <Moon size={13} /> : <Sun size={13} />}
            </button>
          )}
          <button
            className={styles.iconBtn}
            onClick={() => activeSessionId && splitNewTerminal(activeSessionId, 'right')}
            disabled={!activeSessionId}
            title="좌우 분할 (옆에 새 터미널)"
          >
            <SplitSquareHorizontal size={13} />
          </button>
          <button
            className={styles.iconBtn}
            onClick={() => activeSessionId && splitNewTerminal(activeSessionId, 'bottom')}
            disabled={!activeSessionId}
            title="상하 분할 (아래에 새 터미널)"
          >
            <SplitSquareVertical size={13} />
          </button>
          <button
            className={styles.iconBtn}
            onClick={() =>
              selectedSessionId && !selectedSftpOnly && createSession(selectedSessionId).catch(() => {})
            }
            disabled={!selectedSessionId || selectedSftpOnly}
            title={selectedSftpOnly ? 'SFTP 전용 서버 — 터미널을 사용할 수 없습니다' : '새 터미널'}
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      <div className={styles.list}>
        {sessions.length === 0 && (
          <div className={styles.empty}>
            {selectedSftpOnly && !iconOnly ? 'SFTP 전용 서버 — 터미널 사용 불가' : '터미널 없음'}
          </div>
        )}
        {groups.map((group) => {
          const ids = collectTermIds(group.root);
          const isActiveGroup = group.id === activeGroupId;
          const split = ids.length > 1;
          return (
            <div
              key={group.id}
              className={cn(styles.group, split && styles.splitGroup, isActiveGroup && styles.activeGroup)}
            >
              {ids.map((id) => {
                const focused = id === activeSessionId;
                const dropBefore = dropAt?.id === id && dropAt.before;
                const dropAfter = dropAt?.id === id && !dropAt.before;
                const editing = editingId === id;
                return (
                  <div
                    key={id}
                    className={cn(
                      styles.row,
                      split && styles.rowGrouped,
                      focused && styles.focused,
                      dropBefore && styles.dropBefore,
                      dropAfter && styles.dropAfter,
                    )}
                    draggable={!editing}
                    onDragStart={(e) => {
                      // WKWebView 호환: payload는 스토어로, setData는 드래그 개시용
                      e.dataTransfer.setData('text/plain', id);
                      e.dataTransfer.effectAllowed = 'move';
                      setDraggingTerminal(id);
                    }}
                    onDragEnd={() => setDraggingTerminal(null)}
                    onDragEnter={(e) => {
                      if (useTerminalStore.getState().draggingTerminal) e.preventDefault();
                    }}
                    onDragOver={(e) => {
                      const dragId = useTerminalStore.getState().draggingTerminal;
                      if (!dragId) return;
                      e.preventDefault();
                      e.stopPropagation();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragId === id) {
                        setDropAt(null);
                        return;
                      }
                      setDropAt({ id, before: isBefore(e, e.currentTarget) });
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                        setDropAt((d) => (d?.id === id ? null : d));
                      }
                    }}
                    onDrop={(e) => {
                      const dragId = useTerminalStore.getState().draggingTerminal;
                      const before = isBefore(e, e.currentTarget);
                      setDropAt(null);
                      if (!dragId) return;
                      e.preventDefault();
                      e.stopPropagation();
                      setDraggingTerminal(null);
                      // 같은 그룹=순서변경, 다른 그룹=이동
                      splitTerminal(dragId, id, sideForTarget(id, before));
                    }}
                    onClick={() => focusTerminal(id)}
                    onDoubleClick={(e) => {
                      if (iconOnly) return;
                      e.stopPropagation();
                      startRename(id);
                    }}
                    title={
                      iconOnly
                        ? `${titleOf(id)} — 클릭: 표시 / 드래그: 재배치`
                        : `${titleOf(id)} — 클릭: 표시 / 더블클릭: 이름 변경 / 드래그: 재배치`
                    }
                  >
                    {iconOnly ? (
                      <span className={styles.rowIcon}>
                        <SquareTerminal size={22} />
                      </span>
                    ) : editing ? (
                      <input
                        ref={inputRef}
                        className={styles.rename}
                        value={draft}
                        autoFocus
                        onChange={(e) => setDraft(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        onBlur={commitRename}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === 'Enter') commitRename();
                          else if (e.key === 'Escape') setEditingId(null);
                        }}
                      />
                    ) : (
                      <span className={styles.rowTitle}>{titleOf(id)}</span>
                    )}
                    <button
                      className={styles.rowClose}
                      title="터미널 닫기"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleClose(id);
                      }}
                    >
                      <X size={iconOnly ? 14 : 12} />
                    </button>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
