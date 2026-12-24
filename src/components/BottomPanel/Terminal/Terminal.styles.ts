import { defineStyles } from '../../../styles/ui';

const styles = defineStyles({
  /* xterm 의 FitAddon 은 이 wrapper 의 clientHeight(패딩 포함값)로 행 수를 계산하므로,
     패딩은 반드시 xterm 이 붙는 실제 컨테이너(terminal)가 아니라 이 바깥 wrapper 에 줘야
     시각적으로 반영된다 — 안쪽에 주면 xterm 내부 요소가 패딩 영역까지 그려버려 무효화된다. */
  wrapper: 'relative size-full p-2.5 overflow-hidden',
  uploadStatus:
    'absolute top-3 right-4 z-2 px-2.5 py-1.5 text-xs text-fg bg-panel border border-line-strong rounded-md shadow-lg pointer-events-none',
  terminal: 'size-full',
  /* WebKit 한글 IME의 아직 확정되지 않은 마지막 글자. */
  imePreview:
    'absolute z-2 text-fg bg-canvas border-b border-current whitespace-pre pointer-events-none',
});

export default styles;
