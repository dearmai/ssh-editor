/** 화면 확대/축소 단계 계산 (VS Code 와 같이 한 단계 = 1.2배) */

export type ZoomAction = 'in' | 'out' | 'reset';

export const MIN_ZOOM_LEVEL = -3;
export const MAX_ZOOM_LEVEL = 5;

/** 저장본이 손상됐거나 범위를 벗어나도 안전한 단계 값 */
export const clampZoomLevel = (level: number): number =>
  Number.isFinite(level)
    ? Math.min(MAX_ZOOM_LEVEL, Math.max(MIN_ZOOM_LEVEL, Math.round(level)))
    : 0;

export const zoomFactor = (level: number): number => 1.2 ** clampZoomLevel(level);

export function nextZoomLevel(level: number, action: ZoomAction): number {
  if (action === 'reset') return 0;
  return clampZoomLevel(clampZoomLevel(level) + (action === 'in' ? 1 : -1));
}

type ZoomKey = Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>;

/** Cmd(macOS)/Ctrl + '+'·'-'·'0' 판정. '+' 는 Shift 없이 '=' 로 눌러도 된다 */
export function zoomActionForKey(e: ZoomKey, isMac: boolean): ZoomAction | null {
  const mod = isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
  if (!mod || e.altKey) return null;
  if (e.key === '+' || e.key === '=') return 'in';
  if (e.shiftKey) return null; // Ctrl+Shift+- 는 터미널의 Ctrl+_ 로 남겨 둔다
  if (e.key === '-') return 'out';
  if (e.key === '0') return 'reset';
  return null;
}
