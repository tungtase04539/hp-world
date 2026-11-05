// node tools/qa/e3b/scope.mjs <base-table.json.gz> <final-table.json.gz> <scope.json.gz> [causes.json]
import fs from 'node:fs';
import { readJSON, writeJSON, diffTables, sha } from './rb_table.mjs';
const [baseFile,finalFile,out,causesFile]=process.argv.slice(2),base=readJSON(baseFile),final=readJSON(finalFile),d=diffTables(base,final);
export function target(x,z){
  for(const [name,cx,cz,r]of [['hospital',-955,470,120],['gate',577,-461,40],['hotel',690,-245,110],['hero-bank',499.3,-266.8,40],['hero-office',582.4,-235.9,40]])if(Math.hypot(x-cx,z-cz)<=r)return name;
  const dx=x-315,dz=z+809.5,along=dx*.9795-dz*.2012,across=-dx*.2012-dz*.9795;
  return along>=-20&&along<=380&&across>=-10&&across<=150?'hoang-dieu':null;
}
const causes=causesFile?readJSON(causesFile):{},entries=[];
for(const kind of ['added','removed','changed'])for(const r of d[kind])entries.push({kind,...r,target:target(...r.centroid),cause:causes[r.centroid.join(',')]||null});
const inside=entries.filter(r=>r.target),outside=entries.filter(r=>!r.target);
const difference=(a,b)=>{const counts=new Map();for(const r of b){const k=JSON.stringify(r);counts.set(k,(counts.get(k)||0)+1);}return a.filter(r=>{const k=JSON.stringify(r),n=counts.get(k)||0;if(n){counts.set(k,n-1);return false;}return true;});};
const parcel={};
for(const k of ['walls','gates']){
  const removed=difference(base.parcels[k],final.parcels[k]),added=difference(final.parcels[k],base.parcels[k]);
  const allowed=row=>k==='gates'?row[4]===4&&target(row[0],row[1])==='gate':Array.from({length:(row.length-2)/2},(_,i)=>target(row[2+2*i],row[3+2*i])).every(Boolean);
  parcel[k]={removed,added,allowed:removed.every(allowed)&&added.every(allowed)};
}
const unchanged={};for(const file of ['audit/facade_fp.json','js/view_evidence.js'])unchanged[file]=sha(fs.readFileSync(file))===sha(fs.readFileSync('/work/base-ro/'+file));
for(const k of new Set([...Object.keys(base.parcels),...Object.keys(final.parcels)]))if(!['walls','gates'].includes(k))parcel[k]={allowed:JSON.stringify(base.parcels[k])===JSON.stringify(final.parcels[k])};
const summary={counts:d.counts,inside:inside.length,outside:outside.length,outsideLimit:Math.floor(base.count*.005),outsideExplained:outside.every(r=>!!r.cause),beyond1550:outside.filter(r=>r.radius>1550).length,cityxChanged:entries.filter(r=>r.radius>1600).length,parcelsAllowed:Object.values(parcel).every(r=>r.allowed),unchanged,rbSha256:final.rbSha256};
summary.pass=summary.outside<=summary.outsideLimit&&summary.outsideExplained&&!summary.beyond1550&&!summary.cityxChanged&&summary.parcelsAllowed&&Object.values(unchanged).every(Boolean);
writeJSON(out,{summary,inside,outside,parcel,stats:d.stats});console.log(JSON.stringify(summary));if(!summary.pass)process.exitCode=1;
