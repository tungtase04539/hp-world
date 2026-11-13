import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildStreetDressing} from '../js/gfx/street/index.js';
import {input} from './fixtures/gfx_xb5b8/integration.mjs';
import {budgetFor} from '../js/gfx/budget.js';
import {buildStreetVisuals} from '../js/gfx/street/render.js';
import {mixed,rendererDouble,libraryDouble,manifest} from './fixtures/gfx_xb5b6/scene.mjs';
import {recording,deferred} from './fixtures/gfx_xb5b7/recording.mjs';

const message='Street dressing resident resources exceed whole-profile budget';
const profile='T3',limit=budgetFor(profile).gfx2TexMiB*1048576;
function fixturePlan(){
 const plan=structuredClone(mixed(profile));
 plan.items.push({id:'test-pole',item:'pole_round_85',kind:'pole',pass:1,cell:'0:0',x:20,y:2,z:24,yaw:0});
 plan.wires.push({id:'test-wire',kind:'span',cell:'0:0',d:.02,pts:[20,7,24,24,7,24]});
 return plan;
}
function environment({fontGate}={}){
 const shared=libraryDouble(profile),record=recording({fontGate}),resident={allocated:0,cpuRetainedBytes:0};
 // The external pool grows during warming, after the resident cells and ink
 // exist. Starting over budget would correctly reject demand before allocation.
 let warmed=false;
 shared.library.stats=()=>{const live=warmed?resident:{allocated:0,cpuRetainedBytes:0};return {...live,pools:[{key:'test:albedo',...live}]};};
 const camera=new THREE.PerspectiveCamera();camera.position.set(24,4,24);camera.lookAt(40,4,24);
 const options={renderer:rendererDouble(),...shared,texManifest:manifest,signs:{...record.options,autoSchedule:true},
  camera,registerWarm:()=>{warmed=true;return ()=>{};}};
 return {shared,record,resident,options};
}
function checkResources(resources,expected){
 assert.ok(resources,'resident budget failure must retain its pre-cleanup resources');
 assert.equal(resources.limitBytes,limit);
 assert.equal(resources.fits,false);assert.equal(resources.complete,true);
 assert.deepEqual(resources.failedInequalities.map(row=>row.key),expected);
 for(const key of ['texture','cpuBacking']){
  const row=resources.checks[key],used=key==='texture'?resources.textureBytes+resources.sharedTextureBytes:resources.cpuBackingBytes+resources.sharedCpuBackingBytes;
  assert.equal(row.usedBytes,used);assert.equal(row.limitBytes,limit);
  assert.equal(row.marginBytes,limit-used);assert.equal(row.excessBytes,Math.max(0,used-limit));
  assert.equal(row.marginPercent,100*(limit-used)/limit);assert.equal(row.fits,used<=limit);
 }
 const {kit,wires,dressing,signs,bikes,decals}=resources.owners;
 assert.ok(kit.geometryBytes>0&&wires.geometryBytes>0);
 assert.equal(resources.geometryBytes,[kit,wires,dressing,signs,bikes,decals].reduce((n,r)=>n+r.geometryBytes,0)+signs.sourceBufferBytes);
 assert.equal(resources.cpuBackingBytes,kit.geometryBytes+wires.geometryBytes+dressing.geometryBytes+signs.cpuBackingBytes+bikes.cpuBackingBytes+decals.geometryBytes);
 assert.equal(resources.textureBytes,signs.textureBytes+bikes.textureBytes);
 assert.ok(dressing.batches.length>0);assert.ok(dressing.batches.every(b=>b.material&&b.name&&b.geometryBytes>0));
 assert.ok(signs.pages>0&&signs.cpuBytes>0&&signs.sourceBufferBytes>0);
 assert.ok(bikes.gpuBytes>0&&bikes.cpuBytes>0&&bikes.geometryBytes>0);
 assert.ok(decals.geometryBytes>0);
 assert.equal(resources.shared.pools[0].owner,'sharedMaterialLibrary');
 assert.equal(resources.shared.pools[0].key,'test:albedo');
 assert.equal(resources.shared.allocated,resources.sharedTextureBytes);
 assert.equal(resources.shared.cpuRetainedBytes,resources.sharedCpuBackingBytes);
}
for(const [label,allocated,cpuRetainedBytes,failed] of [
 ['texture',limit,0,['texture']],['cpu',0,limit,['cpuBacking']],['both',limit,limit,['texture','cpuBacking']],
])test('GBRg activation captures '+label+' overage before disposing real owners',async()=>{
 const e=environment();Object.assign(e.resident,{allocated,cpuRetainedBytes});
 const api=buildStreetVisuals(fixturePlan(),e.options);let captured;
 try{
  await assert.rejects(api.ready,error=>{
   assert.equal(error.message,message);captured=error.resources;checkResources(captured,failed);return true;
  });
  const stats=api.frameStats();assert.equal(stats.ready,false);assert.equal(stats.failure.message,message);
  assert.equal(stats.failure.phase,'ready');assert.deepEqual(stats.failure.resources,captured);
  assert.equal(api.meshes.length,0);assert.equal(e.shared.leases.size,0);assert.equal(e.shared.refs.disposed,0);
  e.resident.allocated=0;assert.equal(captured.sharedTextureBytes,allocated,'failure is a detached snapshot');
  assert.equal(e.record.warm.size,0);
 }finally{api.dispose();}
});

test('GBRg update retains both inequalities and owner bytes after a successful activation',async()=>{
 const e=environment(),api=buildStreetVisuals(fixturePlan(),e.options);
 try{
  await api.ready;const initial=api.frameStats();assert.ok(initial.resources.fits);assert.equal(initial.failure,null);
  Object.assign(e.resident,{allocated:limit,cpuRetainedBytes:limit});let captured;
  assert.throws(()=>api.update({position:{x:24,y:4,z:24}}),error=>{
   assert.equal(error.message,message);captured=error.resources;checkResources(captured,['texture','cpuBacking']);return true;
  });
  const stats=api.frameStats();assert.equal(stats.failure.phase,'update');assert.deepEqual(stats.failure.resources,captured);
  assert.equal(stats.ready,false);assert.equal(api.meshes.length,0);assert.equal(e.shared.leases.size,0);
 }finally{api.dispose();}
});

test('GBRg street settlement and frame failure retain the real activation diagnostic',async t=>{
 const previous=globalThis.location;globalThis.location={hostname:'localhost',search:'?qa=1'};
 t.after(()=>{if(previous===undefined)delete globalThis.location;else globalThis.location=previous;});
 const e=environment();Object.assign(e.resident,{allocated:limit,cpuRetainedBytes:limit});
 const api=buildStreetDressing(input(),{scene:new THREE.Scene(),streetProfile:profile,renderer:e.options.renderer,
  streetVisualsFactory:()=>buildStreetVisuals(fixturePlan(),e.options)});
 t.after(()=>api.dispose());
 const check=error=>{assert.equal(error.message,message);checkResources(error.resources,['texture','cpuBacking']);return true;};
 const pending=assert.rejects(api.whenSettled({timeoutMs:10000}),check);
 api.update(new THREE.PerspectiveCamera());await pending;
 checkResources(api.frameStats().failure.resources,['texture','cpuBacking']);
 await assert.rejects(api.whenSettled(),check);
});

test('GBRg pending frame resources include real owners while font readiness is held',async t=>{
 const previous=globalThis.location;globalThis.location={hostname:'localhost',search:'?qa=1'};
 t.after(()=>{if(previous===undefined)delete globalThis.location;else globalThis.location=previous;});
 const fontGate=deferred(),e=environment({fontGate}),owners=[];
 const api=buildStreetDressing(input(),{scene:new THREE.Scene(),streetProfile:profile,renderer:e.options.renderer,
  streetVisualsFactory:()=>{const owner=buildStreetVisuals(fixturePlan(),e.options);owners.push(owner);return owner;}});
 t.after(()=>{api.dispose();fontGate.resolve();});api.update(new THREE.PerspectiveCamera());
 const deadline=Date.now()+5000;
 while((owners.length<2||owners.some(owner=>!owner.frameStats().resources.geometryBytes))&&Date.now()<deadline)
  await new Promise(resolve=>setTimeout(resolve,5));
 assert.equal(owners.length,2);assert.ok(owners.every(owner=>owner.frameStats().resources.geometryBytes>0));
 const stats=api.frameStats();assert.equal(stats.ready,false);assert.equal(stats.failure,null);
 assert.ok(stats.resources?.cpuBackingBytes>0,'pending resource residency must remain observable before font readiness');
 assert.equal(stats.resources.owners.length,2);assert.ok(stats.resources.owners.every(owner=>owner.kit.geometryBytes>0&&owner.wires.geometryBytes>0));
});
