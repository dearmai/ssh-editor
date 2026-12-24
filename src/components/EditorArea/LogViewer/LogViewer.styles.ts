import { defineStyles } from '../../../styles/ui';

const pre = '[&_pre]:font-mono [&_pre]:text-xs [&_pre]:leading-normal [&_pre]:whitespace-pre';

const styles = defineStyles({
  viewer: 'flex flex-col h-full min-h-0 text-fg',
  toolbar:
    'flex flex-wrap items-center gap-3 px-2.5 py-2 text-xs text-fg-dim border-b border-line [&_form]:flex [&_form]:gap-1 [&_form]:ml-auto [&_input]:min-w-40 [&_button]:px-2 [&_button]:py-1 [&_button]:text-fg [&_button]:border [&_button]:border-line-strong [&_button]:rounded-sm [&_button]:hover:bg-hover',
  content: `flex-1 min-h-0 px-3 py-2 overflow-auto select-text ${pre}`,
  error: 'px-2.5 py-1.5 text-xs text-danger',
  results: `max-h-[30%] px-2.5 py-1.5 overflow-auto border-b border-line ${pre}`,
});

export default styles;
