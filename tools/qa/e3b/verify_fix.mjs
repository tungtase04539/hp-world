// E3bF: compare the supplied baseline snapshot with the generated candidate.
// node tools/qa/e3b/verify_fix.mjs /work/evidence/e3bf
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { table, diffTables, readJSON, writeJSON } from './rb_table.mjs';
import { decodeRB, FP_FIELDS } from '../../../js/buildings_data.js';
import * as RB from '../../../js/buildings_real.js';
import { HERO, HERO_META } from '../../../js/herokit_data.js';
import { interiorPlaces } from '../../../js/shared/interior.js';
import { centroid } from '../../bgeom.mjs';
const ev = path.resolve(process.argv[2] || '/work/evidence/e3bf');
const root = fileURLToPath(new URL('../../..', import.meta.url));
const sha = x => createHash('sha256').update(x).digest('hex');
const eq = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const base = readJSON(path.join(ev,'base_table.json.gz')), current = await table(root);
const diff = diffTables(base,current);
writeJSON(path.join(ev,'final_table.json.gz'),current);
writeJSON(path.join(ev,'diff.json.gz'),diff);
const outside = p => Math.hypot(p[0]-690,p[1]+245)>110;
const changedRows = [...diff.added,...diff.removed,...diff.changed.flatMap(c=>[c.before,c.after])];
const outsideRows = changedRows.filter(r=>r.pts.some(outside));
const baseRB = await import(pathToFileURL(path.join(ev,'base/js/buildings_real.js')));
const baseHK = await import(pathToFileURL(path.join(ev,'base/js/herokit_data.js')));
function band(b64) {
  const D=decodeRB(b64), rows=[];
  for(let b=0;b<D.nB;b++) {
    const a=D.vStart[b],z=D.vStart[b+1],pts=Array.from({length:z-a},(_,j)=>[D.x[a+j],D.z[a+j]]);
    if(Math.hypot(...centroid(pts))<=1600)continue;
    rows.push({pts,...Object.fromEntries(['floors','style','roof','wall','flags','info','seed'].map(f=>[f,D[f][b]])),
      edges:[...D.edge.slice(a,z)],cover:[...D.edgeCover.slice(a,z)],
      fp:D.fpE[b]>=0?Object.fromEntries(FP_FIELDS.map(f=>[f,D.fp[f][D.fpE[b]]])):null});
  }
  return rows;
}
const beforeBand=band(baseRB.RB_B64),afterBand=band(RB.RB_B64);
const exteriorHeroes = rows => rows.filter(r=>outside([r[0]/10,r[1]/10]));
const hashes=Object.fromEntries(['audit/facade_fp.json','js/view_evidence.js','audit/herokit_keep_v1.json'].map(f=>[f,{
  base:sha(fs.readFileSync(path.join(ev,'base',f))),final:sha(fs.readFileSync(path.join(root,f)))}]));
const checks={
  insideDisc:outsideRows.length===0,
  immutableInputs:Object.values(hashes).every(h=>h.base===h.final),
  allGatesEqual:eq(base.parcels.gates,current.parcels.gates),
  allWallsEqual:eq(base.parcels.walls,current.parcels.walls),
  kind1GatesEqual:eq(base.parcels.gates.filter(g=>g[4]===1),current.parcels.gates.filter(g=>g[4]===1)),
  storeCarriesEqual:eq(base.carry,current.carry),
  exteriorHeroesEqual:eq(exteriorHeroes(baseHK.HERO),exteriorHeroes(HERO)),
  cityxSequenceEqual:eq(beforeBand,afterBand),
  interiorsEqual:eq(JSON.parse(fs.readFileSync(path.join(ev,'base_interiors.json'))),interiorPlaces()),
  keepGone:HERO_META.keepGone===2,
  keepRetired:HERO_META.keepRetired===2,
  keepUnexplained:HERO_META.keepUnexplained===0,
};
const result={checks,counts:diff.counts,outsideRows:outsideRows.map(r=>r.centroid),hashes,
  gates:{before:base.parcels.gates.length,after:current.parcels.gates.length,kind1:current.parcels.gates.filter(g=>g[4]===1).length},
  cityx:{count:beforeBand.length,before:sha(JSON.stringify(beforeBand)),after:sha(JSON.stringify(afterBand))},
  hero:{count:HERO.length,keepGone:HERO_META.keepGone,keepRetired:HERO_META.keepRetired,keepUnexplained:HERO_META.keepUnexplained},
  carve:RB.RB_META.stats.tranphu_carve,carry:RB.RB_HERO_CARRY_OSM};
writeJSON(path.join(ev,'contracts.json'),result);
console.log(JSON.stringify(result,null,2));
if(Object.values(checks).some(v=>!v))process.exitCode=1;
