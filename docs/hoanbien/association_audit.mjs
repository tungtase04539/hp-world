// Reject the idea that the lowest repeated-pillar residual proves world identity.
// node --import ./tests/net/register.mjs docs/hoanbien/association_audit.mjs E
import fs from 'node:fs';
import path from 'node:path';
import {fitPhotoView} from './calibrate.mjs';
const input=JSON.parse(fs.readFileSync(new URL('./photo_ties.json',import.meta.url)));
const ranges={'100':[2,20],'103':[10,36],'104':[15,42],'108':[34,54],'111':[54,75],'112':[61,90]};
const rows=input.views.map(view=>{
  const [lo,hi]=ranges[view.id],fits=[];
  for(let seed=lo;seed<=hi;seed++) {
    const delta=seed-view.seedPier,v=fitPhotoView({...view,seedPier:seed,ties:view.ties.map(t=>({...t,pier:t.pier+delta}))});
    fits.push({seedPier:seed,pillars:[...new Set(v.ties.map(t=>t.pier))],rmsPixels:v.residuals.rmsPixels,fov:v.fov,eyeAbovePaving:v.eyeAbovePaving});
  }
  fits.sort((a,b)=>a.rmsPixels-b.rmsPixels);
  return {id:view.id,search:ranges[view.id],uniqueObservations:view.uniqueObservations,bestTen:fits.slice(0,10),indistinguishableWithinOnePixel:fits.filter(f=>f.rmsPixels<fits[0].rmsPixels+1).length,associationVerified:false};
});
const result={method:'Shift integer pillar identities inside the relevant shoreline region; refit identical measured pixels and bounded camera parameters. These hypotheses are not accepted associations. New lamp/plant placements derived from the same camera are circular evidence, so never mark them independently verified.',rows};
fs.writeFileSync(path.join(process.argv[2],'association-candidates.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(rows.map(r=>({id:r.id,best:r.bestTen[0],indistinguishableWithinOnePixel:r.indistinguishableWithinOnePixel})),null,2));
