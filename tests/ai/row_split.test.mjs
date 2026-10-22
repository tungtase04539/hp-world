// tests/ai/row_split.test.mjs — tools/row_split.mjs (WP7-A), offline, không đọc dữ liệu ngoài.
// Phủ đủ các bước 1-9 của planRowCuts + splitPolyAtCuts/isSimple/polyArea.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planRowCuts, splitPolyAtCuts, isSimple, polyArea } from '../../tools/row_split.mjs';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Quan sát gọn: half = nửa độ dài vết tia; mặc định widthM lớn để nhóm KHÔNG bị siết (test biên).
function obs(id, c, o = {}) {
  const half = o.half === undefined ? 1 : o.half;
  return {
    id, s0: c - half, s1: c + half, w: o.w === undefined ? 1 : o.w,
    wall: o.wall === undefined ? -1 : o.wall,
    floors: o.floors === undefined ? -1 : o.floors,
    ground: o.ground === undefined ? -1 : o.ground,
    widthM: o.widthM === undefined ? 100 : o.widthM,
  };
}

// ───────────────────────────────── planRowCuts ─────────────────────────────────

test('bước 1: bỏ quan sát không hợp lệ hoàn toàn, sắp theo tâm rồi id', () => {
  const r = planRowCuts(100, [
    obs(5, 20, { wall: 0x000000, widthM: 10 }),
    { id: 7, s0: 30, s1: 25, w: 1, wall: -1, floors: -1, ground: -1, widthM: 10 },     // s0 > s1
    { id: 8, s0: 95, s1: 115, w: 1, wall: -1, floors: -1, ground: -1, widthM: 10 },    // tâm 105 > L
    { id: 9, s0: 40, s1: 50, w: 0, wall: -1, floors: -1, ground: -1, widthM: 10 },     // w = 0
    { id: 10, s0: NaN, s1: 50, w: 1, wall: -1, floors: -1, ground: -1, widthM: 10 },   // NaN
    { id: 11, s0: 40, s1: 50, w: Infinity, wall: -1, floors: -1, ground: -1, widthM: 10 }, // không hữu hạn
    { id: 12, s0: -20, s1: -10, w: 1, wall: -1, floors: -1, ground: -1, widthM: 10 },  // tâm âm
    obs(2, 20, { wall: 0x000000, widthM: 10 }),                                     // cùng tâm, id nhỏ hơn
  ]);
  assert.deepEqual(r.cuts, [15, 25]);
  assert.deepEqual(r.lots.map((l) => l.obs), [[], [2, 5], []]);
  assert.deepEqual(r.lots.map((l) => l.kind), ['rest', 'obs', 'rest']);
});

test('bước 2: differ theo màu tường (ngưỡng dWall), số tầng, tầng trệt', () => {
  const mk = (A = {}, B = {}) => planRowCuts(100, [obs(1, 20, A), obs(2, 40, B)], {});
  // khoảng cách RGB: đen ↔ trắng = 441.7 >= 40
  assert.deepEqual(mk({ wall: 0x000000 }, { wall: 0xffffff }).cuts, [30]);
  // 0x141414 = (20,20,20): khoảng cách 34.64 < 40 → không khác
  assert.equal(mk({ wall: 0x000000 }, { wall: 0x141414 }), null);
  // đúng 40 (0,0,0) ↔ (0,40,0) → khác (>=)
  assert.deepEqual(mk({ wall: 0x000000 }, { wall: 0x002800 }).cuts, [30]);
  // dWall tuỳ chọn: 34.64 >= 30
  assert.deepEqual(planRowCuts(100, [obs(1, 20, { wall: 0x000000 }), obs(2, 40, { wall: 0x141414 })], { dWall: 30 }).cuts, [30]);
  // một bên chưa biết màu (-1) → không dùng màu
  assert.equal(mk({ wall: -1 }, { wall: 0xffffff }), null);
  // số tầng: chỉ so khi cả hai > 0
  assert.deepEqual(mk({ floors: 2 }, { floors: 3 }).cuts, [30]);
  assert.equal(mk({ floors: -1 }, { floors: 3 }), null);
  assert.equal(mk({ floors: 0 }, { floors: 3 }), null);
  // tầng trệt: chỉ so khi cả hai >= 0 (0 = biết)
  assert.deepEqual(mk({ ground: 0 }, { ground: 1 }).cuts, [30]);
  assert.equal(mk({ ground: -1 }, { ground: 1 }), null);
  assert.equal(mk({ ground: 0 }, { ground: -1 }), null);
  // màu bằng nhau nhưng tầng khác → vẫn khác nhà
  assert.deepEqual(mk({ wall: 0x112233, floors: 2 }, { wall: 0x112233, floors: 5 }).cuts, [30]);
});

test('bước 3: biên giữa hai quan sát khác nhà, chỉ khi cách >= minSep', () => {
  const A = { wall: 0x000000, half: 0 }, B = { wall: 0xffffff, half: 0 };
  // đúng minSep = 3 → có lát cắt ở trung điểm
  assert.deepEqual(planRowCuts(100, [obs(1, 20, A), obs(2, 23, B)]).cuts, [21.5]);
  // hụt 0.1 → không cắt
  assert.equal(planRowCuts(100, [obs(1, 20, A), obs(2, 22.9, B)]), null);
  // minSep tuỳ chọn (2.8 < khe 2.9 → cắt)
  assert.deepEqual(planRowCuts(100, [obs(1, 20, A), obs(2, 22.9, B)], { minSep: 2.8 }).cuts, [21.45]);
  // 3 quan sát, 2 biên → 3 nhóm; nhóm sở hữu đúng quan sát của mình
  const r = planRowCuts(60, [
    obs(1, 10, { wall: 0x000000 }), obs(2, 30, { wall: 0xffffff }), obs(3, 50, { wall: 0x000000 }),
  ]);
  assert.deepEqual(r.cuts, [20, 40]);
  assert.deepEqual(r.lots.map((l) => l.obs), [[1], [2], [3]]);
});

test('bước 3+4+6: biên và siết trộn nhau → lát cắt được sắp xếp tăng dần', () => {
  // nhóm 0 [0,20] siết về [6,14]; nhóm 1 [20,100] siết về [26,34]; biên 20.
  const r = planRowCuts(100, [
    obs(1, 10, { wall: 0x000000, widthM: 8 }),
    obs(2, 30, { wall: 0xffffff, widthM: 8 }),
  ]);
  assert.deepEqual(r.cuts, [6, 14, 20, 26, 34]);
  assert.deepEqual(r.lots.map((l) => l.obs), [[], [1], [], [], [2], []]);
  assert.deepEqual(r.lots.map((l) => l.kind), ['rest', 'obs', 'rest', 'rest', 'obs', 'rest']);
});

test('bước 4: trung vị DƯỚI của widthM và tâm có trọng số', () => {
  // một quan sát, widthM = 12 → nhà [9, 21]
  let r = planRowCuts(100, [obs(1, 15, { half: 5, widthM: 12 })]);
  assert.deepEqual(r.cuts, [9, 21]);
  assert.deepEqual(r.lots.map((l) => l.obs), [[], [1], []]);

  // widthM [10, 20]: trung vị dưới = 10 (không phải 20) → nhà rộng 10 quanh tâm trọng số 25
  r = planRowCuts(100, [obs(1, 10, { w: 1, widthM: 10 }), obs(2, 30, { w: 3, widthM: 20 })]);
  assert.deepEqual(r.cuts, [20, 30]);
  assert.deepEqual(r.lots.map((l) => l.obs), [[1], [], [2]]);

  // 4 giá trị: [10,20,30,40] → index floor(3/2) = 1 → 20; tâm trọng số đều = 40 → nhà [30,50]
  r = planRowCuts(200, [
    obs(1, 10, { widthM: 40 }), obs(2, 30, { widthM: 10 }), obs(3, 50, { widthM: 30 }), obs(4, 70, { widthM: 20 }),
  ]);
  assert.deepEqual(r.cuts, [30, 50]);
});

test('bước 4: W dự phòng = max((s1-s0)/coreFrac) khi không có widthM > 0', () => {
  // một quan sát s0=10,s1=20 → W = 10/0.76; tâm 15 → nhà [8.42105, 21.57895]
  let r = planRowCuts(100, [obs(1, 15, { half: 5, widthM: -1 })]);
  near(r.cuts[0], 15 - (10 / 0.76) / 2);
  near(r.cuts[1], 15 + (10 / 0.76) / 2);
  // coreFrac tuỳ chọn = 1 → W = 10
  r = planRowCuts(100, [obs(1, 15, { half: 5, widthM: -1 })], { coreFrac: 1 });
  assert.deepEqual(r.cuts, [10, 20]);
  // nhiều quan sát: lấy MAX span (7.6/0.76 = 10 > 3.8/0.76 = 5), tâm trọng số 12.85
  r = planRowCuts(100, [obs(1, 3.8, { half: 3.8, widthM: 0 }), obs(2, 21.9, { half: 1.9, widthM: -1 })]);
  near(r.cuts[0], 12.85 - 5);
  near(r.cuts[1], 12.85 + 5);
});

test('bước 4: kẹp nhà vào khoảng nhóm và hấp thụ mảnh bên < minLot', () => {
  // nhà [1,11]: bên trái 1 m < minLot 3 → chỉ cắt bên phải
  let r = planRowCuts(100, [obs(1, 6, { widthM: 10 })]);
  assert.deepEqual(r.cuts, [11]);
  assert.deepEqual(r.lots.map((l) => l.obs), [[1], []]);
  // kẹp trái: nhà [-3,7] → [0,10] → chỉ cắt 10
  r = planRowCuts(20, [obs(1, 2, { widthM: 10 })]);
  assert.deepEqual(r.cuts, [10]);
  // kẹp phải: nhà [13,23] → [10,20] → chỉ cắt 10
  r = planRowCuts(20, [obs(1, 18, { widthM: 10 })]);
  assert.deepEqual(r.cuts, [10]);
  // extra: khoảng 20 chỉ > W + extra khi extra < 7
  assert.deepEqual(planRowCuts(20, [obs(1, 10, { widthM: 10 })]).cuts, [5, 15]);
  assert.equal(planRowCuts(20, [obs(1, 10, { widthM: 10 })], { extra: 20 }), null);
});

test('bước 5: snap lát cắt vào đỉnh gần nhất trong bán kính, ưu tiên v nhỏ hơn khi đồng hạng', () => {
  const o = [obs(1, 16, { half: 3, widthM: 12 })];
  // nhà [10,22]; 10 đồng hạng 9.6/10.4 → chọn 9.6
  assert.deepEqual(planRowCuts(100, o, { verts: [10.4, 9.6, 22.4] }).cuts, [9.6, 22.4]);
  // v = 0 và v = L không được dùng
  assert.deepEqual(planRowCuts(100, o, { verts: [0, 100, 9.9, 22.1] }).cuts, [9.9, 22.1]);
  // ngoài bán kính snap → giữ nguyên
  assert.deepEqual(planRowCuts(100, o, { verts: [30] }).cuts, [10, 22]);
  // snap = 0 → chỉ khớp đúng
  assert.deepEqual(planRowCuts(100, o, { verts: [10, 21.9] , snap: 0 }).cuts, [10, 22]);
  assert.deepEqual(planRowCuts(100, o, { verts: [10, 22.000001], snap: 0 }).cuts, [10, 22]);
});

test('bước 6: gộp lát cắt trùng sau snap; bỏ lát cắt <= 0 hoặc >= L', () => {
  // hai lát cắt 9.75 & 10.25 cùng snap về 10 → còn một
  let r = planRowCuts(100, [obs(1, 10, { half: 0, widthM: 0.5 })], { verts: [10] });
  assert.deepEqual(r.cuts, [10]);
  assert.deepEqual(r.lots.map((l) => l.obs), [[], [1]]);
  // minLot = 0 cho phép cắt sát biên → bỏ lát cắt 0 và L
  r = planRowCuts(100, [obs(1, 10, { widthM: 20 })], { minLot: 0 });
  assert.deepEqual(r.cuts, [20]);
  r = planRowCuts(100, [obs(1, 90, { widthM: 20 })], { minLot: 0 });
  assert.deepEqual(r.cuts, [80]);
});

test('bước 7: gộp lô hẹp — lô đầu bỏ lát cắt phải', () => {
  const r = planRowCuts(10, [
    obs(1, 0, { half: 0, wall: 0x000000, widthM: 1 }),
    obs(2, 3, { half: 0, wall: 0xffffff, widthM: 1 }),
  ]);
  // biên 1.5, siết nhóm phải → 3.5; lô đầu 1.5 < 3 → bỏ 1.5
  assert.deepEqual(r.cuts, [3.5]);
  assert.deepEqual(r.lots.map((l) => l.obs), [[1, 2], []]);
});

test('bước 7: gộp lô hẹp — lô cuối bỏ lát cắt trái, quan sát ở c = L vào lô cuối', () => {
  const r = planRowCuts(10, [
    obs(1, 7, { half: 0, wall: 0x000000, widthM: 1 }),
    obs(2, 10, { half: 0, wall: 0xffffff, widthM: 1 }),
  ]);
  assert.deepEqual(r.cuts, [6.5]);
  assert.deepEqual(r.lots.map((l) => l.obs), [[], [1, 2]]);
  assert.deepEqual(r.lots.map((l) => l.kind), ['rest', 'obs']);
});

test('bước 7: lô giữa hẹp — bỏ lát cắt phía hàng xóm hẹp hơn', () => {
  // biên 10, 12; lô giữa [10,12] hẹp; hàng xóm trái 10 > phải 8 → bỏ lát cắt phải (12)
  const r = planRowCuts(20, [
    obs(1, 9, { half: 0, wall: 0x000000, widthM: 20 }),
    obs(2, 11, { half: 0, wall: 0xffffff, widthM: 20 }),
    obs(3, 13, { half: 0, wall: 0x000000, widthM: 20 }),
  ], { minSep: 2 });
  assert.deepEqual(r.cuts, [10]);
  assert.deepEqual(r.lots.map((l) => l.obs), [[1], [2, 3]]);
});

test('bước 7: lô giữa hẹp — hai hàng xóm đồng hạng thì bỏ lát cắt TRÁI', () => {
  // biên 10, 12; hai bên đều rộng 10 → bỏ 10
  const r = planRowCuts(22, [
    obs(1, 9, { half: 0, wall: 0x000000, widthM: 20 }),
    obs(2, 11, { half: 0, wall: 0xffffff, widthM: 20 }),
    obs(3, 13, { half: 0, wall: 0x000000, widthM: 20 }),
  ], { minSep: 2 });
  assert.deepEqual(r.cuts, [12]);
  assert.deepEqual(r.lots.map((l) => l.obs), [[1, 2], [3]]);
});

test('bước 7+8: gộp dần tới khi không còn lát cắt → null', () => {
  const r = planRowCuts(10, [
    obs(1, 1, { half: 0, wall: 0x000000, widthM: 10 }),
    obs(2, 2, { half: 0, wall: 0xffffff, widthM: 10 }),
    obs(3, 3, { half: 0, wall: 0x000000, widthM: 10 }),
  ], { minSep: 1 });
  // biên 1.5 & 2.5: bỏ 1.5 (lô giữa hẹp, bên trái hẹp hơn) → lô đầu 2.5 hẹp → bỏ 2.5
  assert.equal(r, null);
  // không có lát cắt nào từ đầu
  assert.equal(planRowCuts(100, []), null);
  assert.equal(planRowCuts(100, [obs(1, 50, { widthM: 100 })]), null);
  assert.equal(planRowCuts(100, [obs(1, 50, { widthM: 100 }), obs(2, 60, { widthM: 100 })]), null);
});

test('bước 9: kind obs/rest và thứ tự id theo bước 1', () => {
  const r = planRowCuts(100, [
    obs(1, 10, { wall: 0x000000 }),
    obs(2, 100, { half: 0, wall: 0xffffff }),   // c = L
  ]);
  assert.deepEqual(r.cuts, [55]);
  assert.deepEqual(r.lots.map((l) => l.u0), [0, 55]);
  assert.deepEqual(r.lots.map((l) => l.u1), [55, 100]);
  assert.deepEqual(r.lots.map((l) => l.obs), [[1], [2]]);
  assert.deepEqual(r.lots.map((l) => l.kind), ['obs', 'obs']);
});

// ───────────────────────────────── hình học ─────────────────────────────────

const R = [[0, 0], [10, 0], [10, 10], [0, 10]];   // 10 × 10, CCW, diện tích +100

test('polyArea: shoelace có dấu', () => {
  assert.equal(polyArea(R), 100);
  assert.equal(polyArea(R.slice().reverse()), -100);
  assert.equal(polyArea([[0, 0], [4, 0], [0, 3]]), 6);
});

test('isSimple: cơ bản, cạnh dài 0, bowtie, gai, chạm cạnh không kề, chồng đồng tuyến', () => {
  assert.equal(isSimple(R), true);
  assert.equal(isSimple([[0, 0], [4, 0], [0, 3]]), true);
  assert.equal(isSimple([[0, 0], [10, 0]]), false);                              // < 3 đỉnh
  assert.equal(isSimple([[0, 0], [0, 0], [1, 0], [0, 1]]), false);               // cạnh dài 0
  assert.equal(isSimple([[0, 0], [10, 10], [10, 0], [0, 10]]), false);           // bowtie
  assert.equal(isSimple([[0, 0], [10, 0], [5, 0], [5, 5]]), false);              // gai gập lại
  assert.equal(isSimple([[0, 0], [4, 0], [2, 0]]), false);                       // tam giác suy biến
  assert.equal(isSimple([[0, 0], [5, 0], [10, 0], [10, 10], [0, 10]]), true);    // đỉnh thẳng hàng CÙNG chiều
  assert.equal(isSimple([[0, 0], [10, 0], [10, 10], [5, 10], [5, 0], [0, 10]]), false); // chạm cạnh không kề
  // cạnh không kề chồng đồng tuyến trên y = 0
  assert.equal(isSimple([[0, 0], [10, 0], [10, 10], [4, 10], [4, 0], [6, 0], [6, 10], [0, 10]]), false);
  // cạnh đầu và cạnh cuối kề nhau: gai ở đỉnh đầu
  assert.equal(isSimple([[0, 0], [0, 10], [0, 5], [10, 5]]), false);
});

test('splitPolyAtCuts: chia chữ nhật thành 3 mảnh, đúng diện tích/đỉnh/hướng', () => {
  const P0 = R.map((p) => [p[0], p[1]]);
  const out = splitPolyAtCuts(R, [0, 0], [1, 0], [4, 7]);
  assert.equal(out.length, 3);
  assert.deepEqual(out.map((q) => polyArea(q)), [40, 30, 30]);
  assert.deepEqual(out[0], [[0, 0], [4, 0], [4, 10], [0, 10]]);
  assert.deepEqual(out[1], [[4, 0], [7, 0], [7, 10], [4, 10]]);
  assert.deepEqual(out[2], [[7, 0], [10, 0], [10, 10], [7, 10]]);
  for (const q of out) {
    assert.equal(isSimple(q), true);
    for (let i = 0; i < q.length; i++) assert.ok(dist(q[i], q[(i + 1) % q.length]) >= 1e-6);
  }
  assert.deepEqual(R, P0);   // không sửa đầu vào
});

test('splitPolyAtCuts: giữ hướng của P (CW → diện tích âm)', () => {
  const out = splitPolyAtCuts(R.slice().reverse(), [0, 0], [1, 0], [4, 7]);
  assert.deepEqual(out.map((q) => polyArea(q)), [-40, -30, -30]);
});

test('splitPolyAtCuts: cuts = [] trả bản sao P và vẫn qua kiểm tra', () => {
  const out = splitPolyAtCuts(R, [0, 0], [1, 0], []);
  assert.equal(out.length, 1);
  assert.deepEqual(out[0], R);
  assert.notEqual(out[0], R);
  const bad = splitPolyAtCuts([[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]], [0, 0], [1, 0], []);
  assert.equal(bad, null);   // điểm cuối lặp điểm đầu → cạnh dài 0
  assert.equal(splitPolyAtCuts([[0, 0], [10, 0]], [0, 0], [1, 0], []), null);
});

test('splitPolyAtCuts: null khi mảnh < 3 đỉnh, diện tích < minArea, hoặc mảnh rỗng', () => {
  const m = [[0, 0], [10, 0], [10, 1], [0, 1]];   // cao 1 m
  assert.equal(splitPolyAtCuts(m, [0, 0], [1, 0], [9.5]), null);            // mảnh cuối 0.5 m² < 1
  assert.equal(splitPolyAtCuts(m, [0, 0], [1, 0], [9.5], { minArea: 0.5 }).length, 2);   // bằng ngưỡng → nhận
  assert.equal(splitPolyAtCuts(m, [0, 0], [1, 0], [9]).length, 2);          // mảnh cuối đúng 1 m²
  assert.equal(splitPolyAtCuts(R, [0, 0], [1, 0], [4, 4.05, 7]), null);    // mảnh GIỮA 0.5 m² < 1
  assert.equal(splitPolyAtCuts(R, [0, 0], [1, 0], [-5]), null);             // mảnh đầu rỗng
  assert.equal(splitPolyAtCuts(R, [0, 0], [1, 0], [20]), null);             // mảnh cuối rỗng
  assert.equal(splitPolyAtCuts(R, [0, 0], [1, 0], [0]), null);              // mảnh đầu suy biến
});

test('splitPolyAtCuts: đa giác lõm bị chia đôi (cầu nối rộng 0) → null', () => {
  const U = [[0, 0], [10, 0], [10, 10], [7, 10], [7, 3], [3, 3], [3, 10], [0, 10]];
  assert.equal(isSimple(U), true);
  assert.equal(splitPolyAtCuts(U, [0, 0], [0, 1], [5, 8]), null);   // dải 5..8 cắt 2 chân rời
  assert.equal(splitPolyAtCuts(U, [0, 0], [0, 1], [5]), null);      // mảnh trên chỉ có 2 chân
  // chỉ cắt phần đáy liền → 2 mảnh hợp lệ
  const ok = splitPolyAtCuts(U, [0, 0], [0, 1], [2]);
  assert.equal(ok.length, 2);
  near(polyArea(ok[0]), 20);   // 10 × 2 đáy
});

test('splitPolyAtCuts: bỏ điểm lặp liên tiếp (đỉnh nằm đúng mặt cắt)', () => {
  const P = [[0, 0], [5, 0], [10, 0], [10, 10], [0, 10]];
  const out = splitPolyAtCuts(P, [0, 0], [1, 0], [5]);
  assert.deepEqual(out[0], [[0, 0], [5, 0], [5, 10], [0, 10]]);
  assert.deepEqual(out[1], [[5, 0], [10, 0], [10, 10], [5, 10]]);
});

test('splitPolyAtCuts: origin/axis tổng quát (cắt theo z)', () => {
  const P = [[10, 20], [20, 20], [20, 30], [10, 30]];
  const out = splitPolyAtCuts(P, [15, 25], [0, 1], [-2, 3]);
  assert.equal(out.length, 3);
  near(polyArea(out[0]), 30);   // z 20..23
  near(polyArea(out[1]), 50);   // z 23..28
  near(polyArea(out[2]), 20);   // z 28..30
});
