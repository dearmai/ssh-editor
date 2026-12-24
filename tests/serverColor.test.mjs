import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SERVER_COLORS, serverColor } from '../src/utils/serverColor.ts';
import { contrast, textOn } from '../src/themes/contrast.ts';

test('유효한 색만 화면에 쓴다', () => {
  assert.equal(serverColor({ color: '#E5484D' }), '#e5484d');
  for (const color of [undefined, null, '', 'red', '#fff', 'url(x)']) assert.equal(serverColor({ color }), undefined);
  assert.equal(serverColor(undefined), undefined);
});

test('기본 색 위의 접속 주소는 4.5:1 이상으로 읽힌다', () => {
  for (const { value } of SERVER_COLORS) assert.ok(contrast(textOn(value), value) >= 4.5, value);
});
