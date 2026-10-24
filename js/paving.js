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
//  • phát hình học theo HỢP ĐỒNG ĐỈNH roadnet/roadtex (position, normal, uv, aSurf, aZeb) ⇒ vẽ bằng CHÍNH material vỉa hè
//    (world.roadNet.material, lớp 3 CARO) — cùng texture/ánh sáng/macro với vỉa hè phố, 1 màu ca-rô cho hồ + sông + phố.
//    uv mặt trên = (u dọc mép nước, d cách mép) — ô gạch 40×20 cm chạy dọc bờ; quạt: u cực (u tâm + r·(φ − φ giữa)), mạch
//    hàng gạch đồng tâm (đường nối mạch ở 2 biên quạt như lát thật đổi hướng).
//  • một độ cao duy nhất y (người gọi: mặt vỉa hè + 2 cm — đè vỉa hè roadnet bên dưới, không z-fight), mặt đứng mép trong /
//    mép ngoài (bê tông, lớp CURB, cờ FACE) xuống yBot.
import { RL, MK } from './roadnet.js';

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
export function ribbonGeometry(F, dIn, dOut, { y, yBot, layer = RL.CARO_DO_XAM, kerbBand = null, outerFaceLayer = RL.CURB, outerFaceFlag = MK.BACK, faceIn = true, faceOut = true } = {}) {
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
  const top = (i, v) => [layer, 0, 0, kerbBand && kerbBand[i] ? Math.max(0, dOut[i] - v) : 99];
  const segs = closed ? n : n - 1;
  // mặt trên: dải thường (u = s) dùng chung đỉnh theo khung; quạt: đỉnh riêng, u cực quanh tâm quạt
  let last = -1, lastI = -1, lastO = -1;
  // wrap: đoạn KHÉP VÒNG (k = n−1 → khung 0) — đỉnh khung 0 nhân đôi với u = F.len (không dùng lại u = 0): u nhảy ~1700 → 0 trên 2 m
  // làm đạo hàm uv nổ ⇒ shader lấy mip nhỏ nhất ⇒ dải trơn nâu ~2 m ngang lối dạo (phản biện vòng 1, hồ Tam Bạc (−1166,7; 300)).
  const stripVerts = (i, wrap = false) => {
    if (last === i && !wrap) return [lastI, lastO];
    const f = F[i], u = wrap ? F.len : f.s;
    lastI = vert(I[i][0], y, I[i][1], UP, u, dIn, top(i, dIn)); lastO = vert(O[i][0], y, O[i][1], UP, u, dOut[i], top(i, dOut[i])); last = wrap ? -1 : i;
    return [lastI, lastO];
  };
  for (let k = 0; k < segs; k++) {
    const i = k, j = (k + 1) % n, a = F[i], b = F[j], wrap = closed && j === 0;
    if (a.fan >= 0 && a.fan === b.fan) {
      // tam giác quạt: tâm = điểm vát mép trong (chung), cung ngoài bán kính dOut
      const um = a.s, pm = a.th / 2;
      const c0 = vert(I[i][0], y, I[i][1], UP, um, dIn, top(i, dIn));
      const o0 = vert(O[i][0], y, O[i][1], UP, um + dOut[i] * (a.phi - pm), dOut[i], top(i, dOut[i]));
      const o1 = vert(O[j][0], y, O[j][1], UP, um + dOut[j] * (b.phi - pm), dOut[j], top(j, dOut[j]));
      tri(c0, o0, o1, UP);
      last = -1;
      continue;
    }
    const [i0, o0] = stripVerts(i), [i1, o1] = stripVerts(j, wrap);
    tri(i0, o0, o1, UP); tri(i0, o1, i1, UP);
  }
  // mặt đứng: quad dọc đa tuyến Q (mép), pháp tuyến ngang hướng ra ngoài dải (sgn: +1 = phía mx)
  const face = (Q, sgn, flag, faceLayer = RL.CURB) => {
    const surf = [faceLayer, MK.FACE | flag, 0, 0];
    for (let k = 0; k < segs; k++) {
      const i = k, j = (k + 1) % n, p = Q[i], q = Q[j];
      const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz); if (L < 0.02) continue;
      let nx = -dz / L, nz = dx / L; const fm = F[i].mx + F[j].mx, fz = F[i].mz + F[j].mz;
      if ((nx * fm + nz * fz) * sgn < 0) { nx = -nx; nz = -nz; }
      const nrm = [nx, 0, nz], u0 = F[i].s, u1 = F[i].s + L, h = y - yBot;
      const a = vert(p[0], y, p[1], nrm, u0, h, surf), b = vert(q[0], y, q[1], nrm, u1, h, surf);
      const c = vert(q[0], yBot, q[1], nrm, u1, 0, surf), d = vert(p[0], yBot, p[1], nrm, u0, 0, surf);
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
  const geo = ribbonGeometry(F, dIn, dOut, { y: deps.y, yBot: deps.yBot, layer: RL.KE_HO, kerbBand, outerFaceLayer: RL.KE_HO, outerFaceFlag: 0, faceIn: true, faceOut: true });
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
