import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {rollCatches} from '../../js/shared/v2/jobs/service/fish_catch.js';
import {fisherPlugin} from '../../js/shared/v2/jobs/service/fishing.js';
import {TOUR_ENTRIES} from '../../js/shared/v2/jobs/service/design.js';
import {vnDay} from '../../js/shared/v2/clock.js';
import {fixture,disk,realSo,standalone,catchKey,soKey,root,tables,atHour,context,serviceLog,gate} from './fixtures/nx02/helpers.mjs';

const copy=structuredClone;
const counts=state=>Object.values(state.tasks).flat().length;
const rawData=storage=>JSON.parse(storage.getItem('hp3d.v2.solo.v1')).data;
const rows=(f,account='solo')=>f.store.get('v2.jobs4.account.'+account);
const snapshot=f=>({g2:rows(f),pending:f.store.get('v2.jobs4.pendingWallet'),events:copy(f.events),rng:f.rngCalls});
const sameAuthority=(f,before)=>assert.deepEqual(snapshot(f),before);
const regexes={
 requires:[
  ['js/v2/solo/service.js','export\\s+function\\s+createSoloServiceJobs4\\b'],
  ['js/v2/solo/jobs4.js','export\\s+const\\s+createSoloJobs4\\b'],
  ['js/v2/solo/store.js','export\\s+function\\s+createLocalSoloStore\\b'],
  ['js/shared/v2/jobs/service/index.js','export[^\\n]*\\bservicePlugins\\b'],
  ['js/shared/v2/jobs/service/fish_catch.js','export\\s+const\\s+rollCatches\\b'],
  ['js/shared/v2/jobs/service/fishing.js','export\\s+const\\s+isFishingTask\\b'],
  ['js/v2/solo/so.js','export\\s+function\\s+createSoloSo\\b'],
  ['js/v2/solo/so.js','export\\s+function\\s+createStandaloneSoStore\\b'],
  ['js/shared/v2/clock.js','export\\s+(?:const|function)\\s+vnDay\\b'],
  ['tools/ci_brand_grep.mjs','export\\s+function\\s+scanBrandText\\b'],
 ],
 provides:[
  ['js/v2/solo/service_records.js','export\\s+const\\s+SERVICE_RECORDS_VERSION\\s*=\\s*1\\b'],
  ['js/v2/solo/service_records.js','export\\s+function\\s+createSoloServiceRecorder\\b'],
  ['js/v2/solo/service_records.js','export\\s+function\\s+serviceTaskView\\b'],
  ['js/v2/solo/service.js','export\\s*\\{[^}]*\\bcreateSoloServiceRecorder\\b'],
  ['docs/v2/NX02_SERVICE_RECORDS.md','NX02_SERVICE_RECORDS_V1'],
 ],
};

test('NX02 recorder composes with an existing mixed G2 engine, then records and syncs real G6/G16',async t=>{
 const service=await import('../../js/v2/solo/service.js');
 // This must be the BASE failure, before any import of a new production file.
 assert.equal(typeof service.createSoloServiceRecorder,'function',
  'NX02 composition contract: service.js must export a recorder for an already-created mixed-plugin G2 engine');
 assert.equal(typeof service.serviceTaskView,'function');
 const module=await import('../../js/v2/solo/service_records.js');
 const {createSoloServiceRecorder:make,serviceTaskView}=module;
 assert.equal(service.createSoloServiceRecorder,make);assert.equal(service.serviceTaskView,serviceTaskView);
 assert.equal(module.SERVICE_RECORDS_VERSION,1);
 const recorder=(f,options={})=>make({jobs:f.jobs,store:f.store,now:f.now,...options});

 await t.test('every REQUIRES/Provides marker uses JS multiline RegExp',()=>{
  for(const [kind,entries] of Object.entries(regexes))for(const [file,pattern]of entries)
   assert.match(fs.readFileSync(new URL(file,root),'utf8'),new RegExp(pattern,'m'),kind+':'+file);
 });
 await t.test('real mixed engine has one wage/XP/event authority; skipped event repairs exact stored catches',async()=>{
  const f=fixture(),so=realSo(f.store,f.now),r=recorder(f,{so});
  assert.ok(Object.isFrozen(r));assert.equal(r.taskView,serviceTaskView);
  const other=f.finish(f.offer('boc_xep'));assert.equal(other.result.valid,true);
  assert.deepEqual(r.state().todayCatches,[]);
  const played=f.finish(f.offer()),before=snapshot(f);
  assert.equal(played.result.valid,true);assert.ok(played.result.money>0);assert.ok(played.result.jobXp>0);
  assert.equal(f.events.length,2);assert.equal(f.store.get('v2.jobs4.pendingWallet'),other.result.money+played.result.money);
  const saved=r.repair(),catches=rollCatches({task:played.offer.task,quality:played.result.quality});
  assert.deepEqual(saved.tasks[played.offer.taskId],catches.map(c=>({...c,taskId:played.offer.taskId,atMs:f.now()})));
  assert.equal(counts(saved),catches.length);assert.deepEqual(r.repair(),saved);
  const synced=await r.syncSo();assert.equal(synced.ok,true);assert.equal(synced.confirmed,catches.length);assert.equal(synced.pending,0);
  const state=await so.state();assert.equal(state.ok,true);
  for(const c of catches){assert.equal(state.data.entries[c.soId].confirmedAt,f.now());assert.equal(state.data.evidence.fishMaxG[c.soId],Math.max(...catches.filter(v=>v.soId===c.soId).map(v=>v.weightG)));}
  assert.equal((await r.syncSo()).confirmed,0);sameAuthority(f,before);
  assert.equal(f.store.get('v2.wallet'),undefined);
 });
 await t.test('factory validates shared identity, methods, sync store and live clock without creating state',()=>{
  const f=fixture(),before=copy([...f.storage.data]);
  for(const change of [o=>o.jobs=null,o=>o.store={},o=>o.jobs={...f.jobs,store:{}},o=>o.jobs={store:f.store},o=>o.now=undefined,o=>o.now=()=>NaN,o=>o.now=()=>Infinity,o=>o.now=()=>-1,o=>o.now=()=>8e15,o=>o.so={},o=>o.soUnlocked={}]){
   const options={jobs:f.jobs,store:f.store,now:f.now};change(options);assert.throws(()=>make(options),TypeError);
  }
  for(const method of ['get','set','tx']){
   const store={...f.store,[method]:async()=>{}};
   assert.throws(()=>make({jobs:{...f.jobs,store},store,now:f.now}),/synchronous|service_records_sync/);
  }
  const store={...f.store,tx:fn=>Promise.resolve(fn(f.store))};
  assert.throws(()=>make({jobs:{...f.jobs,store},store,now:f.now}),/synchronous|service_records_sync/);
  assert.deepEqual([...f.storage.data],before);
  for(const method of ['offers','accept','finish','state'])assert.throws(()=>make({jobs:{...f.jobs,[method]:null},store:f.store,now:f.now}),TypeError);
  const stale={...f.jobs,state:()=>Promise.resolve({tasks:[]})};
  assert.throws(()=>make({jobs:stale,store:f.store,now:f.now}).repair(),/service_records_sync/);
  let at=f.now();const r=make({jobs:f.jobs,store:f.store,now:()=>at});at=NaN;
  assert.throws(()=>r.state(),/service_records_clock/);
 });
 await t.test('recorder methods need only G2 state; repair never calls offers, accept or finish',async()=>{
  const f=fixture();f.finish(f.offer());const so=realSo(f.store,f.now),before=snapshot(f);
  const forbidden=()=>{throw Error('second_authority_called');};
  const jobs={...f.jobs,offers:forbidden,accept:forbidden,finish:forbidden};
  const r=make({jobs,store:f.store,now:f.now,so});r.state();r.repair();assert.equal((await r.syncSo()).ok,true);sameAuthority(f,before);
 });
 await t.test('wrapper finish propagates recorder exception after G2 durable done; reload repairs without a second finish',()=>{
  const storage=disk(),base=createLocalSoloStore({storage});let at=atHour(10),broken=true;
  const store={...base,tx:fn=>base.tx(q=>fn({...q,set(key,value){q.set(key,value);if(key===catchKey&&broken)throw Error('wrapper_record_failure');}}))};
  const api=service.createSoloServiceJobs4({store,tables,now:()=>at,rng:()=>.125}),ctx=context(),offer=api.offers('solo',ctx).find(o=>o.jobId==='ngu_dan_song');
  api.accept('solo',{taskId:offer.taskId,reqId:1},ctx);const events=serviceLog(offer.task),body={taskId:offer.taskId,reqId:2,events};at+=events.at(-1).atMs;
  assert.throws(()=>api.finish('solo',body,ctx),/wrapper_record_failure/);
  const done=base.get('v2.jobs4.account.solo'),paid=done.tasks.find(row=>row.taskId===offer.taskId).result;
  assert.equal(paid.valid,true);assert.ok(paid.money>0);assert.equal(base.get('v2.jobs4.pendingWallet'),paid.money);assert.equal(base.get(catchKey),undefined);
  broken=false;const reloaded=service.createSoloServiceJobs4({store:createLocalSoloStore({storage}),tables,now:()=>at,rng:()=>.125});
  assert.ok(reloaded.state('solo',ctx).todayCatches.length);assert.deepEqual(base.get('v2.jobs4.account.solo'),done);
  assert.equal(reloaded.finish('solo',body,ctx).replay,true);assert.equal(base.get('v2.jobs4.pendingWallet'),paid.money);
 });
 await t.test('crash after G2 commit and q.set throw recover without finishing or paying again',async()=>{
  const f=fixture();const p=f.finish(f.offer()),done=snapshot(f),before=f.store.get(catchKey);let broken=true;
  const store={...f.store,tx:fn=>f.store.tx(q=>fn({...q,set(key,value){q.set(key,value);if(broken&&key===catchKey)throw Error('nx02_set_failure');}}))};
  const jobs={...f.jobs,store},r=make({jobs,store,now:f.now});
  assert.throws(()=>r.repair(),/nx02_set_failure/);assert.deepEqual(f.store.get(catchKey),before);sameAuthority(f,done);
  broken=false;assert.equal(counts(r.repair()),rollCatches({task:p.offer.task,quality:p.result.quality}).length);
  const loaded=createLocalSoloStore({storage:f.storage}),next=fixture({store:loaded,storage:f.storage});next.setAt(f.now());
  const rr=recorder(next,{so:realSo(loaded,next.now)});assert.equal((await rr.syncSo()).ok,true);
  assert.equal(next.jobs.finish('solo',p.body,next.ctx).replay,true);
  assert.equal(loaded.get('v2.jobs4.pendingWallet'),p.result.money);assert.equal(rows(next).xp.ngu_dan_song,p.result.jobXp);assert.equal(next.events.length,0);
  sameAuthority(f,done);
 });
 for(const mode of ['shared','standalone'])await t.test(mode+' Sổ crash between confirm and ack replays exactly; reloaded entries/maxima match',async()=>{
  const f=fixture(),p=f.finish(f.offer()),before=snapshot(f),separate=standalone(),soStore=mode==='shared'?f.store:separate.store;
  const so=realSo(soStore,f.now);let confirmations=0,failAck=false;
  const store={...f.store,tx:fn=>f.store.tx(q=>fn({...q,set(key,value){q.set(key,value);if(failAck&&key===catchKey)throw Error('nx02_ack_crash');}}))};
  const backend={...so,async confirm(...args){assert.equal(inTx,false);const value=await so.confirm(...args);confirmations++;failAck=true;return value;}};
  let inTx=false;const tx=store.tx;store.tx=fn=>{inTx=true;try{return tx(fn);}finally{inTx=false;}};
  const r=make({jobs:{...f.jobs,store},store,now:f.now,so:backend});
  const failed=await r.syncSo();assert.equal(failed.ok,false);assert.equal(confirmations,1);
  const persisted=f.store.get(catchKey);assert.equal(Object.keys(persisted.accounts.solo.soAcks??{}).length,0);
  assert.equal(counts(persisted.accounts.solo),rollCatches({task:p.offer.task,quality:p.result.quality}).length);
  assert.equal((await so.state()).ok,true);
  failAck=false;
  const reload=createLocalSoloStore({storage:f.storage}),next=fixture({store:reload,storage:f.storage});next.setAt(f.now());
  const target=mode==='shared'?reload:standalone(separate.storage).store,real=realSo(target,next.now);let replay=0;
  const rr=recorder(next,{so:{...real,async confirm(...args){replay++;return real.confirm(...args);}}});
  assert.equal((await rr.syncSo()).ok,true);assert.equal(replay,counts(persisted.accounts.solo));
  assert.equal((await rr.syncSo()).confirmed,0);
  const expected=realSo(standalone().store,next.now);for(const c of Object.values(persisted.accounts.solo.tasks).flat())assert.equal((await expected.confirm(c.soId,{kind:'catch',serverConfirmed:true,atMs:c.atMs,weightG:c.weightG})).ok,true);
  assert.deepEqual(await real.state(),await expected.state());sameAuthority(f,before);
  const acked=reload.get(catchKey).accounts.solo.soAcks;assert.equal(Object.keys(acked[p.offer.taskId]).length,counts(persisted.accounts.solo));
  rr.dispose();r.dispose();
 });
 await t.test('shared and standalone durable replay produce identical Sổ state and catch counts',async()=>{
  const outcomes=[];
  for(const mode of ['shared','standalone']){
   const f=fixture(),p=f.finish(f.offer()),separate=standalone(),target=mode==='shared'?f.store:separate.store,so=realSo(target,f.now);
   let crash=true;const r=recorder(f,{so:{...so,async confirm(...args){const result=await so.confirm(...args);if(crash){crash=false;throw Error('crash_after_confirm');}return result;}}});
   assert.equal((await r.syncSo()).ok,false);r.dispose();
   const store=createLocalSoloStore({storage:f.storage}),next=fixture({store,storage:f.storage});next.setAt(f.now());
   const soStore=mode==='shared'?store:standalone(separate.storage).store,backend=realSo(soStore,next.now),rr=recorder(next,{so:backend});
   assert.equal((await rr.syncSo()).ok,true);
   outcomes.push({so:await backend.state(),records:rr.repair(),pending:store.get('v2.jobs4.pendingWallet'),xp:rows(next).xp,catchCount:counts(rr.repair())});
   assert.equal(store.get('v2.jobs4.pendingWallet'),p.result.money);assert.equal((await rr.syncSo()).confirmed,0);
  }
  assert.deepEqual(outcomes[0],outcomes[1]);
 });
 await t.test('concurrent sync coalesces per account and confirmations run outside all recorder tx',async()=>{
  const f=fixture();f.finish(f.offer());let n=0;const wait=gate(),entered=gate(),real=realSo(f.store,f.now);
  const r=recorder(f,{so:{...real,async confirm(...args){n++;if(n===1){entered.release();await wait.promise;}return real.confirm(...args);}}});
  const a=r.syncSo(),b=r.syncSo();await entered.promise;assert.equal(n,1);assert.equal(a,b);wait.release();
  assert.deepEqual(await a,await b);assert.equal(n,counts(r.repair()));assert.equal((await r.syncSo()).confirmed,0);
 });
 await t.test('So unavailable/rejection is retryable; partial success acknowledges only successful catches',async()=>{
  const f=fixture();f.finish(f.offer());const real=realSo(f.store,f.now);let n=0,fail=true;
  const r=recorder(f,{so:{...real,async confirm(...args){n++;if(fail&&n===2)return {ok:false,error:'unavailable'};return real.confirm(...args);}}});
  const first=await r.syncSo();assert.equal(first.ok,false);assert.equal(first.confirmed,1);assert.ok(first.pending>0);
  fail=false;const second=await r.syncSo();assert.equal(second.ok,true);assert.equal(first.confirmed+second.confirmed,counts(r.repair()));
  const g=fixture();g.finish(g.offer());let throws=true;
  const rg=recorder(g,{so:{async confirm(){if(throws)throw Error('offline');return {ok:true};}}});
  assert.equal((await rg.syncSo()).ok,false);assert.equal(Object.keys(g.store.get(catchKey).accounts.solo.soAcks??{}).length,0);
  throws=false;assert.equal((await rg.syncSo()).ok,true);
 });
 for(const action of ['abort','dispose'])await t.test(action+' after confirm leaves pending durable work and stops further confirms',async()=>{
  const f=fixture();f.finish(f.offer());const so=realSo(f.store,f.now),controller=new AbortController(),wait=gate(),entered=gate();let n=0;
  const r=recorder(f,{so:{...so,async confirm(...args){n++;const result=await so.confirm(...args);entered.release();await wait.promise;return result;}}});
  const pending=r.syncSo('solo',{signal:controller.signal});await entered.promise;
  if(action==='abort')controller.abort();else r.dispose();wait.release();
  assert.equal((await pending).ok,false);assert.equal(n,1);assert.equal(Object.keys(f.store.get(catchKey).accounts.solo.soAcks??{}).length,0);
  const catchCount=counts(f.store.get(catchKey).accounts.solo),rr=recorder(f,{so});
  assert.equal((await rr.syncSo()).confirmed,catchCount);assert.equal(counts(rr.repair()),catchCount);
  r.dispose();r.dispose();assert.throws(()=>r.repair(),/disposed/);assert.throws(()=>r.state(),/disposed/);
 });
 await t.test('persistent failures never report catch or ack saved, and durable reload repairs G2 receipt',async()=>{
  for(const phase of ['repair','ack']){
   const f=fixture();f.finish(f.offer());const so=realSo(standalone().store,f.now),before=snapshot(f);
   const r=recorder(f,{so:{...so,async confirm(...args){const result=await so.confirm(...args);f.storage.fail=true;return result;}}});
   if(phase==='repair'){
    f.storage.fail=true;assert.throws(()=>r.repair(),/service_records_unavailable/);
   }else assert.equal((await r.syncSo()).ok,false);
   assert.equal(f.store.status().persistent,false);assert.throws(()=>r.state(),/service_records_unavailable/);
   const persisted=rawData(f.storage)[catchKey];
   if(phase==='repair')assert.equal(persisted,undefined);else assert.deepEqual(persisted.accounts.solo.soAcks??{},{});
   f.storage.fail=false;const reload=createLocalSoloStore({storage:f.storage}),next=fixture({store:reload,storage:f.storage});next.setAt(f.now());
   const rr=recorder(next,{so});assert.equal((await rr.syncSo()).ok,true);assert.ok(counts(rr.repair())>0);
   assert.equal(reload.get('v2.jobs4.pendingWallet'),before.pending);assert.deepEqual(rows(next),before.g2);
  }
 });
 await t.test('So own store persistence failure does not create acknowledgement',async()=>{
  const f=fixture();f.finish(f.offer());const separate=standalone(),so=realSo(separate.store,f.now);separate.storage.fail=true;
  const r=recorder(f,{so});assert.equal((await r.syncSo()).ok,false);
  assert.deepEqual(f.store.get(catchKey).accounts.solo.soAcks??{},{});separate.storage.fail=false;
  assert.equal((await r.syncSo()).ok,true);
 });
 await t.test('unavailable shared persistence and async q.set cannot certify or leak a partial write',async()=>{
  const f=fixture();f.finish(f.offer());const original=f.store.get(catchKey),so=realSo(standalone().store,f.now);
  let calls=0;const denied={...f.store,status:()=>({persistent:false})};
  const r=make({jobs:{...f.jobs,store:denied},store:denied,now:f.now,so:{...so,confirm(){calls++;return {ok:true};}}});
  assert.throws(()=>r.repair(),/service_records_unavailable/);assert.equal((await r.syncSo()).ok,false);assert.equal(calls,0);assert.equal(f.store.get(catchKey),original);
  const asyncSet={...f.store,tx:fn=>f.store.tx(q=>fn({...q,set(key,value){q.set(key,value);return Promise.resolve();}}))};
  const rr=make({jobs:{...f.jobs,store:asyncSet},store:asyncSet,now:f.now});
  assert.throws(()=>rr.repair(),/service_records_sync/);assert.equal(f.store.get(catchKey),original);
 });
 await t.test('no backend is explicitly unavailable, local views remain synchronous and frozen',async()=>{
  const f=fixture(),r=recorder(f);assert.equal((await r.syncSo()).code,'service_so_unavailable');
  const p=f.finish(f.offer());const state=r.state();assert.ok(!state.then);assert.ok(Object.isFrozen(state.todayCatches));
  assert.ok(state.todayCatches.length);assert.deepEqual(state.tasks.find(t=>t.taskId===p.offer.taskId).result,p.result);
  assert.equal((await r.syncSo()).code,'service_so_unavailable');
 });
 await t.test('authoritative jobs.state ignores arbitrary caller task/result DTOs and never mutates G2',()=>{
  const f=fixture(),r=recorder(f),fake=fisherPlugin.makeTask(1,'hoc_viec',{...f.ctx,now:f.now()});
  assert.equal(counts(r.repair('solo',{tasks:[{task:fake,status:'done',result:{valid:true,quality:1.25}}],result:{valid:true}})),0);
  const p=f.finish(f.offer()),before=snapshot(f);r.repair('solo',{tasks:[],result:{valid:false},quality:0,weather:{state:'storm'}});sameAuthority(f,before);
  assert.ok(r.state().todayCatches.length);assert.equal(p.result.valid,true);
 });
 await t.test('reject non-done, invalid, AFK, short, missing/nonfinite times, foreign and malformed fishing tasks',()=>{
  const source=fixture();source.finish(source.offer());const valid=rows(source).tasks.find(t=>t.status==='done');
  const cases=[...['offered','accepted','expired','cancelled'].map(status=>r=>r.status=status),
   r=>r.result.valid=false,r=>r.result.flags=['afk'],r=>r.result.flags=['too_short'],r=>r.activeSeconds=1,r=>delete r.activeSeconds,r=>r.activeSeconds=NaN,r=>r.activeSeconds=Infinity,
   r=>r.result.finished=false,r=>r.result.flags=null,r=>r.result.flags=[null],r=>r.result.verifiedMinutes=0,r=>r.activeSeconds=0,r=>r.minDurationS=0,
   r=>delete r.finishedAt,r=>r.finishedAt=NaN,r=>r.finishedAt=Infinity,r=>delete r.minDurationS,r=>r.minDurationS=NaN,
   r=>r.jobId='boc_xep',r=>r.task.kind='foreign',r=>r.task.rounds=[],r=>r.task.catchPolicy.countBands=[],r=>r.task.offer.weather.wind=Infinity,
   r=>r.result.quality=0,r=>r.result.quality=NaN,r=>r.result.quality=Infinity,r=>r.acceptedAt=r.finishedAt,r=>r.acceptedAt=NaN,r=>r.result.taskId='foreign',r=>r.taskId='',r=>r.result.jobId='other'];
  for(const mutate of cases){
   const f=fixture(),row=copy(valid);mutate(row);
   // Invalid numbers cannot enter the JSON store: expose only through its trusted jobs snapshot.
   const jobs={...f.jobs,state:()=>({tasks:[row],jobs:[],pendingWallet:0})};
   const r=make({jobs,store:f.store,now:f.now}),before=copy([...f.storage.data]);
   assert.equal(counts(r.repair()),0,mutate.toString());assert.equal(f.store.get('v2.jobs4.pendingWallet'),undefined);
   assert.deepEqual(f.store.get(catchKey).accounts.solo.records,{});assert.equal(f.events.length,0);assert.ok(before.length===0);
  }
 });
 await t.test('real G2 invalid/AFK/too-early/abandoned paths never pay or record',()=>{
  for(const kind of ['invalid','afk','early','expired']){
   const f=fixture(),r=recorder(f),offer=f.offer();f.jobs.accept('solo',{taskId:offer.taskId,reqId:1},f.ctx);
   const events=serviceLog(offer.task),body={taskId:offer.taskId,reqId:2,events};
   if(kind==='early')assert.throws(()=>f.jobs.finish('solo',body,f.ctx),/not_eligible/);
   else if(kind==='expired'){f.advance(21*60000);f.jobs.offers('solo',f.ctx);assert.throws(()=>f.jobs.finish('solo',body,f.ctx),/not_eligible/);}
   else{f.advance(events.at(-1).atMs);if(kind==='invalid')events[0].reactionMs=0;const result=f.jobs.finish('solo',body,{...f.ctx,...(kind==='afk'?{jobIdleMs:tables.economy.afkMs}:{})});assert.equal(result.valid,false);assert.equal(result.money,0);assert.equal(result.jobXp,0);}
   assert.equal(counts(r.repair()),0);assert.equal(r.state().pendingWallet,0);assert.equal(f.events.length,0);
  }
 });
 await t.test('v1 reload preserves records/tasks/unknown metadata and all-time maxima, even with old tasks absent',async()=>{
  const f=fixture();f.finish(f.offer());const saved=recorder(f).repair();
  const legacy={version:1,accounts:{solo:{records:copy(saved.records),tasks:copy(saved.tasks),kept:{v:7}},other:{records:{},tasks:{},kept:true}},kept:['v1']};
  f.store.set(catchKey,legacy);const so=realSo(f.store,f.now),r=recorder(f,{so});
  assert.deepEqual(r.repair(),legacy.accounts.solo);assert.equal((await r.syncSo()).ok,true);
  const data=rows(f);data.tasks=[];f.store.set('v2.jobs4.account.solo',data);f.advance(86400000);
  const state=r.state();assert.deepEqual(state.records,saved.records);assert.deepEqual(state.todayCatches,[]);
  const loaded=createLocalSoloStore({storage:f.storage});assert.deepEqual(loaded.get(catchKey).accounts.other,legacy.accounts.other);assert.deepEqual(loaded.get(catchKey).kept,legacy.kept);
  assert.equal(loaded.get(catchKey).accounts.solo.kept.v,7);
 });
 await t.test('well-shaped v1 catch without its G2 done receipt stays visible and cannot become trusted Sổ proof',async()=>{
  const donor=fixture();donor.finish(donor.offer());const saved=recorder(donor).repair(),f=fixture();
  f.store.set(catchKey,{version:1,accounts:{solo:copy(saved)}});let confirms=0;
  const r=recorder(f,{so:{async confirm(){confirms++;return {ok:true};}}});
  assert.deepEqual(r.state().records,saved.records);const result=await r.syncSo();
  assert.equal(result.code,'service_records_source_unavailable');assert.equal(result.pending,counts(saved));assert.equal(confirms,0);
  assert.deepEqual(f.store.get(catchKey).accounts.solo,saved);assert.equal(f.store.get('v2.jobs4.pendingWallet'),undefined);
 });
 await t.test('maxima aggregate across real tasks and days, retain heavier v1 records and never follow the last catch',()=>{
  const f=fixture({seed:21}),r=recorder(f);
  for(let i=0;i<4;i++)f.finish(f.offer());
  const saved=r.repair(),all=Object.values(saved.tasks).flat(),expected={};for(const c of all)expected[c.speciesId]=Math.max(expected[c.speciesId]??0,c.weightG);
  assert.deepEqual(saved.records,expected);
  const data=f.store.get(catchKey),chosen=Object.keys(expected)[0],fish=fisherPlugin.makeTask(1,'hoc_viec',{...context(),now:atHour(10)}).catchPool.find(row=>row.id===chosen);
  data.accounts.solo.records[chosen]=fish.weightG[1];f.store.set(catchKey,data);f.advance(86400000);
  assert.equal(r.state().records[chosen],fish.weightG[1]);assert.equal(r.state().todayCatches.length,0);assert.equal(counts(r.repair()),all.length);
 });
 await t.test('corrupt namespaces and same-task changed catch identity fail without erasing any account',()=>{
  const f=fixture();f.finish(f.offer());const r=recorder(f),saved=r.repair(),valid=f.store.get(catchKey);
  for(const corrupt of [null,[],{}, {...valid,version:2},{version:1,accounts:[]},{version:1,accounts:{solo:{records:[],tasks:{}}}}, {version:1,accounts:{solo:{records:{},tasks:{x:[{}]}}}}, {version:1,accounts:{solo:{records:{foreign:10},tasks:{}}}}]){
   f.store.set(catchKey,corrupt);const before=f.store.get(catchKey);assert.throws(()=>r.repair(),/service_records_store/);assert.deepEqual(f.store.get(catchKey),before);
  }
  f.store.set(catchKey,valid);const state=rows(f),done=state.tasks.find(v=>v.status==='done');done.finishedAt++;f.store.set('v2.jobs4.account.solo',state);
  assert.throws(()=>r.repair(),/service_records_conflict/);assert.deepEqual(f.store.get(catchKey),valid);assert.equal(counts(saved),counts(valid.accounts.solo));
  const other=fixture();other.store.set(catchKey,{version:1,accounts:{broken:{records:null,tasks:null}}});recorder(other).repair();assert.deepEqual(other.store.get(catchKey).accounts.broken,{records:null,tasks:null});
 });
 await t.test('canonical identity and ack corruption never overwrite an old catch or another account',async()=>{
  const f=fixture();const p=f.finish(f.offer()),r=recorder(f);r.repair();const original=f.store.get(catchKey),taskId=p.offer.taskId;
  for(const mutate of [
   s=>s.tasks[taskId][0].idx=1,s=>s.tasks[taskId][0].soId='so.ca.fake',s=>s.tasks[taskId][0].weightG=0,
   s=>s.tasks[taskId][0].rare=!s.tasks[taskId][0].rare,s=>s.records[s.tasks[taskId][0].speciesId]=1,
   s=>s.soAcks={[taskId]:{'999':true}},s=>s.soAcks={[taskId]:{'0':false}},s=>s.soAcks={foreign:{'0':true}},
  ]){const value=copy(original);mutate(value.accounts.solo);f.store.set(catchKey,value);assert.throws(()=>r.repair(),/service_records_store/);assert.deepEqual(f.store.get(catchKey),value);}
  f.store.set(catchKey,original);const g2=rows(f),done=g2.tasks.find(row=>row.taskId===taskId);done.task.seed='changed-source';f.store.set('v2.jobs4.account.solo',g2);
  assert.throws(()=>r.repair(),/service_records_conflict/);assert.deepEqual(f.store.get(catchKey),original);
  f.store.set('v2.jobs4.account.solo',{...g2,tasks:[...g2.tasks,copy(done)]});assert.throws(()=>r.repair(),/service_records_conflict/);
 });
 await t.test('account maps and backend resolver isolate inherited names, concurrent failures and acknowledgements',async()=>{
  const f=fixture();for(const account of ['solo','constructor','toString'])f.finish(f.offer('ngu_dan_song',account),account);
  const backends=new Map(),disks=new Map();
  for(const account of ['solo','constructor','toString']){const separate=standalone();disks.set(account,separate);backends.set(account,realSo(separate.store,f.now,account));}
  let fail=true;const r=recorder(f,{so:account=>account==='constructor'&&fail?{confirm:async()=>({ok:false,error:'offline'})}:backends.get(account)});
  const [a,b]=await Promise.all([r.syncSo('solo'),r.syncSo('constructor')]);assert.equal(a.ok,true);assert.equal(b.ok,false);
  assert.deepEqual(f.store.get(catchKey).accounts.constructor.soAcks??{},{});assert.equal((await r.syncSo('toString')).ok,true);
  fail=false;assert.equal((await r.syncSo('constructor')).ok,true);
  for(const account of ['solo','constructor','toString']){
   const data=f.store.get(catchKey).accounts[account],so=await backends.get(account).state();assert.equal(so.ok,true);
   for(const c of Object.values(data.tasks).flat())assert.ok(so.data.entries[c.soId]);
   assert.deepEqual(Object.keys(disks.get(account).store.get(soKey).accounts),[account]);
  }
  assert.equal(Object.prototype.polluted,undefined);assert.throws(()=>r.repair('__proto__'),/account|bad_request/);
 });
 await t.test('a single account-bound backend cannot be reused for another recorder account',async()=>{
  const f=fixture();for(const account of ['solo','other'])f.finish(f.offer('ngu_dan_song',account),account);
  const so=realSo(standalone().store,f.now),r=recorder(f,{so});assert.equal((await r.syncSo()).ok,true);
  assert.equal((await r.syncSo('other')).code,'service_so_account');assert.deepEqual(f.store.get(catchKey).accounts.other.soAcks??{},{});
 });
 await t.test('todayCatches order is atMs/taskId/idx, VN midnight partitions only view, maxima stay all-time',()=>{
  const f=fixture();for(let i=0;i<3;i++)f.finish(f.offer());const r=recorder(f),saved=r.repair(),data=f.store.get(catchKey);
  const midnight=Date.UTC(2026,10,9,17);
  const entries=Object.entries(data.accounts.solo.tasks).reverse();
  const yesterdayCount=entries[0][1].length;
  for(const [i,[,catches]]of entries.entries())for(const c of catches)c.atMs=i===0?midnight-1:midnight;
  data.accounts.solo.tasks=Object.fromEntries(entries);
  f.store.set(catchKey,data);const account=rows(f);account.tasks=[];f.store.set('v2.jobs4.account.solo',account);
  f.setAt(midnight-1);const yesterday=r.state();assert.equal(vnDay(midnight-1),'2026-11-09');assert.equal(yesterday.todayCatches.length,yesterdayCount);
  f.setAt(midnight);const today=r.state();assert.equal(vnDay(midnight),'2026-11-10');assert.equal(today.todayCatches.length,counts(saved)-yesterdayCount);
  assert.deepEqual(today.todayCatches,[...today.todayCatches].sort((a,b)=>a.atMs-b.atMs||a.taskId.localeCompare(b.taskId)||a.idx-b.idx));assert.deepEqual(today.records,saved.records);
 });
 await t.test('weather/hour/RNG changes after offer cannot reroll counts, rares, weights or soId',()=>{
  const f=fixture({hour:6.5});const offer=f.offer();f.ctx.weather={state:'drizzle',wind:0};const p=f.finish(offer),r=recorder(f),before=snapshot(f);
  const catches=rollCatches({task:offer.task,quality:p.result.quality});assert.ok(catches.filter(c=>c.rare).length<=1);
  assert.deepEqual(r.repair().tasks[offer.taskId],catches.map(c=>({...c,taskId:offer.taskId,atMs:f.now()})));
  f.advance(600000);r.repair('solo',{gameHour:23,weather:{state:'storm',wind:1},rng:()=>{throw Error('must_not_roll');}});sameAuthority(f,before);
 });
 await t.test('serviceTaskView preserves ordinary roles and night_net slot roles without changing tasks/scoring',()=>{
  const unavailable={available:false};assert.equal(serviceTaskView(unavailable),unavailable);
  const ordinary={roles:['a','b','c'],task:{role:'b'}};assert.deepEqual(serviceTaskView(ordinary).npcRoles,[{role:'a',npc:true},{role:'c',npc:true}]);
  const night=fisherPlugin.makeTask(1,'tho_ca',{...context(),now:atHour(23)}),offer={roles:fisherPlugin.roles,task:night};
  assert.deepEqual(serviceTaskView(offer).npcRoles,night.slots.filter(s=>s.id!==night.role).map(s=>({role:s.id,npc:true})));assert.equal(serviceTaskView(offer).task,night);
  const f=fixture(),ids=[TOUR_ENTRIES[0].id,TOUR_ENTRIES[0].id];assert.equal(recorder(f,{soUnlocked:ids}).state().unlockedCardCount,1);
  const accounts=[];const r=recorder(f,{soUnlocked:account=>{accounts.push(account);return ids;}});assert.equal(r.state('constructor').unlockedCardCount,1);assert.deepEqual(accounts,['constructor']);
  assert.throws(()=>recorder(f,{soUnlocked:['so.stories.fake']}).state(),/service_so_unlocked/);
 });
 await t.test('real night fishing keeps slot roles and the same deterministic G16/catch contract',async()=>{
  const f=fixture({hour:23}),account={tasks:[],xp:{ngu_dan_song:10500},serial:0};f.store.set('v2.jobs4.account.solo',account);
  const offer=f.offer(),p=f.finish(offer),r=recorder(f,{so:realSo(standalone().store,f.now)});
  assert.equal(offer.task.mode,'night_net');assert.equal(p.result.valid,true);
  assert.deepEqual(r.state().tasks.find(row=>row.taskId===offer.taskId).npcRoles,offer.task.slots.filter(s=>s.id!==offer.task.role).map(s=>({role:s.id,npc:true})));
  assert.equal((await r.syncSo()).ok,true);assert.equal(counts(r.repair()),rollCatches({task:offer.task,quality:p.result.quality}).length);
 });
 await t.test('old wrapper returns/store/payment/events match untouched BASE for 3 scripted tasks and reloads',()=>{
  const fish=fs.readFileSync(new URL('content/v2/fish.json',root));
  const slots=new Map(JSON.parse(fish).rows.map(row=>[row.id,row]));
  const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
  const identityHash=sha(fish),rulesHash=sha(fs.readFileSync(new URL('content/v2/so/ca.json',root)));
  const expected=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/nx02/base_wrapper.json.gz',import.meta.url))),(key,value)=>{
   if(value?.identitySource?.file==='repo:content/v2/fish.json'&&value.rulesSource?.file==='repo:content/v2/so/ca.json'){
    value.scientificName=slots.get(value.id).scientificName;
    value.identitySource.sha256=identityHash;value.rulesSource.sha256=rulesHash;
   }
   return key==='id'&&value==='river_boat_ghe'?'wooden_river_boat':key==='ref'&&value==='port.river_boat_ghe'?'port.wooden_river_boat':value;
  });
  const actual=JSON.parse(execFileSync(process.execPath,['--max-old-space-size=1536',fileURLToPath(new URL('./fixtures/nx02/wrapper_run.mjs',import.meta.url))],{timeout:60000,maxBuffer:12*1024*1024,env:{...process.env,NODE_OPTIONS:'--max-old-space-size=1536'}}));
  assert.deepEqual(actual,expected);assert.equal(actual.events.length,3);assert.ok(actual.pendingWallet>0);
 });
 await t.test('wrapper preserves G2 bad_request exception type, message and status for invalid accounts',()=>{
  const f=fixture(),api=service.createSoloServiceJobs4({store:f.store,tables,now:f.now,rng:()=>.25});
  for(const account of ['__proto__','',null,4])for(const method of ['state','offers'])
   assert.throws(()=>api[method](account,f.ctx),error=>error.constructor===Error&&error.message==='bad_request'&&error.status===400);
 });
});
