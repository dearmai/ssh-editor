import { defineStyles, ui } from '../../styles/ui';

const styles = defineStyles({
  statusTrigger: ui.statusBtn,
  inlineTrigger: ui.btnSmall,
  content: ui.menu,
  section: ui.menuLabel,
  item: `${ui.menuItem} select-none`,
  check: 'inline-flex items-center justify-center w-3.5 shrink-0',
  mIcon: 'size-[14px] shrink-0',
  sep: ui.menuSeparator,
});

export default styles;
