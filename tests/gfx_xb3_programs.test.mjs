import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BufferGeometry,Float32BufferAttribute,InstancedMesh,MeshStandardMaterial,ShaderLib } from 'three';
import { createMaterialLibrary } from '../js/gfx/materials/library.js';
import { createChunks } from '../js/gfx/materials/chunks.js';
import { shaderTargets } from '../js/gfx/materials/city_pbr.js';
import { budgetFor } from '../js/gfx/budget.js';
const catalog=JSON.parse(fs.readFileSync(new URL('../content/gfx/materials.json',import.meta.url)));
const geometry=()=>new BufferGeometry().setAttribute('position',new Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));
test('XB3 fixed programs by profile, prepare explicit defaults and forbidden state',async()=>{
 for(const [profile,n]of [['T3',7],['T2',7],['T2M',7],['T1',4],['T0',3]]){
  const lib=createMaterialLibrary({profile,catalog,capacities:4});await lib.ready;
  assert.equal(lib.programKeys().length,n);assert.ok(n<=budgetFor(profile).programsOverBase);
  const lease=await lib.acquire(['wall_plaster_white_a']);const place=lib.place('wall_plaster_white_a');assert.notEqual(place.layer,null);
  for(const target of [geometry(),new InstancedMesh(geometry(),new MeshStandardMaterial(),2)]){
   lib.prepare(target);const g=target.geometry??target;for(const key of ['gfxLayer','gfxTint','gfxAux','color'])assert.ok(g.getAttribute(key),key);
   assert.deepEqual(Array.from(g.getAttribute('gfxAux').array.slice(0,4)),[0,0,0,1]);assert.equal(g.getAttribute('color').normalized,true);assert.ok(g.getAttribute('color').array.every(x=>x===255));
   lib.setInstance(target,0,'wall_plaster_white_a',{paintHex:'#A0C0B0',shelter:.8,mode:2,offset:[1,2]});assert.equal(g.getAttribute('gfxLayer').getX(0),place.layer);
  }
  const mat=lib.material(place.poolKey,'opaque');assert.equal(mat.vertexColors,true);assert.equal(mat.envMap,null);
  const wrongPoolLease=await lib.acquire(['door_grille_folding_a']),wrongTarget=new InstancedMesh(geometry(),mat,1);
  assert.throws(()=>lib.setInstance(wrongTarget,0,'door_grille_folding_a'),/pool\/program/);lib.release(wrongPoolLease);wrongTarget.geometry.dispose();wrongTarget.dispose();
  for(const opts of [{transparent:true},{vertexColors:false},{side:2},{flatShading:true},{alphaTest:.4},{fog:false},{instanceColor:true},{skinning:true},{defines:{NEW:1}}])assert.throws(()=>lib.material(place.poolKey,'opaque',opts));
  if(profile==='T1'||profile==='T0')assert.throws(()=>lib.material(place.poolKey,'cut'));
  if(profile==='T0')assert.equal(lib.decalBatch('rgba',2),null);if(profile==='T1')assert.equal(lib.decalBatch('poster',2),null);
  lib.release(lease);lib.dispose();
 }
});
test('XB3 chunk registry stable ordering, freezes at warm, targets exist in vendor',()=>{
 const a=createChunks(),b=createChunks();for(const r of [[a,['b','a']],[b,['a','b']]])for(const id of r[1])r[0].register('frag_pars',{id,code:`float ${id};`,uniforms:{}});
 assert.equal(a.hash(),b.hash());a.lock();assert.throws(()=>a.register('fog',{id:'late',code:''}));
 for(const [stage,targets]of Object.entries(shaderTargets))for(const target of targets)assert.ok(ShaderLib.standard[stage+'Shader'].includes('#include <'+target+'>'),target);
});
test('XB3 batch parameter feed preserves matrices and shares programs across batches',async()=>{
 const {BatchedMesh,BoxGeometry,Matrix4}=await import('three');
 const lib=createMaterialLibrary({profile:'T3',catalog,capacities:4});await lib.ready;const lease=await lib.acquire(['wall_plaster_white_a','wall_plaster_white_c']);
 const p=lib.place('wall_plaster_white_a'),g=new BoxGeometry(1,1,1);lib.prepare(g);const m=lib.material(p.poolKey,'opaque'),keys=lib.programKeys();
 for(let j=0;j<2;j++){
  const batch=new BatchedMesh(3,g.attributes.position.count,g.index.count,m),gid=batch.addGeometry(g),ids=[batch.addInstance(gid),batch.addInstance(gid),batch.addInstance(gid)];
  const matrix=new Matrix4().makeTranslation(3,4,5);batch.setMatrixAt(ids[2],matrix);const feed=lib.batchParams(batch);feed.set(ids[2],'wall_plaster_white_c',{shelter:.8,mode:3,offset:[2,4]});
  assert.equal(feed.texture,batch._matricesTexture);const restored=new Matrix4();batch.getMatrixAt(ids[2],restored);assert.deepEqual(restored.elements,matrix.elements);
  const base=feed.texture.image.width**2*4+ids[2]*8,a=feed.texture.image.data;assert.equal(a[base],lib.place('wall_plaster_white_c').layer);assert.ok(Math.abs(a[base+4]-.8)<1e-6);assert.deepEqual(Array.from(a.slice(base+5,base+8)),[3,2,4]);
  assert.deepEqual(lib.programKeys(),keys);batch.dispose();
 }
 lib.release(lease);g.dispose();lib.dispose();
});
test('XB3 shared wet uniform, diagnostic key and atomic overflow rollback',async()=>{
 const wetUniform={value:.3},original=globalThis.window.__hp;
 globalThis.window.__hp={gfx:{existing:'keep'}};
 const small={...catalog,materials:catalog.materials.filter(r=>r.family==='wall_plaster_white'),decals:[]};
 const lib=createMaterialLibrary({profile:'T1',catalog:small,capacities:2,wetUniform});await lib.ready;
 assert.equal(globalThis.window.__hp.gfx.existing,'keep');assert.equal(typeof globalThis.window.__hp.gfx.mat.info,'function');lib.wet.set(2);assert.equal(wetUniform.value,1);
 await assert.rejects(lib.acquire(['wall_plaster_white_a','wall_plaster_white_b','wall_plaster_white_c']),/pool overflow/);
 assert.equal(lib.stats().pools.reduce((sum,p)=>sum+p.used,0),0);
 const lease=await lib.acquire(['wall_plaster_white_a','wall_plaster_white_b']);lib.release(lease);assert.throws(()=>lib.release(lease));
 lib.dispose();assert.equal(globalThis.window.__hp.gfx.existing,'keep');assert.equal(globalThis.window.__hp.gfx.mat,undefined);globalThis.window.__hp=original;
});
test('XB3 decal batches preserve host roughness and keep poster cutoffs in one program',async()=>{
 const {Matrix4}=await import('three');const lib=createMaterialLibrary({profile:'T3',catalog,capacities:4});await lib.ready;
 const row=catalog.decals.find(r=>r.id==='dec_streak_dark'),lease=await lib.acquire([row.uid]);const mesh=lib.decalBatch('rgba',2);
 mesh.setDecal(0,{id:row.uid,hostId:'wall.plaster_paint',matrix:new Matrix4(),opacity:.6,flipX:true});
 const t=catalog.tokens.find(t=>t.id==='wall.plaster_paint'),a=mesh.geometry.getAttribute('gfxDecal');assert.ok(Math.abs(a.getX(0)-Math.min(1,(t.roughness[0]+t.roughness[1])/2+row.roughOffset))<1e-6);assert.ok(Math.abs(a.getY(0)-.6)<1e-6);assert.equal(a.getZ(0),1);assert.equal(mesh.material.depthWrite,false);assert.equal(mesh.material.premultipliedAlpha,true);
 assert.throws(()=>mesh.setDecal(0,{id:row.uid,hostId:'wall.plaster_paint',matrix:new Matrix4(),opacity:2}));lib.release(lease);lib.dispose();
});
