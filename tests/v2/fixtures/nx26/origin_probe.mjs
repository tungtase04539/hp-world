import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {fixture} from './node.mjs';

// Isolate the existing I1 origin calculation on both trees. This is NOT a
// successful capture or browser acceptance: no shutter/event DTO is fabricated.
// A complete caller camera only opens the base's existing pre-accept seam.
let current,read=0,log=[];
const clone=globalThis.structuredClone;
globalThis.structuredClone=(value,options)=>{
  const result=clone(value,options);
  if(Array.isArray(value)&&value.some(e=>e?.kind==='pose'))log=clone(value);
  return result;
};
let evidence;
try{await fixture(async f=>{
  current=f;await f.game.openPhoto();await f.boot();
  const offer=f.offer();f.nearby(offer.task);const runner=f.client.jobs.runner('chup_anh');
  await runner.start(offer,{root:f.root});f.advance(1000);f.click(`pose-${offer.task.brief.poseIndex}`);
  f.advance(1753);f.click(`pose-${(offer.task.brief.poseIndex+1)%3}`);
  f.advance(offer.task.durationMs);await runner.finish();
  assert.equal(log.length,2);assert.equal(Number.isInteger(log[0].atMs),false);
  const result=runner.snapshot().result;
  assert.equal(result.finished,true);assert.equal(result.valid,false);assert.ok(result.flags.includes('invalid_envelope'));
  evidence={probe:'I1 two-read origin with a 0.25 ms advance per read',clockReads:read,startedAt:runner.snapshot().startedAt,log,result,
    note:'No capture was produced. Complete caller ports only make the unchanged base seam reachable. This diagnoses jobs.js, not the NX26 regression test.'};
},{deps:{jobs:{clock:()=>current.mono+(++read)*.25,serviceMount:()=>({
  camera:{read(){const c=current.game.photoMode.camera,p=current.game.pState.pos;return {position:{x:p.x,y:p.y,z:p.z},camera:{x:c.position.x,y:c.position.y,z:c.position.z,qx:c.quaternion.x,qy:c.quaternion.y,qz:c.quaternion.z,qw:c.quaternion.w,fov:c.fov},landmarkId:null,tags:[]};},
    setPose(patch){const c=current.game.photoMode.camera,v=patch.camera??{};for(const k of ['x','y','z'])if(k in v)c.position[k]=v[k];c.quaternion.set(v.qx??c.quaternion.x,v.qy??c.quaternion.y,v.qz??c.quaternion.z,v.qw??c.quaternion.w).normalize();c.fov=v.fov??c.fov;c.updateProjectionMatrix();}},
  clock:{captureToElapsedMs:()=>NaN},openCamera:()=>current.game.openPhoto(),
})}}});}finally{globalThis.structuredClone=clone;}
if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(evidence,null,2)+'\n');
console.log(JSON.stringify(evidence));
