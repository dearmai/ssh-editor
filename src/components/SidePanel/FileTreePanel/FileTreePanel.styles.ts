import { defineStyles, ui } from '../../../styles/ui';

const styles = defineStyles({
  panel: 'flex flex-col h-full overflow-hidden',
  header: 'flex items-center gap-1 px-2 py-1 shrink-0 border-b border-line',
  pathDisplay: `group/path flex items-center flex-1 gap-1 px-1.5 py-1 text-2xs text-fg-dim border border-transparent rounded-sm cursor-text hover:bg-hover hover:border-line-strong hover:text-fg ${ui.truncate}`,
  pathEditIcon: 'shrink-0 text-fg-muted group-hover/path:text-fg',
  pathInput: 'flex-1 min-w-0 px-1.5 py-1 text-2xs rounded-sm',
  iconBtn: `${ui.iconBtn} size-6`,

  tree: 'flex-1 overflow-x-hidden overflow-y-auto',
  item: 'flex items-center gap-1 min-h-6 py-0.5 pr-1 cursor-pointer select-none hover:bg-hover',
  selected: 'bg-active shadow-[inset_2px_0_0_var(--accent)] hover:bg-active',
  /* DnD 드롭 대상 하이라이트 */
  dropTarget: 'bg-active shadow-[inset_0_0_0_1px_var(--accent)]',
  treeDropActive: 'shadow-[inset_0_0_0_1px_var(--accent)]',
  chevron: 'flex items-center justify-center w-4 shrink-0 text-fg-dim',
  fileIcon: 'flex items-center shrink-0 text-fg-dim',
  name: `text-sm text-fg ${ui.truncate}`,
  loading: 'px-2 py-1 text-xs text-fg-muted',
  empty: 'px-4 py-6 text-center text-xs leading-loose text-fg-dim',

  /* 빈 상태 서버 목록 */
  serverList: 'flex flex-col gap-1.5 p-2 overflow-y-auto',
  serverListTitle: `px-1 pt-1 pb-0.5 ${ui.sectionTitle}`,
  serverError: `${ui.errorBox} cursor-pointer break-words`,
  serverGroup: 'flex flex-col gap-1',
  serverRow: 'group/server relative flex items-stretch',
  serverColor: 'absolute left-0 inset-y-1.5 z-1 w-1 rounded-r-full pointer-events-none',
  serverItem:
    'flex items-center flex-1 min-w-0 gap-2 px-2.5 py-2 text-left text-fg bg-canvas border border-line rounded-md transition-colors enabled:hover:bg-hover enabled:hover:border-accent disabled:opacity-50 disabled:cursor-not-allowed',
  /* 수정/삭제 버튼 — 행 hover 시 노출 */
  serverActions:
    'absolute right-1 top-1/2 -translate-y-1/2 flex gap-0.5 opacity-0 transition-opacity group-hover/server:opacity-100 group-focus-within/server:opacity-100',
  serverActionBtn: `${ui.iconBtn} size-6 bg-raised`,
  serverName: `flex-1 text-xs font-medium ${ui.truncate}`,
  serverHost: `max-w-[45%] text-2xs text-fg-muted ${ui.truncate}`,
  serverDirs: 'flex flex-col gap-1 pl-4 pb-1',
  /* 시작 디렉토리: 한 줄에 하나씩 전체 경로 */
  serverDirRow:
    'flex items-center gap-1.5 w-full min-w-0 px-1.5 py-1 text-left text-2xs text-fg-dim bg-raised border border-line rounded-sm enabled:hover:bg-hover enabled:hover:border-accent enabled:hover:text-fg disabled:opacity-50 disabled:cursor-not-allowed',
  /* 넘치면 앞부분(head)만 …로 줄이고 마지막 디렉토리명(tail)은 끝까지 보여준다 */
  serverDirPath: 'flex flex-1 min-w-0 leading-normal',
  serverDirHead: `shrink-[9999] ${ui.truncate}`,
  /* 마지막 이름만으로 폭이 차도 생략됐다는 표시(…)는 남긴다 */
  serverDirHeadMin: 'min-w-[1.2em]',
  serverDirTail: 'min-w-0 break-all',
  spin: 'animate-spin',

  contextMenu: ui.menu,
  contextItem: ui.menuItem,
  danger: ui.menuDanger,
  separator: ui.menuSeparator,
  /* 루트 컨텍스트 메뉴 상단의 현재 경로 표시 (긴 경로는 앞쪽을 줄인다) */
  contextHeader: `max-w-70 px-2.5 pt-1 pb-1.5 text-left text-2xs text-fg-muted [direction:rtl] ${ui.truncate}`,

  /* 디렉토리 전환 메뉴 */
  dirMenu: `${ui.menu} min-w-50 max-w-90`,
  dirMenuTitle: ui.menuLabel,
  dirMenuItem: ui.menuItem,
  disabled:
    'opacity-50 cursor-not-allowed hover:bg-transparent hover:text-fg data-highlighted:bg-transparent data-highlighted:text-fg',
  dirEmpty: 'px-2 pt-1 pb-1.5 text-2xs text-fg-muted',
  /* 디렉토리 행 (이동 + 제거) */
  dirRow: 'flex items-center gap-0.5',
  dirRowMain:
    'flex items-center flex-1 min-w-0 gap-1.5 px-2 py-1.5 text-left text-xs text-fg rounded-sm hover:bg-hover',
  dirRemove: `${ui.iconBtn} size-6 enabled:hover:text-danger`,
  dirCheck: 'inline-flex items-center justify-center w-3.5 shrink-0',
  dirText: ui.truncate,
});

export default styles;
