// tools/promo/camera.mjs — NGÔN NGỮ MÁY QUAY cho trailer "Phố Cảng" (PROMO1). Toán thuần, KHÔNG phụ thuộc three.js/DOM:
// chạy được trong Node (tests/promo1_camera.test.mjs, tools/promo/lint.mjs) và trong trang (tools/promo/runtime.mjs nạp qua
// đường /__promo/ của máy chủ tĩnh trong capture.mjs — tệp này KHÔNG nằm trong bản phát hành).
//
// Hệ toạ độ = thế giới game (KNOWLEDGE §3): +x Đông, +z NAM, y lên; 1 đơn vị = 1 m; gốc = tâm Nhà hát lớn.
// Góc "yaw" theo quy ước game: hướng tiến = (sin yaw, cos yaw) trên (x, z). Quỹ đạo orbit: máy ở tâm + r·(sin a, cos a).
// Điểm trong đặc tả viết [x, h, z]; h mặc định là ĐỘ CAO SO VỚI MẶT ĐẤT tại (x, z) ("y": "agl"), hoặc cao độ tuyệt đối ("y": "abs").

import {openingPose} from './school/opening.mjs';
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const mul = (a, s) => a.map((v) => v * s);
const len = (a) => Math.hypot(...a);
const lerpV = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const wrapPi = (a) => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
const DEG = Math.PI / 180;

// ---------- easing ----------
export const EASE = {
  linear: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - (1 - t) ** 3,
  inOut: (t) => t * t * (3 - 2 * t),                              // smoothstep
  smoother: (t) => t * t * t * (t * (t * 6 - 15) + 10),            // smootherstep (như js/cinematic.js)
  soft: (t) => lerp(t, t * t * (3 - 2 * t), 0.6),                  // vào/ra êm nhưng không dừng hẳn — cắt cảnh giữa chuyển động
};
export function ease(name, t) {
  const f = EASE[name || 'soft'];
  if (!f) throw new RangeError(`ease không hợp lệ: ${name}`);
  return f(clamp(t, 0, 1));
}

// Catch up over 36 frames with continuous velocity/acceleration, then use the original clock.
export function craneStartTime(t, frames = 36) {
  const duration = frames / 60;
  if (t >= duration || t <= 0) return t;
  const s = t / duration;
  return duration * (.01 * s + .99 * (6*s**3 - 8*s**4 + 3*s**5));
}

// Bản đồ thời gian → tiến độ theo MỐC [[t giây, u 0–1], …] (đổi tốc độ / speed ramp): nội suy bậc ba đơn điệu (Fritsch–Carlson),
// liên tục C1, không vọt lố, đi đúng qua từng mốc — vd cho máy lọt qua cổng ĐÚNG giây 5,0.
export function makeTiming(knots) {
  if (!Array.isArray(knots) || knots.length < 2) throw new RangeError('timing cần ≥ 2 mốc [t, u]');
  const T = knots.map((k) => +k[0]), U = knots.map((k) => +k[1]), n = T.length;
  for (let i = 0; i < n; i++) { if (!Number.isFinite(T[i]) || !Number.isFinite(U[i]) || U[i] < 0 || U[i] > 1) throw new RangeError('timing: mốc không hợp lệ'); if (i && (T[i] <= T[i - 1] || U[i] < U[i - 1])) throw new RangeError('timing: t phải tăng, u không giảm'); }
  const d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((U[i + 1] - U[i]) / (T[i + 1] - T[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
  }
  return (t) => {
    if (t <= T[0]) return U[0]; if (t >= T[n - 1]) return U[n - 1];
    let i = 0; while (t > T[i + 1]) i++;
    const h = T[i + 1] - T[i], x = (t - T[i]) / h, x2 = x * x, x3 = x2 * x;
    return clamp((2 * x3 - 3 * x2 + 1) * U[i] + (x3 - 2 * x2 + x) * h * m[i] + (-2 * x3 + 3 * x2) * U[i + 1] + (x3 - x2) * h * m[i + 1], 0, 1);
  };
}

// ---------- ống kính: tiêu cự tương đương 35 mm (cạnh dài phim = 36 mm) → FOV DỌC (độ) theo tỉ lệ khung ----------
export function fovFromFocal(mm, aspect = 16 / 9) {
  if (!(mm > 0)) throw new RangeError('tiêu cự phải > 0');
  const longHalf = Math.atan(18 / mm);                             // nửa góc theo cạnh dài
  if (aspect >= 1) return (2 * Math.atan(Math.tan(longHalf) / aspect)) / DEG;   // khung ngang: cạnh dài = ngang
  return (2 * longHalf) / DEG;                                     // khung dọc 9:16: cạnh dài = dọc
}

// ---------- PRNG + nhiễu trơn có hạt giống (rung tay) ----------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash01 = (seed, ch, i) => {
  let h = (seed ^ Math.imul(ch + 1, 0x9E3779B1) ^ Math.imul(i | 0, 0x85EBCA6B)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7FEB352D); h = Math.imul(h ^ (h >>> 15), 0x846CA68B); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
// nhiễu giá trị 1D trong [-1, 1], liên tục C1, tất định theo (seed, kênh, t)
export function noise1(seed, ch, t) {
  const i = Math.floor(t), f = t - i, s = f * f * (3 - 2 * f);
  return lerp(hash01(seed, ch, i), hash01(seed, ch, i + 1), s) * 2 - 1;
}
const fbm = (seed, ch, t) => (noise1(seed, ch, t) + 0.5 * noise1(seed, ch + 17, t * 2.03)) / 1.5;

// ---------- spline Catmull-Rom hướng tâm (centripetal), tham số hoá theo ĐỘ DÀI CUNG ----------
// points: mảng điểm cùng số chiều (2 hoặc 3). 2 điểm = đoạn thẳng. at(u), u∈[0,1] theo độ dài cung (tốc độ đều).
export function makeSpline(points, { alpha = 0.5, perSegment = 48 } = {}) {
  if (!Array.isArray(points) || points.length < 1) throw new RangeError('spline cần ≥ 1 điểm');
  const P = points.map((p) => p.map(Number));
  for (const p of P) if (p.length !== P[0].length || p.some((v) => !Number.isFinite(v))) throw new RangeError('điểm spline không hợp lệ');
  if (P.length === 1) return { length: 0, at: () => P[0].slice(), tangentAt: () => P[0].map(() => 0), atDist: () => P[0].slice(), points: P };
  const ext = [add(P[0], sub(P[0], P[1])), ...P, add(P[P.length - 1], sub(P[P.length - 1], P[P.length - 2]))];
  const seg = (k, t) => {                                          // Barry–Goldman, đoạn giữa ext[k+1] và ext[k+2]
    const p0 = ext[k], p1 = ext[k + 1], p2 = ext[k + 2], p3 = ext[k + 3];
    const knot = (a, b) => Math.max(1e-6, len(sub(b, a)) ** alpha);
    const t0 = 0, t1 = t0 + knot(p0, p1), t2 = t1 + knot(p1, p2), t3 = t2 + knot(p2, p3), tt = lerp(t1, t2, t);
    const L = (a, b, ta, tb) => a.map((v, i) => ((tb - tt) * v + (tt - ta) * b[i]) / (tb - ta));
    const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
    const B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
    return L(B1, B2, t1, t2);
  };
  const nSeg = P.length - 1, N = nSeg * perSegment, raw = (q) => { const x = clamp(q, 0, 1) * nSeg, k = Math.min(nSeg - 1, Math.floor(x)); return P.length === 2 ? lerpV(P[0], P[1], clamp(q, 0, 1)) : seg(k, x - k); };
  const cum = new Float64Array(N + 1); let prev = raw(0);
  for (let i = 1; i <= N; i++) { const p = raw(i / N); cum[i] = cum[i - 1] + len(sub(p, prev)); prev = p; }
  const total = cum[N];
  const qOf = (u) => {
    if (total <= 0) return 0;
    const s = clamp(u, 0, 1) * total; let lo = 0, hi = N;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const d = cum[hi] - cum[lo];
    return (lo + (d > 0 ? (s - cum[lo]) / d : 0)) / N;
  };
  const at = (u) => raw(qOf(u));
  const tangentAt = (u) => {
    const e = 1e-3, a = at(clamp(u - e, 0, 1)), b = at(clamp(u + e, 0, 1)), d = sub(b, a), l = len(d);
    return l > 0 ? mul(d, 1 / l) : d;
  };
  return { length: total, at, tangentAt, atDist: (s) => at(total > 0 ? s / total : 0), points: P };
}

// ---------- đường ray cho CHỦ THỂ (người/xe) trên mặt phố: điểm [x, z], tốc độ m/s đều ----------
// at(t) → { x, z, heading (yaw game), turnRate (rad/s, + = rẽ TRÁI theo yaw tăng), s, done }
export function makeRail(points, { speed = 3, start = 0 } = {}) {
  if (!(speed >= 0)) throw new RangeError('tốc độ ray phải ≥ 0');
  const sp = makeSpline(points.map((p) => [p[0], p[1]]));
  const pose = (s) => {
    const u = sp.length > 0 ? clamp(s / sp.length, 0, 1) : 0, p = sp.at(u), d = sp.tangentAt(u);
    return { x: p[0], z: p[1], heading: Math.atan2(d[0], d[1]) };
  };
  return {
    length: sp.length, speed, start,
    at(t) {
      const s = start + speed * Math.max(0, t), a = pose(s), b = pose(s + Math.max(0.5, speed * 0.25));
      const turnRate = speed > 0 ? wrapPi(b.heading - a.heading) / (Math.max(0.5, speed * 0.25) / speed) : 0;
      return { ...a, turnRate, s, done: s >= sp.length };
    },
  };
}

// ---------- dựng máy quay từ đặc tả ----------
const MOVES = ['static', 'dolly', 'track', 'fly', 'push', 'crane', 'orbit', 'follow', 'game'];
const pair = (v, name) => {
  if (typeof v === 'number') return [v, v];
  if (Array.isArray(v) && v.length === 2 && v.every(Number.isFinite)) return v;
  throw new RangeError(`${name}: cần số hoặc [đầu, cuối]`);
};
const isPt = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);

// Mọi điểm [x, h, z] mà đặc tả nhắc tới (để kiểm ranh giới vùng chơi trong shots.mjs). Trả [{x, z, role}].
export function specPoints(spec) {
  const out = [], push = (p, role) => { if (isPt(p)) out.push({ x: p[0], z: p[2], role }); };
  if (!spec || typeof spec !== 'object') return out;
  for (const p of spec.path || []) push(p, 'camera');
  push(spec.from, 'camera'); push(spec.to, 'camera'); push(spec.pos, 'camera');
  if (spec.move === 'orbit' && isPt(spec.center)) {
    const [r0, r1] = pair(spec.radius ?? 20, 'radius'), a0 = (spec.startDeg || 0) * DEG, a1 = a0 + (spec.sweepDeg || 0) * DEG;
    out.push({ x: spec.center[0], z: spec.center[2], role: 'look' });
    for (let k = 0; k <= 8; k++) { const a = lerp(a0, a1, k / 8), r = lerp(r0, r1, k / 8); out.push({ x: spec.center[0] + Math.sin(a) * r, z: spec.center[2] + Math.cos(a) * r, role: 'camera' }); }
  }
  const L = spec.look;
  if (isPt(L)) push(L, 'look');
  else if (L && typeof L === 'object') { for (const p of L.path || []) push(p, 'look'); push(L.from, 'look'); push(L.to, 'look'); }
  return out;
}

export function validateCameraSpec(spec) {
  const errs = [];
  if (!spec || typeof spec !== 'object') return ['camera: thiếu'];
  if (!MOVES.includes(spec.move)) errs.push(`camera.move không hợp lệ: ${spec.move}`);
  if (spec.y !== undefined && spec.y !== 'agl' && spec.y !== 'abs') errs.push('camera.y phải là "agl" hoặc "abs"');
  if (spec.ease !== undefined && !EASE[spec.ease]) errs.push(`camera.ease không hợp lệ: ${spec.ease}`);
  const pts = (list, name) => { if (!Array.isArray(list) || list.length < 2 || !list.every(isPt)) errs.push(`${name}: cần ≥ 2 điểm [x, h, z]`); };
  if (['dolly', 'track', 'fly', 'push', 'crane'].includes(spec.move)) {
    if (spec.path) pts(spec.path, 'camera.path'); else if (!(isPt(spec.from) && isPt(spec.to))) errs.push('camera: cần path hoặc from/to');
  }
  if (spec.move === 'static' && !isPt(spec.pos)) errs.push('camera.pos: cần [x, h, z]');
  if (spec.move === 'orbit') {
    if (!isPt(spec.center)) errs.push('camera.center: cần [x, h, z]');
    for (const k of ['radius', 'height']) { try { pair(spec[k] ?? 1, k); } catch (e) { errs.push('camera.' + e.message); } }
    if (!Number.isFinite(spec.sweepDeg ?? 0) || !Number.isFinite(spec.startDeg ?? 0)) errs.push('camera.startDeg/sweepDeg phải là số');
  }
  if (spec.move === 'follow') {
    for (const k of ['behind', 'height']) if (!Number.isFinite(spec[k])) errs.push(`camera.${k}: cần số (m)`);
  }
  const L = spec.look;
  if (spec.move !== 'game' && spec.move !== 'follow' && spec.move !== 'orbit' && L === undefined) errs.push('camera.look: thiếu');
  if (L !== undefined && L !== 'subject' && !isPt(L)) {
    if (!L || typeof L !== 'object') errs.push('camera.look không hợp lệ');
    else if (L.path) pts(L.path, 'camera.look.path');
    else if (L.from || L.to) { if (!(isPt(L.from) && isPt(L.to))) errs.push('camera.look.from/to: cần [x, h, z]'); }
    else if (!(Number.isFinite(L.ahead) || L.subject === true)) errs.push('camera.look: cần điểm, path, from/to, {ahead} hoặc "subject"');
  }
  const lens = spec.lens;
  if (lens !== undefined) {
    try {
      if (lens.mm !== undefined) pair(lens.mm, 'lens.mm').forEach((m) => { if (m < 14 || m > 200) throw new RangeError('lens.mm ngoài 14–200'); });
      else if (lens.fov !== undefined) pair(lens.fov, 'lens.fov').forEach((f) => { if (f < 8 || f > 100) throw new RangeError('lens.fov ngoài 8–100'); });
      else errs.push('camera.lens: cần mm hoặc fov');
    } catch (e) { errs.push('camera.' + e.message); }
  }
  if (spec.timing !== undefined) { try { makeTiming(spec.timing); } catch (e) { errs.push('camera.' + e.message); } }
  if (spec.handheld !== undefined) {
    const h = spec.handheld;
    if (!h || typeof h !== 'object' || [h.pos, h.rot, h.freq].some((v) => v !== undefined && !(Number.isFinite(v) && v >= 0))) errs.push('camera.handheld: {pos m, rot độ, freq Hz} ≥ 0');
  }
  return errs;
}

// env: { duration (s), aspect, seed, ground(x,z) → cao độ mặt đất }. Trả { at(t, subject?, dt?) → {pos, look, fov, roll}, reset(), spec }.
// subject: { pos:[x,y,z], yaw } — vị trí chân chủ thể SAU bước mô phỏng của khung hình.
export function createCamera(spec, env = {}) {
  const errs = validateCameraSpec(spec);
  if (errs.length) throw new RangeError(errs.join('; '));
  const duration = Math.max(1e-6, env.duration ?? 5), aspect = env.aspect ?? 16 / 9, seed = (env.seed ?? 1) >>> 0;
  const ground = env.ground || (() => 2), abs = spec.y === 'abs';
  const W = (p) => [p[0], abs ? p[1] : ground(p[0], p[2]) + p[1], p[2]];
  const eName = spec.ease || 'soft';
  const posSpline = spec.path ? makeSpline(spec.path.map(W)) : (spec.from && spec.to) ? makeSpline([W(spec.from), W(spec.to)]) : spec.pos ? makeSpline([W(spec.pos)]) : null;
  const L = spec.look;
  const lookSpline = isPt(L) ? makeSpline([W(L)]) : L && typeof L === 'object' && L.path ? makeSpline(L.path.map(W)) : L && typeof L === 'object' && L.from ? makeSpline([W(L.from), W(L.to)]) : null;
  const lens = spec.lens || { mm: 35 };
  const fovPair = lens.mm !== undefined ? pair(lens.mm, 'lens.mm').map((m) => fovFromFocal(m, aspect)) : pair(lens.fov, 'lens.fov');
  const rollPair = pair(spec.roll ?? 0, 'roll');
  const hh = spec.handheld || null;
  const timing = spec.timing ? makeTiming(spec.timing) : null;       // có timing ⇒ thay cho ease
  let st = null;                                                    // trạng thái làm mượt của follow
  const center = spec.move === 'orbit' ? W(spec.center) : null;
  const [r0, r1] = spec.move === 'orbit' ? pair(spec.radius ?? 20, 'radius') : [0, 0];
  const [h0, h1] = spec.move === 'orbit' ? pair(spec.height ?? 4, 'height') : [0, 0];

  function basePose(t, subject, dt) {
    const u = clamp(t / duration, 0, 1), e = timing ? timing(t) : ease(eName, u);
    let pos, look;
    if (spec.move === 'orbit') {
      const a = ((spec.startDeg || 0) + (spec.sweepDeg || 0) * e) * DEG, r = lerp(r0, r1, e), x = center[0] + Math.sin(a) * r, z = center[2] + Math.cos(a) * r;
      pos = [x, (abs ? 0 : ground(x, z)) + lerp(h0, h1, e), z];
      look = lookSpline ? lookSpline.at(e) : center.slice();
    } else if (spec.move === 'follow') {
      if (!subject) throw new Error('camera follow cần chủ thể (subject)');
      const f = [Math.sin(subject.yaw), Math.cos(subject.yaw)], rt = [-f[1], f[0]];   // phải = (−dz, dx) (z hướng Nam)
      const side = spec.side || 0, lead = spec.lookAhead ?? 6;
      const want = [subject.pos[0] - f[0] * spec.behind + rt[0] * side, subject.pos[1] + spec.height, subject.pos[2] - f[1] * spec.behind + rt[1] * side];
      const wantLook = [subject.pos[0] + f[0] * lead, subject.pos[1] + (spec.lookHeight ?? 1.3), subject.pos[2] + f[1] * lead];
      const tauP = spec.smooth?.pos ?? 0.35, tauL = spec.smooth?.look ?? 0.2;
      if (!st) st = { pos: want, look: wantLook };
      else if (dt > 0) { st.pos = lerpV(st.pos, want, 1 - Math.exp(-dt / Math.max(1e-3, tauP))); st.look = lerpV(st.look, wantLook, 1 - Math.exp(-dt / Math.max(1e-3, tauL))); }
      pos = st.pos.slice(); look = st.look.slice();
    } else {
      pos = posSpline.at(e);
      if (lookSpline) look = lookSpline.at(e);
      else if (L === 'subject' || (L && L.subject)) {
        if (!subject) throw new Error('camera.look "subject" cần chủ thể');
        const f = [Math.sin(subject.yaw), Math.cos(subject.yaw)], lead = (L && L.lead) || 0;
        look = [subject.pos[0] + f[0] * lead, subject.pos[1] + ((L && L.height) ?? 1.3), subject.pos[2] + f[1] * lead];
      } else {                                                      // {ahead, side, height}: nhìn dọc tiếp tuyến đường máy
        const tg = posSpline.tangentAt(e), n = Math.hypot(tg[0], tg[2]) || 1, fx = tg[0] / n, fz = tg[2] / n, s = L.side || 0;
        const lx = pos[0] + fx * L.ahead - fz * s, lz = pos[2] + fz * L.ahead + fx * s;
        look = [lx, (abs ? pos[1] - (L.drop ?? 0) : ground(lx, lz) + (L.height ?? 1.5)), lz];
      }
    }
    return { pos, look, fov: lerp(fovPair[0], fovPair[1], e), roll: lerp(rollPair[0], rollPair[1], e) * DEG, u, e };
  }
  return {
    spec, duration,
    reset() { st = null; },
    at(t, subject = null, dt = 0) {
      if (spec.move === 'game') return null;
      if (spec.openingSmooth) return openingPose(t * 60);
      const p = basePose(spec.craneEaseFrames ? craneStartTime(t, spec.craneEaseFrames) : t, subject, dt);
      if (hh) {
        const f = hh.freq ?? 0.9, ap = hh.pos ?? 0, ar = (hh.rot ?? 0) * DEG, d = len(sub(p.look, p.pos)) || 1;
        p.pos = [p.pos[0] + ap * fbm(seed, 1, t * f), p.pos[1] + ap * 0.7 * fbm(seed, 2, t * f), p.pos[2] + ap * fbm(seed, 3, t * f)];
        // lệch hướng nhìn: dịch điểm nhìn theo ngang/dọc một cung nhỏ ở đúng cự ly d
        const fw = mul(sub(p.look, p.pos), 1 / d), right = [-fw[2], 0, fw[0]], rn = Math.hypot(right[0], right[2]) || 1;
        const dx = Math.tan(ar * fbm(seed, 4, t * f)) * d, dy = Math.tan(ar * fbm(seed, 5, t * f)) * d;
        p.look = [p.look[0] + right[0] / rn * dx, p.look[1] + dy, p.look[2] + right[2] / rn * dx];
        p.roll += ar * 0.5 * fbm(seed, 6, t * f);
      }
      return p;
    },
  };
}

// Lấy mẫu toàn bộ đường máy với bước cố định (trước khi quay). subjectAt(t) → subject | null.
export function sampleCamera(cam, { duration = cam.duration, fps = 30, subjectAt = null } = {}) {
  cam.reset();
  const n = Math.max(1, Math.round(duration * fps)), out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / fps, p = cam.at(t, subjectAt ? subjectAt(t) : null, i ? 1 / fps : 0);
    if (p) out.push({ t, pos: p.pos, look: p.look, fov: p.fov });
  }
  cam.reset();
  return out;
}

// ---------- KIỂM KHOẢNG TRỐNG: máy quay không được chui vào đất, nhà, thân cây ----------
// surface: { ground(x,z) → y, top(x,z) → cao độ đỉnh vật cản hoặc −1, trees?: [[x,z],…] }
// opts: { minAgl 0,5 · bodyRadius 0,5 · topMargin 0,4 · trunkRadius 0,7 · trunkHeight 8 · crownRadius 2,6 · crown [3, 11]
//         waterY 0,2 · maxRadius (bán kính dựng, tâm gốc) · maxSpeed 70 m/s · skip: ['building'|'tree'|'ground'|'occlusion'] }
export function checkClearance(samples, surface, opts = {}) {
  const o = { minAgl: 0.5, bodyRadius: 0.5, topMargin: 0.4, trunkRadius: 0.7, trunkHeight: 8, crownRadius: 2.6, crown: [3, 11], waterY: 0.2,
    maxRadius: 1600, maxSpeed: 70, skip: [], ...opts };
  const skip = new Set(o.skip), violations = [], warnings = [];
  const CELL = 12, grid = new Map(), key = (i, j) => i * 73856093 ^ j * 19349663;
  for (const t of surface.trees || []) { const k = key(Math.floor(t[0] / CELL), Math.floor(t[1] / CELL)); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(t); }
  const treesNear = (x, z, r) => {
    const out = [], n = Math.ceil(r / CELL);
    for (let i = Math.floor(x / CELL) - n; i <= Math.floor(x / CELL) + n; i++) for (let j = Math.floor(z / CELL) - n; j <= Math.floor(z / CELL) + n; j++)
      for (const t of grid.get(key(i, j)) || []) if (Math.hypot(t[0] - x, t[1] - z) <= r) out.push(t);
    return out;
  };
  const note = (list, s, kind, detail) => { const last = list[list.length - 1]; if (last && last.kind === kind && Math.abs(last.t1 - s.t) < 0.25) { last.t1 = s.t; last.n++; } else list.push({ kind, t: +s.t.toFixed(3), t1: s.t, n: 1, pos: s.pos.map((v) => +v.toFixed(2)), detail }); };
  let minAgl = Infinity, maxSpeed = 0, occluded = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i], [x, y, z] = s.pos;
    if (![x, y, z, ...s.look].every(Number.isFinite)) { note(violations, s, 'nan', 'toạ độ không hữu hạn'); continue; }
    if (Math.hypot(x, z) > o.maxRadius) note(warnings, s, 'outside', `máy ở r=${Math.hypot(x, z).toFixed(0)} m > ${o.maxRadius} (ngoài bán kính dựng: không có gì quanh máy)`);
    const g = Math.max(surface.ground(x, z), o.waterY), agl = y - g;
    minAgl = Math.min(minAgl, agl);
    if (!skip.has('ground') && agl < o.minAgl) note(violations, s, 'ground', `cách mặt đất ${agl.toFixed(2)} m < ${o.minAgl}`);
    if (!skip.has('building')) {
      let top = surface.top(x, z);
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; top = Math.max(top, surface.top(x + Math.cos(a) * o.bodyRadius, z + Math.sin(a) * o.bodyRadius)); }
      if (top >= 0 && y < top + o.topMargin) note(violations, s, 'building', `trong/sát khối nhà (đỉnh ${top.toFixed(1)} m, máy ${y.toFixed(1)} m)`);
    }
    if (!skip.has('tree') && grid.size) {
      for (const t of treesNear(x, z, o.crownRadius)) {
        const d = Math.hypot(t[0] - x, t[1] - z);
        if (d < o.trunkRadius && agl < o.trunkHeight) { note(violations, s, 'tree-trunk', `cách thân cây ${d.toFixed(2)} m`); break; }
        if (agl > o.crown[0] && agl < o.crown[1]) { note(warnings, s, 'tree-crown', `trong tán cây (cách gốc ${d.toFixed(1)} m, cao ${agl.toFixed(1)} m)`); break; }
      }
    }
    if (!skip.has('occlusion')) {                                    // tia máy → điểm nhìn có bị khối nhà chắn không
      const d = sub(s.look, s.pos), L = len(d);
      let end = L - 3;                                                // điểm nhìn nằm TRONG chính công trình: chỉ xét tới mép công trình đó
      if (surface.top(s.look[0], s.look[2]) >= 0) for (let q = L; q > 0; q -= 1.5) { if (surface.top(x + d[0] * q / L, z + d[2] * q / L) < 0) { end = q - 1.5; break; } end = 0; }
      for (let q = 1.5; q < end; q += 1.5) {
        const px = x + d[0] * q / L, py = y + d[1] * q / L, pz = z + d[2] * q / L, top = surface.top(px, pz);
        if (top >= 0 && py < top) { occluded++; break; }
      }
    }
    if (i) { const p = samples[i - 1], dt = s.t - p.t; if (dt > 0) maxSpeed = Math.max(maxSpeed, len(sub(s.pos, p.pos)) / dt); }
  }
  if (maxSpeed > o.maxSpeed) warnings.push({ kind: 'speed', detail: `tốc độ máy tối đa ${maxSpeed.toFixed(1)} m/s > ${o.maxSpeed}` });
  const occFrac = samples.length ? occluded / samples.length : 0;
  if (occFrac > 0.5) warnings.push({ kind: 'occlusion', detail: `${Math.round(occFrac * 100)} % số khung: điểm nhìn bị khối nhà chắn` });
  for (const l of [violations, warnings]) for (const v of l) { if (v.t1 !== undefined) { v.t1 = +v.t1.toFixed(3); } }
  return { ok: violations.length === 0, violations, warnings, stats: { samples: samples.length, minAgl: +minAgl.toFixed(2), maxSpeed: +maxSpeed.toFixed(2), occluded: +occFrac.toFixed(3) } };
}

// Đội hình cho đám đông avatar (bot cục bộ): trả [{x, z, yaw}] tất định theo seed.
//  grid:    { formation:'grid', origin:[x,z], dir:[dx,dz] (hướng hàng), rows, cols, dx (cách trong hàng), dy (cách giữa hàng), yawDeg }
//  scatter: { formation:'scatter', polygon:[[x,z],…] | center:[x,z]+radius, count, minGap, face:[x,z] | yawDeg }
export function makeFormation(spec, seed = 1) {
  const rnd = mulberry32(seed), out = [];
  if (spec.formation === 'grid') {
    const n = Math.hypot(spec.dir[0], spec.dir[1]) || 1, rx = spec.dir[0] / n, rz = spec.dir[1] / n, bx = -rz, bz = rx;   // b = vuông góc (lùi ra sau)
    for (let r = 0; r < spec.rows; r++) for (let c = 0; c < spec.cols; c++) {
      const x = spec.origin[0] + rx * c * spec.dx + bx * r * spec.dy, z = spec.origin[1] + rz * c * spec.dx + bz * r * spec.dy;
      out.push({ x, z, yaw: (spec.yawDeg || 0) * DEG });
    }
    return out;
  }
  if (spec.formation === 'scatter') {
    const poly = spec.polygon, pip = (x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    const box = poly ? [Math.min(...poly.map((p) => p[0])), Math.max(...poly.map((p) => p[0])), Math.min(...poly.map((p) => p[1])), Math.max(...poly.map((p) => p[1]))]
      : [spec.center[0] - spec.radius, spec.center[0] + spec.radius, spec.center[1] - spec.radius, spec.center[1] + spec.radius];
    const gap = spec.minGap ?? 0.9;
    for (let tries = 0; out.length < spec.count && tries < spec.count * 400; tries++) {
      const x = lerp(box[0], box[1], rnd()), z = lerp(box[2], box[3], rnd());
      if (poly ? !pip(x, z) : Math.hypot(x - spec.center[0], z - spec.center[1]) > spec.radius) continue;
      if ((spec.avoid || []).some((a) => Math.hypot(x - a[0], z - a[1]) < (a[2] ?? 2))) continue;
      if (out.some((p) => Math.hypot(p.x - x, p.z - z) < gap)) continue;
      const yaw = spec.face ? Math.atan2(spec.face[0] - x, spec.face[1] - z) + (rnd() - 0.5) * (spec.jitter ?? 0.5) : (spec.yawDeg ?? rnd() * 360) * DEG;
      out.push({ x, z, yaw });
    }
    return out;
  }
  throw new RangeError(`formation không hợp lệ: ${spec.formation}`);
}
