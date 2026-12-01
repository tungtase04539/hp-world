// cam_audit.mjs — KIỂM TOÁN CAMERA NGƯỜI CHƠI trong khuôn viên THPT Ngô Quyền (node, không GPU, không trình duyệt).
//
// Chạy updateCamera THẬT của js/main.js (cắt nguyên văn) với chỉ mục footprints thật trên hình học thật của khuôn viên,
// cho người chơi đi theo các tuyến phủ KÍN mọi chỗ đi tới được (lưới đi bộ nhiều tầng dựng theo đúng luật tryMove +
// lmSolid của main.js/world.js) rồi đếm lỗi nhìn thấy được ở từng khung 60 Hz. Dùng lại trong tests/nqcam2_*.test.mjs.
//
//   node tools/qa/nqcampus/cam_audit.mjs [--quick] [--jobs 8] [--out <tệp.json>] [--only <bộ lọc cấu hình>]
//   TEST_TARGET_ROOT=<cây khác> để đo một bản khác (trước/sau).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const LAND_H = 2, KEY = 'thptnq', DT = 1 / 60;
const HERE = fileURLToPath(import.meta.url);

export async function setup(root) {
  await import('../../../tests/net/register.mjs');
  const probe = await import('./layout_probe.mjs');
  root = root || process.env.TEST_TARGET_ROOT || probe.ROOT;
  const url = p => pathToFileURL(path.join(root, p)).href;
  const THREE = await import('three');
  const b = await probe.buildLayout(root);
  const { footprintIndex } = await import(url('js/footprints.js'));
  const { SITE, POLY } = await import(url('js/nq/site.js'));
  let CV = null; try { CV = await import(url('js/cam_volumes.js')); } catch { /* bản nền cũ */ }
  // Như js/lm/index.js installPlan: terrace vào world.decks VÀ lmMasses (trước), rồi tới solid.
  const masses = [];
  for (const t of b.pend.terraces) masses.push({ key: KEY, ring: t.ring, h: Math.max(...t.rows.map(r => r.y)) - LAND_H, proc: true });
  for (const { ring, h } of b.pend.solids) masses.push({ key: KEY, ring, h, proc: true });
  const world = { lmMasses: masses, decks: b.decks };
  const quiet = console.info; console.info = () => {};
  const fp = footprintIndex(world); console.info = quiet;
  const surfaceY = (x, z, ref) => Math.max(LAND_H, b.decks.yAt(x, z, ref));
  const source = fs.readFileSync(path.join(root, 'js/main.js'), 'utf8');
  const a = source.indexOf('function updateCamera(dt) {');
  const mainBody = source.slice(a, source.indexOf('\ncamera.position.set(SPAWN.x', a));
  const ctx = { root, THREE, b, probe, fp, world, surfaceY, SITE, POLY, CV, mainBody, E: b.info.campus.elements };
  ctx.tri = triGrid(b);
  ctx.fadeRing = b.pend.terraces.find(t=>t.id==='ground_yard')?.ring ?? POLY; // NQCAM3: exact renderer boundary
  ctx.block = blockIndex(b);
  ctx.terraces = b.pend.terraces.map(t => ({ id: t.id, ring: t.ring, y0: Math.min(...t.rows.map(r => r.y)), y1: Math.max(...t.rows.map(r => r.y)), area: probe.area(t.ring), ceiling: t.ceiling, box: boxOf(t.ring) }));
  ctx.solids = b.pend.solids.map(s => ({ ring: s.ring, top: LAND_H + s.h, box: boxOf(s.ring), thin: CV?.thinRing ? CV.thinRing(s.ring) : false }));
  return ctx;
}

const boxOf = R => { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [x, z] of R) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return { x0, z0, x1, z1 }; };
export function pointIn(ring, x, z) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
function ringGap(ring, x, z) {      // khoảng cách tới biên (≥ 0)
  let d = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = ring[j][0], az = ring[j][1], ex = ring[i][0] - ax, ez = ring[i][1] - az, l2 = ex * ex + ez * ez;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)) : 0;
    d = Math.min(d, Math.hypot(x - ax - t * ex, z - az - t * ez));
  }
  return d;
}

// ---- Tam giác thật của khuôn viên trong lưới 2 m (XZ) — tia/đoạn cắt hai mặt, DDA ----
function triGrid(b, C = 2) {
  let n = 0; for (const buf of b.buffers.values()) n += buf.i.length / 3;
  const T = new Float64Array(n * 9), dbl = new Uint8Array(n), pier = new Uint8Array(n), lo = [Infinity, Infinity], hi = [-Infinity, -Infinity]; // NQCAM3
  let fadeEye=null,fadeFeet=null,coverage=null;
  let k = 0;
  // Vật liệu khuôn viên vẽ MỘT mặt (stucco/flat/ngói/lát): mặt quay lưng bị cull — camera sau tường nhìn XUYÊN chứ không
  // bị che. Riêng atlas `sign_thptnq` (trần/soffit, cánh cổng, biển) là DoubleSide.
  for (const [name, buf] of b.buffers) for (let j = 0; j < buf.i.length; j += 3) {
    const A = buf.i[j] * 3, B = buf.i[j + 1] * 3, D = buf.i[j + 2] * 3, p = buf.p;
    if (name.startsWith('sign_thptnq')) dbl[k / 9] = 1;
    T[k] = p[A]; T[k + 1] = p[A + 1]; T[k + 2] = p[A + 2];
    T[k + 3] = p[B] - p[A]; T[k + 4] = p[B + 1] - p[A + 1]; T[k + 5] = p[B + 2] - p[A + 2];
    T[k + 6] = p[D] - p[A]; T[k + 7] = p[D + 1] - p[A + 1]; T[k + 8] = p[D + 2] - p[A + 2];
    for (const q of [A, B, D]) { lo[0] = Math.min(lo[0], p[q]); hi[0] = Math.max(hi[0], p[q]); lo[1] = Math.min(lo[1], p[q + 2]); hi[1] = Math.max(hi[1], p[q + 2]); }
    k += 9;
  }
  const gx0 = lo[0] - C, gz0 = lo[1] - C, nx = Math.ceil((hi[0] - gx0) / C) + 2, nz = Math.ceil((hi[1] - gz0) / C) + 2;
  const lists = Array.from({ length: nx * nz }, () => []);
  for (let t = 0; t < n; t++) {
    const o = t * 9, xs = [T[o], T[o] + T[o + 3], T[o] + T[o + 6]], zs = [T[o + 2], T[o + 2] + T[o + 5], T[o + 2] + T[o + 8]];
    const i0 = Math.floor((Math.min(...xs) - gx0) / C), i1 = Math.floor((Math.max(...xs) - gx0) / C), j0 = Math.floor((Math.min(...zs) - gz0) / C), j1 = Math.floor((Math.max(...zs) - gz0) / C);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) lists[j * nx + i].push(t);
  }
  const cells = lists.map(l => Int32Array.from(l)), stamp = new Int32Array(n);
  let tick = 0;
  // Giao điểm gần nhất của đoạn A→B trong (near, len − back); −1 nếu thoáng. any=false: chỉ mặt NHÌN THẤY (mặt trước hoặc
  // vật liệu hai mặt); any=true: mọi mặt, api.back = mặt gần nhất là mặt lưng bị cull (camera ở trong/sau khối).
  function seg(ax, ay, az, bx, by, bz, near = 0, back = 0, any = false, opaque = false) {
    let dx = bx - ax, dy = by - ay, dz = bz - az; const len = Math.hypot(dx, dy, dz);
    if (!(len > 1e-9)) return -1;
    dx /= len; dy /= len; dz /= len; const far = len - back;
    if (far <= near) return -1;
    if (++tick > 2e9) { stamp.fill(0); tick = 1; }
    let ix = Math.floor((ax - gx0) / C), iz = Math.floor((az - gz0) / C);
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    let tx = Math.abs(dx) > 1e-12 ? ((ix + (dx > 0 ? 1 : 0)) * C + gx0 - ax) / dx : Infinity, tz = Math.abs(dz) > 1e-12 ? ((iz + (dz > 0 ? 1 : 0)) * C + gz0 - az) / dz : Infinity;
    const ddx = Math.abs(dx) > 1e-12 ? C / Math.abs(dx) : Infinity, ddz = Math.abs(dz) > 1e-12 ? C / Math.abs(dz) : Infinity;
    let best = Infinity, t0 = 0;
    for (;;) {
      if (ix >= 0 && iz >= 0 && ix < nx && iz < nz) {
        const list = cells[iz * nx + ix];
        for (let q = 0; q < list.length; q++) {
          const t = list[q]; if (stamp[t] === tick) continue; stamp[t] = tick;
          const o = t * 9, e1x = T[o + 3], e1y = T[o + 4], e1z = T[o + 5], e2x = T[o + 6], e2y = T[o + 7], e2z = T[o + 8];
          const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
          if (det < 1e-12 && (det > -1e-12 || !(any || dbl[t]))) continue;
          const inv = 1 / det, vx = ax - T[o], vy = ay - T[o + 1], vz = az - T[o + 2], u = (vx * px + vy * py + vz * pz) * inv;
          if (u < 0 || u > 1) continue;
          const qx = vy * e1z - vz * e1y, qy = vz * e1x - vx * e1z, qz = vx * e1y - vy * e1x, v = (dx * qx + dy * qy + dz * qz) * inv;
          if (v < 0 || u + v > 1) continue;
          const s = (e2x * qx + e2y * qy + e2z * qz) * inv;
          if (s > near && s < far && s < best) {
            // NQCAM3: only actual pier triangles inside the projected avatar ellipse lose opaque coverage.
            // Raw geometry stays available (opaque=true); physical inside-geometry counters remain unchanged.
            if (!opaque && pier[t] && coverage && coverage(fadeEye,fadeFeet,{x:ax+dx*s,y:ay+dy*s,z:az+dz*s})<.2) continue;
            best = s; api.back = det < 0 && !dbl[t]; api.hit = t;
          }
        }
      }
      const t1 = Math.min(tx, tz);
      if (best <= t1 || t1 >= far) break;
      t0 = t1; if (tx < tz) { ix += sx; tx += ddx; } else { iz += sz; tz += ddz; }
      if (t0 > far) break;
    }
    return best < Infinity ? best : -1;
  }
  // tam giác → feature (id, loại) của bộ dựng khuôn viên, để biết CÁI GÌ che/bị nhìn xuyên
  const feat = new Array(n).fill('?'); { let base = 0; const start = new Map(); for (const [name, buf] of b.buffers) { start.set(name, base); base += buf.i.length / 3; }
    for (const q of b.info.campus.features || []) for (const r of q.ranges || []) { const o = start.get(r.key); if (o === undefined) continue; for (let t = r.start / 3; t < (r.start + r.count) / 3; t++) { feat[o + t] = q.id + ':' + (q.kind || ''); if(q.kind==='arcade-pier')pier[o+t]=1; } } }
  const api = { n, seg, back: false, hit: -1, T, dbl, feat, pier, fade(eye,feet,fn) {fadeEye=eye;fadeFeet=feet;coverage=feet&&typeof fn==='function'?fn:null;} };
  return api;
}

// ---- Va chạm người chơi ở mặt đất như world.js lmPush (2D, mọi solid) + collider tròn + cây ----
function blockIndex(b, C = 2, R = .45) {
  const items = [];
  for (const s of b.pend.solids) items.push({ ring: s.ring, box: boxOf(s.ring) });
  for (const [x, z, r] of b.pend.colliders) items.push({ x, z, r, box: { x0: x - r, x1: x + r, z0: z - r, z1: z + r } });
  for (const [, x, z] of b.pend.plants) items.push({ x, z, r: .55, box: { x0: x - .55, x1: x + .55, z0: z - .55, z1: z + .55 } });
  const grid = new Map(), key = (i, j) => i * 100003 + j;
  for (const it of items) for (let i = Math.floor((it.box.x0 - R) / C); i <= Math.floor((it.box.x1 + R) / C); i++) for (let j = Math.floor((it.box.z0 - R) / C); j <= Math.floor((it.box.z1 + R) / C); j++) {
    const k = key(i, j); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(it);
  }
  return (x, z, r = R) => {
    const l = grid.get(key(Math.floor(x / C), Math.floor(z / C))); if (!l) return false;
    for (const it of l) {
      if (x < it.box.x0 - r || x > it.box.x1 + r || z < it.box.z0 - r || z > it.box.z1 + r) continue;
      if (it.ring) { if (pointIn(it.ring, x, z) || ringGap(it.ring, x, z) < r) return true; }
      else if (Math.hypot(x - it.x, z - it.z) < it.r + r) return true;
    }
    return false;
  };
}

// ---- Lưới đi bộ nhiều tầng theo luật main.js: tryMove (không bước hụt > 1,2 m, bước lên ≤ 1,2 m) + resolveAll (collider
// 2D chỉ áp khi KHÔNG đứng trên sàn cao hơn đất 2,5 m — onHighDeck) ----
export function buildNav(ctx, { step = .25, radius = .44, street = 7, boundaryApron = 0, start = ctx.SITE.yard.centre, playerBlocked = () => false } = {}) {
  const { POLY, SITE, surfaceY, block, b } = ctx;
  const pb = boxOf(POLY), x0 = pb.x0 - street - 1, z0 = pb.z0 - street - 1, nx = Math.ceil((pb.x1 - x0 + street + 1) / step), nz = Math.ceil((pb.z1 - z0 + street + 1) / step);
  // Ngoài tường rào: chỉ dải phố trước cổng chính (cạnh đông) và cổng phụ (cạnh bắc) — nhà hàng xóm không có trong harness.
  const A = POLY.reduce((m, p) => p[0] - p[1] > m[0] - m[1] ? p : m), F = POLY.reduce((m, p) => p[0] + p[1] > m[0] + m[1] ? p : m), D = POLY.reduce((m, p) => -p[0] - p[1] > -m[0] - m[1] ? p : m);
  const ai = POLY.indexOf(A), di = POLY.indexOf(D), north = []; for (let i = ai; ; i = (i + 1) % POLY.length) { north.push(POLY[i]); if (i === di) break; }
  const lineGap = (L, x, z) => { let d = Infinity; for (let i = 1; i < L.length; i++) d = Math.min(d, ringGap([L[i - 1], L[i]], x, z)); return d; };
  const allowed = (x, z) => pointIn(POLY, x, z) || (boundaryApron > 0 && lineGap([...POLY,POLY[0]],x,z) <= boundaryApron) || lineGap([A, F], x, z) <= street || lineGap(north, x, z) <= street;
  const highDeck = (x, z, y) => b.decks.yAt(x, z, y + .3) > LAND_H + 2.5;
  const nodes = new Map(), key = (i, j, y) => (i + j * nx) + ':' + Math.round(y * 100), at = (i, j) => [x0 + i * step, z0 + j * step];
  const okCache = new Map();
  const standable = (i, j, y) => {       // điểm (i,j) ở cao độ mặt y có đứng được không (đã qua va chạm)
    const k = key(i, j, y); let v = okCache.get(k); if (v !== undefined) return v;
    const [x, z] = at(i, j); v = i >= 0 && j >= 0 && i < nx && j < nz && allowed(x, z) && (highDeck(x, z, y) || !block(x, z, radius)) && !playerBlocked(x, z, y, radius); okCache.set(k, v); return v;
  };
  const move = (n, di_, dj) => {
    const i = n.i + di_, j = n.j + dj, [x, z] = at(i, j), s = surfaceY(x, z, n.y);
    if (s < n.y - 1.2 || !standable(i, j, s) || playerBlocked(x, z, n.y, radius)) return null;
    return { i, j, y: s };
  };
  const queue = [], seeds = [SITE.gate, ...SITE.gateWalkways, SITE.sideGate, SITE.yard.centre];
  const push = (q, from) => { const k = key(q.i, q.j, q.y); if (nodes.has(k)) return; const [x, z] = at(q.i, q.j); const n = { ...q, x, z, k, id: nodes.size, from: from ? from.k : null, nb: [] }; nodes.set(k, n); queue.push(n); };
  { const c = start, i = Math.round((c.x - x0) / step), j = Math.round((c.z - z0) / step), y = surfaceY(...at(i, j), c.y ?? LAND_H + .3); if (standable(i, j, y)) push({ i, j, y }, null); }
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let h = 0; h < queue.length; h++) {
    const n = queue[h];
    for (const [a, c] of DIRS) {
      if (a && c && (!move(n, a, 0) || !move(n, 0, c))) continue;
      const q = move(n, a, c); if (!q) continue;
      push(q, n); n.nb.push(key(q.i, q.j, q.y));
    }
  }
  const list = [...nodes.values()];
  return { step, nx, nz, x0, z0, nodes, list, at, key, seeds, allowed, highDeck, standable, move };
}

export function zoneOf(ctx, x, z, y) {
  let best = null;
  for (const t of ctx.terraces) {
    if (x < t.box.x0 || x > t.box.x1 || z < t.box.z0 || z > t.box.z1 || y < t.y0 - .25 || y > t.y1 + .25 || !pointIn(t.ring, x, z)) continue;
    if (!best || t.area < best.area) best = t;
  }
  if (!best) return pointIn(ctx.POLY, x, z) ? 'campus_other' : 'street';
  return best.id.replace(/_room_\d+$/, '_rooms2').replace(/_deck_\d+$/, '_deck').replace(/^(S\d+)_(lower|upper|landing)$/, '$1').replace(/^ground_/, 'g_');
}

// ---- Tuyến phủ kín: tham lam "điểm chưa phủ gần nhất" trên đồ thị đi bộ, phủ bán kính cover ----
export function coverageTour(ctx, nav, { cover = 1.1, start } = {}) {
  const { list, nodes, step } = nav, R = Math.ceil(cover / step);
  const cell = new Map(); for (const n of list) { const k = n.i + n.j * nav.nx; let l = cell.get(k); if (!l) cell.set(k, l = []); l.push(n); }
  const covered = new Uint8Array(list.length); let left = list.length;
  const mark = n => { for (let a = -R; a <= R; a++) for (let c = -R; c <= R; c++) { if (a * a + c * c > R * R) continue; const l = cell.get(n.i + a + (n.j + c) * nav.nx); if (l) for (const m of l) if (!covered[m.id] && Math.abs(m.y - n.y) < .7) { covered[m.id] = 1; left--; } } };
  let cur = start || list[0]; const tour = [cur]; mark(cur);
  const seen = new Int32Array(list.length).fill(-1); let epoch = 0;
  while (left > 0) {
    epoch++; const q = [cur], prev = new Map(); seen[cur.id] = epoch; let goal = null;
    for (let h = 0; h < q.length && !goal; h++) {
      const n = q[h];
      for (const k of n.nb) { const m = nodes.get(k); if (seen[m.id] === epoch) continue; seen[m.id] = epoch; prev.set(m.id, n); if (!covered[m.id]) { goal = m; break; } q.push(m); }
    }
    if (!goal) break;      // phần còn lại không tới được từ đây (một chiều: rơi xuống)
    const leg = []; for (let n = goal; n !== cur; n = prev.get(n.id)) leg.push(n); leg.reverse();
    for (const n of leg) { tour.push(n); mark(n); }
    cur = goal;
  }
  return { tour, uncovered: left };
}

// Làm mượt đường lưới 8 hướng (trung bình trượt), giữ nguyên điểm nếu bản mượt đổi mặt sàn hoặc chạm tường.
export function smoothPath(ctx, nav, tour, win = 3) {
  const out = [];
  for (let i = 0; i < tour.length; i++) {
    let sx = 0, sz = 0, c = 0;
    for (let k = Math.max(0, i - win); k <= Math.min(tour.length - 1, i + win); k++) { if (Math.abs(tour[k].y - tour[i].y) > .6) continue; sx += tour[k].x; sz += tour[k].z; c++; }
    const n = tour[i], x = sx / c, z = sz / c, s = ctx.surfaceY(x, z, n.y);
    out.push(Math.abs(s - n.y) < .02 && nav.allowed(x, z) && (nav.highDeck(x, z, s) || !ctx.block(x, z, .42)) ? [x, z, n.y] : [n.x, n.z, n.y]);
  }
  return out;
}

// updateCamera thật (cùng đường cắt với tests/hff_nq_camera.test.mjs cameraHost) + lộ _tgtS để đo điểm nhìn.
export function cameraHost(ctx, body = ctx.mainBody, index = ctx.fp) {
  const { THREE, surfaceY } = ctx;
  const pState = { pos: new THREE.Vector3(), mounted: null }, camera = new THREE.PerspectiveCamera(60, 16 / 9, .3, 6000);
  const cam = { yaw: 0, pitch: .34, dist: 13, cur: 13, snap: true, occlude: true, lastDrag: -1e9, head: Infinity };
  const made = new Function('THREE', 'pState', 'camera', 'cam', 'fp', 'surfaceY', 'gamehooks', `
    const _tgt = new THREE.Vector3(), _tgtS = new THREE.Vector3(), _des = new THREE.Vector3();
    const wrapPI = a => { while(a > Math.PI) a -= Math.PI*2; while(a < -Math.PI) a += Math.PI*2; return a; };
    ${body}; return { updateCamera, _tgtS };
  `)(THREE, pState, camera, cam, index, surfaceY, { emit() {} });
  return { pState, camera, cam, update: made.updateCamera, tgt: made._tgtS };
}

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// Một lượt đi: pts [[x,z,y]…]; cfg {yaw:'follow'|độ, pitch, dist, speed, aspect}. Trả số đếm theo loại lỗi + theo khu + ví dụ.
export function simulate(ctx, pts, cfg, { examples = 4, onFrame, events = null } = {}) {
  const { surfaceY, tri, fp } = ctx, H = cameraHost(ctx), { pState, camera, cam, update, tgt } = H;
  const speed = cfg.speed ?? 3, aspect = cfg.aspect ?? 932 / 430, follow = cfg.yaw === 'follow';
  camera.aspect = aspect; camera.updateProjectionMatrix();
  const S = { frames: 0, metres: 0, hiddenF: 0, hiddenE: 0, hiddenMax: 0, partF: 0, xrayF: 0, xrayE: 0, tightF: 0, aboveF: 0, aboveE: 0, wallF: 0, pierF: 0, plateF: 0, lowF: 0, clipF: 0, clipE: 0, jumpE: 0, camJumpE: 0, oscE: 0, zoomIns: 0,
    vpopE: 0, tpopE: 0, maxCamDy: 0, maxTgtDy: 0, minBoom: Infinity };
  const zones = {}, ex = {}, zf = {}, why = {}, zoneMetrics = {}; // NQCAM3: per-zone frame counts, not just events
  const metricKeys=['hiddenF','xrayF','wallF','pierF','clipF','jumpE','oscE','aboveF'],previousMetrics=new Float64Array(metricKeys.length);
  const tally = (kind, zone_) => { const id = tri.feat[tri.hit] || '?', k = kind + '|' + zone_ + '|' + id.split(':')[1] + '[' + id.split(':')[0].replace(/_d+(_d+)?$/, '').replace(/d+$/, '#') + ']'; why[k] = (why[k] || 0) + 1; };
  const note = (type, x, z, y, extra) => {
    const zone = zoneOf(ctx, x, z, y), k = type + '|' + zone; zones[k] = (zones[k] || 0) + 1;
    if (events) events.push({ type, zone, f: S.frames, x, y, z, yaw: cam.yaw, cur: cam.cur, c: camera.position.toArray(), ...extra });
    const l = ex[k] || (ex[k] = []); if (l.length < examples && (!l.length || S.frames - l[l.length - 1].f > 90)) l.push({ f: S.frames, p: [+x.toFixed(2), +y.toFixed(2), +z.toFixed(2)], yaw: +(cam.yaw * 180 / Math.PI).toFixed(0), cur: +cam.cur.toFixed(2), c: camera.position.toArray().map(v => +v.toFixed(2)), ...extra });
  };
  let seg = 1, segT = 0, x = pts[0][0], z = pts[0][1], y = pts[0][2], vy = 0;
  const dirAt = () => { let k = Math.min(seg, pts.length - 1); while (k < pts.length - 1 && Math.hypot(pts[k][0] - x, pts[k][1] - z) < .8) k++; return [pts[k][0] - x, pts[k][1] - z]; };
  Object.assign(cam, { pitch: cfg.pitch ?? .34, dist: cfg.dist ?? 13, cur: cfg.dist ?? 13, snap: true });
  { const [dx, dz] = dirAt(); cam.yaw = follow ? Math.atan2(-dx, -dz) : cfg.yaw * Math.PI / 180; }
  pState.pos.set(x, y, z); for (let i = 0; i < 90; i++) update(DT);
  let xrun = 0, arun = 0, wrun = 0, zone = '', zoneAt = -99;
  let prevCur = cam.cur, prevCam = camera.position.clone(), prevTgtY = tgt.y, prevCamY = camera.position.y, streak = 0, clipRun = 0, falling = false, lastTurn = cam.cur, ins = [], prevYaw = cam.yaw;
  const hh = .3 * Math.tan(30 * Math.PI / 180), hw = hh * aspect, m = camera.matrixWorld.elements;
  while (seg < pts.length) {
    // tiến speed·dt dọc tuyến
    let go = speed * DT; const px = x, pz = z;
    while (seg < pts.length && go > 0) {
      const ax = pts[seg - 1][0], az = pts[seg - 1][1], bx = pts[seg][0], bz = pts[seg][1], L = Math.hypot(bx - ax, bz - az);
      if (segT + go < L) { segT += go; go = 0; x = ax + (bx - ax) * segT / L; z = az + (bz - az) * segT / L; }
      else { go -= L - segT; segT = 0; x = bx; z = bz; if (Math.abs(pts[seg][2] - y) > 1.5) { y = pts[seg][2]; vy = 0; } seg++; }
    }
    const moved = Math.hypot(x - px, z - pz); S.metres += moved;
    const gy = surfaceY(x, z, y); vy -= 26 * DT; y += vy * DT; if (y <= gy) { y = gy; vy = 0; }
    pState.pos.set(x, y, z);
    if (follow) { const [dx, dz] = dirAt(); if (Math.hypot(dx, dz) > .05) cam.yaw += Math.max(-2.5 * DT, Math.min(2.5 * DT, wrap(Math.atan2(-dx, -dz) - cam.yaw))); }
    update(DT); S.frames++;
    const c = camera.position, cx = c.x, cy = c.y, cz = c.z;
    if (S.frames - zoneAt >= 15) { zone = zoneOf(ctx, x, z, y); zoneAt = S.frames; } zf[zone] = (zf[zone] || 0) + 1;
    tri.fade(c,pointIn(ctx.fadeRing,x,z)?pState.pos:null,ctx.CV?.pierCoverage); // NQCAM3: base module has no dither; identical triangle matrix
    // 1. người chơi bị che (ngực VÀ đầu) / che một phần
    const chest = tri.seg(cx, cy, cz, x, y + 1.2, z, .3, .3) >= 0, head = chest && tri.seg(cx, cy, cz, x, y + 1.7, z, .3, .3) >= 0;
    if (chest) S.partF++;
    if (head) { S.hiddenF++; tally('hid', zone); streak++; if (streak === 31) { S.hiddenE++; note('hidden>0.5s', x, z, y, { by: tri.feat[tri.hit] }); } S.hiddenMax = Math.max(S.hiddenMax, streak); } else streak = 0;
    // 2. camera trên trần/mái của chỗ người chơi đang đứng
    const ceil = fp.ceilingAt ? fp.ceilingAt(x, z, y + .5) : Infinity;
    if (Number.isFinite(ceil) && cy > ceil - .05) { S.aboveF++; if (++arun === 31) { S.aboveE++; note('aboveRoof>0.5s', x, z, y); } } else arun = 0;
    // 2b. camera ở trong/sau khối: mặt đầu tiên giữa camera và đầu người chơi là mặt lưng bị cull (nhìn xuyên tường)
    if (tri.seg(cx, cy, cz, x, y + 1.7, z, 0, .3, true) >= 0 && tri.back) { S.xrayF++; tally('xray', zone); if (++xrun === 13) { S.xrayE++; note('xray>0.2s', x, z, y, { by: tri.feat[tri.hit] }); } } else xrun = 0;
    if (cam.cur < 1.19 && cam.dist >= 3) { S.tightF++; why['tight|' + zone] = (why['tight|' + zone] || 0) + 1; }
    // 3. camera trong khối đặc (tường / trụ mảnh) hoặc trong tấm sàn
    { let inside = 0; for (const s of ctx.solids) { if (cx < s.box.x0 || cx > s.box.x1 || cz < s.box.z0 || cz > s.box.z1 || cy > s.top - .02 || !pointIn(s.ring, cx, cz)) continue; inside = s.thin ? 2 : 1; break; }
      if (inside === 2) S.pierF++; else if (inside) S.wallF++; if (inside && !wrun) note(inside === 2 ? 'inPier' : 'inWall', x, z, y); wrun = inside; }
    if (cy < LAND_H + .3) { S.lowF++; note('belowGround', x, z, y); }
    // 4. mặt phẳng gần (0,3 m) cắt hình học: 4 tia tới góc + 4 cạnh khung gần
    {
      camera.updateMatrixWorld();
      const fx = -m[8], fy = -m[9], fz = -m[10], rx = m[0], ry = m[1], rz = m[2], ux = m[4], uy = m[5], uz = m[6];
      let hit = false; const K = [];
      for (const [a, b_] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.push([cx + fx * .3 + rx * hw * a + ux * hh * b_, cy + fy * .3 + ry * hw * a + uy * hh * b_, cz + fz * .3 + rz * hw * a + uz * hh * b_]);
      for (let q = 0; q < 4 && !hit; q++) hit = tri.seg(cx, cy, cz, ...K[q]) >= 0 || tri.seg(...K[q], ...K[(q + 1) % 4]) >= 0;
      if (hit) { S.clipF++; tally('clip', zone); clipRun++; if (clipRun === 4) { S.clipE++; note('nearClip', x, z, y, { by: tri.feat[tri.hit] }); } } else clipRun = 0;
    }
    // 5. cần boom nhảy / camera nhảy / thụt ra thụt vào
    const d = cam.cur - prevCur;
    if (Math.abs(d) > 3) { S.jumpE++; note('boomJump', x, z, y, { from: +prevCur.toFixed(2) }); }
    const camMove = c.distanceTo(prevCam) - moved - Math.abs(wrap(cam.yaw - prevYaw)) * Math.max(cam.cur, prevCur);
    if (camMove > 3 && Math.abs(d) <= 3) { S.camJumpE++; note('camJump', x, z, y); }
    if (d < -.02) { if (!falling) { falling = true; lastTurn = prevCur; } }
    else if (d > .005 && falling) {
      falling = false;
      if (lastTurn - prevCur > .5) { S.zoomIns++; ins.push(S.frames); while (ins.length && S.frames - ins[0] > 300) ins.shift(); if (ins.length >= 3) { S.oscE++; note('oscillation', x, z, y); ins = []; } }
    }
    // 6. giật dọc: camera (chỉ khi cần boom đứng yên — co/nhả cần boom tự nó đổi cao độ camera) và điểm nhìn
    const camDy = Math.abs(cy - prevCamY), tgtDy = Math.abs(tgt.y - prevTgtY);
    if (Math.abs(d) < .02) { S.maxCamDy = Math.max(S.maxCamDy, camDy); if (camDy > .12) { S.vpopE++; note('camYpop', x, z, y, { dy: +camDy.toFixed(3) }); } }
    S.maxTgtDy = Math.max(S.maxTgtDy, tgtDy); if (tgtDy > .1) { S.tpopE++; note('lookYpop', x, z, y, { dy: +tgtDy.toFixed(3) }); }
    S.minBoom = Math.min(S.minBoom, cam.cur);
    prevCur = cam.cur; prevCam.copy(c); prevCamY = cy; prevTgtY = tgt.y; prevYaw = cam.yaw;
    const zm=zoneMetrics[zone]||(zoneMetrics[zone]=Object.fromEntries(metricKeys.map(k=>[k,0])));
    for(let i=0;i<metricKeys.length;i++){const k=metricKeys[i];zm[k]+=S[k]-previousMetrics[i];previousMetrics[i]=S[k];}
    if (onFrame) onFrame({ x, y, z, cam, camera, S, chest, head });
  }
  return { cfg, S, zones, ex, zf, why, zoneMetrics };
}

export function matrix(quick = false) {
  const out = [], yaws = ['follow', 0, 45, 90, 135, 180, 225, 270, 315];
  if (quick) { for (const yaw of ['follow', 0, 90, 180, 270]) out.push({ yaw, pitch: .34, dist: 13, speed: 3 }); return out; }
  for (const speed of [3, 7]) for (const dist of [3, 13, 40]) for (const pitch of [-.15, .34, 1.25]) for (const yaw of yaws) out.push({ yaw, pitch, dist, speed });
  for (const yaw of ['follow', 0, 90, 180, 270]) out.push({ yaw, pitch: .34, dist: 90, speed: 3 });       // > 40 m: camera bay, không chống che ngoài trời (thiết kế); dưới trần vẫn chống che
  for (const yaw of yaws) out.push({ yaw, pitch: .34, dist: 13, speed: .8 });                              // đi chậm
  for (const yaw of yaws) out.push({ yaw, pitch: .34, dist: 13, speed: 3, rev: true });                    // đi ngược chiều (xuống thang…)
  return out;
}
export const cfgName = c => `y${c.yaw}_p${c.pitch}_d${c.dist}_v${c.speed}${c.rev ? '_rev' : ''}`;

export async function routes(ctx) {
  const nav = buildNav(ctx), { tour, uncovered } = coverageTour(ctx, nav), pts = smoothPath(ctx, nav, tour);
  return { nav, pts, uncovered };
}

function merge(results) {
  const total = {}, zones = {}, ex = {}, zf = {}, why = {}, zoneMetrics = {};
  for (const r of results) {
    for (const [k, v] of Object.entries(r.S)) total[k] = k.startsWith('max') || k === 'hiddenMax' ? Math.max(total[k] ?? 0, v) : k === 'minBoom' ? Math.min(total[k] ?? Infinity, v) : (total[k] || 0) + v;
    for (const [k, v] of Object.entries(r.zones)) zones[k] = (zones[k] || 0) + v;
    for (const [k, v] of Object.entries(r.zf || {})) zf[k] = (zf[k] || 0) + v;
    for (const [k, v] of Object.entries(r.why || {})) why[k] = (why[k] || 0) + v;
    for(const [zone,row] of Object.entries(r.zoneMetrics||{})){const target=zoneMetrics[zone]||(zoneMetrics[zone]={});for(const [k,v]of Object.entries(row))target[k]=(target[k]||0)+v;}
    for (const [k, l] of Object.entries(r.ex)) { const o = ex[k] || (ex[k] = []); for (const e of l) if (o.length < 6) o.push({ cfg: cfgName(r.cfg), ...e }); }
  }
  return { total, zones, ex, zf, why, zoneMetrics };
}

if (process.argv[1] && path.resolve(process.argv[1]) === HERE) {
  const arg = n => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1] ?? true; };
  const quick = !!arg('quick'), jobs = +(arg('jobs') || 8), out = arg('out'), only = arg('only'), worker = arg('worker');
  const ctx = await setup(), R = await routes(ctx);
  let cfgs = matrix(quick); if (typeof only === 'string') cfgs = cfgs.filter(c => cfgName(c).includes(only));
  if (worker !== null) {
    const [w, n] = String(worker).split('/').map(Number), res = [];
    for (let i = w; i < cfgs.length; i += n) { const c = cfgs[i]; res.push(simulate(ctx, c.rev ? R.pts.slice().reverse() : R.pts, c)); }
    fs.writeFileSync(out, JSON.stringify(res));
  } else {
    const t0 = Date.now(), byZone = {};
    for (const n of R.nav.list) { const zn = zoneOf(ctx, n.x, n.z, n.y); byZone[zn] = (byZone[zn] || 0) + 1; }
    let len = 0; for (let i = 1; i < R.pts.length; i++) len += Math.hypot(R.pts[i][0] - R.pts[i - 1][0], R.pts[i][1] - R.pts[i - 1][1]);
    console.log('NAV ' + JSON.stringify({ nodes: R.nav.list.length, tourPts: R.pts.length, tourMetres: +len.toFixed(0), uncovered: R.uncovered, tris: ctx.tri.n, cfgs: cfgs.length }));
    console.log('NAV_ZONES ' + JSON.stringify(byZone));
    const tmp = (out || path.join(process.cwd(), 'cam_audit.json')).replace(/\.json$/, ''), n = Math.min(jobs, cfgs.length);
    const parts = await Promise.all(Array.from({ length: n }, (_, w) => new Promise((ok, bad) => {
      const file = `${tmp}.w${w}.json`, args = [HERE, '--worker', `${w}/${n}`, '--out', file]; if (quick) args.push('--quick'); if (typeof only === 'string') args.push('--only', only);
      spawn(process.execPath, args, { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, NODE_NO_WARNINGS: '1' } }).on('exit', code => { if (code) return bad(Error('worker ' + w + ' exit ' + code)); const r = JSON.parse(fs.readFileSync(file, 'utf8')); fs.unlinkSync(file); ok(r); });
    })));
    const results = parts.flat(), all = merge(results);
    const groups = {}; for (const r of results) { const g = r.cfg.dist > 40 ? 'drone90' : r.cfg.rev ? 'reverse' : r.cfg.speed < 1 ? 'slow' : 'main'; (groups[g] || (groups[g] = [])).push(r); }
    const summary = { root: ctx.root, seconds: (Date.now() - t0) / 1000, passes: results.length, nav: { nodes: R.nav.list.length, tourMetres: +len.toFixed(0), byZone }, total: all.total, groups: Object.fromEntries(Object.entries(groups).map(([g, l]) => [g, merge(l).total])), zones: all.zones, zoneFrames: all.zf, why: all.why, groupWhy: Object.fromEntries(Object.entries(groups).map(([g, l]) => [g, merge(l).why])), groupZoneFrames: Object.fromEntries(Object.entries(groups).map(([g, l]) => [g, merge(l).zf])), ex: all.ex,
      zoneMetrics:all.zoneMetrics, groupZoneMetrics:Object.fromEntries(Object.entries(groups).map(([g,l])=>[g,merge(l).zoneMetrics])),
      perCfg: results.map(r => ({ cfg: cfgName(r.cfg), ...r.S })) };
    if (out) fs.writeFileSync(out, JSON.stringify(summary, null, 1));
    console.log('TOTAL ' + JSON.stringify(all.total));
    for (const [g, l] of Object.entries(groups)) console.log('GROUP ' + g + ' ' + JSON.stringify(merge(l).total));
    const top = Object.entries(all.zones).sort((a, c) => c[1] - a[1]).slice(0, 60);
    console.log('ZONES ' + top.map(([k, v]) => k + '=' + v).join('  '));
  }
}
