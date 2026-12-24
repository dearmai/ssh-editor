import { defineStyles } from '../../../styles/ui';

const styles = defineStyles({
  viewer: 'flex flex-col h-full min-h-0 text-fg bg-canvas',
  toolbar:
    'flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 text-xs bg-panel border-b border-line [&_button]:inline-flex [&_button]:items-center [&_button]:gap-1 [&_button]:px-2 [&_button]:py-1 [&_button]:border [&_button]:border-line-strong [&_button]:rounded-sm [&_button]:enabled:hover:bg-hover [&_button]:disabled:opacity-45 [&_button]:disabled:cursor-default [&_input]:px-1.5 [&_input]:py-1',
  /* toolbar 의 버튼 규칙보다 우선해야 하므로 ! 를 붙인다 */
  on: 'bg-accent-solid! border-accent-solid! text-on-accent!',
  badge: 'px-1.5 py-0.5 text-2xs font-medium text-fg bg-active rounded-sm',
  slider: 'w-35 p-0! border-0!',
  pos: 'text-fg-dim whitespace-nowrap tabular-nums',
  search:
    "flex items-center gap-1 ml-auto [&_input:not([type='checkbox'])]:min-w-45 [&_label]:inline-flex [&_label]:items-center [&_label]:gap-1 [&_label]:text-fg-dim [&_label]:cursor-pointer",
  inline: 'flex gap-1',
  error: 'px-2.5 py-1.5 text-xs text-danger',
  results: 'max-h-[35%] overflow-auto text-xs border-b border-line',
  resultsHead:
    'sticky top-0 flex items-center justify-between px-2.5 py-1 text-fg-dim bg-panel [&_button]:px-1.5 [&_button]:py-0.5 [&_button]:border [&_button]:border-line-strong [&_button]:rounded-sm [&_button]:hover:bg-hover',
  muted: 'px-2.5 py-1 text-fg-muted',
  hit: 'flex w-full gap-2.5 px-2.5 py-0.5 text-left font-mono text-xs leading-normal text-fg cursor-pointer hover:bg-hover',
  lineNo: 'min-w-14 shrink-0 text-right text-fg-muted',
  hitText: 'overflow-hidden text-ellipsis whitespace-pre',
  content:
    'flex-1 min-h-0 px-3 py-2 overflow-auto select-text [&_pre]:font-mono [&_pre]:text-[length:var(--editor-font-size,13px)] [&_pre]:leading-normal [&_pre]:whitespace-pre',

  /* 연속 스크롤 보기: scroller 가 세로 스크롤, overlay 는 화면에 고정된 채 보이는 줄만 그린다 */
  scroller: 'flex-1 min-h-0 overflow-x-hidden overflow-y-auto outline-none',
  overlay: 'sticky top-0 overflow-x-auto overflow-y-hidden select-text',
  lines: 'min-w-max font-mono text-[length:var(--editor-font-size,13px)]',
  row: 'flex whitespace-pre',
  ln: 'sticky left-0 box-content shrink-0 pr-3 text-right text-fg-muted bg-canvas select-none',
  txt: 'pr-4',
  pending: 'text-fg-muted',
  /* Hex 보기 본문 */
  hex: '[font-variant-ligatures:none] [tab-size:1]',
});

export default styles;
