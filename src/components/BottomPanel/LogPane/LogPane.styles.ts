import { defineStyles, ui } from '../../../styles/ui';

const styles = defineStyles({
  pane: 'flex flex-col h-full overflow-hidden bg-canvas font-mono text-xs',
  toolbar: 'flex items-center gap-2 px-2 py-1 shrink-0 border-b border-line',
  filters: 'flex gap-0.5',
  filterBtn: 'px-2 py-1 text-2xs text-fg-dim rounded-sm transition-colors hover:bg-hover hover:text-fg',
  filterActive: 'bg-active text-fg font-semibold',
  count: 'flex-1 pr-2 text-right text-2xs text-fg-muted',
  clearBtn: ui.btnSmall,
  list: 'flex-1 overflow-y-auto py-1',
  entry: 'flex items-baseline gap-2 px-2.5 py-0.5 leading-relaxed text-fg hover:bg-hover',
  time: 'shrink-0 text-2xs text-fg-muted',
  /* 레벨 색은 레벨·메시지에 함께 적용하되 info 메시지는 본문색 유지 */
  level: 'shrink-0 w-10 text-2xs font-bold',
  info: '[&>[data-level]]:text-info',
  warn: 'text-warning',
  error: 'text-danger',
  message: 'break-words select-text',
  empty: 'p-5 text-center text-fg-muted',
});

export default styles;
