import 'allotment/dist/style.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AppWindow,
  Clock,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  WrapText,
} from 'lucide-react';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { message } from '@tauri-apps/plugin-dialog';
import BottomPanel from './components/BottomPanel';
import EditorArea from './components/EditorArea';
import SidePanel from './components/SidePanel';
import TerminalPanel from './components/TerminalPanel';
import SettingsDialog from './components/Dialogs/SettingsDialog';
import ReleaseNotesDialog from './components/Dialogs/ReleaseNotesDialog';
import { version } from '../package.json';
import SaveConflictDialog from './components/Dialogs/SaveConflictDialog';
import OpenFileDialog from './components/Dialogs/OpenFileDialog';
import PathOpenDialog, { type PathOpenTarget } from './components/Dialogs/PathOpenDialog';
import ConfirmDialog from './components/Dialogs/ConfirmDialog';
import Toasts from './components/Toasts';
import PromptDialog from './components/Dialogs/PromptDialog';
import ConnectingDialog from './components/Dialogs/ConnectingDialog';
import ReconnectDialog from './components/Dialogs/ReconnectDialog';
import ExternalChangeDialog from './components/Dialogs/ExternalChangeDialog';
import ThemePicker from './components/ThemePicker';
import LanguageStatus from './components/LanguageStatus';
import IndentStatus from './components/IndentStatus';
import { exitVote, takeOpenFiles, getStartupArgs, openNewWindow, sshPing } from './ipc/commands';
import { onTransferProgress, onTerminalExit } from './ipc/events';
import { useTerminalStore } from './stores/terminalStore';
import { confirmUnsavedChanges } from './utils/confirmUnsavedChanges';
import { useConnectionStore } from './stores/connectionStore';
import { useEditorStore } from './stores/editorStore';
import { useTransferStore } from './stores/transferStore';
import { useFileTreeStore } from './stores/fileTreeStore';
import {
  applyEditorFont,
  applyUiFont,
  effectiveTheme,
  useSettingsStore,
  type TerminalPosition,
} from './stores/settingsStore';
import { applyColorTheme, getTheme } from './themes';
import { textOn } from './themes/contrast';
import { serverColor } from './utils/serverColor';
import { log } from './stores/logStore';
import { useLocalWorkspaceStore } from './stores/localWorkspaceStore';
import { toastError } from './stores/toastStore';
import type { PingInfo } from './types';
import { changeZoom } from './utils/webviewZoom';
import { zoomFactor } from './utils/zoom';
import { cn } from './styles/ui';
import styles from './App.styles';
import TextStatsStatus from './components/TextStatsStatus';
import EncodingStatus from './components/EncodingStatus';

/** 현재 선택된 세션의 파일 트리를 서버 기준으로 새로고침 (열려있던 경로만) */
function refreshVisibleFileTree() {
  const selected = useConnectionStore.getState().selectedSessionId;
  if (selected) useFileTreeStore.getState().refreshConnection(selected).catch(() => {});
}

function confirmClose(title: string) {
  return confirmUnsavedChanges({
    title,
    countDirty: () => Object.values(useEditorStore.getState().tabsById).filter((tab) => tab.isDirty).length,
    saveDirtyTabs: () => useEditorStore.getState().saveDirtyTabs(),
    message,
  });
}

export default function App() {
  const { loadAll, selectedSessionId, activeConnections } = useConnectionStore();
  const rootPaths = useFileTreeStore((s) => s.rootPaths);
  const [showSettings, setShowSettings] = useState(false);
  const [showReleaseNotes, setShowReleaseNotes] = useState(false);
  const [pathOpenTarget, setPathOpenTarget] = useState<PathOpenTarget | null>(null);

  useEffect(() => {
    const openPath = () => {
      const local = useLocalWorkspaceStore.getState();
      const connections = useConnectionStore.getState();
      const connectionId = local.active ? 'local' : connections.selectedSessionId;
      if (!connectionId) {
        toastError('먼저 SSH 서버 또는 로컬 작업 폴더를 선택하세요.');
        return;
      }
      const editor = useEditorStore.getState();
      const activeTabId = editor.groupsById[editor.activeGroupId]?.activeTabId;
      const tab = activeTabId ? editor.tabsById[activeTabId] : undefined;
      let basePath = connectionId === 'local' ? local.root ?? '' : useFileTreeStore.getState().rootPaths.get(connectionId) ?? '';
      if (tab?.connectionId === connectionId) {
        const path = tab.remotePath.replace(/\\/g, '/');
        basePath = path.slice(0, path.lastIndexOf('/') + 1);
      }
      const label = connectionId === 'local' ? '로컬' : connections.activeConnections.find((item) => item.sessionId === connectionId)?.profile.name ?? 'SSH 서버';
      setPathOpenTarget((current) => current ?? { connectionId, basePath, label });
    };
    const unlisten = listen('menu-open-path', openPath);
    const onKeyDown = (event: KeyboardEvent) => {
      const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
      if (!(isMac ? event.metaKey : event.ctrlKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'p') return;
      if (event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) openPath();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => { unlisten.then((off) => off()); window.removeEventListener('keydown', onKeyDown, true); };
  }, []);

  const uiFontFamily = useSettingsStore((s) => s.uiFontFamily);
  const uiFontSize = useSettingsStore((s) => s.uiFontSize);
  const uiLineHeight = useSettingsStore((s) => s.uiLineHeight);
  const editorFontFamily = useSettingsStore((s) => s.editorFontFamily);
  const editorFontSize = useSettingsStore((s) => s.editorFontSize);
  const theme = useSettingsStore((s) => s.theme);
  const themeOverrides = useSettingsStore((s) => s.themeOverrides);
  const darkTheme = useSettingsStore((s) => s.darkTheme);
  const lightTheme = useSettingsStore((s) => s.lightTheme);
  const setResolvedTheme = useSettingsStore((s) => s.setResolvedTheme);

  const terminalPosition = useSettingsStore((s) => s.terminalPosition);
  const sidebarVisible = useSettingsStore((s) => s.sidebarVisible);
  const panelTab = useSettingsStore((s) => s.panelTab);
  const sidebarWidth = useSettingsStore((s) => s.sidebarWidth);
  const panelHeight = useSettingsStore((s) => s.panelHeight);
  const terminalWidth = useSettingsStore((s) => s.terminalWidth);
  const draggingPanel = useSettingsStore((s) => s.draggingPanel);
  const setSetting = useSettingsStore((s) => s.set);
  const mainRef = useRef<HTMLDivElement>(null);

  // 터미널 본체는 항상 마운트. 우측 도킹이면 항상, 하단이면 터미널 탭일 때만 보인다
  const rightOpen = terminalPosition === 'right';
  const terminalVisible = rightOpen || panelTab === 'terminal';

  // 영역 경계 거터 드래그 → px 크기 갱신 (레이아웃은 CSS Grid, DOM은 그대로라 재마운트 없음)
  const startResize = useCallback(
    (e: React.PointerEvent, which: 'side' | 'panel' | 'term') => {
      e.preventDefault();
      const box = mainRef.current?.getBoundingClientRect();
      if (!box) return;
      const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
      const onMove = (ev: PointerEvent) => {
        if (which === 'side') {
          setSetting('sidebarWidth', clamp(ev.clientX - box.left, 160, Math.max(200, box.width - 320)));
        } else if (which === 'panel') {
          setSetting('panelHeight', clamp(box.bottom - ev.clientY, 80, Math.max(120, box.height - 120)));
        } else {
          setSetting('terminalWidth', clamp(box.right - ev.clientX, 300, Math.max(340, box.width - 360)));
        }
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        document.body.style.cursor = '';
      };
      document.body.style.cursor = which === 'panel' ? 'row-resize' : 'col-resize';
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [setSetting]
  );

  const conn = activeConnections.find((c) => c.sessionId === selectedSessionId);
  const localActive = useLocalWorkspaceStore((s) => s.active);
  const localRoot = useLocalWorkspaceStore((s) => s.root);
  const hostColor = serverColor(conn?.profile);
  const profileId = localActive ? undefined : conn?.profile.id;
  const folderPath = localActive ? localRoot ?? undefined : selectedSessionId ? rootPaths.get(selectedSessionId) : undefined;
  const profileName = localActive ? localRoot : conn?.profile.name;

  // 타이틀바에 현재 선택된 서버 이름 표시 (창마다 독립적)
  useEffect(() => {
    const title = profileName ? `${profileName} — SSH Editor` : 'SSH Editor';
    getCurrentWindow()
      .setTitle(title)
      .catch((err) => log.warn(`타이틀 변경 실패: ${err}`));
  }, [profileName]);

  // 초기 로드 + 메뉴 이벤트
  useEffect(() => {
    loadAll();
    getStartupArgs().then((args) => {
      if (args) log.info(`CLI 실행 인자: ${JSON.stringify(args)}`);
    });
    log.info('SSH Editor 시작됨');

    const unlistenPrefs = listen('menu-preferences', () => setShowSettings(true));
    const unlistenReleaseNotes = listen('menu-release-notes', () => setShowReleaseNotes(true));
    const unlistenCopy = listen('menu-copy', () => {
      // 활성 요소에서 버블링하므로 다른 터미널/숨긴 탭의 선택을 복사하지 않는다.
      const event = new Event('ssh-editor-copy', { bubbles: true, cancelable: true });
      const unhandled = document.activeElement?.dispatchEvent(event) ?? true;
      if (unhandled) document.execCommand('copy');
    });
    const unlistenTransfer = onTransferProgress((p) =>
      useTransferStore.getState().applyProgress(p)
    );
    const unlistenTerminalExit = onTerminalExit((ev) => useTerminalStore.getState().handleSessionExit(ev));
    return () => {
      unlistenPrefs.then((fn) => fn());
      unlistenReleaseNotes.then((fn) => fn());
      unlistenCopy.then((fn) => fn());
      unlistenTransfer.then((fn) => fn());
      unlistenTerminalExit.then((fn) => fn());
    };
  }, [loadAll]);

  // 먼저 이벤트를 구독한 뒤 시작 시 대기 중인 파일을 가져온다.
  useEffect(() => {
    if (getCurrentWindow().label !== 'main') return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    let queue = Promise.resolve();
    const drain = () => {
      queue = queue.then(async () => {
        if (disposed) return;
        for (const path of await takeOpenFiles()) {
          try { await useLocalWorkspaceStore.getState().openFile(path); }
          catch (e) { toastError(`파일 열기 실패: ${path} — ${e}`); }
        }
      }).catch((e) => toastError(`파일 열기 실패: ${e}`));
    };
    listen('open-files-available', drain).then((fn) => {
      if (disposed) { fn(); return; }
      unlisten = fn;
      drain();
    }).catch((e) => toastError(String(e)));
    return () => { disposed = true; unlisten?.(); };
  }, []);

  // 창 복귀(포커스/가시성 전환) 시 연결 생존 점검 → 끊김 감지/재접속 흐름
  useEffect(() => {
    let lastCheck = 0;
    const maybeCheck = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastCheck < 3000) return; // 짧은 연속 포커스 전환 스로틀
      lastCheck = now;
      useConnectionStore.getState().checkConnections();
      // 열린 파일의 서버 측 외부 변경도 함께 검사
      useEditorStore.getState().checkVisibleExternalChanges();
      // 현재 보이는 파일 트리도 서버 쪽 변경사항(새 파일/삭제 등)이 있는지 새로고침
      refreshVisibleFileTree();
    };
    window.addEventListener('focus', maybeCheck);
    document.addEventListener('visibilitychange', maybeCheck);
    // 네이티브 창 포커스 (웹 focus 이벤트가 누락되는 경우 대비)
    let unlistenFocus: (() => void) | undefined;
    getCurrentWindow()
      .onFocusChanged(({ payload: focused }) => {
        if (focused) maybeCheck();
      })
      .then((fn) => {
        unlistenFocus = fn;
      })
      .catch(() => {});
    return () => {
      window.removeEventListener('focus', maybeCheck);
      document.removeEventListener('visibilitychange', maybeCheck);
      unlistenFocus?.();
    };
  }, []);

  // 창이 계속 포커스 상태여도 5초마다 파일 트리를 서버 기준으로 새로고침
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      refreshVisibleFileTree();
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // 창 닫기와 앱 종료가 동시에 들어와도 확인 절차는 하나만 진행한다.
  const closePending = useRef(false);

  // 창 닫기 요청을 보류하고 미저장 문서의 저장 여부부터 확인한다.
  useEffect(() => {
    const unlisten = getCurrentWindow()
      .onCloseRequested(async (event) => {
        event.preventDefault();
        if (closePending.current) return;
        closePending.current = true;
        try {
          if (!(await confirmClose('창 닫기'))) return;
          // destroy: close()를 다시 부르면 이 핸들러가 재진입한다
          await getCurrentWindow().destroy();
        } catch (e) {
          log.error(`창 닫기 처리 실패: ${String(e)}`);
        } finally {
          closePending.current = false;
        }
      })
      .catch((e) => log.warn(`창 닫기 감시 등록 실패: ${String(e)}`));

    return () => { unlisten.then((fn) => fn?.()); };
  }, []);

  // Cmd+Q(앱 종료) — 백엔드가 종료를 보류하고 열린 모든 창에 확인을 요청한다.
  // 창 닫기와 같은 흐름으로 저장·확인한 뒤 승인/취소를 회신 (모든 창이 승인해야 종료).
  useEffect(() => {
    let voting = false;
    const unlisten = listen('app-exit-requested', async () => {
      if (voting) return;
      if (closePending.current) {
        await exitVote(false).catch((e) => log.error(`종료 취소 실패: ${String(e)}`));
        return;
      }
      voting = true;
      closePending.current = true;
      try {
        await exitVote(await confirmClose('앱 종료'));
      } catch (e) {
        log.error(`종료 처리 실패: ${String(e)}`);
        await exitVote(false).catch(() => {});
      } finally {
        voting = false;
        closePending.current = false;
      }
    });
    return () => {
      unlisten.then((fn) => fn());
    };
  }, []);

  // Cmd/Ctrl+W: 활성 탭 닫기 → 열린 탭이 하나도 없으면 창 닫기
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
      if (!(isMac ? e.metaKey : e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'w') return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat || document.querySelector('[role="dialog"]')) return;
      const target = e.target instanceof Element ? e.target : document.activeElement;
      const terminalId = target?.closest('[data-terminal-id]')?.getAttribute('data-terminal-id');
      if (terminalId) {
        void useTerminalStore.getState().requestCloseSession(terminalId);
        return;
      }
      const st = useEditorStore.getState();
      const g = st.groupsById[st.activeGroupId];
      if (g && g.activeTabId) {
        st.closeTab(g.id, g.activeTabId);
        return;
      }
      const total = Object.values(st.groupsById).reduce((n, gr) => n + gr.tabIds.length, 0);
      if (total === 0) getCurrentWindow().close().catch((err) => log.error(`창 닫기 실패: ${err}`));
    };
    // capture: Monaco 등 하위 핸들러보다 먼저 가로채기
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  // Alt(Option)+Z: 활성 탭 자동 줄바꿈 토글 (메뉴 "보기 > 자동 줄바꿈" + 웹뷰 폴백)
  useEffect(() => {
    const toggleActive = () => {
      const st = useEditorStore.getState();
      const tabId = st.groupsById[st.activeGroupId]?.activeTabId;
      if (tabId) st.toggleWordWrap(tabId);
    };
    const unlistenMenu = listen('menu-toggle-word-wrap', toggleActive);

    // 네이티브 메뉴가 단축키를 못 받는 경우(웹뷰 포커스 등) 대비
    const onKeyDown = (e: KeyboardEvent) => {
      // macOS는 Option+Z가 'Ω'로 들어오므로 물리 키(code)로 판정
      if (!e.altKey || e.metaKey || e.ctrlKey || e.code !== 'KeyZ') return;
      e.preventDefault();
      e.stopPropagation();
      toggleActive();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      unlistenMenu.then((fn) => fn());
    };
  }, []);

  // UI 폰트 적용
  useEffect(() => {
    applyUiFont({ uiFontFamily, uiFontSize, uiLineHeight });
  }, [uiFontFamily, uiFontSize, uiLineHeight]);

  // 에디터/터미널 monospace 폰트를 CSS 변수로 적용 (xterm 렌더 폰트 강제)
  useEffect(() => {
    applyEditorFont({ editorFontFamily, editorFontSize });
  }, [editorFontFamily, editorFontSize]);

  // 테마 적용 (폴더 → 서버 → 전역 해석 + 시스템 변경 추적)
  useEffect(() => {
    const apply = () => {
      const resolved = effectiveTheme({ theme, themeOverrides }, profileId, folderPath);
      const themeId = resolved === 'dark' ? darkTheme : lightTheme;
      applyColorTheme(getTheme(themeId, resolved));
      setResolvedTheme(resolved);
    };
    apply();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme, themeOverrides, darkTheme, lightTheme, profileId, folderPath, setResolvedTheme]);

  return (
    <div className={styles.app}>
      <div
        ref={mainRef}
        className={styles.main}
        style={
          {
            '--side-w': sidebarVisible ? `${sidebarWidth}px` : '0px',
            '--sgut-w': sidebarVisible ? '5px' : '0px',
            '--panel-h': `${panelHeight}px`,
            '--tgut-w': rightOpen ? '5px' : '0px',
            '--term-w': rightOpen ? `${terminalWidth}px` : '0px',
          } as React.CSSProperties
        }
      >
        <div className={styles.areaSide}>
          <SidePanel />
        </div>
        <div
          className={styles.gutterSide}
          onPointerDown={(e) => startResize(e, 'side')}
          title="탐색기 폭 조절"
        />
        <div className={styles.areaEditor}>
          <EditorArea />
        </div>
        <div
          className={styles.gutterPanel}
          onPointerDown={(e) => startResize(e, 'panel')}
          title="패널 크기 조절"
        />
        <div className={styles.areaPanel}>
          <BottomPanel />
        </div>
        <div
          className={styles.gutterTerm}
          onPointerDown={(e) => startResize(e, 'term')}
          title="터미널 패널 폭 조절"
        />
        {/* 터미널 본체 — 하단(패널 영역에 겹침)·우측(전용 열) 어디서도 같은 DOM 노드 */}
        <div className={terminalPosition === 'right' ? styles.areaTermRight : styles.areaTermBottom} style={{ display: terminalVisible ? 'block' : 'none' }}>
          <TerminalPanel visible={terminalVisible} />
        </div>
        {draggingPanel && (
          <DockZones current={terminalPosition} onDock={(p) => setSetting('terminalPosition', p)} />
        )}
      </div>

      <div className={styles.statusBar}>
        <div className={styles.statusBarContent}>
          <span
            className={styles.host}
            style={hostColor ? { background: hostColor, color: textOn(hostColor) } : undefined}
          >
            {conn
              ? `${conn.profile.username}@${conn.profile.hostname}`
              : 'SSH Editor'}
          </span>
          {selectedSessionId && <ServerStatus sessionId={selectedSessionId} />}
          <button
            className={styles.statusBtn}
            onClick={() => setShowReleaseNotes(true)}
            title="버전 수정 내역"
            aria-label={`버전 수정 내역 — SSH Editor ${version}`}
          >
            v{version}
          </button>
          <TransferStatus />
          <TextStatsStatus />

          <div className={styles.statusRight}>
            <ZoomStatus />
            <EncodingStatus />
            <WordWrapStatus />
            <IndentStatus />
            <LanguageStatus />
            <button
              className={cn(styles.statusBtn, sidebarVisible && styles.active)}
              onClick={() => setSetting('sidebarVisible', !sidebarVisible)}
              title={sidebarVisible ? '좌측 탐색기 닫기' : '좌측 탐색기 열기'}
            >
              {sidebarVisible ? <PanelLeftClose size={13} /> : <PanelLeftOpen size={13} />}
            </button>
            <button
              className={cn(styles.statusBtn, rightOpen && styles.active)}
              onClick={() => setSetting('terminalPosition', rightOpen ? 'bottom' : 'right')}
              title={rightOpen ? '우측 터미널 사이드바 닫기' : '우측 터미널 사이드바 열기'}
            >
              {rightOpen ? <PanelRightClose size={13} /> : <PanelRightOpen size={13} />}
            </button>
            <button
              className={styles.statusBtn}
              onClick={() => openNewWindow().catch((e) => log.error(`새 창 열기 실패: ${e}`))}
              title="새 창 (다른 서버 접속)"
            >
              <AppWindow size={12} />
              새 창
            </button>
            <ThemePicker profileId={profileId} folderPath={folderPath} variant="statusbar" />
          </div>
        </div>
      </div>

      <SettingsDialog open={showSettings} onClose={() => setShowSettings(false)} />
      <ReleaseNotesDialog open={showReleaseNotes} onClose={() => setShowReleaseNotes(false)} />
      <SaveConflictDialog />
      <OpenFileDialog />
      {pathOpenTarget && <PathOpenDialog target={pathOpenTarget} onClose={() => setPathOpenTarget(null)} />}
      <ConfirmDialog />
      <Toasts />
      <PromptDialog />
      <ConnectingDialog />
      <ReconnectDialog />
      <ExternalChangeDialog />
    </div>
  );
}

/** 터미널 패널 드래그 중 표시되는 도킹 위치 드롭존 (하단 / 우측) */
function DockZones({
  current,
  onDock,
}: {
  current: TerminalPosition;
  onDock: (p: TerminalPosition) => void;
}) {
  const [hover, setHover] = useState<TerminalPosition | null>(null);

  const zone = (pos: TerminalPosition, cls: string, label: string) => (
    <div
      className={cn(styles.dockZone, cls, current === pos && styles.dockCurrent, hover === pos && styles.dockHover)}
      onDragEnter={(e) => {
        e.preventDefault();
        setHover(pos);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setHover(pos);
      }}
      onDragLeave={() => setHover((h) => (h === pos ? null : h))}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setHover(null);
        onDock(pos);
      }}
    >
      <span className={styles.dockLabel}>{label}</span>
    </div>
  );

  return (
    <div className={styles.dockOverlay}>
      {zone('right', styles.dockRight, '터미널을 우측에 배치')}
      {zone('bottom', styles.dockBottom, '터미널을 하단 탭으로')}
    </div>
  );
}

/** 상태바의 자동 줄바꿈 표시/토글 (활성 에디터 탭 대상) */
function WordWrapStatus() {
  const activeTab = useEditorStore((s) => {
    const id = s.groupsById[s.activeGroupId]?.activeTabId;
    return id ? s.tabsById[id] : undefined;
  });
  const toggleWordWrap = useEditorStore((s) => s.toggleWordWrap);
  if (!activeTab) return null;

  const on = !!activeTab.wordWrap;
  return (
    <button
      className={cn(styles.statusBtn, on && styles.active)}
      onClick={() => toggleWordWrap(activeTab.id)}
      title={`자동 줄바꿈 ${on ? '켜짐' : '꺼짐'} (⌥Z)`}
    >
      <WrapText size={12} />
      줄바꿈 {on ? '켬' : '끔'}
    </button>
  );
}

/** 배율이 100%가 아닐 때만 표시. 클릭하면 100%로 되돌린다 */
function ZoomStatus() {
  const level = useSettingsStore((s) => s.zoomLevel);
  if (!level) return null;
  return (
    <button
      className={styles.statusBtn}
      onClick={() => changeZoom('reset')}
      title="화면 배율 — 클릭하면 100%로 되돌리기"
    >
      {Math.round(zoomFactor(level) * 100)}%
    </button>
  );
}

function TransferStatus() {
  const transfers = useTransferStore((s) => s.transfers);
  const active = transfers.filter((t) => t.status === 'active' || t.status === 'queued');
  if (active.length === 0) return null;

  const current = active.find((t) => t.status === 'active') ?? active[0];
  const pct =
    current.status === 'active' && current.total > 0
      ? Math.min(100, Math.round((current.transferred / current.total) * 100))
      : null;

  return (
    <span className={styles.statusItem} title="진행 중인 전송">
      {current.kind === 'upload' ? '⬆' : '⬇'} {current.name}
      {pct !== null ? ` ${pct}%` : '…'}
      {active.length > 1 ? ` (+${active.length - 1})` : ''}
    </span>
  );
}

function ServerStatus({ sessionId }: { sessionId: string }) {
  const [info, setInfo] = useState<PingInfo | null>(null);
  const [, setTick] = useState(0);
  const fetchedAtRef = useRef(0);

  // SFTP 전용 서버는 명령 실행(date)이 불가하므로 서버 시각/ping을 조회하지 않는다
  const sftpOnly = useConnectionStore(
    (s) => !!s.activeConnections.find((c) => c.sessionId === sessionId)?.profile.sftpOnly
  );

  // 서버 시간/ping 폴링
  useEffect(() => {
    if (sftpOnly) {
      setInfo(null);
      return;
    }
    let alive = true;
    const poll = async () => {
      try {
        const p = await sshPing(sessionId);
        if (!alive) return;
        setInfo(p);
        fetchedAtRef.current = Date.now();
      } catch {
        if (alive) setInfo(null);
      }
    };
    poll();
    const id = setInterval(poll, 4000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [sessionId, sftpOnly]);

  // 1초마다 시계 갱신
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  if (!info) return null;

  const drift = Date.now() - fetchedAtRef.current;
  const serverMs = info.epoch * 1000 + drift + info.tzOffsetMinutes * 60000;
  const d = new Date(serverMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  const clock = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
  const pingColor =
    info.pingMs < 80 ? styles.pingGood : info.pingMs < 200 ? styles.pingFair : styles.pingBad;

  return (
    <>
      <span className={styles.statusItem} title="서버 시간">
        <Clock size={11} />
        {clock}
      </span>
      <span className={cn(styles.statusItem, pingColor)} title="왕복 지연 (ping)">
        <Activity size={11} />
        {info.pingMs}ms
      </span>
    </>
  );
}
