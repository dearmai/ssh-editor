import { defineStyles, ui } from '../../styles/ui';

const styles = defineStyles({
  statusBtn: ui.statusBtn,
  /* 언어 선택 팔레트 (상단 중앙 command-palette 스타일) */
  overlay: ui.overlay,
  content: `${ui.dialog} top-17.5 w-[calc(var(--ui-scale)*480px)] max-h-[calc(100vh-140px)] overflow-hidden`,
  search: 'm-2.5 mb-1.5 px-2.5 py-2 text-sm',
  list: 'flex-1 min-h-0 px-1.5 pt-1 pb-2 overflow-y-auto',
  empty: 'p-4 text-center text-xs text-fg-muted',
  item: 'flex items-center gap-2 w-full px-2.5 py-2 text-left text-fg rounded-md cursor-pointer',
  itemActive: 'bg-active',
  itemLabel: 'text-sm',
  itemId: 'font-mono text-2xs text-fg-dim',
  check: 'ml-auto shrink-0 text-accent',
  srOnly: 'sr-only',
});

export default styles;
