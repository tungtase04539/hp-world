import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseBench, readInterruption, writeHeartbeat, clearHeartbeat, withBenchFps, makeBenchResult } from '../js/gfx/bench.js';
import { BENCH_SCHEMA_VERSION, validateBench } from '../js/gfx/bench_schema.js';
import { resolveRoute } from '../js/gfx/bench_route.js';
import { LM, STREETS, ROADS_DT } from '../js/mapdata.js';
import { isTeleportHitch } from '../js/gfx/bench.js';
import { gpuStatusText } from '../js/gfx/perf_hud.js';
test('X0b HUD distinguishes an absent GPU timer from an available timer awaiting a sample',()=>{
  assert.match(gpuStatusText({gpuTimer:'none',gpuP95:null}),/thiếu timer/);
  assert.match(gpuStatusText({gpuTimer:'webgl2',gpuP95:null}),/chờ mẫu/);
  assert.equal(gpuStatusText({gpuTimer:'webgl2',gpuP95:0}),'GPU p95: 0.0 ms');
});
test('X0b teleport hitch excludes slow frames and intervals crossing the settle boundary',()=>{
  const teleport=10000;
  assert.equal(isTeleportHitch({at:16000,cpuFrameMs:5000,frameMs:1000},teleport),true);
  assert.equal(isTeleportHitch({at:18000,cpuFrameMs:100,frameMs:7000},teleport),true);
  assert.equal(isTeleportHitch({at:19000,cpuFrameMs:5,frameMs:1000},teleport),false);
});
test('X0b bench URL forms and QA override ranges',()=>{
  assert.equal(parseBench('?bench=1').dwell,90/16);assert.equal(parseBench('?bench=soak').minutes,15);
  assert.deepEqual(parseBench('?bench=C1,C3&benchdwell=4&benchfps=60').scenes,['C1','C3']);assert.equal(parseBench('?bench=soak&soakmin=2').minutes,2);
  assert.equal(parseBench(''),null);assert.throws(()=>parseBench('?bench=C9'));assert.throws(()=>parseBench('?bench=1&benchdwell=-1'));
});
test('X0b result schema accepts generated sample and rejects six malformed results',()=>{
  const r=makeBenchResult({tier:1,gpu:'test',profile:'T1',profileSource:'provisional-tier',gpuTimer:'none'});assert.equal(BENCH_SCHEMA_VERSION,1);assert.deepEqual(validateBench(r),{ok:true,errors:[]});
  for(const change of [x=>x.schema=2,x=>delete x.device,x=>x.device.tier=9,x=>x.survived='yes',x=>x.device.gpuMs=2,x=>x.scenes='bad']){const x=structuredClone(r);change(x);assert.equal(validateBench(x).ok,false);}
});
test('X0b soak interruption survives storage failure safely',()=>{
  const m=new Map(),s={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};writeHeartbeat(s,{startedAt:1,lastBeatAt:2,minute:3,'url-mode':'soak'});assert.deepEqual(readInterruption(s),{minute:3,lastBeatAt:2});clearHeartbeat(s);assert.equal(readInterruption(s),null);
  const bad={getItem(){throw Error();},setItem(){throw Error();},removeItem(){throw Error();}};assert.equal(readInterruption(bad),null);writeHeartbeat(bad,{});clearHeartbeat(bad);
});
test('X0b benchfps changes only the event, restores on error, respects battery',async()=>{
  const graphics={fps:'auto',battery:false},events=[];const send=x=>{events.push({...x});Object.assign(graphics,x);};
  await assert.rejects(withBenchFps(graphics,60,send,async()=>{assert.equal(graphics.fps,'60');throw Error('abort');}));assert.equal(graphics.fps,'auto');assert.equal(events.length,2);
  graphics.battery=true;await withBenchFps(graphics,60,send,async()=>assert.equal(graphics.fps,'auto'));assert.equal(events.length,2);
});
test('X0b all map anchors and sixteen cameras resolve without generated edits',()=>{
  const route=resolveRoute({LM,STREETS,ROADS_DT});assert.equal(route.length,8);for(const s of route){assert.ok(s.anchor);for(const c of [s.cameras.walk,s.cameras.high])for(const k of ['x','z','yaw','height'])assert.ok(Number.isFinite(c[k]),`${s.id}.${k}`);}
});
test('X0b shipped harness contains no network calls or banned publish text',()=>{
  for(const f of fs.readdirSync(new URL('../js/gfx/',import.meta.url)).filter(f=>f.endsWith('.js'))){const s=fs.readFileSync(new URL('../js/gfx/'+f,import.meta.url),'utf8');for(const word of ['fetch(','XMLHttpRequest','WebSocket','sendBeacon','Google','Street View','audit/'])assert.ok(!s.includes(word),`${f}: ${word}`);}
});
test('X0b completed empty scene is not a valid measurement',()=>{
  const r=makeBenchResult({tier:1,gpu:'test'});r.survived=true;assert.equal(validateBench(r).ok,false);
});
test('X0b install preserves gfx peers and remains inert on public and local default URLs',async()=>{
  const {installGfxPerf,gfxPerfFrameBegin}=await import('../js/gfx/perf_entry.js');
  const oldLocation=globalThis.location;
  for(const hostname of ['localhost','public.invalid']){
    globalThis.location={hostname,search:''};const render=()=>{},shadow=()=>{};let subs=0;
    const hp={tier:1,gfx:{peer:123},pinQuality:()=>({pinned:true}),weather:{force:()=>true}};
    installGfxPerf({hp,renderer:{render,shadowMap:{render:shadow}},scene:{children:[]},hooks:{on(){subs++;return()=>{};}}});gfxPerfFrameBegin(12);
    assert.equal(hp.gfx.peer,123);assert.equal(hp.gfx.stats.active,false);assert.equal(subs,0);
    if(hostname==='public.invalid')assert.equal(hp.gfx.stats.start(),false);
  }
  globalThis.location=oldLocation;
});
test('X0b QA bench abort restores tracked pin and never teleports from interior',async()=>{
  const {createBench}=await import('../js/gfx/bench.js');
  let pinned=false,teleports=0;const hp={tier:1,gpu:'fake',interior:{active:true},pinQuality:on=>(pinned=on,{pinned:on}),teleport(){teleports++;},weather:{force:()=>true},dayNight:{t:.5},setTime(){},renderer:{info:{memory:{}}}};
  const stats={active:false,sample:()=>null,window:()=>({gpuP95:null,gpuTimer:'none'}),bytes:()=>({texMiB:0,geoMiB:0,rtMiB:0,gfx2TexMiB:0}),stop(){},start(){}};
  const bench=createBench({hp,stats,hooks:{},storage:null});const original=hp.pinQuality;bench.startTracking();hp.pinQuality(true);
  const r=await bench.run({scenes:['C1'],dwell:4});assert.equal(r.survived,false);assert.match(r.abortReason,/nội thất/);assert.equal(teleports,0);assert.equal(pinned,true);bench.stopTracking();assert.equal(hp.pinQuality,original);
});
test('X0b schema rejects null scene/minute entries without throwing',()=>{
  for(const field of ['scenes','minutes']){const r=makeBenchResult();r[field]=[null];assert.equal(validateBench(r).ok,false);}
  const r=makeBenchResult();r.evaluation.rows=[null];assert.equal(validateBench(r).ok,false);
});
test('X0b golden registry wins only when explicitly loaded',async()=>{
  const {selectRoute}=await import('../js/gfx/bench_route.js');assert.equal(selectRoute({golden:{list:()=>[]}}).routeSource,'bench_route');
  const scene={id:'C1',conditions:{main:{hour:17,weather:'clear'}},cameras:{walk:{x:1,z:2,height:1.6,yaw:0},high:{x:3,z:4,height:60,yaw:1}}};
  const route=selectRoute({golden:{list:()=>[scene]}});assert.equal(route.routeSource,'golden');assert.deepEqual(route.scenes[0].cameras.high,scene.cameras.high);
});
