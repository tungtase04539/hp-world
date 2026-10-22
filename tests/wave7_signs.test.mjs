// WP7-B B5 (đợt 7 rest, 22/10/2026) — chữ dải biển trệt KHÔNG trái loại cửa hàng. Chạy: node --test tests/wave7_signs.test.mjs
// Bảng chữ (js/buildings_data.js) + bộ mô-đun SETS (js/citygen.js — đọc literal từ văn bản: citygen import 'three', node không nạp được)
// + hợp đồng dải biển SIGN_EXT / WORDS (js/facade_atlas.js, chạy được trong node).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FG_WORD, SIGN_WORD_BY_MOD, SIGN_FOOD_WORDS, SIGN_LODGE_WORDS, SIGN_FOOD_MODS } from '../js/buildings_data.js';
import { SIGN_EXT, SIGN_CELLS, SIGN_Y } from '../js/facade_atlas.js';
import { GROUND_H } from '../js/buildings_data.js';

const src = fs.readFileSync(new URL('../js/citygen.js', import.meta.url), 'utf8');
const i0 = src.indexOf('const SETS = {'), i1 = src.indexOf('\n};', i0);
const SETS = new Function(`return ${src.slice(i0 + 'const SETS = '.length, i1 + 2)};`)();
// B5 áp lúc nạp module (mặc định W7R bật B5): FG1/FG2 thay G_OPEN0 → G_SHOP0
for (const k of ['FG1', 'FG2']) SETS[k] = SETS[k].map((m) => (m === 'G_OPEN0' ? 'G_SHOP0' : m));
const FOOD = new Set(SIGN_FOOD_WORDS), LODGE = new Set(SIGN_LODGE_WORDS), FOODM = new Set(SIGN_FOOD_MODS);
const NW = SIGN_CELLS * 4;

test('S1 mọi mô-đun có dải biển (SIGN_EXT) đều có bảng chữ, chữ trong phạm vi WORDS hoặc −2', () => {
  for (const m of Object.keys(SIGN_EXT)) {
    assert.ok(Array.isArray(SIGN_WORD_BY_MOD[m]) && SIGN_WORD_BY_MOD[m].length, `thiếu bảng chữ cho ${m}`);
    for (const w of SIGN_WORD_BY_MOD[m]) assert.ok(w === -2 || (Number.isInteger(w) && w >= 0 && w < NW), `${m}: chữ ${w}`);
  }
});

test('S2 chữ ĂN UỐNG chỉ trên mô-đun quán; NHÀ NGHỈ không bao giờ ở dải biển trệt', () => {
  let bad = 0;
  for (const [m, L] of Object.entries(SIGN_WORD_BY_MOD)) for (const w of L) {
    if (LODGE.has(w)) bad++;
    if (FOOD.has(w) && !FOODM.has(m)) bad++;
  }
  for (const [g, L] of Object.entries(FG_WORD)) for (const w of L) {
    if (LODGE.has(w)) bad++;
    const food = +g === 22 || +g === 23;
    if (FOOD.has(w) !== food && w >= 0) bad++;
  }
  assert.equal(bad, 0);
});

test('S3 bộ trệt theo ảnh không lẫn loại: FG1/FG2/FG4 (bán lẻ/kính) không có mô-đun quán; FG11 (quán ăn) toàn mô-đun quán (trừ quán mở)', () => {
  for (const k of ['FG1', 'FG2', 'FG3', 'FG4', 'FG5', 'FG6', 'FG7', 'FG8', 'FG9']) for (const m of SETS[k]) assert.ok(!FOODM.has(m), `${k} chứa ${m}`);
  for (const m of SETS.FG11) assert.ok(FOODM.has(m), `FG11 chứa ${m}`);
  // ngành ảnh (FG15..FG30): mô-đun của ngành ăn uống ⇔ chữ ăn uống
  for (let g = 15; g <= 30; g++) {
    const L = FG_WORD[g]; if (!L) continue;
    const anyFood = L.some((w) => FOOD.has(w));
    for (const m of SETS['FG' + g]) if (anyFood) assert.ok(FOODM.has(m), `FG${g} chữ ăn uống trên ${m}`);
  }
});

test('S4 số mâu thuẫn chữ ↔ bộ trệt = 0 trên MỌI bộ (G*, GH, FG*): mô-đun nào cũng ra chữ hợp với chính nó', () => {
  let contra = 0, n = 0;
  for (const [k, set] of Object.entries(SETS)) {
    if (!/^(G\d+|GH|FG\d+)$/.test(k)) continue;
    for (const m of set) {
      if (!SIGN_EXT[m]) continue;
      const g = /^FG(\d+)$/.exec(k), words = g && FG_WORD[+g[1]] ? FG_WORD[+g[1]] : SIGN_WORD_BY_MOD[m];
      for (const w of words) { n++; if (LODGE.has(w) || (FOOD.has(w) && !FOODM.has(m))) contra++; }
    }
  }
  assert.ok(n > 100);
  assert.equal(contra, 0);
});

test('S5 dải biển trệt cao ≤ min(1,2 m; 0,3·tầng trệt)', () => {
  assert.ok(SIGN_Y[1] - SIGN_Y[0] <= Math.min(1.2, 0.3 * GROUND_H) + 1e-9);
});
