import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayNumber, issueKey, machineCode, normalizeMachine } from '../scripts/license.mjs';

test('Rust 검증기(src-tauri/src/license.rs)와 같은 키·기기 코드를 만든다', () => {
  // license.rs keys_match_the_node_generator 와 같은 벡터
  assert.equal(issueKey('test-secret-0123456789', 'ABCD-EFGH', 7, 1094), '00070446-df08-118e-8578-118f957e9c7f');
  assert.equal(machineCode('3F2504E0-4F89-11D3-9A0C-0305E82C3301'), 'QD6B-QQZD');
  assert.equal(machineCode(' 3f2504e0-4f89-11d3-9a0c-0305e82c3301 '), 'QD6B-QQZD');
});

test('만료일은 2025-01-01 기준 일수로 바꾸고 잘못된 날짜는 거부한다', () => {
  assert.equal(dayNumber('2025-01-01'), 0);
  assert.equal(dayNumber('2027-12-31'), 1094);
  assert.throws(() => dayNumber('2027-02-30'), /YYYY-MM-DD/);
  assert.throws(() => dayNumber('27-12-31'), /YYYY-MM-DD/);
});

test('기기 코드 입력의 흔한 실수를 바로잡는다', () => {
  assert.equal(normalizeMachine('qd6b qqzd'), 'QD6B-QQZD');
  assert.equal(normalizeMachine('7k3m-q9tx'), '7K3M-Q9TX');
  assert.equal(normalizeMachine('ABCD-EFGO'), 'ABCD-EFG0');
  assert.equal(normalizeMachine('ABCD-EFGI'), 'ABCD-EFG1');
  assert.throws(() => normalizeMachine('ABC'), /형식/);
});
