import { defineStyles, ui } from '../../styles/ui';

const styles = defineStyles({
  panel: 'flex flex-col h-full bg-panel overflow-hidden',
  serverHeader: `${ui.bar} items-center gap-1 pl-3 pr-1.5`,
  serverName: `flex-1 ${ui.sectionTitle} ${ui.truncate}`,
  /* 서버 구분 색 */
  colorDot: 'size-2.5 mr-1 shrink-0 rounded-full',
  serverNameEmpty: `flex-1 ${ui.sectionTitle} text-fg-dim`,
  headerActions: 'flex items-center gap-0.5 shrink-0',
  sessionSelect: 'max-w-25 px-1 py-0.5 text-2xs text-fg rounded-sm cursor-pointer',
  iconBtn: `${ui.iconBtn} size-6`,
  danger: 'enabled:hover:text-danger',
  content: 'flex-1 overflow-hidden',
  modeBtn:
    'px-3 py-1 text-xs text-fg-dim rounded-md transition-colors hover:text-fg hover:bg-hover aria-pressed:bg-active aria-pressed:text-fg aria-pressed:font-semibold',
});

export default styles;
