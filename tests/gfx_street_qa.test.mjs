import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const THREE = await import('three');
const {measureWireAlias} = await import('../tools/qa/gfx/wire_alias.mjs');
function fixture({fail=false}={}) {
 const camera=new THREE.PerspectiveCamera(60,1,.1,100),scene=new THREE.Scene();camera.position.set(4,2,6);
 const oldTarget={},views=[],switches=[];let target=oldTarget,disposed=false;
 const renderer={info:{autoReset:false},getRenderTarget:()=>target,setRenderTarget:t=>{target=t;if(t!==oldTarget)t.addEventListener('dispose',()=>{disposed=true;});},clear(){},render(){views.push(camera.position.toArray());},
  readRenderTargetPixels(_t,_x,_y,_w,_h,pixels){if(fail)throw new Error('readback failed');pixels.fill(Math.floor(camera.position.x*10)%256);}};
 const hp={THREE,renderer,camera,scene,gfx:{street:{setVisible(kind,on){switches.push({kind,on,position:camera.position.toArray()});}}}};
 return {hp,views,switches,oldTarget,get disposed(){return disposed;}};
}
test('wire alias subtracts the same background path and restores camera and culling origin',()=>{
 const f=fixture(),before=f.hp.camera.position.toArray(),q=f.hp.camera.quaternion.toArray();
 const r=measureWireAlias(f.hp,{frames:4,seconds:10,width:4,height:4});
 return r.then(result=>{
  assert.equal(result.alias,0);assert.equal(result.coverage,0);
  assert.deepEqual(f.views.slice(0,4),f.views.slice(4));
  assert.ok(f.switches.every(s=>JSON.stringify(s.position)===JSON.stringify(before)));
  assert.deepEqual(f.hp.camera.position.toArray(),before);assert.deepEqual(f.hp.camera.quaternion.toArray(),q);
  assert.equal(f.hp.renderer.getRenderTarget(),f.oldTarget);assert.equal(f.hp.renderer.info.autoReset,false);assert.equal(f.disposed,true);
 });
});
test('failed wire readback still restores the caller render target and camera',async()=>{
 const f=fixture({fail:true}),before=f.hp.camera.position.toArray();
 await assert.rejects(measureWireAlias(f.hp,{frames:4,width:4,height:4}),/readback failed/);
 assert.deepEqual(f.hp.camera.position.toArray(),before);assert.equal(f.hp.renderer.getRenderTarget(),f.oldTarget);
 assert.equal(f.hp.renderer.info.autoReset,false);assert.equal(f.disposed,true);assert.equal(f.switches.at(-1).on,true);
});
