import test from 'node:test';
import assert from 'node:assert/strict';
import {cityxEnabled,cityxBudget,cityxSelect,cityxOwnsDetail,cityxTileCost} from '../js/cityx_policy.js';
import {createCityxLoader} from '../js/cityx_loader.js';
import fs from 'node:fs';
import {register} from 'node:module';
register('../tools/cityx_node_loader.mjs', import.meta.url);
import {simulateStreaming,manifest,streamingNetwork,streamUntil} from './helpers/cityx_streaming.mjs';
import {manualClock,flushMicrotasks} from './helpers/cityx_clock.mjs';
import {measureCityxBudget} from './helpers/cityx_budget.mjs';
const tiles=Array.from({length:30},(_,i)=>({x:i,z:4,key:`${i},4`,triangles:20000,calls:8,bytes:2e6}));
const p={x:1400,z:1900},c={...p,y:8};
test('release is opt in; only the explicit flag enables CITYX',()=>{
  for(const s of ['', '?cityx=0','?cityx','?cityx=true','?other=1'])assert.equal(cityxEnabled(s),false);
  assert.equal(cityxEnabled('?cityx=1'),true);
});
test('the real main boot guard never imports or constructs CITYX with the flag off',async()=>{
  const main=fs.readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
  assert.match(main,/const CITYX_ON = cityxEnabled\(location.search\)/);
  assert.doesNotMatch(main,/^import .*from ['"].*cityx(?:_loader)?\.js['"]/m);
  const block=main.match(/^if \(CITYX_ON\) \{[\s\S]*?^\}/m)?.[0];
  assert.ok(block);assert.equal(main.split("import('./cityx.js')").length-1,1);
  const AsyncFunction=Object.getPrototypeOf(async()=>{}).constructor;
  const boot=new AsyncFunction('CITYX_ON','loadCityx','window','world','scene','horizonCity','TIER','renderer','camera','scenePass',
    `let cityx=null;${block.replace("import('./cityx.js')",'loadCityx()')};return cityx;`);
  let imports=0,constructed=0;
  const loadCityx=async()=>{imports++;return {createCityx:async()=>{constructed++;return {warmup(){}};}};};
  for(const search of ['', '?cityx=0','?cityx','?cityx=true','?other=1']){
    const window={__hp:{}},world={};
    assert.equal(await boot(cityxEnabled(search),loadCityx,window,world),null);
    assert.deepEqual(world,{});assert.deepEqual(window.__hp,{});
  }
  assert.equal(imports,0);assert.equal(constructed,0);
  const window={__hp:{}},world={};
  const cityx=await boot(cityxEnabled('?cityx=1'),loadCityx,window,world);
  assert.equal(imports,1);assert.equal(constructed,1);assert.equal(world.cityx,cityx);assert.equal(window.__hp.cityx,cityx);
});
test('all four independent tier budgets constrain selection; zoom retains HLOD',()=>{
  for(let tier=0;tier<4;tier++){
    const b=cityxBudget(tier),selected=cityxSelect(tiles,p,c,tier);
    assert.ok(selected.length<=b.cells);
    for(const k of ['triangles','calls','bytes'])assert.ok(selected.reduce((n,t)=>n+t[k],0)<=b[k]);
    assert.deepEqual(cityxSelect(tiles,p,{...c,y:1201},tier),[]);
    for(const k of ['triangles','calls','bytes'])assert.deepEqual(cityxSelect([{...tiles[0],[k]:b[k]+1}],p,c,tier),[]);
  }
});
test('camera can preload detail independently from player',()=>{
  const s=cityxSelect(tiles,{x:-10000,z:0},{x:9000,z:1800,y:30},2);
  assert.ok(s.some(t=>t.x===20));
});
test('complementary HLOD ownership never leaves a gap or double draws',()=>{
  for(let f=0;f<=1;f+=.01)for(let n=0;n<1;n+=.013){
    const detail=cityxOwnsDetail(f,n),hlod=n>=f;assert.equal(Number(detail)+Number(hlod),1);
  }
});
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('load incrementally, publish complete cells only, unload and dispose exactly once',async()=>{
  let clock=0,steps=0,published=0,removed=0,disposed=0;
  const loader=createCityxLoader({tier:2,tiles,now:()=>clock,load:async()=>({}),
    build:function*(){try{for(let i=0;i<5;i++){steps++;clock+=1;yield;}return {value:{dispose(){disposed++;}},cost:{triangles:2,calls:1,bytes:10}};}finally{}},
    publish(){published++;},remove(k,v){removed++;v.dispose();}});
  loader.update(p,c);await flush();loader.pump();assert.equal(steps,2);assert.equal(published,0);
  loader.pump();loader.pump();assert.equal(published,1);
  loader.update(p,{...c,y:2000});assert.equal(removed,1);assert.equal(disposed,1);
  loader.dispose();loader.dispose();assert.equal(disposed,1);
});
test('stale requests cannot publish after camera changes; abort in-flight IO',async()=>{
  let resolve,signal,published=0;
  const loader=createCityxLoader({tier:2,tiles,load:(t,s)=>{signal=s;return new Promise(r=>resolve=r);},
    build:function*(){throw Error('stale build');},publish(){published++;},remove(){}});
  loader.update(p,c);await flush();loader.update(p,{...c,y:2000});assert.equal(signal.aborted,true);
  resolve({});await flush();loader.pump();assert.equal(published,0);assert.equal(loader.stats().resident,0);loader.dispose();
});
test('actual geometry exceeding estimate is disposed without hiding HLOD',async()=>{
  let disposed=0;
  const loader=createCityxLoader({tier:0,tiles,load:async()=>({}),build:function*(){return {value:{dispose(){disposed++;}},cost:{triangles:1e9,calls:1,bytes:1}};},
    publish(){assert.fail('over budget publication');},remove(){}});
  loader.update(p,c);await flush();loader.pump();assert.equal(disposed,1);assert.equal(loader.stats().resident,0);loader.dispose();
});
test('pending shader compilation yields frames and cancellation disposes staging',async()=>{
  let finish,disposed=0,published=0;
  const loader=createCityxLoader({tier:2,tiles,load:async()=>({}),build:function*(){try{yield new Promise(r=>finish=r);return {value:{dispose(){}},cost:{triangles:1,calls:1,bytes:1}};}finally{disposed++;}},
    publish(){published++;},remove(){}});
  loader.update(p,c);await flush();loader.pump();for(let i=0;i<20;i++)loader.pump();assert.equal(published,0);
  loader.update(p,{...c,y:2000});assert.equal(disposed,1);finish();await flush();loader.pump();assert.equal(published,0);loader.dispose();
});
test('a tile without a packed size uses the wide fallback timeout and records the failure',async()=>{
  let clock=0,aborted=false,arm;
  const loader=createCityxLoader({tier:2,tiles,now:()=>clock,setTimer:(fn,delay)=>{assert.equal(delay,300000);arm=fn;return 1;},clearTimer:()=>{},load:(t,s)=>{s.addEventListener('abort',()=>{aborted=true;});return new Promise(()=>{});},build:function*(){},publish(){},remove(){}});
  loader.update(p,c);await flush();assert.equal(typeof arm,'function');arm();assert.equal(aborted,true);assert.equal(loader.stats().timeouts,1);assert.match(loader.stats().errors[0],/timeout/);loader.dispose();
});
test('missing DecompressionStream disables CITYX once and does not retry',async()=>{
  let calls=0,fatal=0;
  const loader=createCityxLoader({tier:2,tiles,load:async()=>{calls++;const e=Error('DecompressionStream is unavailable');e.code='NO_DECOMPRESSION_STREAM';throw e;},build:function*(){},publish(){},remove(){},onFatal:()=>fatal++});
  loader.update(p,c);await flush();loader.update(p,c);await flush();assert.equal(calls,1);assert.equal(fatal,1);assert.equal(loader.stats().disabled,true);assert.equal(loader.stats().fatal,'DecompressionStream is unavailable');loader.dispose();
});
test('runtime mapdata excludes tool-only CITYX inputs and keeps the core build radius',()=>{
  const current=fs.readFileSync(new URL('../js/mapdata.js',import.meta.url),'utf8');
  assert.doesNotMatch(current,/\bCITYX_(?:ROADS|ALLEYS|AREAS)\b/);
  assert.equal(/export const BUILD_RADIUS_FULL = 1600;/.test(fs.readFileSync(new URL('../js/build_radius.js',import.meta.url),'utf8')),true);
  assert.equal(/export const BUILD_RADIUS = pickBuildRadius\(IS_IOS, globalThis\.location\);/.test(fs.readFileSync(new URL('../js/world.js',import.meta.url),'utf8')),true);
});

test('pending IO and staging builds retain the resident hysteresis margin',async()=>{
  let resolve,signal;
  const cell={x:0,z:0,key:'0,0',triangles:10,calls:1,bytes:10};
  const loader=createCityxLoader({tier:2,tiles:[cell],load:(t,s)=>{signal=s;return new Promise(r=>resolve=r);},
    build:function*(){yield;return {value:{dispose(){}},cost:cell};},publish(){},remove(){}});
  const at=x=>{const p={x,z:225};loader.update(p,{...p,y:8});};
  at(1140);await flush();at(1170);assert.equal(signal.aborted,false);assert.equal(loader.stats().pending,'0,0');
  resolve({});await flush();at(1170);assert.equal(loader.stats().pending,'0,0');
  at(1320);assert.equal(loader.stats().pending,null);loader.dispose();
});

test('a stale completion cannot disarm a newer tile request timeout',async()=>{
  const timers=new Map(),resolvers=[];let serial=0;
  const loader=createCityxLoader({tier:2,tiles,setTimer:fn=>{timers.set(++serial,fn);return serial;},clearTimer:id=>timers.delete(id),
    load:()=>new Promise(r=>resolvers.push(r)),build:function*(){},publish(){},remove(){}});
  loader.update(p,c);await flush();loader.update(p,{...c,y:2000});loader.update(p,c);await flush();
  assert.equal(timers.size,1);const newer=[...timers.keys()][0];resolvers[0]({});await flush();
  assert.ok(timers.has(newer));timers.get(newer)();assert.equal(loader.stats().timeouts,1);loader.dispose();
});

test('resident priority stops neighbour churn on a small circle with real tier costs and IO',async()=>{
  const before=await simulateStreaming(2,'circle',true),after=await simulateStreaming(2,'circle');
  assert.ok(before.maxLoads>2,'the frozen original policy must reproduce the churn');
  assert.ok(after.maxLoads<=2,JSON.stringify(after.loads));
  assert.equal(after.stats.timeouts,0);assert.deepEqual(after.stats.errors,[]);
});

test('straight walking never loses the own tile more often than the original policy at any tier',async()=>{
  for(const tier of [0,1,2,3]){
    const before=await simulateStreaming(tier,'walk',true),after=await simulateStreaming(tier,'walk');
    assert.ok(after.ownMissingFrames<=before.ownMissingFrames,JSON.stringify({tier,before:before.ownMissingFrames,after:after.ownMissingFrames}));
    assert.ok(after.ownMissingTicks<=before.ownMissingTicks,JSON.stringify({tier,before:before.ownMissingTicks,after:after.ownMissingTicks}));
  }
});

test('the player own tile beats a resident neighbour even when both distances are zero',()=>{
  const a={x:0,z:0,key:'0,0',...cityxBudget(0),cells:undefined},b={...a,x:1,key:'1,0'};
  const selected=cityxSelect([a,b],{x:450,z:225},{x:450,z:225,y:8},0,new Set(['0,0']));
  assert.deepEqual(selected.map(t=>t.key),['1,0']);
});

test('heavy low-tier cells and every neighbour fit without raising memory or triangle limits',async()=>{
  const {pairs,rows,budget}=measureCityxBudget(await import('../js/cityx_materials.js'));
  assert.equal(rows.length,2);assert.equal(pairs.length,16);
  assert.equal(budget.triangles,80000);assert.equal(budget.bytes,16*1048576);
  assert.ok(pairs.some(p=>p.before.triangles>budget.triangles),'the input must reproduce the heavy-pair defect');
});

const own42=manifest.tiles.find(t=>t.key==='4,2'),near52=manifest.tiles.find(t=>t.key==='5,2');
const ownPlayer={x:2025,z:1125};
const networkBuild=function*(tile){return {value:{dispose(){}},cost:cityxTileCost(tile,0)};};
function networkLoader(clock,network,options={}){
  return createCityxLoader({tier:0,tiles:[own42,near52],now:clock.now,setTimer:clock.setTimer,clearTimer:clock.clearTimer,
    load:network.load,build:networkBuild,publish(){},remove(key,value){value.dispose();},...options});
}

test('CITYX-3A: real 4,2 payload finishes at 20 KiB/s with continuous progress',async t=>{
  assert.equal(own42.downloadBytes,903418);
  assert.equal(fs.statSync(new URL(`../content/cityx/${own42.file}`,import.meta.url)).size,own42.downloadBytes);
  const clock=manualClock(),network=streamingNetwork(clock,{bytesPerSecond:20*1024});
  const loader=networkLoader(clock,network);t.after(()=>{loader.dispose();assert.equal(clock.timers.size,0);});
  loader.update(ownPlayer,{...ownPlayer,y:8});await flushMicrotasks();
  await streamUntil(loader,clock,45000,ownPlayer);
  t.diagnostic(JSON.stringify({events:network.events,stats:loader.stats()}));
  assert.ok(loader.stats().keys.includes(own42.key),'the 42.1-second transfer must publish');
  assert.equal(network.requests[0].received,903418);assert.equal(network.requests[0].signal.aborted,false);
  assert.equal(loader.stats().timeouts,0);assert.deepEqual(loader.stats().errors,[]);
});

test('CITYX-3A: a neighbour finishes during own-cell retry, then 4,2 loads at 20 KiB/s',async t=>{
  const clock=manualClock(),network=streamingNetwork(clock,{bytesPerSecond:20*1024,stall:(tile,attempt)=>tile.key===own42.key&&attempt===1});
  const loader=networkLoader(clock,network);t.after(()=>{loader.dispose();assert.equal(clock.timers.size,0);});
  loader.update(ownPlayer,{...ownPlayer,y:8});await flushMicrotasks();
  await streamUntil(loader,clock,19750,ownPlayer);
  t.diagnostic(JSON.stringify({phase:'backoff',events:network.events,received:network.requests.map(r=>[r.key,r.received])}));
  assert.equal(loader.stats().timeouts,1,'stalled headers still trigger the 15-second watchdog');
  const neighbour=network.requests.find(r=>r.key===near52.key);
  assert.ok(neighbour,'start a neighbour while the own tile waits until 20 s');
  assert.ok(neighbour.received>=4*20*1024);assert.equal(neighbour.signal.aborted,false);
  assert.equal(network.requests.filter(r=>r.key===own42.key).length,1,'do not bypass own retry on each update');
  await streamUntil(loader,clock,neighbour.startedAt+near52.downloadBytes*1000/(20*1024)+500,ownPlayer);
  assert.ok(loader.stats().keys.includes(near52.key),'the progressing neighbour finishes before the own retry');
  assert.equal(neighbour.signal.aborted,false);
  const retry=network.requests.find(r=>r.key===own42.key&&r.attempt===2);
  assert.ok(retry);assert.ok(retry.startedAt>=neighbour.lastByteAt&&retry.startedAt<=neighbour.lastByteAt+500);
  await streamUntil(loader,clock,retry.startedAt+own42.downloadBytes*1000/(20*1024)+500,ownPlayer);
  t.diagnostic(JSON.stringify({phase:'recovered',events:network.events,stats:loader.stats()}));
  assert.ok(loader.stats().keys.includes(own42.key));assert.equal(loader.stats().timeouts,1);
  assert.equal(retry.signal.aborted,false);
});

for(const failure of ['503','stalled headers'])test(`CITYX-3AF: persistent own ${failure} lets a 20 KiB/s neighbour publish before retrying`,async t=>{
  const bytesPerSecond=20*1024,clock=manualClock(),ownRequests=[],published=[];
  assert.equal(near52.downloadBytes,586678);
  assert.equal(fs.statSync(new URL(`../content/cityx/${near52.file}`,import.meta.url)).size,near52.downloadBytes);
  const network=streamingNetwork(clock,{bytesPerSecond,stall:tile=>tile.key===own42.key});
  const loader=networkLoader(clock,network,{
    load(tile,signal,progress){
      if(tile.key===own42.key){
        ownRequests.push({at:clock.now(),signal});
        if(failure==='503'){progress(0);return Promise.reject(Error('503 Service Unavailable'));}
      }
      return network.load(tile,signal,progress);
    },publish(key){published.push({key,at:clock.now()});}});
  t.after(()=>{loader.dispose();assert.equal(clock.timers.size,0);});
  loader.update(ownPlayer,{...ownPlayer,y:8});await flushMicrotasks();
  await streamUntil(loader,clock,300000,ownPlayer);
  const neighbours=network.requests.filter(r=>r.key===near52.key),publication=published.find(r=>r.key===near52.key);
  const downloadMs=near52.downloadBytes*1000/bytesPerSecond;
  t.diagnostic(JSON.stringify({failure,downloadMs,published,ownRetries:ownRequests.map(r=>({at:r.at,aborted:r.signal.aborted})),
    neighbours:neighbours.map(r=>({startedAt:r.startedAt,received:r.received,lastByteAt:r.lastByteAt,aborted:r.signal.aborted})),stats:loader.stats()}));
  assert.ok(publication,'the neighbour must publish even though the own cell never recovers');
  assert.ok(publication.at<=neighbours[0].startedAt+downloadMs+500,'publication is bounded by download time plus two selection ticks');
  assert.equal(neighbours.length,1,'due retries must not restart a healthy neighbour download');
  assert.equal(neighbours[0].received,near52.downloadBytes);assert.equal(neighbours[0].signal.aborted,false);
  assert.ok(ownRequests.length>=3,'the own cell must keep retrying after the neighbour publishes');
  assert.ok(ownRequests[1].at>=publication.at,'an own retry cannot take IO from a progressing neighbour');
  assert.ok(ownRequests[1].at<=publication.at+250,'the due retry starts on the next idle update');
  assert.deepEqual(loader.stats().keys,[near52.key]);assert.equal(loader.stats().cancelled,0);
  if(failure==='503')assert.equal(loader.stats().timeouts,0);else assert.ok(loader.stats().timeouts>=2);
});

test('CITYX-3AF: a due own retry waits for a stalled neighbour watchdog to release IO',async t=>{
  const clock=manualClock(),ownRequests=[],network=streamingNetwork(clock,{bytesPerSecond:20*1024,stall:()=>true});
  const loader=networkLoader(clock,network,{load(tile,signal,progress){
    if(tile.key===own42.key){ownRequests.push(clock.now());progress(0);return Promise.reject(Error('503 Service Unavailable'));}
    return network.load(tile,signal,progress);
  }});
  t.after(()=>{loader.dispose();assert.equal(clock.timers.size,0);});
  loader.update(ownPlayer,{...ownPlayer,y:8});await flushMicrotasks();
  await streamUntil(loader,clock,250,ownPlayer);
  const neighbour=network.requests[0],deadline=neighbour.startedAt+15000;
  assert.equal(neighbour.key,near52.key);
  await streamUntil(loader,clock,deadline-1,ownPlayer);
  t.diagnostic(JSON.stringify({phase:'before-watchdog',deadline,ownRequests,events:network.events,stats:loader.stats()}));
  assert.deepEqual(ownRequests,[0],'a due own retry alone cannot cancel the neighbour');
  assert.equal(neighbour.signal.aborted,false);assert.equal(loader.stats().pending,near52.key);
  await streamUntil(loader,clock,deadline,ownPlayer);
  t.diagnostic(JSON.stringify({phase:'after-watchdog',ownRequests,events:network.events,stats:loader.stats()}));
  assert.equal(neighbour.signal.aborted,true);assert.equal(loader.stats().timeouts,1);
  assert.deepEqual(ownRequests,[0,deadline],'watchdog expiry frees IO for the due own retry in this update');
  assert.equal(loader.stats().cancelled,0,'the stalled neighbour records an IO failure, not entry cancellation');
});

test('CITYX-3A: last byte disarms the no-progress watchdog during silent worker decode',async t=>{
  const clock=manualClock(),network=streamingNetwork(clock,{bytesPerSecond:1024*1024,decodeMs:20000});
  const loader=networkLoader(clock,network,{tiles:[own42]});t.after(()=>{loader.dispose();assert.equal(clock.timers.size,0);});
  loader.update(ownPlayer,{...ownPlayer,y:8});await flushMicrotasks();
  await streamUntil(loader,clock,18000,ownPlayer);
  const request=network.requests[0];
  t.diagnostic(JSON.stringify({events:network.events,stats:loader.stats()}));
  assert.equal(request.received,own42.downloadBytes);assert.ok(clock.now()-request.lastByteAt>15000);
  assert.equal(request.signal.aborted,false,'complete transfer must survive more than 15 seconds of decode');
  assert.equal(loader.stats().loaded,0,'decode has not completed yet');assert.equal(loader.stats().timeouts,0);
  await streamUntil(loader,clock,22000,ownPlayer);
  assert.deepEqual(loader.stats().keys,[own42.key]);assert.deepEqual(loader.stats().errors,[]);
});

for(const kind of ['budget','factory','iterator','shader','publication'])test(`CITYX-3A: IO recovery preserves ${kind} retry waits`,async t=>{
  const clock=manualClock(),outside={x:-10000,z:-10000},requests=[];
  let wanted=[own42];
  const value=()=>({dispose(){}}),result=tile=>({value:value(),cost:cityxTileCost(tile,0)});
  const loader=createCityxLoader({tier:0,tiles:[own42,near52],now:clock.now,setTimer:clock.setTimer,clearTimer:clock.clearTimer,
    select:()=>wanted,load:async tile=>{requests.push({key:tile.key,at:clock.now()});return {};},
    build(tile){
      if(tile.key===own42.key&&kind==='factory')throw Error('build factory fault');
      return (function*(){
        if(tile.key===own42.key){
          if(kind==='iterator')throw Error('build step fault');
          if(kind==='shader')yield Promise.reject(Error('shader fault'));
          if(kind==='budget')return {value:value(),cost:{triangles:1e9,bytes:1,calls:1}};
        }
        return result(tile);
      })();
    },publish(key){if(key===own42.key&&kind==='publication')throw Error('publication fault');},remove(key,v){v.dispose();}});
  t.after(()=>{loader.dispose();assert.equal(clock.timers.size,0);});
  const update=async()=>{loader.update(outside,{...outside,y:8});await flushMicrotasks();loader.pump();await flushMicrotasks();};
  await update();
  if(kind!=='budget'){clock.advance(5000);await update();}
  const failedAt=clock.now(),retryAt=failedAt+(kind==='budget'?30000:10000),attempts=requests.length;
  clock.advance(failedAt+1000);wanted=[near52];await update();
  assert.ok(loader.stats().keys.includes(near52.key),'another IO and publication succeeded');
  wanted=[own42];clock.advance(failedAt+6000);await update();
  t.diagnostic(JSON.stringify({kind,failedAt,retryAt,requests}));
  assert.equal(requests.length,attempts+1,'network recovery must not lower a non-IO retry');
  clock.advance(retryAt-1);await update();assert.equal(requests.length,attempts+1);
  clock.advance(retryAt);await update();assert.equal(requests.length,attempts+2,'the original retry remains scheduled');
});

test('CITYX-3A edge: walking +/-5 m at 3 m/s and 64 KiB/s cancels at most once',async t=>{
  const clock=manualClock(),network=streamingNetwork(clock,{bytesPerSecond:64*1024});
  const loader=networkLoader(clock,network);t.after(()=>{loader.dispose();assert.equal(clock.timers.size,0);});
  const walk=at=>{const d=(at/1000*3)%20;return {x:2245+(d<=10?d:20-d),z:1125};};
  loader.update(walk(0),{...walk(0),y:8});await flushMicrotasks();
  await streamUntil(loader,clock,64000,walk);
  t.diagnostic(JSON.stringify({events:network.events,stats:loader.stats()}));
  assert.ok(loader.stats().cancelled<=1,`${loader.stats().cancelled} cancellations during the edge walk`);
  assert.ok(loader.stats().keys.includes(own42.key));assert.ok(loader.stats().keys.includes(near52.key));
  assert.equal(loader.stats().timeouts,0);assert.deepEqual(loader.stats().errors,[]);
});

test('CITYX-3A edge: moving 15 m inside the new cell pre-empts in that update',async t=>{
  const clock=manualClock(),network=streamingNetwork(clock,{bytesPerSecond:64*1024});
  const loader=networkLoader(clock,network);t.after(()=>{loader.dispose();assert.equal(clock.timers.size,0);});
  const move=async(at,x)=>{clock.advance(at);await flushMicrotasks();loader.update({x,z:1125},{x,z:1125,y:8});await flushMicrotasks();};
  await move(0,2245);await move(1000,2255);
  assert.equal(loader.stats().pending,own42.key,'5 m across the boundary is still jitter');
  await move(2000,2264.99);assert.equal(network.requests[0].signal.aborted,false);
  await move(2250,2265);
  t.diagnostic(JSON.stringify({events:network.events,stats:loader.stats()}));
  assert.equal(loader.stats().pending,near52.key);assert.equal(network.requests[0].signal.aborted,true);
  assert.deepEqual(network.requests.map(r=>r.key),[own42.key,near52.key]);assert.equal(loader.stats().cancelled,1);
  assert.deepEqual(loader.stats().errors,[]);
});

test('CITYX-3A edge: five seconds in one cell pre-empts, and leaving resets the dwell',async t=>{
  const clock=manualClock(),network=streamingNetwork(clock,{bytesPerSecond:64*1024});
  const loader=networkLoader(clock,network);t.after(()=>{loader.dispose();assert.equal(clock.timers.size,0);});
  const move=async(at,x)=>{clock.advance(at);await flushMicrotasks();loader.update({x,z:1125},{x,z:1125,y:8});await flushMicrotasks();};
  await move(0,2245);await move(1000,2255);await move(3000,2245);await move(4000,2255);
  await move(8999,2255);
  assert.equal(loader.stats().pending,own42.key,'dwell must be continuous; both visits do not add up');
  assert.equal(network.requests[0].signal.aborted,false);
  await move(9000,2255);
  t.diagnostic(JSON.stringify({events:network.events,stats:loader.stats()}));
  assert.equal(loader.stats().pending,near52.key);assert.equal(network.requests[0].signal.aborted,true);
  assert.equal(network.requests[1].startedAt,9000);assert.equal(loader.stats().cancelled,1);
});

test('CITYX-3A edge: selection cannot bypass hysteresis when only one cell fits the budget',async t=>{
  const clock=manualClock(),network=streamingNetwork(clock,{bytesPerSecond:64*1024});
  const a={key:'-1,0',x:-1,z:0,downloadBytes:own42.downloadBytes,triangles:60000,bytes:100,calls:1},b={...a,key:'0,0',x:0};
  const loader=networkLoader(clock,network,{tiles:[a,b]});t.after(()=>{loader.dispose();assert.equal(clock.timers.size,0);});
  const move=async(at,x)=>{clock.advance(at);await flushMicrotasks();loader.update({x,z:225},{x,z:225,y:8});await flushMicrotasks();};
  await move(0,-5);await move(1000,5);await move(2000,-5);await move(3000,5);
  assert.equal(loader.stats().pending,a.key);assert.equal(loader.stats().cancelled,0);
  await move(4000,15);
  assert.equal(loader.stats().pending,b.key);assert.equal(loader.stats().cancelled,1);
  assert.equal(loader.stats().budget.triangles,80000,'the selector must not enlarge residency');
});
