import { defineStyles, ui } from '../../styles/ui';

const styles = defineStyles({
  trigger: ui.statusBtn,
  overlay: ui.overlay,
  content: `${ui.dialog} top-[10%] w-[calc(var(--ui-scale)*520px)] max-h-[80vh] p-5 overflow-auto`,
  title: 'mb-2.5 text-lg font-semibold',
  description: 'my-2.5 text-xs leading-normal text-fg-dim',
  modes:
    'flex gap-1.5 [&>button]:px-3 [&>button]:py-1.5 [&>button]:text-xs [&>button]:text-fg-dim [&>button]:border [&>button]:border-line-strong [&>button]:rounded-md [&>button]:enabled:hover:bg-hover [&>button]:aria-pressed:border-accent [&>button]:aria-pressed:bg-active [&>button]:aria-pressed:text-fg [&>button]:aria-pressed:font-semibold [&>button]:disabled:opacity-50',
  search: 'w-full py-2',
  list: 'max-h-[42vh] my-2 overflow-auto [&>button]:block [&>button]:w-full [&>button]:px-2.5 [&>button]:py-1.5 [&>button]:text-left [&>button]:text-xs [&>button]:text-fg [&>button]:rounded-sm [&>button]:enabled:hover:bg-hover [&>button]:disabled:opacity-50 [&>hr]:my-2 [&>hr]:border-0 [&>hr]:border-t [&>hr]:border-line',
  group: ui.menuLabel,
  error: 'text-xs text-danger whitespace-pre-wrap wrap-anywhere',
  close: `${ui.btnSecondary} self-end shrink-0`,
});

export default styles;
