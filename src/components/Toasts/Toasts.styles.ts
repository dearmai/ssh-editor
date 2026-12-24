import { defineStyles } from '../../styles/ui';

const styles = defineStyles({
  container:
    'fixed right-5 bottom-10 z-1000 grid gap-2 max-w-[min(calc(var(--ui-scale)*440px),calc(100vw-40px))] pointer-events-none',
  toast:
    'flex items-start gap-2.5 p-3.5 text-sm leading-normal text-fg bg-panel border border-danger rounded-lg shadow-xl pointer-events-auto animate-pop [&>svg]:shrink-0 [&>svg]:text-danger [&_span]:wrap-anywhere [&_button]:shrink-0 [&_button]:text-fg-dim [&_button]:hover:text-fg',
});

export default styles;
