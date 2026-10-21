// tests/net/reloadloop.test.mjs — bộ đếm vòng lặp tải lại của Đợt 0 (D0-12, js/reloadloop.js).
// Chạy: node --test tests/net/reloadloop.test.mjs
// Thuần JS (không DOM, không sessionStorage) nên không cần loader/DOM giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RELOAD_LOOP, recordBoot, NAV_INTENT_KEY, NAV_INTENT_MS, intentFresh } from '../../js/reloadloop.js';

const NOW = 1_700_000_000_000;

test('RELOAD_LOOP giữ đúng hợp đồng: 3 lần / 3 phút / ổn định 2 phút / khoá sessionStorage', () => {
  assert.equal(RELOAD_LOOP.MAX, 3);
  assert.equal(RELOAD_LOOP.WINDOW_MS, 180000);
  assert.equal(RELOAD_LOOP.STABLE_MS, 120000);
  assert.equal(RELOAD_LOOP.KEY, 'hp3d.boots');
  assert.ok(Object.isFrozen(RELOAD_LOOP), 'RELOAD_LOOP phải đóng băng');
});

test('lần khởi động đầu tiên: thêm nowMs, chưa phải vòng lặp', () => {
  const r = recordBoot([], NOW);
  assert.deepEqual(r.starts, [NOW]);
  assert.equal(r.loop, false);
});

test('đủ MAX mốc trong cửa sổ → loop = true (đúng bằng MAX cũng tính)', () => {
  const r = recordBoot([NOW - 50_000, NOW - 100_000], NOW);
  assert.deepEqual(r.starts, [NOW - 50_000, NOW - 100_000, NOW]);
  assert.equal(r.loop, true);
});

test('MAX − 1 mốc trong cửa sổ → chưa loop', () => {
  const r = recordBoot([NOW - 1], NOW);
  assert.equal(r.starts.length, 2);
  assert.equal(r.loop, false);
});

test('cửa sổ là nửa mở (nowMs − WINDOW_MS, nowMs]: mốc đúng biên cũ bị loại', () => {
  const edge = NOW - RELOAD_LOOP.WINDOW_MS;
  const r = recordBoot([edge, edge + 1, NOW + 1], NOW);
  assert.deepEqual(r.starts, [edge + 1, NOW], 'chỉ giữ mốc > biên cũ và <= nowMs');
  assert.equal(r.loop, false);
});

test('mốc quá cũ rơi khỏi cửa sổ → không còn tính là vòng lặp', () => {
  const r = recordBoot([NOW - 200_000, NOW - 190_000, NOW - 181_000], NOW);
  assert.deepEqual(r.starts, [NOW]);
  assert.equal(r.loop, false);
});

test('starts không phải mảng → coi như []', () => {
  for (const bad of [undefined, null, 42, 'abc', {}, { starts: [NOW - 1] }, true]) {
    const r = recordBoot(bad, NOW);
    assert.deepEqual(r.starts, [NOW], `đầu vào ${JSON.stringify(bad)} phải thành mốc mới`);
    assert.equal(r.loop, false);
  }
});

test('phần tử rác trong mảng bị bỏ qua (không phải số hữu hạn)', () => {
  const r = recordBoot([null, '9', NaN, Infinity, -Infinity, {}, [], undefined, NOW - 10], NOW);
  assert.deepEqual(r.starts, [NOW - 10, NOW]);
});

test('KHÔNG sửa mảng đầu vào và trả về mảng mới', () => {
  const input = [NOW - 30_000, NOW - 60_000];
  const copy = input.slice();
  const r = recordBoot(input, NOW);
  assert.deepEqual(input, copy, 'mảng gọi phải nguyên vẹn');
  assert.notEqual(r.starts, input, 'phải trả mảng mới');
});

test('opts riêng thay MAX/WINDOW_MS; opts thiếu trường thì lấy mặc định', () => {
  const r2 = recordBoot([NOW - 5], NOW, { MAX: 2, WINDOW_MS: 1000 });
  assert.equal(r2.loop, true, 'MAX 2 + 1 mốc cũ + now = 2 → loop');
  const r3 = recordBoot([NOW - 2000], NOW, { MAX: 2, WINDOW_MS: 1000 });
  assert.equal(r3.loop, false, 'mốc ngoài cửa sổ 1000 ms bị loại');
  const defaults = recordBoot([NOW - 1000], NOW, { MAX: 2 });
  assert.equal(defaults.loop, true, 'thiếu WINDOW_MS → dùng 180000');
  const nullOpts = recordBoot([NOW - 1000], NOW, null);
  assert.equal(nullOpts.loop, false, 'opts null → dùng mặc định MAX 3');
});

test('bốn lần liên tiếp: lần 3 bật cờ, lần 4 vẫn bật', () => {
  let starts = [];
  const flags = [];
  for (let i = 0; i < 4; i++) {
    const r = recordBoot(starts, NOW + i * 1000);
    starts = r.starts;
    flags.push(r.loop);
  }
  assert.deepEqual(flags, [false, false, true, true]);
  assert.deepEqual(starts, [NOW, NOW + 1000, NOW + 2000, NOW + 3000]);
});

// ---- C-3: điều hướng CÓ Ý ĐỊNH trong cùng tab không phải là một lần khởi động đáng ngờ --------------------------
test('C-3: khoá + cửa sổ của dấu điều hướng', () => {
  assert.equal(NAV_INTENT_KEY, 'hp3d.navIntent');
  assert.equal(NAV_INTENT_MS, 15000);
});

test('C-3: intentFresh — mốc ≤ 15 giây là điều hướng có ý định, cũ hơn/tương lai/rác thì không', () => {
  assert.equal(intentFresh(String(NOW), NOW), true, 'ghi rồi nạp lại ngay');
  assert.equal(intentFresh(String(NOW - 1), NOW), true);
  assert.equal(intentFresh(String(NOW - NAV_INTENT_MS), NOW), true, 'đúng biên 15 giây vẫn tính (≤)');
  assert.equal(intentFresh(String(NOW - NAV_INTENT_MS - 1), NOW), false, 'quá 15 giây → tính là khởi động thật');
  assert.equal(intentFresh(String(NOW + 1000), NOW), false, 'mốc tương lai (đồng hồ bị chỉnh) không tin');
  assert.equal(intentFresh(NOW, NOW), true, 'chấp nhận cả số');
  for (const bad of [null, undefined, '', '   ', 'garbage', 'NaN', '0', 0, -5, {}, []]) {
    assert.equal(intentFresh(bad, NOW), false, `raw=${JSON.stringify(bad)} phải là false`);
  }
  assert.equal(intentFresh(String(NOW), NaN), false, 'nowMs không hợp lệ');
});

test('C-3: bootguard đọc + XOÁ dấu điều hướng TRƯỚC recordBoot và chỉ nạp game khi dấu còn hạn', () => {
  const src = readFileSync(new URL('../../js/bootguard.js', import.meta.url), 'utf8');
  assert.match(src, /import\s*\{[^}]*intentFresh[^}]*\}\s*from\s*'\.\/reloadloop\.js'/, 'phải dùng intentFresh của reloadloop');
  assert.match(src, /addEventListener\('click'/, 'phải bắt cú bấm điều hướng');
  assert.match(src, /\},\s*true\)/, 'listener phải ở pha capture');
  assert.match(src, /\.qualityPick/, 'phải nhận .qualityPick');
  assert.match(src, /#privacyLink/, 'phải nhận #privacyLink');
  assert.match(src, /a\[href\]/, 'phải nhận liên kết cùng gốc');
  const takeAt = src.indexOf('takeNavIntent()');
  const recordAt = src.indexOf('recordBoot(readStarts()');
  assert.ok(takeAt >= 0 && recordAt >= 0, 'phải có takeNavIntent + recordBoot');
  assert.ok(takeAt < recordAt, 'phải đọc/xoá dấu TRƯỚC khi ghi nhận lần khởi động');
  assert.match(src, /if\s*\(intentFresh\(nav, Date\.now\(\)\)\)/, 'dấu còn hạn → không recordBoot');
  // Mô phỏng đúng quyết định: 2 mốc cũ + một lượt nạp do điều hướng → các mốc GIỮ NGUYÊN, không thành vòng lặp.
  const starts = [NOW - 50_000, NOW - 100_000];
  const nav = String(NOW - 1000);
  const after = intentFresh(nav, NOW) ? starts : recordBoot(starts, NOW).starts;
  assert.deepEqual(after, starts, 'lượt nạp do điều hướng không được thêm mốc');
});
