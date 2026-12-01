import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import {createMaterialLibrary} from '../js/gfx/materials/library.js';

const read=file=>JSON.parse(fs.readFileSync(new URL('../'+file,import.meta.url),'utf8'));
const catalog=read('content/gfx/materials.json'),residency=read('content/gfx/material_residency.json');
const mapping=read('content/gfx/lm_materials.json'),row='wall_plaster_white_c';
const noWarm=()=>{},options=(extra={})=>({profile:'T1',catalog,residency,texManifest:null,capacities:4,wetUniform:{value:0},registerWarm:noWarm,...extra});
const gate=()=>Promise.withResolvers();
const manifest={rows:[{uid:'nx281/fixture',maps:{}}],files:[]};
let serial=0;

// Only this isolated shared module sees the controlled factories. Real library
// construction, pools, leases and disposal remain available to every test.
async function isolated(t,controls={}){
 const id=String(++serial),target=new URL('../js/gfx/materials/shared.js?nx281='+id,import.meta.url).href;
 const key=Symbol.for('hp.test.nx281.'+id);globalThis[key]=controls;
 const mockModule=name=>'data:text/javascript,'+encodeURIComponent(`export const ${name}=globalThis[Symbol.for(${JSON.stringify(Symbol.keyFor(key))})].${name};`);
 const hook=registerHooks({resolve(spec,context,next){
  if(context.parentURL===target){
   if(spec==='./library.js'&&controls.createMaterialLibrary)return {url:mockModule('createMaterialLibrary'),shortCircuit:true};
   if(spec==='../textures.js'&&controls.createTextureSystem)return {url:mockModule('createTextureSystem'),shortCircuit:true};
  }
  return next(spec,context);
 }});
 t.after(()=>{hook.deregister();delete globalThis[key];});
 return import(target);
}
async function usable(lib){
 const a=await lib.acquire([row]),b=await lib.acquire([row]);
 assert.equal(a.slots[0].layer,b.slots[0].layer);
 assert.notEqual(lib.place(row).layer,null);lib.release(a);
 assert.equal(lib.place(row).layer,b.slots[0].layer);lib.release(b);
 assert.equal(lib.place(row).layer,null);
}
function recordingRenderer(failure){
 const resources=new Map();let calls=0;
 return {resources,initTexture(texture){
  if(!resources.has(texture)){resources.set(texture,0);texture.addEventListener('dispose',()=>resources.set(texture,resources.get(texture)+1));}
  if(++calls===3&&failure)throw failure;
 }};
}
function libraryControl(cleanupError){
 const libraries=[];
 return {libraries,createMaterialLibrary(opts){
  const lib=createMaterialLibrary(opts),dispose=lib.dispose,record={lib,opts,disposals:0};libraries.push(record);
  lib.dispose=()=>{record.disposals++;dispose();if(cleanupError)throw cleanupError;};return lib;
 }};
}
function textureControl(firstReady=Promise.resolve(),cleanupError){
 const textures=[];
 return {textures,createTextureSystem(opts){
  const texture={opts,ready:textures.length?Promise.resolve():firstReady,disposals:0,info:()=>({caps:{}}),dispose(){this.disposals++;if(cleanupError)throw cleanupError;}};
  textures.push(texture);return texture;
 }};
}
async function failures(promise,reason,count=3){
 const results=await Promise.allSettled(Array.from({length:count},()=>promise));
 for(const result of results){assert.equal(result.status,'rejected');assert.equal(result.reason,reason);}
}

test('NX281 invalid residency rejects once and the next explicit call creates a usable session',async t=>{
 const {sharedMaterialLibrary}=await isolated(t);
 const opts={profile:'T1',catalog,residency:null,texManifest:null,capacities:4,wetUniform:{value:0}};
 const first=sharedMaterialLibrary(opts);assert.equal(first,sharedMaterialLibrary(opts));
 await assert.rejects(first,TypeError);
 const retry=sharedMaterialLibrary({...opts,residency});
 assert.notEqual(retry,first,'a rejected attempt must not poison the session');
 const lib=await retry;t.after(()=>lib.dispose());assert.equal(lib.profile,'T1');await usable(lib);
 assert.equal(sharedMaterialLibrary({profile:'T1'}),retry);
});

test('NX281 pending/successful identity, synchronous profile checks and shared leases survive consumer release',async t=>{
 const {sharedMaterialLibrary}=await isolated(t),hold=gate();let borrowedDisposals=0;
 const textures={ready:hold.promise,info:()=>({caps:{}}),dispose(){borrowedDisposals++;}};
 const opts=options({textures});
 assert.throws(()=>sharedMaterialLibrary(options({profile:'invalid'})),/Invalid shared material profile/);
 const promise=sharedMaterialLibrary(opts);assert.equal(sharedMaterialLibrary(opts),promise);
 assert.throws(()=>sharedMaterialLibrary(options({profile:'T3'})),/Shared material profile already fixed at T1/);
 hold.resolve();const lib=await promise;t.after(()=>lib.dispose());
 assert.equal(lib.wet.uniform,opts.wetUniform);await usable(lib);
 assert.equal(sharedMaterialLibrary({profile:'T1'}),promise);
 assert.throws(()=>sharedMaterialLibrary({profile:'T3'}),/Shared material profile already fixed at T1/);
 lib.dispose();assert.equal(borrowedDisposals,0);
 assert.equal(sharedMaterialLibrary({profile:'T1'}),promise,'normal disposal must retain the established session');
 assert.throws(()=>lib.place(row),/Material library disposed/);
});

test('NX281 rejection handlers can start a new profile before other old waiters observe failure',async t=>{
 const {sharedMaterialLibrary}=await isolated(t),firstHold=gate(),nextHold=gate(),error=Error('controlled readiness failure');
 const textures=ready=>({ready,info:()=>({caps:{}}),dispose(){assert.fail('borrowed texture disposal');}});
 const first=sharedMaterialLibrary(options({textures:textures(firstHold.promise)}));let retry;
 const observer=first.catch(reason=>{
  assert.equal(reason,error);retry=sharedMaterialLibrary(options({profile:'T3',textures:textures(nextHold.promise)}));return reason;
 });
 const later=first.catch(reason=>{
  assert.equal(reason,error);assert.equal(sharedMaterialLibrary({profile:'T3'}),retry);
  assert.throws(()=>sharedMaterialLibrary({profile:'T1'}),/profile already fixed at T3/);return reason;
 });
 firstHold.reject(error);await failures(first,error);await Promise.all([observer,later]);
 assert.notEqual(retry,first);nextHold.resolve();const lib=await retry;t.after(()=>lib.dispose());
 assert.equal(sharedMaterialLibrary({profile:'T3'}),retry);await usable(lib);
});

const inputFiles=['materials.json','material_residency.json','lm_materials.json','textures.json'];
const inputURLs=inputFiles.map(file=>new URL('../content/gfx/'+file,import.meta.url).href);
const inputValues=[catalog,residency,mapping,null];
function localFetch(t,firstReply,tail){
 const calls=[];
 t.mock.method(globalThis,'fetch',url=>{
  const href=String(url),index=inputURLs.indexOf(href);assert.notEqual(index,-1,'only shipped local input URLs');
  const round=Math.floor(calls.length/4);calls.push(href);
  if(!round&&index===0)return firstReply;
  if(!round&&index===1&&tail)return tail;
  return Promise.resolve(index===3?{ok:false,status:404}:{ok:true,status:200,json:async()=>inputValues[index]});
 });return calls;
}
for(const kind of ['fetch','http','json'])test('NX281 controlled '+kind+' input failure retries explicitly and memoizes success',async t=>{
 const {loadMaterialInputs}=await isolated(t),hold=gate(),tail=gate(),error=kind==='json'?new SyntaxError('controlled input JSON failure'):Error('controlled input fetch failure');
 const calls=localFetch(t,hold.promise,tail.promise),first=loadMaterialInputs();
 assert.equal(first,loadMaterialInputs());assert.deepEqual(calls,inputURLs);
 if(kind==='fetch')hold.reject(error);
 else hold.resolve({ok:kind!=='http',status:503,json:async()=>{throw error;}});
 const results=await Promise.allSettled([first,first,first]);
 const reason=results[0].reason;assert.equal(results[0].status,'rejected');
 if(kind==='http')assert.equal(reason.message,'XB9 material input 503: content/gfx/materials.json');else assert.equal(reason,error);
 for(const result of results){assert.equal(result.status,'rejected');assert.equal(result.reason,reason);}
 await Promise.resolve();assert.equal(calls.length,4,'no automatic retries');
 const retry=loadMaterialInputs();assert.notEqual(retry,first);assert.equal(loadMaterialInputs(),retry);
 tail.reject(Error('controlled stale input failure'));
 const inputs=await retry;assert.deepEqual(inputs,{catalog,residency,mapping,texManifest:null});
 assert.equal(inputs.catalog,catalog);assert.equal(await loadMaterialInputs(),inputs);
 assert.equal(loadMaterialInputs(),retry);assert.deepEqual(calls,[...inputURLs,...inputURLs]);
});

test('NX281 shared input failure releases both caches before a rejection callback retries',async t=>{
 const {sharedMaterialLibrary,loadMaterialInputs}=await isolated(t),hold=gate(),error=Error('controlled shared input failure');
 const calls=localFetch(t,hold.promise),opts={profile:'T1',capacities:4,wetUniform:{value:0},registerWarm:noWarm};
 const first=sharedMaterialLibrary(opts);assert.equal(first,sharedMaterialLibrary(opts));let retry;
 const observer=first.catch(reason=>{assert.equal(reason,error);retry=sharedMaterialLibrary({...opts,profile:'T3'});});
 hold.reject(error);await failures(first,error);await observer;
 assert.notEqual(retry,first);const lib=await retry;t.after(()=>lib.dispose());await usable(lib);
 assert.equal((await loadMaterialInputs()).catalog,catalog);assert.deepEqual(calls,[...inputURLs,...inputURLs]);
});

for(const throws of [false,true])test('NX281 owned texture readiness failure disposes once, cleanup throws='+throws,async t=>{
 const hold=gate(),error=Error('controlled owned texture readiness failure'),cleanup=Error('controlled texture cleanup failure');
 const texture=textureControl(hold.promise,throws?cleanup:undefined),library=libraryControl();
 const {sharedMaterialLibrary}=await isolated(t,{...texture,...library});
 const opts=options({texManifest:manifest}),first=sharedMaterialLibrary(opts);
 assert.equal(first,sharedMaterialLibrary(opts));
 // The dynamic texture factory import completes before the controlled rejection.
 hold.promise.catch(()=>{});hold.reject(error);await failures(first,error);
 assert.equal(texture.textures.length,1);assert.equal(texture.textures[0].disposals,1);assert.equal(library.libraries.length,0);
 const retry=sharedMaterialLibrary(options());assert.notEqual(retry,first);
 const lib=await retry;t.after(()=>lib.dispose());await usable(lib);assert.equal(texture.textures[0].disposals,1);
});

test('NX281 failure between owned textures and library construction unwinds only that attempt',async t=>{
 const texture=textureControl(),library=libraryControl();
 const {sharedMaterialLibrary}=await isolated(t,{...texture,...library});
 const opts=options({texManifest:manifest,residency:null}),first=sharedMaterialLibrary(opts);
 await assert.rejects(first,TypeError);assert.equal(texture.textures[0].disposals,1);assert.equal(library.libraries.length,0);
 const retry=sharedMaterialLibrary(options());assert.notEqual(retry,first);
 const lib=await retry;t.after(()=>lib.dispose());await usable(lib);assert.equal(texture.textures[0].disposals,1);
});

test('NX281 failed library readiness disposes real pools once and keeps all supplied resources borrowed',async t=>{
 const error=Error('controlled pool initialization failure'),renderer=recordingRenderer(error),library=libraryControl();
 let textureDisposals=0,wetDisposals=0,warmCalls=0;
 const textures={ready:Promise.resolve(),info:()=>({caps:{}}),dispose(){textureDisposals++;}};
 const wetUniform={value:0,dispose(){wetDisposals++;}},registerWarm=()=>{warmCalls++;return ()=>{warmCalls++;};};
 const {sharedMaterialLibrary}=await isolated(t,library),opts=options({renderer,textures,wetUniform,registerWarm});
 const first=sharedMaterialLibrary(opts);assert.equal(first,sharedMaterialLibrary(opts));await failures(first,error);
 assert.equal(library.libraries[0].disposals,1);assert.ok(renderer.resources.size>=3);
 assert.deepEqual([...renderer.resources.values()],Array(renderer.resources.size).fill(1));
 assert.equal(textureDisposals,0);assert.equal(wetDisposals,0);assert.equal(warmCalls,0);
 const retry=sharedMaterialLibrary({...opts,renderer:recordingRenderer()});assert.notEqual(retry,first);
 const lib=await retry;t.after(()=>lib.dispose());assert.equal(lib.wet.uniform,wetUniform);await usable(lib);
 lib.dispose();assert.equal(textureDisposals,0);assert.equal(wetDisposals,0);assert.equal(warmCalls,0);
 assert.equal(library.libraries[0].disposals,1);
});

test('NX281 both owned cleanup failures preserve the original error and allow a new attempt',async t=>{
 const error=Error('controlled library readiness failure'),renderer=recordingRenderer(error);
 const texture=textureControl(Promise.resolve(),Error('controlled texture cleanup failure'));
 const library=libraryControl(Error('controlled library cleanup failure'));
 const {sharedMaterialLibrary}=await isolated(t,{...texture,...library});
 const first=sharedMaterialLibrary(options({renderer,texManifest:manifest}));
 assert.equal(first,sharedMaterialLibrary(options()));await failures(first,error);
 assert.equal(library.libraries[0].disposals,1);assert.equal(texture.textures[0].disposals,1);
 assert.deepEqual([...renderer.resources.values()],Array(renderer.resources.size).fill(1));
 // Retrying on another profile also proves that the failed profile was cleared.
 const retry=sharedMaterialLibrary(options({profile:'T3'}));assert.notEqual(retry,first);
 const lib=await retry;await usable(lib);assert.equal(sharedMaterialLibrary({profile:'T3'}),retry);
 assert.throws(()=>lib.dispose(),/controlled library cleanup failure/);
 assert.equal(library.libraries[0].disposals,1);assert.equal(texture.textures[0].disposals,1);
});

test('NX281 synchronous library factory failure releases its owned textures and can retry',async t=>{
 const error=Error('controlled library factory failure'),texture=textureControl();let fail=true;
 const {sharedMaterialLibrary}=await isolated(t,{...texture,createMaterialLibrary:opts=>{if(fail)throw error;return createMaterialLibrary(opts);}});
 const first=sharedMaterialLibrary(options({texManifest:manifest}));await failures(first,error);
 assert.equal(texture.textures[0].disposals,1);fail=false;
 const retry=sharedMaterialLibrary(options());assert.notEqual(retry,first);
 const lib=await retry;t.after(()=>lib.dispose());await usable(lib);assert.equal(texture.textures[0].disposals,1);
});

test('NX281 all Provides exports retain their parser anchors, row choices and capacity behavior',async t=>{
 const api=await isolated(t),source=fs.readFileSync(new URL('../js/gfx/materials/shared.js',import.meta.url),'utf8');
 for(const name of ['sharedMaterialLibrary','loadMaterialInputs','landmarkRows','landmarkCapacities']){
  assert.match(source,new RegExp('export (?:async )?function '+name+'\\(','m'));assert.equal(typeof api[name],'function');
 }
 const selected=api.landmarkRows(mapping,catalog);assert.deepEqual(selected.ids,['XD5/wall_plaster_white_c']);
 assert.equal(selected.modules.nhahat['kit:stucco'],selected.modules.baotang['kit:stucco']);
 for(const profile of ['T0','T1','T2M','T2','T3'])for(const caps of [{},{astc:true}]){
  const plan=api.landmarkCapacities({profile,catalog,residency,rows:[...selected.ids,...selected.ids],caps});
  assert.equal(plan.additions.length,1);assert.deepEqual(plan.additions[0].rows,selected.ids);
  const pool=residency.profiles[profile][caps.astc?'phone':'desktop'].pools.find(p=>p.key===plan.additions[0].pool);
  assert.equal(plan.capacities[pool.key],pool.capacity+1);assert.equal(plan.rowIdentities,false);
 }
});
