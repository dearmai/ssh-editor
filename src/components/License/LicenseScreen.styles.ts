import { defineStyles, ui } from '../../styles/ui';

const styles = defineStyles({
  screen: 'fixed inset-0 flex items-center justify-center p-6 bg-canvas font-ui',
  card: 'flex flex-col gap-3 w-[calc(var(--ui-scale)*440px)] max-w-full px-7 pt-7 pb-6 bg-panel border border-line-strong rounded-xl shadow-2xl',
  brand: 'text-xs text-fg-dim',
  title: 'text-lg font-semibold text-fg',
  reason: 'text-sm text-warning',
  help: 'text-xs leading-normal text-fg-dim',
  machine: 'flex items-center gap-2.5 mt-1 px-3 py-2.5 bg-canvas border border-line rounded-md',
  machineLabel: 'text-xs text-fg-dim',
  machineCode: 'flex-1 font-mono text-lg tracking-widest text-fg select-text',
  copyBtn: ui.btnSmall,
  form: 'flex flex-col gap-3 mt-1.5',
  label: 'flex flex-col gap-1.5 text-xs font-medium text-fg-dim',
  input: 'px-2.5 py-2 font-mono text-sm text-fg select-text',
  submitBtn: `${ui.btnPrimary} self-end`,
  error: 'text-xs text-danger select-text',
  path: 'mt-1 text-2xs leading-normal text-fg-muted break-all select-text',
});

export default styles;
