import { defineStyles } from '../../../styles/ui';

/* 본문은 marked 가 만든 HTML 이라 태그 단위 변형으로 꾸민다 */
const headings =
  '[&_:is(h1,h2,h3,h4,h5,h6)]:mt-[1.4em] [&_:is(h1,h2,h3,h4,h5,h6)]:mb-[0.6em] [&_:is(h1,h2,h3,h4,h5,h6)]:leading-tight [&_:is(h1,h2,h3,h4,h5,h6)]:font-semibold [&_:is(h1,h2)]:pb-[0.3em] [&_:is(h1,h2)]:border-b [&_:is(h1,h2)]:border-line [&_h1]:text-[1.8em] [&_h2]:text-[1.5em] [&_h3]:text-[1.25em] [&_:is(h1,h2,h3):first-child]:mt-0';
const text =
  '[&_p]:my-[0.8em] [&_a]:text-accent [&_a]:underline [&_a]:underline-offset-2 [&_:is(ul,ol)]:my-[0.8em] [&_:is(ul,ol)]:pl-[1.6em] [&_li]:my-[0.3em] [&_blockquote]:my-[1em] [&_blockquote]:px-[1em] [&_blockquote]:py-[0.2em] [&_blockquote]:border-l-3 [&_blockquote]:border-accent [&_blockquote]:text-fg-dim [&_hr]:my-[1.6em] [&_hr]:border-0 [&_hr]:border-t [&_hr]:border-line [&_img]:max-w-full [&_img]:rounded-sm';
const code =
  '[&_code]:font-mono [&_:not(pre)>code]:px-[0.4em] [&_:not(pre)>code]:py-[0.15em] [&_:not(pre)>code]:text-[0.9em] [&_:not(pre)>code]:bg-active [&_:not(pre)>code]:rounded-sm [&_pre]:my-[1em] [&_pre]:px-3.5 [&_pre]:py-3 [&_pre]:overflow-x-auto [&_pre]:bg-panel [&_pre]:border [&_pre]:border-line [&_pre]:rounded-md [&_pre_code]:text-[0.9em] [&_pre_code]:leading-normal';
const table =
  '[&_table]:w-full [&_table]:my-[1em] [&_table]:border-collapse [&_:is(th,td)]:px-2.5 [&_:is(th,td)]:py-1.5 [&_:is(th,td)]:text-left [&_:is(th,td)]:border [&_:is(th,td)]:border-line [&_th]:bg-panel [&_th]:font-semibold';

/* 본문 글자는 text-base 에 에디터 글자 크기를 바꾼 만큼(기본 14px 기준) 더한다 */
const styles = defineStyles({
  preview: 'flex-1 h-full overflow-y-auto bg-canvas',
  body: `max-w-[calc(var(--ui-scale)*860px)] mx-auto px-8 pt-6 pb-15 font-ui text-[length:calc(var(--text-base)+var(--editor-font-size,14px)-14px)] leading-relaxed text-fg ${headings} ${text} ${code} ${table}`,
});

export default styles;
