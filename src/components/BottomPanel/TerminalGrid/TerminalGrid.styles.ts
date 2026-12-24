import { defineStyles, ui } from '../../../styles/ui';

const gutter = 'absolute z-5 after:absolute after:bg-line hover:after:bg-accent';

const styles = defineStyles({
  grid: 'relative size-full overflow-hidden',
  /* 각 분할 패널: 트리에서 계산한 %좌표로 절대 배치 (DOM 위치가 고정돼 xterm 상태가 보존된다).
     isolate: 내부 z-index(액센트 라인·분리 버튼)가 거터 위로 튀지 않도록 스택 컨텍스트 격리 */
  pane: 'group/pane absolute z-1 isolate flex-col min-w-0 min-h-0 overflow-hidden',
  /* 분할 시 활성 패널 상단 액센트 라인 */
  paneActive:
    'after:absolute after:inset-x-0 after:top-0 after:h-0.5 after:bg-accent after:z-7 after:pointer-events-none',
  /* 두 패널 경계의 리사이즈 거터 (히트 영역 9px, 가운데 1px 구분선) */
  gutterV: `${gutter} w-[9px] -ml-1 cursor-col-resize after:left-1 after:inset-y-0 after:w-px`,
  gutterH: `${gutter} h-[9px] -mt-1 cursor-row-resize after:top-1 after:inset-x-0 after:h-px`,
  /* 분할 시 각 칸 우상단 hover 분할-닫기 버튼 (캡션 바 없이 깔끔하게) */
  unsplit: `${ui.iconBtn} absolute top-1 right-1 z-8 size-5.5 bg-raised border border-line-strong opacity-0 group-hover/pane:opacity-100 focus-visible:opacity-100`,
  body: 'relative flex-1 min-h-0',
  dropZone: 'absolute z-6 bg-accent/25 border-2 border-accent pointer-events-none',
  zone_left: 'inset-y-0 left-0 w-1/2',
  zone_right: 'inset-y-0 right-0 w-1/2',
  zone_top: 'inset-x-0 top-0 h-1/2',
  zone_bottom: 'inset-x-0 bottom-0 h-1/2',
  empty: 'absolute inset-0 flex items-center justify-center text-xs text-fg-muted',
});

export default styles;
