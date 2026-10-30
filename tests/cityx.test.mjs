import test from 'node:test';
import assert from 'node:assert/strict';
import {cityxEnabled,cityxBudget,cityxSelect,cityxOwnsDetail} from '../js/cityx_policy.js';
import {createCityxLoader} from '../js/cityx_loader.js';
import fs from 'node:fs';
import {register} from 'node:module';
register('../tools/cityx_node_loader.mjs', import.meta.url);
import {simulateStreaming} from './helpers/cityx_streaming.mjs';
import {measureCityxBudget} from './helpers/cityx_budget.mjs';
const tiles=Array.from({length:30},(_,i)=>({x:i,z:4,key:`${i},4`,triangles:20000,calls:8,bytes:2e6}));
const p={x:1400,z:1900},c={...p,y:8};
test('release is opt in; only the explicit flag enables CITYX',()=>{
  for(const s of ['', '?cityx=0','?cityx','?cityx=true','?other=1'])assert.equal(cityxEnabled(s),false);
  assert.equal(cityxEnabled('?cityx=1'),true);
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
test('a tile without a packed size uses the minimum timeout and records the failure',async()=>{
  let clock=0,aborted=false,arm;
  const loader=createCityxLoader({tier:2,tiles,now:()=>clock,setTimer:(fn,delay)=>{assert.equal(delay,20000);arm=fn;return 1;},clearTimer:()=>{},load:(t,s)=>{s.addEventListener('abort',()=>{aborted=true;});return new Promise(()=>{});},build:function*(){},publish(){},remove(){}});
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
  assert.equal(/export const BUILD_RADIUS = 1600/.test(fs.readFileSync(new URL('../js/world.js',import.meta.url),'utf8')),true);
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
