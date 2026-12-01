// tests/ai/photo_veto_real.test.mjs — photoVetoReal (WP7-A): phủ quyết nhà THẬT đứng trên lô mà ảnh cùng hướng cho thấy là ĐẤT MỞ.
// Offline, FP tổng hợp. Hình học: pano ở gốc (0,0), nhà ứng viên là hình chữ nhật ở phía bắc (−z); mặt tiền nam cách pano d m.
// Nửa FOV 10° ⇒ tia x 0,03–0,97 lệch ±9,4°; các hình rộng 16 m nên MỌI tia đều chạm mặt tiền đầu tiên.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FP_COLS, OPEN_COLS, OPEN_KINDS, REAL_OPEN_KINDS, photoVetoReal } from '../../tools/gen_facade_fp.mjs';

const C = Object.fromEntries(FP_COLS.map((k, i) => [k, i]));
const OC = Object.fromEntries(OPEN_COLS.map((k, i) => [k, i]));

// dòng obs: mảng đúng FP_COLS.length, −1 = không rõ; src = 2 (quan sát đọc ảnh v2)
function obsRow(pano, heading, x0, x1, depth, src = 2) {
  const r = new Array(FP_COLS.length).fill(-1);
  r[C.pano] = pano; r[C.heading] = heading; r[C.x0] = x0; r[C.x1] = x1; r[C.depth] = depth; r[C.src] = src;
  return r;
}
// dòng open: mảng đúng OPEN_COLS.length; kind = TÊN loại (đổi sang chỉ số trong OPEN_KINDS)
function openRow(pano, heading, x0, x1, depth, kind) {
  const r = new Array(OPEN_COLS.length).fill(-1);
  r[OC.pano] = pano; r[OC.heading] = heading; r[OC.x0] = x0; r[OC.x1] = x1; r[OC.depth] = depth;
  r[OC.kind] = OPEN_KINDS.indexOf(kind);
  return r;
}
function mkFP(O, G, panos, extra = {}) {
  return { v: 2, halfFov: 10, cols: FP_COLS, openCols: OPEN_COLS, enums: { openKind: OPEN_KINDS }, panos, obs: O, open: G, ...extra };
}
// hình chữ nhật [x0,x1] × [z0,z1] (z0 < z1 < 0); mặt tiền hướng nam ở z1
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const ONE = [['pano_a', 0, 0]];
const TWO = [['pano_a', 0, 0], ['pano_b', 0, 0]];
const B18 = rect(-8, -22, 8, -18);   // t ≈ 18,0–18,3 m
const B12 = rect(-8, -16, 8, -12);   // t ≈ 12,0–12,2 m
const B40 = rect(-8, -44, 8, -40);   // t ≈ 40,0–40,5 m
const B6 = rect(-8, -8, 8, -6);      // t ≈ 6,0–6,1 m — nhà KHÔNG phải ứng viên, chắn trước B18
// dòng đất mở x0=0, x1=1 ⇒ lề 10% ⇒ lõi [0,1; 0,9]: 40/48 tia mỗi view rơi vào lõi
const OPEN2 = (k1, k2, d = -1) => [openRow(0, 0, 0, 1, d, k1), openRow(1, 0, 0, 1, d, k2)];

test('REAL_OPEN_KINDS: đúng 9 loại đất mở nhìn thấy rõ; KHÔNG có tường/rào/cổng/tôn', () => {
  assert.deepEqual(REAL_OPEN_KINDS, ['vacant_lot', 'construction_site', 'rubble', 'parking_lot', 'park_green', 'plaza_paved', 'water',
    'embankment', 'sports_field']);
  for (const k of ['hoarding_tin', 'wall_masonry', 'fence_iron', 'gate', 'other']) assert.equal(REAL_OPEN_KINDS.includes(k), false);
});

test('veto TRUE: 2 pano cùng thấy đất mở, không quan sát nhà nào ủng hộ', () => {
  const FP = mkFP([], OPEN2('vacant_lot', 'park_green'), TWO);
  const R = photoVetoReal([B18], new Set([0]), FP);
  const r = R.res.get(0);
  assert.ok(r);
  assert.equal(r.rays, 96);      // 2 view × 48 tia
  assert.equal(r.sup, 0);
  assert.equal(r.open, 80);      // 2 × 40 tia trong lõi dòng đất mở
  assert.equal(r.other, 16);     // 2 × 4 tia mép ngoài lõi
  assert.equal(r.panos.size, 2);
  assert.equal(r.views.size, 2);
  assert.equal(R.veto(r), true);
});

test('veto FALSE: chỉ 1 pano đất mở (minPanos mặc định = 2)', () => {
  const FP = mkFP([], [openRow(0, 0, 0, 1, -1, 'vacant_lot')], ONE);
  const R = photoVetoReal([B18], new Set([0]), FP);
  const r = R.res.get(0);
  assert.equal(r.rays, 48); assert.equal(r.open, 40); assert.equal(r.panos.size, 1);
  assert.equal(R.veto(r), false);
});

test('veto FALSE: quan sát nhà GẦN phủ đúng tia (sup > 0)', () => {
  // lề quan sát nhà 12% ⇒ lõi [0,12; 0,88]: 38/48 tia/view ủng hộ; 2 tia mép rơi vào lõi đất mở 10% [0,1; 0,9]
  const FP = mkFP([obsRow(0, 0, 0, 1, 0), obsRow(1, 0, 0, 1, 0)], OPEN2('parking_lot', 'parking_lot'), TWO);
  const R = photoVetoReal([B18], new Set([0]), FP);
  const r = R.res.get(0);
  assert.equal(r.rays, 96); assert.equal(r.sup, 76); assert.equal(r.open, 4); assert.equal(r.other, 16);
  assert.equal(R.veto(r), false);
});

test('veto TRUE: quan sát nhà FAR phủ tia nhưng tia chỉ ~12 m < 16 m ⇒ không ủng hộ', () => {
  const FP = mkFP([obsRow(0, 0, 0, 1, 2), obsRow(1, 0, 0, 1, 2)], OPEN2('vacant_lot', 'vacant_lot'), TWO);
  const R = photoVetoReal([B12], new Set([0]), FP);
  const r = R.res.get(0);
  assert.equal(r.sup, 0); assert.equal(r.open, 80);
  assert.equal(R.veto(r), true);
});

test('veto FALSE: hoarding_tin / wall_masonry KHÔNG phải đất mở (view vẫn được chiếu)', () => {
  const FP = mkFP([], [openRow(0, 0, 0, 1, -1, 'hoarding_tin'), openRow(1, 0, 0, 1, -1, 'wall_masonry')], TWO);
  const R = photoVetoReal([B18], new Set([0]), FP);
  const r = R.res.get(0);
  assert.ok(r);                  // dòng open bất kỳ vẫn tạo view ⇒ tia vẫn đếm
  assert.equal(r.rays, 96); assert.equal(r.open, 0); assert.equal(r.other, 96);
  assert.equal(R.veto(r), false);
});

test('nhà không có trong cand: không vào res; nhà chắn trước che mất ứng viên', () => {
  const FP = mkFP([], OPEN2('vacant_lot', 'vacant_lot'), TWO);
  const R = photoVetoReal([B18, B6], new Set([0]), FP);   // mọi tia chạm B6 (bi 1, không thuộc cand) trước
  assert.equal(R.res.size, 0);
  assert.equal(R.res.has(0), false);
  assert.equal(R.res.has(1), false);
});

test('tia xa hơn maxT (mặc định 32 m) KHÔNG đếm; nới maxT thì đếm', () => {
  const FP = mkFP([], OPEN2('water', 'water'), TWO);
  const R0 = photoVetoReal([B40], new Set([0]), FP);
  assert.equal(R0.res.size, 0);
  const R1 = photoVetoReal([B40], new Set([0]), FP, { maxT: 45 });
  const r = R1.res.get(0);
  assert.ok(r); assert.equal(r.rays, 96); assert.equal(R1.veto(r), true);
});

test('FP v < 2 hoặc thiếu FP → null', () => {
  const FP = mkFP([], OPEN2('vacant_lot', 'vacant_lot'), TWO);
  assert.equal(photoVetoReal([B18], new Set([0]), { ...FP, v: 1 }), null);
  assert.equal(photoVetoReal([B18], new Set([0]), null), null);
});

test('tên loại đất: thiếu FP.enums.openKind → lùi về OPEN_KINDS', () => {
  const FP = mkFP([], OPEN2('vacant_lot', 'park_green'), TWO, { enums: {} });
  const R = photoVetoReal([B18], new Set([0]), FP);
  assert.equal(R.veto(R.res.get(0)), true);
});

test('quan sát W4-A (src 1) bị bỏ — chỉ dòng obsV2 được dùng', () => {
  const FP = mkFP([obsRow(0, 0, 0, 1, 0, 1), obsRow(1, 0, 0, 1, 0, 1)], OPEN2('vacant_lot', 'vacant_lot'), TWO);
  const R = photoVetoReal([B18], new Set([0]), FP);
  const r = R.res.get(0);
  assert.equal(r.sup, 0); assert.equal(r.open, 80);
  assert.equal(R.veto(r), true);
});

test('độ sâu dòng đất mở: far (2) không giải thích được tia ~12 m', () => {
  const FP = mkFP([], OPEN2('vacant_lot', 'vacant_lot', 2), TWO);
  const Rn = photoVetoReal([B12], new Set([0]), FP);
  assert.equal(Rn.res.get(0).open, 0);
  assert.equal(Rn.veto(Rn.res.get(0)), false);
  const Rf = photoVetoReal([B18], new Set([0]), FP);
  assert.equal(Rf.res.get(0).open, 80);
  assert.equal(Rf.veto(Rf.res.get(0)), true);
});

test('opts minPanos / minOpen / frac được tôn trọng', () => {
  const FP = mkFP([], OPEN2('vacant_lot', 'park_green'), TWO);
  const at = (o) => { const R = photoVetoReal([B18], new Set([0]), FP, o); return R.veto(R.res.get(0)); };
  assert.equal(at({}), true);
  assert.equal(at({ minPanos: 3 }), false);
  assert.equal(at({ minOpen: 81 }), false);
  assert.equal(at({ frac: 0.9 }), false);     // 80/96 = 0,833 < 0,9
  const Rm = photoVetoReal([B18], new Set([0]), FP, { maxT: 10 });   // không tia nào đếm (nhà ở ~18 m)
  assert.equal(Rm.res.size, 0);
});
