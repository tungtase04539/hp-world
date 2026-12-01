import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { performance } from 'node:perf_hooks';
import { createMaterialLibrary } from '../../js/gfx/materials/library.js';
import { createTokens } from '../../js/gfx/materials/tokens.js';
import { startWorldMeshes } from '../../js/v2/world_meshes.js';
import { fixture, tableNames, materialIds } from './fixtures/nx05/runtime.mjs';
import { signature,hash } from './fixtures/nx05/signatures.mjs';

const tables = Object.fromEntries(tableNames.map(n=>[n,JSON.parse(fs.readFileSync(new URL(`../../content/v2/${n}.json`,import.meta.url)))]));
const catalog=JSON.parse(fs.readFileSync(new URL('../../content/gfx/materials.json',import.meta.url)));
const baseline=()=>JSON.parse(fs.readFileSync(new URL('./fixtures/nx05/legacy_signatures.json',import.meta.url)));
const adapter=()=>import('../../js/v2/world_material_port.js');
const used=lib=>lib.stats().pools.reduce((n,p)=>n+p.used,0);
const round=n=>Math.round(n*1000)/1000;
async function resources(profile='T1',ids=materialIds,extra={}) {
  const library=createMaterialLibrary({catalog,profile,capacities:8,...extra});await library.ready;
  const {createWorldMaterialPort}=await adapter();
  const port=await createWorldMaterialPort({library,profile,materialIds:ids});while(library.tick());
  return {library,port};
}

// This regression deliberately imports no new adapter: BASE must fail because
// its real constructor ignores materialPort, rather than because a file is absent.
test('NX05 binds every actual visible cell mesh with final geometry before insertion',()=>{
  for(const tier of [1,3]) {
    const f=fixture(tables,tier), bound=new Set(), inserted=[], descriptors=[], releases=[];
    f.scene.addEventListener('childadded',({child})=>{
      if(child.name==='g15-street')child.addEventListener('childadded',({child:mesh})=>inserted.push({mesh,bound:bound.has(mesh)}));
    });
    const materialPort={version:1,bind(mesh,d){
      assert.equal(mesh.parent,null);
      assert.equal(d.owner.name,'g15-street');assert.equal(d.cell,mesh.userData.cell);
      assert.equal(d.class,mesh.userData.materialClass);assert.equal(d.profile,tier===1?'T1':'T3');
      assert.equal(d.uv,mesh.geometry.attributes.uv);assert.equal(d.aSurface,mesh.geometry.attributes.aSurface);
      assert.equal(d.paint.length,mesh.geometry.attributes.position.count);
      assert.equal(d.surface.length,d.paint.length*2);
      assert.ok(Object.isFrozen(d)&&Object.isFrozen(d.paint)&&Object.isFrozen(d.surface));
      assert.ok(mesh.geometry.boundingBox&&mesh.geometry.boundingSphere);
      assert.ok(d.atlas&&Array.isArray(d.atlas.rects));
      assert.ok(d.fixedState&&d.feature);bound.add(mesh);descriptors.push(d);
      let released=false;
      return {material:mesh.material,route:['concrete','metal','soft'].includes(d.class)?'converted':'local',update({hour}){assert.ok(Number.isFinite(hour));},release(){if(!released){released=true;releases.push(mesh);}}};
    },dispose(){assert.fail('the renderer must never dispose a supplied port');}};
    const world=startWorldMeshes(f.ctx,f.game,{document:null,materialPort});
    try {
      const actual=world.root.children.filter(m=>m.isMesh);
      assert.ok(actual.length>0);
      assert.equal(bound.size,actual.length,'materialPort must bind every actual visible cell mesh before insertion (BASE ignored option)');
      assert.equal(inserted.length,actual.length);assert.ok(inserted.every(e=>e.bound));
      assert.equal(descriptors.length,actual.length);
    }finally{world.dispose();world.dispose();}
    assert.equal(releases.length,bound.size);assert.equal(f.scene.children.length,0);
  }
});

test('NX05 Provides and required producer/XB3 exports remain machine readable',async()=>{
  const required={
    'js/v2/world_meshes.js':['export\\s+function\\s+startWorldMeshes\\b','export\\s+function\\s+streetPlacementPlan\\b','export\\s+function\\s+streetModelParts\\b','aSurface','export\\s+function\\s+startWorldMeshes\\([^)]*\\bmaterialPort\\b'],
    'js/v2/world_material_port.js':['export\\s+const\\s+WORLD_MATERIAL_PORT_VERSION\\s*=\\s*1\\b','export\\s+async\\s+function\\s+createWorldMaterialPort\\b'],
    'js/gfx/materials/library.js':['export\\s+function\\s+createMaterialLibrary\\b','function\\s+prepare\\(target\\)','function\\s+setInstance\\(target,index,id,','async\\s+function\\s+acquire\\(ids\\)','function\\s+release\\(lease\\)'],
    'content/gfx/materials.json':['"materials"\\s*:'],
    'tools/ci_brand_grep.mjs':['export\\s+function\\s+scanBrandText\\b'],
    'docs/v2/NX05_WORLD_MATERIAL.md':['NX05_WORLD_MATERIAL_V1'],
  };
  for(const [file,patterns]of Object.entries(required))for(const re of patterns)assert.match(fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8'),new RegExp(re,'m'),file+' :: '+re);
  assert.equal((await adapter()).WORLD_MATERIAL_PORT_VERSION,1);
});

test('NX05 no-port geometry/color/UV/aSurface/bounds/placements/calls equal untouched BASE at every D7 anchor',()=>{
  const base=baseline();assert.equal(base.base,'5d9d16b0eb71b39715564d277b8f945ad47f00f5');
  for(const tier of [0,1,2,3]){
    const f=fixture(tables,tier),start=performance.now(),world=startWorldMeshes(f.ctx,f.game),build=performance.now()-start;
    let ms=0;
    try {for(const [i,row]of world.plan.entries()){
      Object.assign(f.pos,row.pose);const begin=performance.now();world.update(true);ms+=performance.now()-begin;
      const s=signature(world),expected=base.tiers[tier][i];assert.equal(row.id,expected.id);assert.equal(hash(s),expected.digest,`legacy tier${tier} ${row.id}`);
      assert.equal(world.stats().bindingCount,0);assert.equal(world.stats().materialRoutes.converted,0);
    }}finally{world.dispose();}
    console.log('NX05_METRICS '+JSON.stringify({route:'legacy',tier,profile:tier<2?'T1':'T3',anchors:base.tiers[tier].length,buildMs:round(build),rebuildTotalMs:round(ms),rebuildMeanMs:round(ms/base.tiers[tier].length)}));
  }
});

test('NX05 real catalog/library feeds every vertex, all six classes and every tier/profile without geometry or paint drift',async()=>{
  const tokens=createTokens(catalog),base=baseline();
  for(const [tier,profile]of [[0,'T0'],[1,'T1'],[2,'T2'],[2,'T2M'],[3,'T3']]){
    const {library,port}=await resources(profile),f=fixture(tables,tier),seen=new Set(),keys=new Set();
    let vertices=0,peakCalls=0,peakTriangles=0,peakCells=0,peakAttributes=0;
    const capturing={...port,bind(mesh,d){
      const color=mesh.geometry.attributes.color,paint=Array.from(color.array),binding=port.bind(mesh,d),g=mesh.geometry;
      seen.add(d.class);keys.add(binding.material.customProgramCacheKey());
      assert.equal(binding.route,['concrete','metal','soft'].includes(d.class)?'converted':'local');
      assert.equal(g.attributes.aSurface,d.aSurface);assert.equal(g.attributes.uv,d.uv);
      for(const [key,value]of Object.entries(d.fixedState))assert.equal(binding.material[key],value,key);
      if(binding.route==='converted'){
        const p=library.place(materialIds[d.class]);assert.equal(binding.material.userData.gfx.poolKey,p.poolKey);assert.equal(binding.material.userData.gfx.kind,p.kind);
        for(const [key,size]of [['gfxLayer',1],['gfxTint',3],['gfxAux',4]]){assert.equal(g.attributes[key].itemSize,size);assert.equal(g.attributes[key].count,d.paint.length);assert.ok(!g.attributes[key].isInstancedBufferAttribute);}
        assert.equal(g.attributes.nx05Paint,color);assert.deepEqual(Array.from(g.attributes.nx05Paint.array),paint);
        assert.ok(g.attributes.color.normalized&&g.attributes.color.array.every(v=>v===255));
        for(let v=0;v<d.paint.length;v++){
          assert.equal(g.attributes.gfxLayer.getX(v),p.layer);
          const tint=tokens.tintFor(d.paint[v],tokens.resolve(materialIds[d.class]));
          for(let k=0;k<3;k++)assert.ok(Math.abs(g.attributes.gfxTint.array[v*3+k]-tint[k])<1e-5);
          assert.deepEqual(Array.from(g.attributes.gfxAux.array.slice(v*4,v*4+4)),[0,3,0,0]);
        }
        vertices+=d.paint.length;
        const shader={vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader,uniforms:{}};
        binding.material.onBeforeCompile(shader);
        assert.match(shader.vertexShader,/attribute float gfxLayer/);assert.match(shader.vertexShader,/attribute vec3 gfxTint/);
        assert.match(shader.fragmentShader,/gfxAlbedoLin=gfxHasTint/);assert.match(shader.fragmentShader,/: vNx05Paint;/);assert.match(shader.fragmentShader,/roughnessFactor=vNx05Surface.x;/);assert.match(shader.fragmentShader,/float metalnessFactor=vNx05Surface.y;/);
        assert.match(shader.fragmentShader,/roughnessFactor=mix\(roughnessFactor,vGfx2.z,gfxWetFactor\)/);
        assert.equal(shader.uniforms.gfxWet,library.wet.uniform);
        const source=library.material(p.poolKey,p.kind);assert.notEqual(source,binding.material);assert.equal(source.side,THREE.FrontSide);assert.equal(source.alphaTest,['T0','T1'].includes(profile)?0:catalog.render.cutAlphaTest);
        assert.equal(source.customProgramCacheKey().includes('nx05'),false);assert.equal(source.map,null);
        const sourceShader={vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader,uniforms:{}};source.onBeforeCompile(sourceShader);assert.doesNotMatch(sourceShader.vertexShader,/nx05Paint/);
      }else{
        assert.equal(g.attributes.gfxLayer,undefined);assert.equal(g.attributes.color,color);
        const shader={vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader,uniforms:{}};binding.material.onBeforeCompile(shader);
        assert.match(shader.fragmentShader,/#include <roughnessmap_fragment>\nroughnessFactor=vSurface.x;/);assert.match(shader.fragmentShader,/#include <metalnessmap_fragment>\nmetalnessFactor=vSurface.y;/);
        if(d.class==='glass'){assert.equal(binding.material.transparent,tier>=2);assert.equal(binding.material.opacity,tier>=2?.35:1);assert.equal(binding.material.depthWrite,tier<2);}
        if(['sign','emit'].includes(d.class)){assert.equal(binding.material.map,d.atlas.texture);assert.equal(binding.material.alphaTest,.2);assert.equal(binding.material.polygonOffset,true);}
        if(d.class==='emit')assert.equal(binding.material.emissiveMap,d.atlas.texture);
      }
      assert.equal(d.atlas.rects.reduce((n,r)=>n+r.count,0),d.paint.length);
      return binding;
    }};
    const begin=performance.now(),world=startWorldMeshes(f.ctx,f.game,{materialPort:capturing}),build=performance.now()-begin;
    let ms=0;
    try {for(const [i,row]of world.plan.entries()){
      Object.assign(f.pos,row.pose);const start=performance.now();world.update(true);ms+=performance.now()-start;
      assert.equal(hash(signature(world)),base.tiers[tier][i].digest,`port ${profile} ${row.id}`);
      const s=world.stats(),p=port.stats();assert.equal(p.bindings,s.calls);assert.equal(p.clones,s.calls);assert.deepEqual(p.routes,s.materialRoutes);assert.equal(p.attributeBytes,s.adapterAttributeBytes);
      assert.equal(s.ownedAdapterClones,s.calls);assert.equal(p.routes.converted+p.routes.local,s.calls);assert.ok(p.sharedTexturePoolBytes>0);
      peakCalls=Math.max(peakCalls,s.calls);peakTriangles=Math.max(peakTriangles,s.triangles);peakCells=Math.max(peakCells,s.cells.length);peakAttributes=Math.max(peakAttributes,p.attributeBytes);
      for(const m of world.root.children)if(m.userData.materialClass==='emit'){
        f.setHour(10);world.update();assert.equal(m.material.emissiveIntensity,0);f.setHour(21);world.update();assert.equal(m.material.emissiveIntensity,1);
      }
    }
    assert.deepEqual([...seen].sort(),['concrete','metal','soft','glass','sign','emit'].sort());
    assert.ok(vertices>1000);assert.ok(keys.size<=4,'stable feature keys across cells/rebuilds');
    Object.assign(f.pos,{x:10000,z:10000});world.update();assert.equal(world.stats().calls,0);assert.equal(port.stats().bindings,0);assert.equal(port.stats().attributeBytes,0);
    console.log('NX05_METRICS '+JSON.stringify({route:'port',tier,profile,vertices,peakCells,peakCalls,peakTriangles,peakAttributes,programKeys:[...keys].sort(),routes:port.stats().totalRoutes,buildMs:round(build),rebuildTotalMs:round(ms),rebuildMeanMs:round(ms/world.plan.length),sharedTexturePoolBytes:port.stats().sharedTexturePoolBytes}));
    }finally{world.dispose();port.dispose();assert.equal(port.stats().clones,0);assert.equal(port.stats().leases,0);assert.equal(used(library),0);library.dispose();}
  }
});

test('NX05 tint-enabled canonical rows retain original sRGB paint through real gfxTint, including the manifest hook',async()=>{
  for(const manifest of [undefined,{rows:[],files:[]}]){
    const ids={...materialIds,concrete:'XD5/wall_plaster_white_a',metal:'XD2-F10-12/f11_wall_alu_panel',soft:'XD5/wall_plaster_white_a'};
    const {library,port}=await resources('T3',ids,{texManifest:manifest}),f=fixture(tables,3),w=startWorldMeshes(f.ctx,f.game,{materialPort:port});
    let fed=0;
    try {for(const row of w.plan){Object.assign(f.pos,row.pose);w.update();for(const mesh of w.root.children){const g=mesh.geometry;if(!g.attributes.gfxTint)continue;fed++;
      const p=library.place(ids[mesh.userData.materialClass]),source=library.material(p.poolKey,p.kind),table=source.userData.gfx.uniforms.gfxTable.value,typ=table.image.data.slice((5*table.image.width+p.layer)*4,(5*table.image.width+p.layer)*4+3);
      for(let i=0;i<g.attributes.position.count;i++)for(let k=0;k<3;k++)assert.ok(Math.abs(g.attributes.gfxTint.array[i*3+k]*Math.max(typ[k],.000001)-g.attributes.nx05Paint.array[i*3+k])<1e-5);
      const shader={vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader,uniforms:{}};mesh.material.onBeforeCompile(shader);
      if(manifest)assert.match(shader.vertexShader,/if\(vGfx3.w>1.5\)vGfxTint\*=max\(vGfx5.rgb/);
    }}assert.ok(fed>100);}finally{w.dispose();port.dispose();assert.equal(used(library),0);library.dispose();}
  }
});

test('NX05 two owners and two adapters share one real library without invalidating survivors',async()=>{
  const {library,port}=await resources('T3'),{createWorldMaterialPort}=await adapter();
  const portB=await createWorldMaterialPort({library,profile:'T3',materialIds});while(library.tick());
  const externalLease=await library.acquire([materialIds.concrete]);
  const a=fixture(tables,3),b=fixture(tables,3),A=startWorldMeshes(a.ctx,a.game,{materialPort:port}),B=startWorldMeshes(b.ctx,b.game,{materialPort:portB});
  try{
    const expected=hash(signature(B)),before=used(library);assert.ok(before>0);
    A.dispose();A.dispose();port.dispose();port.dispose();assert.equal(used(library),before);
    assert.equal(hash(signature(B)),expected);
    for(let i=0;i<6;i++){
      Object.assign(b.pos,{x:10000,z:10000});B.update();assert.equal(portB.stats().bindings,0);
      Object.assign(b.pos,{x:-858.64,z:152.66});B.update();assert.equal(hash(signature(B)),expected);
    }
    portB.dispose();assert.equal(portB.stats().leases,1,'early caller disposal defers lease until bindings release');
    b.setHour(9);B.update();assert.ok(B.root.children.length>0);
  }finally{A.dispose();B.dispose();port.dispose();portB.dispose();assert.equal(library.place(materialIds.concrete).layer,externalLease.slots[0].layer,'unrelated caller lease remains live');library.release(externalLease);assert.equal(used(library),0);assert.equal(portB.stats().leases,0);library.dispose();}
  const shared=await resources('T1'),x=fixture(tables),y=fixture(tables),X=startWorldMeshes(x.ctx,x.game,{materialPort:shared.port}),Y=startWorldMeshes(y.ctx,y.game,{materialPort:shared.port});
  X.dispose();assert.equal(shared.port.stats().bindings,Y.stats().calls);Y.update(true);Y.dispose();shared.port.dispose();assert.equal(used(shared.library),0);shared.library.dispose();
});

test('NX05 later-cell bind/rebuild failures clean staged resources and retry at the same position',async()=>{
  const {library,port}=await resources('T3'),f=fixture(tables,3),descriptors=[],geometries=[];
  Object.assign(f.pos,{x:10000,z:10000});let fail=false,firstCell;
  const broken={...port,bind(mesh,d){
    firstCell??=d.cell;geometries.push(mesh.geometry);descriptors.push(d);
    if(fail&&d.cell!==firstCell){fail=false;throw Error('later_cell_bind_failure');}
    return port.bind(mesh,d);
  }};
  const w=startWorldMeshes(f.ctx,f.game,{materialPort:broken});
  const target=baseline().tiers[3].find(r=>r.cells>=2&&r.calls>=7),row=w.plan.find(r=>r.id===target.id);
  Object.assign(f.pos,row.pose);fail=true;
  try{
    assert.throws(()=>w.update(),/later_cell_bind_failure/);assert.equal(port.stats().bindings,w.stats().calls);assert.ok(w.stats().calls>0,'previous complete cell remains consistent');
    w.update();assert.equal(hash(signature(w)),target.digest,'same-position retry must rebuild failed signature');
    // A failure in an already populated cell keeps its complete old mesh set.
    const old=w.root.children.slice(),before=hash(signature(w));let reject=true;
    const baseBind=broken.bind;broken.bind=(mesh,d)=>{if(reject){reject=false;throw Error('populated_cell_failure');}return baseBind(mesh,d);};
    // Move across an actual cutoff that changes a selection in an existing cell.
    const near=w.plan.find(r=>r.cell===old[0].userData.cell);
    Object.assign(f.pos,{x:near.pose.x+near.radius+.01,z:near.pose.z});
    assert.throws(()=>w.update(),/populated_cell_failure/);assert.ok(old.some(m=>m.parent===w.root));assert.equal(port.stats().bindings,w.stats().calls);
    w.update();assert.ok(w.stats().calls>=0);
    Object.assign(f.pos,row.pose);w.update();assert.equal(hash(signature(w)),before);
  }finally{w.dispose();assert.equal(port.stats().bindings,0);port.dispose();assert.equal(used(library),0);library.dispose();}

  const second=await resources('T1'),bad=fixture(tables),seen=[],canvases=[];let n=0;
  const doc={createElement(name){const canvas=globalThis.document.createElement(name);canvases.push(canvas);return canvas;}};
  const throwing={...second.port,bind(mesh,d){let disposed=false;mesh.geometry.addEventListener('dispose',()=>disposed=true);seen.push(()=>disposed);if(++n===3)throw Error('constructor_bind_failure');return second.port.bind(mesh,d);}};
  try{assert.throws(()=>startWorldMeshes(bad.ctx,bad.game,{document:doc,materialPort:throwing}),/constructor_bind_failure/);assert.equal(bad.scene.children.length,0);assert.ok(seen.every(check=>check()));assert.equal(second.port.stats().bindings,0);assert.equal(canvases.length,1);assert.equal(canvases[0].width,1);assert.equal(canvases[0].height,1);}
  finally{second.port.dispose();assert.equal(used(second.library),0);second.library.dispose();}
});

test('NX05 invalid ports/results/thenables and malformed descriptors fail closed with cleanup',async()=>{
  const f=fixture(tables);
  for(const bad of [{version:2,bind(){},dispose(){}},{version:1,bind(){}}])assert.throws(()=>startWorldMeshes(f.ctx,f.game,{materialPort:bad}),/invalid_world_material_port/);
  // A caller forgetting to await acquisition must not leak an unhandled
  // rejection, even if the Promise happens to advertise the protocol fields.
  for(const bad of [Promise.reject(Error('unready_port')),Object.assign(Promise.reject(Error('thenable_port')),{version:1,bind(){},dispose(){}}),Promise.resolve({dispose(){assert.fail('caller owns the unready port');}})])assert.throws(()=>startWorldMeshes(f.ctx,f.game,{materialPort:bad}),/invalid_world_material_port/);
  await new Promise(resolve=>setImmediate(resolve));assert.equal(f.scene.children.length,0);
  for(const result of [null,{material:new THREE.MeshStandardMaterial(),route:'local',update(){},release(){}},{material:new THREE.MeshStandardMaterial(),route:'converted',update:async()=>{},release(){}}]){
    let releases=0,binds=0;
    const p={version:1,dispose(){assert.fail();},bind(mesh){binds++;return result?{...result,release(){releases++;}}:result;}};
    assert.throws(()=>startWorldMeshes(f.ctx,f.game,{materialPort:p}),/invalid_world_material_binding|synchronous/);assert.equal(f.scene.children.length,0);
    if(result)assert.equal(releases,binds);result?.material.dispose();
  }
  let lateRelease=0;assert.throws(()=>startWorldMeshes(f.ctx,f.game,{materialPort:{version:1,dispose(){},bind(){return Promise.resolve({release(){lateRelease++;}});}}}),/synchronous/);await Promise.resolve();await Promise.resolve();assert.equal(lateRelease,1);
  for(const method of ['bind','update','release']){
    const invalid={version:1,dispose(){},bind(mesh){
      if(method==='bind')return Promise.reject(Error('invalid_async_bind'));
      return {material:mesh.material,route:'converted',update(){if(method==='update')return Promise.reject(Error('invalid_async_update'));},release(){if(method==='release')return Promise.reject(Error('invalid_async_release'));}};
    }};
    if(method==='release'){const w=startWorldMeshes(f.ctx,f.game,{materialPort:invalid});assert.throws(()=>w.dispose(),/world_material_dispose_failed/);w.dispose();}
    else assert.throws(()=>startWorldMeshes(f.ctx,f.game,{materialPort:invalid}),/synchronous/);
    await new Promise(resolve=>setImmediate(resolve));assert.equal(f.scene.children.length,0);
  }
  const {library,port}=await resources();
  try{
    for(const alter of [d=>({...d,paint:['#123456']}),d=>({...d,surface:Object.freeze([NaN])}),d=>({...d,profile:'T3'}),d=>({...d,uv:null}),d=>({...d,atlas:{texture:null,rects:[]}}),d=>({...d,fixedState:{...d.fixedState,transparent:true}})]){
      const p={...port,bind(mesh,d){return port.bind(mesh,Object.freeze(alter(d)));}};
      assert.throws(()=>startWorldMeshes(f.ctx,f.game,{materialPort:p}),/NX05:/);assert.equal(port.stats().bindings,0);assert.equal(port.stats().attributeBytes,0);assert.equal(f.scene.children.length,0);
    }
    const originalSet=library.setInstance;let count=0;
    library.setInstance=(...args)=>{if(++count===5)throw Error('vertex_feed_failure');return originalSet(...args);};
    assert.throws(()=>startWorldMeshes(f.ctx,f.game,{materialPort:port}),/vertex_feed_failure/);assert.equal(port.stats().bindings,0);assert.equal(port.stats().clones,0);
    library.setInstance=originalSet;
    const w=startWorldMeshes(f.ctx,f.game,{materialPort:port});w.dispose();
  }finally{port.dispose();assert.equal(used(library),0);library.dispose();}
});

test('NX05 acquisition abort/reject and canonical/profile validation restore real pool refs',async()=>{
  const {createWorldMaterialPort}=await adapter(),lib=createMaterialLibrary({catalog,profile:'T1',capacities:8});await lib.ready;
  const controller=new AbortController();controller.abort();
  await assert.rejects(createWorldMaterialPort({library:lib,profile:'T1',materialIds,signal:controller.signal}));assert.equal(used(lib),0);
  for(const changes of [{profile:'T3'},{materialIds:{...materialIds,metal:'invented'}},{materialIds:{...materialIds,metal:'XD5/metal_mesh_fence'}},{materialIds:{concrete:materialIds.concrete}}]){
    await assert.rejects(createWorldMaterialPort({library:lib,profile:'T1',materialIds,...changes}),/NX05:/);assert.equal(used(lib),0);
  }
  const acquire=lib.acquire.bind(lib),abort=new AbortController();let acquired;
  lib.acquire=async ids=>{acquired=await acquire(ids);abort.abort();return acquired;};
  await assert.rejects(createWorldMaterialPort({library:lib,profile:'T1',materialIds,signal:abort.signal}));assert.ok(acquired);assert.equal(used(lib),0);lib.acquire=acquire;
  lib.dispose();
  const small=createMaterialLibrary({catalog,profile:'T1',capacities:1});await small.ready;
  await assert.rejects(createWorldMaterialPort({library:small,profile:'T1',materialIds}),/pool overflow/i);assert.equal(used(small),0);small.dispose();
});

test('NX05 removal/dispose observer failures still release every binding, geometry and atlas',async()=>{
  const {library,port}=await resources(),f=fixture(tables),disposed=[],canvases=[];
  const doc={createElement(name){const canvas=globalThis.document.createElement(name);canvases.push(canvas);return canvas;}};
  const w=startWorldMeshes(f.ctx,f.game,{document:doc,materialPort:port});
  for(const mesh of w.root.children){mesh.geometry.addEventListener('dispose',()=>{disposed.push(mesh);if(disposed.length===1)throw Error('geometry_observer');});mesh.material.addEventListener('dispose',()=>{throw Error('material_observer');});}
  w.root.addEventListener('childremoved',()=>{throw Error('removal_observer');});
  port.dispose();
  assert.throws(()=>w.dispose(),/world_material_dispose_failed/);w.dispose();
  assert.equal(disposed.length,4);assert.equal(f.scene.children.length,0);assert.equal(port.stats().bindings,0);assert.equal(port.stats().leases,0);assert.equal(canvases[0].width,1);assert.equal(canvases[0].height,1);
  port.dispose();assert.equal(used(library),0);library.dispose();
});
