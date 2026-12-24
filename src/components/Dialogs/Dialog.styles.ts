import { defineStyles, ui } from '../../styles/ui';

const card = 'bg-canvas border border-line rounded-md';
const inlineCode = '[&_code]:px-1 [&_code]:py-px [&_code]:font-mono [&_code]:text-2xs [&_code]:text-fg [&_code]:bg-active [&_code]:rounded-sm';

/* 'settings' 는 스타일이 없는 표시용 클래스 — 환경설정 안의 form·buttons 가 in-[.settings] 로 참조한다 */
const styles = defineStyles({
  overlay: ui.overlay,
  content: `${ui.dialog} top-1/2 -translate-y-1/2 w-[calc(var(--ui-scale)*460px)] max-h-[calc(100vh-48px)]`,
  wideContent: 'w-[calc(var(--ui-scale)*800px)]',
  header: 'flex items-center justify-between px-5 pt-4 pb-3 shrink-0 border-b border-line',
  title: 'text-base font-semibold text-fg',
  closeBtn: `${ui.iconBtn} size-6`,

  form: 'flex flex-col gap-3.5 px-5 py-4 overflow-y-auto in-[.settings]:flex-1 in-[.settings]:min-h-0',
  row: 'flex gap-3',
  field: 'flex flex-col gap-1.5',
  label: 'text-xs font-medium text-fg-dim',
  radioGroup: 'flex gap-4',
  radio: 'flex items-center gap-1.5 text-xs text-fg cursor-pointer',
  checkLabel: 'flex items-center gap-2 text-xs text-fg cursor-pointer',
  select: 'px-1.5 py-1 text-xs',
  error: `${ui.errorBox} wrap-anywhere`,
  hint: 'text-2xs leading-normal text-fg-muted',
  sectionTitle: `mt-1.5 ${ui.sectionTitle}`,

  /* 환경설정에서는 내용 길이와 관계없이 버튼이 창 아래쪽에 붙어 있게 한다 */
  buttons:
    'flex justify-end gap-2 pt-1 in-[.settings]:sticky in-[.settings]:-bottom-4 in-[.settings]:mt-auto in-[.settings]:-mb-4 in-[.settings]:-mx-1 in-[.settings]:px-1 in-[.settings]:pt-2.5 in-[.settings]:pb-4 in-[.settings]:bg-panel',
  cancelBtn: ui.btnSecondary,
  submitBtn: ui.btnPrimary,
  /* 위험 동작(삭제 등) 확인 버튼 */
  dangerBtn: 'bg-danger-solid text-on-danger enabled:hover:bg-danger-solid enabled:hover:brightness-90',

  /* 재접속 진행 중 표시 */
  reconnectingRow: 'flex items-center gap-2 px-0.5 py-1.5 text-sm text-fg-dim',
  spin: 'animate-spin',

  /* 접속 중 표시 */
  connectingRow: 'flex items-center gap-3',
  connectingSpin: 'shrink-0 text-accent animate-spin',
  connectingText: 'flex flex-col flex-1 min-w-0 gap-1 wrap-anywhere',
  connectingTime: 'shrink-0 text-xs text-fg-dim tabular-nums',

  /* .ssh/config 가져오기 */
  importSection: 'px-5 py-2 shrink-0 border-b border-line',
  importToggle:
    'flex items-center gap-1.5 py-1 text-xs text-fg-dim cursor-pointer transition-colors hover:text-fg',
  importList: 'flex flex-col mt-1.5 max-h-45 overflow-y-auto border border-line-strong rounded-md',
  importItem:
    'flex items-baseline gap-2 px-2.5 py-2 text-left bg-canvas cursor-pointer transition-colors hover:bg-hover',
  importName: 'shrink-0 text-xs font-medium text-fg',
  importMeta: `text-2xs text-fg-muted ${ui.truncate}`,

  /* 설정 다이얼로그. 상단 고정(탭을 바꿔도 위치가 흔들리지 않게) + 높이 고정, 내용은 스크롤 */
  settingsContent: 'settings top-12 translate-y-0 w-[calc(var(--ui-scale)*680px)] h-[min(calc(var(--ui-scale)*600px),calc(100vh-96px))]',
  tabBar: 'flex gap-0.5 px-4 shrink-0 border-b border-line',
  tabBtn:
    'flex items-center gap-1.5 px-3 py-2.5 text-xs text-fg-dim border-b-2 border-transparent cursor-pointer transition-colors hover:text-fg',
  tabActive: 'text-fg font-semibold border-accent',
  preview: `shrink-0 px-3 py-2.5 text-fg ${card} ${ui.truncate}`,
  segGroup: 'flex gap-1.5',
  segBtn:
    'flex flex-1 items-center justify-center gap-1.5 px-2.5 py-2 text-xs text-fg-dim border border-line-strong rounded-md transition-colors hover:bg-hover hover:text-fg',
  segActive: 'text-fg font-semibold bg-active border-accent shadow-[0_0_0_1px_var(--accent)] hover:bg-active',

  /* 색상 테마 선택 */
  themeGrid: 'grid grid-cols-2 gap-1.5',
  themeChip: `flex items-center gap-2 px-2 py-1.5 text-left transition-colors hover:bg-hover ${card}`,
  themeChipActive: 'bg-active border-accent shadow-[0_0_0_1px_var(--accent)] hover:bg-active',
  swatches: 'flex gap-0.5 p-[3px] shrink-0 border rounded-sm',
  swatch: 'w-[9px] h-4 rounded-[2px]',
  themeName: `text-xs text-fg ${ui.truncate}`,

  /* 시작 디렉토리·점프 호스트 목록 */
  iconRemoveBtn: `${ui.iconBtn} w-7 border border-line-strong enabled:hover:text-danger enabled:hover:border-danger`,
  addDirBtn: `${ui.btnSmall} self-start mt-0.5 text-xs border-dashed`,
  advanced: `flex flex-col gap-3 px-3 py-2.5 ${card}`,
  jumpCard: 'flex flex-col gap-1.5 pb-2 border-b border-dashed border-line',

  /* 서버 색상 선택 */
  colorRow: 'flex flex-wrap items-center gap-2',
  colorSwatch: 'flex items-center justify-center size-6 rounded-full border border-line-strong',
  colorNone: 'text-fg-dim hover:text-fg',
  colorSelected: 'outline-2 outline-offset-2 outline-accent',
  colorCustom:
    'flex items-center gap-1.5 px-2 py-1 text-2xs text-fg-dim border border-line-strong rounded-md cursor-pointer hover:bg-hover hover:text-fg [&>input]:w-6 [&>input]:h-4 [&>input]:p-0 [&>input]:border-0 [&>input]:cursor-pointer',

  /* 저장 충돌 등 선택지 다이얼로그 */
  conflictMsg: `text-sm leading-relaxed text-fg-dim ${inlineCode}`,
  conflictActions: 'flex flex-col gap-2',
  conflictBtn: `flex flex-col items-start gap-1 px-3 py-2.5 text-left transition-colors enabled:hover:bg-hover enabled:hover:border-accent disabled:opacity-50 disabled:cursor-not-allowed ${card}`,
  danger: 'enabled:hover:border-danger',
  conflictBtnTitle: 'text-sm font-semibold text-fg',
  conflictBtnDesc: `text-2xs leading-normal text-fg-dim ${inlineCode}`,

  /* 들여쓰기 그리드 */
  indentGrid: 'grid grid-cols-[repeat(auto-fill,minmax(calc(var(--ui-scale)*190px),1fr))] gap-1.5',
  indentCell: `flex items-center gap-1.5 p-1.5 ${card}`,
  indentExt: `flex-1 min-w-0 font-mono text-xs text-fg ${ui.truncate}`,
  /* 탭/공백 전환 — 좁은 폭에 맞춘 2칸 토글 */
  indentToggle: 'flex shrink-0 border border-line-strong rounded-sm overflow-hidden',
  indentToggleBtn: 'px-1.5 py-1 text-2xs text-fg-dim cursor-pointer hover:text-fg hover:bg-hover',
  indentToggleOn:
    'bg-accent-solid text-on-accent font-semibold hover:bg-accent-solid hover:text-on-accent',
  indentSize: 'w-13 shrink-0 px-1 py-0.5 text-2xs',
  indentRemove: `${ui.iconBtn} size-5`,
  indentAdd: 'flex items-center gap-1.5 [&_input]:w-35',

  passwordInput: 'relative flex-1 w-full min-w-0 [&_input]:w-full [&_input]:pr-9',
  passwordToggle: `${ui.iconBtn} absolute right-1 top-1/2 -translate-y-1/2 size-6`,

  /* 파일 연결 (Windows) */
  assocToolbar: 'flex flex-wrap items-center gap-2',
  assocCount: 'ml-auto text-2xs text-fg-muted',
  assocGroup: 'flex flex-col gap-1.5',
  assocGroupHead: 'flex items-center gap-1.5 text-xs font-semibold text-fg cursor-pointer',
  assocGroupCount: 'text-2xs font-normal text-fg-muted',
  assocGrid: 'grid grid-cols-[repeat(auto-fill,minmax(calc(var(--ui-scale)*140px),1fr))] gap-1 pl-5',
  assocItem: `flex items-center gap-1.5 min-w-0 px-1.5 py-1 cursor-pointer hover:bg-hover ${card}`,
  assocItemOn: 'border-accent',
  assocExt: 'shrink-0 font-mono text-xs text-fg',
  assocApp: `flex-1 min-w-0 text-right text-2xs text-fg-muted ${ui.truncate}`,
  assocWarn: 'shrink-0 text-warning',
  assocStar: 'ml-auto shrink-0 text-accent fill-accent',
  assocStarInline: 'align-[-1px] text-accent fill-accent',
});

export default styles;
