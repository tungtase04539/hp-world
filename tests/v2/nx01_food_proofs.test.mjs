import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createSoloFood} from '../../js/v2/solo/food.js';
import {createSoloSo,createStandaloneSoStore} from '../../js/v2/solo/so.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createFoodCatalog} from '../../js/shared/v2/jobs/food/catalog.js';
import {createFoodPlugins} from '../../js/shared/v2/jobs/food/index.js';
import {createFoodAuthority} from '../../js/shared/v2/jobs/food/authority.js';
import {advanceRecipeLearning,canSellFood} from '../../js/shared/v2/jobs/food/recipes.js';
import {npcStateAt} from '../../js/shared/v2/npc_schedule.js';
import {gameTime,gameHourFloat,GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
import {createSoloNeeds} from '../../js/v2/solo/needs.js';
import {scanBrandText} from '../../tools/ci_brand_grep.mjs';
import {realFixture,memoryStorage,fileStorage,observeStore,npcAt,placeAtWork} from './fixtures/nx01/real.mjs';
import {seededRandom} from './harness.mjs';

const root=new URL('../../',import.meta.url);
const read=path=>fs.readFileSync(new URL('../../'+path,import.meta.url),'utf8');
const SO_KEY='hp3d.v2.so.v1',FOOD_KEY='v2.food.solo',PROOF_KEY='v2.food.proofs.solo.v1';
const clone=value=>structuredClone(value);
const error=(result,code)=>{assert.equal(result?.ok,false,JSON.stringify(result));if(code)assert.equal(result.code,code,JSON.stringify(result));assert.equal(typeof result?.then,'undefined');assert.equal(result.emits,undefined);};
const success=result=>{assert.equal(result.ok,true,JSON.stringify(result));assert.equal(typeof result.then,'undefined');return result;};
const snapshot=f=>f.storage.getItem('hp3d.v2.solo.v1');
const evidence=(name,value)=>{
  const directory=process.env.NX01_EVIDENCE_DIR;if(!directory)return;
  fs.mkdirSync(directory,{recursive:true});
  fs.writeFileSync(path.join(directory,name+'.json'),JSON.stringify(value,null,2)+'\n');
};
const soOptions=f=>({store:f.store,catalog:f.catalog16,now:f.now,position:f.player,hour:()=>gameHourFloat(f.now()),weather:()=>({state:'clear',precipitation:0})});
const proofOptions=f=>({store:f.store,catalog:f.catalog,npcs:f.npcs,anchors:f.anchors,paths:f.paths,now:f.now,position:f.player,raining:f.raining});
async function compose({fixture=realFixture(),control,so:extraSo={},proofs:extraProofs={},food:extraFood={}}={}){
  const observed=control?observeStore(fixture.store,control):null;
  const f={...fixture,...(observed?{store:observed.store,calls:observed.calls}:{})};
  f.so=createSoloSo({...soOptions(f),...extraSo});
  assert.equal(typeof f.so.foodAdapter,'function','missing q-bound Sổ food adapter');
  const {createSoloFoodProofs}=await import('../../js/v2/solo/food_proofs.js');
  f.proofs=createSoloFoodProofs({...proofOptions(f),...extraProofs});
  f.adapter=f.so.foodAdapter({proofs:f.proofs});
  f.needs=createSoloNeeds({store:f.store,tables:f.tables,now:f.now});
  f.options={store:f.store,tables:f.tables,catalog:f.catalog,plugins:f.plugins,rng:seededRandom(1201),now:f.now,so:f.adapter,...extraFood};
  f.engine=createSoloFood(f.options);return f;
}
function confirm(f,stage,capture,{requestId='confirm-'+capture.evidenceId,foodId=capture.foodId}={}){
  return f.engine.confirm({requestId,foodId,stage,evidenceId:capture.evidenceId});
}
function foundAndTasted(f,foodId=f.foodId,suffix='main'){
  const find=success(f.proofs.captureFind({requestId:'find-'+suffix,foodId}));success(confirm(f,'find',find));
  const canonical=f.catalog.byFood[find.foodId],kind=['ca_phe','tra_da'].includes(canonical.jobId)?'drink':'food';
  f.advance(1);f.needs.consume({kind,id:canonical.id,tasty:false,key:'consume-'+suffix});
  const taste=success(f.proofs.captureTaste({requestId:'taste-'+suffix,foodId,consumptionId:'consume-'+suffix}));success(confirm(f,'taste',taste));
  return {find,taste};
}
const sourceChecks=[
  ['js/v2/solo/food.js',String.raw`export\s+const\s+createSoloFood\b`],
  ['js/v2/solo/so.js',String.raw`export\s+function\s+createSoloSo\b`],
  ['js/v2/solo/so.js',String.raw`export\s+function\s+createStandaloneSoStore\b`],
  ['js/v2/solo/store.js',String.raw`export\s+function\s+createLocalSoloStore\b`],
  ['js/shared/v2/jobs/food/authority.js',String.raw`export\s+const\s+createFoodAuthority\b`],
  ['js/shared/v2/jobs/food/recipes.js',String.raw`export\s+const\s+advanceRecipeLearning\b`],
  ['js/shared/v2/npc_schedule.js',String.raw`export\s+const\s+npcStateAt\b`],
  ['js/shared/v2/clock.js',String.raw`export\s+(?:const|function)\s+gameTime\b`],
  ['js/v2/solo/needs.js',String.raw`export\s+function\s+createSoloNeeds\b`],
  ['js/v2/solo/needs.js',String.raw`const\s+prefix\s*=\s*\`v2needs:\$\{viewerId\}:`],
  ['js/shared/v2/clock.js',String.raw`export\s+(?:const|function)\s+gameHourFloat\b`],
  ['tools/ci_brand_grep.mjs',String.raw`export\s+function\s+scanBrandText\b`],
  ['js/v2/solo/so.js',String.raw`export\s+const\s+SO_FOOD_TX_VERSION\s*=\s*1\b`],
  ['js/v2/solo/so.js',String.raw`foodAdapter\s*\(`],
  ['js/v2/solo/food_proofs.js',String.raw`export\s+const\s+FOOD_PROOFS_VERSION\s*=\s*1\b`],
  ['js/v2/solo/food_proofs.js',String.raw`export\s+function\s+createSoloFoodProofs\b`],
  ['docs/v2/NX01_FOOD_PROOFS.md',String.raw`NX01_FOOD_PROOFS_V1`],
];

test('NX01 real G16/G10 solo composition proves and learns one canonical food',async t=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'nx01-food-'));
  t.after(()=>fs.rmSync(directory,{recursive:true,force:true}));
  const f=realFixture({storage:fileStorage(directory)});

  // Keep this before the dynamic producer import: BASE must fail on the
  // missing q-bound adapter, rather than only on an unresolved new module.
  assert.equal(typeof f.so.foodAdapter,'function','missing q-bound Sổ food adapter');

  const {FOOD_PROOFS_VERSION,createSoloFoodProofs}=await import('../../js/v2/solo/food_proofs.js');
  assert.equal(FOOD_PROOFS_VERSION,1);
  assert.equal(typeof createSoloFoodProofs,'function');
  for(const [path,pattern] of sourceChecks)assert.match(read(path),new RegExp(pattern,'m'),`${path} ${pattern}`);
  for(const path of ['js/v2/solo/food.js','js/v2/solo/so.js','js/v2/solo/food_proofs.js']){
    const scan=scanBrandText(path,read(path),[]);assert.deepEqual(scan.hits,[],path);
  }

  const proofs=createSoloFoodProofs({store:f.store,catalog:f.catalog,npcs:f.npcs,anchors:f.anchors,paths:f.paths,
    now:f.now,position:f.player,raining:f.raining,isCurrent:()=>true});
  assert.deepEqual(Object.keys(proofs).sort(),['captureFind','captureTaste','dispose','find','taste','teacherNear'].sort());
  const adapter=f.so.foodAdapter({proofs});
  assert.equal(adapter.ok,undefined);
  assert.deepEqual(Object.keys(adapter).sort(),['proofs','read','write'].sort());
  const food=createSoloFood({store:f.store,tables:f.tables,catalog:f.catalog,plugins:f.plugins,rng:()=>.25,now:f.now,so:adapter});
  assert.equal(food.ok,undefined);

  const findCapture=proofs.captureFind({requestId:'nx01-find',foodId:f.foodId});
  assert.equal(findCapture.ok,true,JSON.stringify(findCapture));
  assert.equal(findCapture.foodId,f.foodId);assert.equal(findCapture.stage,'find');
  assert.equal(proofs.captureFind({requestId:'nx01-find',foodId:f.foodId}).evidenceId,findCapture.evidenceId);
  const found=food.confirm({requestId:'nx01-find-confirm',foodId:f.foodId,stage:'find',evidenceId:findCapture.evidenceId});
  assert.equal(found.ok,true,JSON.stringify(found));

  const consumed=f.needs.consume({kind:'food',id:f.foodId,tasty:true,key:'nx01-meal'});
  assert.ok(Number.isFinite(consumed.bungNo));assert.ok(Number.isFinite(consumed.suc));
  const tasteCapture=proofs.captureTaste({requestId:'nx01-taste',foodId:f.foodId,consumptionId:'nx01-meal'});
  assert.equal(tasteCapture.ok,true,JSON.stringify(tasteCapture));
  const tasted=food.confirm({requestId:'nx01-taste-confirm',foodId:f.foodId,stage:'taste',evidenceId:tasteCapture.evidenceId});
  assert.equal(tasted.ok,true,JSON.stringify(tasted));

  const lesson=food.startLesson({requestId:'nx01-start',foodId:f.foodId});
  assert.equal(lesson.ok,true,JSON.stringify(lesson));
  f.advance(lesson.task.durationS*1000);
  const events=f.solution(lesson.task);
  const finished=food.finishLesson({requestId:'nx01-finish',lessonId:lesson.lessonId,events});
  assert.equal(finished.ok,true,JSON.stringify(finished));
  assert.equal(finished.emits.length,1);
  const state=await f.so.state();assert.equal(state.ok,true,JSON.stringify(state));
  assert.deepEqual(state.data.entries[f.food.soId].stamps,{tim:findCapture.atMs,nem:tasteCapture.atMs,hoc:finished.state.entries[f.food.soId].stamps.hoc});
  assert.equal(state.data.entries[f.food.soId].state,'confirmed');

  const stored=f.store.get('v2.food.proofs.solo.v1');
  assert.equal(stored.version,1);assert.equal(stored.scope,'solo');
  assert.equal(Object.values(stored.events).some(event=>Object.hasOwn(event,'consumedAt')),false);
  assert.equal(Object.values(stored.events).some(event=>Object.hasOwn(event,'tasty')),false);
  assert.equal(fs.readdirSync(directory).length,1,'one durable G0 document');
  const reloadedStore=createLocalSoloStore({storage:fileStorage(directory)});
  const reloadedSo=createSoloSo({store:reloadedStore,catalog:f.catalog16,now:f.now,position:f.player,hour:()=>gameHourFloat(f.now()),weather:()=>({state:'clear',precipitation:0})});
  const reloaded=await reloadedSo.state();assert.equal(reloaded.ok,true,JSON.stringify(reloaded));
  assert.deepEqual(reloaded.data.entries[f.food.soId].stamps,state.data.entries[f.food.soId].stamps);
  evidence('canonical-composition',{foodId:f.foodId,findCapture,tasteCapture,
    consumeReceipt:reloadedStore.get('v2needs:solo:receipt:nx01-meal'),
    task:lesson.task,events,finished,g16:reloaded.data,durable:JSON.parse(f.storage.getItem('hp3d.v2.solo.v1'))});
  const replay=food.confirm({requestId:'nx01-find-confirm',foodId:f.foodId,stage:'find',evidenceId:findCapture.evidenceId});
  assert.equal(replay.ok,true);assert.equal(replay.replayed,true);assert.deepEqual(replay.emits,[]);

  const standaloneStorage={getItem:()=>null,setItem(){}};
  const standalone=createSoloSo({store:createStandaloneSoStore({storage:standaloneStorage}),catalog:f.catalog16,now:f.now,
    position:f.player,hour:()=>gameHourFloat(f.now()),weather:()=>({state:'clear',precipitation:0})});
  assert.equal(standalone.foodAdapter({proofs}).code,'unavailable');
  assert.equal((await standalone.state()).ok,true);
});

test('NX01 APIs have the published versions, exact method signatures and frozen boundaries',async()=>{
  const f=await compose();const module=await import('../../js/v2/solo/food_proofs.js');
  assert.equal((await import('../../js/v2/solo/so.js')).SO_FOOD_TX_VERSION,1);assert.equal(module.FOOD_PROOFS_VERSION,1);
  for(const [path,pattern] of sourceChecks)assert.ok(new RegExp(pattern,'m').test(read(path)),path+' '+pattern);
  for(const [fn,length] of [[f.adapter.read,1],[f.adapter.write,2],[f.proofs.captureFind,1],[f.proofs.captureTaste,1],[f.proofs.find,3],[f.proofs.taste,3],[f.proofs.teacherNear,3],[f.proofs.dispose,0]]){
    assert.equal(typeof fn,'function');assert.equal(fn.length,length);
  }
  assert.ok(Object.isFrozen(f.so));assert.ok(Object.isFrozen(f.adapter));assert.ok(Object.isFrozen(f.proofs));assert.ok(Object.isFrozen(f.engine));
  assert.equal(f.adapter.proofs,f.proofs);assert.deepEqual(Object.keys(f.adapter.read(f.store)),['entries']);
  assert.deepEqual(Object.keys(f.engine).sort(),['confirm','finishLesson','startLesson']);
  assert.equal(f.so.foodAdapter().code,'unavailable');assert.equal(f.so.foodAdapter({proofs:{find(){},taste(){}}}).code,'unavailable');
  const before=snapshot(f);
  for(const so of [undefined,{},f.so,{read:f.adapter.read,write:f.adapter.write}])error(createSoloFood({...f.options,so}),'unavailable');
  assert.equal(snapshot(f),before);
});

test('NX01 canonical event logs complete every real G4 plugin and persist in a new G16 instance',async()=>{
  for(const jobId of ['phu_bep','tra_da','banh_da_cua','banh_mi_que','nem_cua_be','ca_phe']){
    const f=await compose(),food=f.catalog.foods.find(row=>row.jobId===jobId);
    placeAtWork(f,food.seller??food.teacher);const {find,taste}=foundAndTasted(f,food.id,jobId);
    placeAtWork(f,food.teacher);
    const lesson=success(f.engine.startLesson({requestId:'lesson-'+jobId,foodId:food.id}));
    assert.equal(lesson.task.mode,'lesson');assert.equal(lesson.task.role,null);assert.deepEqual(lesson.task.foodIds,[food.id]);
    f.advance(lesson.task.durationS*1000);
    const events=f.solution(lesson.task),scored=f.plugins.find(row=>row.id===jobId).score(events,lesson.task);
    assert.ok(scored.valid&&scored.orders[0].served&&scored.orders[0].completeRecipe,jobId);
    const body={requestId:'finish-'+jobId,lessonId:lesson.lessonId,events},finished=success(f.engine.finishLesson(body));
    assert.deepEqual(finished.emits,[{kind:'v2.so.confirmed',payload:{accountId:'solo',entryId:food.soId}}]);
    assert.deepEqual(finished.state.entries[food.soId].stamps,{tim:find.atMs,nem:taste.atMs,hoc:f.now()});
    assert.equal(canSellFood(f.catalog,finished.state,food.id),true);
    const store=createLocalSoloStore({storage:f.storage}),so=createSoloSo({...soOptions(f),store});
    const state=await so.state();assert.equal(state.ok,true);assert.deepEqual(state.data.entries,finished.state.entries);
    assert.equal(state.data.progress.pages.am_thuc.confirmed,1);assert.equal(state.data.progress.overall.total,281);
    const {createSoloFoodProofs}=await import('../../js/v2/solo/food_proofs.js');
    const proofs=createSoloFoodProofs({...proofOptions(f),store}),adapter=so.foodAdapter({proofs});
    const reloaded=createSoloFood({...f.options,store,so:adapter});
    const before=snapshot(f),proofsBefore=store.get(PROOF_KEY),replay=success(reloaded.finishLesson(body));
    assert.equal(replay.replayed,true);assert.deepEqual(replay.emits,[]);assert.deepEqual(replay.state,finished.state);assert.equal(snapshot(f),before);
    const repeated=success(reloaded.finishLesson({...body,requestId:'repeat-'+jobId}));
    assert.equal(repeated.replayed,true);assert.deepEqual(repeated.emits,[]);assert.deepEqual(repeated.state,finished.state);
    assert.deepEqual(store.get(PROOF_KEY),proofsBefore);
    assert.doesNotMatch(JSON.stringify(store.get(FOOD_KEY)),/"entries"\s*:|"state"\s*:|"wallet"\s*:|"jobXp"\s*:/);
  }
});

test('NX01 adapter detaches reads, preserves G16 roots/legacy/accounts and rejects non-food writes/regressions',async()=>{
  const f=await compose();const legacy={id:'so.cong_trinh.ct01',page:'cong_trinh',state:'seen_unconfirmed',seenAt:f.now()-10};
  f.store.set(SO_KEY,{version:1,entries:{[legacy.id]:legacy},accounts:{other:{entries:{},evidence:{fishMaxG:{},missions:{}},toldStories:[],receipts:{old:{keep:true}},photoClaims:{}}},legacyMarker:'keep'});
  const other=createSoloSo({...soOptions(f),accountId:'other'});
  assert.equal(other.foodAdapter({proofs:f.proofs}).code,'unavailable');
  assert.equal((await f.so.confirm('so.ca.ca01',{kind:'catch',serverConfirmed:true,weightG:845,atMs:f.now()})).ok,true);
  assert.equal((await f.so.confirm('so.stories.cc01',{kind:'story',serverConfirmed:true,atMs:f.now()})).ok,true);
  assert.equal((await f.so.command({action:'tell',entryId:'so.stories.cc01',enabled:true,requestId:'20000000-0000-4000-8000-000000000001'})).ok,true);
  f.store.tx(q=>{const root=q.get(SO_KEY);root.accounts.solo.photoClaims.photo={intent:'kept',verdict:{pass:false}};root.accounts.solo.album={photos:['kept']};q.set(SO_KEY,root);});
  const original=f.store.get(SO_KEY),view=f.adapter.read(f.store);
  assert.deepEqual(view.entries[legacy.id],legacy);view.entries[legacy.id].seenAt=0;assert.equal(f.adapter.read(f.store).entries[legacy.id].seenAt,legacy.seenAt);
  const found=success(f.proofs.captureFind({requestId:'preserve-find',foodId:f.foodId}));success(confirm(f,'find',found));
  const current=f.adapter.read(f.store),root=f.store.get(SO_KEY),expected=clone(original);expected.accounts.solo.entries[f.food.soId]=clone(current.entries[f.food.soId]);
  assert.deepEqual(root,expected);assert.equal((await other.state()).ok,true);assert.deepEqual((await other.state()).data.entries,{});
  const invalid=[];
  let next=clone(current);delete next.entries[f.food.soId];invalid.push(next);
  next=clone(current);next.entries[f.food.soId].stamps.tim--;invalid.push(next);
  next=clone(current);next.entries[f.food.soId].state='seen_unconfirmed';delete next.entries[f.food.soId].confirmedAt;invalid.push(next);
  next=clone(current);next.entries[f.food.soId].stamps={nem:f.now()};invalid.push(next);
  next=clone(current);next.entries[f.food.soId].seenAt--;invalid.push(next);
  next=clone(current);next.entries[f.food.soId].stamps.hoc=f.now();invalid.push(next);
  next=clone(current);next.entries[f.food.soId].stamps.nem=f.now()-1;invalid.push(next);
  next=clone(current);next.entries[f.food.soId].stamps.nem=f.now()+1;invalid.push(next);
  next=clone(current);next.entries[legacy.id].seenAt--;invalid.push(next);
  next=clone(current);next.entries['so.am_thuc.unknown']={...next.entries[f.food.soId],id:'so.am_thuc.unknown'};invalid.push(next);
  next=clone(current);next.evidence={};invalid.push(next);
  next=clone(current);next.entries[f.food.soId].stamps.nem=f.now();next.entries['so.am_thuc.mon01']={id:'so.am_thuc.mon01',page:'am_thuc',state:'confirmed',seenAt:f.now(),confirmedAt:f.now(),stamps:{tim:f.now()}};invalid.push(next);
  for(const state of invalid){const before=snapshot(f);error(f.store.tx(q=>f.adapter.write(q,state)));assert.equal(snapshot(f),before);}
  const before=snapshot(f);success(f.store.tx(q=>f.adapter.write(q,f.adapter.read(q))));assert.equal(snapshot(f),before);
  const foreign=createLocalSoloStore({storage:memoryStorage()});error(f.adapter.read(foreign),'unavailable');error(f.adapter.write(foreign,current),'unavailable');
});

test('NX01 seen-only import never grants taste/lesson or a learned menu',async()=>{
  const f=await compose();const body={action:'import',requestId:'20000000-0000-4000-8000-000000000002',ids:[f.food.soId]};
  assert.equal((await f.so.command(body)).ok,true);
  assert.equal((await f.so.state()).data.entries[f.food.soId].state,'seen_unconfirmed');
  assert.equal(canSellFood(f.catalog,f.adapter.read(f.store),f.foodId),false);
  error(f.engine.startLesson({requestId:'seen-start',foodId:f.foodId}),'recipe_stage_required');
  f.needs.consume({kind:'food',id:f.foodId,key:'seen-meal'});
  const taste=success(f.proofs.captureTaste({requestId:'seen-taste',foodId:f.foodId,consumptionId:'seen-meal'}));
  error(confirm(f,'taste',taste),'recipe_stage_required');
  assert.equal(f.store.get(FOOD_KEY),undefined);assert.equal((await f.so.state()).data.entries[f.food.soId].state,'seen_unconfirmed');
  const found=success(f.proofs.captureFind({requestId:'seen-find',foodId:f.foodId}));success(confirm(f,'find',found));
  success(confirm(f,'taste',taste));assert.equal(canSellFood(f.catalog,f.adapter.read(f.store),f.foodId),false);
});

test('NX01 capture replay binds complete intent, canonical aliases and one receipt per taste event across reload',async()=>{
  const f=await compose();const food=f.catalog.byFood.banh_ran;placeAtWork(f,food.teacher);
  const find=success(f.proofs.captureFind({requestId:'alias-find',foodId:'dish_slot_26'}));
  assert.equal(find.foodId,'banh_ran');assert.equal(f.proofs.find(f.store,'solo',{foodId:'banh_ran',evidenceId:find.evidenceId}).npcId,food.teacher);
  const before=snapshot(f);assert.equal(success(f.proofs.captureFind({requestId:'alias-find',foodId:'dish_slot_26'})).evidenceId,find.evidenceId);assert.equal(snapshot(f),before);
  error(f.proofs.captureFind({requestId:'alias-find',foodId:'banh_ran'}),'conflict');
  error(f.proofs.captureFind({requestId:'alias-find',foodId:'banh_cuon'}),'conflict');
  error(f.proofs.captureFind({requestId:'recipe-alias',foodId:'recipe_banh_ran'}),'unknown_food');
  success(confirm(f,'find',find,{foodId:'dish_slot_26'}));
  f.needs.consume({kind:'food',id:'banh_ran',key:'alias-consume',tasty:false});
  const taste=success(f.proofs.captureTaste({requestId:'alias-taste',foodId:'dish_slot_26',consumptionId:'alias-consume'}));
  success(confirm(f,'taste',taste,{foodId:'dish_slot_26'}));
  error(f.proofs.captureTaste({requestId:'alias-find',foodId:'dish_slot_26',consumptionId:'alias-consume'}),'conflict');
  error(f.proofs.captureTaste({requestId:'alias-taste',foodId:'dish_slot_26',consumptionId:'different'}),'conflict');
  error(f.proofs.captureTaste({requestId:'alias-duplicate',foodId:'dish_slot_26',consumptionId:'alias-consume'}),'conflict');
  error(f.proofs.captureTaste({requestId:'alias-other-food',foodId:'banh_cuon',consumptionId:'alias-consume'}),'invalid_consumption');
  const {createSoloFoodProofs}=await import('../../js/v2/solo/food_proofs.js');const store=createLocalSoloStore({storage:f.storage});
  const proofs=createSoloFoodProofs({...proofOptions(f),store});
  assert.equal(success(proofs.captureTaste({requestId:'alias-taste',foodId:'dish_slot_26',consumptionId:'alias-consume'})).evidenceId,taste.evidenceId);
  assert.equal(success(proofs.captureFind({requestId:'alias-find',foodId:'dish_slot_26'})).evidenceId,find.evidenceId);
  error(proofs.captureTaste({requestId:'alias-reload-duplicate',foodId:'banh_ran',consumptionId:'alias-consume'}),'conflict');
  assert.equal(Object.keys(store.get(PROOF_KEY).events).length,2);
});

test('NX01 G10 durable action/kind/canonical food/result are required; tasty and copied DTOs do not authorize',async()=>{
  const f=await compose(),capture=(id,extra={})=>f.proofs.captureTaste({requestId:'taste-'+id,foodId:f.foodId,consumptionId:id,...extra});
  error(capture('missing'),'invalid_consumption');
  const dto=f.needs.consume({kind:'food',id:f.foodId,tasty:true,key:'real'});
  assert.equal(Object.hasOwn(dto,'atMs'),false);assert.equal(Object.hasOwn(dto,'at'),false);
  error(capture('real',{receipt:dto}),'invalid_request');error(capture('real',{tasty:true}),'invalid_request');error(capture('real',{verified:true}),'invalid_request');
  for(const key of ['copied','sleep','wrong-food','wrong-kind','bad-result','bad-effects','extra-time']){
    const valid=clone(f.store.get('v2needs:solo:receipt:real'));
    if(key==='copied')f.store.set('v2needs:solo:receipt:'+key,dto);
    if(key==='sleep'){f.needs.sleep(key);}
    if(key==='wrong-food')f.needs.consume({kind:'food',id:'banh_da_cua',key});
    if(key==='wrong-kind')f.needs.consume({kind:'drink',id:f.foodId,key});
    if(key==='bad-result'){valid.result.suc=null;f.store.set('v2needs:solo:receipt:'+key,valid);}
    if(key==='bad-effects'){valid.result.effects.canRun=false;f.store.set('v2needs:solo:receipt:'+key,valid);}
    if(key==='extra-time'){valid.result.consumedAt=f.now();f.store.set('v2needs:solo:receipt:'+key,valid);}
    error(capture(key),'invalid_consumption');
  }
  assert.equal(f.store.get(PROOF_KEY),undefined);
  const tasty=success(capture('real'));assert.equal(tasty.atMs,f.now());assert.notEqual(tasty.atMs,dto.buffUntil);
  f.needs.consume({kind:'food',id:f.foodId,key:'plain',tasty:false});const plain=success(capture('plain'));
  assert.equal(plain.stage,'taste');assert.deepEqual(f.proofs.taste(f.store,'solo',{foodId:f.foodId,evidenceId:plain.evidenceId}),{npcId:f.food.seller,atMs:f.now(),verified:true});
  const stored=f.store.get(PROOF_KEY);assert.equal(Object.values(stored.events).some(event=>Object.hasOwn(event,'consumedAt')),false);
  assert.equal(f.store.get('v2needs:solo:receipt:plain').intent.tasty,false);
});

test('NX01 every tea/coffee catalogue drink accepts drink receipts and rejects food or legacy IDs',async()=>{
  for(const foodId of ['tra_da','ca_phe','bac_xiu','ca_phe_muoi']){
    const f=await compose(),food=f.catalog.byFood[foodId];placeAtWork(f,food.seller);
    f.needs.consume({kind:'food',id:foodId,key:'wrong-drink'});
    error(f.proofs.captureTaste({requestId:'wrong-drink',foodId,consumptionId:'wrong-drink'}),'invalid_consumption');
    f.needs.consume({kind:'drink',id:foodId,key:'correct-drink',tasty:false});
    const taste=success(f.proofs.captureTaste({requestId:'correct-drink',foodId,consumptionId:'correct-drink'}));
    assert.equal(f.proofs.taste(f.store,'solo',{foodId,evidenceId:taste.evidenceId}).verified,true);
    if(foodId==='tra_da'){
      f.needs.consume({kind:'drink',id:'tea',key:'legacy-drink'});
      error(f.proofs.captureTaste({requestId:'legacy-drink',foodId,consumptionId:'legacy-drink'}),'invalid_consumption');
    }
  }
});

test('NX01 evidence lookup rechecks q/account/stage/food/time/NPC/request and durable receipt identity',async()=>{
  const f=await compose();const find=success(f.proofs.captureFind({requestId:'lookup-find',foodId:f.foodId}));
  const valid={foodId:f.foodId,evidenceId:find.evidenceId};
  assert.deepEqual(f.proofs.find(f.store,'solo',valid),{npcId:f.food.seller,atMs:find.atMs,verified:true});
  const foreign=createLocalSoloStore({storage:memoryStorage()});
  assert.equal(f.proofs.find(foreign,'solo',valid),null);assert.equal(f.proofs.find(f.store,'other',valid),null);assert.equal(f.proofs.find(f.store,'SOLO',valid),null);
  assert.equal(f.proofs.find(f.store,'solo',{...valid,foodId:'banh_da_cua'}),null);assert.equal(f.proofs.find(f.store,'solo',{...valid,evidenceId:'missing'}),null);
  assert.equal(f.proofs.find(f.store,'solo',{...valid,verified:true}),null);assert.equal(f.proofs.taste(f.store,'solo',valid),null);
  const clean=f.store.get(PROOF_KEY);
  const changes=[
    e=>e.scope='other',e=>e.foodId='banh_da_cua',e=>e.stage='taste',e=>e.npcId='n09_co_nu',
    e=>e.atMs=f.now()+1,e=>e.atMs=-1,e=>e.position.x+=4.1,e=>e.raining='true',
    e=>e.consumptionId='invented',e=>e.requestId='other',e=>e.verified=true,
  ];
  for(const change of changes){
    const bad=clone(clean);change(bad.events[find.evidenceId]);
    // Rebind the byte copy as well: identity, schedule and time validation must
    // reject these records independently of a one-field integrity mismatch.
    bad.requests['capture:lookup-find'].eventBytes=JSON.stringify(bad.events[find.evidenceId]);
    f.store.set(PROOF_KEY,bad);assert.equal(f.proofs.find(f.store,'solo',valid),null,change.toString());
    error(confirm(f,'find',find),'invalid_proof');assert.equal(f.store.get(FOOD_KEY),undefined);
  }
  const badRequest=clone(clean);badRequest.requests['capture:lookup-find'].intent.foodId='banh_da_cua';f.store.set(PROOF_KEY,badRequest);
  assert.equal(f.proofs.find(f.store,'solo',valid),null);
  f.store.set(PROOF_KEY,clean);success(confirm(f,'find',find));
  f.needs.consume({kind:'food',id:f.foodId,key:'identity-meal'});
  const taste=success(f.proofs.captureTaste({requestId:'lookup-taste',foodId:f.foodId,consumptionId:'identity-meal'}));
  const receipt=f.store.get('v2needs:solo:receipt:identity-meal'),before=f.store.get(PROOF_KEY);
  const replaced=clone(receipt);replaced.intent.tasty=true;f.store.set('v2needs:solo:receipt:identity-meal',replaced);
  assert.equal(f.proofs.taste(f.store,'solo',{foodId:f.foodId,evidenceId:taste.evidenceId}),null);error(confirm(f,'taste',taste),'invalid_proof');
  f.store.set('v2needs:solo:receipt:identity-meal',receipt);
  for(const change of [data=>delete data.consumptions['consume:identity-meal'],data=>data.events[taste.evidenceId].consumptionId='other-meal',data=>data.events[taste.evidenceId].consumptionBytes='{}']){
    const bad=clone(before);change(bad);f.store.set(PROOF_KEY,bad);assert.equal(f.proofs.taste(f.store,'solo',{foodId:f.foodId,evidenceId:taste.evidenceId}),null);
  }
  f.store.set(PROOF_KEY,before);success(confirm(f,'taste',taste));
});

test('NX01 out-of-order and future evidence fail without request receipts; corrected retry succeeds',async()=>{
  const f=await compose();f.needs.consume({kind:'food',id:f.foodId,key:'early-meal'});
  const early=success(f.proofs.captureTaste({requestId:'early-taste',foodId:f.foodId,consumptionId:'early-meal'}));
  error(confirm(f,'taste',early),'recipe_stage_required');assert.equal(f.store.get(FOOD_KEY),undefined);
  f.advance(10);const find=success(f.proofs.captureFind({requestId:'later-find',foodId:f.foodId}));success(confirm(f,'find',find));
  const before=snapshot(f);error(confirm(f,'taste',early),'recipe_time_backwards');assert.equal(snapshot(f),before);
  f.needs.consume({kind:'food',id:f.foodId,key:'later-meal'});
  const later=success(f.proofs.captureTaste({requestId:'later-taste',foodId:f.foodId,consumptionId:'later-meal'}));success(confirm(f,'taste',later));
  const changed={requestId:'confirm-'+find.evidenceId,foodId:'banh_da_cua',stage:'find',evidenceId:find.evidenceId};
  error(f.engine.confirm(changed),'conflict');
});

test('NX01 current NPC80 work/talkability/schedule and exact 4 m radius govern captures and teacher presence',async()=>{
  const f=await compose(),at=f.now(),seller=f.food.seller;
  const origin=npcAt(f,seller);assert.ok(origin.atWork&&!origin.moving&&origin.talkable);
  f.position.x=origin.x+4;f.position.z=origin.z;
  const boundary=success(f.proofs.captureFind({requestId:'radius-boundary',foodId:f.foodId}));
  assert.equal(f.proofs.teacherNear(f.store,'solo',seller),true);
  f.position.x=origin.x+4.001;
  const before=snapshot(f);error(f.proofs.captureFind({requestId:'radius-far',foodId:f.foodId}),'npc_absent');assert.equal(snapshot(f),before);
  assert.equal(f.proofs.teacherNear(f.store,'solo',seller),false);assert.equal(f.proofs.teacherNear(f.store,'other',seller),false);
  assert.equal(f.proofs.teacherNear(f.store,'solo','unknown_npc'),false);
  // Captured historical presence remains valid after walking away; current
  // teacher presence is independently required by start/finish.
  assert.equal(f.proofs.find(f.store,'solo',{foodId:f.foodId,evidenceId:boundary.evidenceId}).verified,true);
  for(const hour of [2,10,14.5]){
    f.setNow(Math.round(V2_CLOCK_EPOCH_MS+(1+hour/24)*GAME_DAY_S*1000));
    const actual=npcAt(f,seller);f.position.x=actual.x;f.position.z=actual.z;
    if(hour===14.5)assert.equal(actual.moving,true,'real scheduled commute, even at zero player distance');
    assert.equal(f.proofs.teacherNear(f.store,'solo',seller),false,'hour '+hour);
    error(f.proofs.captureFind({requestId:'off-duty-'+hour,foodId:f.foodId}),'npc_absent');
  }
  f.setNow(at);placeAtWork(f,seller);
  const {createSoloFoodProofs}=await import('../../js/v2/solo/food_proofs.js');
  const missing=createSoloFoodProofs({...proofOptions(f),npcs:f.npcs.filter(row=>row.id!=='npc.'+seller)});
  error(missing.captureFind({requestId:'unknown-npc',foodId:f.foodId}),'npc_absent');
  assert.equal(missing.teacherNear(f.store,'solo',seller),false);
  const broken=clone(f.anchors);delete broken.npcs['npc.'+seller];
  const noAnchor=createSoloFoodProofs({...proofOptions(f),anchors:broken});
  error(noAnchor.captureFind({requestId:'unknown-anchor',foodId:f.foodId}),'npc_absent');
});

test('NX01 rain uses the actual wet path, null-seller teacher fallback and fresh start/finish samples',async()=>{
  let wet=false,weatherReads=0,positionReads=0;
  const raw=realFixture(),f=await compose({fixture:raw,proofs:{raining:()=>{weatherReads++;return wet;},position:()=>{positionReads++;return raw.player();}}});
  const food=f.catalog.byFood.banh_cuon;assert.equal(food.seller,null);wet=true;
  placeAtWork(f,food.teacher,{raining:true});
  const fallback=success(f.proofs.captureFind({requestId:'fallback-wet',foodId:food.id}));
  assert.equal(f.proofs.find(f.store,'solo',{foodId:food.id,evidenceId:fallback.evidenceId}).npcId,food.teacher);
  const data=f.store.get(PROOF_KEY);assert.equal(data.events[fallback.evidenceId].raining,true);
  placeAtWork(f,f.food.teacher,{raining:true});foundAndTasted(f);
  weatherReads=positionReads=0;
  const lesson=success(f.engine.startLesson({requestId:'sample-start',foodId:f.foodId}));
  assert.equal(weatherReads,1);assert.equal(positionReads,1);
  f.advance(lesson.task.durationS*1000);const body={requestId:'sample-finish',lessonId:lesson.lessonId,events:f.solution(lesson.task)};
  f.position.x+=4.01;
  const before=snapshot(f);error(f.engine.finishLesson(body),'teacher_absent');assert.equal(snapshot(f),before);
  assert.equal(weatherReads,2);assert.equal(positionReads,2);
  const actual=npcAt(f,f.food.teacher,f.now(),wet);f.position.x=actual.x;f.position.z=actual.z;
  success(f.engine.finishLesson(body));assert.equal(weatherReads,3);assert.equal(positionReads,3);
});

test('NX01 lessons recheck far/sleeping teachers at start and finish and reject invalid/full-recipe logs',async()=>{
  for(const moment of ['start','finish'])for(const absent of ['far','sleep']){
    const f=await compose();foundAndTasted(f);
    let lesson;
    if(moment==='finish'){lesson=success(f.engine.startLesson({requestId:'presence-start',foodId:f.foodId}));f.advance(lesson.task.durationS*1000);}
    if(absent==='far')f.position.x+=4.1;
    else {f.setNow(Math.round(V2_CLOCK_EPOCH_MS+(1+2/24)*GAME_DAY_S*1000));const actual=npcAt(f,f.food.teacher);f.position.x=actual.x;f.position.z=actual.z;}
    const before=snapshot(f);
    const result=moment==='start'?f.engine.startLesson({requestId:'presence-start',foodId:f.foodId}):f.engine.finishLesson({requestId:'presence-finish',lessonId:lesson.lessonId,events:f.solution(lesson.task)});
    error(result,'teacher_absent');assert.equal(snapshot(f),before);
  }
  const f=await compose();foundAndTasted(f);const lesson=success(f.engine.startLesson({requestId:'log-start',foodId:f.foodId}));
  const valid=f.solution(lesson.task),body={requestId:'log-finish',lessonId:lesson.lessonId,events:valid};
  error(f.engine.finishLesson(body),'invalid_lesson_log');f.advance(lesson.task.durationS*1000);
  for(const events of [[],valid.slice(0,-1),valid.map((event,i)=>i===0?{...event,atMs:lesson.task.durationS*1000+1}:event),[{...valid[0],verified:true},...valid.slice(1)]]){
    const before=snapshot(f);error(f.engine.finishLesson({...body,events}));assert.equal(snapshot(f),before);
  }
  success(f.engine.finishLesson(body));error(f.engine.finishLesson({...body,events:valid.slice(0,-1)}),'conflict');
});

test('NX01 real G0 uses one exact q for proofs, G16 writes and receipts without nested confirm or tx',async()=>{
  const control={},f=await compose({control});let returned=false,commits=0;
  const captured=success(f.proofs.captureFind({requestId:'identity-find',foodId:f.foodId}));
  control.beforeCommit=(result,q)=>{
    assert.equal(q,f.store);assert.equal(returned,false);
    if(result?.ok===true){assert.ok(q.get(SO_KEY));commits++;}
  };
  f.calls.length=0;
  const ports=[];
  const adapter={read(q){ports.push(q);return f.adapter.read(q);},write(q,state){ports.push(q);return f.adapter.write(q,state);},proofs:{
    find(q,account,input){ports.push(q);return f.proofs.find(q,account,input);},
    taste(q,account,input){ports.push(q);return f.proofs.taste(q,account,input);},
    teacherNear(q,account,npcId){ports.push(q);return f.proofs.teacherNear(q,account,npcId);},
  }};
  const food=createSoloFood({...f.options,so:adapter});
  const result=success(food.confirm({requestId:'identity-confirm',foodId:f.foodId,stage:'find',evidenceId:captured.evidenceId}));returned=true;
  assert.ok(ports.length>=4&&ports.every(q=>q===f.store));
  const io=f.calls.filter(call=>['get','set'].includes(call.op));assert.ok(io.length>0&&io.every(call=>call.q===f.store&&call.depth===1));
  assert.equal(f.calls.filter(call=>call.op==='begin').length,1);assert.equal(commits,1);assert.deepEqual(result.emits,[]);
  const keys=f.calls.filter(call=>call.op==='set').map(call=>call.key);assert.deepEqual(keys,[SO_KEY,FOOD_KEY]);
  evidence('q-identity',{allPortsUseSameQ:ports.every(q=>q===f.store),portCalls:ports.length,
    transactions:f.calls.filter(call=>call.op==='begin').length,commits,
    io:io.map(({op,key,depth})=>({op,key,depth})),writeKeys:keys});
  // Public async confirm is not an input to createSoloFood; only the frozen
  // synchronous adapter is supplied, and nested transactions throw in this fixture.
  assert.equal(f.so.confirm.constructor.name,'AsyncFunction');
});

test('NX01 throw after G16 write and before G4 receipt commit rolls back entries/lesson/receipts/evidence and retries',async()=>{
  const control={},f=await compose({control});foundAndTasted(f);
  const lesson=success(f.engine.startLesson({requestId:'rollback-start',foodId:f.foodId}));f.advance(lesson.task.durationS*1000);
  const body={requestId:'rollback-finish',lessonId:lesson.lessonId,events:f.solution(lesson.task)};
  const before=snapshot(f),rootBefore=f.store.get(SO_KEY),foodBefore=f.store.get(FOOD_KEY),proofBefore=f.store.get(PROOF_KEY);
  const lessonKey=Object.keys(foodBefore.receipts).find(key=>key.startsWith('food:lesson:'));
  let reachedSo=false,reachedReceipt=false,published=[];
  control.set=(key,value,result,q)=>{
    if(key===SO_KEY){reachedSo=true;assert.equal(value.accounts.solo.entries[f.food.soId].stamps.hoc,f.now());}
    if(key===FOOD_KEY){
      assert.equal(reachedSo,true);reachedReceipt=true;assert.equal(value.receipts[lessonKey].finished,true);
      // Both the Sổ and the provisional lesson write are visible inside q;
      // neither is yet in durable storage or the consumer's emitted list.
      assert.equal(q.get(SO_KEY).accounts.solo.entries[f.food.soId].stamps.hoc,f.now());assert.deepEqual(published,[]);assert.equal(snapshot(f),before);
      throw Object.assign(Error('receipt_fault'),{code:'unavailable'});
    }
    return result;
  };
  const refused=f.engine.finishLesson(body);if(refused.ok)published.push(...refused.emits);error(refused,'unavailable');
  assert.ok(reachedSo&&reachedReceipt);assert.deepEqual(published,[]);assert.equal(snapshot(f),before);
  assert.deepEqual(f.store.get(SO_KEY),rootBefore);assert.deepEqual(f.store.get(FOOD_KEY),foodBefore);assert.deepEqual(f.store.get(PROOF_KEY),proofBefore);
  const reloaded=createSoloSo({...soOptions(f),store:createLocalSoloStore({storage:f.storage})});assert.equal((await reloaded.state()).data.entries[f.food.soId].stamps.hoc,undefined);
  const afterRefusal=JSON.parse(snapshot(f));
  control.set=undefined;
  const finished=success(f.engine.finishLesson(body));published.push(...finished.emits);assert.equal(published.length,1);
  const after=snapshot(f);const replay=success(f.engine.finishLesson(body));published.push(...replay.emits);assert.equal(snapshot(f),after);assert.equal(published.length,1);
  assert.deepEqual(f.store.get(PROOF_KEY),proofBefore);
  evidence('rollback-retry',{reachedSo,reachedReceipt,refused,before:JSON.parse(before),afterRefusal,
    finished,afterRetry:JSON.parse(after),replay,published});
});

test('NX01 capture q.set failures roll back immutable event/request/consumption indices; same intent retries',async()=>{
  const control={},f=await compose({control});f.needs.consume({kind:'food',id:f.foodId,key:'capture-meal'});
  const before=snapshot(f);let failed=false;
  control.set=(key,value,result)=>{if(key===PROOF_KEY){failed=true;throw Error('proof_write_fault');}return result;};
  const body={requestId:'capture-rollback',foodId:f.foodId,consumptionId:'capture-meal'};
  error(f.proofs.captureTaste(body),'unavailable');assert.equal(failed,true);assert.equal(snapshot(f),before);assert.equal(f.store.get(PROOF_KEY),undefined);
  assert.ok(f.store.get('v2needs:solo:receipt:capture-meal'));
  control.set=undefined;const capture=success(f.proofs.captureTaste(body));assert.equal(capture.evidenceId,'foodproof:solo:1');
  assert.equal(Object.keys(f.store.get(PROOF_KEY).events).length,1);assert.equal(success(f.proofs.captureTaste(body)).evidenceId,capture.evidenceId);
});

test('NX01 unavailable persistence and standalone/default stores refuse food adapters while G16 state/confirm still work',async()=>{
  const f=await compose(),disk=memoryStorage();
  for(const make of [()=>createSoloSo({...soOptions(f),store:createStandaloneSoStore({storage:disk})}),()=>{
    const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:disk});
    const so=createSoloSo({...soOptions(f),store:undefined});
    return {so,restore(){if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor);else delete globalThis.localStorage;}};
  }]){
    const made=make(),so=made.so??made;
    try{
      error(so.foodAdapter({proofs:f.proofs}),'unavailable');assert.equal((await so.state()).ok,true);
      assert.equal((await so.confirm('so.ca.ca01',{kind:'catch',serverConfirmed:true,atMs:f.now(),weightG:425})).ok,true);
      assert.equal((await so.state()).data.evidence.fishMaxG['so.ca.ca01'],425);
    }finally{made.restore?.();}
  }
  const {createSoloFoodProofs}=await import('../../js/v2/solo/food_proofs.js');
  const unavailable=createLocalSoloStore({storage:null});assert.equal(unavailable.status().persistent,false);
  const so=createSoloSo({...soOptions(f),store:unavailable});error(so.foodAdapter({proofs:f.proofs}),'unavailable');
  error(createSoloFoodProofs({...proofOptions(f),store:unavailable}),'unavailable');error(createSoloFood({...f.options,store:unavailable}),'unavailable');
  error(createSoloFoodProofs({...proofOptions(f),store:createStandaloneSoStore({storage:disk})}),'unavailable');
});

test('NX01 commit persistence failure reports unavailable with no completion emit or durable learned stamp',async()=>{
  const f=await compose();foundAndTasted(f);const lesson=success(f.engine.startLesson({requestId:'denied-start',foodId:f.foodId}));f.advance(lesson.task.durationS*1000);
  const before=snapshot(f);f.storage.deny();
  const result=f.engine.finishLesson({requestId:'denied-finish',lessonId:lesson.lessonId,events:f.solution(lesson.task)});
  error(result,'unavailable');assert.equal(f.store.status().persistent,false);assert.equal(snapshot(f),before);
  const reopened=createSoloSo({...soOptions(f),store:createLocalSoloStore({storage:f.storage})});
  assert.equal((await reopened.state()).data.entries[f.food.soId].stamps.hoc,undefined);
  error(f.proofs.captureFind({requestId:'denied-capture',foodId:f.foodId}),'unavailable');
});

test('NX01 thenable Sổ/proof/q ports never commit early and roll back writes inside real G0',async()=>{
  for(const port of ['read','write','find','taste','teacherNear','qGet','qSet']){
    const control={},f=await compose({control});const captured=success(f.proofs.captureFind({requestId:'sync-find',foodId:f.foodId}));
    if(['taste','teacherNear'].includes(port)){success(confirm(f,'find',captured));f.needs.consume({kind:'food',id:f.foodId,key:'sync-meal'});}
    let taste;
    if(['taste','teacherNear'].includes(port))taste=success(f.proofs.captureTaste({requestId:'sync-taste',foodId:f.foodId,consumptionId:'sync-meal'}));
    if(port==='teacherNear')success(confirm(f,'taste',taste));
    const before=snapshot(f),adapter={...f.adapter,proofs:{...f.proofs}};
    if(port==='read')adapter.read=q=>Promise.resolve(f.adapter.read(q));
    if(port==='write')adapter.write=(q,state)=>{success(f.adapter.write(q,state));return Promise.resolve({ok:true});};
    if(['find','taste','teacherNear'].includes(port))adapter.proofs[port]=(...args)=>Promise.resolve(f.proofs[port](...args));
    if(port==='qGet')control.get=(key,value)=>key===SO_KEY?Promise.resolve(value):value;
    if(port==='qSet')control.set=(key,value,result)=>key===SO_KEY?Promise.resolve(result):result;
    const food=createSoloFood({...f.options,so:adapter});
    const result=port==='teacherNear'?food.startLesson({requestId:'sync-start',foodId:f.foodId}):food.confirm({requestId:'sync-confirm',foodId:f.foodId,stage:port==='taste'?'taste':'find',evidenceId:(port==='taste'?taste:captured).evidenceId});
    error(result);await Promise.resolve();assert.equal(snapshot(f),before,port);
    control.get=control.set=undefined;
    assert.equal(f.adapter.read(f.store).entries[f.food.soId]?.stamps?.hoc,undefined);
  }
});

test('NX01 nonfinite/thenable trusted samples, missing inputs and abort/dispose/stale sessions fail closed',async()=>{
  const base=realFixture();assert.equal(typeof base.so.foodAdapter,'function','missing q-bound Sổ food adapter');
  const {createSoloFoodProofs}=await import('../../js/v2/solo/food_proofs.js');
  for(const extra of [{now:undefined},{position:undefined},{raining:undefined},{npcs:undefined},{anchors:undefined},{paths:undefined},{npcs:[null]},{npcs:[base.npcs[0],base.npcs[0]]}]){
    error(createSoloFoodProofs({...proofOptions(base),...extra}),'unavailable');
  }
  for(const extra of [{now:()=>NaN},{now:()=>Infinity},{now:()=>-1},{now:()=>Promise.resolve(base.now())},
    {position:()=>({x:NaN,z:0})},{position:()=>({x:0,z:Infinity})},{position:()=>({x:0,z:0,y:NaN})},{position:()=>Promise.resolve(base.player())},
    {raining:()=>1},{raining:()=>Promise.resolve(false)}]){
    const proofs=createSoloFoodProofs({...proofOptions(base),...extra}),before=snapshot(base);
    error(proofs.captureFind({requestId:'invalid-sample',foodId:base.foodId}),'unavailable');assert.equal(snapshot(base),before);
    assert.equal(proofs.teacherNear(base.store,'solo',base.food.teacher),false);
  }
  for(const mode of ['abort','dispose','stale']){
    const ac=new AbortController();let current=true;
    const f=await compose({so:{signal:ac.signal,isCurrent:()=>current},proofs:{signal:ac.signal,isCurrent:()=>current}});
    const captured=success(f.proofs.captureFind({requestId:'lifecycle-find',foodId:f.foodId}));
    if(mode==='abort')ac.abort();if(mode==='dispose'){assert.equal(f.proofs.dispose(),undefined);assert.equal(f.proofs.dispose(),undefined);f.so.dispose();}if(mode==='stale')current=false;
    const before=snapshot(f);error(f.proofs.captureFind({requestId:'lifecycle-find',foodId:f.foodId}),'unavailable');
    assert.equal(f.proofs.find(f.store,'solo',{foodId:f.foodId,evidenceId:captured.evidenceId}),null);
    assert.equal(f.proofs.teacherNear(f.store,'solo',f.food.teacher),false);
    error(confirm(f,'find',captured));error(f.adapter.read(f.store),'unavailable');assert.equal(snapshot(f),before);
  }
  const ac=new AbortController();ac.abort();error(createSoloFoodProofs({...proofOptions(base),signal:ac.signal}),'unavailable');
  error(createSoloFoodProofs({...proofOptions(base),isCurrent:()=>Promise.resolve(true)}),'unavailable');
});

test('NX01 abort after q.set or session invalidation after receipt write rolls back the real transaction',async()=>{
  for(const step of ['capture','receipt']){
    const control={},ac=new AbortController();let current=true;
    const f=await compose({control,so:{signal:ac.signal,isCurrent:()=>current},proofs:{signal:ac.signal,isCurrent:()=>current}});
    const captured=step==='receipt'?success(f.proofs.captureFind({requestId:'mid-find',foodId:f.foodId})):null;
    const before=snapshot(f);
    control.set=(key,value,result)=>{if(step==='capture'&&key===PROOF_KEY)ac.abort();if(step==='receipt'&&key===FOOD_KEY)current=false;return result;};
    const result=step==='capture'?f.proofs.captureFind({requestId:'mid-find',foodId:f.foodId}):confirm(f,'find',captured);
    error(result,'unavailable');assert.equal(snapshot(f),before);assert.equal(f.store.get(FOOD_KEY),undefined);
  }
});

test('NX01 captures reject extra proof fields/accessors and never treat a DTO as an insertion API',async()=>{
  const f=await compose(),before=snapshot(f);
  for(const input of [null,[],{}, {requestId:'bad-find',foodId:f.foodId,verified:true},
    {requestId:'bad-find',foodId:f.foodId,npcId:f.food.seller},
    {requestId:'bad-find',foodId:f.foodId,atMs:f.now()},
    {requestId:'bad-find',foodId:f.foodId,position:f.player()},
    {requestId:'bad-find',foodId:f.foodId,account:'other'},
    {requestId:'bad-find',foodId:NaN}, {requestId:'x'.repeat(161),foodId:f.foodId}]){
    error(f.proofs.captureFind(input),'invalid_request');assert.equal(snapshot(f),before);
  }
  let readGetter=false;
  const getter={requestId:'getter-find',get foodId(){readGetter=true;return f.foodId;}};
  error(f.proofs.captureFind(getter),'invalid_request');assert.equal(readGetter,false);assert.equal(snapshot(f),before);
  const capture=success(f.proofs.captureFind({requestId:'immutable-find',foodId:f.foodId})),proof=f.proofs.find(f.store,'solo',{foodId:f.foodId,evidenceId:capture.evidenceId});
  assert.ok(Object.isFrozen(capture)&&Object.isFrozen(proof));
  const data=f.store.get(PROOF_KEY),saved=clone(data);data.events[capture.evidenceId].npcId='n09_co_nu';assert.deepEqual(f.store.get(PROOF_KEY),saved);
  f.advance(1);const replay=success(f.proofs.captureFind({requestId:'immutable-find',foodId:f.foodId}));
  assert.equal(replay.atMs,capture.atMs);assert.equal(replay.evidenceId,capture.evidenceId);assert.deepEqual(f.store.get(PROOF_KEY),saved);
});

test('NX01 proof persistence thenables and direct adapter thenable writes throw out G0 transactions',async()=>{
  for(const mode of ['proofGet','receiptGet','proofSet']){
    const control={},f=await compose({control});f.needs.consume({kind:'food',id:f.foodId,key:'thenable-meal'});
    const before=snapshot(f);
    if(mode==='proofGet')control.get=(key,value)=>key===PROOF_KEY?Promise.resolve(value):value;
    if(mode==='receiptGet')control.get=(key,value)=>key.startsWith('v2needs:solo:receipt:')?Promise.resolve(value):value;
    if(mode==='proofSet')control.set=(key,value,result)=>key===PROOF_KEY?Promise.resolve(result):result;
    error(f.proofs.captureTaste({requestId:'proof-thenable',foodId:f.foodId,consumptionId:'thenable-meal'}),'unavailable');
    await Promise.resolve();assert.equal(snapshot(f),before,mode);
    control.get=control.set=undefined;assert.equal(f.store.get(PROOF_KEY),undefined);
  }
  const control={},f=await compose({control});const state=f.adapter.read(f.store);
  const next=advanceRecipeLearning(f.catalog,state,{foodId:f.foodId,stage:'find',npcId:f.food.seller,atMs:f.now(),verified:true});success(next);
  const before=snapshot(f);
  control.set=(key,value,result)=>key===SO_KEY?Promise.resolve(result):result;
  assert.throws(()=>f.store.tx(q=>f.adapter.write(q,next.state)),error=>error.code==='unavailable');
  await Promise.resolve();assert.equal(snapshot(f),before);
});
