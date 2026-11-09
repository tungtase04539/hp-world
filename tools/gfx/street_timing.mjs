// Full-world CPU planning audit, not renderer performance. Run independently of
// other CPU-heavy checks. The CLI always fails if any uninterrupted slice >300ms.
import fs from 'node:fs';
import {worldSource} from './street_budget.mjs';
import {placeStreetAsync} from '../../js/gfx/street/place.js';
import assert from 'node:assert/strict';
const out=process.argv[2];
if(!out)throw Error('Usage: node tools/gfx/street_timing.mjs /work/evidence/.../timing.json');
const result={limitMs:300,prepareMs:null,passes:[],slices:[],complete:false};
const save=()=>fs.writeFileSync(out,JSON.stringify(result,null,2));
const begin=performance.now(),source=await worldSource();result.prepareMs=performance.now()-begin;result.facts=source.facts;save();
// Audit all eight passes even after an overrun, then assert the longest slice.
// Production placeStreetAsync retains its default 300ms admission gate.
const plan=await placeStreetAsync({preparedStreetInput:source.input,legacyInput:source.legacyInput},{maxSliceMs:Infinity,
 onPass:r=>{result.passes.push(r);save();},onSlice:r=>result.slices.push(r.ms)});
result.counts=plan.passCounts;result.totalMs=performance.now()-begin;result.maxSliceMs=Math.max(...result.slices);result.complete=true;save();
assert.ok(result.maxSliceMs<=result.limitMs,`Longest planning slice ${result.maxSliceMs.toFixed(2)}ms exceeds ${result.limitMs}ms`);
