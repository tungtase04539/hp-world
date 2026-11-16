await import('./register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const THREE=await import('three');
const {createRemoteAvatars,encodeAppearance}=await import('../../js/net/remote_avatars.js');
const camera=new THREE.PerspectiveCamera(50,16/9,.1,400);camera.position.set(0,3,12);camera.lookAt(0,3,0);camera.updateMatrixWorld(true);
const matrixAt=(mesh,i,m=new THREE.Matrix4())=>m.fromArray(mesh.instanceMatrix.data.array,i*mesh.instanceMatrix.data.stride+mesh.instanceMatrix.offset);
function fixture(factory=createRemoteAvatars){
  const scene=new THREE.Scene(),ra=factory({scene,camera,tier:3,surfaceY:()=>2});
  const bytes=encodeAppearance({outfit:1,shirt:2,mask:false});bytes[4]=1;
  for(let i=1;i<=4;i++)ra.enter(i,{x:i*1.2,z:0,y:2,yaw:.1*i,spd:0,state:0},bytes,1000);
  ra.names([1,2,3,4].map(netId=>({netId,name:'Khach '+netId,badge:0})));ra.hide(4,true);ra.frame(.016,1000,camera.position);
  const spec={keep:new Set([1,2,4]),place:new Map([1,2,4].map(id=>[id,{x:id*2,y:2.35,z:3,yaw:1.1}])),emote:new Map([[1,1],[2,3],[4,1]])};
  return {scene,ra,spec};
}
test('NQTT3 stage renders consent minus blocks, no tags/rings; matrices/yaw/emotes and exact restoration',()=>{
  const {ra,spec}=fixture();assert.equal(typeof ra.stage,'function');
  const before=ra.stats(),poses=[1,2,3,4].map(id=>ra.debug(id)),mesh=ra.meshes.find(m=>m.name==='mp_ped');
  const transforms=Array.from({length:mesh.count},(_,i)=>matrixAt(mesh,i).elements);
  assert.equal(ra.stage(spec),true);assert.deepEqual([...spec.keep],[1,2]);
  for(let frame=0;frame<9;frame++)ra.frame(.1,1000+frame*100,camera.position);
  const during=ra.stats();assert.equal(during.drawn,2);assert.equal(during.tags,0);assert.equal(during.rings,0);assert.ok(during.drawCalls<=before.drawCalls);
  assert.equal(ra.tags.mesh.visible,false);assert.equal(mesh.count,2);
  const m=matrixAt(mesh,0);assert.ok(Math.abs(m.elements[12]-2)<1e-5);assert.ok(Math.abs(m.elements[13]-2.35)<1e-5);assert.ok(Math.abs(m.elements[14]-3)<1e-5);
  assert.ok(Math.abs(Math.atan2(m.elements[8],m.elements[10])-1.1)<1e-5);assert.ok(mesh.geometry.attributes.aWalk.getX(0)>1);
  assert.equal(ra.isHidden(4),true);ra.stage(null);ra.frame(0,1000,camera.position);
  assert.deepEqual([1,2,3,4].map(id=>ra.debug(id)),poses);assert.equal(ra.isHidden(4),true);assert.equal(ra.stats().drawn,before.drawn);
  for(let i=0;i<mesh.count;i++){matrixAt(mesh,i,m);assert.deepEqual(m.elements,transforms[i]);}
  ra.dispose();
});
test('NQTT3 stage keeps block changes, rejects malformed transforms, and hides a late arrival',()=>{
  const {ra,spec}=fixture();assert.equal(typeof ra.stage,'function');
  assert.equal(ra.stage({...spec,place:new Map()}),false);ra.stage(spec);
  const look=encodeAppearance({});look[4]=1;ra.enter(5,{x:0,z:0,y:2,yaw:0,spd:0,state:0},look,1000);ra.hide(2,true);ra.stage(spec);
  assert.equal(ra.stats().drawn,1,'re-applying the same spec enforces a block in the capture frame');ra.frame(.1,1100,camera.position);
  assert.equal(ra.stats().drawn,1);
  spec.keep.add(5);spec.place.set(5,{x:10,y:2.35,z:3,yaw:.4});spec.emote.set(5,3);ra.stage(spec);
  const ped=ra.meshes.find(m=>m.name==='mp_ped'),matrix=matrixAt(ped,1);assert.equal(ra.stats().drawn,2);assert.equal(matrix.elements[12],10);
  ra.stage(null);ra.frame(.1,1200,camera.position);assert.equal(ra.isHidden(2),true);assert.equal(ra.isHidden(4),true);assert.equal(ra.stats().drawn,3);ra.dispose();
});
test('NQTT3 stage hides loaded rigs and restores their transforms without extra draw calls',async()=>{
  // Use the production module with only the asset factory replaced by ready rigs.
  const key=Symbol.for('nqtt3.rigFactory'),rigs=[];
  globalThis[key]=()=>{const group=new THREE.Group(),mesh=new THREE.Mesh(new THREE.BoxGeometry(.4,1.7,.3),new THREE.MeshBasicMaterial());group.add(mesh);
    const rig={group,blob:{visible:false},n1Ready:true,n1Fallback:false,setGender(){},setOutfit(){},setCostumeOverride(){},setClubUniform(){},setNqExtras(){},playEmote(id){this.pose=id;},stopEmote(){this.pose=0;},sit(){},ride(){},setPhone(){},animate(){},tickEmote(dt){this.poseTime=(this.poseTime??0)+dt;},tickN1(){},disposeN1(){mesh.geometry.dispose();mesh.material.dispose();}};rigs.push(rig);return rig;};
  const url=new URL('../../js/net/remote_avatars.js',import.meta.url);
  const source=fs.readFileSync(url,'utf8').replace("import { makeN1Player } from '../n1_character.js';","const makeN1Player=globalThis[Symbol.for('nqtt3.rigFactory')];").replace(/from\s*(['"])(\.[^'"]+)\1/g,(_,q,p)=>'from '+q+new URL(p,url).href+q);
  const {createRemoteAvatars:factory}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  const scene=new THREE.Scene(),ra=factory({scene,camera,tier:3,surfaceY:()=>2});
  for(let i=1;i<=3;i++)ra.enter(i,{x:i,z:0,y:2,yaw:0,spd:0,state:0},encodeAppearance({}),1000);
  ra.frame(.1,1000,camera.position);const before=ra.stats().drawCalls,position=rigs[0].group.position.clone();
  assert.equal(typeof ra.stage,'function');ra.stage({keep:new Set([1]),place:new Map([[1,{x:4,y:2.35,z:4,yaw:.8}]]),emote:new Map([[1,3]])});for(let i=1;i<=8;i++)ra.frame(.1,1000+i*100,camera.position);
  assert.equal(rigs[0].group.position.x,4);assert.equal(rigs[0].group.position.y,2.35);assert.equal(rigs[0].group.rotation.y,.8);assert.equal(rigs[0].pose,3);assert.ok(rigs[0].poseTime>=.79,'loaded-rig clap advances to a visible pose before capture');
  assert.ok(rigs.slice(1).every(r=>!r.group.visible));assert.ok(ra.stats().drawCalls<=before);ra.stage(null);assert.deepEqual(rigs[0].group.position,position);ra.dispose();delete globalThis[key];
});
