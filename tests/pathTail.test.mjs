import assert from 'node:assert/strict';
import { test } from 'node:test';
import { splitPathTail } from '../src/utils/pathTail.ts';

test('마지막 디렉토리명을 앞 경로와 분리하고 합치면 원래 경로가 된다', () => {
  for (const [path, head, tail] of [
    ['/var/www/html', '/var/www', '/html'],
    ['/srv/app/', '/srv', '/app/'],
    ['~/project', '~', '/project'],
    ['/etc', '', '/etc'],
    ['/', '', '/'],
    ['app', '', 'app'],
    ['', '', ''],
  ]) {
    assert.deepEqual(splitPathTail(path), [head, tail], path);
    assert.equal(head + tail, path);
  }
});
