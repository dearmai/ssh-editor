import { defineStyles, ui } from '../../styles/ui';

const styles = defineStyles({
  panel: 'flex flex-col h-full bg-canvas overflow-hidden',
  /* 우측 도킹일 때만 보이는 패널 타이틀바 */
  header: `${ui.bar} items-center gap-1 pl-0.5 pr-1`,
  title: `flex-1 ${ui.sectionTitle} ${ui.truncate}`,
  dockHandle: `${ui.iconBtn} w-5 h-6 cursor-grab active:cursor-grabbing hover:bg-active hover:text-fg`,
  actionBtn: `${ui.iconBtn} size-6`,
  /* 좌 = 분할 영역(TerminalGrid), 우 = 탭 사이드바(VSCode식) */
  body: 'flex flex-row flex-1 min-h-0 overflow-hidden',
  main: 'flex-1 min-w-0 h-full',
});

export default styles;
