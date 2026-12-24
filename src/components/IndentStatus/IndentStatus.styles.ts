import { defineStyles, ui } from '../../styles/ui';

const styles = defineStyles({
  statusBtn: ui.statusBtn,
  /* 이 파일에만 적용된 오버라이드가 있을 때 점으로 표시 */
  overrideDot: 'size-1.5 rounded-full bg-accent',
  menu: `${ui.menu} min-w-55`,
  menuLabel: ui.menuLabel,
  item: `${ui.menuItem} w-full`,
  itemCheck: 'ml-auto',
  separator: ui.menuSeparator,
  source: 'px-2 pt-1 pb-1.5 text-2xs leading-normal text-fg-dim',
  sourceKey: 'font-mono text-fg',
});

export default styles;
