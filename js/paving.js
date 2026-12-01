// paving.js — DẢI LÁT LIỀN ven mép nước (sửa 21/10/2026 "vỉa hè hồ Tam Bạc lệch màu, góc bo hỏng, bờ sông chưa chuẩn").
// THUẦN JS (không import three) → node kiểm được (tools/paving_check.mjs).
//
// Vì sao: kè hồ Tam Bạc từng lát bằng HỘP 2,75 m vuông góc TỪNG CẠNH polygon (655 hộp, lệch cao 0/5/10 mm theo cạnh, texture
// canvas riêng) + "đĩa bo góc" tròn r 3,6 m; dải dạo bờ sông lát QUAD mỗi mẫu 2 m (texture ca-rô thứ 3, sẫm, ô vuông). Hậu quả
// (đo tambac/research.md): z-fight 6.434 m² với vỉa hè roadnet cùng cao 2,25; NÊM HỞ ngoài mọi khúc lồi (≈ rộng·sin góc rẽ,
// 302 m² quanh hồ); đĩa chồm ra mặt nước 1-1,4 m ngoài lan can; mép ngoài răng cưa; 3-4 màu "ca-rô" cho cùng một loại gạch.
//
// Ở đây: MỘT dải liền dọc đa tuyến mép nước —
//  • khung tại mỗi điểm (lấy mẫu lại ≤ step m, GIỮ đỉnh gốc): khúc LÕM/thẳng → vát góc theo phân giác (hệ số 1/cos(θ/2), chặn 2
//    như Run của riverbank.js); khúc LỒI (đất ở phía ngoài khúc cua) rẽ > fanMinDeg → QUẠT bo tròn: các khung cùng điểm neo,
//    pháp tuyến quay dần n_trước → n_sau (bước ≤ fanStepDeg), mép trong dùng chung điểm vát ⇒ mép ngoài là CUNG TRÒN thật,
//    không nêm hở, không đĩa;
//  • mép ngoài do người gọi đo (đi theo pháp tuyến tới mép NHỰA thật qua roadNet.surfaceAt − 0,24 viên bó vỉa) → làm mượt
//    (trung vị 5 chỉ để BỎ gai lên, rồi bao dưới dốc ≤ 0,25 m/m — không bao giờ lấn lòng đường) → gỡ "đuôi én" (mép ngoài tự
//    cắt ở khúc lõm khi bề rộng > bán kính cong);
//  • phát hình học theo HỢP ĐỒNG ĐỈNH roadnet/roadtex (position, normal, uv, aSurf, aZeb) ⇒ dùng material roadnet.
//    Lớp hồ KE_HO chiếu UV phẳng theo trục thế giới từng bờ, kể cả quạt góc; dải đá 30 cm ở ranh phố hạ tới
//    6 mm trên SIDEWALK_TOP để không đồng phẳng với mesh roadnet. Dải sông giữ UV dọc mép nước và lớp CARO cũ.
//  • một độ cao duy nhất y (người gọi: mặt vỉa hè + 2 cm — đè vỉa hè roadnet bên dưới, không z-fight), mặt đứng mép trong /
//    mép ngoài (bê tông, lớp CURB, cờ FACE) xuống yBot.
import { RL, MK } from './roadnet.js';
import { SIDEWALK_TOP } from './xsection.js';

const D2R = Math.PI / 180;

// ---------- khung ----------
// pts: [[x,z],…] đa tuyến mép nước; closed: vòng kín; side: +1/−1 chọn pháp tuyến "đất" = side·(−tz, tx).
// Trả mảng khung { x, z (điểm neo trên mép), mx, mz (hướng lệch — vát: phân giác × hệ số; thường: pháp tuyến), ix, iz (hướng
// lệch MÉP TRONG — quạt: phân giác vát chung), s (độ dài cung dọc mép), fan (id quạt hoặc −1), phi, th (góc quạt) }.
export function ribbonFrames(pts, { closed = false, side = 1, step = 2, fanMinDeg = 3, fanStepDeg = 7.5 } = {}) {
  // lấy mẫu lại (giữ đỉnh gốc)
  const Q = [];
  const n0 = pts.length, ne = closed ? n0 : n0 - 1;
  for (let e = 0; e < ne; e++) {
    const a = pts[e], b = pts[(e + 1) % n0], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-3) continue;
    const k = Math.max(1, Math.ceil(L / step - 1e-6));
    for (let i = 0; i < k; i++) Q.push([a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k]);
  }
  if (!closed) Q.push(pts[n0 - 1]);
  const m = Q.length;
  const T = [];   // tiếp tuyến đoạn i → i+1
  for (let i = 0; i < (closed ? m : m - 1); i++) {
    const a = Q[i], b = Q[(i + 1) % m], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    T.push([(b[0] - a[0]) / L, (b[1] - a[1]) / L, L]);
  }
  const N = (t) => [-t[1] * side, t[0] * side];
  const F = [];
  let s = 0, fanId = 0;
  for (let i = 0; i < m; i++) {
    if (i > 0) s += T[(i - 1 + T.length) % T.length][2];
    const [x, z] = Q[i];
    const tp = closed || i > 0 ? T[(i - 1 + T.length) % T.length] : null, tn = closed || i < m - 1 ? T[i % T.length] : null;
    if (!tp || !tn) { const n = N(tp || tn); F.push({ x, z, mx: n[0], mz: n[1], ix: n[0], iz: n[1], s, fan: -1 }); continue; }
    const np = N(tp), nn = N(tn);
    const c = Math.max(-1, Math.min(1, np[0] * nn[0] + np[1] * nn[1])), th = Math.acos(c);
    let bx = np[0] + nn[0], bz = np[1] + nn[1]; const bl = Math.hypot(bx, bz);
    if (bl < 1e-6) { bx = np[0]; bz = np[1]; } else { bx /= bl; bz /= bl; }
    const sc = 1 / Math.max(0.5, Math.cos(th / 2));
    const convex = tn[0] * np[0] + tn[1] * np[1] < -1e-9;   // đoạn sau rẽ VỀ phía nước ⇒ phía đất là ngoài khúc cua
    if (convex && th > fanMinDeg * D2R) {
      const K = Math.max(2, Math.ceil(th / (fanStepDeg * D2R)));
      const sg = np[0] * nn[1] - np[1] * nn[0] >= 0 ? 1 : -1;   // chiều quay np → nn
      for (let k = 0; k <= K; k++) {
        const ph = th * k / K, cs = Math.cos(ph * sg), sn = Math.sin(ph * sg);
        F.push({ x, z, mx: np[0] * cs - np[1] * sn, mz: np[0] * sn + np[1] * cs, ix: bx * sc, iz: bz * sc, s, fan: fanId, phi: ph, th });
      }
      fanId++;
    } else F.push({ x, z, mx: bx * sc, mz: bz * sc, ix: bx * sc, iz: bz * sc, s, fan: -1 });
  }
  F.closed = closed; F.len = s + (closed ? T[T.length - 1][2] : 0);
  return F;
}

// ---------- đo mép ngoài: đi theo hướng khung tới mép NHỰA (lòng đường/nút giao) ----------
// surfaceAt(x,z): độ cao mặt đường so với nền (0 ngoài đường, ~0,11-0,13 lòng, 0,25 vỉa hè) — roadnet.surfaceAt.
// stop(x,z): true = hết đất lát được (nước, dốc…). Trả { d (m theo pháp tuyến), hit: 'road'|'stop'|null }.
export function marchToKerb(F, { surfaceAt, stop, t0 = 0.6, cap = 16, step = 0.5, kerb = 0.24 }) {
  // đi quá cap thêm 1 viên bó vỉa + 1 bước: nhựa ngay sau cap vẫn phải thấy (không thì lát tới cap = đè bó vỉa/nhựa)
  const ml = Math.hypot(F.mx, F.mz) || 1, ux = F.mx / ml, uz = F.mz / ml, tMax = (cap + kerb) * ml + step;
  const isRoad = (t) => { const v = surfaceAt(F.x + ux * t, F.z + uz * t); return v > 0.05 && v < 0.2; };
  let prev = t0;
  for (let t = t0; t <= tMax + 1e-6; t += step) {
    const x = F.x + ux * t, z = F.z + uz * t;
    if (stop && stop(x, z)) return { d: Math.min(cap, Math.max(0, prev) / ml), hit: 'stop' };
    if (isRoad(t)) {
      let lo = prev, hi = t;
      for (let k = 0; k < 7; k++) { const mid = (lo + hi) / 2; if (isRoad(mid)) hi = mid; else lo = mid; }
      return { d: Math.min(cap, Math.max(0, lo - kerb * ml) / ml), hit: 'road' };
    }
    prev = t;
  }
  return { d: cap, hit: null };
}

// ---------- làm mượt mép ngoài ----------
// d: mảng bề rộng thô theo khung. (1) trung vị 5 CHỈ để hạ gai lên (min với thô — chỗ lõm thật như góc bo nút giao giữ nguyên,
// không lấn nhựa); (2) bao dưới dốc ≤ slope m/m theo khoảng cách mép ngoài giữa 2 khung (2 lượt xuôi/ngược; vòng kín: 2 vòng).
export function smoothOuter(F, d, { slope = 0.25, median = true } = {}) {
  const n = d.length, closed = !!F.closed, out = d.slice();
  if (median && n >= 5) {
    for (let i = 0; i < n; i++) {
      const w = [];
      for (let k = -2; k <= 2; k++) { let j = i + k; if (closed) j = (j + n) % n; else j = Math.max(0, Math.min(n - 1, j)); w.push(d[j]); }
      w.sort((a, b) => a - b); out[i] = Math.min(d[i], w[2]);
    }
  }
  const gap = (i, j) => { const a = F[i], b = F[j]; return Math.max(0.05, Math.hypot(b.x + b.mx * out[j] - a.x - a.mx * out[i], b.z + b.mz * out[j] - a.z - a.mz * out[i])); };
  for (let pass = 0; pass < (closed ? 2 : 1); pass++) {
    for (let i = 1; i < n + (closed ? 1 : 0); i++) { const a = (i - 1) % n, b = i % n; out[b] = Math.min(out[b], out[a] + slope * gap(a, b)); }
    for (let i = n - 2 + (closed ? 1 : 0); i >= 0; i--) { const a = (i + 1) % n, b = i; out[b] = Math.min(out[b], out[a] + slope * gap(a, b)); }
  }
  return out;
}

// gỡ "đuôi én": đa tuyến P (mảng [x,z], sửa tại chỗ) tự cắt trong cửa sổ W đoạn → các điểm giữa 2 đoạn cắt nhau dồn về giao điểm
function clipLoops(P, closed, W = 24) {
  const n = P.length; let fixed = 0;
  const inter = (a, b, c, d) => {
    const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1], den = rx * sz - rz * sx;
    if (Math.abs(den) < 1e-12) return null;
    const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den;
    return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6 ? [a[0] + rx * t, a[1] + rz * t] : null;
  };
  const lim = closed ? n : n - 1;
  for (let i = 0; i < lim; i++) {
    const a = P[i], b = P[(i + 1) % n];
    for (let k = Math.min(W, lim - 1); k >= 2; k--) {
      if (!closed && i + k >= lim) continue;
      const c = P[(i + k) % n], d = P[(i + k + 1) % n], X = inter(a, b, c, d);
      if (!X) continue;
      for (let j = 1; j <= k; j++) { const p = P[(i + j) % n]; p[0] = X[0]; p[1] = X[1]; }
      fixed += k; i += k - 1; break;
    }
  }
  return fixed;
}

// ---------- phát hình học ----------
// F: khung, dIn: lệch mép trong (số), dOut: mảng lệch mép ngoài; y mặt trên; yBot đáy mặt đứng; faceIn/faceOut: có mặt đứng.
// Trả { position, normal, uv, aSurf, aZeb, index (typed), tris, outer: [[x,z]] mép ngoài, inner: [[x,z]] mép trong }.
export const LAKE_KERB = -0.02;
// LAKEBANK1 (19/11/2026, trailer "góc bờ hồ Tam Bạc có vệt đất"): mặt đứng phía nước của dải lát hồ là TƯỜNG KÈ xuống tới
// LAKE_WALL_FOOT (dưới mặt nước y 0) thay vì dừng ở LAND_H − 0,05 — đất taluy sau tường bị water.js cắt (HARD_BANKS), nên
// nhìn từ bờ đối diện thấy đá kè liền tới mặt nước, không thấy khe hở. Không thêm tam giác (chỉ kéo dài quad có sẵn).
export const LAKE_WALL_FOOT = /[?&]lakebank=off/.test(globalThis.location?.search || '') ? null : -0.3;   // null ⇒ yBot cũ (QA A/B)
export function ribbonGeometry(F, dIn, dOut, { y, yBot, yBotIn = yBot, layer = RL.CARO_DO_XAM, kerbBand = null, outerFaceLayer = RL.CURB, outerFaceFlag = MK.BACK, faceIn = true, faceOut = true } = {}) {
  const n = F.length, closed = !!F.closed;
  const O = F.map((f, i) => [f.x + f.mx * dOut[i], f.z + f.mz * dOut[i]]);
  const I = F.map((f) => [f.x + f.ix * dIn, f.z + f.iz * dIn]);
  const loopsO = clipLoops(O, closed), loopsI = clipLoops(I, closed);
  const P = [], Nn = [], U = [], S = [], Z = [], X = [];
  let vc = 0;
  const vert = (x, yy, z, nrm, u, v, surf) => {
    P.push(x, yy, z); Nn.push(nrm[0], nrm[1], nrm[2]); U.push(u, v); S.push(surf[0], surf[1], surf[2], surf[3]); Z.push(-1e4, 1e4);
    return vc++;
  };
  const tri = (a, b, c, nrm) => {   // a,b,c = chỉ số đỉnh; đảo nếu pháp tuyến hình học ngược nrm
    const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
    const ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az, vx = P[c * 3] - ax, vy = P[c * 3 + 1] - ay, vz = P[c * 3 + 2] - az;
    const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx;
    if (gx * gx + gy * gy + gz * gz < 1e-10) return;
    if (gx * nrm[0] + gy * nrm[1] + gz * nrm[2] >= 0) X.push(a, b, c); else X.push(a, c, b);
  };
  const UP = [0, 1, 0];
  // The lake/road boundary has a granite strip even where the 10 m limit meets
  // a roadnet corner rather than an asphalt kerb.
  const top = (i, v) => [layer, 0, 0, layer === RL.KE_HO ? Math.max(0, dOut[i] - v) : kerbBand && kerbBand[i] ? Math.max(0, dOut[i] - v) : 99];
  const segs = closed ? n : n - 1;
  // A 30 cm transition approaches SIDEWALK_TOP at exposed street corners.
  // The final 6 mm lip avoids coplanar overlap with the underlying roadnet.
  const B = O.map((p, i) => {
    const w = Math.hypot(p[0] - I[i][0], p[1] - I[i][1]);
    const t = Math.min(0.5, 0.30 / Math.max(w, 1e-6));
    return [p[0] + (I[i][0] - p[0]) * t, p[1] + (I[i][1] - p[1]) * t];
  });
  const outerY = (i) => kerbBand && !kerbBand[i] && layer === RL.KE_HO ? y - 0.014 : y;
  // Cartesian world projection, one fixed axis for each shore. In particular
  // fan triangles no longer map their outer arc to polar U and bend the slabs.
  const basis = (a, b) => Math.abs(a.mx + b.mx) < Math.abs(a.mz + b.mz) ? 0 : 1;
  const uvAt = (p, axis) => axis ? [p[1], p[0]] : [p[0], p[1]];
  const tile = (p, yy, i, v, axis) => {
    const uv = layer === RL.KE_HO ? uvAt(p, axis) : [F[i].s, v];
    return vert(p[0], yy, p[1], UP, uv[0], uv[1], top(i, v));
  };
  const emitTop = (pa, pb, pc, ia, ib, ic, va, vb, vc0, axis, ya = y, yb = y, yc = y) => {
    tri(tile(pa, ya, ia, va, axis), tile(pb, yb, ib, vb, axis), tile(pc, yc, ic, vc0, axis), UP);
  };
  for (let k = 0; k < segs; k++) {
    const i = k, j = (k + 1) % n, a = F[i], b = F[j], axis = basis(a, b);
    if (layer !== RL.KE_HO) {
      // Preserve the river promenade's existing texture and triangle budget.
      if (a.fan >= 0 && a.fan === b.fan) {
        const um = a.s, pm = a.th / 2;
        const c = vert(I[i][0], y, I[i][1], UP, um, dIn, top(i, dIn));
        const p = vert(O[i][0], y, O[i][1], UP, um + dOut[i] * (a.phi - pm), dOut[i], top(i, dOut[i]));
        const q = vert(O[j][0], y, O[j][1], UP, um + dOut[j] * (b.phi - pm), dOut[j], top(j, dOut[j]));
        tri(c, p, q, UP);
      } else {
        const u1 = closed && j === 0 ? F.len : b.s;
        const i0 = vert(I[i][0], y, I[i][1], UP, a.s, dIn, top(i, dIn));
        const o0 = vert(O[i][0], y, O[i][1], UP, a.s, dOut[i], top(i, dOut[i]));
        const o1 = vert(O[j][0], y, O[j][1], UP, u1, dOut[j], top(j, dOut[j]));
        const i1 = vert(I[j][0], y, I[j][1], UP, u1, dIn, top(j, dIn));
        tri(i0, o0, o1, UP); tri(i0, o1, i1, UP);
      }
      continue;
    }
    if (a.fan >= 0 && a.fan === b.fan) {
      emitTop(I[i], B[i], B[j], i, i, j, dIn, dOut[i] - 0.3, dOut[j] - 0.3, axis);
      emitTop(B[i], O[i], O[j], i, i, j, dOut[i] - 0.3, dOut[i], dOut[j], axis, y, outerY(i), outerY(j));
      emitTop(B[i], O[j], B[j], i, j, j, dOut[i] - 0.3, dOut[j], dOut[j] - 0.3, axis, y, outerY(j), y);
      continue;
    }
    emitTop(I[i], B[i], B[j], i, i, j, dIn, dOut[i] - 0.3, dOut[j] - 0.3, axis);
    emitTop(I[i], B[j], I[j], i, j, j, dIn, dOut[j] - 0.3, dIn, axis);
    emitTop(B[i], O[i], O[j], i, i, j, dOut[i] - 0.3, dOut[i], dOut[j], axis, y, outerY(i), outerY(j));
    emitTop(B[i], O[j], B[j], i, j, j, dOut[i] - 0.3, dOut[j], dOut[j] - 0.3, axis, y, outerY(j), y);
  }
  // mặt đứng: quad dọc đa tuyến Q (mép), pháp tuyến ngang hướng ra ngoài dải (sgn: +1 = phía mx)
  const face = (Q, sgn, flag, faceLayer = RL.CURB) => {
    const surf = [faceLayer, MK.FACE | flag, 0, 0];
    for (let k = 0; k < segs; k++) {
      const i = k, j = (k + 1) % n, p = Q[i], q = Q[j];
      const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz); if (L < 0.02) continue;
      let nx = -dz / L, nz = dx / L; const fm = F[i].mx + F[j].mx, fz = F[i].mz + F[j].mz;
      if ((nx * fm + nz * fz) * sgn < 0) { nx = -nx; nz = -nz; }
      const yb = sgn < 0 ? yBotIn : yBot;   // LAKEBANK1: mặt đứng phía nước có thể xuống dưới mực nước (tường kè)
      const nrm = [nx, 0, nz], u0 = F[i].s, u1 = F[i].s + L, h = y - yb;
      const ty0 = sgn > 0 ? outerY(i) : y, ty1 = sgn > 0 ? outerY(j) : y;
      const a = vert(p[0], ty0, p[1], nrm, u0, h, surf), b = vert(q[0], ty1, q[1], nrm, u1, h, surf);
      const c = vert(q[0], yb, q[1], nrm, u1, 0, surf), d = vert(p[0], yb, p[1], nrm, u0, 0, surf);
      tri(a, b, c, nrm); tri(a, c, d, nrm);
    }
  };
  if (faceIn) face(I, -1, MK.BACK);
  if (faceOut) face(O, 1, outerFaceFlag, outerFaceLayer);
  return {
    position: new Float32Array(P), normal: new Float32Array(Nn), uv: new Float32Array(U), aSurf: new Float32Array(S), aZeb: new Float32Array(Z),
    index: P.length / 3 < 65536 ? new Uint16Array(X) : new Uint32Array(X), tris: X.length / 3, outer: O, inner: I, loopsO, loopsI,
  };
}

// ---------- KÈ HỒ TAM BẠC: dải lát + đường lan can ----------
// deps: { lakeSD, groundHeightNoDeck, surfaceAt, LAND_H, capAt(x,z) → bề rộng tối đa (m), roadDist(x,z) → m tới tim phố gần nhất
//         (chỉ khi không gặp nhựa: > 60 m ⇒ 5 m như bản cũ), y, yBot, dIn }
export function buildLakeRibbon(POLY, deps) {
  const { lakeSD, groundHeightNoDeck, surfaceAt, LAND_H, capAt, roadDist } = deps;
  const dIn = deps.dIn ?? -0.6;
  // pháp tuyến RA NGOÀI hồ: thử giữa cạnh đầu
  const [ax, az] = POLY[0], [bx, bz] = POLY[1], L = Math.hypot(bx - ax, bz - az);
  const side = lakeSD((ax + bx) / 2 - (bz - az) / L * 3, (az + bz) / 2 + (bx - ax) / L * 3) > 0 ? 1 : -1;
  const F = ribbonFrames(POLY, { closed: true, side, step: 2 });
  const land = (x, z) => Math.abs(groundHeightNoDeck(x, z) - LAND_H) <= 0.4;
  const hits = [];
  const raw = F.map((f, i) => {
    const cap = capAt(f.x, f.z);
    const r = marchToKerb(f, { surfaceAt, stop: (x, z) => !land(x, z) || lakeSD(x, z) < -0.3, cap, kerb: deps.kerb ?? 0.24 });
    hits[i] = r.hit;
    if (r.hit === 'road') return r.d;
    if (r.hit === 'stop') return r.d;
    return roadDist && roadDist(f.x + f.mx * 2, f.z + f.mz * 2) > 60 ? Math.min(5, cap) : cap;
  });
  const dOut = smoothOuter(F, raw, { slope: 0.25 }).map((v) => Math.max(v, Math.max(0.4, dIn + 0.6)));
  const kerbBand = dOut.map((d, i) => hits[i] === 'road' && raw[i] - d < 0.05);
  let geo = ribbonGeometry(F, dIn, dOut, { y: deps.y, yBot: deps.yBot, yBotIn: deps.yBotIn ?? LAKE_WALL_FOOT ?? deps.yBot, layer: RL.KE_HO, kerbBand, outerFaceLayer: RL.KE_HO, outerFaceFlag: 0, faceIn: true, faceOut: true });
  if (surfaceAt?.clipPaving) geo = surfaceAt.clipPaving(geo, { kerb: true }); // ROADCLEAR2: exact street boundary after the width estimate.
  // đường lan can (mép nước −0,1 m): mép trong của khung (quạt dồn về 1 điểm vát) — bỏ điểm trùng
  const rail = [];
  for (const f of F) {
    const p = [f.x + f.ix * -0.1, f.z + f.iz * -0.1, land(f.x + f.mx * 2, f.z + f.mz * 2)];
    const l = rail[rail.length - 1];
    if (l && Math.abs(l[0] - p[0]) + Math.abs(l[1] - p[1]) < 0.01) continue;
    rail.push(p);
  }
  return { F, raw, dOut, kerbBand, geo, rail, side };
}

// Fill only the small open polygons between the 10 m lake edge and roadnet's
// sidewalk at the four end corners. The fill uses the nearest street paving
// layer and sits 6 mm below its top, so partial raster cells remain hidden
// under existing meshes without coplanar faces.
export function lakeCornerConnectors(POLY, lakeGeo, tiles, { lakeSD, LAND_H }) {
  const west = POLY.filter(p => p[0] < Math.min(...POLY.map(q => q[0])) + 20);
  const east = POLY.filter(p => p[0] > Math.max(...POLY.map(q => q[0])) - 20);
  const corners = [west.reduce((a, b) => a[1] > b[1] ? a : b), west.reduce((a, b) => a[1] < b[1] ? a : b),
    east.reduce((a, b) => a[1] > b[1] ? a : b), east.reduce((a, b) => a[1] < b[1] ? a : b)];
  const C = 0.25, M = 240, R = M * C, Y = LAND_H + SIDEWALK_TOP - 0.006;
  const P = [], N = [], U = [], S = [], Z = [], IX = [], stats = [], footprints = [];
  const emit = (x0, x1, z0, z1, layer) => {
    const a = P.length / 3;
    for (const [x, z] of [[x0,z0],[x1,z0],[x1,z1],[x0,z1]]) {
      P.push(x, Y, z); N.push(0, 1, 0); U.push(x, z); S.push(layer, MK.WUV, 0, 99); Z.push(-1e4, 1e4);
    }
    IX.push(a, a + 2, a + 1, a, a + 3, a + 2);
  };
  for (const [cx, cz] of corners) {
    const x0 = Math.floor((cx - R / 2) / C) * C, z0 = Math.floor((cz - R / 2) / C) * C;
    const n = M * M, lake = new Uint8Array(n), sw = new Uint8Array(n), road = new Uint8Array(n);
    const layerAt = new Uint8Array(n);
    const raster = (g, mask, layer = false) => {
      if (!g) return;
      const p = g.position, nor = g.normal, idx = g.index, surf = g.aSurf;
      for (let k = 0; k < idx.length; k += 3) {
        const a = idx[k], b = idx[k + 1], c = idx[k + 2];
        if (nor[a * 3 + 1] < 0.9) continue;
        const ax = p[a * 3], az = p[a * 3 + 2], bx = p[b * 3], bz = p[b * 3 + 2], dx = p[c * 3], dz = p[c * 3 + 2];
        const i0 = Math.max(0, Math.floor((Math.min(ax, bx, dx) - x0) / C)), i1 = Math.min(M - 1, Math.ceil((Math.max(ax, bx, dx) - x0) / C));
        const j0 = Math.max(0, Math.floor((Math.min(az, bz, dz) - z0) / C)), j1 = Math.min(M - 1, Math.ceil((Math.max(az, bz, dz) - z0) / C));
        if (i0 > i1 || j0 > j1) continue;
        const e = (px, pz, ux, uz, vx, vz) => (vx - ux) * (pz - uz) - (vz - uz) * (px - ux);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const x = x0 + (i + 0.5) * C, z = z0 + (j + 0.5) * C;
          const w0 = e(x, z, ax, az, bx, bz), w1 = e(x, z, bx, bz, dx, dz), w2 = e(x, z, dx, dz, ax, az);
          if (!((w0 > 0 && w1 > 0 && w2 > 0) || (w0 < 0 && w1 < 0 && w2 < 0))) continue;
          const id = j * M + i; mask[id] = 1;
          if (layer) layerAt[id] = Math.round(surf[a * 4]);
        }
      }
    };
    raster(lakeGeo, lake);
    for (const [, t] of tiles) { raster(t.sidewalk, sw, true); raster(t.roads, road); }
    const distance = (mask, copyLayer = false) => {
      const d = new Uint16Array(n); d.fill(65535); const q = new Uint32Array(n); let head = 0, tail = 0;
      for (let i = 0; i < n; i++) if (mask[i]) { d[i] = 0; q[tail++] = i; }
      while (head < tail) {
        const v = q[head++], i = v % M, j = (v - i) / M;
        for (const u of [i ? v - 1 : -1, i < M - 1 ? v + 1 : -1, j ? v - M : -1, j < M - 1 ? v + M : -1]) {
          if (u < 0 || d[u] <= d[v] + 1) continue;
          d[u] = d[v] + 1; if (copyLayer) layerAt[u] = layerAt[v]; q[tail++] = u;
        }
      }
      return d;
    };
    const dl = distance(lake), ds = distance(sw, true), fill = new Uint8Array(n);
    let cells = 0;
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const id = j * M + i, x = x0 + (i + 0.5) * C, z = z0 + (j + 0.5) * C;
      if (road[id] || lake[id] || sw[id] || dl[id] > 24 || ds[id] > 24 ||
        Math.hypot(x - cx, z - cz) > 28 || lakeSD(x, z) < 9 || lakeSD(x, z) > 25) continue;
      fill[id] = 1; cells++;
    }
    // One-cell underlay closes sub-grid cracks at the two existing mesh edges.
    const under = fill.slice();
    for (let j = 1; j < M - 1; j++) for (let i = 1; i < M - 1; i++) {
      const id = j * M + i;
      if (!fill[id]) continue;
      for (const u of [id - 1, id + 1, id - M, id + M]) if (!road[u]) under[u] = 1;
    }
    for (let j = 0; j < M; j++) for (let i = 0; i < M;) {
      const id = j * M + i; if (!under[id]) { i++; continue; }
      const lay = layerAt[id] || RL.GACH_XAM, start = i++;
      while (i < M && under[j * M + i] && (layerAt[j * M + i] || RL.GACH_XAM) === lay) i++;
      emit(x0 + start * C, x0 + i * C, z0 + j * C, z0 + (j + 1) * C, lay);
    }
    footprints.push({ x0, z0, under });
    stats.push({ x: cx, z: cz, gapFilledM2: +(cells * C * C).toFixed(2) });
  }
  return { position: new Float32Array(P), normal: new Float32Array(N), uv: new Float32Array(U),
    aSurf: new Float32Array(S), aZeb: new Float32Array(Z), index: P.length / 3 < 65536 ? new Uint16Array(IX) : new Uint32Array(IX), stats,
    contains(x, z) {
      for (const f of footprints) {
        const i = Math.floor((x - f.x0) / C), j = Math.floor((z - f.z0) / C);
        if (i >= 0 && i < M && j >= 0 && j < M && f.under[j * M + i]) return true;
      }
      return false;
    },
  };
}

// đặt vật theo đường gấp khúc P ([x,z,ok]) mỗi `every` m (vòng kín): cb(x, z, ux, uz, ok)
export function walkPolyline(P, every, cb, { closed = true, start = every / 2 } = {}) {
  const n = P.length, segs = closed ? n : n - 1;
  let next = start, acc = 0;
  for (let k = 0; k < segs; k++) {
    const a = P[k], b = P[(k + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-4) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    while (next <= acc + L) { const t = next - acc; cb(a[0] + ux * t, a[1] + uz * t, ux, uz, a[2] !== false && b[2] !== false); next += every; }
    acc += L;
  }
}
