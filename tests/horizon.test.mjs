import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../lib/three.module.js';
import {updateHorizon} from '../js/horizon.js';
const bounds={minX:-6900,maxX:48000,minZ:-6800,maxZ:24800};
test('overview far covers every map corner and raises near only aloft',()=>{
  const camera=new THREE.PerspectiveCamera(60,1.6,0.3,2600),scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0xffffff,0.00075);camera.position.set(0,2500,3500);
  updateHorizon(camera,scene,()=>4,bounds,true);
  for(const x of [bounds.minX,bounds.maxX])for(const z of [bounds.minZ,bounds.maxZ])assert.ok(camera.far>Math.hypot(x,z-3500,2496));
  assert.ok(camera.near>0.3);assert.ok(scene.fog.density>0&&scene.fog.density<0.0001);
  camera.position.y=5;scene.fog.density=0.00075;updateHorizon(camera,scene,()=>4,bounds,true);assert.equal(camera.near,0.3);assert.equal(scene.fog.density,0.00075);
});
test('default/off path and orthographic cameras retain projection and fog',()=>{
  const camera=new THREE.PerspectiveCamera(60,1,0.3,2600),scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0xffffff,0.00075);camera.position.y=2500;
  updateHorizon(camera,scene,()=>0,bounds,false);assert.equal(camera.far,2600);assert.equal(scene.fog.density,0.00075);
  const ortho=new THREE.OrthographicCamera(-1,1,1,-1,1,100);updateHorizon(ortho,scene,()=>0,bounds,true);assert.equal(ortho.far,100);
});
test('aloft haze preserves ENV5 weather extinction while clearing only the baseline air',()=>{
  const camera=new THREE.PerspectiveCamera(60,1,.3,2600),scene=new THREE.Scene();camera.position.y=600;
  scene.fog=new THREE.FogExp2(0xffffff,.00475);updateHorizon(camera,scene,()=>0,bounds,true);
  assert.ok(scene.fog.density>=.004);assert.ok(scene.fog.density<.00475);
});
test('autoQuality near-view fog does not restore the white horizon wall',()=>{
  const camera=new THREE.PerspectiveCamera(60,1,.3,2600),scene=new THREE.Scene();camera.position.y=600;
  scene.fog=new THREE.FogExp2(0xffffff,.0012);updateHorizon(camera,scene,()=>0,bounds,true,.0012);assert.ok(scene.fog.density<.0001);
  scene.fog.density=.0032;updateHorizon(camera,scene,()=>0,bounds,true,.0012);assert.ok(scene.fog.density>=.002);
});
