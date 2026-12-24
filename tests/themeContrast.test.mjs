import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { contrast, ensureContrast, mix, textOn } from '../src/themes/contrast.ts';
import { DARK_THEMES, LIGHT_THEMES, readableOn } from '../src/themes/index.ts';

const check = (label, color, background, ratio) => {
  const actual = contrast(color, background);
  assert.ok(actual >= ratio, `${label}: ${color} / ${background} = ${actual.toFixed(2)} (기준 ${ratio})`);
};

test('대비비 계산은 WCAG 기준값과 같다', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21);
  assert.equal(contrast('#777777', '#ffffff').toFixed(2), '4.48');
});

test('충분한 색은 그대로 두고 부족한 색만 보정한다', () => {
  assert.equal(ensureContrast('#cccccc', ['#1e1e1e'], 4.5), '#cccccc');
  check('보정', ensureContrast('#333333', ['#1e1e1e'], 4.5), '#1e1e1e', 4.5);
  assert.equal(ensureContrast('#888888', ['#777777'], 21), '#000000');
});

for (const t of [...DARK_THEMES, ...LIGHT_THEMES]) {
  test(`${t.name}: 모든 글자가 배경과 충분히 구분된다`, () => {
    const v = t.vars;
    const base = ['--bg-primary', '--bg-secondary', '--bg-tertiary', '--bg-hover'];
    const ratios = { '--text-primary': 9, '--text-secondary': 7, '--text-muted': 5 };
    for (const [name, ratio] of Object.entries(ratios)) {
      for (const bg of base) check(`${name} on ${bg}`, v[name], v[bg], ratio);
      check(`${name} on --bg-active`, v[name], v['--bg-active'], 4.5);
    }
    for (const name of ['--accent', '--danger', '--success', '--warning', '--info']) {
      for (const bg of [...base, '--bg-active']) check(`${name} on ${bg}`, v[name], v[bg], 4.5);
    }
    // 오류 상자: danger 10% 를 섞은 배경
    for (const bg of base) check('오류 상자', v['--danger'], mix(v[bg], v['--danger'], 0.1), 4.5);
    for (const bg of base.slice(0, 3)) check('컨트롤 테두리', v['--border-strong'], v[bg], 3);
    check('강조 버튼', v['--on-accent'], v['--accent-solid'], 4.5);
    check('강조 버튼 hover', v['--on-accent'], v['--accent-solid-hover'], 4.5);
    check('접속 주소', v['--on-host'], v['--host'], 4.5);
    check('위험 버튼', '#ffffff', v['--danger-solid'], 4.5);
    for (const rule of t.monaco.rules) {
      check(`구문 ${rule.token}`, `#${rule.foreground}`, v['--bg-primary'], 4.5);
    }
    check('파일 아이콘', readableOn(t, '#000080'), v['--bg-secondary'], 3);
    check('textOn', textOn(v['--accent-solid']), v['--accent-solid'], 4.5);
  });
}

test('컴포넌트에 색을 직접 쓰지 않는다', () => {
  const root = new URL('../src/', import.meta.url);
  const files = readdirSync(root, { recursive: true }).filter((f) => /\.(tsx|styles\.ts)$/.test(f));
  assert.ok(files.length > 30);
  for (const file of files) {
    const source = readFileSync(new URL(file.replaceAll('\\', '/'), root), 'utf8');
    assert.doesNotMatch(source, /['"[:\s]#(?:[0-9a-f]{6}|[0-9a-f]{3})\b|rgba?\(/i, file);
  }
});
