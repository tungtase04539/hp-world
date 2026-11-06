import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {welderPlugin,makeWelderRoleTask} from '../../js/shared/v2/jobs/port/welder.js';
import {replayWeld} from '../../js/shared/v2/jobs/port/weld_physics.js';
import {loadTables,replayLog,runTask} from './harness.mjs';
const tables=loadTables(),ctx={jobsTable:tables.jobs};
const traces=()=>JSON.parse(fs.readFileSync(new URL('./fixtures/g3e_traces.json',import.meta.url)));
test('G3e integer/string determinism, ranks, roles, frozen tasks and ca_tau guard',()=>{
 for(const seed of [7,'workshop'])for(const rank of ['hoc_viec','tho','tho_ca','chu']){
  const a=welderPlugin.makeTask(seed,rank,ctx);assert.deepEqual(a,welderPlugin.makeTask(seed,rank,ctx));assert.ok(Object.isFrozen(a.seams));
  assert.ok(welderPlugin.minDurationS(a)>=144);
  const helper=makeWelderRoleTask(seed,'tho_phu',{...ctx,rank});
  assert.deepEqual(helper,welderPlugin.makeTask(seed,rank,{...ctx,role:'tho_phu'}));
 }
 assert.deepEqual(welderPlugin.score([],{kind:'ca_tau_round'}).flags,['group_round_task']);
});
test('G3e honest perfect/average/sloppy full traces pass own replay and real G0 harness',()=>{
 for(const f of [...traces().main,...traces().helper]){
  const task=welderPlugin.makeTask(f.seed,f.rank,{...ctx,role:f.role});
  const own=welderPlugin.score(f.events,task),g0=replayLog(tables,welderPlugin,task,f.events);
  assert.equal(own.valid,true,JSON.stringify(own));assert.equal(g0.valid,true,JSON.stringify(g0));
  assert.ok(Math.abs(g0.quality-f.quality)<=.03,`${f.name}: ${g0.quality}`);
  assert.ok(f.events.length<=2000);assert.equal(replayWeld(f.events,task).phase,'done');
  const run=runTask(tables,welderPlugin,{seed:f.seed,rank:f.rank,ctx:{...ctx,role:f.role},makeEvents:()=>f.events});assert.deepEqual(run.score,g0);
 }
});
test('G3e full same-job pair consumes verified helper state and scores both roles independently',()=>{
 const f=traces(),main=f.main.find(f=>f.name==='paired-main-1.25');
 for(const helper of f.helper){
  const ht=makeWelderRoleTask(helper.seed,'tho_phu',{...ctx,rank:helper.rank}),helperResult=replayLog(tables,welderPlugin,ht,helper.events);
  assert.equal(helperResult.valid,true);assert.ok(Math.abs(helperResult.quality-helper.quality)<=.03);
  const task=welderPlugin.makeTask(main.seed,main.rank,{...ctx,helper:{task:ht,events:helper.events}}),result=replayLog(tables,welderPlugin,task,main.events);
  assert.equal(result.valid,true,JSON.stringify(result));assert.equal(task.npc,null);
  const s=replayWeld(main.events,task,{endMs:5000});assert.equal(s.steady,helper.quality!==.8);
  if(helper.quality===1.25)assert.ok(result.quality>=1.22);
 }
});
