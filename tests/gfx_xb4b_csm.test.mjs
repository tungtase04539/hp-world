import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { cascadeLayout, fitCascade, refreshPolicy, softKernel } from '../js/gfx/shadow/csm.js';
import { budgetFor } from '../js/gfx/budget.js';

test('XB4b layout follows the owner shadow row, independently of input controls', () => {
  const expected={T3:[2,2048,120,250,true,true,4],T2:[2,1024,150,null,true,true,3],T2M:[1,1024,60,null,false,true,1],T1:[0,null,null,null,false,true,0],T0:[0,null,null,null,false,false,0]};
  for(const [p,e] of Object.entries(expected)){
    const l=cascadeLayout(p); assert.equal(l.live.length,e[0]);
    if(e[0]){assert.equal(l.live[0].mapSize,e[1]);assert.equal(l.live.at(-1).far,e[2]);}
    assert.equal(l.far?.far??null,e[3]);assert.equal(l.dynamicPass,e[4]);assert.equal(l.contact,e[5]);assert.equal(l.samplers,e[6]);assert.ok(budgetFor(p).callsTotal>0);
    assert.deepEqual(cascadeLayout({id:p,touch:true}),l);
  }
  assert.throws(()=>cascadeLayout('unknown'),/profile/i);
});
test('XB4b camera centred fits ignore yaw/pitch and snap all light axes', () => {
  const camera=new PerspectiveCamera(55,1,.1,1000),sun=new Vector3(.35,.8,.4).normalize(),l=cascadeLayout('T3');
  camera.position.set(0,3,0);camera.updateMatrixWorld();const a=fitCascade(0,camera,sun,l,{});
  for(let i=0;i<24;i++){camera.rotation.set(i*.11,i*Math.PI/12,i*.02);camera.updateMatrixWorld();assert.deepEqual(fitCascade(0,camera,sun,l,{}),a);}
  camera.position.set(a.center.x,a.center.y,a.center.z);camera.updateMatrixWorld();const b=fitCascade(0,camera,sun,l,{});
  camera.position.x+=b.texelM*.3;camera.updateMatrixWorld();assert.deepEqual(fitCascade(0,camera,sun,l,{}),b);
  assert.ok(a.near>0&&a.far>a.near);assert.ok(a.casterHeight>=80);
});
test('XB4b refresh has pinned stand/rotate/walk/motorbike/sun counts, no periodic refresh', () => {
  const l=cascadeLayout('T3'),camera=new PerspectiveCamera(55,1,.1,1000),sun=new Vector3(0,1,0);
  const state={},fits=l.live.concat(l.far).map(()=>({}));
  const step=(x,angle=0)=>{camera.position.set(x,0,0);camera.rotation.y=angle;camera.updateMatrixWorld();for(let i=0;i<fits.length;i++)fitCascade(i,camera,sun,l,fits[i]);return refreshPolicy(state,{layout:l,fits,sunDir:sun,position:camera.position});};
  assert.deepEqual(step(0).static,[true,true,true]);
  for(let n=0;n<600;n++)assert.deepEqual(step(0).static,[false,false,false]);
  for(let n=0;n<360;n++)assert.deepEqual(step(0,n*Math.PI/180).static,[false,false,false]);
  const count=(speed,seconds,start)=>{const c=[0,0,0];for(let n=1;n<=seconds*60;n++){const r=step(start+speed*n/60);r.static.forEach((v,i)=>{if(v)c[i]++;});}return c;};
  // 74/176 m reserved half-sizes -> strict >11.1/26.4 m snapped thresholds.
  assert.deepEqual(count(1.4,30,0),[3,1,0]);
  assert.deepEqual(count(14,20,42),[25,11,0]);
  sun.set(Math.sin(Math.PI/90),Math.cos(Math.PI/90),0);assert.deepEqual(step(322).static,[true,true,true]);
  assert.deepEqual(step(400).static,[true,true,true]);
  assert.deepEqual(refreshPolicy(state,{layout:l,fits,sunDir:sun,position:camera.position,invalidated:true}).static,[true,true,true]);
});
test('XB4b softness uses XD6 degrees, metres, texels and the fixed tap profile', () => {
  for(const [p,taps]of [['T3',12],['T2',8],['T2M',4]]){
    const l=cascadeLayout(p),fit=fitCascade(0,{position:{x:0,y:0,z:0},fov:55,aspect:1},{x:0,y:1,z:0},l,{}),k=softKernel(2.2,fit,p);
    assert.equal(k.taps,taps);assert.equal(k.radiusM,8*Math.tan(2.2*Math.PI/180));assert.equal(k.radiusTexels,Math.max(1,Math.min(4,k.radiusM/fit.texelM)));
    assert.equal(softKernel(0,fit,p).radiusTexels,1);assert.equal(softKernel(89,fit,p).radiusTexels,4);
  }
});
test('XB4b grazing light depth includes upstream casters 80 m above a receiver',()=>{
 const l=cascadeLayout('T3'),camera=new PerspectiveCamera(55,1,.1,1000);camera.position.set(0,3,0);camera.updateMatrixWorld();
 for(const elevation of [.8,.1,.01]){
  const sun=new Vector3(Math.sqrt(1-elevation*elevation),elevation,0),f=fitCascade(0,camera,sun,l,{}),distance=Math.hypot(f.eye.x-f.center.x,f.eye.y-f.center.y,f.eye.z-f.center.z);
  assert.ok(distance>80/elevation);assert.ok(f.far>distance+80/elevation);
 }
});
test('XB4b aerial bounds cover the same requested box in every cascade at fixed map sizes',()=>{
 const l=cascadeLayout('T3'),camera=new PerspectiveCamera(55,1,.1,1000);l.aerial={halfSize:180,center:{x:20,y:0,z:30}};camera.position.set(100,800,200);camera.updateMatrixWorld();
 for(let i=0;i<3;i++){const f=fitCascade(i,camera,{x:0,y:1,z:0},l,{});assert.equal(f.halfSize,180);assert.equal(f.mapSize,i===2?1024:2048);assert.ok(Math.abs(f.center.x-20)<=f.texelM*.5);assert.ok(Math.abs(f.center.z-30)<=f.texelM*.5);}
});
