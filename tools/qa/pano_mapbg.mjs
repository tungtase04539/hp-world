// pano_mapbg.mjs — xuất nền bản đồ trung tâm (đường, nhà, nước, địa danh) từ js/mapdata.js ra JSON cho pano_stats.py vẽ.
// Dùng: node tools/qa/pano_mapbg.mjs <out.json> [x1 z1 x2 z2]   (mặc định khung bao 551 pano ± 150 m do pano_stats truyền vào)
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '..');
const m = await import(pathToFileURL(path.join(root, 'js', 'mapdata.js')).href);
const [out, ...b] = process.argv.slice(2);
if (!out) { console.error('dùng: node tools/qa/pano_mapbg.mjs <out.json> [x1 z1 x2 z2]'); process.exit(2); }
const [x1, z1, x2, z2] = b.length === 4 ? b.map(Number) : [-1e9, -1e9, 1e9, 1e9];
const inBox = (pts) => pts.some(([x, z]) => x >= x1 && x <= x2 && z >= z1 && z <= z2);
const res = {
  roads: (m.ROADS_DT || []).filter((r) => inBox(r.pts)).map((r) => ({ c: r.c, pts: r.pts })),
  buildings: (m.BUILDINGS || []).filter((r) => inBox(r.p)).map((r) => r.p),
  water: (m.WATER || []).filter((w) => inBox(w.pts)).map((w) => w.pts),
  lm: Object.entries(m.LM || {}).filter(([, [x, z]]) => x >= x1 && x <= x2 && z >= z1 && z <= z2),
};
fs.writeFileSync(out, JSON.stringify(res));
console.log(JSON.stringify({ roads: res.roads.length, buildings: res.buildings.length, water: res.water.length, lm: res.lm.length }));
