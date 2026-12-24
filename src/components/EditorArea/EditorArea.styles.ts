import { defineStyles } from '../../styles/ui';

const styles = defineStyles({
  area: 'flex flex-col h-full bg-canvas overflow-hidden',
  pane: 'relative flex flex-col h-full overflow-hidden',
  emptyPane: 'flex flex-1 items-center justify-center p-6 text-center text-sm text-fg-muted',
  /* 활성(포커스) 패널 = 파일 오픈 대상. 상단 액센트 스트립 + 외곽선 */
  paneActive:
    'after:absolute after:inset-0 after:z-7 after:border after:border-accent/60 after:pointer-events-none',
  activeStrip: 'absolute inset-x-0 top-0 z-8 h-0.5 bg-accent pointer-events-none',
  /* 드롭 위치 표시 (가운데=이동, 가장자리=해당 방향 분할). 탭 바 아래부터. 클릭 통과 */
  dropZone:
    'absolute z-6 bg-accent/20 border-2 border-dashed border-accent pointer-events-none transition-all duration-75',
  zone_center: 'inset-0 top-bar',
  zone_right: 'inset-0 top-bar left-[55%]',
  zone_left: 'inset-0 top-bar right-[55%]',
  zone_bottom: 'inset-0 top-[60%]',
  zone_top: 'inset-0 top-bar bottom-[55%]',
});

export default styles;
