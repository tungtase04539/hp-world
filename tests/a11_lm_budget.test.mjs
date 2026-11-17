import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createIdleScheduler, createLandmarkWorker, buildNearestFirst, cacheKey, openGeometryCache, validGeometryPacket, landmarkFadeAt, publishLandmark, hydrateGeometry, landmarkFontFaces, sourceHash, CACHE_DB } from '../js/lm/idle_build.js';
import * as THREE from '../lib/three.module.js';
import { cvh2Enabled } from '../js/lm/cvh2_flag.js';
import { LM_MODULES, LM_REPLACES, LM_BUDGETS, LM_TOTAL_BUDGETS } from '../js/lm/registry.js';
import { LM } from '../js/mapdata.js';
import { LM_CENTROID } from '../js/landmark_polys.js';
import { SPAWNS } from '../js/shared/spawns.js';
import { TARGETS, siteCentroid } from '../js/lm/index.js';
const root=fileURLToPath(new URL('..',import.meta.url));
const names=Object.keys(LM_MODULES).filter(n=>LM_MODULES[n]);
const baseNames=['baotang','dennghe','dentamky','dinhhk','lechan','quanhoa','thptnq','trienlam','nhatho','buudien','ga','chuahang','nhnn','nhahat','ubnd','rap78','thcsnq','thcstp','bvviettiep','svd_lachtray','nhaken','hoanbien',...(cvh2Enabled()?['viettiep','cvhkhu']:[]),'gear_kiosk'];
const keys={baotang:'museum',buudien:'postoffice',nhatho:'cathedral',ga:'station_bldg',nhahat:'opera'};
const entries=names.map(name=>({name,center:LM_CENTROID[keys[name]||name]||LM[keys[name]||name]||(name==='svd_lachtray'?[727.33,627.805]:['hoanbien','cvhkhu','gear_kiosk'].includes(name)?siteCentroid(TARGETS[name].site):null)}));

test('A11: real builders pass both hard totals, per-module limits and actual draw-call limits',()=>{
  assert.deepEqual(LM_TOTAL_BUDGETS,{3:340000,1:142000},'NHAKEN2G owner option A; HVT remains separate');
  assert.deepEqual(LM_BUDGETS.viettiep,cvh2Enabled()?{3:9000,1:3500,calls:6}:undefined);
  assert.deepEqual(LM_BUDGETS.cvhkhu,cvh2Enabled()?{3:18000,1:6500,calls:6}:undefined);
  const dir=mkdtempSync(path.join(tmpdir(),'a11-budget-'));
  try{
    const out=path.join(dir,'report.json'),r=spawnSync(process.execPath,['tools/lm_check.mjs','--json',out],{cwd:root,encoding:'utf8',timeout:120000,maxBuffer:4*1024*1024});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
    const report=JSON.parse(readFileSync(out,'utf8'));assert.equal(report.tiers.length,2);
    for(const t of report.tiers){assert.equal(t.ok,true);assert.deepEqual(Object.keys(t.modules).sort(),names.slice().sort());
      assert.equal(t.limit,LM_TOTAL_BUDGETS[t.tier],'checker uses the registry total cap');
      assert.ok(t.total<=LM_TOTAL_BUDGETS[t.tier]);assert.ok(t.hvt.tris>0);assert.equal(t.hvt.countedInLandmarks,false);
      assert.equal(t.total,Object.values(t.modules).reduce((n,m)=>n+m.tris,0));
      for(const [name,b] of Object.entries(LM_BUDGETS)){const m=t.modules[name];assert.ok(m.geometryTris<=b[t.tier],name);assert.ok(m.calls<=b.calls,name);}
      assert.equal(t.modules.nhnn.calls,5);assert.equal(t.modules.nhnn.nan,0);
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test('A11: recorded base audit is rejected by the same hard limits (base 3df64070 supplied as 397b04b)',()=>{
  // Captured by the unchanged base checker before edits; the report also runs
  // today's checker against an extracted base tree. These are NOT target values.
  const before={3:{nhnn:68359,thptnq:41525,quanhoa:28420,nhahat:22646,total:423869},1:{nhnn:21779,thptnq:16675,quanhoa:13046,nhahat:15098,total:170956}};
  for(const tier of [3,1]){
    for(const name of ['nhnn','thptnq','quanhoa'])assert.ok(before[tier][name]>LM_BUDGETS[name][tier]);
    assert.ok(before[tier].total>LM_TOTAL_BUDGETS[tier]);
  }
  assert.ok(before[1].nhahat>LM_BUDGETS.nhahat[1]);
});

function fakeClock(fallback=false){
  let time=0;const callbacks=[],slices=[];
  const scheduler=createIdleScheduler({now:()=>time,maxStepMs:1.5,
    requestIdle:fallback?null:callback=>callbacks.push(()=>{const start=time;callback({timeRemaining:()=>8-(time-start),didTimeout:false});}),
    timer:callback=>callbacks.push(callback),onSlice:s=>slices.push(s)});
  return {scheduler,slices,callbacks,tick(n){time+=n;},async until(predicate){
    for(let i=0;i<20000&&!predicate();i++){const callback=callbacks.shift();if(callback)callback();await Promise.resolve();}
    assert.ok(predicate(),'fake scheduler did not finish');
  }};
}
for(const [spawn,want] of [[{x:15,z:80},['quanhoa','nhahat']],[SPAWNS.find(s=>s.id==='buudien'),['buudien','ubnd']],[SPAWNS.find(s=>s.id==='ga'),['ga','nhaken']]]){
  test(`A11: two nearest before ready at (${spawn.x},${spawn.z}); final set equals base`,async()=>{
    const clock=fakeClock(),started=[],published=[];let release,scheduled;
    const ready=new Promise(r=>{release=r;});
    const boot=buildNearestFirst(entries,spawn,{ready,build:async(e,initial)=>{
      started.push(e.name);
      // Worker tessellation is outside this clock. Only bounded publication
      // units (buffers/textures) consume the fake main-thread time.
      await clock.scheduler.run((function*(){for(let n=0;n<19;n++){clock.tick(.7+(n%2)*.4);yield;}published.push([e.name,initial]);})());
    },idle:async fn=>{await clock.scheduler.run((function*(){clock.tick(.4);yield;})());return fn();}}).then(r=>{scheduled=r;});
    await clock.until(()=>!!scheduled);await boot;
    assert.deepEqual(started,want);assert.deepEqual(scheduled.initial,want);assert.equal(published.length,2);
    release();let done=false;scheduled.done.then(()=>{done=true;});await clock.until(()=>done);await scheduled.done;
    assert.deepEqual([...new Set(published.map(([name])=>name))].sort(),baseNames.slice().sort());
    assert.equal(published.length,names.length);assert.ok(published.slice(2).every(([,initial])=>!initial));
    assert.ok(clock.slices.length>2);assert.ok(clock.slices.every(s=>s.duration<=8),JSON.stringify(clock.slices));
  });
}

test('A11: timeout fallback is also bounded; a long job spans slices',async()=>{
  const clock=fakeClock(true);let done=false;
  const task=clock.scheduler.run((function*(){for(let n=0;n<120;n++){clock.tick(1.25);yield;}return 'complete';})()).then(v=>{assert.equal(v,'complete');done=true;});
  await clock.until(()=>done);await task;assert.ok(clock.slices.length>=20);assert.ok(clock.slices.every(s=>s.duration<=8));
});

test('A11: starvation timeout still yields at 8 ms, never executes a whole module as one step',async()=>{
  let time=0,callback,done=false;const spans=[];
  const scheduler=createIdleScheduler({now:()=>time,maxStepMs:2,requestIdle:fn=>{callback=fn;},onSlice:s=>spans.push(s.duration)});
  const promise=scheduler.run((function*(){for(let i=0;i<11;i++){time+=2;yield;}})()).then(()=>{done=true;});
  while(!done){if(callback){const fn=callback;callback=null;fn({didTimeout:true,timeRemaining:()=>0});}await Promise.resolve();}
  await promise;assert.ok(spans.length>=3);assert.ok(spans.every(n=>n<=8));
});

test('A11: cache hash includes actual module source, TIER and placement context',async()=>{
  const source=readFileSync(new URL('../js/lm/nhnn.js',import.meta.url),'utf8');
  const key=await cacheKey(source,1,'{"fit":1}');
  assert.equal(key,await cacheKey(source,1,'{"fit":1}'));
  assert.notEqual(key,await cacheKey(source+'\n// edited source',1,'{"fit":1}'));
  assert.notEqual(key,await cacheKey(source,3,'{"fit":1}'));
  assert.notEqual(key,await cacheKey(source,1,'{"fit":2}'));
});

function fakeIDB(){
  const stores=new Map();let opened=false,failGet=false,failPut=false;
  const api={name:null,setFailure(kind,value){if(kind==='get')failGet=value;else failPut=value;},open(name){api.name=name;const r={};queueMicrotask(()=>{
    const db={get objectStoreNames(){return [...stores.keys()];},createObjectStore:n=>stores.set(n,new Map()),deleteObjectStore:n=>stores.delete(n),close(){},transaction(){
      const tx={pending:0,error:null,objectStore(n){return {
        get:k=>op(()=>{if(failGet)throw new Error('read denied');return structuredClone(stores.get(n).get(k));}),
        put:(v,k)=>op(()=>{if(failPut)throw new Error('quota');stores.get(n).set(k,structuredClone(v));}),clear:()=>op(()=>stores.get(n).clear()),
      };}};
      function op(fn){const req={};tx.pending++;queueMicrotask(()=>{try{req.result=fn();req.onsuccess?.();}catch(e){req.error=tx.error=e;req.onerror?.();tx.onabort?.();}finally{tx.pending--;queueMicrotask(()=>{if(!tx.pending&&!tx.error)tx.oncomplete?.();});}});return req;}
      return tx;
    }};
    r.result=db;if(!opened){opened=true;r.onupgradeneeded?.();}r.onsuccess?.();
  });return r;}};return api;
}
const packet=()=>({name:'fixture',tris:1,plan:{info:{},solids:[],colliders:[],plants:[]},materials:[{id:0,key:'fixture',json:{type:'MeshLambertMaterial'},textures:{}}],buffers:[{material:0,frame:{ox:0,oz:0,th:0,y0:0},p:new Float32Array([0,0,0,1,0,0,0,1,0]),n:new Float32Array([0,0,1,0,0,1,0,0,1]),c:new Float32Array(9).fill(1),u:new Float32Array([0,0,1,0,0,1]),i:new Uint16Array([0,1,2]),sphere:[.5,.5,0,1]}]});

test('A11: IndexedDB round trip, mismatch clear, corruption and storage failures fall back',async()=>{
  const idb=fakeIDB(),a=await openGeometryCache('source-A',idb);assert.equal(idb.name,CACHE_DB);
  assert.equal(a.stats.cleared,true);assert.equal(await a.put('module-1',packet()),true);
  assert.equal(validGeometryPacket(await a.get('module-1')),true);
  const same=await openGeometryCache('source-A',idb);assert.equal(same.stats.cleared,false);assert.ok(await same.get('module-1'));
  const b=await openGeometryCache('source-B',idb);assert.equal(b.stats.cleared,true);assert.equal(await b.get('module-1'),null);
  assert.equal(await b.put('broken',{buffers:[]}),true);assert.equal(await b.get('broken'),null);
  idb.setFailure('get',true);assert.equal(await b.get('module-1'),null);idb.setFailure('get',false);
  idb.setFailure('put',true);assert.equal(await b.put('module-1',packet()),false);assert.ok(b.stats.errors>=2);
  const unavailable=await openGeometryCache('x',null);assert.equal(await unavailable.get('x'),null);assert.equal(await unavailable.put('x',packet()),false);
});

test('A11: station retains its canvas and lite uses 1024 by 128; replacement GLBs are unchanged',()=>{
  const r=spawnSync(process.execPath,['--import','./tests/net/register.mjs','--input-type=module','-e',"import * as T from './lib/three.module.js'; import {signMat} from './js/lm/ga.js'; const a=signMat(T),b=signMat(T);console.log(JSON.stringify([a===b,a.map.image.width,a.map.image.height]));"],{cwd:root,env:{...process.env,HP_TIER:'1'},encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);assert.deepEqual(JSON.parse(r.stdout.trim()),[true,1024,128]);
  assert.deepEqual(LM_REPLACES,{nhatho:'assets/nhatho.glb',buudien:'assets/buudien.glb',ga:'assets/ga.glb',chuahang:'assets/chuahang.glb',nhnn:'assets/nhnn.glb',nhahat:'assets/nhahat.glb'});
});

test('A11: visible late geometry fades with the design easing and restores shared materials',()=>{
  const previousHp=globalThis.__hp,previousDocument=globalThis.document;
  try {
    const camera=new THREE.PerspectiveCamera(60,1,.1,100);camera.position.z=5;
    globalThis.__hp={camera,THREE};globalThis.document={getElementById:()=>({classList:{contains:()=>true}})};
    for(const reduced of [false,true]){
      const scene=new THREE.Scene(),material=new THREE.MeshStandardMaterial({color:0xcccccc}),geometry=new THREE.BoxGeometry(1,1,1);
      const meshes=[new THREE.Mesh(geometry,material),new THREE.Mesh(geometry,material)],frames=[];let disposed=0;
      meshes[1].userData.farHide={x:0,z:0,r:20};const world={farHideList:[]};
      publishLandmark(scene,meshes,world,{late:true,reduced,raf:f=>frames.push(f)});
      const fade=meshes[0].material;fade.addEventListener('dispose',()=>disposed++);
      assert.notEqual(fade,material);assert.equal(meshes[1].material,fade);assert.equal(fade.opacity,0);
      assert.equal(fade.depthWrite,true,'merged rear walls must not overpaint facade cards during the fade');
      assert.equal(scene.children.length,2);assert.equal(world.farHideList.length,1);
      frames.shift()(0);frames.shift()((reduced?120:220)/2);
      assert.ok(Math.abs(fade.opacity-landmarkFadeAt(.5))<1e-6);assert.equal(material.opacity,1);
      frames.shift()(reduced?120:220);
      assert.equal(meshes[0].material,material);assert.equal(meshes[1].material,material);assert.equal(disposed,1);assert.equal(frames.length,0);
      assert.equal(meshes[0].matrixAutoUpdate,false);geometry.dispose();material.dispose();
    }
  }finally{globalThis.__hp=previousHp;globalThis.document=previousDocument;}
});

test('A11: malformed cached attributes and indices are rejected before hydration',()=>{
  for(const mutate of [p=>p.buffers[0].p[0]=NaN,p=>p.buffers[0].i[2]=99,p=>p.buffers[0].u=new Float32Array(1),p=>p.buffers[0].sphere[3]=-1,p=>p.buffers[0].material=9,p=>p.plan.solids=[{ring:[[0,NaN]],h:1}],p=>p.tris=2,p=>p.buffers=[]]){
    const p=packet();mutate(p);assert.equal(validGeometryPacket(p),false);
  }
});

test('A11: a browser that denies worker creation can use the local fallback',()=>{
  const worker=globalThis.Worker,canvas=globalThis.OffscreenCanvas;
  try{globalThis.OffscreenCanvas=function(){};globalThis.Worker=class{constructor(){throw new Error('worker denied');}};assert.equal(createLandmarkWorker([],1),null);}
  finally{globalThis.Worker=worker;globalThis.OffscreenCanvas=canvas;}
});

test('A11: a large atlas is restored byte-for-byte through bounded pixel copies',()=>{
  const document=globalThis.document,ImageData=globalThis.ImageData,width=1024,height=1001;
  const source=Uint8ClampedArray.from({length:width*height*4},(_,i)=>(i*17+Math.floor(i/(width*4)))%256),destination=new Uint8ClampedArray(source.length),copies=[];
  const canvas={width:0,height:0,getContext:()=>({putImageData(image,x,y){assert.equal(x,0);copies.push(image.data.length);destination.set(image.data,y*width*4);}})};
  try {
    globalThis.document={createElement:()=>canvas};globalThis.ImageData=class{constructor(data,w,h){this.data=data;this.width=w;this.height=h;}};
    const p=packet();p.materials[0].textures.map={pixels:source,width,height,props:{flipY:true,colorSpace:THREE.SRGBColorSpace},repeat:[1,1],offset:[0,0],center:[0,0]};
    const iterator=hydrateGeometry(p,THREE,new Map(),{facadeMats:[]});let step,yields=0;do{step=iterator.next();yields++;}while(!step.done);
    assert.ok(copies.length>1);assert.ok(copies.every(n=>n<=65536));assert.ok(yields>copies.length);assert.deepEqual(destination,source);
    assert.equal(step.value[0].material.map.image,canvas);assert.equal(canvas.width,width);assert.equal(canvas.height,height);
    step.value[0].geometry.dispose();step.value[0].material.map.dispose();step.value[0].material.dispose();
  }finally{globalThis.document=document;globalThis.ImageData=ImageData;}
});

test('A11: worker uses the real Vietnamese font subsets and hashes their bytes',async()=>{
  const css=readFileSync(new URL('../css/ui3/fonts.css',import.meta.url),'utf8');
  const faces=landmarkFontFaces(css,'https://example.test/game/css/ui3/fonts.css');
  assert.equal(faces.length,3);assert.ok(faces.every(f=>f.family==='Be Vietnam Pro'&&f.descriptors.weight==='700'&&f.descriptors.unicodeRange.startsWith('U+')));
  assert.deepEqual(faces.map(f=>f.url.split('/').at(-1)),['be-vietnam-pro-vietnamese-700-normal.woff2?v=2','be-vietnam-pro-latin-ext-700-normal.woff2?v=2','be-vietnam-pro-latin-700-normal.woff2?v=2']);
  assert.ok(faces.every(f=>f.url.startsWith('https://example.test/game/assets/fonts/')));
  assert.notEqual(await sourceHash(new Uint8Array([1,2,3])),await sourceHash(new Uint8Array([1,2,4])));
});

test('A11: transferred bitmaps bypass UI canvas copies and release duplicate/disposed images',()=>{
  const previous=globalThis.document;let closed=0;
  const bitmap=()=>({width:16,height:16,close(){closed++;}}),make=()=>{
    const p=packet();p.materials[0].textures.map={bitmap:bitmap(),width:16,height:16,props:{flipY:true,colorSpace:THREE.SRGBColorSpace},repeat:[1,1],offset:[0,0],center:[0,0]};return p;
  };
  const finish=it=>{let r;do{r=it.next();}while(!r.done);return r.value;};
  try{
    globalThis.document={createElement(){throw new Error('bitmap path must not allocate a UI canvas');}};
    const cache=new Map(),a=make(),meshes=finish(hydrateGeometry(a,THREE,cache,{facadeMats:[]}));
    assert.equal(meshes[0].material.map.image,a.materials[0].textures.map.bitmap);assert.equal(closed,0);
    const second=finish(hydrateGeometry(make(),THREE,cache,{facadeMats:[]}));assert.equal(second[0].material,meshes[0].material);assert.equal(closed,1);
    meshes[0].material.map.dispose();assert.equal(closed,2);meshes[0].material.dispose();for(const m of [...meshes,...second])m.geometry.dispose();
  }finally{globalThis.document=previous;}
});
