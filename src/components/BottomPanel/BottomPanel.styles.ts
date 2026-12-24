import { defineStyles, ui } from '../../styles/ui';

const styles = defineStyles({
  panel: 'flex flex-col h-full bg-canvas overflow-hidden',
  header: `${ui.bar} items-stretch`,
  tabs: 'flex items-stretch flex-1 overflow-x-auto [scrollbar-width:none]',
  tab: 'relative flex items-center gap-1.5 px-3.5 text-xs text-fg-dim whitespace-nowrap cursor-pointer transition-colors hover:text-fg hover:bg-hover',
  active:
    'is-active text-fg font-semibold after:absolute after:inset-x-2.5 after:bottom-0 after:h-0.5 after:rounded-full after:bg-accent',
  badge:
    'inline-flex items-center justify-center min-w-4.5 h-4.5 px-1 rounded-full bg-accent-solid text-on-accent text-2xs font-semibold tabular-nums',
  /* 터미널 탭의 세션 개수 배지 */
  count:
    'inline-flex items-center justify-center min-w-4.5 h-4.5 px-1 rounded-full bg-active text-fg text-2xs font-semibold tabular-nums in-[.is-active]:bg-accent-solid in-[.is-active]:text-on-accent',
  actions: 'flex items-center gap-0.5 px-1 shrink-0',
  actionBtn: `${ui.iconBtn} size-6`,
  /* 패널 도킹 위치 드래그 손잡이 */
  dockHandle: `${ui.iconBtn} w-5 h-6 cursor-grab active:cursor-grabbing hover:bg-active hover:text-fg`,
  content: 'relative flex-1 overflow-hidden',
  empty: 'flex items-center justify-center h-full text-xs text-fg-muted',
});

export default styles;
