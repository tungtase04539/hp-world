// WP7-A (đợt 7, 22/10/2026) — kiểm thử dữ liệu nhà: tách dãy gộp (A1), phủ quyết nhà thật theo ảnh (A3c), tường rào/cổng (A4).
// Viết MÙ bởi Opus (trước khi xem số liệu cuối). Chạy: node --test tests/wave7_data.test.mjs (gốc repo; không cần trình duyệt).
// Hai phần: (1) THUỘC TÍNH của bộ tách thuần (tools/row_split.mjs) trên 3.000 dãy ngẫu nhiên có hạt giống; (2) BẤT BIẾN của dữ liệu
// SINH (js/buildings_real.js RB_META.stats / RB_PARCELS, audit/facade_fp.json) — trần, tự kiểm hình học, phạm vi giá trị.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { planRowCuts, splitPolyAtCuts, polyArea, isSimple } from '../tools/row_split.mjs';
import { RB_META, RB_PARCELS, RB_B64, RB_HERO_CARRY } from '../js/buildings_real.js';
import { HERO, HERO_META } from '../js/herokit_data.js';
import { MONO_RX } from '../tools/gen_facade_fp.mjs';
import { decodeRB } from '../js/buildings_data.js';

let seed = 20261022;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const differ = (a, b) => (a.wall >= 0 && b.wall >= 0 && Math.hypot(...rgb(a.wall).map((v, i) => v - rgb(b.wall)[i])) >= 40)
  || (a.floors > 0 && b.floors > 0 && a.floors !== b.floors) || (a.ground >= 0 && b.ground >= 0 && a.ground !== b.ground);
const WALLS = [0xffffff, 0xf2ead2, 0xe0c040, 0x9fb8c8, 0xd9a0a0, -1];
const randRow = () => {
  const L = 5 + rnd() * 60, n = Math.floor(rnd() * 9), obs = [];
  for (let i = 0; i < n; i++) {
    const c = rnd() * L, w = 0.5 + rnd() * 6;
    obs.push({ id: i, s0: c - w / 2, s1: c + w / 2, w: 0.05 + rnd(), wall: WALLS[Math.floor(rnd() * WALLS.length)],
      floors: rnd() < 0.25 ? -1 : 1 + Math.floor(rnd() * 5), ground: rnd() < 0.4 ? -1 : Math.floor(rnd() * 3), widthM: rnd() < 0.2 ? -1 : 3 + rnd() * 8 });
  }
  return { L, obs, verts: Array.from({ length: Math.floor(rnd() * 5) }, () => rnd() * L) };
};

test('W7D-01 lô ≥ 3 m và LÁT KÍN mặt phố [0, L] (3.000 dãy ngẫu nhiên)', () => {
  let nSplit = 0;
  for (let t = 0; t < 3000; t++) {
    const { L, obs, verts } = randRow();
    const r = planRowCuts(L, obs, { verts });
    if (!r) continue; nSplit++;
    assert.equal(r.lots.length, r.cuts.length + 1);
    assert.equal(r.lots[0].u0, 0); assert.equal(r.lots[r.lots.length - 1].u1, L);
    for (let i = 0; i < r.lots.length; i++) {
      const l = r.lots[i];
      assert.ok(l.u1 - l.u0 >= 3 - 1e-9, `lô ${i} rộng ${l.u1 - l.u0} < 3 (L ${L})`);
      if (i) assert.equal(l.u0, r.lots[i - 1].u1, 'lô không liền nhau');
      for (const c of r.cuts) assert.ok(c > 0 && c < L);
    }
  }
  assert.ok(nSplit > 300, 'quá ít dãy được tách: ' + nSplit);
});

test('W7D-02 mỗi lô có ≤ 1 nhà quan sát trội (không 2 quan sát khác nhau cách ≥ 3 m trong cùng lô) — trừ lô gộp do luật ≥ 3 m (≤ 5 %)', () => {
  let nLot = 0, bad = 0;
  for (let t = 0; t < 3000; t++) {
    const { L, obs, verts } = randRow();
    const r = planRowCuts(L, obs, { verts: [] });
    if (!r) continue;
    const byId = new Map(obs.map((o) => [o.id, o]));
    for (const l of r.lots) {
      const O = l.obs.map((id) => byId.get(id)).map((o) => ({ ...o, c: (o.s0 + o.s1) / 2 })).sort((a, b) => a.c - b.c);
      if (!O.length) continue; nLot++;
      for (let i = 0; i + 1 < O.length; i++) if (differ(O[i], O[i + 1]) && O[i + 1].c - O[i].c >= 3 + 1e-9) { bad++; break; }
      // (bỏ verts: bắt đỉnh ≤ 0,5 m có thể dời biên qua tâm quan sát sát biên — đúng spec, không phải lỗi)
    }
    void verts;
  }
  assert.ok(nLot > 300 && bad / nLot <= 0.05, `lô lẫn 2 nhà: ${bad}/${nLot}`);
});

test('W7D-03 cắt đa giác: mảnh LÁT KÍN (tổng diện tích = gốc), mỗi mảnh nằm trong dải của nó, đơn, cùng chiều', () => {
  for (let t = 0; t < 1500; t++) {
    const W = 6 + rnd() * 40, Dp = 6 + rnd() * 25, sk = (rnd() - 0.5) * 4;
    const P = [[0, 0], [W, sk], [W + (rnd() - 0.5) * 3, Dp], [(rnd() - 0.5) * 3, Dp + sk * 0.5]];
    const n = 1 + Math.floor(rnd() * 4), cuts = [];
    for (let i = 1; i <= n; i++) cuts.push((W * i) / (n + 1) + (rnd() - 0.5));
    const pieces = splitPolyAtCuts(P, [0, 0], [1, 0], cuts);
    if (!pieces) continue;
    const A0 = polyArea(P), sum = pieces.reduce((s, q) => s + polyArea(q), 0);
    assert.ok(Math.abs(sum - A0) <= 1e-6 * Math.abs(A0) + 1e-6, `tổng ${sum} ≠ ${A0}`);
    pieces.forEach((q, k) => {
      assert.ok(isSimple(q)); assert.equal(Math.sign(polyArea(q)), Math.sign(A0));
      const lo = k ? cuts[k - 1] : -Infinity, hi = k < cuts.length ? cuts[k] : Infinity;
      for (const [x] of q) assert.ok(x >= lo - 1e-6 && x <= hi + 1e-6);
    });
  }
});

const S = RB_META.stats;
test('W7D-10 bộ sinh: tách dãy đạt chỉ tiêu + tự kiểm hình học trên dữ liệu thật', () => {
  // W7 FIXER: dãy MANG HERO (trừ cửa hàng) không tách — 608 → ~590; trần dưới 560
  assert.ok(S.fp_split_rows >= 560, 'fp_split_rows ' + S.fp_split_rows);
  assert.ok(S.fp_split_lots >= 2 * S.fp_split_rows, 'lô/dãy');
  assert.equal(S.fp_split_lots, S.fp_split_lots_obs + S.fp_split_lots_rest);
  assert.ok(S.fp_split_min_lot_m >= 3 - 1e-6, 'lô nhỏ nhất ' + S.fp_split_min_lot_m);
  assert.ok(S.fp_split_tile_gap_m <= 1e-3, 'hở/chồng giữa lô ' + S.fp_split_tile_gap_m);
  assert.ok(S.fp_split_area_err <= 0.05, 'sai số diện tích sau làm tròn ' + S.fp_split_area_err);
  // độ thuần màu của lô có quan sát ≥ dãy trước tách, và không kém mốc nhà đơn quá 0,03 (nhiễu đọc ảnh)
  const P = S.fp_split_purity; assert.ok(P && P.colour.lotAfter >= P.colour.rowBefore, JSON.stringify(P));
  assert.ok(P.colour.lotAfter >= P.colour.single - 0.03, JSON.stringify(P));
  assert.equal(S.decode_check, 'ok ' + S.count);
});

test('W7D-11 phủ quyết nhà thật theo ảnh: trần 150, đếm khớp', () => {
  assert.ok(Number.isInteger(S.real_veto) && S.real_veto >= 0 && S.real_veto <= 150, 'real_veto ' + S.real_veto);
  assert.ok(S.real_veto <= S.real_veto_hit && S.real_veto_hit <= S.real_veto_seen);
});

test('W7D-12 nhà nhỏ đứng riêng (ki-ốt) chỉ 1 tầng: không tăng vọt, toàn file ≥ 1 tầng', () => {
  const D = decodeRB(RB_B64);
  assert.equal(D.nB, S.count);
  let one = 0; for (let b = 0; b < D.nB; b++) { assert.ok(D.floors[b] >= 1); if (D.floors[b] === 1) one++; }
  assert.ok((S.kiosk_tiny || 0) + (S.kiosk_photo || 0) <= 600, 'ki-ốt ' + ((S.kiosk_tiny || 0) + (S.kiosk_photo || 0)));
  assert.ok(one / D.nB < 0.07, 'tỉ lệ nhà 1 tầng ' + (one / D.nB).toFixed(3));
});

test('W7D-13 RB_PARCELS: kiểu cổng 0..4, cổng trang trọng rộng 5,5–7 m, tường ≥ 2 đỉnh', () => {
  for (const w of RB_PARCELS.walls) { assert.ok(w.length >= 6 && w.length % 2 === 0); assert.ok(w[0] >= 0 && w[0] <= 3); }
  for (const g of RB_PARCELS.gates) {
    assert.ok(g[4] >= 0 && g[4] <= 4, 'kiểu cổng ' + g[4]);
    if (g[4] === 4) assert.ok(g[3] >= 5.5 - 1e-6 && g[3] <= 7 + 1e-6, 'bề rộng cổng trang trọng ' + g[3]);
    else assert.ok(g[3] >= 3.6 - 1e-6 && g[3] <= 5.5 + 1e-6, 'bề rộng cổng ' + g[3]);
  }
  assert.ok(S.compound_runs >= 0 && S.compound_wall_flush_cand >= 0 && S.compound_wall_flush_drop === undefined);
});

test('W7D-15 (FIXER) tách dãy không làm mất hero: hero giữ còn chỗ bám, hero cửa hàng chuyển sang lô', () => {
  // dot3: keepGone 2; w7int (lỗi): 34 — 11 hero giữ (trường/khách sạn/ngân hàng…) mất hẳn vì dãy cha bị cắt
  assert.equal(HERO_META.keepGone, 2, 'keepGone đúng hai dòng nghỉ có lý do E3b');
  assert.ok((S.fp_split_skip_hero_keep || 0) + (S.fp_split_skip_hero_photo || 0) > 0, 'luật hero 10c không chạy');
  assert.equal(S.hero_guard_notes, 1, 'ghi chú ảnh không khớp audit/facade_fp.json');
  assert.ok(Array.isArray(RB_HERO_CARRY));
  for (const c of RB_HERO_CARRY) assert.ok((c.length === 3 || c.length === 5) && c[2] === 7, JSON.stringify(c));   // 7 = store
  // trường pano_275 h135 (−590,9; 583,9) và 2 khách sạn/ngân hàng giữ: có hero cùng chương trình trong 3 m
  for (const [x, z, p] of [[-590.9, 583.9, 4], [-664.7, 601.2, 6], [-132.9, 216.5, 5], [351.1, 701.5, 5], [969.3, -283.7, 5], [67.6, 641.7, 8]])
    assert.ok(HERO.some((h) => h[2] === p && Math.hypot(h[0] / 10 - x, h[1] / 10 - z) <= 3), 'mất hero ' + [x, z, p]);
});

test('W7D-16 (FIXER) MONO_RX: không ký tự điều khiển, ranh giới từ thật', () => {
  assert.ok(![...MONO_RX.source].some((ch) => ch.charCodeAt(0) < 32), 'MONO_RX có ký tự điều khiển (\\b viết thành backspace?)');
  assert.ok(MONO_RX.test('army barracks gate') && MONO_RX.test('war monument'));
  assert.ok(!MONO_RX.test('monumental entrance') && !MONO_RX.test('armyworm'));
  // cổng trang trọng cần ≥ 2 view: pano_208 (một ghi chú 'colonnade') không còn cổng kiểu 4 quanh (−768, 18)
  assert.ok(!RB_PARCELS.gates.some((g) => g[4] === 4 && Math.hypot(g[0] + 768, g[1] - 18) < 15), 'cổng trang trọng pano_208');
  assert.ok(RB_PARCELS.gates.some((g) => g[4] === 4 && Math.hypot(g[0] - 580, g[1] + 460) < 15), 'mất cổng trang trọng pano_153');
});

test('W7D-14 audit/facade_fp.json: cột mono (0/1/2) ở cuối obs và open', (t) => {
  // phản biện bản gọn D7: worktree sparse (không audit/) ⇒ bỏ qua thay vì đỏ ENOENT
  if (!fs.existsSync(new URL('../audit/facade_fp.json', import.meta.url))) { t.skip('không có audit/facade_fp.json (sparse checkout)'); return; }
  const F = JSON.parse(fs.readFileSync(new URL('../audit/facade_fp.json', import.meta.url), 'utf8'));
  const ci = F.cols.indexOf('mono'), oi = F.openCols.indexOf('mono');
  assert.equal(ci, F.cols.length - 1); assert.equal(oi, F.openCols.length - 1);
  for (const o of F.obs) assert.ok([0, 1, 2].includes(o[ci]));
  for (const g of F.open) assert.ok([0, 1, 2].includes(g[oi]));
});
