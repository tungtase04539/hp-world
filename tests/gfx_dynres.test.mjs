import test from 'node:test';
import assert from 'node:assert/strict';
import { createDynres } from '../js/gfx/dynres.js';
import { createRTPool } from '../js/gfx/rtpool.js';
import { SceneAOPass } from '../js/post.js';
import { Scene, PerspectiveCamera } from 'three';

function rig(range=[.5,1]) {
  let at=0;const d=createDynres({range,now:()=>at});
  const push=(seconds,frameMs=22,cpuMs=4,gpuMs=null,targetMs=1000/60)=>{
    for(let i=0;i<seconds*100;i++){at+=10;d.push({frameMs,cpuMs,gpuMs,targetMs,cpuBudgetMs:12,gpuBudgetMs:13});}
  };
  return {d,push,get at(){return at;}};
}
test('dynres p90: spike settles within 3s; CPU-bound frames do not lower pixels', () => {
  let at=0;const d=createDynres({range:[.5,1],now:()=>at});
  // A fill-bound 20 ms workload scales with pixel area. Two downward moves
  // give 20*.9^2 = 16.2 ms; the third window must confirm it is within target.
  for(let i=0;i<300;i++){at+=10;d.push({frameMs:20*d.scale*d.scale,cpuMs:4,gpuMs:null,targetMs:1000/60,cpuBudgetMs:12});}
  assert.equal(d.scale,.9);assert.equal(d.overBudget,false);
  const c=rig();c.push(5,24,18);assert.equal(c.d.scale,1);assert.ok(c.d.cpuBound>0);
  const g=rig();g.push(2,24,18,20);assert.equal(g.d.scale,1); // CPU-bound still wins, even with a GPU sample.
});
test('dynres hysteresis, floor, ceiling, pin and 120fps frame target', () => {
  const r=rig([.8,1]);r.push(.9);assert.equal(r.d.scale,1);r.push(.2);assert.equal(r.d.scale,.95);
  r.push(9);assert.equal(r.d.scale,.8);r.push(30,7,3);assert.equal(r.d.scale,1);
  r.d.pin(.85);r.push(5);assert.equal(r.d.scale,.85);assert.equal(r.d.pinned,true);
  r.d.pin(null);r.push(2);assert.equal(r.d.scale,.8);
  const fast=rig();fast.push(2,10,3,null,1000/120);assert.ok(fast.d.scale<1);
  const normal=rig();normal.push(2,10,3);assert.equal(normal.d.scale,1);
});
test('dynres raising probes revert and back off 10,20,40,60 seconds', () => {
  const r=rig();r.push(2);const backs=[];
  for(let n=0;n<5;n++) {
    let guard=0;while(!r.d.probing&&guard++<100)r.push(1,10,3);
    assert.equal(r.d.probing,true);const scale=r.d.scale;r.push(1,25,3);
    assert.ok(r.d.scale<scale);backs.push(r.d.backoffMs);
  }
  assert.deepEqual(backs,[10000,20000,40000,60000,60000]);
});
test('rtpool scale changes only viewport/scissor/uniforms; real resize reallocates once', () => {
  const pool=createRTPool({maxRenderMP:.9});
  const pass=new SceneAOPass(new Scene(),new PerspectiveCamera(),{ao:false,samples:0});
  pool.attach(pass);pool.resize(640,360);let resizes=0,disposes=0;
  for(const rt of pool.targets){const f=rt.setSize;rt.setSize=function(...args){resizes++;return f.apply(this,args);};rt.addEventListener('dispose',()=>disposes++);}
  pool.setScale(.6);assert.equal(resizes,0);assert.equal(disposes,0);
  assert.equal(pass.sceneRT.viewport.z,384);assert.equal(pass.sceneRT.viewport.w,216);assert.equal(pass.sceneRT.scissorTest,true);
  assert.equal(pass.copyMat.uniforms.uUvScale.value.x,.6);
  pool.resize(640,360);assert.equal(resizes,0);
  pool.resize(800,450);assert.equal(resizes,3);assert.equal(disposes,3);
});
