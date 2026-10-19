// Test offline cho tools/ai/ds_pano_cluster.mjs (không gọi API): chia mảnh, đọc phân loại, đề gửi đi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shardOf, shortView, parseAssign, assignPrompt, taxonomyPrompt } from '../../tools/ai/ds_pano_cluster.mjs';

test('shardOf: hệ lớn có mảnh riêng, hệ nhỏ/lạ gộp vào H', () => {
  assert.equal(shardOf('props/street life'), 'P');
  assert.equal(shardOf('trees'), 'T');
  assert.equal(shardOf('camera/position'), 'H');
  assert.equal(shardOf('không-có'), 'H');
});

test('shortView rút gọn id view', () => {
  assert.equal(shortView('pano_001_h045'), '001_045');
});

test('parseAssign: nhận chuỗi n:id, bỏ id lạ, n ngoài lô, trùng lặp', () => {
  const valid = new Set(['P01', 'P02', 'P99']);
  const got = parseAssign('{"a":"0:P01,1:P02, 2:P77,3:P99,0:P02,9:P01"}', valid, [0, 1, 2, 3]);
  assert.deepEqual([...got.entries()], [[0, 'P01'], [1, 'P02'], [3, 'P99']]);
});

test('parseAssign: chấp nhận mảng cặp và khối ```json', () => {
  const valid = new Set(['T01']);
  const got = parseAssign('xx ```json\n{"a":[[5,"T01"],[6,"T01"]]}\n```', valid, [5, 6]);
  assert.equal(got.size, 2);
});

test('assignPrompt liệt kê đủ cụm và mọi dòng', () => {
  const m = assignPrompt('R', [{ id: 'R01', name: 'tim vàng', symptom: 's', keywords: ['vàng'] }], [{ n: 3, what: 'yellow line' }, { n: 4, what: 'zebra' }]);
  const u = m[1].content;
  assert.match(u, /R01: tim vàng/);
  assert.match(u, /^3\|yellow line$/m);
  assert.match(u, /^4\|zebra$/m);
});

test('taxonomyPrompt đặt ngữ cảnh app ở system (phần chung → cache) và dữ liệu ở user', () => {
  const m = taxonomyPrompt('F', ['facade program/atlas'], ['0|001_045|3|left|facade|x'], 'CTX');
  assert.equal(m[0].role, 'system');
  assert.match(m[0].content, /CTX/);
  assert.match(m[1].content, /F99/);
  assert.match(m[1].content, /0\|001_045/);
});
