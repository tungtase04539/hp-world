#!/usr/bin/env node
// tools/promo/lint.mjs — KIỂM TĨNH đường máy của shots.json bằng DỮ LIỆU THẬT của game, không cần GPU/trình duyệt (PROMO1):
// địa hình js/terrain.js (groundHeightNoDeck = __hp.gh), 44 nghìn footprint nhà thật RB01 (js/buildings_real.js) + đa giác địa
// danh (js/footprints.js, cùng mã mà camera trong game dùng), cây OSM thưa (mapdata TREES).
//   node tools/promo/lint.mjs [--shots <file.json>] [--only id,…] [--json]
// GIỚI HẠN (phần còn lại kiểm trong trang lúc quay — runtime.mjs precheck): không có cờ D.dead của nhà bị gỡ lúc dựng (lint
// có thể báo chạm một nhà game không vẽ), không có cây thủ tục (__hpTreeRecs), không có mặt cầu/vòm cầu, không có khối
// địa danh tự dựng (world.lmMasses). Địa danh được cộng thêm ROOF_MARGIN m cho mái/tháp.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createCamera, sampleCamera, checkClearance, makeRail } from './camera.mjs';
import { loadShots, validateShotList, validateFilm, subjectSpeed, BUILD_RADIUS } from './shots.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const JS = pathToFileURL(path.resolve(HERE, '..', '..', 'js') + path.sep).href;
export const ROOF_MARGIN = 6;

let _surface = null;
export async function staticSurface() {
  if (_surface) return _surface;
  const [T, R, B, F] = await Promise.all([import(JS + 'terrain.js'), import(JS + 'buildings_real.js'), import(JS + 'buildings_data.js'), import(JS + 'footprints.js')]);
  const D = B.decodeRB(R.RB_B64), quiet = console.log;
  console.log = () => {};                                             // footprintIndex in một dòng thống kê
  let fp; try { fp = F.footprintIndex({ rbData: D, rbGrid: B.makeFootprintGrid(D) }); } finally { console.log = quiet; }
  _surface = {
    ground: (x, z) => T.groundHeightNoDeck(x, z),
    top: (x, z) => { const l = fp.landmarkAt(x, z); return Math.max(fp.topAt(x, z), l ? l.top + ROOF_MARGIN : -1); },
    trees: T.TREES.map((t) => [t[0], t[1]]),
    blocked: (x, z) => fp.blocked(x, z),
    roads: T.ROADS_DT,
  };
  return _surface;
}

// khoảng cách tới tim đường gần nhất (m) — để cảnh báo điểm neo người chơi ẩn nằm giữa lòng đường (xe sẽ tránh/phanh)
function roadDistance(roads, x, z, within = 12) {
  let best = Infinity;
  for (const r of roads) {
    if (r.c === 'h' || r.c === 'w') continue;
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i];
      if (Math.min(a[0], b[0]) - within > x || Math.max(a[0], b[0]) + within < x || Math.min(a[1], b[1]) - within > z || Math.max(a[1], b[1]) + within < z) continue;
      const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
      best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
    }
  }
  return best;
}

export function lintShot(shot, surface, { aspect = 16 / 9 } = {}) {
  if (shot.camera.move === 'game') return { id: shot.id, ok: true, skipped: 'camera game', violations: [], warnings: [], stats: {} };
  const cam = createCamera(shot.camera, { duration: shot.duration, aspect, seed: 1, ground: surface.ground });
  let subjectAt = null;
  const sub = shot.subject;
  if (sub) {
    if (sub.rail) { const rail = makeRail(sub.rail, { speed: subjectSpeed(sub), start: sub.start ?? 0 }); subjectAt = (t) => { const r = rail.at(t); return { pos: [r.x, surface.ground(r.x, r.z), r.z], yaw: r.heading }; }; }
    else subjectAt = () => ({ pos: [sub.at[0], surface.ground(sub.at[0], sub.at[1]), sub.at[1]], yaw: (sub.yawDeg || 0) * Math.PI / 180 });
  }
  const samples = sampleCamera(cam, { duration: shot.duration, fps: 30, subjectAt });
  const rep = checkClearance(samples, surface, { maxRadius: BUILD_RADIUS, skip: shot.clearance ? [...shot.clearance.skip, ...(shot.clearance.staticSkip || [])] : [] });
  const pts = sub ? (sub.rail || [sub.at]) : [shot.anchor];
  for (const p of pts) {
    if (surface.blocked(p[0], p[1])) rep.warnings.push({ kind: 'anchor-in-building', detail: `điểm (${p}) nằm trong footprint nhà/địa danh` });
    if (surface.ground(p[0], p[1]) < 0.3) rep.warnings.push({ kind: 'anchor-in-water', detail: `điểm (${p}) nằm trên nước` });
  }
  if (!sub && surface.roads && roadDistance(surface.roads, shot.anchor[0], shot.anchor[1]) < 4) rep.warnings.push({ kind: 'anchor-on-road', detail: `anchor (${shot.anchor}) cách tim đường < 4 m: xe NPC sẽ tránh người chơi ẩn` });
  return { id: shot.id, ...rep };
}

export async function lintShots(shots, opts) {
  const surface = await staticSurface();
  return shots.map((s) => lintShot(s, surface, opts));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2), get = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
  const doc = loadShots(path.resolve(get('--shots', path.join(HERE, 'shots.json')))), v = doc.film ? validateFilm(doc) : validateShotList(doc);
  if (!v.ok) { console.error('shots.json KHÔNG HỢP LỆ:\n  ' + v.errors.join('\n  ')); process.exit(2); }
  const only = get('--only', null), shots = only ? doc.shots.filter((s) => only.split(',').includes(s.id)) : doc.shots;
  const reps = await lintShots(shots, doc.film ? { aspect: 3 / 4 } : undefined);
  if (argv.includes('--json')) console.log(JSON.stringify(reps, null, 2));
  else for (const r of reps) {
    console.log(`${r.ok ? 'OK  ' : 'LỖI '} ${r.id.padEnd(28)} ${r.skipped ? r.skipped : `cao tối thiểu ${r.stats.minAgl} m · tốc độ máy ≤ ${r.stats.maxSpeed} m/s · che ${Math.round(r.stats.occluded * 100)} %`}`);
    for (const x of r.violations) console.log(`       ✗ ${x.kind} t=${x.t}–${x.t1}s tại (${x.pos}) — ${x.detail}`);
    for (const x of r.warnings) console.log(`       ! ${x.kind}${x.t !== undefined ? ` t=${x.t}s` : ''} — ${x.detail}`);
  }
  process.exit(reps.every((r) => r.ok) ? 0 : 1);
}
