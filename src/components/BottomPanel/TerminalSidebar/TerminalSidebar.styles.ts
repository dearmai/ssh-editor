import { defineStyles, ui } from '../../../styles/ui';

/* 'icon-rail'·'term-active' 는 스타일이 없는 표시용 클래스 — 하위 요소가 in-[...] 로 참조한다 */
const dropLine =
  'after:absolute after:inset-x-1 after:h-0.5 after:rounded-full after:bg-accent after:z-3 after:pointer-events-none';

const styles = defineStyles({
  sidebar: 'flex flex-col flex-[0_0_calc(var(--ui-scale)*172px)] min-h-0 bg-panel border-l border-line',
  /* 아이콘 레일 (우측 도킹): 이름 대신 터미널 아이콘만 세로로 나열 */
  iconRail: 'icon-rail flex-[0_0_calc(var(--ui-space)*72px)]',

  head: 'flex items-center justify-between min-h-7.5 pl-2.5 pr-1 shrink-0 border-b border-line in-[.icon-rail]:justify-center in-[.icon-rail]:px-0 in-[.icon-rail]:py-1.5',
  headTitle: ui.sectionTitle,
  headActions:
    'flex items-center gap-px in-[.icon-rail]:grid in-[.icon-rail]:grid-cols-[repeat(2,calc(var(--ui-space)*28px))] in-[.icon-rail]:gap-1',
  iconBtn: `${ui.iconBtn} size-5.5 in-[.icon-rail]:size-7 in-[.icon-rail]:[&>svg]:size-[16px]`,

  list: 'flex-1 min-h-0 overflow-y-auto py-1',
  empty: 'px-2.5 py-3 text-xs text-fg-muted in-[.icon-rail]:hidden',

  /* 분할 그룹(=VSCode 탭): 여러 패널을 하나로 묶어 표시 */
  group: 'relative',
  /* 활성 그룹(메인 영역에 보이는 그룹) 배경 강조 */
  activeGroup: 'term-active bg-hover',
  /* 2개 이상 분할된 그룹: 왼쪽 세로 연결선 (행 배경 위로 올려 hover 시 끊김 방지) */
  splitGroup:
    'before:absolute before:left-[calc(var(--ui-space)*15px)] before:inset-y-3.5 before:w-[1.5px] before:rounded-full before:bg-line-strong before:z-1 before:pointer-events-none [&.term-active]:before:bg-accent in-[.icon-rail]:before:left-1 in-[.icon-rail]:before:inset-y-2',

  row: 'group/row relative flex items-center gap-1.5 h-7 pl-2.5 pr-1 text-xs text-fg-dim border-l-2 border-transparent cursor-pointer select-none hover:bg-hover hover:text-fg in-[.icon-rail]:grid in-[.icon-rail]:grid-cols-[minmax(0,1fr)_calc(var(--ui-space)*22px)] in-[.icon-rail]:gap-2 in-[.icon-rail]:h-11 in-[.icon-rail]:pl-2',
  /* 분할 그룹에 속한 패널: 들여쓰기 + 가로 연결선 */
  rowGrouped:
    'pl-7 before:absolute before:left-[calc(var(--ui-space)*13px)] before:top-1/2 before:w-2.5 before:h-[1.5px] before:bg-line-strong before:z-1 before:pointer-events-none in-[.term-active]:before:bg-accent in-[.icon-rail]:before:left-0.5 in-[.icon-rail]:before:w-[5px]',
  /* 포커스된 터미널 */
  focused: 'bg-active text-fg font-semibold border-accent hover:bg-active',
  /* 사이드바 내 드래그 재배치/그룹 이동 시 삽입 위치 표시 */
  dropBefore: `${dropLine} after:-top-px`,
  dropAfter: `${dropLine} after:-bottom-px`,

  rowTitle: `flex-1 ${ui.truncate}`,
  rowIcon: 'flex items-center justify-center',
  /* 인라인 이름 변경 입력 */
  rename: 'flex-1 min-w-0 px-1 py-0.5 text-xs text-fg bg-canvas border border-accent rounded-sm select-text',
  /* 아이콘 레일에서도 자리를 따로 확보해 hover 시 아이콘과 겹치거나 움직이지 않는다 */
  rowClose: `${ui.iconBtn} size-4.5 opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100 in-[.icon-rail]:size-5.5`,
});

export default styles;
