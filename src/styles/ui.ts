import { twMerge, type ClassNameValue } from 'tailwind-merge';

/** 조건부 클래스 결합. 뒤에 온 클래스가 같은 속성의 앞 클래스를 대체한다 */
export const cn = (...classes: ClassNameValue[]): string => twMerge(classes);

/** 클래스 맵 정의. 공용 조각과 겹치는 클래스는 뒤에 쓴 쪽이 이긴다 */
export const defineStyles = <K extends string>(styles: Record<K, string>): Record<K, string> =>
  Object.fromEntries(
    Object.entries<string>(styles).map(([key, value]) => [key, cn(value)])
  ) as Record<K, string>;

const menuItem =
  'flex items-center gap-2 px-2.5 py-1.5 text-xs text-fg rounded-sm cursor-pointer outline-none';
const btn =
  'inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-md cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

/** 여러 화면에서 같이 쓰는 조각 */
export const ui = {
  /** 아이콘만 있는 버튼 (크기는 쓰는 쪽에서 size-* 로 지정) */
  iconBtn:
    'flex items-center justify-center shrink-0 rounded-sm text-fg-dim transition-colors enabled:hover:bg-active enabled:hover:text-fg disabled:opacity-45 disabled:cursor-not-allowed',
  btnPrimary: `${btn} bg-accent-solid text-on-accent enabled:hover:bg-accent-solid-hover`,
  btnSecondary: `${btn} border border-line-strong text-fg enabled:hover:bg-hover`,
  /** 글자가 작은 보조 버튼 (목록 비우기 등) */
  btnSmall:
    'inline-flex items-center gap-1 px-2 py-1 text-2xs text-fg-dim border border-line-strong rounded-sm transition-colors enabled:hover:bg-hover enabled:hover:text-fg disabled:opacity-50 disabled:cursor-default',

  menu: 'min-w-45 p-1 bg-panel border border-line-strong rounded-lg shadow-xl z-300',
  menuItem: `${menuItem} hover:bg-accent-solid hover:text-on-accent data-highlighted:bg-accent-solid data-highlighted:text-on-accent data-disabled:opacity-45 data-disabled:pointer-events-none`,
  menuDanger:
    'text-danger hover:bg-danger-solid hover:text-on-danger data-highlighted:bg-danger-solid data-highlighted:text-on-danger',
  menuDisabled: 'opacity-45 pointer-events-none',
  menuSeparator: 'h-px my-1 bg-line',
  menuLabel: 'px-2 pt-1.5 pb-1 text-2xs font-semibold text-fg-muted',

  overlay: 'fixed inset-0 z-200 bg-scrim animate-fade',
  dialog:
    'fixed left-1/2 -translate-x-1/2 z-201 flex flex-col max-w-[calc(100vw-32px)] bg-panel text-fg border border-line-strong rounded-xl shadow-2xl animate-pop',

  /** 패널·사이드바 머리글 */
  bar: 'h-bar shrink-0 flex bg-raised border-b border-line',
  sectionTitle: 'text-xs font-semibold text-fg',
  errorBox: 'px-3 py-2 text-xs text-danger bg-danger/10 border border-danger/45 rounded-md',
  statusBtn:
    'flex items-center gap-1 h-full px-2 text-2xs text-fg-dim whitespace-nowrap cursor-pointer transition-colors hover:bg-active hover:text-fg',
  truncate: 'overflow-hidden text-ellipsis whitespace-nowrap',
} as const;
