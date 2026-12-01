// js/shared/footprints.js — CHỈ MÁY CHỦ (loại khỏi bản dựng trang: tools/pages_manifest.json "exclude"). Đợt 2 D2-10.
// Chỉ mục 2D footprint nhà thật (RB) + địa danh (LM_POLY, LM_PARTS) trong lưới ô 32 m, để dời người kẹt trong nhà ra
// điểm gần nhất còn đứng được (§2.5). Thuần ESM, không three/DOM; dữ liệu giải mã MỘT lần cho cả tiến trình.
import { RB_B64 } from '../buildings_real.js';
import { decodeRB } from '../buildings_data.js';
import { LM_POLY, LM_PARTS } from '../landmark_polys.js';
import { SPAWNS } from './spawns.js';
import { inPlayDisc, landOk } from './move.js';
import { isWater } from '../terrain.js';

const CELL = 32;   // m — ô chỉ mục (bbox từng đa giác)
const FAR = 40;    // m — fp.dist trả Infinity khi không có gì trong khoảng này
// Đa giác địa danh KHÔNG phải khối nhà đặc:
//  - 'square' = quảng trường trước Nhà hát lớn (world.js claim 'plaza'; client không có chiều cao cho nó — js/footprints.js LM_H).
//  - đa giác CHỨA một điểm SPAWNS: SPAWNS là điểm đứng hợp lệ đã kiểm với nhà thật, nên đa giác đó là LÔ ĐẤT (sân/ngõ), còn
//    khối được vẽ nhỏ hơn — world.js lmSolidGLB dựng va chạm theo viền GLB, không theo LM_POLY (vd Bưu điện: way là cả lô,
//    GLB ~nửa lô; điểm xuất hiện buudien nằm trên vỉa hè trong lô, cách mép 1,4 m).
const pip = (P, x, z) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const xi = P[i][0], zi = P[i][1], xj = P[j][0], zj = P[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};
const SKIP = new Set(['square']);
for (const k in LM_POLY) if (!SKIP.has(k) && SPAWNS.some((s) => pip(LM_POLY[k], s.x, s.z))) SKIP.add(k);

let BASE = null, STAMP = 0;

// Nạp + chỉ mục hoá một lần: mảng đỉnh phẳng X/Z, [start, stop) mỗi đa giác, bbox, và lưới ô → danh sách đa giác.
function base() {
  if (BASE) return BASE;
  const D = decodeRB(RB_B64);
  let nPoly = D.nB, nVert = D.vStart[D.nB];
  for (const k in LM_POLY) if (!SKIP.has(k)) { nPoly++; nVert += LM_POLY[k].length; }
  for (const k in LM_PARTS) for (const part of LM_PARTS[k]) { nPoly++; nVert += part.pts.length; }
  const X = new Float32Array(nVert), Z = new Float32Array(nVert);
  const start = new Uint32Array(nPoly), stop = new Uint32Array(nPoly), bb = new Float32Array(nPoly * 4);
  let p = 0, o = 0;
  const put = (nx, nz, len) => {
    start[p] = o;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < len; i++) {
      const x = nx(i), z = nz(i);
      X[o] = x; Z[o++] = z;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    stop[p] = o;
    bb[p * 4] = x0; bb[p * 4 + 1] = z0; bb[p * 4 + 2] = x1; bb[p * 4 + 3] = z1;
    p++;
  };
  for (let b = 0; b < D.nB; b++) {
    const s = D.vStart[b], e = D.vStart[b + 1];
    put((i) => D.x[s + i], (i) => D.z[s + i], e - s);
  }
  for (const k in LM_POLY) if (!SKIP.has(k)) { const P = LM_POLY[k]; put((i) => P[i][0], (i) => P[i][1], P.length); }
  for (const k in LM_PARTS) for (const part of LM_PARTS[k]) { const P = part.pts; put((i) => P[i][0], (i) => P[i][1], P.length); }
  const grid = new Map();
  for (let q = 0; q < nPoly; q++) {
    const i0 = Math.floor(bb[q * 4] / CELL), i1 = Math.floor(bb[q * 4 + 2] / CELL);
    const j0 = Math.floor(bb[q * 4 + 1] / CELL), j1 = Math.floor(bb[q * 4 + 3] / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const key = (i + 4096) * 8192 + (j + 4096);
      let a = grid.get(key);
      if (!a) grid.set(key, a = []);
      a.push(q);
    }
  }
  BASE = { X, Z, start, stop, bb, nPoly, grid, seen: new Int32Array(nPoly) };
  return BASE;
}

// Khoảng cách bình phương từ (x, z) tới đoạn (ax, az)-(bx, bz) — cùng công thức js/shared/move.js segDist.
function segD2(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
  let t = L2 ? ((x - ax) * dx + (z - az) * dz) / L2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = x - (ax + dx * t), ez = z - (az + dz * t);
  return ex * ex + ez * ez;
}

export function createFootprints() {
  const { X, Z, start, stop, bb, nPoly, grid, seen } = base();

  const bboxD = (q, x, z) => {
    const dx = x < bb[q * 4] ? bb[q * 4] - x : x > bb[q * 4 + 2] ? x - bb[q * 4 + 2] : 0;
    const dz = z < bb[q * 4 + 1] ? bb[q * 4 + 1] - z : z > bb[q * 4 + 3] ? z - bb[q * 4 + 3] : 0;
    return Math.sqrt(dx * dx + dz * dz);
  };
  // Khoảng cách tới đa giác q: 0 khi Ở TRONG, else cạnh gần nhất. Tia ngang để biết trong/ngoài (cùng luật js/footprints.js).
  const polyDist = (q, x, z) => {
    const s = start[q], e = stop[q];
    let inside = false, d2 = Infinity;
    for (let i = s, j = e - 1; i < e; j = i++) {
      const xi = X[i], zi = Z[i], xj = X[j], zj = Z[j];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
      const d = segD2(x, z, xi, zi, xj, zj);
      if (d < d2) d2 = d;
    }
    return inside ? 0 : Math.sqrt(d2);
  };
  // Các đa giác có bbox giao hình vuông (x±r, z±r) → gọi fn(q); mỗi đa giác đúng MỘT lần cho mỗi lượt quét (seen).
  const scan = (x, z, r, fn) => {
    const st = ++STAMP;
    const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL);
    const j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const a = grid.get((i + 4096) * 8192 + (j + 4096));
      if (!a) continue;
      for (let k = 0; k < a.length; k++) {
        const q = a[k];
        if (seen[q] === st) continue;
        seen[q] = st;
        fn(q);
      }
    }
  };

  // dist: quét bbox trước (cận dưới) rồi chỉ tính chính xác đa giác có bbox gần hơn ứng viên tốt nhất.
  function dist(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return Infinity;
    let lb = Infinity, pick = -1;
    scan(x, z, FAR, (q) => { const d = bboxD(q, x, z); if (d < lb) { lb = d; pick = q; } });
    if (pick < 0 || lb > FAR) return Infinity;
    let best = polyDist(pick, x, z);
    if (best === 0) return 0;
    scan(x, z, FAR, (q) => {
      if (q === pick || bboxD(q, x, z) >= best) return;
      const d = polyDist(q, x, z);
      if (d < best) best = d;
    });
    return best <= FAR ? best : Infinity;
  }

  // free: chỉ cần biết có footprint nào trong `clear` mét không (dist > clear) — quét đúng vùng nhỏ đó.
  function free(x, z, clear = 1) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    const c = clear == null ? 1 : clear;
    if (!(c >= 0)) return true;
    let ok = true;
    scan(x, z, c, (q) => { if (ok && bboxD(q, x, z) <= c && polyDist(q, x, z) <= c) ok = false; });
    return ok;
  }

  return { dist, free, cell: CELL, count: nPoly };
}

// Điểm dùng được để XUẤT HIỆN: trong đĩa chơi (chừa 5 m), đứng được trên đất/sàn, không có nước quanh 2 m,
// và cách mọi footprint > clear mét (§2.5). clear chỉ để relocate giữ thêm 5 cm chống làm tròn toạ độ 2 số lẻ.
export function spawnPointFree(fp, x, z, clear = 1) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (!inPlayDisc(x, z, -5) || !fp.free(x, z, clear)) return false;   // footprint trước: trong nhà thì khỏi hỏi đất/nước
  if (!landOk(x, z)) return false;
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    if (isWater(x + 2 * Math.cos(a), z + 2 * Math.sin(a))) return false;
  }
  return true;
}

// Điểm gần (x, z) nhất thoả spawnPointFree: dò vòng xoắn bước 2 m (vòng bán kính nhỏ trước → gần nhất trước),
// tối đa `radius` mét; không có → null. RELOCATE_RADIUS_M=0 → người gọi không dời (xem game/spawn.js).
export function relocate(fp, x, z, radius = 60) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  if (spawnPointFree(fp, x, z)) return { x, z };            // đã đứng được → chính nó (khoảng cách 0)
  const R = Math.floor(radius);
  if (!(R >= 2)) return null;
  // Tìm với 1,05 m (không phải 1 m) để toạ độ làm tròn 2 số lẻ ở spawnHint vẫn ra ngoài footprint > 1 m.
  const ok = (px, pz) => spawnPointFree(fp, px, pz, 1.05);
  for (let r = 2; r <= R; r += 2) {
    const n = Math.max(8, Math.ceil((Math.PI * r)));   // ~2 m cung giữa hai mẫu
    for (let k = 0; k < n; k++) {
      const a = (k * 2 * Math.PI) / n;
      const px = x + r * Math.cos(a), pz = z + r * Math.sin(a);
      if (ok(px, pz)) return { x: px, z: pz };
    }
  }
  return null;
}
