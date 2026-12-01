import test from 'node:test';
import assert from 'node:assert/strict';
import './net/register.mjs';
import {createShop4Scene,SHOP4_TEMPLATES} from '../js/interior/shop4.js';
import {SHOP_TYPE_META} from '../js/shared/v2/shop_sim.js';
import {ROOM_BUDGETS} from '../js/shared/interior.js';
import {Matrix4,Vector3} from 'three';
const renderer={getSize:t=>t.set(1280,720),setRenderTarget(){},render(){}};
const people=Array.from({length:16},(_,i)=>({x:3+i%4*4,z:4+Math.floor(i/4)*2}));
function actual(view){let calls=0,triangles=0;view.scene.traverse(o=>{if(o.isMesh&&(!o.isInstancedMesh||o.count)){calls++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);}});return {calls,triangles};}
function resources(view){const unique=new Set();view.scene.traverse(o=>{if(!o.isMesh)return;unique.add(o.geometry);unique.add(o.material);for(const v of Object.values(o.material))if(v?.isTexture)unique.add(v);if(o.isInstancedMesh)unique.add(o);});return [...unique];}
test('POL1 lamp taper: one closed indexed 16 segment shade, exact transform, finite normals',()=>{
 const v=createShop4Scene({shopType:'tra_da',gameHour:()=>21});try{
  const lamps=v.scene.children.filter(o=>o.name==='shop4-lamp');assert.equal(lamps.length,1);const lamp=lamps[0];assert.ok(lamp.isInstancedMesh);assert.equal(lamp.count,1);assert.equal(Array.isArray(lamp.material),false);
  const g=lamp.geometry;assert.equal(g.type,'CylinderGeometry','taper must replace cuboid');assert.deepEqual(g.parameters,{radiusTop:.32,radiusBottom:.5,height:1,radialSegments:16,heightSegments:1,openEnded:false,thetaStart:0,thetaLength:2*Math.PI});assert.equal(g.index.count/3,64);
  const p=g.attributes.position,radial=y=>Math.max(...Array.from({length:p.count},(_,i)=>Math.abs(p.getY(i)-y)<1e-6?Math.hypot(p.getX(i),p.getZ(i)):0));assert.ok(Math.abs(radial(.5)-.32)<1e-6);assert.ok(Math.abs(radial(-.5)-.5)<1e-6);assert.ok(radial(.5)<radial(-.5));
  assert.ok([...g.attributes.normal.array].every(Number.isFinite));const m=new Matrix4(),pos=new Vector3(),scale=new Vector3();lamp.getMatrixAt(0,m);pos.setFromMatrixPosition(m);scale.setFromMatrixScale(m);assert.deepEqual(pos.toArray(),[12,2.5999999046325684,7.5]);for(const [i,n]of [1.8,.4,1.2].entries())assert.ok(Math.abs(scale.toArray()[i]-n)<1e-6);
  assert.equal(lamp.material.color.getHexString(),'8a6a3c');assert.equal(lamp.material.emissive.getHexString(),'ffd9a8');assert.equal(lamp.material.roughness,.8);
 }finally{v.dispose();}
});
test('POL1 lamp emission: night <=.35, unchanged single unshadowed point light, day-night-day restoration',()=>{
 let hour=12;const v=createShop4Scene({shopType:'tra_da',gameHour:()=>hour});try{
  const lamp=v.scene.getObjectByName('shop4-lamp'),lights=v.scene.children.filter(o=>o.isPointLight);assert.equal(lights.length,1);const point=lights[0];assert.equal(point.distance,10);assert.equal(point.decay,2);assert.equal(point.castShadow,false);assert.deepEqual(point.position.toArray(),[12,2.32,7.5]);
  const state=()=>{v.render(renderer);return {emission:lamp.material.emissiveIntensity,point:point.intensity,colors:v.scene.children.filter(o=>o.isMesh).map(o=>o.material.color.toArray()),background:v.scene.background.toArray()};};
  const day=state();hour=21;const night=state();assert.ok(night.emission<=.35+1e-12,'night shade emission <= .35');assert.ok(night.emission>day.emission);assert.equal(day.emission,.15);assert.equal(night.point,28);assert.equal(day.point,0);hour=12;assert.deepEqual(state(),day);
 }finally{v.dispose();}
});
test('POL1 lamp budgets/disposal: ten templates x four tiers x five hours, 16 and 48 people',()=>{
 const templates=new Set();let maxCalls=0,maxTriangles=0;
 for(const [shopType,meta]of Object.entries(SHOP_TYPE_META)){templates.add(meta.template);for(const tier of [0,1,2,3]){
  let hour=12;const v=createShop4Scene({shopType,gameHour:()=>hour},tier);const owned=resources(v),disposed=new Map(owned.map(o=>[o,0]));for(const o of owned)o.addEventListener('dispose',()=>disposed.set(o,disposed.get(o)+1));
  try{v.update({people});for(hour of [0,6,12,18,21]){v.render(renderer);const count=actual(v);assert.deepEqual(count,v.counts);assert.ok(count.calls<=40&&count.triangles<=12000);assert.ok(count.calls<=ROOM_BUDGETS[tier].calls&&count.triangles<=ROOM_BUDGETS[tier].triangles);maxCalls=Math.max(maxCalls,count.calls);maxTriangles=Math.max(maxTriangles,count.triangles);}
   v.update({people:Array.from({length:48},(_,i)=>({x:i,z:7}))});const actors=v.scene.children.filter(o=>o.isInstancedMesh).at(-1);assert.equal(actors.count,48,'48 body parts = 16 rendered occupants');assert.deepEqual(actual(v),v.counts);
  }finally{v.dispose();v.dispose();}assert.equal(v.scene.children.length,0);assert.ok([...disposed.values()].every(n=>n===1),'every unique owned geometry/material/texture/instance disposed once');
 }}assert.equal(templates.size,Object.keys(SHOP4_TEMPLATES).length);console.log(JSON.stringify({maxCalls,maxTriangles,templates:[...templates]}));
});
