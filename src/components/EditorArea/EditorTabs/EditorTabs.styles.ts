import { defineStyles, ui } from '../../../styles/ui';

const styles = defineStyles({
  emptyBar: ui.bar,
  bar: `${ui.bar} items-stretch overflow-hidden`,
  tabs: 'flex items-stretch flex-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none]',
  tab: 'group/tab relative flex items-center gap-1.5 min-w-20 max-w-55 pl-3 pr-2 text-sm text-fg-dim whitespace-nowrap border-r border-line cursor-pointer select-none hover:bg-hover hover:text-fg',
  active:
    'bg-canvas text-fg hover:bg-canvas before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:bg-accent',
  /* 드래그 드롭 삽입 위치 표시 */
  dropBefore: 'shadow-[inset_2px_0_0_var(--accent)]',
  dropAfter: 'shadow-[inset_-2px_0_0_var(--accent)]',
  dirty: 'size-1.5 shrink-0 rounded-full bg-dirty',
  name: 'flex-1 overflow-hidden text-ellipsis leading-normal',
  preview: 'italic',
  /* 동일 파일명 구분용 상위 경로 */
  dirHint: `flex-initial min-w-0 text-2xs text-fg-muted ${ui.truncate}`,
  close: `${ui.iconBtn} size-4.5 opacity-0 group-hover/tab:opacity-100 focus-visible:opacity-100`,
  actions: 'flex items-center px-1 shrink-0',
  actionBtn: `${ui.iconBtn} size-6`,
  ctxMenu: ui.menu,
  ctxItem: ui.menuItem,
  ctxDisabled: ui.menuDisabled,
  ctxSeparator: ui.menuSeparator,
  /* eco: 메모리에서 해제된 탭 표시 */
  eco: 'shrink-0 text-fg-muted',
  ecoNote: 'self-center px-1 text-2xs text-fg-dim whitespace-nowrap',
});

export default styles;
