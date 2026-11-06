import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, MeshStandardMaterial, InstancedMesh, InstancedBufferAttribute, Matrix4, Scene } from 'three';
import { headlightClassFor, createHeadlights } from '../js/gfx/light/headlights.js';
test('XB4c 256 headlight seeds are frozen deterministic XD6 classes with 60/40 share',()=>{
 let n=0;for(let seed=0;seed<256;seed++){const a=headlightClassFor(seed);assert.equal(a,headlightClassFor(seed));assert.ok(Object.isFrozen(a));assert.ok(Object.isFrozen(a.color));assert.ok(['V_HEAD_HALOGEN','V_HEAD_LED'].includes(a.id));if(a.id==='V_HEAD_HALOGEN')n++;}assert.ok(Math.abs(n-256*.6)<=3);
});
test('XB4c headlights read aOpt and vehicle/world matrices without modifying them',()=>{
 const geom=new BoxGeometry(),vehicle=new InstancedMesh(geom,new MeshStandardMaterial(),2),matrix=new Matrix4().makeTranslation(10,1,20);vehicle.userData.gfxSys='traffic';vehicle.position.x=2;vehicle.setMatrixAt(0,matrix);vehicle.setMatrixAt(1,new Matrix4().makeTranslation(500,0,0));geom.setAttribute('aOpt',new InstancedBufferAttribute(new Float32Array([8192*217+33,8192*2]),1));const scene=new Scene();scene.add(vehicle);scene.updateMatrixWorld(true);
 const before=Array.from(vehicle.instanceMatrix.array),opt=Array.from(geom.attributes.aOpt.array),seeds=[];const h=createHeadlights({profile:'T3',classFor:s=>{seeds.push(s);return headlightClassFor(s);}});h.update({scene,playerPos:{x:0,z:0},night:1});assert.deepEqual(seeds,[217]);assert.equal(h.sources.length,2);assert.equal(h.sources[0].type,headlightClassFor(217).id);assert.ok(h.sources[0].x>=11&&h.sources[0].x<=13);assert.deepEqual(Array.from(vehicle.instanceMatrix.array),before);assert.deepEqual(Array.from(geom.attributes.aOpt.array),opt);h.dispose();
 for(const profile of ['T1','T0']){const off=createHeadlights({profile});off.update({scene,playerPos:{x:0,z:0},night:1});assert.equal(off.sources.length,0);off.dispose();}geom.dispose();vehicle.material.dispose();
});
