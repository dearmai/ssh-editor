/** WCAG 2.x 대비 계산과 자동 보정. 색은 모두 '#rrggbb' 형식 */

type Rgb = [number, number, number];

const toRgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const toHex = (rgb: Rgb): string =>
  `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** a 에서 b 쪽으로 t(0~1)만큼 섞은 색 */
export function mix(a: string, b: string, t: number): string {
  const ca = toRgb(a);
  const cb = toRgb(b);
  return toHex(ca.map((v, i) => v + (cb[i] - v) * t) as Rgb);
}

function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 두 색의 대비비 (1~21) */
export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** 여러 배경 중 가장 불리한 배경과의 대비비 */
export const minContrast = (color: string, backgrounds: string[]): number =>
  Math.min(...backgrounds.map((bg) => contrast(color, bg)));

const STEPS = 50;

/**
 * 모든 배경에서 ratio 이상이 되도록 색을 흰색/검은색 쪽으로 최소한만 옮긴다.
 * 이미 충분하면 원래 색 그대로. 도달할 수 없으면 대비가 더 큰 흰색/검은색을 돌려준다.
 */
export function ensureContrast(color: string, backgrounds: string[], ratio: number): string {
  if (minContrast(color, backgrounds) >= ratio) return color;
  for (let i = 1; i <= STEPS; i++) {
    for (const target of ['#ffffff', '#000000']) {
      const candidate = mix(color, target, i / STEPS);
      if (minContrast(candidate, backgrounds) >= ratio) return candidate;
    }
  }
  return minContrast('#ffffff', backgrounds) >= minContrast('#000000', backgrounds)
    ? '#ffffff'
    : '#000000';
}

/** 채운 배경 위에 올릴 글자색 — 흰색을 우선하고 4.5:1에 못 미치면 검은색 */
export const textOn = (background: string): string =>
  contrast('#ffffff', background) >= 4.5 ? '#ffffff' : '#000000';
