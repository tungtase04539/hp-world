import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {worldSource} from '../tools/gfx/street_budget.mjs';
import {placeStreet,placeStreetAsync} from '../js/gfx/street/place.js';
import {createStreetYield} from '../js/gfx/street/yield.js';

test('T6 guard: real-world T1 async scheduler preserves exact sync JSON bytes',{timeout:900000},async t=>{
 const scheduler=createStreetYield();t.after(()=>scheduler.dispose());
 // Two independent worldSource calls, with the same legacy-only T1 seed as
 // street_oracle's no-facts path. This is a Node byte proof, not GPU evidence.
 const asyncWorld=await worldSource(),asyncInput={preparedStreetInput:asyncWorld.input,legacyInput:asyncWorld.legacyInput};
 const asyncSeed=placeStreet(asyncInput,{profile:'T1',legacyOnly:true});
 let slices=0,busyMs=0;
 const asyncPlan=await placeStreetAsync(asyncInput,{profile:'T1',legacyState:asyncSeed,yieldTask:scheduler.yieldTask,
  onSlice:({ms})=>{slices++;busyMs+=ms;}});
 const asyncJson=JSON.stringify(asyncPlan),asyncBytes=Buffer.byteLength(asyncJson);
 const sha=value=>createHash('sha256').update(value).digest('hex'),asyncSha=sha(asyncJson);
 const syncWorld=await worldSource(),syncInput={preparedStreetInput:syncWorld.input,legacyInput:syncWorld.legacyInput};
 const syncSeed=placeStreet(syncInput,{profile:'T1',legacyOnly:true});
 const syncJson=JSON.stringify(placeStreet(syncInput,{profile:'T1',legacyState:syncSeed})),syncSha=sha(syncJson);
 assert.equal(asyncBytes,Buffer.byteLength(syncJson));assert.equal(asyncSha,syncSha);assert.equal(asyncJson,syncJson);
 t.diagnostic(JSON.stringify({T6:'in-process second worldSource sync oracle',profile:'T1',asyncBytes,syncBytes:Buffer.byteLength(syncJson),asyncSha256:asyncSha,syncSha256:syncSha,slices,busyMs,...scheduler.stats()}));
});
