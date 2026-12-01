import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {register} from 'node:module';
import os from 'node:os';
import path from 'node:path';
import '../net/register.mjs';
import {ShaderLib} from 'three';
import {makeDocument,makeStorage,El} from '../net/dom_stub.mjs';
import {init} from '../../js/v2/registry.js';
import {initHome} from '../../js/home.js';
import {createMaterialLibrary} from '../../js/gfx/materials/library.js';

const noop=()=>{};
const catalog=JSON.parse(fs.readFileSync(new URL('../../content/gfx/materials.json',import.meta.url)));
const tables=Object.fromEntries(['houses','economy','furniture'].map(name=>[name,JSON.parse(fs.readFileSync(new URL('../../content/v2/'+name+'.json',import.meta.url)))]));
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function trackedLibrary(profile='T1'){
  const library=createMaterialLibrary({profile,catalog,capacities:8});
  const real={acquire:library.acquire,release:library.release,prepare:library.prepare,dispose:library.dispose};
  const log={acquires:[],releases:[],meshes:[],disposals:0};
  library.acquire=async ids=>{const lease=await real.acquire(ids);log.acquires.push({ids,lease});return lease;};
  library.release=lease=>{log.releases.push(lease);return real.release(lease);};
  library.prepare=mesh=>{log.meshes.push(mesh);return real.prepare(mesh);};
  library.dispose=()=>{log.disposals++;return real.dispose();};
  return {library,real,log};
}
function host({library,tier=1,controller=initHome,soloState,...extra}={}){
  const keys=['document','localStorage','sessionStorage','fetch','setInterval','clearInterval'];
  const old=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
  const doc=makeDocument();doc.head=new El('head');doc.querySelectorAll=s=>doc.body.querySelectorAll(s);
  const create=doc.createElement;
  doc.createElement=tag=>{const e=create(tag);if(tag==='canvas')e.getContext=()=>new Proxy({measureText:s=>({width:String(s).length*12}),createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(t,k)=>t[k]??noop});return e;};
  globalThis.document=doc;globalThis.localStorage=makeStorage();globalThis.sessionStorage=makeStorage();
  globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(url,'utf8'))});
  const timers=new Map();let timer=0,adapter;
  globalThis.setInterval=fn=>(timers.set(++timer,fn),timer);globalThis.clearInterval=id=>timers.delete(id);
  init({v2:{search:'?v2=1'}});
  let snapshot={owner:'me',houseId:'room',cell:'tro',layout:[],revision:0,people:[],messages:[]};
  const errors=[],audio=[];
  const game={tier,pState:{pos:{x:0,z:0}},ui:{toast:e=>errors.push(e),registerModal:noop},releaseKeys:noop,
    audio:{setInterior:v=>audio.push(v)},i1Materials:{availability:'shared',library},i1Client:{current:()=>true},
    net:{online:true,economyAccountId:()=> 'me',home:async(_path,body)=>{if(body?.action==='move')snapshot={...snapshot,cell:body.cell??snapshot.cell,people:snapshot.people.map(p=>({...p,x:body.x,z:body.z,cell:body.cell??p.cell}))};return {ok:true,data:structuredClone(snapshot)};}},
    interior:{get active(){return !!adapter;},adopt:a=>{adapter=a;},transition:async fn=>fn()},...extra};
  if(soloState){game.net={online:false};game.v2={whenV2Ready:async()=>({content:{tables}}),solo:name=>name==='wallet'?{store:{},wallet:{}}:name==='home'?{state:()=>soloState.read()}:null};}
  const home=controller(game);
  return {game,home,doc,timers,errors,audio,setRoom:r=>{snapshot={...snapshot,...r};},get adapter(){return adapter;},
    capture(){let scene;home.render({toneMapping:0,toneMappingExposure:1,getSize:v=>v.set(640,360),setRenderTarget:noop,render:s=>{scene=s;}});return scene;},
    async restore(){await home.leave();for(const k of keys)globalThis[k]=old[k];}};
}

test('NX55 real initHome binds THAT published library before the first interior draw',async()=>{
  const tracked=trackedLibrary(),h=host(tracked);
  try{
    await h.home.enter();assert.equal(h.home.active,true);assert.deepEqual(h.errors,[]);
    const scene=h.capture(),converted=[];
    scene.traverse(mesh=>{if(mesh.material?.userData?.nx54?.route==='converted')converted.push(mesh);});
    assert.ok(converted.length>0,'real controller must pass a ready port before its first draw');
    assert.equal(h.home.materialStats().reason,null);assert.equal(h.home.materialStats().profile,'T1');
    assert.ok(converted.every(mesh=>tracked.log.meshes.includes(mesh)),'converted meshes were prepared by THAT library');
    assert.deepEqual(tracked.log.acquires.map(x=>x.ids),[['flat:metal']]);
    for(const mesh of converted){
      const {poolKey,kind}=tracked.library.place('flat:metal'),source=tracked.library.material(poolKey,kind);
      assert.notEqual(mesh.material,source);assert.equal(mesh.material.userData.gfx.uniforms.gfxWet,source.userData.gfx.uniforms.gfxWet);
      const shader={vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}};
      mesh.material.onBeforeCompile(shader);assert.match(shader.fragmentShader,/gfxAlbedoLin = vGfxTint/);
    }
    await h.home.leave();assert.equal(tracked.log.releases.length,1);assert.equal(tracked.log.disposals,0);
  }finally{await h.restore();tracked.real.dispose();}
});

for(const reason of ['materials_disabled','gfx_profile_unavailable','unavailable','no_session','profile_tier_mismatch','adapter_failed'])test('NX55 real controller optional/local: '+reason,async()=>{
  const tracked=trackedLibrary(),h=host(tracked);
  if(['materials_disabled','gfx_profile_unavailable','unavailable'].includes(reason))h.game.i1Materials={availability:reason,library:tracked.library};
  if(reason==='no_session')h.game.i1Client={current:()=>false};
  if(reason==='profile_tier_mismatch')h.game.tier=3;
  if(reason==='adapter_failed')tracked.library.acquire=async()=>{throw Error('optional acquire rejected');};
  try{
    await h.home.enter();assert.equal(h.home.active,true);assert.deepEqual(h.errors,[]);
    assert.equal(h.home.materialStats().reason,reason);assert.equal(h.home.materialStats().availability,'local');
    assert.equal(h.home.materialStats().converted,0);assert.ok(h.home.materialStats().local>0);
    h.capture().traverse(m=>assert.equal(m.material?.userData?.nx54,undefined));
  }finally{await h.restore();assert.equal(tracked.log.disposals,0);tracked.real.dispose();}
});

test('NX55 missing owner/disposed snapshot stays local; next entry retries, T2M matches tier 2',async()=>{
  const tracked=trackedLibrary('T2M'),h=host({...tracked,tier:2});
  try{
    delete h.game.i1Materials;await h.home.enter();assert.equal(h.home.materialStats().reason,'unavailable');await h.home.leave();
    h.game.i1Materials={availability:'shared',library:tracked.library,snapshot:()=>({profile:'T2M',disposed:true})};
    await h.home.enter();assert.equal(h.home.materialStats().reason,'unavailable');assert.equal(tracked.log.acquires.length,0);await h.home.leave();
    h.game.i1Materials={availability:'shared',library:tracked.library,snapshot:()=>({profile:'T2M',disposed:false})};
    await h.home.enter();assert.equal(h.home.materialStats().availability,'shared');assert.equal(h.home.materialStats().profile,'T2M');assert.ok(h.home.materialStats().converted>0);
  }finally{await h.restore();tracked.real.dispose();}
});

test('NX55 rejected ready and invalid snapshot profile are optional',async()=>{
  for(const kind of ['ready','profile']){
    const tracked=trackedLibrary(),h=host(tracked);
    if(kind==='ready')tracked.library.ready=Promise.reject(Error('ready rejected'));
    else h.game.i1Materials.snapshot=()=>({profile:'T3',disposed:false});
    try{await h.home.enter();assert.equal(h.home.active,true);assert.equal(h.home.materialStats().reason,kind==='ready'?'adapter_failed':'profile_tier_mismatch');assert.deepEqual(h.errors,[]);}
    finally{await h.restore();tracked.real.dispose();}
  }
});

test('NX55 late acquire after leave releases once, never mounts or touches a newer entry',async()=>{
  const tracked=trackedLibrary(),h=host(tracked),gate=deferred(),started=deferred();
  const acquire=tracked.library.acquire;
  tracked.library.acquire=async ids=>{started.resolve();await gate.promise;return acquire(ids);};
  try{
    const entering=h.home.enter();await started.promise;assert.equal(h.home.active,false);await h.home.leave();
    tracked.library.acquire=acquire;await h.home.enter();const current=h.capture();assert.ok(h.home.materialStats().converted>0);
    gate.resolve();await entering;assert.equal(h.home.active,true);assert.equal(h.capture(),current);
    assert.equal(tracked.log.acquires.length,2);assert.equal(tracked.log.releases.length,1);
    await h.home.leave();await h.home.leave();assert.equal(tracked.log.releases.length,2);assert.equal(tracked.log.disposals,0);
  }finally{gate.resolve();await h.restore();tracked.real.dispose();}
});

test('NX55 rejection after leave stays silent and cannot mount',async()=>{
  const tracked=trackedLibrary(),h=host(tracked),gate=deferred(),started=deferred();
  tracked.library.acquire=async()=>{started.resolve();return gate.promise;};
  try{const entering=h.home.enter();await started.promise;await h.home.leave();gate.reject(Error('late failure'));await entering;assert.equal(h.home.active,false);assert.deepEqual(h.errors,[]);assert.equal(h.doc.body.querySelectorAll('.homeRoom').length,0);}
  finally{await h.restore();tracked.real.dispose();}
});

test('NX55 leave before library ready never acquires; an active fade error releases meshes before its lease',async()=>{
  const tracked=trackedLibrary(),h=host(tracked),ready=tracked.library.ready,gate=deferred(),started=deferred();
  Object.defineProperty(tracked.library,'ready',{configurable:true,get(){started.resolve();return gate.promise;}});
  try{
    const entering=h.home.enter();await started.promise;await h.home.leave();gate.resolve();await entering;
    assert.equal(h.home.active,false);assert.equal(tracked.log.acquires.length,0);
    Object.defineProperty(tracked.library,'ready',{configurable:true,writable:true,value:ready});
    const events=[],prepare=tracked.library.prepare,release=tracked.library.release;
    tracked.library.prepare=mesh=>{mesh.material.addEventListener('dispose',()=>events.push('mesh'));return prepare(mesh);};
    tracked.library.release=lease=>{events.push('lease');return release(lease);};
    h.game.interior.transition=async mount=>{mount();throw Error('fade rejected after mounting');};
    await h.home.enter();assert.equal(h.home.active,false);assert.ok(events.indexOf('mesh')>=0);assert.equal(events.at(-1),'lease');
    assert.equal(h.doc.body.querySelectorAll('.homeRoom').length,0);assert.equal(tracked.log.releases.length,1);assert.equal(tracked.log.disposals,0);
    await h.home.leave();assert.equal(tracked.log.releases.length,1);
  }finally{gate.resolve();await h.restore();tracked.real.dispose();}
});

register('./fixtures/nx55/imports.mjs',import.meta.url);
for(const mode of ['look-pending','adapter-pending','client-pending','look-rejected','adapter-rejected'])test('NX55 real optional import: '+mode,async()=>{
  const controller=(await import('../../js/home.js?nx55='+mode)).initHome;
  const tracked=trackedLibrary(),h=host({...tracked,controller}),gate=deferred(),requested=deferred();
  globalThis.__nx55ImportGate=gate.promise;globalThis.__nx55ImportRequested=requested.resolve;
  try{
    const entering=h.home.enter();await requested.promise;assert.equal(h.home.active,false);
    if(mode.endsWith('rejected')){gate.reject(Error('optional import rejected'));await entering;assert.equal(h.home.active,true);assert.equal(h.home.materialStats().reason,'adapter_failed');}
    else{await h.home.leave();gate.resolve();await entering;assert.equal(h.home.active,false);assert.equal(tracked.log.acquires.length,0);}
    assert.deepEqual(h.errors,[]);
  }finally{gate.resolve();delete globalThis.__nx55ImportGate;delete globalThis.__nx55ImportRequested;await h.restore();tracked.real.dispose();}
});

test('NX55 pending real Home client import/readiness and stale online room never publish',async()=>{
  for(const stage of ['client','room']){
    const tracked=trackedLibrary(),h=host(tracked),gate=deferred(),started=deferred();
    if(stage==='client')h.game.v2={whenV2Ready:async()=>{started.resolve();await gate.promise;return {content:{tables}};}};
    else h.game.net.home=async(_path,body)=>{if(body.action==='join'){started.resolve();await gate.promise;}return {ok:true,data:{owner:'me',houseId:'room',cell:'tro',layout:[],people:[],messages:[]}};};
    try{const entering=h.home.enter();await started.promise;await h.home.leave();gate.resolve();await entering;assert.equal(h.home.active,false);assert.equal(h.doc.body.querySelectorAll('.homeRoom').length,0);assert.equal(tracked.log.releases.length,tracked.log.acquires.length);}
    finally{gate.resolve();await h.restore();tracked.real.dispose();}
  }
});

test('NX55 stale solo state and competing refresh/house results cannot overwrite a newer room',async()=>{
  const tracked=trackedLibrary(),baseState={activeHome:{houseId:'room',layout:[],revision:0}},soloState={read:async()=>baseState},h=host({...tracked,soloState});
  try{
    const gate=deferred(),started=deferred();soloState.read=async()=>{started.resolve();return gate.promise;};
    const entering=h.home.enter();await started.promise;await h.home.leave();soloState.read=async()=>baseState;await h.home.enter();const scene=h.capture();
    gate.resolve({activeHome:{houseId:'townhouse',layout:[],revision:0}});await entering;assert.equal(h.home.snapshot.houseId,'room');assert.equal(h.capture(),scene);
    const older=deferred(),newer=deferred();let read=0;soloState.read=()=>++read===1?older.promise:newer.promise;
    const first=h.home.refreshV2();await flush();const second=h.home.refreshV2();await flush();
    newer.resolve({activeHome:{houseId:'apartment',layout:[],revision:0}});await second;older.resolve({activeHome:{houseId:'townhouse',layout:[],revision:0}});await first;
    assert.equal(h.home.snapshot.houseId,'apartment');assert.equal(tracked.log.acquires.length,2);assert.equal(tracked.log.releases.length,1);
    const late=deferred();soloState.read=()=>late.promise;const refresh=h.home.refreshV2();await flush();await h.home.leave();
    late.resolve(baseState);await refresh;assert.equal(h.home.active,false);assert.equal(h.home.materialStats().converted,0);
  }finally{await h.restore();tracked.real.dispose();}
});

test('NX55 mount and replacement constructor failures rebuild once locally',async()=>{
  for(const replacement of [false,true]){
    const tracked=trackedLibrary(),soloState={read:async()=>({activeHome:{houseId:'room',layout:[],revision:0}})},h=host({...tracked,soloState});
    const prepare=tracked.library.prepare;let attempts=0;
    try{
      if(replacement)await h.home.enter();
      tracked.library.prepare=()=>{attempts++;throw Error('bind failed during construction');};
      if(replacement){soloState.read=async()=>({activeHome:{houseId:'apartment',layout:[],revision:0}});await h.home.refreshV2();}else await h.home.enter();
      assert.equal(h.home.active,true);assert.deepEqual(h.errors,[]);assert.equal(attempts,1);
      assert.equal(h.home.materialStats().reason,'bind_failed');assert.equal(h.home.materialStats().converted,0);assert.ok(h.home.materialStats().byReason.bind_failed>0);
      h.capture();assert.equal(attempts,1);assert.equal(tracked.log.releases.length,1);
    }finally{tracked.library.prepare=prepare;await h.restore();tracked.real.dispose();}
  }
});

test('NX55 fade leave/catch retires entry look without disposing a newer mounted view',async()=>{
  for(const reject of [false,true]){
    const tracked=trackedLibrary(),h=host(tracked),gate=deferred(),started=deferred();
    h.game.interior.transition=async mount=>{assert.equal(h.audio.at(-1),true);started.resolve();await gate.promise;if(reject)throw Error('stale fade');mount();};
    try{const entering=h.home.enter();await started.promise;await h.home.leave();h.game.interior.transition=async f=>f();await h.home.enter();const scene=h.capture();gate.resolve();await entering;assert.equal(h.capture(),scene);assert.equal(h.home.active,true);assert.deepEqual(h.errors,[]);assert.equal(tracked.log.releases.length,1);}
    finally{gate.resolve();await h.restore();tracked.real.dispose();}
  }
});

test('NX55 I1 cleanup leaves Home borrowing; levels/live stats/re-entry x3 preserve sibling lease and warmed keys',async()=>{
  const tracked=trackedLibrary(),h=host(tracked);await tracked.library.ready;
  const siblingId=catalog.materials.find(r=>r.renderClass!=='decal'&&r.renderClass!=='cut').uid;
  const sibling=await tracked.library.acquire([siblingId]),place=tracked.library.place(siblingId);
  const baseline=tracked.library.stats(),programs=[];
  h.setRoom({houseId:'townhouse',cell:'nhapho_t1',people:[{account_id:'me',x:0,z:0,cell:'nhapho_t1'}]});
  try{
    for(let cycle=0;cycle<3;cycle++){
      await h.home.enter();assert.ok(h.home.materialStats().converted>0);
      delete h.game.i1Materials;h.game.i1Client={current:()=>false,signal:AbortSignal.abort()};
      assert.ok(h.home.materialStats().converted>0);assert.equal(h.home.materialStats().availability,'shared');h.capture();
      h.setRoom({cell:'nhapho_t2'});await [...h.timers.values()][0]();h.capture();assert.ok(h.home.materialStats().converted>0);
      assert.equal(h.home.materialStats().port.bindings,h.home.materialStats().bindings);
      assert.equal(tracked.log.acquires.length,cycle+2,'same port across levels');
      programs.push(tracked.library.programKeys());await h.home.leave();await h.home.leave();
      assert.deepEqual(tracked.library.place(siblingId),place);assert.deepEqual(tracked.library.stats(),baseline);assert.equal(tracked.log.disposals,0);
      h.game.i1Materials={availability:'shared',library:tracked.library};h.game.i1Client={current:()=>true};
    }
    assert.deepEqual(programs[2],programs[0]);assert.equal(tracked.log.releases.length,3);
  }finally{await h.restore();tracked.library.release(sibling);tracked.real.dispose();}
});

test('NX55 non-v2 controller never reads the published owner or imports its look',async()=>{
  const h=host();init({v2:{search:'?v2=0'}});
  Object.defineProperty(h.game,'i1Materials',{get(){throw Error('legacy touched materials');}});
  try{await h.home.enter();assert.equal(h.home.active,true);assert.deepEqual(h.errors,[]);assert.ok(h.capture());}
  finally{await h.restore();}
});

test('NX55 raw GPU analysis counts exposed night/rain mask pixels and retains their actual differences',async()=>{
  const {compareCapture}=await import('./fixtures/nx55/analyze.mjs'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'nx55-mask-'));
  try{
    fs.writeFileSync(path.join(dir,'a.rgba'),Buffer.from([10,20,30,255,90,90,90,255]));
    fs.writeFileSync(path.join(dir,'b.rgba'),Buffer.from([11,22,33,255,0,0,0,255]));
    fs.writeFileSync(path.join(dir,'mask.rgba'),Buffer.from([148,148,148,255,0,0,0,255]));
    const a={image:{width:2,height:1,rgba:'a.rgba'},mask:{rgba:'mask.rgba'}},b={image:{width:2,height:1,rgba:'b.rgba'}};
    const result=compareCapture(dir,a,b,{write:false});assert.equal(result.pixels,1);assert.equal(result.meanAbs,2);assert.equal(result.max,3);assert.equal(result.changed,1);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
