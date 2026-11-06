// Kiểm kê độc lập từng keep từ footprint, phiếu ảnh, carry và danh sách nghỉ có lý do.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { decodeRB } from '../../../js/buildings_data.js';
import { centroid, absArea } from '../../bgeom.mjs';
import { collectFP, mapFacadeFP } from '../../gen_facade_fp.mjs';
import { heroVotes, PROG } from '../../hero_prog.mjs';
export async function keepFates(tree) {
  const root = path.resolve(tree), load = p => import(pathToFileURL(path.join(root, p)));
  const RB = await load('js/buildings_real.js'), HK = await load('js/herokit_data.js'), D = decodeRB(RB.RB_B64);
  const polys = Array.from({ length: D.nB }, (_, b) => Array.from({ length: D.vStart[b+1]-D.vStart[b] }, (_, k) => [D.x[D.vStart[b]+k], D.z[D.vStart[b]+k]]));
  const centers = polys.map(centroid), old = JSON.parse(fs.readFileSync(path.join(root, 'audit/herokit_keep_v1.json'))).heroes;
  const FP = collectFP(path.join(root, 'audit/pano_read_v1'), path.join(root, 'audit/fp_plan.json'), { notes: true });
  const R = mapFacadeFP(polys, FP, { keepHits: true }), hits = new Map();
  for (const [oi, bi, d, w] of R.hits) { const list = hits.get(bi) || []; list.push({ oi, d, w }); hits.set(bi, list); }
  const source = fs.readFileSync(path.join(root, 'tools/gen_herokit.mjs'), 'utf8');
  const retired = JSON.parse(source.match(/const HERO_KEEP_RETIRED = (\[[\s\S]*?\n\]);/)?.[1] || '[]');
  const near = (x, z) => { let best = -1, distance = 0.60001; centers.forEach(([cx, cz], b) => { const d = Math.hypot(cx-x,cz-z); if (d <= distance) { distance = d; best = b; } }); return best; };
  const rows = old.map(row => {
    const [x10,z10,p] = row, c = [x10/10,z10/10]; let bi = near(...c), fate, reason;
    const carry = (RB.RB_HERO_CARRY || []).find(r => r[3] === x10 && r[4] === z10);
    if (bi < 0 && carry) { bi = near(carry[0]/10,carry[1]/10); if (bi >= 0) fate = 'carried'; }
    const hotelCarry = RB.RB_HERO_CARRY_OSM?.['737465374:hotel'];
    if (bi < 0 && PROG[p] === 'hotel' && hotelCarry?.from[0] === x10 && hotelCarry.from[1] === z10) {
      bi = near(...hotelCarry.to.map(v => v/10)); if (bi >= 0) fate = 'carried';
    }
    const retirement = retired.find(r => r.x === c[0] && r.z === c[1] && r.program === PROG[p]);
    if (bi < 0) { fate = retirement?.reason ? 'retired' : 'unexplained'; reason = retirement?.reason; }
    else if (!fate) {
      const center = centers[bi], hero = HK.HERO.find(h => Math.hypot(h[0]/10-center[0],h[1]/10-center[1]) <= 0.6);
      const votes = heroVotes(hits.get(bi) || [], FP, FP.notes);
      if ((RB.RB_PARK_KEEP || []).some(q => Math.abs(q[0]-center[0])<1.5 && Math.abs(q[1]-center[1])<1.5)) fate = 'park pavilion';
      else if (hero && hero[2] === p) fate = 'kept';
      else if (votes.tot >= 0.1 && !(votes.votes[p] >= 0.08)) fate = 'replaced by photo';
      else if (hero) fate = 'duplicate building';
      else fate = 'unexplained';
    }
    return { row, centroid: c, program: PROG[p], fate, ...(bi >= 0 ? { building: centers[bi], area: absArea(polys[bi]) } : {}), ...(reason ? { reason } : {}) };
  });
  const counts = {}; for (const r of rows) counts[r.fate] = (counts[r.fate] || 0)+1;
  return { count: rows.length, counts, retired, keepGone: HK.HERO_META.keepGone, rows };
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const result = await keepFates(process.argv[2] || '.');
  if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(result, null, 2)+'\n');
  console.log(JSON.stringify({ count: result.count, counts: result.counts, retired: result.retired, keepGone: result.keepGone }));
}
