import { defineStyles, ui } from '../../styles/ui';

const styles = defineStyles({
  window: 'flex flex-col h-screen bg-panel text-fg',
  header: 'flex items-center gap-2 px-4.5 py-3.5 text-base font-semibold border-b border-line',
  body: 'flex flex-col flex-1 gap-2.5 min-h-0 px-4.5 py-3.5 overflow-y-auto',
  files:
    'list-none px-2.5 py-1.5 text-xs bg-canvas border border-line rounded-md [&>li]:flex [&>li]:items-center [&>li]:gap-1.5 [&>li]:min-w-0 [&>li]:py-1',
  name: ui.truncate,
  reason: 'ml-auto shrink-0 text-2xs text-fg-muted',
  ok: 'shrink-0 text-success',
  fail: 'shrink-0 text-danger',
  form: 'flex flex-col gap-2',
  muted: 'text-2xs leading-normal text-fg-dim',
  error: 'text-xs text-danger wrap-anywhere',
  buttons: 'flex justify-end gap-2 px-4.5 py-3 border-t border-line',
  cancel: ui.btnSecondary,
  primary: ui.btnPrimary,
});

export default styles;
