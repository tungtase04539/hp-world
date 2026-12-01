// E3b: bảng theo tâm diện tích (0,1 m), giữ nhóm nếu tâm trùng; không dùng chỉ số RB làm danh tính.
// node tools/qa/e3b/rb_table.mjs table <tree> <out.json[.gz]>
// node tools/qa/e3b/rb_table.mjs diff <before.json[.gz]> <after.json[.gz]> <out.json[.gz]>
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { decodeRB, FP_FIELDS } from '../../../js/buildings_data.js';
export const sha = value => createHash('sha256').update(value).digest('hex');
export const readJSON = file => JSON.parse((file.endsWith('.gz') ? gunzipSync(fs.readFileSync(file)) : fs.readFileSync(file)).toString());
export function writeJSON(file, value) { const raw = JSON.stringify(value); fs.writeFileSync(file, file.endsWith('.gz') ? gzipSync(raw) : raw + '\n'); }
export function geometry(pts) {
  let a = 0, x = 0, z = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; z += (p[1] + q[1]) * c; }
  return { centroid: [x / (3 * a), z / (3 * a)].map(n => +n.toFixed(1)), area: +Math.abs(a / 2).toFixed(3) };
}
export async function table(tree) {
  const M = await import(pathToFileURL(path.resolve(tree, 'js/buildings_real.js'))), D = decodeRB(M.RB_B64), rows = {};
  for (let i = 0; i < D.nB; i++) {
    const pts = []; for (let j = D.vStart[i]; j < D.vStart[i + 1]; j++) pts.push([D.x[j], D.z[j]].map(v => +v.toFixed(5)));
    const g = geometry(pts), key = g.centroid.join(','), row = { ...g, radius: +Math.hypot(...g.centroid).toFixed(3) };
    for (const field of ['floors', 'style', 'roof', 'flags', 'info', 'wall', 'seed']) row[field] = D[field][i];
    row.vertices = sha(JSON.stringify(pts)); row.pts = pts;
    row.edges = [...D.edge.slice(D.vStart[i], D.vStart[i+1])]; row.cover = [...D.edgeCover.slice(D.vStart[i], D.vStart[i+1])];
    row.fp = D.fpE && D.fpE[i] >= 0 ? Object.fromEntries(FP_FIELDS.map(k => [k, D.fp[k][D.fpE[i]]])) : null;
    (rows[key] ??= []).push(row);
  }
  return { count: D.nB, rbSha256: sha(M.RB_B64), meta: M.RB_META, parcels: M.RB_PARCELS, carry: M.RB_HERO_CARRY, rows };
}
export function diffTables(a, b) {
  const added = [], removed = [], changed = [];
  for (const key of new Set([...Object.keys(a.rows), ...Object.keys(b.rows)])) {
    const aa = [...(a.rows[key] || [])], bb = [...(b.rows[key] || [])];
    // Dùng vertex hash để ghép hai nhà có cùng tâm trước khi ghép phần còn lại.
    for (const old of aa) {
      let j = bb.findIndex(n => n.vertices === old.vertices); if (j < 0 && bb.length) j = 0;
      if (j < 0) { removed.push(old); continue; }
      const next = bb.splice(j, 1)[0], fields = Object.keys(old).filter(k => k !== 'pts' && JSON.stringify(old[k]) !== JSON.stringify(next[k]));
      if (fields.length) changed.push({ centroid: next.centroid, radius: next.radius, fields, before: old, after: next });
    }
    added.push(...bb);
  }
  const stats = {};
  for (const key of new Set([...Object.keys(a.meta.stats), ...Object.keys(b.meta.stats)])) if (JSON.stringify(a.meta.stats[key]) !== JSON.stringify(b.meta.stats[key])) stats[key] = { before: a.meta.stats[key], after: b.meta.stats[key] };
  return { counts: { before: a.count, after: b.count, added: added.length, removed: removed.length, changed: changed.length }, added, removed, changed, stats, parcelsEqual: JSON.stringify(a.parcels) === JSON.stringify(b.parcels), carryEqual: JSON.stringify(a.carry) === JSON.stringify(b.carry) };
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const [cmd, a, b, out] = process.argv.slice(2);
  if (cmd === 'table') { const t = await table(a); writeJSON(b, t); console.log(JSON.stringify({ count: t.count, rbSha256: t.rbSha256 })); }
  else if (cmd === 'diff') { const d = diffTables(readJSON(a), readJSON(b)); writeJSON(out, d); console.log(JSON.stringify({ ...d.counts, parcelsEqual: d.parcelsEqual, carryEqual: d.carryEqual, stats: d.stats })); }
  else throw new Error('table <tree> <out> | diff <before> <after> <out>');
}
