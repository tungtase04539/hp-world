import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fixture,holdImport,failImport,promptly,turn,deferred,imports} from './fixtures/nx33/host.mjs';
import * as photo4 from '../../js/ui/photo4.js';
import {createPhotoJobHost} from '../../js/jobs4/service/photo_host.js';
import {createV2Registry} from '../../js/v2/registry.js';
import {setLang} from '../../js/i18n.js';

const {preparePhotoJobMode}=photo4;
const prepare = (game,options={}) => preparePhotoJobMode(game,{enabled:true,...options});
const unavailable = /photo_session_unavailable/;
const listenerCount = f => [...f.listeners.values()].reduce((sum,set)=>sum+set.size,0);
const task = {jobId:'chup_anh',maxDurationMs:10000,view:{position:{x:0,z:0},camera:{x:0,y:3,z:7}}};
const clocks = {sampleClock:()=>100,latestClock:()=>({value:100,utc:1000000})};
async function noLateWork(f,before) {
  await turn();await turn();
  assert.equal(f.clones,0,'a cancelled load never creates a camera');
  assert.equal(f.doc.querySelector('.d4-photo'),null,'a cancelled load never attaches a root');
  assert.equal(listenerCount(f),before,'a cancelled load never installs handlers');
  assert.deepEqual(f.messages,[]);
}
async function deferredContent(run,phase='fetch') {
  const entered=deferred(),release=deferred();let first=true;
  await fixture(async f=>{
    delete f.game.quest3Content.collections;
    try{await run(f,{entered:entered.promise,release:release.resolve});}
    finally{release.resolve();}
  },{fetch:async(url,init)=>{
    if(!url.pathname.endsWith('/collections.json')||!first)return;
    first=false;
    if(phase==='fetch'){entered.resolve(init.signal);await release.promise;return;}
    return {ok:true,async json(){entered.resolve(init.signal);await release.promise;return {quests:[]};}};
  }});
}

// Run against the pinned implementation as well: the failure must be the
// visible story/menu, never a missing browser or a stand-in openPhoto.
for (const panel of ['story', 'menu', 'book', 'v2story']) test(`NX33 real dot3q warm-up preserves visible ${panel}, focus and camera`, {timeout:5000}, async () => fixture(async f => {
  const element=await f.open(panel);
  const before = f.snapshot();
  const host = f.host();
  assert.deepEqual(await host.ready, {ok:true});
  assert.deepEqual(f.snapshot().visible, before.visible, 'preparation keeps the same story/menu elements visible');
  assert.equal(f.doc.activeElement, before.focus);
  assert.deepEqual(f.snapshot().camera, before.camera);
  assert.equal(f.game.photoMode, before.mode);
  assert.equal(f.releases, before.releases);
  assert.deepEqual(f.messages, []);
  assert.equal(f.game.ui.toast, before.toast);
  assert.equal(f.doc.querySelectorAll('.d4-photo').length, 1);
  assert.equal(f.doc.querySelector('.d4-photo').hidden, true);
  assert.equal(element.isConnected,true);
  assert.equal(element.hidden,false,'the original visible panel stays visible');
  const adapter=await f.game.preparePhoto(),photo=f.doc.querySelector('.d4-photo');
  assert.equal(await prepare(f.game),adapter);
  const clones=f.clones;
  await f.game.openPhoto();
  assert.equal(element.hidden,true,'intentional opening still hides the old panel');
  assert.equal(photo.hidden,false);assert.equal(f.doc.activeElement,photo.querySelector('button'));
  assert.equal(f.clones,clones);assert.equal(f.doc.querySelectorAll('.d4-photo').length,1);
  assert.notEqual(f.game.photoMode.camera,f.game.camera);
  assert.equal(f.releases,before.releases+1);
},{v2:panel==='v2story'}));

// Contract table: keep every dispatched path and regex here verbatim, alongside
// the real API/consumer cases. Documentation markers are part of the proof.
const provides = [
  ['js/ui/photo4.js', /export const PHOTO_PREPARE_ENTRY_VERSION\s*=\s*1\b/],
  ['js/ui/photo4.js', /export function preparePhotoJobMode\(/],
  ['js/dot3q.js', /ctx\.preparePhoto\s*=\s*preparePhoto\b/],
  ['docs/NX33c_REPORT.md', /^## NX33 \(2026-11-10\)$/m],
];
const requires = [
  ['js/ui/photo4.js', /export function createPhotoMode\(/],
  ['js/ui/photo4.js', /export function preparePhotoJobMode\(/],
  ['js/dot3q.js', /ctx\.openPhoto = openPhoto/],
  ['js/jobs4/service/photo_host.js', /export const PHOTO_JOB_HOST_VERSION\s*=\s*1\b/],
  ['js/jobs4/service/photo_host.js', /export function createPhotoJobHost\(/],
  ['js/v2/integration/boot.js', /export function isI1V2Enabled\(/],
];
test('NX33 every Provides and REQUIRES path/regex matches the produced files',async t=>{
  for(const [group,rows] of [['Provides',provides],['REQUIRES',requires]])for(const [file,pattern] of rows){
    assert.match(await readFile(new URL('../../'+file,import.meta.url),'utf8'),pattern,file+' '+pattern);
    t.diagnostic(`${group} PASS ${file} :: ${pattern.source}`);
  }
  assert.equal(photo4.PHOTO_PREPARE_ENTRY_VERSION,1);
});

test('NX33 direct callers and two hosts share one initialization and one private adapter',{timeout:5000},async()=>fixture(async f=>{
  const gate=await holdImport();
  try{
    const direct=f.game.preparePhoto(),wrapped=prepare(f.game),h1=f.host(clocks),h2=f.host(clocks);
    await promptly(gate.entered);assert.equal(f.clones,0);
    await gate.release();
    const [a,b]=await Promise.all([direct,wrapped]);assert.equal(a,b);
    assert.deepEqual(await h1.ready,{ok:true});assert.deepEqual(await h2.ready,{ok:true});
    assert.equal(await f.game.preparePhoto(),a);assert.equal(f.clones,1);
    assert.equal(f.doc.querySelectorAll('.d4-photo').length,1);
    const p1=h1.serviceMount({game:f.game,root:f.root,task}),lease1=p1.camera.enter();
    const camera=f.game.photoMode.camera;lease1.dispose();
    const p2=h2.serviceMount({game:f.game,root:f.root,task}),lease2=p2.camera.enter();
    assert.equal(f.game.photoMode.camera,camera);lease2.dispose();
  }finally{await gate.release();}
}));

test('NX33 overlapping intentional opens show exactly once and retain a live opener after waiter abort',{timeout:5000},async()=>fixture(async f=>{
  await f.open('menu');
  const gate=await holdImport(),controller=new AbortController();
  try{
    const waiting=prepare(f.game,{signal:controller.signal});waiting.catch(()=>{});
    const opening=f.game.openPhoto(),second=f.game.openPhoto();assert.equal(opening,second);
    await promptly(gate.entered);controller.abort();await assert.rejects(promptly(waiting),unavailable);
    await gate.release();await opening;
    assert.equal(f.clones,1);assert.equal(f.releases,1);assert.equal(f.doc.querySelector('.d4-photo').hidden,false);
    assert.equal(f.doc.activeElement,f.doc.querySelector('.d4-photo button'));assert.deepEqual(f.messages,[]);
  }finally{await gate.release();}
}));

test('NX33 pre-abort rejects without fetch, import, listener, root or camera work',{timeout:5000},async()=>fixture(async f=>{
  const controller=new AbortController();controller.abort();
  const before=listenerCount(f),loads=f.requests.length,seen=imports.dot3q;
  await assert.rejects(f.game.preparePhoto({signal:controller.signal}),unavailable);
  await assert.rejects(prepare(f.game,{signal:controller.signal}),unavailable);
  const host=f.host({signal:controller.signal});assert.equal((await host.ready).code,'photo_session_unavailable');
  assert.equal(f.requests.length,loads);assert.equal(imports.dot3q,seen);await noLateWork(f,before);
}));

test('NX33 aborting one caller keeps its direct sibling initialization alive',{timeout:5000},async()=>fixture(async f=>{
  const gate=await holdImport(),controller=new AbortController();
  try{
    const cancelled=f.game.preparePhoto({signal:controller.signal});cancelled.catch(()=>{});
    const live=prepare(f.game);await promptly(gate.entered);controller.abort();
    await assert.rejects(promptly(cancelled),unavailable);await gate.release();
    const adapter=await live;assert.equal(await f.game.preparePhoto(),adapter);assert.equal(f.clones,1);assert.equal(adapter.available(),true);
  }finally{await gate.release();}
}));

test('NX33 all waiters abort during import, preventing late preparation and permitting retry',{timeout:5000},async()=>fixture(async f=>{
  const gate=await holdImport(),a=new AbortController(),b=new AbortController(),before=listenerCount(f);
  try{
    const one=f.game.preparePhoto({signal:a.signal}),two=prepare(f.game,{signal:b.signal});one.catch(()=>{});two.catch(()=>{});
    await promptly(gate.entered);await turn();a.abort();b.abort();
    await assert.rejects(promptly(one),unavailable);await assert.rejects(promptly(two),unavailable);
    await gate.release();await noLateWork(f,before);
    const adapter=await prepare(f.game);assert.equal(adapter.available(),true);assert.equal(f.clones,1);
  }finally{await gate.release();}
}));

for(const phase of ['fetch','json'])test(`NX33 abort during deferred content ${phase} prevents late content/root/listener commit`,{timeout:5000},async()=>deferredContent(async(f,gate)=>{
  const controller=new AbortController(),before=listenerCount(f);
  const waiting=f.game.preparePhoto({signal:controller.signal});waiting.catch(()=>{});
  const loadSignal=await promptly(gate.entered);controller.abort();await assert.rejects(promptly(waiting),unavailable);
  assert.equal(loadSignal.aborted,true);gate.release();await noLateWork(f,before);
  assert.equal(f.game.quest3Content.collections,undefined);
  assert.equal((await f.game.preparePhoto()).available(),true);assert.equal(f.clones,1);
},phase));

for(const parent of ['dot3q','host'])test(`NX33 host ready-timeout during deferred ${parent} import prevents late work and permits retry`,{timeout:5000},async()=>fixture(async f=>{
  const gate=await holdImport(parent),before=listenerCount(f);
  try{
    const h=f.host({readyTimeoutMs:25});await promptly(gate.entered);
    assert.deepEqual(await promptly(h.ready),{ok:false,code:'photo_ready_timeout'});
    await gate.release();await noLateWork(f,before);
    assert.deepEqual(await h.prepare(),{ok:true});assert.equal(f.clones,1);
  }finally{await gate.release();}
}));

test('NX33 readiness timeout during content load cancels only its wait and retry works',{timeout:5000},async(t)=>deferredContent(async(f,gate)=>{
  // Advance only the owned readiness clock. Retry may do arbitrarily delayed
  // real I/O without consuming another 25 ms of this injected clock.
  t.mock.timers.enable({apis:['setTimeout']});
  const before=listenerCount(f),h=f.host({readyTimeoutMs:25});await promptly(gate.entered);
  t.mock.timers.tick(25);
  assert.equal((await promptly(h.ready)).code,'photo_ready_timeout');gate.release();await noLateWork(f,before);
  assert.equal(f.game.quest3Content.collections,undefined);assert.deepEqual(await h.prepare(),{ok:true});
  t.mock.timers.tick(25);assert.deepEqual(await h.ready,{ok:true});
}));

test('NX33 all callers timing out relinquish the deferred load and can retry',{timeout:5000},async()=>deferredContent(async(f,gate)=>{
  const before=listenerCount(f),one=prepare(f.game,{timeoutMs:15}),two=prepare(f.game,{timeoutMs:25});
  one.catch(()=>{});two.catch(()=>{});await promptly(gate.entered);
  await assert.rejects(promptly(one),/photo_ready_timeout/);await assert.rejects(promptly(two),/photo_ready_timeout/);
  gate.release();await noLateWork(f,before);assert.equal((await prepare(f.game)).available(),true);
}));

test('NX33 one timeout preserves a live direct sibling and cannot borrow through the expired host',{timeout:5000},async()=>deferredContent(async(f,gate)=>{
  const live=f.game.preparePhoto(),h=f.host({readyTimeoutMs:25,...clocks});await promptly(gate.entered);
  assert.equal((await promptly(h.ready)).code,'photo_ready_timeout');gate.release();await live;
  assert.throws(()=>h.serviceMount({task,root:f.root}),/photo_ready_timeout/);
  assert.deepEqual(await h.prepare(),{ok:true});assert.equal(f.clones,1);
}));

test('NX33 timed-out preparation leaves a live interactive opener in charge',{timeout:5000},async()=>deferredContent(async(f,gate)=>{
  const h=f.host({readyTimeoutMs:25}),opening=f.game.openPhoto();await promptly(gate.entered);
  assert.equal((await promptly(h.ready)).code,'photo_ready_timeout');gate.release();await opening;
  assert.equal(f.clones,1);assert.equal(f.releases,1);assert.equal(f.doc.querySelector('.d4-photo').hidden,false);
  assert.deepEqual(await h.prepare(),{ok:true});assert.equal(f.clones,1);
}));

test('NX33 failed content initialization is silent, leaves toast owned, and retries',{timeout:5000},async()=>{
  let fail=true;
  await fixture(async f=>{
    await f.open('menu');delete f.game.quest3Content.collections;
    const before=f.snapshot();const h=f.host();
    assert.deepEqual(await h.ready,{ok:false,code:'cosmetic_labels_unavailable'});
    assert.deepEqual(f.snapshot(),before);assert.deepEqual(f.messages,[]);assert.equal(f.clones,0);
    fail=false;assert.deepEqual(await h.prepare(),{ok:true});assert.equal(f.clones,1);
  },{fetch:async url=>url.pathname.endsWith('/collections.json')&&fail?{ok:false}:undefined});
});

test('NX33 official preparation never assigns the context toast, even during load',{timeout:5000},async()=>fixture(async f=>{
  const toast=f.game.ui.toast,gate=await holdImport();
  Object.defineProperty(f.game.ui,'toast',{get:()=>toast,set(){assert.fail('preparation must not replace the context toast');},configurable:true});
  try{
    const waiting=prepare(f.game);await promptly(gate.entered);
    f.game.ui.toast('independent notice');assert.deepEqual(f.messages,['independent notice']);
    await gate.release();await waiting;assert.equal(f.game.ui.toast,toast);
  }finally{await gate.release();}
}));

test('NX33 rejected real import can retry without retaining a rejected single-flight',{timeout:5000},async()=>fixture(async f=>{
  await failImport();await assert.rejects(f.game.preparePhoto(),/nx33_import_failed/);
  assert.equal(f.clones,0);assert.equal(f.doc.querySelector('.d4-photo'),null);assert.deepEqual(f.messages,[]);
  assert.equal((await prepare(f.game)).available(),true);assert.equal(f.clones,1);
}));

test('NX33 camera initialization failure leaves no hidden root or handlers and retries',{timeout:5000},async()=>fixture(async f=>{
  const clone=f.game.camera.clone,before=listenerCount(f);f.game.camera.clone=()=>{throw Error('nx33_camera_init_failed');};
  await assert.rejects(f.game.preparePhoto(),/nx33_camera_init_failed/);await noLateWork(f,before);
  f.game.camera.clone=clone;assert.equal((await f.game.preparePhoto()).available(),true);
  assert.equal(f.doc.querySelectorAll('.d4-photo').length,1);
}));

for(const parent of ['dot3q','host'])test(`NX33 disposal cancels the host's own wait during ${parent} import without an outer signal`,{timeout:5000},async()=>fixture(async f=>{
  const gate=await holdImport(parent),before=listenerCount(f);
  try{
    const h=f.host(),waiting=h.ready;await promptly(gate.entered);h.dispose();
    assert.equal((await promptly(waiting)).code,'photo_session_unavailable');
    assert.equal((await h.prepare()).code,'photo_session_unavailable');
    assert.throws(()=>h.serviceMount({task,root:f.root}),unavailable);
    await gate.release();await noLateWork(f,before);
    assert.equal((await f.host().ready).ok,true);assert.equal(f.clones,1);
  }finally{await gate.release();}
}));

test('NX33 disposing a host with a borrowed outer signal preserves a live sibling host',{timeout:5000},async()=>fixture(async f=>{
  const gate=await holdImport(),outer=new AbortController();
  try{
    const one=f.host({signal:outer.signal}),two=f.host({signal:outer.signal});
    const first=one.ready;await promptly(gate.entered);one.dispose();
    assert.equal((await promptly(first)).code,'photo_session_unavailable');assert.equal(outer.signal.aborted,false);
    await gate.release();assert.deepEqual(await two.ready,{ok:true});assert.equal(f.clones,1);
    assert.equal((await one.ready).code,'photo_session_unavailable');
  }finally{await gate.release();}
}));

test('NX33 outer abort cancels readiness promptly and cannot borrow after late load',{timeout:5000},async()=>deferredContent(async(f,gate)=>{
  const controller=new AbortController(),h=f.host({signal:controller.signal}),waiting=h.ready,before=listenerCount(f);
  await promptly(gate.entered);controller.abort();assert.equal((await promptly(waiting)).code,'photo_session_unavailable');
  gate.release();await noLateWork(f,before);assert.throws(()=>h.serviceMount({task,root:f.root}),unavailable);
}));

test('NX33 owner destruction during import rejects waits and never resurrects a root or entries',{timeout:5000},async()=>fixture(async f=>{
  const gate=await holdImport(),entry=f.game.preparePhoto;
  try{
    const waiting=entry(),h=f.host(),opening=f.game.openPhoto();waiting.catch(()=>{});
    await promptly(gate.entered);f.destroy();await assert.rejects(promptly(waiting),unavailable);
    assert.equal((await promptly(h.ready)).code,'photo_session_unavailable');await promptly(opening);
    await gate.release();assert.equal(f.doc.querySelector('.d4-photo'),null);assert.equal(f.clones,0);
    assert.equal(f.game.openPhoto,undefined);assert.equal(f.game.preparePhoto,undefined);
    await assert.rejects(entry(),unavailable);assert.deepEqual(f.messages,[]);assert.equal(listenerCount(f),0);
  }finally{await gate.release();}
}));

for(const phase of ['fetch','json'])test(`NX33 owner destruction during ${phase} cannot publish content or Photo4`,{timeout:5000},async()=>deferredContent(async(f,gate)=>{
  const entry=f.game.preparePhoto,waiting=entry();waiting.catch(()=>{});await promptly(gate.entered);f.destroy();
  await assert.rejects(promptly(waiting),unavailable);gate.release();await turn();await turn();
  assert.equal(f.game.quest3Content.collections,undefined);assert.equal(f.doc.querySelector('.d4-photo'),null);
  assert.equal(f.clones,0);assert.equal(listenerCount(f),0);await assert.rejects(entry(),unavailable);assert.deepEqual(f.messages,[]);
},phase));

test('NX33 late entries and either replaced entry invalidate readiness before a camera can be borrowed',{timeout:5000},async()=>fixture(async f=>{
  const open=f.game.openPhoto,entry=f.game.preparePhoto;delete f.game.openPhoto;delete f.game.preparePhoto;
  const h=f.host(clocks);assert.equal((await h.ready).code,'photo_entry_unavailable');
  f.game.openPhoto=open;f.game.preparePhoto=entry;f.frame();assert.deepEqual(await h.ready,{ok:true});
  f.game.preparePhoto=async()=>Object.freeze({available:()=>true,borrow(){assert.fail('forged adapter borrowed');}});
  assert.throws(()=>h.serviceMount({task,root:f.root}),/photo_entry_unavailable/);
  f.frame();assert.equal((await h.ready).code,'photo_registration_unavailable');
  f.game.preparePhoto=entry;f.frame();assert.deepEqual(await h.ready,{ok:true});
  f.game.openPhoto=async()=>{};assert.throws(()=>h.serviceMount({task,root:f.root}),/photo_entry_unavailable/);
  f.frame();assert.equal((await h.ready).code,'photo_session_unavailable');
  f.game.openPhoto=open;f.frame();assert.deepEqual(await h.ready,{ok:true});assert.equal(f.clones,1);
}));

test('NX33 replacement while loading prevents the old owner from committing',{timeout:5000},async()=>fixture(async f=>{
  const gate=await holdImport(),prior=f.game.preparePhoto;
  try{
    const waiting=prepare(f.game);waiting.catch(()=>{});await promptly(gate.entered);
    const replacement=async()=>({});f.game.preparePhoto=replacement;
    await gate.release();await assert.rejects(waiting,/photo_(session|entry)_unavailable/);
    assert.equal(f.clones,0);f.destroy();assert.equal(f.game.preparePhoto,replacement);
    await assert.rejects(prior(),unavailable);assert.equal(f.doc.querySelector('.d4-photo'),null);
  }finally{await gate.release();}
}));

test('NX33 replacing either entry after mount prevents a deferred camera enter',{timeout:5000},async()=>fixture(async f=>{
  const h=f.host(clocks);assert.deepEqual(await h.ready,{ok:true});
  for(const key of ['openPhoto','preparePhoto']){
    const ports=h.serviceMount({task,root:f.root}),entry=f.game[key];f.game[key]=async()=>{};
    assert.throws(()=>ports.camera.enter(),/photo_lease_unavailable/);
    assert.equal(ports.camera.read(),null);assert.equal(f.game.photoMode,undefined);f.game[key]=entry;
  }
}));

test('NX33 destroying a ready owner invalidates its adapter and cannot restore a foreign field',{timeout:5000},async()=>fixture(async f=>{
  const h=f.host(clocks);await h.ready;const adapter=await f.game.preparePhoto();
  const ports=h.serviceMount({task,root:f.root}),entry=f.game.preparePhoto,foreign={camera:{foreign:true}};
  f.game.photoMode=foreign;f.root.focus();const releases=f.releases;f.destroy();
  assert.equal(adapter.available(),false);assert.equal(f.game.photoMode,foreign);assert.equal(f.doc.activeElement,f.root);
  assert.equal(f.releases,releases);assert.throws(()=>ports.camera.enter(),/photo_lease_unavailable/);
  await assert.rejects(entry(),unavailable);assert.equal(listenerCount(f),0);
}));

test('NX33 a valid adapter from a different live owner cannot register here',{timeout:5000},async()=>fixture(async f=>{
  await fixture(async other=>{
    const foreign=await other.game.preparePhoto();f.game.preparePhoto=async()=>foreign;
    await assert.rejects(prepare(f.game),/photo_registration_unavailable/);
    assert.equal(f.clones,0);assert.equal(f.game.photoMode,undefined);assert.equal(foreign.available(),true);
  });
}));

test('NX33 destruction restores only descriptors still owned by this context',{timeout:5000},async()=>{
  const prior=()=>{},priorPrepare=()=>{};
  await fixture(async f=>{
    await f.game.preparePhoto();const replacement=()=>{};f.game.openPhoto=replacement;
    const releases=f.releases,mode={camera:{ownedElsewhere:true}};f.game.photoMode=mode;f.root.focus();
    f.destroy();assert.equal(f.game.openPhoto,replacement);assert.equal(f.game.preparePhoto,priorPrepare);
    assert.equal(f.game.photoMode,mode);assert.equal(f.doc.activeElement,f.root);assert.equal(f.releases,releases);
    assert.equal(f.doc.querySelector('.d4-photo'),null);
  },{game:{openPhoto:prior,preparePhoto:priorPrepare}});
  await fixture(async f=>{f.destroy();assert.equal(f.game.openPhoto,prior);assert.equal(f.game.preparePhoto,priorPrepare);},
    {game:{openPhoto:prior,preparePhoto:priorPrepare}});
});

test('NX33 repeated create/prepare/destroy removes roots, key handlers and stale language owners',{timeout:5000},async()=>fixture(async f=>{
  for(let i=0;i<5;i++){
    const launcher=f.doc.getElementById('btnQuest3');await f.open('menu');
    await f.game.preparePhoto();assert.equal((f.listeners.get('doc:keydown')??new Set()).size,2);
    f.destroy();assert.equal(listenerCount(f),0);assert.equal(f.doc.querySelector('.d4-photo'),null);
    assert.equal(f.doc.getElementById('dot3q-host'),null);assert.equal(f.game.preparePhoto,undefined);
    Object.defineProperty(launcher,'title',{get:()=>'',set(){assert.fail('destroyed language owner retained');},configurable:true});
    setLang(i%2?'vi':'en');f.frame();f.rendered();
    assert.equal(listenerCount(f),0);assert.equal(f.game.photoMode,undefined);
    if(i<4)await f.recreate();
  }
}));

test('NX33 repeated host disposal removes its readiness frame listener',{timeout:5000},async()=>fixture(async f=>{
  let reads=0;
  for(let i=0;i<5;i++){
    const h=f.host({current:()=>{reads++;return true;}});assert.deepEqual(await h.ready,{ok:true});
    const active=reads;f.frame();assert.ok(reads>active,'the live host checks its owner on frame');
    h.dispose();const disposed=reads;f.frame();f.rendered();assert.equal(reads,disposed,'disposed hosts leave no frame listener');
    assert.equal(f.doc.querySelectorAll('.d4-photo').length,1);
  }
}));

test('NX33 intentional opening keeps its existing failure toast and preparation stays silent',{timeout:5000},async()=>fixture(async f=>{
  setLang('vi');
  await f.open('menu');delete f.game.quest3Content.collections;
  const toast=f.game.ui.toast;
  await assert.rejects(f.game.preparePhoto(),/cosmetic_labels_unavailable/);assert.deepEqual(f.messages,[]);
  await f.game.openPhoto();assert.deepEqual(f.messages,['Chưa mở được chế độ ảnh, bạn thử lại nhé.']);
  assert.equal(f.game.ui.toast,toast);assert.equal(f.doc.querySelector('.dot3q-menu').hidden,false);
  assert.equal(f.doc.querySelector('.d4-photo'),null);
},{fetch:async url=>url.pathname.endsWith('/collections.json')?{ok:false}:undefined}));

test('NX33 disabled helper and initialized-registry OFF beat query/build flags without work',{timeout:5000},async()=>fixture(async f=>{
  const before=listenerCount(f),loads=f.requests.length,seen={...imports};
  await assert.rejects(preparePhotoJobMode(f.game,{enabled:false}),/photo_job_disabled/);
  const registry=createV2Registry();registry.init({v2:{search:'?v2=0'}});
  f.game.v2={getV2Enabled:registry.enabled,buildFlag:true,search:'?v2=1'};
  const deps=new Proxy({},{get(_target,key){assert.fail('disabled host read option '+String(key));}});
  const host=createPhotoJobHost(f.game,deps);assert.equal(host.enabled,false);assert.deepEqual(await host.ready,{ok:false,code:'disabled'});
  assert.equal(host.serviceMount({task}),undefined);host.dispose();
  await assert.rejects(f.game.preparePhoto(),/photo_job_disabled/);await assert.rejects(prepare(f.game),/photo_job_disabled/);
  await noLateWork(f,before);assert.equal(f.requests.length,loads);assert.deepEqual(imports,seen);
  assert.equal(registry.enabled(),false);assert.equal(f.game.v2.buildFlag,true);
  await f.game.openPhoto();assert.equal(f.doc.querySelector('.d4-photo').hidden,false,'legacy/off intentional open still works');
}));

test('NX33 turning OFF during a deferred preparation prevents a late commit without enabling flags',{timeout:5000},async()=>fixture(async f=>{
  const gate=await holdImport(),before=listenerCount(f);
  try{
    const waiting=f.game.preparePhoto();waiting.catch(()=>{});await promptly(gate.entered);f.setV2(false);
    await gate.release();await assert.rejects(waiting,/photo_job_disabled/);await noLateWork(f,before);
    assert.equal(f.game.v2.getV2Enabled(),false);f.setV2(true);assert.equal((await f.game.preparePhoto()).available(),true);
  }finally{await gate.release();}
}));
