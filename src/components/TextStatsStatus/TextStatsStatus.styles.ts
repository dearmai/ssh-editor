import { defineStyles } from '../../styles/ui';

const styles = defineStyles({
  root: 'relative flex items-center flex-1 min-w-0 overflow-hidden text-2xs tabular-nums',
  item: 'shrink-0 px-1.5 whitespace-nowrap',
  probes: 'absolute flex w-max invisible pointer-events-none',
});

export default styles;
