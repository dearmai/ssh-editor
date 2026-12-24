/** 경로를 [앞부분, 마지막 이름]으로 나눈다. 좁은 곳에서 앞부분만 줄이고 마지막 이름은 남기기 위함 */
export function splitPathTail(path: string): [head: string, tail: string] {
  const end = path.replace(/\/+$/, '').length;
  const cut = path.lastIndexOf('/', end - 1);
  return end === 0 || cut <= 0 ? ['', path] : [path.slice(0, cut), path.slice(cut)];
}
