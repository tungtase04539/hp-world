import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildBuildingChunks,materialPlacement} from '../js/gfx/kits/lod0.js';
import {createKitCellBatch,multiDrawSupported,chunkGeometry} from '../js/gfx/kits/batch.js';
import {createMaterialLibrary} from '../js/gfx/materials/library.js';
import {createKitEmitMaterial} from '../js/gfx/materials/kit_emit.js';
import {fixture,families,catalog,residency,profiles} from './fixtures/gfx_xb2a/inputs.mjs';
const fakeRenderer={capabilities:{getMaxAnisotropy:()=>1,maxTextureSize:4096},initTexture(){},extensions:{has:()=>false}};
test('XB2a pure grouping equals XB3 place, acquired remap and complete attributes',async()=>{
 for(const profile of profiles){const library=createMaterialLibrary({renderer:fakeRenderer,profile,catalog,residency,capacities:64});await library.ready;
  const options={profile,catalog,residency,capacities:64},used=new Set();
  // Check actual chunk UIDs from every family, rather than only one tube facade.
  for(const family of families)for(let seed=1;seed<=3;seed++)for(const chunk of buildBuildingChunks(fixture(family,seed),{profile,catalog,budget:{residency,capacities:64}}).chunks)for(const uid of chunk.uids){used.add(uid);const placed=library.place(uid);assert.deepEqual(materialPlacement(uid,options),{poolKey:placed.poolKey,kind:placed.kind},family+'/'+uid);assert.equal(chunk.poolKey,placed.poolKey);assert.equal(chunk.kind,placed.kind);}
  assert.ok(used.size>20);
  // Every core-usable catalogue row is covered even when the current fixture seed did not select it.
  for(const row of catalog.materials.filter(r=>r.renderClass!=='decal')){const placed=library.place(row.uid);assert.deepEqual(materialPlacement(row.uid,options),{poolKey:placed.poolKey,kind:placed.kind},row.uid);}

  const b=buildBuildingChunks(fixture('tube_old'),{profile,catalog,budget:{residency,capacities:64}});
  const ids=[...new Set(b.chunks.flatMap(c=>c.uids))],lease=await library.acquire(ids);library.tick(1000);
  for(const chunk of b.chunks){for(const uid of chunk.uids){const p=library.place(uid),pure=materialPlacement(uid,{profile,catalog,residency,capacities:64});assert.equal(chunk.poolKey,p.poolKey);assert.equal(chunk.kind,p.kind);assert.deepEqual(pure,{poolKey:p.poolKey,kind:p.kind});}
   const g=chunkGeometry(THREE,chunk,lease);const before=Object.keys(g.attributes).sort();library.prepare(g);assert.deepEqual(Object.keys(g.attributes).sort(),before);for(let v=0;v<chunk.positions.length/3;v++){assert.equal(g.attributes.gfxLayer.array[v],library.place(chunk.uids[chunk.gfxMat[v]]).layer);assert.equal(chunk.kitBld[v],4*(fixture('tube_old').rec.index+1));}g.dispose();}
  library.release(lease);library.dispose();
 }
});
test('XB2a cell add/remove/visibility and merged fallback retain building vertex data',async()=>{
 const library=createMaterialLibrary({renderer:fakeRenderer,profile:'T3',catalog,residency,capacities:64});await library.ready;
 const b=buildBuildingChunks(fixture('tube_old'),{profile:'T3',catalog,budget:{residency,capacities:64}}),c=b.chunks[0],lease=await library.acquire(c.uids);library.tick(1000);
 const batches=[true,false].map(multiDraw=>createKitCellBatch({THREE,library,profile:'T3',cell:{tx:-1,tz:2},poolKey:c.poolKey,kind:c.kind,capacity:{vertices:c.positions.length*4,indices:c.index.length*8,buildings:128},multiDraw}));
 for(const b of batches){b.add('same',c,lease);b.flush();}
 for(const name of ['position','normal','uv','color','gfxLayer','gfxTint','gfxAux','kitBld']){const merged=batches[1].mesh.geometry.attributes[name].array,batched=batches[0].mesh.geometry.attributes[name].array;assert.deepEqual(batched.slice(0,merged.length),merged,name+' BatchedMesh vs merged');}
 for(const b of batches){b.remove('same');b.flush();}assert.ok(batches[0].stats().optimizations>0);
 for(const batch of batches){batch.add('a',c,lease);assert.equal(batch.has('a'),true);assert.equal(batch.count(),1);batch.flush();assert.ok(batch.mesh.frustumCulled);assert.doesNotMatch(batch.mesh.name,/_-?\d+,-?\d+$/);assert.equal(batch.mesh.userData.gfxSys,'buildings');assert.equal(batch.mesh.userData.gfx2,true);batch.setVisible('a',false);batch.flush();batch.setVisible('a',true);batch.flush();assert.ok(batch.mesh.geometry.boundingSphere.radius>0);assert.equal(batch.stats().vertices,c.positions.length/3);batch.remove('a');batch.flush();assert.equal(batch.count(),0);assert.equal(batch.has('a'),false);batch.dispose();}
 assert.equal(multiDrawSupported(fakeRenderer),false);library.release(lease);library.dispose();
});
test('XB2a emit program key fixed, fog/tone mapping and always compiled dither',()=>{
 for(const profile of [...profiles,'T0']){const m=createKitEmitMaterial({profile,hourUniform:{value:20}});assert.equal(m.customProgramCacheKey(),'gfx2:xb2:emit:v2:'+profile);assert.equal(m.fog,true);assert.equal(m.depthWrite,true);assert.equal(m.toneMapped,true);const shader={uniforms:{},vertexShader:THREE.ShaderLib.basic.vertexShader,fragmentShader:THREE.ShaderLib.basic.fragmentShader};m.onBeforeCompile(shader);assert.match(shader.fragmentShader,/kitDitherKeep/);assert.ok(shader.uniforms.kitFade);m.dispose();}
});
