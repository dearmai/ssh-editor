import { defineStyles, ui } from '../../../styles/ui';

const meta = 'shrink-0 text-2xs text-fg-muted tabular-nums';

const styles = defineStyles({
  pane: 'flex flex-col h-full overflow-hidden bg-canvas text-xs',
  toolbar: 'flex items-center gap-2 px-2 py-1 shrink-0 border-b border-line',
  count: 'flex-1 text-2xs text-fg-muted',
  clearBtn: ui.btnSmall,
  list: 'flex-1 overflow-y-auto py-1',
  empty: 'p-5 text-center text-fg-muted',
  item: 'flex items-start gap-2 px-3 py-2 hover:bg-hover',
  icon: 'flex items-center justify-center w-4 mt-0.5 shrink-0 text-fg-dim',
  done: 'text-success',
  error: 'text-danger',
  canceled: 'text-fg-muted',
  spin: 'animate-spin text-accent',
  body: 'flex flex-col flex-1 min-w-0 gap-1',
  row: 'flex items-baseline gap-1.5',
  kind: 'shrink-0 text-fg-muted',
  name: `flex-1 text-fg ${ui.truncate}`,
  meta,
  speed: meta,
  pct: `${meta} w-9 text-right`,
  barTrack: 'h-1 rounded-full bg-active overflow-hidden',
  barFill: 'h-full rounded-full bg-accent transition-[width] duration-150',
  barError: 'bg-danger',
  indeterminate: 'animate-slide',
  errMsg: `text-2xs text-danger ${ui.truncate}`,
  cancelBtn: `${ui.iconBtn} size-4.5 mt-px enabled:hover:text-danger`,
});

export default styles;
