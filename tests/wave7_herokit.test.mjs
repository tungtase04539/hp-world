// WP7-D (đợt 7, 22/10/2026) — kiểm thử bộ kiểu nhà (js/herokit.js + js/herokit_data.js) và biển phủ SHOP_SIGNS (js/world.js).
// Chạy: node --test tests/wave7_herokit.test.mjs (gốc repo; không cần trình duyệt).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SHOP_SIGNS } from '../js/shopsigns.js';
import { isAllowedSignText } from '../tools/pano_loop/sign_generic.mjs';
import { isBrand, brandWatchHit } from '../js/brands.js';
import { HERO, HERO_META, HERO_PROG } from '../js/herokit_data.js';
import { heroFaceOK, heroAt, HP, buildHero } from '../js/herokit.js';

const WORLD = fs.readFileSync(new URL('../js/world.js', import.meta.url), 'utf8');

test('D4-01 mọi chữ SHOP_SIGNS là TỪ CHUNG/địa danh được phép (0 chữ ngoài danh sách)', () => {
  const bad = [...new Set(SHOP_SIGNS.map((e) => e[3]).filter((t) => !isAllowedSignText(t)))];
  assert.deepEqual(bad, []);
});

test('D4-02 quét thương hiệu SHOP_SIGNS = 0 (BRAND_MAP + BRAND_WATCH)', () => {
  const hits = SHOP_SIGNS.map((e) => e[3]).filter((t) => isBrand(t) || brandWatchHit(t));
  assert.deepEqual([...new Set(hits)], []);
});

test('D4-03 khối SHOP_SIGNS giữ lưới an toàn thương hiệu + dùng nền ảnh + bỏ nhà vân tay không biển', () => {
  const i0 = WORLD.indexOf('BIỂN HIỆU TÊN THẬT từ catalog'), blk = WORLD.slice(i0, i0 + 16000);
  assert.ok(i0 > 0, 'không thấy khối SHOP_SIGNS');
  const atlas = fs.readFileSync(new URL('../js/shopsign_atlas.js', import.meta.url), 'utf8');
  assert.match(blk, /world\.shopSignAtlas = await createShopSignAtlas/);
  assert.match(atlas, /import \{ isBrand, brandWatchHit \} from '\.\/brands\.js'/);
  assert.match(atlas, /if \(isBrand\(text\) \|\| brandWatchHit\(text\)\) continue;/);
  // w2-minor 23/10: vẫn bỏ nhà vân tay "none" — TRỪ mặt tiền đầu tiên trên tia ảnh của chính biển (pk = rayEdges)
  assert.match(blk, /if \(_sgFp\(e\[7\]\) === 0\) \{[^}]*if \(!pk\.has\(k\)\) \{[^}]*continue; \}/, 'nhà vân tay "none" không được neo biển (trừ tia ảnh)');
  assert.match(blk, /photoBackground: _sgBg/, 'truyền nền vân tay cho atlas');
  assert.match(atlas, /photoBackground\(a\[5\]\)/, 'nền biển lấy từ nhà được neo');
  // không thêm chữ biển mới dạng literal vào khối (cổng build_pages signCallLiterals)
  assert.doesNotMatch(blk, /(Sign|Board|Band|Banner)\(\s*'[^'#$]{2,}'/);
});

test('D1-01 mặt nạ mặt: bit hợp lệ, chỉ trên chương trình có mặt nạ, hàm runtime khớp', () => {
  const MASKP = new Set([HP.SCHOOL, HP.OFFICE, HP.BANK, HP.HOTEL, HP.STORE, HP.COLONNADE]);
  let n = 0, nCo = 0;
  for (let i = 0; i < HERO.length; i++) {
    const h = HERO[i]; if (h.length <= 8) continue;
    n++;
    const m = h[8], ag = m & 0xffff, co = Math.floor(m / 65536);
    assert.ok(Number.isInteger(m) && m > 0 && m < 2 ** 32, `mặt nạ ${m}`);
    // FIXER w7rint vòng 1 (D7): mặt nạ CHỈ cung chống (không cung đồng ý) hợp lệ — ảnh ≤ 30 m gọi mặt đó là nhà ống
    if (!ag) { assert.ok(co > 0, 'mặt nạ khác 0 phải có cung đồng ý hoặc chống'); nCo++; }
    assert.equal(ag & co, 0, 'một cung không vừa đồng ý vừa chống');
    assert.ok(MASKP.has(h[2]), `chương trình ${HERO_PROG[h[2]]} không có mặt nạ`);
    for (let s = 0; s < 16; s++) {
      const a = (s * 22.5 * Math.PI) / 180, nx = Math.sin(a), nz = -Math.cos(a);
      if (co & (1 << s)) assert.equal(heroFaceOK(i, nx, nz), false);
      if (ag & (1 << s)) assert.equal(heroFaceOK(i, nx, nz), true);
    }
  }
  assert.ok(n >= 300, `ít nhất 300 hero có mặt nạ (có ${n})`);
  assert.equal(HERO_META.faceMask.masked + (HERO_META.faceMask.contraOnly || 0), n);
  assert.equal(HERO_META.faceMask.contraOnly || 0, nCo);
});

test('D1-02 hero không mặt nạ (giữ) nhận mọi mặt; buildHero bỏ mặt chống', () => {
  const k = HERO.findIndex((h) => h.length <= 8);
  assert.ok(k >= 0);
  for (let s = 0; s < 8; s++) assert.equal(heroFaceOK(k, Math.sin(s), Math.cos(s)), true);
  // hero có cung chống: buildHero với ĐÚNG một mặt ở cung chống → không dựng gì
  const j = HERO.findIndex((h) => h.length > 8 && h[8] >= 65536 && h[2] === HP.BANK) >= 0
    ? HERO.findIndex((h) => h.length > 8 && h[8] >= 65536 && h[2] === HP.BANK)
    : HERO.findIndex((h) => h.length > 8 && h[8] >= 65536);
  assert.ok(j >= 0, 'cần ít nhất 1 hero có cung chống');
  const co = Math.floor(HERO[j][8] / 65536), s = [...Array(16).keys()].find((q) => co & (1 << q));
  const a = (s * 22.5 * Math.PI) / 180, nx = Math.sin(a), nz = -Math.cos(a), ex = -nz, ez = nx;
  const G = { n: 0, v() { return this.n++; }, t() {}, quad() {} }, st = {};
  const r = buildHero({ prog: HERO[j][2], flags: 0, hi: j, M: G, DT: G, X: [], Z: [], n: 0, y0: 0, H: 10, fl: 3, s8: 0, seed: 1, st,
    fronts: [[0, 0, ex * 12, ez * 12, nx, nz, 12, 0]], wcol: [200, 200, 200], gap: () => 5, free: () => true, obb: null });
  assert.equal(r.tris + r.detTris, 0);
  assert.equal(st.heroNoFace, 1);
});

test('D1-03 heroAt vẫn khớp mọi hero (khoá tâm không đổi vì mặt nạ)', () => {
  for (let i = 0; i < HERO.length; i += 7) assert.equal(heroAt(HERO[i][0] / 10, HERO[i][1] / 10), i);
});
