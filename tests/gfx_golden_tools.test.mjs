import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadScenes, resolveCamera } from '../tools/qa/gfx/golden_lib.mjs';
import { LM } from '../js/mapdata.js';
import { planApply, isInert, install } from '../js/gfx/golden_hook.js';
const json=await loadScenes();
test('golden hook: deterministic complete plans agree with the node resolver',()=>{
  for(const s of json.scenes)for(const c of ['main','variant'])for(const key of ['walk','bike','high']){
    const p=planApply(s,c,key);assert.deepEqual(p,planApply(s,c,key));assert.deepEqual(p.map(x=>x.call),['setTime','weather.force','wetness','world.trees.setDate','camera']);assert.deepEqual(p.at(-1).args[0],resolveCamera(s,key,LM));
    const condition=s.conditions[c],[hour,minute]=condition.hour.split(':').map(Number),[,month,day]=condition.date.split('-').map(Number);
    assert.deepEqual(p[0].args,[(hour*60+minute)/1440]);assert.deepEqual(p[1].args,[condition.weather,true]);
    assert.deepEqual(p[2].args,[condition.wetness??null]);assert.deepEqual(p[3].args,[month,day]);
  }
});
test('golden hook: public origin is inert and source only imports shipped modules',async()=>{
  const old=globalThis.location;globalThis.location={hostname:'public.invalid',search:'?qa=1'};
  const before=Reflect.ownKeys(globalThis);const h={};
  try{assert.equal(isInert(),true);assert.equal(install(h),null);await import('../js/gfx/golden_hook.js?inert-test');assert.deepEqual(h,{});assert.deepEqual(Reflect.ownKeys(globalThis),before);}finally{globalThis.location=old;}
  const source=fs.readFileSync(new URL('../js/gfx/golden_hook.js',import.meta.url),'utf8');
  assert.doesNotMatch(source,/fetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|Google|Street View|audit\//);
  for(const m of source.matchAll(/(?:from\s+|import\()(['"])([^'"]+)\1/g))assert.match(m[2],/^\.\.\/(?!\.\.)/);
});

import os from 'node:os';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { decodePng, comparePng, pixelStats } from '../tools/qa/gfx/png.mjs';
import { makePlan, parseArgs, virtualClockInit } from '../tools/qa/gfx/golden.mjs';
import { planClip, captureClip } from '../tools/qa/gfx/clip.mjs';
import { emit } from '../js/gamehooks.js';
// Small fixtures generated entirely in memory. Every filter is independently encoded.
function tinyPng(channels=4,filter=0,change=false){
  const w=3,h=2,stride=w*channels,pixels=Buffer.from(Array.from({length:w*h*channels},(_,i)=>i*9%256));if(change)pixels[stride+channels]++;
  const raw=Buffer.alloc((stride+1)*h),paeth=(a,b,c)=>{const p=a+b-c,ds=[a,b,c].map(n=>Math.abs(p-n));return [a,b,c][ds.indexOf(Math.min(...ds))];};
  for(let y=0;y<h;y++){raw[y*(stride+1)]=filter;for(let x=0;x<stride;x++){const i=y*stride+x,a=x>=channels?pixels[i-channels]:0,b=y?pixels[i-stride]:0,c=y&&x>=channels?pixels[i-stride-channels]:0;raw[y*(stride+1)+1+x]=(pixels[i]-[0,a,b,(a+b)>>1,paeth(a,b,c)][filter])&255;}}
  function crc(b){let c=0xffffffff;for(const v of b){c^=v;for(let k=0;k<8;k++)c=(c>>>1)^(c&1?0xedb88320:0);}return(c^0xffffffff)>>>0;}
  const chunk=(type,b)=>{const t=Buffer.from(type),n=Buffer.alloc(4),c=Buffer.alloc(4);n.writeUInt32BE(b.length);c.writeUInt32BE(crc(Buffer.concat([t,b])));return Buffer.concat([n,t,b,c]);};
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(w);ihdr.writeUInt32BE(h,4);ihdr[8]=8;ihdr[9]=channels===4?6:2;
  return {png:Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]),pixels};
}
test('golden PNG: RGB/RGBA all five filters and one pixel bounding box',()=>{
  for(const channels of [3,4])for(let filter=0;filter<5;filter++){
    const {png,pixels}=tinyPng(channels,filter),d=decodePng(png);assert.equal(d.width,3);assert.equal(d.height,2);
    for(let p=0;p<6;p++)for(let c=0;c<4;c++)assert.equal(d.data[p*4+c],c===3&&channels===3?255:pixels[p*channels+c]);
    assert.deepEqual(comparePng(png,tinyPng(channels,0).png),{identical:true,diffPixels:0,maxDelta:0,bbox:null});
    assert.deepEqual(comparePng(png,tinyPng(channels,filter,true).png),{identical:false,diffPixels:1,maxDelta:1,bbox:{x:1,y:1,width:1,height:1}});
    assert.equal(pixelStats(png).w,3);
  }
  assert.throws(()=>decodePng(Buffer.from('bad')),/signature/);
});
test('golden runner: plans for both environments and profiles without launcher import',()=>{
  for(const env of ['box','host'])for(const render of ['pc','phone']){
    const o=parseArgs(['--env',env,'--render',render,'--plan']),p=makePlan(json,o),q=new URL(p.url).searchParams;
    assert.equal(p.shots.length,48);assert.deepEqual(p.shots.slice(0,4).map(s=>s.file),['C1_main_walk.png','C1_main_bike.png','C1_main_high.png','C1_variant_walk.png']);
    for(const[k,v]of Object.entries({qa:'1',server:'off',aq:'0',timefreeze:'1',cityx:'1',gfx2:'0',qaTier:render==='pc'?'3':'1'}))assert.equal(q.get(k),v);
    assert.equal(p.port,18270);assert.equal(p.dpr,env==='host'&&render==='phone'?3:1);assert.equal(p.viewport.width,render==='phone'?390:env==='host'?1280:640);assert.equal(p.viewport.height,render==='phone'?844:env==='host'?720:360);
    assert.equal(p.mobile,render==='phone');assert.equal(p.touch,render==='phone');assert.match(p.initScripts[0].source,/performance/);assert.match(p.initScripts[0].source,/Math.random/);
    if(render==='phone')assert.equal(q.get('qaProfile'),'T2M');
    const cli=JSON.parse(execFileSync(process.execPath,['tools/qa/gfx/golden.mjs','--env',env,'--render',render,'--plan'],{encoding:'utf8'}));assert.equal(cli.shots.length,48);
  }
  assert.throws(()=>makePlan(json,parseArgs(['--env','host','--port','18240'])),/Host port/);
});
test('golden clip: exact orbit timing and frames-only when encoder is absent',async()=>{
  const p=planClip(json.scenes[3],'main',{});assert.equal(p.frames.length,300);assert.equal(p.frames[299].time,299/30);assert.deepEqual(p,planClip(json.scenes[3],'main',{}));
  const request=makePlan(json,parseArgs(['--env','box','--clips','C4:main:high'])).clips[0];
  assert.deepEqual(request.viewport,{width:320,height:180});
  const box=planClip(json.scenes[3],'main',{...json.clips,...request});
  assert.equal(box.frames.length,12);assert.equal(box.height,json.clips.height);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'golden-clip-')),small=planClip(json.scenes[3],'main',{seconds:1,fps:2});
  const page={evaluate:async()=>{},locator:()=>({boundingBox:async()=>({x:0,y:0,width:3,height:2})}),screenshot:async({path:p,clip})=>{assert.deepEqual(clip,{x:0,y:0,width:3,height:2});fs.writeFileSync(p,tinyPng().png);}};
  try{const m=await captureClip(page,small,dir,{ffmpeg:path.join(dir,'absent-encoder')});assert.equal(m.mp4,null);assert.equal(m.frames.length,2);assert.ok(fs.existsSync(path.join(dir,'00001.png')));}finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('golden hook: list shape before/after load and reversible wrappers',()=>{
  const old=globalThis.location;globalThis.location={hostname:'localhost',search:''};
  const original=()=>{},camera={clone(){return this;},copy(){}},h={camera,gh:()=>2,player:{group:{visible:true}},camOcclusion(){return true;},dayNight:{t:.2},world:{trees:{getDate:()=>({month:10,day:4}),setDate(){}}},weather:{update:original,force(){},rendered:{state:'clear'}},traffic:{update:original},npc4:{update:original},setTime(){}};
  try{const a=install(h);assert.deepEqual(a.list(),[]);const list=a.load(json);assert.equal(list.length,8);assert.deepEqual(Object.keys(list[0]),['id','conditions','cameras']);const resolved=resolveCamera(json.scenes[0],'walk',LM);resolved.eye[1]+=2;resolved.target[1]+=2;assert.deepEqual(list[0].cameras.walk,resolved);assert.notEqual(h.weather.update,original);a.release();assert.equal(h.weather.update,original);assert.equal(h.traffic.update,original);assert.equal(h.golden,undefined);}finally{globalThis.location=old;}
});
test('golden hook: stable render counters cannot hide pending shop signs',async()=>{
  const old=globalThis.location;globalThis.location={hostname:'localhost',search:''};
  const original=()=>{},camera={clone(){return this;},copy(){}},stats={pending:2,required:100,resident:100};
  const h={camera,gh:()=>2,player:{group:{visible:true}},camOcclusion(){return true;},dayNight:{t:.2},world:{shopSignAtlas:{stats},trees:{getDate:()=>({month:10,day:4}),setDate(){}}},weather:{update:original,force(){},rendered:{state:'clear'}},traffic:{update:original},npc4:{update:original},setTime(){},renderer:{info:{render:{calls:10,triangles:20},memory:{geometries:3,textures:4}}}};
  const a=install(h,{assetController:{assetsBusy:()=>false}});let finished=false;
  try{
    const result=a.settle({timeoutMs:1000,pause:false}).then(x=>{finished=true;return x;});
    await new Promise(r=>setTimeout(r,20));
    for(let i=0;i<6;i++)emit('rendered');await Promise.resolve();assert.equal(finished,false);
    stats.pending=0;stats.required=101;
    for(let i=0;i<3;i++)emit('rendered');await Promise.resolve();assert.equal(finished,false);
    stats.resident=101;for(let i=0;i<3;i++)emit('rendered');
    const settled=await result;assert.equal(settled.settled,true);assert.equal(settled.queues.shopSigns,0);
  }finally{a.release();globalThis.location=old;}
});

import vm from 'node:vm';
test('golden clock: one tick per animation frame, seeded random, freeze and explicit clip step',async()=>{
  const scheduled=new Map();let seq=0;
  const ctx={Date:{now:()=>98765},performance:{now:()=>17},Math:Object.create(Math),localStorage:{setItem(){}},requestAnimationFrame:f=>{scheduled.set(++seq,f);return seq;},cancelAnimationFrame:i=>scheduled.delete(i)};
  ctx.window=ctx;vm.createContext(ctx);vm.runInContext('('+virtualClockInit.toString()+')({seed:314159})',ctx);
  const pump=()=>{const callbacks=[...scheduled.values()];scheduled.clear();for(const f of callbacks)f();};
  const observed=[];ctx.requestAnimationFrame(()=>observed.push(ctx.performance.now()));ctx.requestAnimationFrame(()=>observed.push(ctx.performance.now()));pump();
  assert.equal(observed.length,2);assert.equal(observed[0],1000/30);assert.equal(observed[0],observed[1]);assert.equal(ctx.__goldenClock.wallNow(),98765);
  const random1=ctx.Math.random();ctx.__goldenClock.seed(314159);assert.equal(ctx.Math.random(),random1);
  ctx.__goldenClock.hold();ctx.requestAnimationFrame(()=>observed.push(ctx.performance.now()));assert.equal(scheduled.size,0);
  const stepping=ctx.__goldenClock.step(1/12);pump();await stepping;assert.ok(Math.abs(observed.at(-1)-(1000/30+1000/12))<1e-8);assert.equal(ctx.__goldenClock.state().held,true);
});

test('golden hook: hidden geometry is ignored by centre rays and release restores methods',()=>{
  const old=globalThis.location;globalThis.location={hostname:'localhost',search:''};
  let hiddenCalls=0,visibleCalls=0;
  const hidden={visible:false,raycast(){hiddenCalls++;}},visible={visible:true,raycast(){visibleCalls++;}},parent={visible:false},child={visible:true,parent,raycast(){hiddenCalls++;}};
  const camera={clone(){return this;},copy(){}},originalWeather=()=>({wetness:.2}),h={camera,gh:()=>2,player:{group:{visible:true}},camOcclusion(){return true;},dayNight:{t:.2},world:{trees:{getDate:()=>({month:10,day:4}),setDate(){}}},weather:{update:originalWeather,force(){},rendered:{state:'clear'}},traffic:{update(){}},setTime(){},scene:{traverse:fn=>[hidden,visible,child].forEach(fn)},pick(){hidden.raycast();visible.raycast();child.raycast();return {dist:10};}};
  const pick=h.pick;
  try{const api=install(h);assert.deepEqual(h.pick(0,0),{dist:10});assert.equal(hiddenCalls,0);assert.equal(visibleCalls,1);api.release();assert.equal(h.pick,pick);h.pick(0,0);assert.equal(hiddenCalls,2);assert.equal(h.weather.update,originalWeather);}finally{globalThis.location=old;}
});
test('golden clock: streaming keeps advancing while visual phase stays fixed',()=>{
  const scheduled=new Map();let seq=0;const ctx={Date:{now:()=>1},performance:{now:()=>1},Math:Object.create(Math),localStorage:{setItem(){}},requestAnimationFrame:f=>{scheduled.set(++seq,f);return seq;},cancelAnimationFrame:i=>scheduled.delete(i)};ctx.window=ctx;vm.createContext(ctx);vm.runInContext('('+virtualClockInit.toString()+')()',ctx);
  const clock=ctx.__goldenClock;clock.beginShot(60000);const samples=[];
  for(let i=0;i<18;i++){ctx.requestAnimationFrame(()=>samples.push([ctx.performance.now(),clock.withVisual(()=>ctx.performance.now())]));const batch=[...scheduled.values()];scheduled.clear();for(const f of batch)f();}
  assert.ok(samples[17][0]>60500);assert.ok(samples.every(s=>s[1]===60200));const before=ctx.performance.now();assert.throws(()=>clock.withVisual(()=>{throw Error('probe');}));assert.equal(ctx.performance.now(),before);
  clock.visual(null);assert.equal(clock.withVisual(()=>ctx.performance.now()),ctx.performance.now());
});
