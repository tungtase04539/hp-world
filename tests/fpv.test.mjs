import test from 'node:test';
import assert from 'node:assert/strict';
import {preferences,clampPitch,damp,rayTarget,headWeight} from '../js/fpv_math.js';
import {footprintIndex} from '../js/footprints.js';
import {updateHorizon} from '../js/horizon.js';
import * as THREE from '../lib/three.module.js';
test('view preferences survive storage and reject corrupt settings',()=>{
  const p=preferences({first:true,fov:900,sensitivity:-3,bob:'yes'});
  assert.equal(preferences(JSON.parse(JSON.stringify(p))).first,true);
  assert.equal(p.fov,95);assert.equal(p.sensitivity,.2);assert.equal(p.bob,false);
  assert.equal(preferences({},true).fov,68);assert.equal(preferences().fov,65);
});
test('pitch remains below vertical and smoothing is frame rate independent',()=>{
  assert.equal(clampPitch(9),1.4);assert.equal(clampPitch(-9),-1.4);assert.equal(clampPitch(NaN),0);
  assert.ok(Math.abs((1-damp(.02,.1))**2-(1-damp(.04,.1)))<1e-12);
});
test('head mask includes hair and head but preserves neck, body and hands',()=>{
  const skeleton={bones:['Head','Neck','Hair','LeftHand'].map(name=>({name}))};
  assert.equal(headWeight(skeleton,[0,1,2,3],[.5,.1,.3,.1],0),.8);
  assert.equal(headWeight(skeleton,[1,3,1,3],[.5,.5,0,0],0),0);
});
test('interaction ray rejects behind, distant and off-centre targets',()=>{
  const o={x:0,y:1.6,z:0},d={x:0,y:0,z:-1};
  assert.equal(rayTarget(o,d,{x:0,y:1.6,z:-3}),true);
  for(const t of [{x:0,y:1.6,z:1},{x:0,y:1.6,z:-6},{x:2,y:1.6,z:-3}])assert.equal(rayTarget(o,d,t),false);
});
test('short eye sweeps see a wall the normal boom step cannot sample',()=>{
  const fp=footprintIndex({rbData:{nB:1,floors:[2]},rbGrid:{at:(x)=>x>=2000.08&&x<=2001?0:-1}});
  assert.equal(fp.boom(2000,3.6,2000,1,0,0,.12),.12);
  assert.equal(fp.boom(2000,3.6,2000,1,0,0,.12,0,.025),0);
  assert.equal(fp.boom(2000,3.6,2000,1,0,0,2),1.2);
});
test('horizon preserves FPV near and restores third-person projection',()=>{
  const camera=new THREE.PerspectiveCamera(65,1.6,.06,6000),scene=new THREE.Scene();camera.position.y=4;
  camera.userData.fpv=true;updateHorizon(camera,scene,()=>2,{},true);assert.equal(camera.near,.06);
  camera.userData.fpv=false;updateHorizon(camera,scene,()=>2,{},true);assert.equal(camera.near,.3);
  assert.equal(preferences(null).first,false);
});
import {createHeadAdapter} from '../js/fpv_mask.js';
import {clearRoomEye} from '../js/fpv_math.js';
test('FPV rebuilds mask after repeated procedural outfit geometry changes and material replacement',()=>{
 const root=new THREE.Group(),mesh=new THREE.SkinnedMesh(),head=new THREE.Bone(),body=new THREE.Bone();head.name='Head';body.name='Spine';mesh.add(head,body);mesh.bind(new THREE.Skeleton([head,body]));root.add(mesh);
 const geometry=()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,1.7,0,0,1,0],3));g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute([0,0,0,0,1,0,0,0],4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute([1,0,0,0,1,0,0,0],4));return g;};
 mesh.geometry=geometry();let sharedDisposed=false;mesh.material.addEventListener('dispose',()=>sharedDisposed=true);const shared=mesh.material,depth=mesh.customDepthMaterial,patched=new Map(),adapt=createHeadAdapter(THREE,{group:root},{value:1},patched);
 for(let i=0;i<3;i++){
  adapt(mesh);const old=mesh.geometry,material=mesh.material;assert.deepEqual([...old.attributes.fpvHead.array],[1,0]);adapt(mesh);assert.equal(mesh.geometry,old);assert.equal(mesh.customDepthMaterial,depth);assert.equal(mesh.visible,true);
  let disposed=0;old.addEventListener('dispose',()=>disposed++);mesh.geometry=geometry();if(i===1)mesh.material=shared.clone();adapt(mesh);assert.equal(disposed,1);assert.deepEqual([...mesh.geometry.attributes.fpvHead.array],[1,0]);assert.ok(mesh.material!==shared);if(i!==1)assert.notEqual(mesh.material,material);
 }
 assert.equal(sharedDisposed,false);
 const shader={uniforms:{},vertexShader:"#include <begin_vertex>",fragmentShader:"#include <clipping_planes_fragment>"};mesh.material.onBeforeCompile(shader);assert.match(shader.fragmentShader,/discard/);assert.match(shader.vertexShader,/vFpvHead=fpvHead/);
});
test('room eye clears exact fitting walls, shelves and exits for solo/online and mall floors',()=>{
 const boxes=[{x:22,y:1.5,z:2,w:2.8,h:3,d:.2},{x:20.5,y:1.5,z:2,w:.15,h:3,d:3},{x:19,y:.8,z:4,w:3.6,h:1.6,d:.6},{x:-.12,y:1.4,z:7,w:.06,h:2.25,d:1.6}];
 for(const mode of ['solo','online'])for(const floor of [0,4.6])for(const [x,z] of [[22,2],[20.5,2],[19,4],[.25,7],[2,7]]){
  const eye={x,y:floor+1.62,z};clearRoomEye(eye,boxes,floor);
  for(const b of boxes)assert.ok(Math.abs(eye.x-b.x)>=b.w/2+.24||Math.abs(eye.z-b.z)>=b.d/2+.24,`${mode} ${floor} ${x},${z}`);
  assert.equal(eye.y,floor+1.62);const previous={...eye};clearRoomEye(eye,boxes,floor);assert.deepEqual(eye,previous);
 }
});
