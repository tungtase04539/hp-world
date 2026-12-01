// WP7-C (đợt 7): hợp đồng atlas mặt tiền — chạy: node --test tests/wave7_atlas.test.mjs
// - mọi mô-đun trong SIGN_EXT CÓ dải biển (mặt nạ M_SIGN) ở SIGN_Y (bài học 22/10: một chú thích nuốt mất signBand() của
//   G_SHUT1 → biển trên cửa cuốn biến mất, giám khảo cặp bắt được);
// - OPEN_BOX/OPEN_GROUND (hợp đồng B7) trỏ mô-đun có thật, hộp trong bay; bí danh C3 trỏ đúng ô;
// - ≤ 112 ô (ATLAS_ROWS 14); độ chói TB pixel tường (mặt nạ 255) mọi ô U_/S_/P_ ≥ 0,85 (C4).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFacadeAtlas, MOD, SIGN_EXT, SIGN_Y, OPEN_BOX, OPEN_GROUND, ATLAS_N, ATLAS_ROWS, M_SIGN, M_WALL } from '../js/facade_atlas.js';

const SIZE = 512, A = buildFacadeAtlas(SIZE), C = SIZE / ATLAS_N;
const cellPx = (name, fn) => {
  const k = A.MOD[name], ox = (k % ATLAS_N) * C, oy = Math.floor(k / ATLAS_N) * C;
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const p = ((oy + j) * SIZE + ox + i) * 4; fn(i, j, A.data[p], A.data[p + 1], A.data[p + 2], A.data[p + 3]); }
};

test('atlas: ≤ 8×14 ô, tên mới C3 + bí danh', () => {
  assert.ok(A.mods.length <= ATLAS_N * ATLAS_ROWS);
  assert.equal(ATLAS_ROWS, 14);
  for (const n of ['U_ARCH_LOUV', 'U_FRENCH', 'U_LOUV_TUBE', 'U_LOUV_RAIL']) assert.ok(A.mods.includes(n), n);
  assert.equal(MOD.U_KTT1, MOD.U_KTT0); assert.equal(MOD.U_CURT0, MOD.U_CURT2); assert.equal(MOD.U_CURT1, MOD.U_CURT3);
});

test('SIGN_EXT: mọi mô-đun có dải biển M_SIGN trong SIGN_Y', () => {
  const GH = 3.9;
  for (const [name, [x0, x1]] of Object.entries(SIGN_EXT)) {
    let n = 0, tot = 0;
    cellPx(name, (i, j, r, g, b, a) => {
      const y = ((j + 0.5) / C) * GH, x = ((i + 0.5) / C) * 4;
      if (y > SIGN_Y[0] + 0.1 && y < SIGN_Y[1] - 0.1 && x > x0 + 0.1 && x < x1 - 0.1) { tot++; if (a === M_SIGN) n++; }
    });
    assert.ok(tot > 0 && n / tot > 0.9, `${name}: dải biển M_SIGN ${n}/${tot}`);
  }
});

test('OPEN_BOX: mô-đun có thật, hộp trong bay', () => {
  assert.deepEqual(OPEN_GROUND, Object.keys(OPEN_BOX));
  for (const [n, [x0, y0, x1, y1]] of Object.entries(OPEN_BOX)) {
    assert.ok(n in MOD, n);
    assert.ok(x0 >= 0 && x1 <= 4 && x0 < x1 && y0 >= 0 && y1 <= SIGN_Y[0] && y0 < y1, n);
  }
});

test('C4: độ chói vùng tường ô U_/S_/P_ ≥ 0,85', () => {
  for (const name of A.mods) {
    if (!/^(U_|S_|P_)/.test(name)) continue;
    let s = 0, n = 0;
    cellPx(name, (i, j, r, g, b, a) => { if (a === M_WALL) { s += (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; n++; } });
    if (n < 50) continue;
    assert.ok(s / n >= 0.85, `${name}: ${(s / n).toFixed(3)}`);
  }
});

test('canvas 2D giả trả bộ đệm RGBA độc lập đúng kích thước cho atlas', async () => {
  // Import after A is built: standalone keeps testing the no-DOM atlas path;
  // --import register.mjs exercises textMask with the fake canvas at module load.
  await import('./net/register.mjs');
  const g = document.createElement('canvas').getContext('2d');
  const images = [g.getImageData(7, 11, 3, 2), g.getImageData(0, 0, 2, 5), g.createImageData(4, 3)];
  for (const [i, [width, height]] of [[3, 2], [2, 5], [4, 3]].entries()) {
    const image = images[i];
    assert.equal(image.width, width);
    assert.equal(image.height, height);
    assert.ok(image.data instanceof Uint8ClampedArray);
    assert.equal(image.data.length, width * height * 4);
    assert.ok(image.data.every(value => value === 0), 'fake canvas starts transparent black');
  }
  images[0].data[0] = 255;
  assert.equal(images[1].data[0], 0, 'reads must not share pixel storage');
  assert.equal(g.getImageData(7, 11, 3, 2).data[0], 0, 'each read allocates a fresh buffer');
  images[2].data[0] = 255;
  assert.equal(g.createImageData(4, 3).data[0], 0, 'each allocation owns its buffer');
});
