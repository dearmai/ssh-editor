import { defineStyles, ui } from '../../../styles/ui';

const styles = defineStyles({
  screen: 'flex flex-col items-center gap-6 h-full px-6 py-10 overflow-y-auto',
  appHeader: 'flex flex-col items-center gap-2 text-center',
  appIcon: 'text-accent',
  appTitle: 'text-xl font-semibold text-fg',
  appSub: 'text-sm text-fg-dim',
  error: `${ui.errorBox} w-full max-w-[calc(var(--ui-scale)*600px)] text-center cursor-pointer`,
  cardSpinner: 'shrink-0 text-accent animate-spin',
  empty: 'text-center text-sm leading-loose text-fg-dim',

  connections: 'flex flex-col gap-5 w-full max-w-[calc(var(--ui-scale)*760px)]',
  group: 'flex flex-col gap-2.5',
  groupTitle: 'px-0.5 text-sm font-semibold text-fg',
  cards: 'grid grid-cols-[repeat(auto-fill,minmax(calc(var(--ui-scale)*210px),1fr))] gap-2.5',
  card: 'group/card relative flex flex-col gap-2 w-full min-w-0 p-3.5 bg-panel border border-line rounded-lg transition-colors hover:border-accent hover:bg-hover',
  connecting: 'border-accent',
  /* 서버 구분 색 — 카드 왼쪽 띠 */
  cardColor: 'absolute left-0 inset-y-3 w-1 rounded-r-full pointer-events-none',
  /* 수정/삭제 버튼 — 카드 hover 시 노출 */
  cardActions:
    'absolute top-2 right-2 z-1 flex gap-0.5 opacity-0 transition-opacity group-hover/card:opacity-100 group-focus-within/card:opacity-100',
  cardActionBtn: `${ui.iconBtn} size-6 bg-raised`,
  cardMain:
    'flex flex-col items-start gap-1.5 w-full min-w-0 text-left disabled:cursor-not-allowed',
  cardIcon: 'shrink-0 text-accent',
  cardName: `w-full text-base font-semibold text-fg ${ui.truncate}`,
  cardMeta: `w-full text-xs text-fg-dim ${ui.truncate}`,
  dirChips: 'flex flex-wrap gap-1 pt-2 border-t border-line',
  dirChip:
    'flex items-center gap-1 max-w-full px-1.5 py-0.5 text-2xs text-fg-dim whitespace-nowrap bg-raised border border-line rounded-sm overflow-hidden enabled:hover:bg-active enabled:hover:border-accent enabled:hover:text-fg disabled:opacity-50 disabled:cursor-not-allowed',
  addBtn: `${ui.btnPrimary} gap-1.5`,

  /* 서버 카드 우클릭 메뉴 */
  ctxMenu: ui.menu,
  ctxItem: ui.menuItem,
  ctxEnd: 'ml-auto',
  ctxDot: 'size-3 shrink-0 rounded-full border border-line-strong',
  ctxDanger: ui.menuDanger,
  ctxSeparator: ui.menuSeparator,
});

export default styles;
