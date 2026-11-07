import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoloServiceJobs4} from '../../js/v2/solo/service.js';
import {createMemorySoloStore,seededRandom} from './harness.mjs';
import {servicePlugins} from '../../js/shared/v2/jobs/service/index.js';
import {tables,atHour,serviceContext,serviceLog} from './g6f_contract.test.mjs';
import {createJobHost,settle} from '../../js/shared/v2/jobs/host.js';
import {rollCatches} from '../../js/shared/v2/jobs/service/fish_catch.js';

test('G6fFU solo night offer excludes its own puller from NPC metadata, including after reload',()=>{
 const store=createMemorySoloStore();let at=atHour(23);
 store.set('v2.jobs4.account.solo',{tasks:[],xp:{ngu_dan_song:10500},serial:0});
 const make=()=>createSoloServiceJobs4({store,tables,now:()=>at,rng:seededRandom(9),soUnlocked:[]});
 for(const api of [make(),make()]){
  const offer=api.offers('solo',serviceContext(23)).find(o=>o.jobId==='ngu_dan_song');
  assert.equal(offer.available,true,offer.reason);assert.equal(offer.task.role,'keo_luoi_1');
  assert.ok(!offer.npcRoles.some(r=>r.role===offer.task.role));
  assert.deepEqual(offer.npcRoles,offer.task.slots.filter(s=>s.npc).map(s=>({role:s.id,npc:true})));
  assert.deepEqual(api.state('solo').tasks.find(t=>t.taskId===offer.taskId).npcRoles,offer.npcRoles);
 }
});

test('G6f solo abandonment/reload follows real G2 expiry and never pays or creates catches',()=>{
 const store=createMemorySoloStore();let at=atHour(10);const ctx=serviceContext();
 const make=()=>createSoloServiceJobs4({store,tables,now:()=>at,rng:seededRandom(17),soUnlocked:[]});
 const api=make(),o=api.offers('solo',ctx).find(t=>t.jobId==='ngu_dan_song');api.accept('solo',{taskId:o.taskId,reqId:1},ctx);
 // G2 exposes no task cancellation API. Closing a mount abandons the accepted
 // shift; its authority-owned deadline, rather than a G6 state mutation, expires it.
 const before=make().state('solo',ctx);assert.equal(before.tasks.find(t=>t.taskId===o.taskId).status,'accepted');assert.equal(before.pendingWallet,0);
 at+=21*60000;make().offers('solo',ctx);
 const after=make().state('solo',ctx);assert.equal(after.tasks.find(t=>t.taskId===o.taskId).status,'expired');assert.equal(after.pendingWallet,0);assert.deepEqual(after.records,{});
 assert.throws(()=>make().finish('solo',{taskId:o.taskId,reqId:2,events:serviceLog(o.task)},ctx),/not_eligible/);
});

test('G6f solo all six delegate real G2 pay and XP, keep one pending wallet and recover catches on reload',()=>{
 for(const plugin of servicePlugins){
  const store=createMemorySoloStore();let at=atHour(10);const ctx=serviceContext();
  for(const key of ['life2_items','life2_sell','hobby.fish.state'])store.set(key,{legacy:true});
  const make=()=>createSoloServiceJobs4({store,tables,now:()=>at,rng:seededRandom(13),soUnlocked:[]});
  let api=make(),offer=api.offers('solo',ctx).find(o=>o.jobId===plugin.id);
  assert.equal(offer.available,true,offer.reason);api.accept('solo',{taskId:offer.taskId,reqId:1},ctx);
  const events=serviceLog(offer.task);assert.throws(()=>api.finish('solo',{taskId:offer.taskId,reqId:2,events},ctx),/not_eligible/);
  api=make();at+=events.at(-1).atMs;
  const result=api.finish('solo',{taskId:offer.taskId,reqId:2,events},ctx);
  const evaluation=createJobHost({tables,plugins:servicePlugins}).evaluate({jobId:plugin.id,task:offer.task,events,elapsedS:events.at(-1).atMs/1000});
  const expected=settle(tables,{evaluation,jobId:plugin.id,rank:offer.rank,modifiers:offer.modifiers,accountAgeMs:at-ctx.accountCreatedAt,fromMs:offer.acceptedAt,toMs:at});
  assert.equal(result.valid,true,JSON.stringify(result));assert.equal(result.money,expected.money);assert.equal(result.jobXp,expected.jobXp);
  const state=make().state('solo',ctx);assert.equal(state.pendingWallet,result.money);
  assert.equal(make().finish('solo',{taskId:offer.taskId,reqId:3,events},ctx).replay,true);
  assert.equal(make().state('solo',ctx).pendingWallet,result.money);
  if(plugin.id==='ngu_dan_song'){
   const catches=rollCatches({task:offer.task,quality:result.quality});
   assert.equal(state.todayCatches.length,catches.length);assert.ok(store.get('v2.service.fishRecords'));
   assert.deepEqual(state.records,Object.fromEntries([...new Set(catches.map(c=>c.speciesId))].map(id=>[id,Math.max(...catches.filter(c=>c.speciesId===id).map(c=>c.weightG))])));
  }
  for(const key of ['life2_items','life2_sell','hobby.fish.state'])assert.deepEqual(store.get(key),{legacy:true});
 }
});
