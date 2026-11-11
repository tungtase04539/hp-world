// Full-world CPU planning audit, not renderer performance. Run independently of
// other CPU-heavy checks. The CLI always fails if any uninterrupted slice >300ms.
import fs from 'node:fs';
import {worldSource} from './street_budget.mjs';
import {placeStreetAsync} from '../../js/gfx/street/place.js';
import assert from 'node:assert/strict';
const out=process.argv[2];
if(!out)throw Error('Usage: node tools/gfx/street_timing.mjs /work/evidence/.../timing.json');
const result={limitMs:300,prepareMs:null,passes:[],slices:[],complete:false};
const boundaries=[],sliceEnds=[];
const save=()=>fs.writeFileSync(out,JSON.stringify(result,null,2));
const begin=performance.now(),source=await worldSource();result.prepareMs=performance.now()-begin;result.facts=source.facts;save();
// Audit all eight passes even after an overrun, then assert the longest slice.
// Production placeStreetAsync retains its default 300ms admission gate.
const plan=await placeStreetAsync({preparedStreetInput:source.input,legacyInput:source.legacyInput},{maxSliceMs:Infinity,
 onPass:r=>{const end=performance.now();boundaries.push({id:r.id,start:end-r.ms,last:result.slices.length});result.passes.push(r);save();},onSlice:r=>{result.slices.push(r.ms);sliceEnds.push(performance.now());}});
result.phaseSlices=Object.fromEntries(['prepare',...Array.from({length:8},(_,i)=>'pass'+(i+1)),'finalize'].map(k=>[k,[]]));
for(let i=0;i<result.slices.length;i++){
 const pass=boundaries.find(b=>i<=b.last&&sliceEnds[i]>=b.start),phase=pass?'pass'+pass.id:i>boundaries.at(-1).last?'finalize':'prepare';
 result.phaseSlices[phase].push(result.slices[i]);
}
result.phaseMax=Object.fromEntries(Object.entries(result.phaseSlices).map(([k,v])=>[k,v.reduce((a,b)=>Math.max(a,b),0)]));
result.counts=plan.passCounts;result.totalMs=performance.now()-begin;result.maxSliceMs=result.slices.reduce((a,b)=>Math.max(a,b),0);result.complete=true;save();
assert.ok(result.maxSliceMs<=result.limitMs,`Longest planning slice ${result.maxSliceMs.toFixed(2)}ms exceeds ${result.limitMs}ms`);
