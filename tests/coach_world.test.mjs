import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../lib/three.module.js';
import { createWorldCoach } from '../js/coach/world.js';
test('real 3D projection, marker lifecycle and route overlay use the existing camera and path',()=>{
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1366/768,.1,1000);camera.position.set(0,3,10);camera.lookAt(0,3,0);camera.updateMatrixWorld();
  let layer;const world=createWorldCoach({scene,camera,surfaceY:()=>0},{registerLayer:(id,l)=>{layer=l;},unregisterLayer:()=>{layer=null;},getMapInfo:()=>({route:{points:[[0,0],[10,2],[20,5]]}})});
  world.point({x:0,z:0});assert.equal(scene.children.length,1);assert.equal(world.project({x:0,z:0}).behind,false);
  assert.equal(world.project({x:0,z:100}).behind,true);assert.ok(world.project({x:200,z:0}).x>1);
  const lines=[],ctx={beginPath(){},moveTo:(...p)=>lines.push(p),lineTo:(...p)=>lines.push(p),stroke(){},arc(){},fill(){}};
  layer.draw({ctx,project:(x,z)=>[x+1,z+1]});assert.deepEqual(lines,[[1,1],[11,3],[21,6]]);
  world.point({x:1,z:0});assert.equal(scene.children.length,1);world.clear();assert.equal(scene.children.length,0);assert.equal(layer,null);world.destroy();
});

test('world waypoint follows the tracked map destination instead of a lesson fallback',()=>{
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,.1,1000);camera.position.set(0,3,10);camera.lookAt(0,3,0);camera.updateMatrixWorld();
  const destination={x:17,z:-9,label:'Tracked quest'};
  const world=createWorldCoach({scene,camera,surfaceY:()=>0},{registerLayer:()=>{},unregisterLayer:()=>{},getMapInfo:()=>({destination,route:{points:[[0,0],[17,-9]]}})});
  world.point({x:-40,z:22});
  world.project({x:-40,z:22});
  assert.deepEqual([scene.children[0].position.x,scene.children[0].position.z],[destination.x,destination.z]);
  world.destroy();
});
