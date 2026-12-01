import assert from 'node:assert/strict';
import { GRAPHICS } from './net/stubs/device.js';
import { LM } from '../js/mapdata.js';
import vm from 'node:vm';
const scenario = process.argv[2];
globalThis.location = { hostname:'localhost', href:'http://localhost/', search:'?qa=1&lmproc=off', hash: scenario === 'entry' ? '#khu=ga' : '' };
globalThis.localStorage = { getItem:() => null };
if (scenario === 'data') GRAPHICS.data = true;
const calls = [], workers = [];
const sources = [];
const nativeFetch = globalThis.fetch;
const timers = [];
const nativeTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...args) => {
  if (ms === 2000 || ms === 8000) { timers.push(ms); queueMicrotask(fn); return 0; }
  return nativeTimeout(fn, ms, ...args);
};
const gltf = () => new TextEncoder().encode(JSON.stringify({asset:{version:'2.0'},scenes:[{nodes:[]}],scene:0,nodes:[]})).buffer;
globalThis.Worker = class {
  constructor(url) { this.url = url; workers.push(this); if(scenario === 'timeout') sources.push(nativeFetch(url).then(r=>r.text())); }
  terminate() {}
  postMessage(m) {
    if (m.ping) { queueMicrotask(() => this.onmessage?.({data:{pong:1}})); return; }
    if (!m.url) return;
    calls.push(m.url);
    if (scenario === 'retry') queueMicrotask(() => this.onmessage?.({data:{id:m.id,t0:0,t1:1,error:'HTTP 503'}}));
    else if (scenario === 'stream' || scenario === 'dedup') queueMicrotask(() => this.onmessage?.({data:{id:m.id,t0:0,t1:1,buf:gltf()}}));
  }
};
const a = await import('../js/assets.js?ld=' + scenario);
if (scenario === 'center' || scenario === 'data' || scenario === 'entry') {
  const required = ['nhahat','lechan'];
  const center = scenario === 'entry' ? [577.6,148.9] : [0,0];
  const keys = { nhahat:'opera', nhatho:'cathedral', buudien:'postoffice', ga:'station_bldg' };
  for (const url of calls) {
    const name = url.split('/').pop().replace('.glb','');
    const point = LM[keys[name] || name];
    assert.ok(required.includes(name) || Math.hypot(point[0]-center[0],point[1]-center[1]) < (GRAPHICS.data ? 220 : 320), url);
    assert.equal(url.includes('assets_lite/'), process.env.HP_TIER === '1');
  }
  assert.ok(calls.some(u => u.endsWith('nhahat.glb')));
  assert.ok(calls.some(u => u.endsWith('lechan.glb')));
  if (scenario === 'entry') assert.ok(calls.some(u => u.endsWith('ga.glb')));
  const n = calls.length;
  a.registerModel({url:'assets/buudien.glb',x:3000,z:3000,place:()=>{}});
  assert.equal(calls.length,n,'far model waits for streaming');
  a.registerModel({url:'assets/nhnn.glb',x:3000,z:3000,preload:true,place:()=>{}});
  assert.ok(calls.some(u => u.endsWith('nhnn.glb')),'explicit readiness preload preserved');
} else if (scenario === 'stream') {
  let placed = 0;
  // A hinted but non-preload model: completed early fetch must still be reused.
  a.registerModel({url:'assets/nhahat.glb',x:2000,z:2000,radius:1500,place:()=>{placed++;}});
  a.initAssets(()=>{});
  await new Promise(r=>nativeTimeout(r,10));
  assert.equal(placed,0);
  a.updateAssets(0.5,{x:1900,z:1900});
  await new Promise(r=>nativeTimeout(r,40));
  assert.equal(placed,1);
  assert.equal(calls.filter(u=>u.endsWith('nhahat.glb')).length,1,'hint + streaming share a download');
  assert.equal(a.assetLoadStats()[0].state,'done');
} else if (scenario === 'dedup') {
  let placed=0;
  for(let i=0;i<2;i++)a.registerModel({url:'assets/test.glb',x:0,z:0,preload:true,place:()=>placed++});
  a.initAssets(()=>{});
  await new Promise(r=>nativeTimeout(r,40));
  assert.equal(calls.filter(u=>u.endsWith('/test.glb')).length,1);
  assert.equal(placed,2,'shared fetch does not merge placement ownership');
} else if (scenario === 'timeout') {
  const code = (await Promise.all(sources)).find(s=>s.startsWith('const q=[]'));
  assert.ok(code);
  const posted=[];
  const context=vm.createContext({AbortController,Date,Error,String,self:{postMessage:m=>posted.push(m)},setTimeout:fn=>{queueMicrotask(fn);return 1;},clearTimeout:()=>{},fetch:(url,{signal})=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(new Error('aborted'))))});
  vm.runInContext(code,context);
  context.self.onmessage({data:{id:1,url:'http://localhost/hung'}});
  context.self.onmessage({data:{id:2,url:'http://localhost/next'}});
  await new Promise(r=>nativeTimeout(r,20));
  assert.equal(posted.length,2,'timeout frees pool for queued request');
  assert.ok(posted.every(m=>m.error === 'aborted'));
  assert.equal(vm.runInContext('active',context),0);
} else if (scenario === 'crash') {
  let placed=0;
  globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>gltf()});
  a.registerModel({url:'assets/test.glb',x:0,z:0,preload:true,place:()=>{placed++;}});
  a.initAssets(()=>{});
  workers.at(-1).onerror();
  await new Promise(r=>nativeTimeout(r,50));
  assert.equal(placed,1,'worker crash retries through main-thread fetch');
  assert.equal(a.assetLoadStats()[0].state,'done');
  assert.ok(a.assetFetchLog().some(r=>r.url.endsWith('test.glb') && r.bytes>0));
} else if (scenario === 'cache') {
  const note={style:{},textContent:''};
  let shown=false;
  globalThis.localStorage={getItem:()=>'{"oldProfile":true}'};
  globalThis.caches={keys:async()=>{throw new Error('CacheStorage denied');}};
  globalThis.document={getElementById:()=>null,createElement:()=>note,querySelector:()=>({insertAdjacentElement:()=>{shown=true;}})};
  const f=await import('../js/ui/firstload.js');
  f.early();
  await new Promise(r=>nativeTimeout(r,20));
  assert.ok(shown,'stale boot profile + broken cache do not suppress notice');
  assert.match(note.textContent,/GLB/);
  assert.match(note.textContent,/MiB/,'generated sizes divide by 1024², not decimal MB');
} else if (scenario === 'boot') {
  const handlers=new Map(), click=[];
  const btn={classList:{add:()=>{},remove:()=>{}},setAttribute:()=>{},removeAttribute:()=>{},addEventListener:(name,fn)=>click.push(fn)};
  globalThis.document={getElementById:id=>id==='startBtn'?btn:null,hidden:true};
  globalThis.window={addEventListener:(name,fn)=>handlers.set(name,fn),dispatchEvent:()=>{}};
  const {createBoot}=await import('../js/boot.js');
  const b=createBoot();
  let starts=0;
  b.armStart(()=>starts++);
  click[0]();
  handlers.get('hp3d:asset-progress')({detail:{done:1,total:1,failed:0,retrying:0,bodyBytes:1}});
  assert.equal(starts,0); assert.equal(b.ready,false);
  b.finish();
  assert.equal(starts,1); assert.equal(b.ready,true);
  console.log('LD_CASE_OK',scenario,process.env.HP_TIER);
  process.exit(0); // boot's browser MessageChannel deliberately lives for the page lifetime
} else if (scenario === 'retry') {
  a.registerModel({url:'assets/test.glb',x:0,z:0,preload:true,place:()=>assert.fail('failed GLB must not be placed')});
  a.initAssets(()=>{});
  await new Promise(r=>nativeTimeout(r,40));
  const expected = process.env.HP_TIER === '1' ? 4 : 3;
  assert.equal(calls.filter(u=>u.endsWith('/test.glb')).length,expected);
  assert.deepEqual(timers,[2000,8000]);
  assert.equal(a.assetLoadStats()[0].state,'failed');
  for(let i=0;i<20;i++) a.updateAssets(0.5,{x:0,z:0});
  assert.equal(calls.filter(u=>u.endsWith('/test.glb')).length,expected,'no infinite retry after exhaustion');
  assert.equal(a.assetsBusy(),false);
}
console.log('LD_CASE_OK',scenario,process.env.HP_TIER);
