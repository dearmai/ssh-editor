import { defineStyles, ui } from '../../styles/ui';

const styles = defineStyles({
  preview: 'grid gap-3 text-fg',
  destination: 'grid gap-1 text-fg-dim wrap-anywhere [&_strong]:text-fg',
  list: 'grid gap-2.5 max-h-[50vh] overflow-y-auto',
  item: 'flex gap-3 p-3 border border-line rounded-md',
  imageList: 'max-h-[60vh] gap-4',
  imageItem: 'grid gap-1.5 min-w-0',
  thumbnail: 'block w-full h-[min(50vh,560px)] object-contain bg-canvas rounded-md',
  imageCaption: 'flex justify-between gap-3 text-2xs text-fg-dim',
  imageName: ui.truncate,
  imageSize: 'shrink-0',
  imageDestination: `text-2xs text-fg-dim ${ui.truncate}`,
  icon: 'm-3 shrink-0',
  details: 'flex flex-col flex-1 gap-1.5 min-w-0',
  name: 'wrap-anywhere',
  meta: 'text-2xs text-fg-dim',
  warning: 'text-xs text-warning',
  text: 'mt-1 p-2 max-h-30 overflow-auto text-2xs leading-normal whitespace-pre-wrap wrap-anywhere bg-canvas rounded-sm',
});

export default styles;
