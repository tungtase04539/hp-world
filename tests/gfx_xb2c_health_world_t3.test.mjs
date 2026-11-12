import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {browserKitHealth,healthEnvironment,formatHealthPhases,healthPhaseDeadlineMs,XB2C_HEALTH_BUDGET_MS as B} from '../tools/qa/gfx/xb2chfu_health.mjs';

const PROFILE='T3';
// Each profile has its own CI file. Count both real loads, teardown and one
// failure snapshot; keep the 60 s margin below the 840 s acceptance cap.
const WORLD_LOAD_MS=['renderer','kits_ready','start_click','title_hidden','teleport','lod0_cell','post_frames','snapshot'].reduce((ms,phase)=>ms+healthPhaseDeadlineMs(phase,PROFILE),0);
const WORLD_BUDGET_MS=B.launch+B.close+B.goto+B.reload+2*WORLD_LOAD_MS+B.profile_close+B.snapshot;
assert.ok(WORLD_BUDGET_MS+60_000<=840_000);

test('browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts', {timeout:WORLD_BUDGET_MS},async t=>{
 const environment=await healthEnvironment();if(environment.skip){t.skip(environment.skip);return;}
 const owned=!process.env.XB2CHF_HEALTH_OUT;
 const out=process.env.XB2CHF_HEALTH_OUT?path.join(process.env.XB2CHF_HEALTH_OUT,'world',PROFILE):await fs.mkdtemp(path.join(os.tmpdir(),'xb2chfufu-world-'));
 if(owned)t.after(()=>fs.rm(out,{recursive:true,force:true}));
 const stallPhase=process.env.XB2C_HEALTH_STALL_PHASE;
 const testHooks=stallPhase?{stallPhase,deadlinePhase:stallPhase,deadlineMs:Number(process.env.XB2C_HEALTH_TEST_DEADLINE_MS??250)}:undefined;
 const result=await browserKitHealth({out,world:true,profiles:[PROFILE],environment,budgetMs:WORLD_BUDGET_MS,testHooks});
 console.error(formatHealthPhases(result));
 assert.equal(result.pass,true,JSON.stringify(result));
 assert.ok(result.totalMs<=WORLD_BUDGET_MS);
 assert.equal(result.phases.reduce((ms,row)=>ms+row.deadlineMs,0)+B.snapshot,WORLD_BUDGET_MS);
 assert.ok(result.phases.every(row=>row.ok));
 assert.deepEqual(result.profiles.map(p=>p.profile),[PROFILE]);
 for(const p of result.profiles){
  for(const load of [p.first,p.second]){
   assert.equal(load.titleHidden,true);assert.ok(load.cells.lod0>=1);
   assert.notEqual(load.traversal.cell,load.traversal.bootCell);
   assert.ok(load.loaded.some(c=>c.id==='lod0:'+load.traversal.cell));
   assert.equal(load.workerTimeouts,0);assert.equal(load.cache.errors,0);assert.deepEqual(load.uploadErrors,[]);
   assert.ok(load.cacheEvents.some(e=>e.op==='open'&&e.phase==='end'));
  }
  assert.ok(p.second.cache.hits>0,p.profile+' second load needs persistent hits after streaming');
 }
});
