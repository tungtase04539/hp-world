import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as v2 from '../../js/shared/talent/v2.js';
import {nodesA} from '../../js/shared/talent/branches-a.js';
import {nodesB} from '../../js/shared/talent/branches-b.js';
import {roleDefinitions} from '../../server/src/game/talent/roles/definitions.js';
import {definePlugin} from '../../js/shared/v2/jobs_api.js';
import {createJobHost,settle} from '../../js/shared/v2/jobs/host.js';
import {loadTables} from './harness.mjs';

const nodes=[...nodesA,...nodesB],tables=loadTables();
test('G19 all 40 catalog nodes and all 21 jobs have parameter-only v2 effects',()=>{
 assert.deepEqual(Object.keys(v2.V2_EFFECTS).sort(),nodes.map(n=>n.id).sort());
 const jobs=new Set();
 for(const [id,e] of Object.entries(v2.V2_EFFECTS)){
  if(e.key)assert.ok(Object.hasOwn(v2.JOB_PARAMS,e.key),id);
  for(const job of e.jobs){assert.ok(tables.jobs.rows.some(r=>r.id===job),job);jobs.add(job);}
  for(const system of e.systems)assert.ok(Object.hasOwn(v2.V2_SYSTEMS,system),system);
  assert.ok(e.text.vi.length>8&&e.text.en.length>8,id);
  assert.equal(v2.v2EffectText(id,'vi'),e.text.vi);
  assert.equal(v2.v2EffectText(id,'en'),e.text.en);
 }
 assert.equal(jobs.size,21);
 for(const forbidden of ['money','wage','price','xp','dailyCap','passive','tillCap','quality'])assert.equal(Object.hasOwn(v2.JOB_PARAMS,forbidden),false);
});
test('G19 each multiplier changes parameters 20–30 percent; counts and kept v1 systems work',()=>{
 const legacy=fs.readFileSync(new URL('../../server/src/game/talent/effects-b.js',import.meta.url),'utf8');
 for(const n of nodes){
  const e=v2.V2_EFFECTS[n.id];
  if(n.tier===5){const role=roleDefinitions.find(r=>r.nodeId===n.id);assert.equal(e.roleId,role.id);assert.equal(e.legacyKey,role.effectKey);assert.equal(e.legacyKey,n.effects[0].key);continue;}
  if(e.key){
   const target=e.jobs.length?{jobId:e.jobs[0]}:{system:e.systems[0]};
   const params=v2.talentParams([n.id],target);
   if(e.key.endsWith('Mul')){
    const change=Math.abs(v2.withTalent(1000,e.key,params)/1000-1);
    assert.ok(change>=.2-1e-9&&change<=.3+1e-9,n.id+': '+change);
   }else assert.ok(v2.withTalent(0,e.key,params)>0,n.id);
  }
  if(e.systems.some(s=>s.startsWith('life')))assert.ok(legacy.includes(n.effects[0].key),n.id);
 }
 assert.equal(v2.V2_EFFECTS['sport.t3'].legacyKey,'sport.clock_pct');
 assert.equal(v2.V2_EFFECTS['sport.t3'].value,20);
 assert.equal(v2.V2_EFFECTS['sport.t4'].legacyKey,'sport.replay_count');
 assert.equal(v2.V2_EFFECTS['sport.t4'].value,10);
});
test('G19 stacking clamps once, counts take max, capacity floors and adds at least one',()=>{
 const all=nodes.map(n=>n.id);
 for(const job of tables.jobs.rows){
  const params=v2.talentParams(all,{jobId:job.id});
  assert.ok(Object.isFrozen(params));
  for(const [key,value] of Object.entries(params))if(key.endsWith('Mul'))assert.ok(value>=.7&&value<=1.3,job.id+':'+key);
 }
 assert.equal(v2.talentParams(['trade.t4','social.t3'],{jobId:'xe_om'}).patienceMul,1.25);
 assert.equal(v2.talentParams(['trade.t4','heritage.t3'],{jobId:'huong_dan'}).patienceMul,1.25);
 assert.equal(v2.talentParams(['trade.t4','social.t3','heritage.t3'],{jobId:'taxi'}).patienceMul,1.25);
 assert.equal(v2.withTalent(3,'capacityMul',{capacityMul:1.25}),4);
 assert.equal(v2.withTalent(5,'capacityMul',{capacityMul:1.25}),6);
 assert.equal(v2.withTalent(10,'previewCount',{previewCount:4}),10);
 assert.equal(v2.withTalent(100,'patienceMul',{}),100);
 assert.deepEqual(v2.talentParams([],{jobId:'phu_bep'}),{});
});
test('G19 malformed inputs fail empty, exports frozen, module stays pure',()=>{
 const source=fs.readFileSync(new URL('../../js/shared/talent/v2.js',import.meta.url),'utf8');
 assert.doesNotMatch(source,/\b(?:document|window|fetch|localStorage)\b|node:|Date\.now|Math\.random/);
 for(const value of Object.values(v2))if(value&&(typeof value==='object'||typeof value==='function'))assert.ok(Object.isFrozen(value));
 for(const input of [null,{},[null],[42],['craft.t2','missing']]){const out=v2.talentParams(input,{jobId:'phu_bep'});assert.deepEqual(out,{});assert.ok(Object.isFrozen(out));}
 for(const target of [null,{}, {jobId:'absent'}, {jobId:'phu_bep',system:'npc.dialogue'}])assert.deepEqual(v2.talentParams(['craft.t2'],target),{});
 assert.deepEqual(v2.withTalent(NaN,'timingWindowMul',{}),{});
 assert.deepEqual(v2.withTalent(1000,['timingWindowMul'],{timingWindowMul:1.2}),{});
 assert.deepEqual(v2.v2EffectText(['craft.t2'],'vi'),{});
 assert.deepEqual(v2.v2EffectText('absent','vi'),{});
});
test('G19 consumer proof: G2 host passes ctx.talent to scorer; equal-quality settlement keeps money identical',()=>{
 const plugin=definePlugin({id:'phu_bep',group:'food',roles:['cook'],
  makeTask:(_seed,_rank,ctx)=>({durationS:240,windowMs:100*(ctx.talent?.timingWindowMul??1)}),
  minDurationS:task=>task.durationS,
  score:(events,task)=>({valid:true,quality:events.every(e=>e.payload.errorMs<=task.windowMs)?1.2:.8,flags:[]})});
 const host=createJobHost({tables,plugins:[plugin]});
 const events=[0,60010,120040,180020,240000].map(atMs=>({atMs,reactionMs:180,kind:'hit',payload:{errorMs:115}}));
 const talent=v2.talentParams(['craft.t2'],{jobId:'phu_bep'});
 const evaluate=ctx=>{const offer=host.makeOffer({jobId:'phu_bep',seed:7,rank:'hoc_viec',ctx});return host.evaluate({jobId:'phu_bep',task:offer.task,events,elapsedS:240});};
 const plain=evaluate({}),boosted=evaluate({talent});
 assert.equal(plain.valid,true);assert.equal(boosted.valid,true);assert.ok(boosted.quality>plain.quality);
 const args={evaluation:plain,rank:'hoc_viec',jobId:'phu_bep',accountAgeMs:0};
 assert.deepEqual(settle(tables,args),settle(tables,{...args,talent}));
});
