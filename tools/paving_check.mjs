// tools/paving_check.mjs — KIỂM HÌNH HỌC dải lát kè hồ Tam Bạc + dải dạo bờ sông (js/paving.js), KHÔNG GPU (node thuần).
// Chạy:  node --import ./tests/net/register.mjs tools/paving_check.mjs [--json out.json] [--strict]
// (register.mjs: 'three' → lib/three.module.js + canvas giả — riverbank.js dựng mesh three.)
// Dựng roadnet thật (như world.js) → raster 0,25 m quanh hồ / đoạn sông cạnh hồ, đo:
//  hồ:  gap (đất 0..10 m quanh hồ không lát/vỉa hè/lòng đường), water (lát quá −0,65 m vào nước), road (lát lên nhựa),
//       self (≥ 2 lớp dải chồng nhau), UV xoè theo góc, mảng thấp/mặt đồng phẳng, lớp nối bốn góc lấn nhựa/quay mặt sau;
//  sông: wild trên ri 82 (bờ nam cạnh hồ), gap ở bờ 'prom', self, water, road; so sánh phân loại có trễ ↔ ngưỡng cũ toàn TP.
// --strict: thoát 1 nếu vượt ngưỡng (gap ≤ 2 m², water/road/self ≤ 1 m², wild ri82 = 0, UV hồ lệch trục >1°).
import fs from 'fs';
import * as THREE from 'three';
import * as T from '../js/terrain.js';
import { MEDIANS, PARKS, WATER } from '../js/mapdata.js';
import { buildRoadNet } from '../js/roadnet.js';
import { SIDEWALK_BY_ROAD, SIDEWALK_DEFAULT } from '../js/sidewalks.js';
import * as RM from '../js/roadmarks.js';
import { roadHW, sidewalkW, SIDEWALK_TOP } from '../js/xsection.js';
import { buildLakeRibbon, lakeCornerConnectors, LAKE_KERB } from '../js/paving.js';
import { buildRiverbanks } from '../js/riverbank.js';
import { PANO_CAM } from '../js/panoclear.js';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const LAND_H = 2;
const ROADS = T.ROADS_DT.map((r, i) => (T.ELEVATED_RI.has(i) ? { c: r.c, pts: [r.pts[0]] } : r));
const t0 = performance.now();
const net = buildRoadNet(ROADS, {
  groundHeightNoDeck: T.groundHeightNoDeck, groundHeight: T.groundHeight, isWater: T.isWater, LAND_H, R: 1600, T: 450, MEDIANS, bridges: T.BRIDGES.slice(1),
  swTypeOf: (ri) => SIDEWALK_BY_ROAD[ri] || SIDEWALK_DEFAULT, MARKS: RM.ROAD_MARK_EVIDENCE, LABELS: RM.ROAD_MARK_LABELS, OSM_SIGNALS: RM.OSM_SIGNALS,
  OSM_CROSSINGS: RM.OSM_CROSSINGS, PAVE: RM.ROAD_PAVE_EVIDENCE, MARK_DEFAULT: RM.ROAD_MARK_DEFAULT, PARKS,
});
const tNet = performance.now() - t0;

// ---------- raster ----------
function grid(X0, X1, Z0, Z1, C = 0.25) {
  const NX = Math.round((X1 - X0) / C), NZ = Math.round((Z1 - Z0) / C);
  return { X0, Z0, C, NX, NZ, cx: (i) => X0 + (i + 0.5) * C, cz: (j) => Z0 + (j + 0.5) * C };
}
function rastTri(G, ax, az, bx, bz, cx, cz, fn) {
  const { X0, Z0, C, NX, NZ } = G;
  const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - X0) / C)), i1 = Math.min(NX - 1, Math.ceil((Math.max(ax, bx, cx) - X0) / C));
  const j0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - Z0) / C)), j1 = Math.min(NZ - 1, Math.ceil((Math.max(az, bz, cz) - Z0) / C));
  const e = (px, pz, x1, z1, x2, z2) => (x2 - x1) * (pz - z1) - (z2 - z1) * (px - x1);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const px = X0 + (i + 0.5) * C, pz = Z0 + (j + 0.5) * C;
    const w0 = e(px, pz, ax, az, bx, bz), w1 = e(px, pz, bx, bz, cx, cz), w2 = e(px, pz, cx, cz, ax, az);
    if ((w0 > 0 && w1 > 0 && w2 > 0) || (w0 < 0 && w1 < 0 && w2 < 0)) fn(j * NX + i, px, pz);
  }
}
// roadnet: lớp vỉa hè (1+lớp), lòng đường, y vỉa hè; tam giác góc nút giao (WUV) theo lớp
function rastNet(G) {
  const sw = new Uint8Array(G.NX * G.NZ), road = new Uint8Array(G.NX * G.NZ), swY = new Float32Array(G.NX * G.NZ);
  for (const [, t] of net.tiles) for (const kind of ['sidewalk', 'roads']) {
    const g = t[kind]; if (!g) continue;
    const P = g.position, S = g.aSurf, I = g.index, N = g.normal;
    for (let k = 0; k < I.length; k += 3) {
      const a = I[k], b = I[k + 1], c = I[k + 2]; if (N[a * 3 + 1] < 0.9) continue;
      const xs = [P[a * 3], P[b * 3], P[c * 3]], zs = [P[a * 3 + 2], P[b * 3 + 2], P[c * 3 + 2]];
      if (Math.max(...xs) < G.X0 || Math.min(...xs) > G.X0 + G.NX * G.C || Math.max(...zs) < G.Z0 || Math.min(...zs) > G.Z0 + G.NZ * G.C) continue;
      const L = Math.round(S[a * 4]), y = P[a * 3 + 1];
      rastTri(G, xs[0], zs[0], xs[1], zs[1], xs[2], zs[2], kind === 'sidewalk' ? (ix) => { sw[ix] = L + 1; swY[ix] = Math.max(swY[ix], y); } : (ix) => { road[ix] = 1; });
    }
  }
  return { sw, road, swY };
}
function cornerLayers(G, filter) {
  const out = {};
  for (const [, t] of net.tiles) {
    const g = t.sidewalk; if (!g) continue;
    const P = g.position, S = g.aSurf, I = g.index, N = g.normal;
    for (let k = 0; k < I.length; k += 3) {
      const a = I[k]; if (N[a * 3 + 1] < 0.9 || !(Math.round(S[a * 4 + 1]) & 128)) continue;   // WUV = góc nút giao
      const x = (P[a * 3] + P[I[k + 1] * 3] + P[I[k + 2] * 3]) / 3, z = (P[a * 3 + 2] + P[I[k + 1] * 3 + 2] + P[I[k + 2] * 3 + 2]) / 3;
      if (!filter(x, z)) continue;
      const L = Math.round(S[a * 4]); out[L] = (out[L] || 0) + 1;
    }
  }
  return out;
}
// mesh (position/index) → raster mặt trên (normal y > 0.9): đếm lớp + y
function rastMesh(G, geo, cnt, yTop) {
  const P = geo.position, N = geo.normal, I = geo.index;
  for (let k = 0; k < I.length; k += 3) {
    const a = I[k], b = I[k + 1], c = I[k + 2]; if (N[a * 3 + 1] < 0.9) continue;
    const ax = P[a * 3], az = P[a * 3 + 2], bx = P[b * 3], bz = P[b * 3 + 2], cx = P[c * 3], cz = P[c * 3 + 2];
    const det = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
    const ya = P[a * 3 + 1], yb = P[b * 3 + 1], yc = P[c * 3 + 1];
    rastTri(G, ax, az, bx, bz, cx, cz, (ix, x, z) => {
      const wb = Math.abs(det) > 1e-9 ? ((x - ax) * (cz - az) - (z - az) * (cx - ax)) / det : 0;
      const wc = Math.abs(det) > 1e-9 ? ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / det : 0;
      const yy = ya + wb * (yb - ya) + wc * (yc - ya);
      cnt[ix]++; yTop[ix] = Math.max(yTop[ix], yy);
    });
  }
}
const m2 = (n, G) => +(n * G.C * G.C).toFixed(1);
const top = (o, G) => Object.entries(o).filter(([, v]) => v * G.C * G.C > 0.5).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => k + ':' + m2(v, G));
// uv mặt trên liên tục: max |Δu|/độ dài cạnh trên tam giác mặt trên (dải thường ≈ 1-2, chỗ mép ngoài dồn ở khúc lõm ≤ ~6; vòng kín khép u = F.len — phản biện vòng 1:
// đoạn khép vòng từng nhảy u 1700 → 0 trên 2 m ⇒ dải trơn mip nhỏ nhất; paving_check chỉ đo hình học nên không thấy)
function uJump(geo) {
  const P = geo.position, N = geo.normal, U = geo.uv, I = geo.index; let mx = 0;
  for (let k = 0; k < I.length; k += 3) {
    if (N[I[k] * 3 + 1] < 0.9) continue;
    for (let e = 0; e < 3; e++) {
      const a = I[k + e], b = I[k + (e + 1) % 3], L = Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 2] - P[b * 3 + 2]);
      if (L > 0.05) mx = Math.max(mx, Math.abs(U[a * 2] - U[b * 2]) / L);
    }
  }
  return +mx.toFixed(2);
}
// Angle of the U gradient against the nearest fixed world axis. A polar fan
// can have a small UV jump while still rotating whole rows of slabs.
function uvAxisError(geo) {
  const P = geo.position, N = geo.normal, U = geo.uv, I = geo.index;
  let max = 0, count = 0;
  for (let k = 0; k < I.length; k += 3) {
    const [a, b, c] = [I[k], I[k + 1], I[k + 2]];
    if (N[a * 3 + 1] < 0.9) continue;
    const dx1 = P[b * 3] - P[a * 3], dz1 = P[b * 3 + 2] - P[a * 3 + 2];
    const dx2 = P[c * 3] - P[a * 3], dz2 = P[c * 3 + 2] - P[a * 3 + 2];
    const det = dx1 * dz2 - dx2 * dz1;
    if (Math.abs(det) < 0.02) continue;
    const du1 = U[b * 2] - U[a * 2], du2 = U[c * 2] - U[a * 2];
    const gx = (du1 * dz2 - du2 * dz1) / det, gz = (dx1 * du2 - dx2 * du1) / det;
    const angle = Math.atan2(Math.min(Math.abs(gx), Math.abs(gz)), Math.max(Math.abs(gx), Math.abs(gz))) * 180 / Math.PI;
    max = Math.max(max, angle); count++;
  }
  return { maxDeg: +max.toFixed(2), triangles: count };
}
const report = { tNetMs: Math.round(tNet) };

// ================= HỒ =================
{
  const parSegs = [];
  for (const r of T.ROADS_DT) {
    if (!['p', 's', 't', 'r'].includes(r.c)) continue;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [x1, z1] = r.pts[i], [x2, z2] = r.pts[i + 1];
      if (Math.max(x1, x2) < -1210 || Math.min(x1, x2) > -200 || Math.max(z1, z2) < 50 || Math.min(z1, z2) > 410) continue;
      const sd = T.lakeSD((x1 + x2) / 2, (z1 + z2) / 2); if (sd > -4 && sd < 60) parSegs.push([x1, z1, x2, z2]);
    }
  }
  const sdSeg = (px, pz, s) => { const dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz; const t = l2 ? Math.max(0, Math.min(1, ((px - s[0]) * dx + (pz - s[1]) * dz) / l2)) : 0; return Math.hypot(px - s[0] - t * dx, pz - s[1] - t * dz); };
  const ta = performance.now();
  const lakeDeps = {
    lakeSD: T.lakeSD, groundHeightNoDeck: T.groundHeightNoDeck, LAND_H, y: LAND_H + SIDEWALK_TOP + 0.02, yBot: LAND_H - 0.05, dIn: -0.6,
    surfaceAt: net.surfaceAt, capAt: () => 10,
    roadDist: (x, z) => { let d = 1e9; for (const s of parSegs) d = Math.min(d, sdSeg(x, z, s)); return d; },
  };
  const R = buildLakeRibbon(T.LAKE_POLY, { ...lakeDeps, kerb: LAKE_KERB });
  const join = lakeCornerConnectors(T.LAKE_POLY, R.geo, net.tiles, { lakeSD: T.lakeSD, groundHeightNoDeck: T.groundHeightNoDeck, LAND_H });
  let joinBackfaces = 0;
  for (let k = 0; k < join.index.length; k += 3) {
    const a = join.index[k] * 3, b = join.index[k + 1] * 3, c = join.index[k + 2] * 3;
    const up = (join.position[b + 2] - join.position[a + 2]) * (join.position[c] - join.position[a]) -
      (join.position[b] - join.position[a]) * (join.position[c + 2] - join.position[a + 2]);
    if (up <= 0) joinBackfaces++;
  }
  const roadCheck = buildLakeRibbon(T.LAKE_POLY, { ...lakeDeps, kerb: Math.max(0, LAKE_KERB) });
  const tLake = performance.now() - ta;
  const G = grid(-1215, -340, 140, 410);
  const { sw, road, swY } = rastNet(G);
  const cnt = new Uint8Array(G.NX * G.NZ), yTop = new Float32Array(G.NX * G.NZ);
  rastMesh(G, R.geo, cnt, yTop);
  const joinCnt = new Uint8Array(G.NX * G.NZ), joinY = new Float32Array(G.NX * G.NZ);
  rastMesh(G, join, joinCnt, joinY);
  const roadCnt = new Uint8Array(G.NX * G.NZ), roadY = new Float32Array(G.NX * G.NZ);
  rastMesh(G, roadCheck.geo, roadCnt, roadY);
  let gap = 0, water = 0, onRoad = 0, self = 0, overSw = 0, holeSw = 0, coplanar = 0, low = 0, cornerRemaining = 0, joinRoad = 0, yMin = Infinity, swOnly = {}; const gapCells = {}, roadCells = {}, selfCells = {}, holeCells = {}, lowCells = {}, cornerGapCells = {};
  const tally = (o, x, z) => { const k = Math.round(x / 5) * 5 + ',' + Math.round(z / 5) * 5; o[k] = (o[k] || 0) + 1; };
  for (let j = 0; j < G.NZ; j++) for (let i = 0; i < G.NX; i++) {
    const ix = j * G.NX + i, x = G.cx(i), z = G.cz(j), sd = T.lakeSD(x, z);
    if (cnt[ix] > 1) { self++; tally(selfCells, x, z); }
    if (cnt[ix] && sd < -0.65) water++;
    if (roadCnt[ix] && road[ix]) { onRoad++; tally(roadCells, x, z); }
    if (cnt[ix] && sw[ix]) { overSw++; yMin = Math.min(yMin, yTop[ix] - swY[ix]); }
    if (cnt[ix] && sw[ix] && Math.abs(yTop[ix] - swY[ix]) < 0.005) coplanar++;
    if (cnt[ix] && sd > 0.3 && sd < 9.5 && yTop[ix] < lakeDeps.y - 0.021) { low++; tally(lowCells, x, z); }
    if (joinCnt[ix] && road[ix]) joinRoad++;
    if (!cnt[ix] && sw[ix] && sd < 25) swOnly[sw[ix] - 1] = (swOnly[sw[ix] - 1] || 0) + 1;
    if (!cnt[ix] && sw[ix] && sd > 0.3 && sd < 9.5) { holeSw++; tally(holeCells, x, z); }
    if (!cnt[ix] && !sw[ix] && !road[ix] && sd >= 9 && sd < 25 &&
      [[-1187, 365], [-1185, 296], [-383, 224], [-398, 169]].some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 28)) {
      tally(cornerGapCells, x, z); if (!joinCnt[ix]) cornerRemaining++;
    }
    // Chỉ kiểm khe trong dải 10 m; đất/quảng trường ngoài bó vỉa mới là vùng khác.
    if (!cnt[ix] && !sw[ix] && !road[ix] && sd >= 0 && sd < 10 && Math.abs(T.groundHeightNoDeck(x, z) - LAND_H) < 0.4) {
      gap++; const k = Math.round(x / 5) * 5 + ',' + Math.round(z / 5) * 5; gapCells[k] = (gapCells[k] || 0) + 1;
    }
  }
  const dj = []; for (let i = 0; i < R.dOut.length; i++) { const a = R.dOut[i], b = R.dOut[(i + 1) % R.dOut.length]; if (Math.abs(a - b) > 0.6) dj.push(i); }
  report.lake = {
    ms: Math.round(tLake), frames: R.F.length, fans: new Set(R.F.filter((f) => f.fan >= 0).map((f) => f.fan)).size, tris: R.geo.tris, kerbOverhangM: -LAKE_KERB,
    kerbBandFrames: R.kerbBand.filter(Boolean).length,
    loops: R.geo.loopsO + R.geo.loopsI, outer: [+Math.min(...R.dOut).toFixed(2), +Math.max(...R.dOut).toFixed(2)], outerJumps06: dj.length,
    gapM2: m2(gap, G), waterM2: m2(water, G), onRoadM2: m2(onRoad, G), selfM2: m2(self, G), overSidewalkM2: m2(overSw, G), holeSidewalkM2: m2(holeSw, G), coplanarOverlapM2: m2(coplanar, G), lowPatchM2: m2(low, G), cornerJoin: join.stats, cornerJoinDeltaToSidewalk: join.position.length ? +(join.position[1] - LAND_H - SIDEWALK_TOP).toFixed(3) : null, cornerRemainingM2: m2(cornerRemaining, G), cornerJoinRoadM2: m2(joinRoad, G), cornerJoinBackfaces: joinBackfaces,
    yAboveSidewalkMin: +yMin.toFixed(3),
    uJumpPerM: uJump(R.geo), uvAxis: uvAxisError(R.geo),
    uncoveredSidewalkM2ByLayer_sd25: Object.fromEntries(Object.entries(swOnly).map(([k, v]) => [k, m2(v, G)])),
    gapTop: top(gapCells, G), roadTop: top(roadCells, G), selfTop: top(selfCells, G), holeTop: top(holeCells, G), lowTop: top(lowCells, G), cornerGapTop: top(cornerGapCells, G),
    junctionCornerTrisByLayer_30m: cornerLayers(G, (x, z) => { const d = T.lakeSD(x, z); return d > 0 && d < 30; }),
  };
}

// ================= SÔNG =================
{
  const meshes = [], dbg = {}, dbg0 = {};
  const deps = (debug, extra = {}) => ({
    WATER, waterSD: T.waterSD, roads: T.ROADS_DT.map((r, i) => (T.ELEVATED_RI.has(i) ? { c: r.c, pts: [] } : r)), LAND_H, R: 1600 + 40,
    hw: (x) => roadHW(x), sw: (x) => sidewalkW(x), keClear: (x) => Math.max(7, roadHW(x) + sidewalkW(x) + 2.5),
    roadSurfaceAt: net.surfaceAt, lampGlow: null, addCollider: () => {}, panoCams: PANO_CAM, deckAt: null, waterY: T.waterLevelAt,
    paveMat: new THREE.MeshBasicMaterial(), debug, ...extra,
  });
  const scene = { add: (m) => meshes.push(m) };
  const rb = buildRiverbanks(scene, deps(dbg));
  buildRiverbanks({ add: () => {} }, deps(dbg0, { noHysteresis: true }));
  const pm = meshes.find((m) => m.name === 'riverbank_promenade');
  const G = grid(-1235, -370, -150, 170);
  const { sw, road } = rastNet(G);
  const cnt = new Uint8Array(G.NX * G.NZ), yTop = new Float32Array(G.NX * G.NZ);
  const ga = pm.geometry.attributes;
  rastMesh(G, { position: ga.position.array, normal: ga.normal.array, index: pm.geometry.index.array }, cnt, yTop);
  // mẫu bờ (debug.modes) → lưới 4 m: mode của mẫu gần nhất
  const near = dbg.modes.filter((s) => s.x > -1240 && s.x < -360 && s.z > -160 && s.z < 180);
  const SG = new Map(), key = (x, z) => Math.floor(x / 4) * 100003 + Math.floor(z / 4);
  for (const s of near) { const k = key(s.x, s.z); let a = SG.get(k); if (!a) SG.set(k, a = []); a.push(s); }
  const nearest = (x, z) => { let b = null, bd = 1e9; for (let di = -4; di <= 4; di++) for (let dj = -4; dj <= 4; dj++) { const a = SG.get(key(x + di * 4, z + dj * 4)); if (a) for (const s of a) { const d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < bd) { bd = d; b = s; } } } return b; };
  let gap = 0, water = 0, onRoad = 0, self = 0; const gapCells = {}, selfCells = {}, roadCells = {};
  const tally = (o, x, z) => { const k = Math.round(x / 5) * 5 + ',' + Math.round(z / 5) * 5; o[k] = (o[k] || 0) + 1; };
  for (let j = 0; j < G.NZ; j++) for (let i = 0; i < G.NX; i++) {
    const ix = j * G.NX + i, x = G.cx(i), z = G.cz(j);
    if (cnt[ix] > 1) { self++; tally(selfCells, x, z); }
    if (!cnt[ix] && !road[ix] && !sw[ix]) {
      const wsd = T.waterSD(x, z); if (wsd < 0.7 || wsd > 9) continue;
      const s = nearest(x, z); if (!s || s.mode !== 'prom' || s.gapW > 6) continue;   // chỉ dải dạo (khe ≤ 6: phải lát kín tới vỉa hè)
      gap++; const k = Math.round(x / 5) * 5 + ',' + Math.round(z / 5) * 5; gapCells[k] = (gapCells[k] || 0) + 1;
    } else if (cnt[ix]) {
      if (T.waterSD(x, z) < 0.3) water++;
      if (road[ix]) { onRoad++; tally(roadCells, x, z); }
    }
  }
  const sum = (arr, f) => arr.reduce((a, s) => a + (f(s) ? s.L : 0), 0);
  const ri82 = near.filter((s) => s.ri === 82);
  // so sánh phân loại toàn TP (có trễ ↔ ngưỡng cũ 7 m từng mẫu)
  const changed = []; let cur = null;
  dbg.modes.forEach((s, k) => {
    const o = dbg0.modes[k];
    if (s.mode !== o.mode) { if (cur && Math.hypot(s.x - cur.x1, s.z - cur.z1) < 3) { cur.x1 = s.x; cur.z1 = s.z; cur.m += s.L; } else changed.push(cur = { from: o.mode, to: s.mode, ri: s.ri, x0: s.x, z0: s.z, x1: s.x, z1: s.z, m: s.L, poly: s.poly }); }
    else cur = null;
  });
  report.river = {
    stats: rb.stats, uJumpPerM: uJump({ position: ga.position.array, normal: ga.normal.array, uv: ga.uv.array, index: pm.geometry.index.array }), gapM2_prom: m2(gap, G), waterM2: m2(water, G), onRoadM2: m2(onRoad, G), selfM2: m2(self, G),
    ri82: { promM: Math.round(sum(ri82, (s) => s.mode === 'prom')), wildM: Math.round(sum(ri82, (s) => s.mode === 'wild' && !s.bridge)), bridgeM: Math.round(sum(ri82, (s) => s.bridge)) },
    gapTop: top(gapCells, G), selfTop: top(selfCells, G), roadTop: top(roadCells, G),
    modeChangesCity: changed.filter((c) => c.m >= 4).map((c) => `${c.from}→${c.to} ri${c.ri} (${c.x0.toFixed(0)},${c.z0.toFixed(0)})→(${c.x1.toFixed(0)},${c.z1.toFixed(0)}) ${c.m.toFixed(0)}m ${c.poly}`),
  };
}
console.log(JSON.stringify(report, null, 1));
if (arg('--json')) fs.writeFileSync(arg('--json'), JSON.stringify(report, null, 1));
if (process.argv.includes('--strict')) {
  const L = report.lake, Rv = report.river, bad = [];
  if (L.outer[0] < 9.7 || L.outer[1] > 10.3) bad.push('lake width ' + L.outer.join('..'));
  if (L.kerbBandFrames < 800) bad.push('lake road-edge alignment ' + L.kerbBandFrames);
  if (L.gapM2 > 2) bad.push('lake gap ' + L.gapM2);
  if (L.waterM2 > 1) bad.push('lake water ' + L.waterM2);
  if (L.onRoadM2 > 1) bad.push('lake onRoad ' + L.onRoadM2);
  if (L.selfM2 > 1) bad.push('lake self ' + L.selfM2);
  if (L.yAboveSidewalkMin < -0.002) bad.push('lake y ' + L.yAboveSidewalkMin);
  if (L.uJumpPerM > 20) bad.push('lake uv jump ' + L.uJumpPerM);
  if (L.uvAxis.maxDeg > 1) bad.push('lake tile rotation ' + L.uvAxis.maxDeg);
  if (L.holeSidewalkM2 > 0.5) bad.push('lake uncovered sidewalk ' + L.holeSidewalkM2);
  if (L.coplanarOverlapM2 > 0.5) bad.push('lake coplanar overlap ' + L.coplanarOverlapM2);
  if (L.lowPatchM2 > 0.5) bad.push('lake low patch ' + L.lowPatchM2);
  if (L.cornerJoinRoadM2 > 0.5) bad.push('lake corner join on road ' + L.cornerJoinRoadM2);
  if (L.cornerJoinBackfaces) bad.push('lake corner join backfaces ' + L.cornerJoinBackfaces);
  if (L.cornerJoinDeltaToSidewalk == null || L.cornerJoinDeltaToSidewalk < -0.01 || L.cornerJoinDeltaToSidewalk > 0.001) bad.push('lake corner join height ' + L.cornerJoinDeltaToSidewalk);
  if (Rv.uJumpPerM > 20) bad.push('river uv jump ' + Rv.uJumpPerM);
  if (Rv.ri82.wildM > 0) bad.push('ri82 wild ' + Rv.ri82.wildM);
  if (Rv.selfM2 > 1) bad.push('river self ' + Rv.selfM2);
  if (Rv.onRoadM2 > 1) bad.push('river onRoad ' + Rv.onRoadM2);
  if (bad.length) { console.error('FAIL', bad.join('; ')); process.exit(1); }
  console.log('PASS');
}
