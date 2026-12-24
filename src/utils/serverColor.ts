/** 저장된 서버를 구분하는 색. 프로필에는 '#rrggbb' 로 저장한다 */
export const SERVER_COLORS: { value: string; label: string }[] = [
  { value: '#e5484d', label: '빨강' },
  { value: '#f2762e', label: '주황' },
  { value: '#e2b203', label: '노랑' },
  { value: '#30a46c', label: '초록' },
  { value: '#12a5b8', label: '청록' },
  { value: '#3e7bfa', label: '파랑' },
  { value: '#8e5cf0', label: '보라' },
  { value: '#e0559f', label: '분홍' },
];

/** 유효한 색만 돌려준다 (미지정·손상된 저장값은 undefined) */
export function serverColor(profile: { color?: string | null } | undefined): string | undefined {
  const color = profile?.color;
  return color && /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : undefined;
}
