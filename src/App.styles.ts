import { defineStyles, ui } from './styles/ui';

const gutter =
  'relative z-3 bg-canvas after:absolute after:bg-line hover:bg-accent hover:after:bg-accent';
const gutterCol = 'cursor-col-resize after:inset-y-0 after:left-1/2 after:w-px';
const area = 'min-w-0 min-h-0 overflow-hidden';

/* 메인 영역: CSS Grid로 [탐색기 | 에디터 | 패널 | 터미널] 배치.
   트랙 크기는 CSS 변수로만 조절한다 — 도킹 위치가 바뀌거나 사이드바를 닫아도(0px)
   각 영역의 DOM 노드는 그대로라 에디터/터미널이 재마운트되지 않는다. */
const styles = defineStyles({
  app: 'flex flex-col w-full h-screen overflow-hidden',
  main: [
    'relative flex-1 min-h-0 grid overflow-hidden',
    'grid-cols-[var(--side-w)_var(--sgut-w)_1fr_var(--tgut-w)_var(--term-w)]',
    'grid-rows-[1fr_5px_var(--panel-h)]',
    "[grid-template-areas:'side_sgut_editor_tgut_term'_'side_sgut_pgut_tgut_term'_'side_sgut_panel_tgut_term']",
  ].join(' '),
  areaSide: `${area} [grid-area:side]`,
  areaEditor: `${area} [grid-area:editor]`,
  areaPanel: `${area} [grid-area:panel]`,

  /* 터미널 본체. 하단 도킹 시 로그/전송 패널 셀에 겹쳐 그려지고(탭 바 높이만큼 내림),
     우측 도킹 시 전용 열을 차지한다. 어느 쪽이든 DOM 노드는 동일 → xterm 유지 */
  areaTermBottom: `${area} [grid-area:panel] mt-bar z-2 bg-canvas`,
  areaTermRight: `${area} [grid-area:term]`,

  gutterSide: `${gutter} ${gutterCol} [grid-area:sgut]`,
  gutterPanel: `${gutter} [grid-area:pgut] cursor-row-resize after:inset-x-0 after:top-1/2 after:h-px`,
  gutterTerm: `${gutter} ${gutterCol} [grid-area:tgut]`,

  /* 패널 드래그 중 표시되는 도킹 드롭존 */
  dockOverlay: 'absolute inset-0 z-40',
  dockZone:
    'absolute flex items-center justify-center border-2 border-dashed border-line-strong bg-canvas/85 text-fg',
  dockRight: 'inset-y-0 right-0 w-[32%]',
  dockBottom: 'left-0 right-[32%] bottom-0 h-[34%]',
  dockCurrent: 'border-line text-fg-muted',
  dockHover: 'border-accent bg-active/90 text-fg',
  dockLabel: 'text-sm font-semibold pointer-events-none',

  statusBar:
    'flex items-stretch shrink-0 min-h-6.5 bg-raised text-fg-dim border-t border-line text-2xs select-none',
  statusBarContent: 'flex items-stretch flex-1 min-w-0 pr-1',
  /* 맨 왼쪽 접속 주소 — 상태바에서 유일하게 채운 색을 쓴다 */
  host: 'flex items-center px-3 mr-1 font-semibold whitespace-nowrap bg-host text-on-host',
  statusItem: 'flex items-center gap-1 px-2 whitespace-nowrap tabular-nums',
  pingGood: 'text-success',
  pingFair: 'text-warning',
  pingBad: 'text-danger',
  statusRight: 'flex items-stretch shrink-0 ml-auto',
  statusBtn: ui.statusBtn,
  active: 'text-fg bg-hover',
});

export default styles;
