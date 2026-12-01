// Ghế đá / bàn trà đá (DOT1_SPEC D1-5) — kiểm LẠI trên dữ liệu bản đồ HIỆN TẠI (luật §0.3): sóng nào dựng lại dữ
// liệu nhà (process_buildings / parcels / buildings_*) phải chạy tệp này trước khi gộp; trượt thì dời ghế trong
// js/shared/benches.js (chỉ sửa toạ độ) và ghi vào commit. Kiểm cả footprint nhà thật (RB) lẫn footprint địa danh
// (LANDMARK_POLY + LM_PARTS) như LANDMARKS mà world.js dựng.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BENCHES, BENCH_SEATS_MAX, benchSeatWorld, nearestBench } from '../../js/shared/benches.js';
import { SPAWNS, CITY_SPAWNS } from '../../js/shared/spawns.js';
import { landAt, isWater, groundHeight, ROADS_DT, ELEVATED_RI, BRIDGE_WAYS } from '../../js/terrain.js';
import { roadHW, sidewalkW } from '../../js/xsection.js';
import { decodeRB } from '../../js/buildings_data.js';
import { RB_B64 } from '../../js/buildings_real.js';
import { LM_POLY, LM_PARTS } from '../../js/landmark_polys.js';
import { PLAY_RADIUS } from '../../js/shared/constants.js';

const PLACE = new Map(SPAWNS.map((s) => [s.id, s]));

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
  let t = ((px - ax) * dx + (pz - az) * dz) / L2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
function pointInPoly(x, z, P) {
  let inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const xi = P[i][0], zi = P[i][1], xj = P[j][0], zj = P[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function polyDist(x, z, P) {
  if (pointInPoly(x, z, P)) return 0;
  let d = Infinity;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) d = Math.min(d, segDist(x, z, P[j][0], P[j][1], P[i][0], P[i][1]));
  return d;
}

// Nhà thật (RB) — bbox prefilter như server/test/helpers/spawn_check.mjs.
const D = decodeRB(RB_B64);
const NB = D.nB;
const BB = new Float32Array(NB * 4);
for (let b = 0; b < NB; b++) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let v = D.vStart[b]; v < D.vStart[b + 1]; v++) {
    const x = D.x[v], z = D.z[v];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  BB[b * 4] = x0; BB[b * 4 + 1] = z0; BB[b * 4 + 2] = x1; BB[b * 4 + 3] = z1;
}
function buildingDist(x, z, clear = 2) {
  let best = Infinity;
  for (let b = 0; b < NB; b++) {
    if (D.dead && D.dead[b]) continue;
    if (x < BB[b * 4] - clear || x > BB[b * 4 + 2] + clear || z < BB[b * 4 + 1] - clear || z > BB[b * 4 + 3] + clear) continue;
    let dmin = Infinity;
    for (let i = D.vStart[b], j = D.vStart[b + 1] - 1; i < D.vStart[b + 1]; j = i++) {
      const xi = D.x[i], zi = D.z[i], xj = D.x[j], zj = D.z[j];
      const d = segDist(x, z, xi, zi, xj, zj);
      if (d < dmin) dmin = d;
    }
    // trong footprint = 0
    let inside = false;
    for (let i = D.vStart[b], j = D.vStart[b + 1] - 1; i < D.vStart[b + 1]; j = i++) {
      const xi = D.x[i], zi = D.z[i], xj = D.x[j], zj = D.z[j];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    if (inside) return 0;
    if (dmin < best) best = dmin;
  }
  return best;
}
const POLY = [...Object.values(LM_POLY), ...Object.values(LM_PARTS).flat().map((p) => p.pts)];
function landmarkDist(x, z) { let d = Infinity; for (const P of POLY) d = Math.min(d, polyDist(x, z, P)); return d; }
function roadSlack(x, z) {   // min over EVERY road of (khoảng cách tim phố − roadHW − 0,5)
  let s = Infinity;
  for (let ri = 0; ri < ROADS_DT.length; ri++) {
    if (ELEVATED_RI.has(ri)) continue;
    const w = ROADS_DT[ri], P = w.pts, lim = roadHW(w) + 0.5;
    for (let i = 0; i + 1 < P.length; i++) {
      const d = segDist(x, z, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]) - lim;
      if (d < s) s = d;
    }
  }
  return s;
}
function bridgeDist(x, z) {
  let d = Infinity;
  for (const bw of BRIDGE_WAYS || []) {
    const P = bw.pts;
    for (let i = 0; i + 1 < P.length; i++) d = Math.min(d, segDist(x, z, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]));
  }
  return d;
}

// Mọi điểm của một ghế: tâm + từng chỗ ngồi ở toạ độ thế giới.
function benchPoints(b, i) {
  const pts = [{ x: b.x, z: b.z }];
  b.seats.forEach((s, k) => pts.push(benchSeatWorld(i, s)));
  return pts;
}

test('16 ghế: 2 mỗi khu SPAWNS, mỗi khu ≥ 1 ghế đá, 2–4 chỗ, dữ liệu đóng băng', () => {
  assert.equal(BENCH_SEATS_MAX, 4);
  assert.equal(BENCHES.length, 16);
  assert.ok(Object.isFrozen(BENCHES));
  const ids = new Set();
  for (const b of BENCHES) {
    assert.ok(Object.isFrozen(b) && Object.isFrozen(b.seats), `${b.id} phải đóng băng`);
    assert.ok(b.kind === 'stone' || b.kind === 'tea', `${b.id}: kind lạ`);
    assert.ok(!ids.has(b.id), `${b.id}: id trùng`); ids.add(b.id);
    assert.ok(PLACE.has(b.place), `${b.id}: place không thuộc SPAWNS`);
    assert.ok(Number.isFinite(b.x) && Number.isFinite(b.z) && Number.isFinite(b.yaw), `${b.id}: toạ độ lạ`);
    assert.ok(b.seats.length >= 2 && b.seats.length <= BENCH_SEATS_MAX, `${b.id}: số chỗ ${b.seats.length}`);
    assert.equal(b.seats.length, b.kind === 'tea' ? 4 : 3, `${b.id}: ghế đá 3 chỗ, bàn trà 4 chỗ`);
    for (const s of b.seats) assert.ok(Object.isFrozen(s) && Number.isFinite(s[0]) && Number.isFinite(s[1]), `${b.id}: chỗ ngồi lạ`);
  }
  for (const sp of CITY_SPAWNS) { // SPAWN1 task 1: the unchanged 16 street benches serve the eight city places; campus seating is separate.
    const mine = BENCHES.filter((b) => b.place === sp.id);
    assert.equal(mine.length, 2, `${sp.id}: phải có đúng 2 ghế`);
    assert.ok(mine.some((b) => b.kind === 'stone'), `${sp.id}: thiếu ghế đá 'stone'`);
  }
});

test('vị trí ghế đúng trên bản đồ hiện tại (đất, lòng đường, nhà thật, địa danh, cầu, 150 m)', () => {
  for (let i = 0; i < BENCHES.length; i++) {
    const b = BENCHES[i], sp = PLACE.get(b.place), pts = benchPoints(b, i);
    const dSpawn = Math.hypot(b.x - sp.x, b.z - sp.z);
    assert.ok(dSpawn <= 150, `${b.id} cách ${b.place} ${dSpawn.toFixed(0)} m > 150 m`);
    assert.ok(Math.hypot(b.x, b.z) <= PLAY_RADIUS, `${b.id} ngoài đĩa chơi`);
    for (const p of pts) {
      assert.ok(!isWater(p.x, p.z), `${b.id}: điểm (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) là nước`);
      assert.ok(landAt(p.x, p.z) >= 0.999, `${b.id}: điểm (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) không trên đất (landAt ${landAt(p.x, p.z).toFixed(2)})`);
      const gh = groundHeight(p.x, p.z);
      assert.ok(gh > 1.9 && gh < 2.6, `${b.id}: cao độ đất ${gh.toFixed(2)} lạ`);
      assert.ok(roadSlack(p.x, p.z) > 0, `${b.id}: điểm (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) nằm trên lòng đường (slack ${roadSlack(p.x, p.z).toFixed(2)})`);
      assert.ok(buildingDist(p.x, p.z) > 1.5, `${b.id}: điểm (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) sát/trong footprint nhà thật`);
      assert.ok(landmarkDist(p.x, p.z) > 1.5, `${b.id}: điểm (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) sát/trong footprint địa danh`);
      assert.ok(bridgeDist(p.x, p.z) > 20, `${b.id}: điểm (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) trên/ngay cầu nâng`);
    }
  }
});

test('các ghế cách nhau ≥ 8 m', () => {
  for (let i = 0; i < BENCHES.length; i++) for (let j = i + 1; j < BENCHES.length; j++) {
    const d = Math.hypot(BENCHES[i].x - BENCHES[j].x, BENCHES[i].z - BENCHES[j].z);
    assert.ok(d >= 8, `${BENCHES[i].id} – ${BENCHES[j].id} chỉ cách ${d.toFixed(1)} m`);
  }
});

test('benchSeatWorld xoay chỗ ngồi theo yaw của ghế, trả null khi sai', () => {
  for (let i = 0; i < BENCHES.length; i++) {
    const b = BENCHES[i];
    for (let k = 0; k < b.seats.length; k++) {
      const [dx, dz] = b.seats[k], p = benchSeatWorld(i, k);
      assert.ok(p && Number.isFinite(p.x) && Number.isFinite(p.z) && Number.isFinite(p.yaw), `${b.id} chỗ ${k}: kết quả lạ`);
      assert.equal(p.yaw, b.yaw);
      const ex = b.x + dx * Math.cos(b.yaw) + dz * Math.sin(b.yaw);
      const ez = b.z - dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw);
      assert.ok(Math.abs(p.x - ex) < 1e-9 && Math.abs(p.z - ez) < 1e-9, `${b.id} chỗ ${k}: sai phép xoay`);
      assert.ok(Math.abs(Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(dx, dz)) < 1e-9, `${b.id} chỗ ${k}: sai khoảng cách`);
      assert.deepEqual(benchSeatWorld(i, b.seats[k]), p);
    }
    assert.equal(benchSeatWorld(i, b.seats.length), null, `${b.id}: chỉ số chỗ ngoài dải phải null`);
  }
  for (const bad of [[-1, 0], [BENCHES.length, 0], [0, null], [0, []], [0, [NaN, 0]], [0, 'x'], ['0', 0]]) {
    assert.equal(benchSeatWorld(bad[0], bad[1]), null, `benchSeatWorld(${JSON.stringify(bad)}) phải null`);
  }
});

test('nearestBench tìm đúng chỗ ngồi gần nhất trong bán kính, null khi không có', () => {
  for (let i = 0; i < BENCHES.length; i++) {
    const b = BENCHES[i];
    for (let k = 0; k < b.seats.length; k++) {
      const p = benchSeatWorld(i, k), hit = nearestBench(p.x, p.z);
      assert.ok(hit && hit.d < 1e-9, `${b.id} chỗ ${k}: không tìm thấy chính nó`);
      assert.equal(hit.i, i);
      assert.equal(hit.seat, k);
    }
  }
  const b0 = BENCHES[0], p0 = benchSeatWorld(0, 0);
  const off = 2, ox = p0.x + Math.sin(b0.yaw) * off, oz = p0.z + Math.cos(b0.yaw) * off;   // 2 m ra phía trước
  const near = nearestBench(ox, oz);
  assert.ok(near && near.i === 0 && near.seat === 0 && Math.abs(near.d - off) < 1e-9, 'phải chọn đúng chỗ cách 2 m');
  assert.equal(nearestBench(ox, oz, 1.5), null, 'ngoài bán kính 1,5 m phải null');
  assert.equal(nearestBench(5000, 5000), null);
  assert.equal(nearestBench(NaN, 0), null);
  assert.equal(nearestBench(0, 0, -1), null);
});
