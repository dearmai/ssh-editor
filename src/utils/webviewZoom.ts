import { listen } from '@tauri-apps/api/event';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { log } from '../stores/logStore';
import { useSettingsStore } from '../stores/settingsStore';
import { nextEditorFontSize, nextZoomLevel, zoomActionForKey, zoomFactor, type ZoomAction } from './zoom';

export function changeZoom(action: ZoomAction) {
  const { zoomLevel, set } = useSettingsStore.getState();
  set('zoomLevel', nextZoomLevel(zoomLevel, action));
}

function changeEditorFontSize(action: ZoomAction) {
  const { editorFontSize, set } = useSettingsStore.getState();
  set('editorFontSize', nextEditorFontSize(editorFontSize, action));
}

/** 파일이 열린 에디터 패널 (EditorArea 의 data-editor-pane) */
const inEditorPane = (target: EventTarget | null) =>
  target instanceof Element && !!target.closest('[data-editor-pane]');

const applyZoom = (level: number) =>
  getCurrentWebview()
    .setZoom(zoomFactor(level))
    .catch((e) => log.error(`화면 확대/축소 실패: ${String(e)}`));

/** 저장된 배율을 적용하고 단축키·"보기" 메뉴를 연결한다 (창마다 한 번) */
export function installZoom() {
  if (useSettingsStore.getState().zoomLevel) void applyZoom(useSettingsStore.getState().zoomLevel);
  useSettingsStore.subscribe((s, prev) => {
    if (s.zoomLevel !== prev.zoomLevel) void applyZoom(s.zoomLevel);
  });

  const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
  // 미리보기·로그 보기처럼 포커스를 받지 않는 화면은 마지막으로 누른 위치로 판정한다
  let lastPressInEditor = false;
  window.addEventListener(
    'pointerdown',
    (e) => {
      lastPressInEditor = inEditorPane(e.target);
    },
    true,
  );
  // 편집기의 접기 단축키(Cmd+K 다음 Cmd+0/-/=)는 가로채지 않는다
  let afterChord = false;
  window.addEventListener(
    'keydown',
    (e) => {
      if (['Meta', 'Control', 'Shift', 'Alt'].includes(e.key)) return;
      const inChord = afterChord;
      afterChord =
        !inChord &&
        (isMac ? e.metaKey : e.ctrlKey) &&
        e.key.toLowerCase() === 'k' &&
        e.target instanceof Element &&
        !!e.target.closest('.monaco-editor');
      if (inChord) return;
      const action = zoomActionForKey(e, isMac);
      if (!action) return;
      e.preventDefault();
      e.stopPropagation();
      const inEditor = e.target === document.body ? lastPressInEditor : inEditorPane(e.target);
      if (inEditor) changeEditorFontSize(action);
      else changeZoom(action);
    },
    true, // Monaco·xterm 보다 먼저 처리
  );

  listen<ZoomAction>('menu-zoom', (e) => changeZoom(e.payload)).catch((e) =>
    log.error(`확대/축소 메뉴 연결 실패: ${String(e)}`),
  );
}
