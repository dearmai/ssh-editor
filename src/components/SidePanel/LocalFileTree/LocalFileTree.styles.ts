import { defineStyles, ui } from '../../../styles/ui';

const styles = defineStyles({
  panel: 'flex flex-col h-full min-h-0',
  toolbar:
    'flex gap-1.5 p-2 [&>button]:flex [&>button]:items-center [&>button]:gap-1.5 [&>button]:px-2 [&>button]:py-1 [&>button]:text-xs [&>button]:text-fg [&>button]:border [&>button]:border-line-strong [&>button]:rounded-md [&>button]:hover:bg-hover',
  path: `px-2.5 py-1.5 text-2xs text-fg-dim ${ui.truncate}`,
  tree: 'flex-1 overflow-auto',
  entry:
    'flex items-center gap-1.5 w-full min-h-6 px-2 py-0.5 text-left text-sm text-fg cursor-pointer hover:bg-hover [&_svg]:shrink-0 [&>span:last-child]:overflow-hidden [&>span:last-child]:text-ellipsis [&>span:last-child]:whitespace-nowrap',
  selected: 'bg-active shadow-[inset_2px_0_0_var(--accent)] hover:bg-active',
  children: 'pl-3.5',
  spacer: 'w-[calc(var(--ui-space)*13px)] shrink-0',
  error: 'p-2 text-xs text-fg-dim wrap-anywhere',
  contextMenu: `${ui.menu} min-w-35`,
  contextItem: ui.menuItem,
  contextHeader: ui.menuLabel,
});

export default styles;
