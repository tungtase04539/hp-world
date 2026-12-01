import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createSoloAdapter,eligibility,newSolo,SOLO_KEY,commandBody} from '../../js/talent/ui/model.js';
import {validateAllocation,BRANCHES} from '../../js/shared/talent/core.js';
import {talentParams} from '../../js/shared/talent/v2.js';
import {createTutorialSolo,SOLO_SAVE_KEY} from '../../js/quest3_solo_tutorial.js';
import {createSoloOrigin} from '../../js/v2/solo/origin.js';
import {mountTalentApp} from '../../js/talent/ui/index.js';
import {text} from '../../js/talent/ui/strings.js';
import {catalog,chapters,claims,enabled,progress,seeded,talent,memory,questSave,root,fetchJson,prepared} from './fixtures/nx24/solo.mjs';
import {legacyTrace} from './fixtures/nx24/legacy_trace.mjs';
import {talentDom,settle} from './fixtures/nx24/dom.mjs';

const reader=()=>import('../../js/talent/ui/solo_snapshot.js');
const read=async(storage,target={jobId:'ban_hang_cho'},extra={})=>(await reader()).readSoloTalentSnapshot({storage,catalog,chapters,...extra},target);
const allClaims=claims.filter(c=>/^ch[1-6]$/.test(c.chapter)).map(c=>progress(c.lastQuestId));
const allocation=(branch,tier)=>catalog.nodes.filter(n=>n.branchId===branch&&n.tier<=tier).map(n=>n.id);
const cost=nodes=>nodes.reduce((sum,id)=>sum+catalog.nodes.find(n=>n.id===id).cost,0);
const body=(s,kind,payload={})=>commandBody(s,kind,payload,'00000000-0000-4000-8000-000000000001');
const neutralFailure=(value,code)=>{
 assert.equal(value.valid,false);assert.equal(value.code,code);assert.deepEqual(value.params,{});
 assert.equal(value.snapshot,null);assert.equal(value.revision,null);assert.equal(value.claimIdentity,null);
 assert.ok(Object.isFrozen(value));assert.ok(Object.isFrozen(value.params));
};

test('claimed v2 chapter unlocks the existing solo adapter',async()=>{
 const chapter=claims.find(c=>c.chapter==='ch1');
 assert.equal(chapter.lastQuestId,'v2story.ch1.s04');
 const storage=seeded([progress(chapter.lastQuestId)]);
 const adapter=createSoloAdapter(storage,catalog,undefined,enabled);
 const snapshot=await adapter.state();
 assert.deepEqual(snapshot.unlockedBranches,['trade','social']);
 assert.equal(eligibility(catalog.nodes.find(n=>n.id==='trade.t1'),snapshot,catalog.nodes),'available');
});

test('NX24 Provides match final source; the synchronous version 1 API is exercised',async()=>{
 const source=fs.readFileSync(new URL('js/talent/ui/solo_snapshot.js',root),'utf8');
 for(const regex of [/export const SOLO_TALENT_SNAPSHOT_VERSION\s*=\s*1\b/,/export function readSoloTalentSnapshot\(/])assert.match(source,regex);
 const api=await reader();assert.equal(api.SOLO_TALENT_SNAPSHOT_VERSION,1);
 const result=api.readSoloTalentSnapshot({storage:memory(),catalog,chapters},{jobId:'phu_bep'});
 assert.equal(result.version,1);assert.equal(result.valid,true);assert.equal(result instanceof Promise,false);
});

test('fresh saves and optional initial state are detached; each key is captured once and reading never saves',async()=>{
 const storage=memory(),initial=talent({rank:{test:{floor:'rookie'}}});
 const fresh=await read(storage);assert.equal(fresh.valid,true);assert.equal(fresh.code,'fresh');
 assert.deepEqual(fresh.snapshot,newSolo());assert.deepEqual(fresh.params,{});assert.equal(fresh.revision,0);
 assert.deepEqual(storage.reads,[SOLO_KEY,SOLO_SAVE_KEY]);assert.deepEqual(storage.writes,[]);
 storage.reads.length=0;
 const supplied=await read(storage,undefined,{initial});assert.equal(supplied.snapshot.level,20);
 assert.ok(Object.isFrozen(supplied.snapshot.rank.test));initial.rank.test.floor='changed';
 assert.equal(supplied.snapshot.rank.test.floor,'rookie');assert.deepEqual(storage.writes,[]);
 assert.throws(()=>{supplied.snapshot.rank.test.floor='mutated';},TypeError);
 assert.throws(()=>supplied.snapshot.nodes.push('trade.t1'),TypeError);
});

test('explicit synchronous reader is inert even when browser globals, fetch, hooks and clocks are unavailable',async()=>{
 const {readSoloTalentSnapshot}=await reader();
 const storage=seeded(allClaims,talent({nodes:['trade.t1'],spentPoints:1}));
 const keys=['window','document','localStorage','fetch','setTimeout','setInterval'],saved=new Map(keys.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 const now=Date.now,fail=()=>{throw Error('reader_side_effect');};
 try{
  for(const key of keys)Object.defineProperty(globalThis,key,{configurable:true,get:fail});
  Date.now=fail;
  const result=readSoloTalentSnapshot({storage,catalog,chapters},{jobId:'ban_hang_cho'});
  assert.equal(result.valid,true);assert.equal(result.params.previewCount,8);
  assert.deepEqual(storage.reads,[SOLO_KEY,SOLO_SAVE_KEY]);assert.deepEqual(storage.writes,[]);
 }finally{
  Date.now=now;
  for(const [key,descriptor] of saved){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
 }
});

test('reader reports unavailable storage, catalog, authored chapters and malformed targets without progression',async()=>{
 for(const storage of [undefined,null,{}, {getItem(){throw Error('denied');}},
  {getItem(k){if(k===SOLO_SAVE_KEY)throw Error('denied');return null;}}])neutralFailure(await read(storage),'storage_unavailable');
 for(const mutate of [c=>{c.nodes[0].cost=0;},c=>{c.nodes[0].minLevel=0;},c=>{c.nodes[1]=c.nodes[0];},c=>{c.catalogVersion='other';}]){
  const bad=structuredClone(catalog);mutate(bad);neutralFailure(await read(memory(),undefined,{catalog:bad}),'catalog_unavailable');
 }
 for(const bad of [undefined,[],{},[null],[{id:'ch1',chapter:1,scenes:[]}]])neutralFailure(await read(memory(),undefined,{chapters:bad}),'chapters_unavailable');
 for(const target of [null,{},[],{jobId:'phu_bep',system:'npc.dialogue'},{jobId:1},{other:'phu_bep'},{system:''}])neutralFailure(await read(memory(),target),'invalid_target');
});

test('talent metadata, revision and quest envelope corruption cannot yield plausible talent effects',async()=>{
 for(const bad of ['', 'broken', 'null', JSON.stringify({nodes:['trade.t1']})]){
  neutralFailure(await read(memory([[SOLO_KEY,bad]])),'talent_corrupt');
 }
 for(const revision of [-1,.5,Number.MAX_SAFE_INTEGER+1,'1',null]){
  neutralFailure(await read(seeded(allClaims,talent({revision,nodes:['trade.t1'],spentPoints:1}))),'talent_corrupt');
 }
 for(const raw of ['', 'broken', '{}', JSON.stringify({version:1,quests:{}})]){
  const storage=seeded(allClaims);storage.data.set(SOLO_SAVE_KEY,raw);
  neutralFailure(await read(storage),'story_corrupt');assert.deepEqual(storage.writes,[]);
 }
 const storage=seeded(allClaims,talent({nodes:['trade.t1'],spentPoints:1}));
 const box=JSON.parse(storage.data.get(SOLO_SAVE_KEY));box.checksum='00000000';
 storage.data.set(SOLO_SAVE_KEY,JSON.stringify(box));
 const quotas=[];const solo=createTutorialSolo({storage,onQuota:event=>quotas.push(event.reason)});
 assert.deepEqual(quotas,['corrupt']);assert.deepEqual(solo.state.quests,{});
 neutralFailure(await read(storage),'story_corrupt');assert.deepEqual(storage.writes,[]);
});

test('every authored chapter uses its actual final claimed quest and exact branch mapping',async()=>{
 const expected={0:[],1:['trade','social'],2:['arts'],3:['heritage'],4:['drive','river'],5:['craft'],6:['sport']};
 assert.equal(claims.find(c=>c.chapter==='ch2').lastQuestId,'v2story.ch2.s05');
 for(const claim of claims){
  const chapter=chapters.find(c=>c.id===claim.chapter),storage=seeded([progress(claim.lastQuestId)]);
  const value=await read(storage);assert.equal(value.valid,true,claim.chapter);
  assert.deepEqual(value.snapshot.unlockedBranches,expected[chapter.chapter],claim.chapter);
  assert.ok(value.snapshot.milestones.includes(`v2.chapter.${chapter.chapter}.done`));
  if(claim.legacyMilestone)assert.ok(value.snapshot.milestones.includes(claim.legacyMilestone));
  assert.deepEqual(storage.writes,[]);
 }
 for(const n of [1,2,3,4,5,6]){
  const value=await read(seeded([progress(`story.${n}.3`)]));
  assert.equal(value.valid,true);assert.deepEqual(value.snapshot.unlockedBranches,expected[n]);
 }
});

test('done, active, non-final and unknown claims never unlock; origin facts and saved v2 milestones are not authority',async()=>{
 const final=claims.find(c=>c.chapter==='ch1').lastQuestId;
 for(const row of [progress(final,'done'),progress(final,'active'),progress('v2story.ch1.s03'),progress('v2story.unknown.s99'),
  {...progress(final),questId:'story.1.2'}]){
  const storage=seeded([row]);const value=await read(storage);assert.equal(value.valid,true);
  assert.deepEqual(value.snapshot.unlockedBranches,[]);assert.deepEqual(value.snapshot.milestones,[]);
 }
 const storage=seeded([progress(final,'done')]);
 const solo=createTutorialSolo({storage});
 const origin=createSoloOrigin({getState:()=>solo.state,save:()=>assert.fail('no story save'),tables:prepared.tables});
 assert.ok(origin.facts().chaptersDone.includes('ch1'));
 assert.deepEqual((await read(storage)).snapshot.unlockedBranches,[]);
 for(const milestones of [['v2.chapter.1.done','v2story.ch1.s04.claimed'],['v2.chapter.1.done','talent.trial.chosen']]){
  const forged=seeded([],talent({milestones,unlockedBranches:['trade','social','craft']}));
  assert.deepEqual((await read(forged)).snapshot.unlockedBranches,[]);
  forged.data.set(SOLO_KEY,JSON.stringify(talent({milestones,unlockedBranches:['trade'],nodes:['trade.t1'],spentPoints:1})));
  neutralFailure(await read(forged),'allocation_invalid');
 }
});

test('real valid allocations for every branch and multiple job/system targets match the sole G19 resolver',async()=>{
 const targets=[...prepared.tables.jobs.rows.map(row=>({jobId:row.id})),
  ...['shop4.manager','shop4.counter','npc.contacts','npc.dialogue','so.photo_mission','life.exercise','life2.fishing','talent.roles'].map(system=>({system}))];
 for(const branch of BRANCHES){
  const nodes=allocation(branch,5),storage=seeded(allClaims,talent({nodes,spentPoints:cost(nodes)}));
  for(const target of targets){
   const value=await read(storage,target);assert.equal(value.valid,true,branch+JSON.stringify(target));
   assert.equal(validateAllocation(catalog.nodes,value.snapshot.nodes,value.snapshot),10);
   assert.deepEqual(value.params,talentParams(nodes,target));assert.ok(Object.isFrozen(value.params));
  }
  assert.deepEqual(storage.writes,[]);
 }
 const nodes=[...allocation('craft',4),...allocation('trade',4),...allocation('social',3)];
 const storage=seeded(allClaims,talent({nodes,spentPoints:cost(nodes)}));
 for(const target of [{jobId:'phu_bep'},{jobId:'ban_hang_cho'},{jobId:'tra_da'},{system:'npc.dialogue'},{system:'shop4.counter'}]){
  const value=await read(storage,target);assert.equal(value.valid,true);assert.deepEqual(value.params,talentParams(nodes,target));
 }
});

test('invalid, duplicate, over-budget, prerequisite, level and every branch/tier gate are enforced',async()=>{
 for(const overrides of [
  {nodes:['missing'],spentPoints:1}, {nodes:['trade.t1','trade.t1'],spentPoints:2},
  {nodes:['trade.t1'],spentPoints:0}, {nodes:['trade.t2'],spentPoints:2},
  {nodes:allocation('trade',4),spentPoints:7,level:7,earnedPoints:7},
  {nodes:[...allocation('trade',5),...allocation('drive',5),'craft.t1'],spentPoints:20},
 ])neutralFailure(await read(seeded(allClaims,talent(overrides))),'allocation_invalid');
 for(const branch of BRANCHES){
  const nodes=allocation(branch,1);
  neutralFailure(await read(seeded([],talent({nodes,spentPoints:1,unlockedBranches:[branch]}))),'allocation_invalid');
 }
 for(const [tier,missingChapter] of [[2,2],[3,3],[4,4],[5,6]]){
  const nodes=allocation('trade',tier),rows=allClaims.filter(p=>p.questId!==claims.find(c=>c.chapter===`ch${missingChapter}`).lastQuestId);
  neutralFailure(await read(seeded(rows,talent({nodes,spentPoints:cost(nodes)}))),'allocation_invalid');
 }
});

test('claim identity changes at a fixed allocation revision; captured reads and old frozen results remain stable',async()=>{
 const storage=seeded([],talent({revision:7})),old=await read(storage);
 questSave(storage,[progress(claims.find(c=>c.chapter==='ch0_sinh_vien').lastQuestId)]);
 storage.writes.length=0;const next=await read(storage);
 assert.equal(old.revision,next.revision);assert.notEqual(old.claimIdentity,next.claimIdentity);
 assert.equal(old.snapshot.milestones.length,0);assert.deepEqual(old.params,{});
 const nodes=allocation('trade',1);
 storage.data.set(SOLO_KEY,JSON.stringify(talent({revision:8,nodes,spentPoints:1})));
 questSave(storage,[progress(claims.find(c=>c.chapter==='ch1').lastQuestId)]);
 const allocated=await read(storage);assert.equal(allocated.revision,8);assert.equal(allocated.params.previewCount,8);
 assert.deepEqual(old.snapshot.nodes,[]);assert.deepEqual(old.params,{});
 assert.throws(()=>{allocated.params.previewCount=99;},TypeError);
 const raws=new Map(storage.data),reads=[];
 const unstable={getItem(key){reads.push(key);const raw=raws.get(key);raws.set(key,'corrupt');return raw;},setItem(){assert.fail('read wrote storage');}};
 const captured=await read(unstable);assert.equal(captured.valid,true);assert.deepEqual(captured.params,allocated.params);
 assert.deepEqual(reads,[SOLO_KEY,SOLO_SAVE_KEY]);
 storage.data.set(SOLO_KEY,JSON.stringify(talent({revision:9})));
 const reset=await read(storage);assert.equal(reset.revision,9);assert.deepEqual(reset.params,{});
 assert.equal(allocated.revision,8);assert.equal(allocated.params.previewCount,8);assert.deepEqual(allocated.snapshot.nodes,['trade.t1']);
});

test('flag off and three-argument state/commands match the observed base trace with no content access or hooks',async()=>{
 const baseline=JSON.parse(fs.readFileSync(new URL('./fixtures/nx24/legacy_trace.json',import.meta.url),'utf8'));
 let fetches=0,hooks=0;const prior={fetch:globalThis.fetch,window:globalThis.window,document:globalThis.document};
 globalThis.window={addEventListener(){hooks++;},dispatchEvent(){hooks++;}};
 globalThis.document={addEventListener(){hooks++;}};
 globalThis.fetch=()=>{fetches++;throw Error('flag_off_fetch');};
 try{
  const off={enabled:false,get content(){assert.fail('disabled content hook');},get fetchJson(){assert.fail('disabled fetch hook');}};
  assert.deepEqual(await legacyTrace(),baseline);assert.deepEqual(await legacyTrace(off),baseline);
  assert.equal(fetches,0);assert.equal(hooks,0);
 }finally{Object.assign(globalThis,prior);}
});

test('enabled adapter lazily shares the real validated story cache; loading errors cannot publish progress',async()=>{
 let calls=0;const content={},options={enabled:true,content,fetchJson:async path=>{calls++;return fetchJson(path);}};
 const storage=seeded([progress(claims.find(c=>c.chapter==='ch1').lastQuestId)]);
 const a=createSoloAdapter(storage,catalog,undefined,options),b=createSoloAdapter(storage,catalog,undefined,options);
 assert.equal(calls,0);
 const [sa,sb]=await Promise.all([a.state(),b.state()]);assert.equal(calls,66);assert.deepEqual(sa,sb);
 await a.state();assert.equal(calls,66);assert.deepEqual(storage.writes,[]);
 const failed=createSoloAdapter(storage,catalog,undefined,{enabled:true,content:{},fetchJson:async()=>{throw Error('unavailable');}});
 assert.deepEqual(await failed.state(),{ok:false,code:'service_unavailable',reason:'chapters_unavailable'});
 assert.equal((await failed.command(body(sa,'choose_branch',{branchId:'craft'}))).ok,false);assert.deepEqual(storage.writes,[]);
});

test('trial command accepts only verified chapter zero or legacy chapter one and persists its actual selected branch',async()=>{
 for(const row of [progress(claims.find(c=>c.chapter==='ch0_tai_xe').lastQuestId),progress('story.1.3')]){
  const storage=seeded([row]),a=createSoloAdapter(storage,catalog,undefined,enabled);
  const ack=await a.command(body({revision:0},'choose_branch',{branchId:'craft'}));
  assert.equal(ack.ok,true);assert.ok(ack.snapshot.unlockedBranches.includes('craft'));
  const saved=JSON.parse(storage.data.get(SOLO_KEY));assert.ok(saved.milestones.includes('talent.trial.chosen:craft'));
  assert.ok(saved.milestones.includes('talent.trial.chosen'));assert.equal(saved.revision,1);
  const reload=createSoloAdapter(storage,catalog,undefined,enabled),s=await reload.state();
  assert.deepEqual(s,ack.snapshot);
  assert.ok(s.unlockedBranches.includes('craft'));assert.ok(!s.unlockedBranches.includes('sport'));
  assert.equal((await reload.command(body(s,'choose_branch',{branchId:'river'}))).code,'not_eligible');
 }
 for(const row of [progress(claims.find(c=>c.chapter==='ch0_tai_xe').lastQuestId,'done'),progress('story.6.3')]){
  const storage=seeded([row]),a=createSoloAdapter(storage,catalog,undefined,enabled);
  assert.equal((await a.command(body({revision:0},'choose_branch',{branchId:'craft'}))).code,'not_eligible');
  assert.deepEqual(storage.writes,[]);
 }
});

test('commands validate allocations, fail writes atomically, serialize revisions and reread external resets and claims',async()=>{
 const storage=seeded([progress(claims.find(c=>c.chapter==='ch1').lastQuestId)]);
 const a=createSoloAdapter(storage,catalog,undefined,enabled),s=await a.state();
 const old=await read(storage);
 const set=storage.setItem;storage.setItem=()=>{throw Error('quota');};
 assert.equal((await a.command(body(s,'learn',{nodeId:'trade.t1'}))).code,'storage');
 assert.deepEqual((await a.state()).nodes,[]);assert.equal((await read(storage)).revision,0);
 storage.setItem=set;
 const results=await Promise.all([a.command(body(s,'learn',{nodeId:'trade.t1'})),a.command(body(s,'learn',{nodeId:'social.t1'}))]);
 assert.equal(results[0].ok,true);assert.equal(results[1].code,'revision_conflict');
 assert.deepEqual(old.snapshot.nodes,[]);assert.equal((await read(storage)).revision,1);
 const now=await a.state();assert.deepEqual(now.nodes,['trade.t1']);
 assert.equal((await a.command(body(now,'learn',{nodeId:'trade.t1'}))).code,'not_eligible');
 assert.equal((await a.command(body(now,'learn',{nodeId:'trade.t2'}))).code,'not_eligible');
 assert.equal((await a.command(body(now,'set_primary',{branchId:'trade'}))).code,'not_eligible');
 assert.equal((await a.command(body(now,'respec_apply'))).code,'service_unavailable');
 const saved=JSON.parse(storage.data.get(SOLO_KEY));assert.deepEqual(saved.milestones,[]);
 questSave(storage,[]);assert.equal((await a.state()).ok,false);neutralFailure(await read(storage),'allocation_invalid');
 storage.data.set(SOLO_KEY,JSON.stringify(newSolo()));
 assert.deepEqual(await a.state(),newSolo());assert.deepEqual(await createSoloAdapter(storage,catalog,undefined,enabled).state(),newSolo());
 assert.equal((await a.command(body(now,'set_icon',{visible:false}))).code,'revision_conflict');
 storage.data.delete(SOLO_KEY);assert.deepEqual(await a.state(),newSolo());
 assert.deepEqual((await read(storage)).params,{});
});

test('enabled practice remains local and initial compatibility ends after a durable save or external removal',async()=>{
 const storage=memory(),a=createSoloAdapter(storage,catalog,talent(),enabled);
 assert.equal((await a.state()).level,20);
 assert.equal((await a.command(body({revision:0},'set_icon',{visible:false}))).ok,true);
 storage.data.delete(SOLO_KEY);assert.deepEqual(await a.state(),newSolo());
 await a.practice();const s=await a.state();assert.deepEqual(s.unlockedBranches,BRANCHES);
 assert.equal((await a.command(body(s,'learn',{nodeId:'craft.t1'}))).ok,true);
 assert.equal((await createSoloAdapter(storage,catalog,undefined,enabled).state()).spentPoints,1);
 const oldStorage=memory(),legacy=createSoloAdapter(oldStorage,catalog);
 await legacy.practice();const old=await legacy.state();
 assert.equal((await legacy.command(body(old,'learn',{nodeId:'trade.t1'}))).ok,true);
 const modern=createSoloAdapter(oldStorage,catalog,undefined,enabled);
 assert.deepEqual(await modern.state(),await legacy.state());
 assert.equal((await read(oldStorage)).params.previewCount,8);
});

test('two enabled adapters cannot publish different allocations from the same revision',async()=>{
 const storage=seeded([progress(claims.find(c=>c.chapter==='ch1').lastQuestId)]);
 const a=createSoloAdapter(storage,catalog,undefined,enabled),b=createSoloAdapter(storage,catalog,undefined,enabled);
 const results=await Promise.all([a.command(body({revision:0},'learn',{nodeId:'trade.t1'})),b.command(body({revision:0},'learn',{nodeId:'social.t1'}))]);
 assert.equal(results.filter(r=>r.ok===true).length,1);
 assert.equal(results.filter(r=>r.code==='revision_conflict').length,1);
 const now=await a.state();assert.equal(now.revision,1);assert.equal(now.nodes.length,1);assert.equal(storage.writes.length,1);
 assert.deepEqual(now,(await b.state()));
});

test('real solo talent mount exposes chapter zero trial without chapter six, saves choice and survives reload',async()=>{
 await talentDom(async({document,events})=>{
  const storage=seeded([progress(claims.find(c=>c.chapter==='ch0_sinh_vien').lastQuestId)]);
  const host=document.createElement('div'),game={v2:{getV2Enabled:()=>true},quest3Content:enabled.content};
  const latest=()=>events.filter(e=>e.kind==='hp3d:talent-state').at(-1)?.detail.snapshot;
  let dispose=mountTalentApp(host,{solo:true,soloCatalog:catalog,storage,game,lang:'en',params:{branchId:'craft'}});
  try{
   await settle(()=>latest());
   assert.deepEqual(latest().unlockedBranches,[]);
   assert.ok(!latest().milestones.includes('story.1.3.claimed'));assert.ok(!latest().milestones.includes('story.6.3.claimed'));
   const choose=host.querySelectorAll('button').find(b=>b.textContent===text('en','choose'));
   assert.ok(choose);assert.equal(choose.disabled,false);choose.click();
   await settle(()=>latest()?.revision===1);
   assert.deepEqual(latest().unlockedBranches,['craft']);assert.deepEqual(latest().nodes,[]);
   assert.ok(latest().milestones.includes('talent.trial.chosen:craft'));
   assert.ok(events.some(e=>e.kind==='hp3d:talent:chosen'&&e.detail.branch==='craft'));
   const reload=host.querySelectorAll('button').find(b=>b.textContent===text('en','reload'));reload.click();
   await settle(()=>host.querySelector('.talent-status')?.textContent==='');
   assert.deepEqual(latest().unlockedBranches,['craft']);
   assert.ok(!host.querySelectorAll('button').some(b=>b.textContent===text('en','choose')));
   dispose();events.length=0;
   dispose=mountTalentApp(host,{solo:true,soloCatalog:catalog,storage,game,lang:'en'});
   await settle(()=>latest());assert.deepEqual(latest().unlockedBranches,['craft']);
  }finally{dispose();}
 });
});

test('real mount hides unclaimed chapter zero and keeps flag-off and online trial behavior',async()=>{
 await talentDom(async({document,events})=>{
  for(const mode of ['unclaimed','off','online']){
   const storage=seeded([progress(claims.find(c=>c.chapter==='ch0_sinh_vien').lastQuestId,'done')]);
   const host=document.createElement('div'),online=mode==='online';events.length=0;
   const game={v2:{getV2Enabled:()=>mode==='unclaimed'},get quest3Content(){
    assert.equal(mode,'unclaimed','flag off must not read story content');return enabled.content;
   }};
   let stateCalls=0;
   const dispose=mountTalentApp(host,{solo:!online,soloCatalog:catalog,storage,game,lang:'en',
    talents:online?{catalog:async()=>catalog,state:async()=>{stateCalls++;return talent({milestones:['v2.chapter.0.done']});},command:()=>assert.fail('online trial should stay hidden')}:undefined});
   try{
    await settle(()=>host.querySelectorAll('button').some(b=>b.dataset.page==='tree'));
    assert.ok(!host.querySelectorAll('button').some(b=>b.textContent===text('en','choose')));
    assert.deepEqual(storage.writes,[]);if(online)assert.equal(stateCalls,1);
   }finally{dispose();}
  }
 });
});
