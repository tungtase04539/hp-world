// pano_geom_check.mjs — kiểm bằng HÌNH HỌC (không LLM) giả thuyết "camera dí sát/nằm trong nhà game" cho view pano_full.
// Với mỗi view (pano × hướng): tia từ vị trí camera pano theo hướng nhìn (giữa ± 10°, và cả nón ± 40°) → khoảng cách tới
// cạnh footprint gần nhất trong js/buildings_real.js (nhà Overture + nhà SINH). Đồng thời: camera có nằm TRONG footprint không.
// Dùng: node tools/qa/pano_geom_check.mjs <per_view.csv> <out.json> [views_all.json]
// Quy ước hướng (khớp tools/qa/audit_views.mjs / shoot.mjs): h = 0 → bắc = −Z, h = 90 → đông = +X.
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '..');
const { rbData } = await import(pathToFileURL(path.join(root, "js", "rbdata.js")).href);
const { FLAG } = await import(pathToFileURL(path.join(root, 'js', 'buildings_data.js')).href);
const [csvFile, outFile, viewsFile = 'C:/Users/Admin/hp-world-work/pano_full/views_all.json'] = process.argv.slice(2);
if (!csvFile || !outFile) { console.error('dùng: node tools/qa/pano_geom_check.mjs <per_view.csv> <out.json> [views_all.json]'); process.exit(2); }

const D = rbData();
// lưới 20 m → danh sách cạnh
const CELL = 20, grid = new Map();
const key = (i, j) => i * 100003 + j;
for (let b = 0; b < D.nB; b++) {
  for (let v = D.vStart[b]; v < D.vStart[b + 1]; v++) {
    const w = v + 1 < D.vStart[b + 1] ? v + 1 : D.vStart[b];
    const x1 = D.x[v], z1 = D.z[v], x2 = D.x[w], z2 = D.z[w];
    const i0 = Math.floor(Math.min(x1, x2) / CELL), i1 = Math.floor(Math.max(x1, x2) / CELL);
    const j0 = Math.floor(Math.min(z1, z2) / CELL), j1 = Math.floor(Math.max(z1, z2) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push([x1, z1, x2, z2, b]); }
  }
}
function edgesNear(x, z, r) {
  const out = new Set();
  for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
    for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) for (const e of grid.get(key(i, j)) || []) out.add(e);
  return [...out];
}
function ray(x, z, dx, dz, edges, maxD) {
  let best = maxD, bb = -1;
  for (const [x1, z1, x2, z2, b] of edges) {
    const ex = x2 - x1, ez = z2 - z1, den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((x1 - x) * ez - (z1 - z) * ex) / den, u = ((x1 - x) * dz - (z1 - z) * dx) / den;
    if (t > 0 && t < best && u >= 0 && u <= 1) { best = t; bb = b; }
  }
  return [best, bb];
}
function polyHit(b, px, pz) {   // khớp citygen panoHit: trong đa giác HOẶC cách cạnh < 0,5 m → citygen GIẾT nhà này lúc dựng
  const s0 = D.vStart[b], n = D.vStart[b + 1] - s0;
  let c = false, d2 = 1e9;
  for (let v = 0, w = n - 1; v < n; w = v++) {
    const ax = D.x[s0 + w], az = D.z[s0 + w], bx = D.x[s0 + v], bz = D.z[s0 + v];
    if ((bz > pz) !== (az > pz) && px < ((ax - bx) * (pz - bz)) / (az - bz) + bx) c = !c;
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
    let t = ((px - ax) * dx + (pz - az) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    d2 = Math.min(d2, (px - ax - dx * t) ** 2 + (pz - az - dz * t) ** 2);
  }
  return c || d2 < 0.25;
}
// nhà citygen giết vì chứa/sát MỘT camera pano bất kỳ (PANO_CAM) — bỏ khỏi phép tia như game thật
const { PANO_CAM } = await import(pathToFileURL(path.join(root, 'js', 'panoclear.js')).href);
const dead = new Set();
for (const [px, pz] of PANO_CAM) for (const e of edgesNear(px, pz, 25)) if (!dead.has(e[4]) && polyHit(e[4], px, pz)) dead.add(e[4]);

const views = JSON.parse(fs.readFileSync(viewsFile, 'utf8'));
const pos = new Map(views.map((v) => [v.id, v]));
const rows = fs.readFileSync(csvFile, 'utf8').trim().split(/\r?\n/);
const hdr = rows[0].split(',');
const out = [];
for (const line of rows.slice(1)) {
  const c = line.split(','), o = Object.fromEntries(hdr.map((h, i) => [h, c[i]]));
  const v = pos.get(o.id); if (!v) continue;
  const edges = edgesNear(v.X, v.Z, 60).filter((e) => !dead.has(e[4]));
  const dist = (deg) => { const a = ((v.h + deg) * Math.PI) / 180; return ray(v.X, v.Z, Math.sin(a), -Math.cos(a), edges, 60); };
  const centre = [-10, 0, 10].map((d) => dist(d)[0]);
  const cone = []; for (let d = -40; d <= 40; d += 5) cone.push(dist(d)[0]);
  const [d0, b0] = dist(0);
  out.push({ id: o.id, pct: +o.matchPct, clean: o.clean === 'True',
    dCentre: +Math.min(...centre).toFixed(1), dConeMed: +cone.sort((a, b) => a - b)[Math.floor(cone.length / 2)].toFixed(1),
    hitSynth: b0 >= 0 ? !!(D.flags[b0] & FLAG.SYNTH) : null, hitFloors: b0 >= 0 ? D.floors[b0] : null });
}
// tóm tắt theo ngưỡng khoảng cách giữa khung
const clean = out.filter((r) => r.clean);
const mean = (a) => (a.length ? +(a.reduce((s, x) => s + x, 0) / a.length).toFixed(2) : null);
const bins = [[0, 3], [3, 6], [6, 10], [10, 20], [20, 61]];
const byDist = bins.map(([a, b]) => { const s = clean.filter((r) => r.dCentre >= a && r.dCentre < b); return { range: `${a}-${b} m`, n: s.length, meanPct: mean(s.map((r) => r.pct)), share: +(s.length / clean.length).toFixed(3) }; });
const worst = [...clean].sort((a, b) => a.pct - b.pct).slice(0, 100);
const summary = { n: clean.length, deadByPanoCam: dead.size, byCentreDist: byDist,
  worst100_dCentreLt6: worst.filter((r) => r.dCentre < 6).length,
  worst100_hitSynth: worst.filter((r) => r.dCentre < 6 && r.hitSynth).length,
  all_dCentreLt6: clean.filter((r) => r.dCentre < 6).length, all_dCentreLt6_hitSynth: clean.filter((r) => r.dCentre < 6 && r.hitSynth).length };
fs.writeFileSync(outFile, JSON.stringify({ summary, rows: out }, null, 0));
console.log(JSON.stringify(summary));
