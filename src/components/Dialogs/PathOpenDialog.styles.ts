import { defineStyles } from '../../styles/ui';

const styles = defineStyles({
  content: 'w-[calc(var(--ui-scale)*660px)]',
  list: 'max-h-75 overflow-y-auto border border-line-strong rounded-md empty:hidden',
  option:
    'flex items-center gap-2 px-2.5 py-2 text-sm text-fg cursor-pointer hover:bg-hover [&_span]:wrap-anywhere [&_svg]:shrink-0',
  selected: 'bg-active shadow-[inset_2px_0_0_var(--accent)] hover:bg-active',
});

export default styles;
