import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {GARDENS} from '../../../js/mapdata.js';
function read(file){
 const d=JSON.parse(fs.readFileSync(file,'utf8')),hash=createHash('sha256');
 const night=[],areas={},byRadius={},totals={};
 for(const r of d.records){
  totals[r.cls]=(totals[r.cls]||0)+1;
  if(!r.kind.startsWith('night_')){hash.update(JSON.stringify(r));continue;}
  const area=[...GARDENS].sort((a,b)=>Math.hypot(a.x-r.x,a.z-r.z)-Math.hypot(b.x-r.x,b.z-r.z))[0].n;
  const kind=r.kind.split(':')[0],key=area+' / '+kind;areas[key]=(areas[key]||0)+1;
  night.push({kind,x:r.x,z:r.z,area});
 }
 for(const r of d.movement.blocked){const k=String(r.radius),row=byRadius[k]||={samplesBlocked:0,nearbyCircle:0,guardRefused:0};row.samplesBlocked++;if(r.colliders.length)row.nearbyCircle++;if(!r.allowed)row.guardRefused++;}
 return {counts:d.counts,totals,night,areas,nonNightFootprintHash:hash.digest('hex'),surfaceTriangles:d.surfaces.length,movement:{samples:d.movement.samples,blocked:d.movement.blocked.length,byRadius,hash:createHash('sha256').update(JSON.stringify(d.movement)).digest('hex')},limitations:d.limitations};
}
const before=read('E/roadclear-baseline-complete/inventory.json');globalThis.gc?.();
// The first pristine run included the movement sweep. The later pinned replay
// expanded the census to night fixtures without repeating that unchanged sweep.
before.movement=read('E/roadclear-before/inventory.json').movement;globalThis.gc?.();
const after=read('E/roadclear-after/inventory.json');globalThis.gc?.();
const key=r=>r.kind+':'+r.x+','+r.z,kept=new Set(after.night.map(key));
const removed=before.night.filter(r=>!kept.has(key(r)));
const result={before,after,removed,moved:0,nonNightFootprintsIdentical:before.nonNightFootprintHash===after.nonNightFootprintHash,movementIdentical:before.movement.hash===after.movement.hash};
fs.writeFileSync('E/roadclear-summary.json',JSON.stringify(result,null,2));
console.log(JSON.stringify({removed:removed.length,nonNightFootprintsIdentical:result.nonNightFootprintsIdentical,movementIdentical:result.movementIdentical,surfaces:[before.surfaceTriangles,after.surfaceTriangles],movement:after.movement}));
