// NQCOLLIDE3: offline only. Bake a compact gate-component rescue table; runtime
// consumes the data without searching the world. The acceptance audit rechecks
// every point against BOTH graphs and reverse reachability.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {prepare,returnableKeys} from './collision_audit.mjs';
import {buildNav,pointIn} from './cam_audit.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const arg=n=>process.argv[process.argv.indexOf(n)+1];
if(!process.argv.includes('--base-root')||!process.argv.includes('--out'))throw Error('--base-root and --out required');
const base=await prepare(path.resolve(arg('--base-root'))),branch=await prepare(root);
const nav=p=>buildNav(p.ctx,{boundaryApron:1,start:p.ctx.SITE.gate,playerBlocked:p.playerBlocked});
const bn=nav(base),an=nav(branch),br=returnableKeys(bn),ar=returnableKeys(an),points=[];
const safe=n=>{
  if(!pointIn(branch.ctx.POLY,n.x,n.z)||!bn.nodes.has(n.k)||!br.has(n.k)||!ar.has(n.k))return false;
  if(branch.playerBlocked(n.x,n.z,n.y,.61)||(!an.highDeck(n.x,n.z,n.y)&&branch.ctx.block(n.x,n.z,.61)))return false;
  return Math.abs(branch.ctx.surfaceY(n.x,n.z,n.y)-n.y)<1e-6;
};
// Choose the nearest eligible lattice point to each gate, then cover the yard
// and verandas with points at most ~4 m apart (the surface boundary can be closer).
for(const anchor of [branch.ctx.SITE.gate,branch.ctx.SITE.sideGate,...branch.ctx.SITE.gateWalkways]){
  const n=an.list.filter(safe).sort((a,b)=>(a.x-anchor.x)**2+(a.z-anchor.z)**2-((b.x-anchor.x)**2+(b.z-anchor.z)**2))[0];
  if(n&&!points.some(p=>p.k===n.k))points.push(n);
}
for(const n of an.list)if(safe(n)&&!points.some(p=>Math.abs(p.y-n.y)<.1&&Math.hypot(p.x-n.x,p.z-n.z)<4))points.push(n);
const rows=points.map(p=>[+p.x.toFixed(3),+p.y.toFixed(6),+p.z.toFixed(3)]);
fs.writeFileSync(arg('--out'),JSON.stringify({points:rows,baseNodes:bn.list.length,branchNodes:an.list.length},null,2)+'\n');
if(process.argv.includes('--write')){
  const file=path.join(root,'js/lm/thptnq_campus.js');let src=fs.readFileSync(file,'utf8');
  const marker='// NQCOLLIDE3_SAFE_POINTS_BEGIN',endMarker='// NQCOLLIDE3_SAFE_POINTS_END';
  const block=marker+'\n// World-space metres; collision_bake.mjs, verified by collision_audit on the pinned base and branch.\nconst NQCOLLIDE3_SAFE_POINTS = [\n'+rows.map(r=>'  ['+r.join(',')+'],').join('\n')+'\n];\n'+endMarker;
  if(src.includes(marker)){
    const start=src.indexOf(marker),end=src.indexOf(endMarker,start);if(end<0)throw Error('safe-point end marker missing');
    src=src.slice(0,start)+block+src.slice(end+endMarker.length);
  }else src+='\n'+block+'\n';
  fs.writeFileSync(file,src);
}
console.log('NQCOLLIDE3_BAKE '+JSON.stringify({points:rows.length,floors:[...new Set(rows.map(r=>r[1]))]}));
