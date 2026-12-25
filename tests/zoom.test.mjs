import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextEditorFontSize, MAX_ZOOM_LEVEL, MIN_ZOOM_LEVEL, nextZoomLevel, zoomActionForKey, zoomFactor } from '../src/utils/zoom.ts';

const key = (k, mods = {}) => ({ key: k, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, ...mods });

test('macOS는 Cmd, 그 외는 Ctrl 조합만 확대/축소로 본다', () => {
  for (const [k, action] of [['+', 'in'], ['=', 'in'], ['-', 'out'], ['0', 'reset']]) {
    assert.equal(zoomActionForKey(key(k, { metaKey: true }), true), action);
    assert.equal(zoomActionForKey(key(k, { ctrlKey: true }), false), action);
    assert.equal(zoomActionForKey(key(k, { ctrlKey: true }), true), null);
    assert.equal(zoomActionForKey(key(k), true), null);
  }
  assert.equal(zoomActionForKey(key('+', { metaKey: true, shiftKey: true }), true), 'in');
  assert.equal(zoomActionForKey(key('-', { ctrlKey: true, shiftKey: true }), false), null);
  assert.equal(zoomActionForKey(key('=', { metaKey: true, altKey: true }), true), null);
});

test('단계는 1.2배씩 바뀌고 범위를 벗어나지 않는다', () => {
  assert.equal(zoomFactor(0), 1);
  assert.equal(zoomFactor(1), 1.2);
  assert.equal(nextZoomLevel(MAX_ZOOM_LEVEL, 'in'), MAX_ZOOM_LEVEL);
  assert.equal(nextZoomLevel(MIN_ZOOM_LEVEL, 'out'), MIN_ZOOM_LEVEL);
  assert.equal(nextZoomLevel(3, 'reset'), 0);
  assert.equal(zoomFactor(undefined), 1);
});

test('에디터 글자 크기는 1px씩 바뀌고 9~28px을 벗어나지 않는다', () => {
  assert.equal(nextEditorFontSize(14, 'in'), 15);
  assert.equal(nextEditorFontSize(14, 'out'), 13);
  assert.equal(nextEditorFontSize(28, 'in'), 28);
  assert.equal(nextEditorFontSize(9, 'out'), 9);
  assert.equal(nextEditorFontSize(20, 'reset'), 14);
});
