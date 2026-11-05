import test from 'node:test';
import assert from 'node:assert/strict';
import { createDynres } from '../js/gfx/dynres.js';
import { createRTPool } from '../js/gfx/rtpool.js';
const slow={frameMs:24,cpuMs:4,gpuMs:null,targetMs:1000/60,cpuBudgetMs:12,gpuBudgetMs:13};
function rig(options={}) { let t=0; const d=createDynres({range:[.5,1],now:()=>t,...options}); return {d,at(n,s=slow){t=n;return d.push(s);},run(a,b,s=slow){for(let n=a;n<=b;n+=100)this.at(n,s);return d.scale;}}; }
test('X0d dynres lowers GPU load within 3 seconds, holds 1s and respects bounds',()=>{
 const r=rig();r.run(0,1000); assert.equal(r.d.scale,.95); r.run(1100,1900); assert.equal(r.d.scale,.95); r.run(2000,30000); assert.equal(r.d.scale,.5);
 assert.ok(r.d.history(3).length<=3); assert.deepEqual(r.d.history(0),[]); assert.equal(r.d.overBudget,true);
 // A synthetic fill-limited workload costs 22ms at full area. Three .05 moves
 // reach .85: 22 * .85^2 = 15.895ms, under the 60fps target within three seconds.
 const spike=rig();for(let at=0;at<=3000;at+=100)spike.at(at,{...slow,frameMs:22*spike.d.scale**2});
 assert.equal(spike.d.scale,.85);assert.ok(22*spike.d.scale**2<slow.targetMs);
});
test('X0d dynres never lowers CPU-bound load, including with a GPU sample',()=>{
 for(const gpuMs of [null,20]) { const r=rig();r.run(0,12000,{...slow,cpuMs:18,gpuMs});assert.equal(r.d.scale,1);assert.ok(r.d.cpuBound>0); }
});
test('X0d dynres pin and 120fps target',()=>{
 const r=rig();r.d.pin(.6);r.run(0,5000);assert.equal(r.d.scale,.6);r.d.pin(null);
 r.run(5100,6500,{...slow,frameMs:10,targetMs:1000/120});assert.equal(r.d.scale,.55);
 r.d.pin(2);assert.equal(r.d.scale,1);r.d.pin(0);assert.equal(r.d.scale,.5);
});
test('X0d dynres raise probe reverts and backs off 10/20/40/60 seconds',()=>{
 const r=rig(), fast={...slow,frameMs:12}; r.d.pin(.7);r.d.pin(null);let time=0;
 for(const backoff of [10000,20000,40000,60000]) {
   const before=r.d.scale;
   for(let i=0;i<1000&&r.d.scale===before;i++){r.at(time,fast);time+=100;}
   assert.ok(r.d.scale>before); const raised=r.d.scale;
   for(let i=0;i<20&&r.d.scale===raised;i++){r.at(time,slow);time+=100;}
   assert.equal(r.d.scale,before); assert.equal(r.d.backoffMs,backoff);
 }
});
test('X0d scale changes only viewport/scissor/uniforms, never allocate',()=>{
 let sizes=0,disposes=0;
 const vec=()=>({x:0,y:0,set(...a){this.values=a;this.x=a[0];this.y=a[1];return this;}});
 const rt=()=>({viewport:vec(),scissor:vec(),setSize(w,h){sizes++;this.width=w;this.height=h;},dispose(){disposes++;}});
 const pool=createRTPool({maxRenderMP:.9}), scene=rt(),ao=rt(),blur=rt();
 pool.attach({sceneRT:scene,aoRT:ao,blurRT:blur});pool.resize(1200,800);
 const counts=[sizes,disposes];pool.setScale(.6);assert.deepEqual([sizes,disposes],counts);
 assert.equal(scene.scissorTest,true);assert.ok(pool.internalW<=pool.maxW*.6);assert.equal(pool.outputW,1200);
});

test('X0d known GPU time must exceed the owner GPU ceiling before lowering',()=>{
 const r=rig();r.run(0,8000,{...slow,gpuMs:9,gpuBudgetMs:13});assert.equal(r.d.scale,1);
 r.run(8100,10000,{...slow,gpuMs:17,gpuBudgetMs:13});assert.ok(r.d.scale<1);
 const fixed=rig({fixed:true});fixed.run(0,12000);assert.equal(fixed.d.scale,1);assert.equal(fixed.d.pinned,true);
});

test('X0d an upward probe does not revert for CPU pressure or a GPU below budget',()=>{
 for(const sample of [{...slow,cpuMs:18,gpuMs:20},{...slow,gpuMs:9}]) {
  const r=rig();r.d.pin(.7);r.d.pin(null);r.run(0,3000,{...slow,frameMs:12});
  assert.equal(r.d.scale,.75);r.run(3100,5000,sample);
  assert.equal(r.d.scale,.75);assert.equal(r.d.backoffMs,0);
 }
});
