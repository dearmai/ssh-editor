import { defineStyles } from '../../styles/ui';

const styles = defineStyles({
  content: 'w-[calc(var(--ui-scale)*760px)]',
  version: 'mt-1.5 text-xs text-fg-dim',
  notes: 'min-h-0 overflow-y-auto overscroll-contain select-text',
});

export default styles;
