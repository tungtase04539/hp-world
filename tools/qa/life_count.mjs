// tools/qa/life_count.mjs — Đợt 6 W6-D: ĐẾM cây / xe máy đỗ / ô tô đỗ của GAME trong đúng khung ảnh từng view (nêm ±48,4° quanh
// hướng la bàn, nửa trái/phải, tầm như tools/gen_view_evidence.mjs, tia không bị nhà thật RB che) rồi so với SỐ ĐẾM đọc từ ảnh
// Street View thật (audit/pano_read_v1). Không cần giám khảo: đo trực tiếp "số lượng có khớp ảnh không" theo từng view-nửa.
// usage: node tools/qa/life_count.mjs --port 8863 --out <x.json> [--read audit/pano_read_v1] [--ids ids.json] [--quality full]
//   (mở game qua launch.mjs openGame — tự xin khoá GPU; HPW_GPU=dgpu để dùng RTX 4060). Cần hook QA window.__hpTreeRecs (W6-D).
// In: tổng game/ảnh, MAE, r Pearson theo view-nửa cho cây (near+mid, bỏ bụi/chậu), xe máy, ô tô; ghi chi tiết từng view vào --out.
import fs from 'fs';
import path from 'path';
import { openGame, args } from './launch.mjs';
import { rbGrid } from '../../js/rbdata.js';

const A = args();
const PORT = +A.get('port', 8863), READ = A.get('read', 'audit/pano_read_v1'), OUT = A.get('out', 'life_count.json');
const IDS = A.get('ids', null) ? new Set(JSON.parse(fs.readFileSync(A.get('ids'), 'utf8'))) : null;
const AE = JSON.parse(fs.readFileSync('audit/audit_enriched.json', 'utf8'));
const CAM = new Map(AE.map((e) => [e.id, [+e.X, +e.Z]]));
const views = [];
for (const f of fs.readdirSync(READ).filter((f) => /^pano_\d+_h\d{3}\.json$/.test(f)).sort()) {
  const j = JSON.parse(fs.readFileSync(path.join(READ, f), 'utf8'));
  if (!j.usable || (IDS && !IDS.has(j.pano))) continue;
  const c = CAM.get(j.pano); if (!c) continue;
  const half = [0, 0];
  for (const g of (j.trees && j.trees.groups) || []) {
    if (g.depth === 'far' || g.species === 'shrub_potted') continue;
    if (g.side === 'left') half[0] += g.count; else if (g.side === 'right') half[1] += g.count; else { half[0] += g.count / 2; half[1] += g.count / 2; }
  }
  const sl = j.streetLife || {}, b = sl.parkedMotorbikes || {}, cr = sl.parkedCars || {};
  views.push({ id: j.id, X: c[0], Z: c[1], H: j.heading, real: { tree: half,
    bike: [(b.left || 0) + (b.ahead || 0) / 2, (b.right || 0) + (b.ahead || 0) / 2], car: [(cr.left || 0) + (cr.ahead || 0) / 2, (cr.right || 0) + (cr.ahead || 0) / 2] } });
}
console.error(`[life_count] ${views.length} view đọc ảnh`);
const g = await openGame({ port: PORT, quality: A.get('quality', 'full'), start: true });
let dump = null;
try {
  if (!g.hpReadyMs) throw new Error('game không lên: ' + g.errors.join(' | '));
  for (let i = 0; i < 60 && !dump; i++) {
    dump = await g.pg.evaluate(() => {
      if (!window.__hpTreeRecs || !window.__hpProps) return null;
      const L = window.__hpProps.lists, P = (a) => a.map((b) => [+b.x.toFixed(1), +b.z.toFixed(1)]);
      return { trees: window.__hpTreeRecs(), bikes: P([...L.bikes, ...(L.bikesCov || [])]), cars: P(L.cars), carRej: window.__hpProps.stats.carRej, bikeRej: window.__hpProps.stats.bikeRej, tier: window.__hp.tier, gpu: window.__hp.gpu };
    });
    if (!dump) await g.pg.waitForTimeout(1000);
  }
  if (!dump) throw new Error('thiếu hook __hpTreeRecs/__hpProps');
} finally { await g.close(); }
const G = rbGrid();
const occluded = (cx, cz, x, z) => {
  const d = Math.hypot(x - cx, z - cz); if (d < 4) return false;
  const n = Math.floor((d - 1.5) / 1.5);
  for (let k = 1; k <= n; k++) { const t = (k * 1.5) / d; if (G.at(cx + (x - cx) * t, cz + (z - cz) * t) >= 0) return true; }
  return false;
};
const grid = (pts) => { const m = new Map(); for (const p of pts) { const k = Math.floor(p[0] / 32) * 100003 + Math.floor(p[1] / 32); let a = m.get(k); if (!a) m.set(k, (a = [])); a.push(p); } return m; };
const GT = grid(dump.trees), GB = grid(dump.bikes), GC = grid(dump.cars);
const HF = 48.4 * Math.PI / 180;
const count = (M, v, d0, d1) => {
  const h = v.H * Math.PI / 180, fx = Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h), out = [0, 0];
  const ci = Math.floor(v.X / 32), cj = Math.floor(v.Z / 32), r = Math.ceil(d1 / 32);
  for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) for (const p of M.get(i * 100003 + j) || []) {
    const dx = p[0] - v.X, dz = p[1] - v.Z, d = Math.hypot(dx, dz); if (d < d0 || d > d1) continue;
    const a = dx * fx + dz * fz; if (a <= 0) continue;
    const th = Math.atan2(dx * rx + dz * rz, a); if (Math.abs(th) > HF) continue;
    if (occluded(v.X, v.Z, p[0], p[1])) continue;
    out[th < 0 ? 0 : 1]++;
  }
  return out;
};
const K = { tree: [GT, 4, 60], bike: [GB, 3, 40], car: [GC, 4, 45] };
const res = {};
for (const v of views) { v.game = {}; for (const [k, [M, d0, d1]] of Object.entries(K)) v.game[k] = count(M, v, d0, d1); }
const stat = (k) => {
  const a = [], b = []; for (const v of views) for (const s of [0, 1]) { a.push(v.game[k][s]); b.push(v.real[k][s]); }
  const n = a.length, ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n;
  let sab = 0, saa = 0, sbb = 0, mae = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; mae += Math.abs(a[i] - b[i]); }
  const zeroOK = a.filter((x, i) => (x === 0) === (b[i] === 0)).length / n;
  return { game: +(ma * n).toFixed(0), real: +(mb * n).toFixed(0), ratio: +(ma / mb).toFixed(2), mae: +(mae / n).toFixed(2), r: +(sab / Math.sqrt(saa * sbb || 1)).toFixed(3), zeroAgree: +zeroOK.toFixed(3) };
};
for (const k of Object.keys(K)) res[k] = stat(k);
const out = { at: new Date().toISOString(), port: PORT, tier: dump.tier, gpu: dump.gpu, nViewHalves: views.length * 2, totals: { trees: dump.trees.length, bikes: dump.bikes.length, cars: dump.cars.length, carRej: dump.carRej, bikeRej: dump.bikeRej }, res, views: views.map((v) => ({ id: v.id, real: v.real, game: v.game })) };
fs.writeFileSync(OUT, JSON.stringify(out));
console.log(JSON.stringify({ tier: out.tier, gpu: out.gpu, n: out.nViewHalves, totals: out.totals, ...res }));
