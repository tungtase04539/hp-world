// Independent contact check of poses recorded by the real-keyboard GPU ride.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const out='/Users/macstudio/hp-world-work/jobs-out/LAMP_SHARED';
const posts=JSON.parse(fs.readFileSync('/Users/macstudio/hp-world-work/jobs-out/HVTLAMP1R/inventory-after.json')).rows;
const rows=[];
for(const tier of [3,1]){
 const a=JSON.parse(fs.readFileSync(`${out}/ride-t${tier}.json`));
 let minPoleBodyGapM=Infinity,poleContacts=0;
 for(const s of a.samples){
  let gap=Infinity;
  for(const p of posts)if(s.y+2>=p.y&&s.y<=p.y+p.height)
   gap=Math.min(gap,Math.hypot(s.x-p.x,s.z-p.z)-(p.system==='buildBridges'?.13:.4)-.8);
  minPoleBodyGapM=Math.min(minPoleBodyGapM,gap);if(gap<0)poleContacts++;
 }
 const row={tier,completed:a.completed,samples:a.samples.length,
  seconds:(a.samples.at(-1).t-a.samples[0].t)/1000,
  maxBumps:Math.max(...a.samples.map(s=>s.bumps)),poleContacts,minPoleBodyGapM,
  pageErrors:a.pageErrors,shots:a.shots.length};
 assert.equal(row.completed,true);assert.equal(row.maxBumps,0);
 assert.equal(row.poleContacts,0);assert.deepEqual(row.pageErrors,[]);
 rows.push(row);
}
fs.writeFileSync(`${out}/ride-summary.json`,JSON.stringify({
 method:'Recorded real-input production poses; 0.8 m motorcycle radius, 2 m height, actual 0.13 m bridge shafts and conservative 0.4 m other posts',rows
},null,2)+'\n');
console.log('HVTLAMP_RIDE_SUMMARY '+JSON.stringify(rows));
