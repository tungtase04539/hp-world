import test from 'node:test';
import assert from 'node:assert/strict';
import { safeLightRuns, propFootprint, propFitsCarriageway } from '../js/clearance.js';
import * as THREE from '../lib/three.module.js';
import {auditScene} from '../tools/qa/fixlamps_scene.js';

const context = {landH:2,groundHeight:()=>2,isWater:()=>false,surfaceAt:()=>0};
test('a road crossing between two valid posts splits the decorative span',()=>{
  const runs=safeLightRuns([[[0,0],[64,0]]],{...context,surfaceAt:(x)=>x>20&&x<28?.12:0});
  assert.equal(runs.length,2);
  for(const run of runs) for(let i=1;i<run.length;i++) assert.ok(!(run[i-1].x<20&&run[i].x>28));
});
test('kerb setback rejects near-road supports; sidewalks are valid and grounded',()=>{
  assert.equal(safeLightRuns([[[0,.4],[64,.4]]],{...context,surfaceAt:(x,z)=>z<0?.11:.25}).length,0);
  const runs=safeLightRuns([[[0,1],[64,1]]],{...context,surfaceAt:()=>.25});
  assert.ok(runs.length);assert.equal(runs[0][0].y,2.25);
});
test('water/invalid terrain breaks a run rather than reconnecting across it',()=>{
  for(const extra of [{isWater:x=>x>20&&x<28},{groundHeight:x=>x>20&&x<28?-2:2}]) {
    const runs=safeLightRuns([[[0,0],[64,0]]],{...context,...extra});
    assert.equal(runs.length,2);
  }
});
test('separate park edges never form a diagonal chord',()=>{
  const runs=safeLightRuns([[[0,0],[32,0]],[[64,20],[96,20]]],context);
  assert.equal(runs.length,2);assert.ok(runs[0].every(p=>p.z===0));assert.ok(runs[1].every(p=>p.z===20));
});
const attribute=(values,size=1)=>({count:values.length/size,getX:i=>values[i*size],getY:i=>values[i*size+1],getZ:i=>values[i*size+2]});
test('selected variant supports block the road; an overhead arm does not',()=>{
  const geometry={attributes:{position:attribute([0,0,0, 0,5,0, 3,5,0, 3,0,0],3),aVar:attribute([0,0,0,1])}};
  const foot=propFootprint(geometry,0);
  const road=x=>x>2;
  assert.ok(propFitsCarriageway(foot,{x:0,z:0},road));
  assert.equal(propFitsCarriageway(propFootprint(geometry,1),{x:0,z:0},road),false);
});
test('a long support footprint is checked after rotation/scale, not just its anchor',()=>{
  const foot=[[0,0],[2,0]],road=(x,z)=>z < -1;
  assert.ok(propFitsCarriageway(foot,{x:0,z:0},road));
  assert.equal(propFitsCarriageway(foot,{x:0,z:0,heading:Math.PI/2},road),false);
});
test('a low beam spanning a narrow road is rejected even with both ends off-road',()=>{
  const geometry={attributes:{position:attribute([-3,0,0, 3,0,0, 3,.3,.1],3)}};
  const foot=propFootprint(geometry);
  assert.equal(propFitsCarriageway(foot,{x:0,z:0},x=>Math.abs(x)<.5),false);
});
test('grounding measures the supporting base, not the centre of an overhead arm',()=>{
  const scene=new THREE.Scene(),geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0, .1,0,0, 0,5,0, 6,5,0],3));
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial());mesh.name='props_furniture';mesh.position.y=2.25;scene.add(mesh);
  const world={groundHeightNoDeck:()=>2,roadNet:{surfaceAt:x=>x<.5?.25:.12}};
  assert.equal(auditScene(scene,world,THREE).grounding.length,0);
  mesh.position.y+=.5;
  assert.equal(auditScene(scene,world,THREE).grounding.length,1,'entire support floats above the sidewalk');
  mesh.position.y=1.85;
  assert.equal(auditScene(scene,world,THREE).grounding.length,1,'entire support is buried below the sidewalk');
});
test('transparent foliage card corners do not replace a shrub planting root',()=>{
  const scene=new THREE.Scene(),g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([3,0,0,3,1,0,3.1,0,0],3));
  g.setAttribute('aPart',new THREE.Float32BufferAttribute([2,2,2],1));
  g.setAttribute('aG',new THREE.InstancedBufferAttribute(new Float32Array([0,0,1,1]),4));
  const mesh=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial(),1);mesh.name='props_green';
  mesh.setMatrixAt(0,new THREE.Matrix4().makeTranslation(0,2.25,0));scene.add(mesh);
  const world={groundHeightNoDeck:()=>2,roadNet:{surfaceAt:x=>x<.5?.25:0}};
  assert.equal(auditScene(scene,world,THREE).grounding.length,0);
  mesh.setMatrixAt(0,new THREE.Matrix4().makeTranslation(0,2.75,0));
  assert.equal(auditScene(scene,world,THREE).grounding.length,1);
});
