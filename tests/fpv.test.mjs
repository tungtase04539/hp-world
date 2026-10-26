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
