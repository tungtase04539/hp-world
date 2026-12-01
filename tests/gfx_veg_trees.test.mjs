import test from 'node:test';import assert from 'node:assert/strict';
import { buildFixture,compileMaterial } from '../tools/qa/gfx/xb6_shader_sha.mjs';
import { createTreeSeason } from '../js/gfx/veg/tree_season.js';
import { vegAtlasSource,setVegAtlasSource } from '../js/gfx/veg/atlas_source.js';
import { createSeason } from '../js/gfx/veg/season.js';
test('XB6 tree hook: attributes, calls and date pin',async()=>{
 const off=await buildFixture(undefined,false),on=await buildFixture(undefined,true);
 const trees=s=>s.children.filter(o=>o.name.startsWith('trees_')&&o.isInstancedMesh);
 assert.equal(trees(off.scene).length,trees(on.scene).length);
 const direct=s=>s.children.filter(o=>o.isMesh).length;assert.equal(direct(on.scene)-direct(off.scene),3);assert.equal(on.scene.children.filter(o=>o.userData.gfxSys==='veg').length,3);
 assert.equal(on.scene.children.filter(o=>o.isBatchedMesh&&o.name==='trees_near_batch').length,1);
 const offAttrs=trees(off.scene).map(o=>Object.keys(o.geometry.attributes).sort()),onAttrs=trees(on.scene).map(o=>Object.keys(o.geometry.attributes).filter(k=>k!=='aSeason').sort());assert.deepEqual(onAttrs,offAttrs);
 for(const o of trees(off.scene))assert.equal(o.geometry.hasAttribute('aSeason'),false);
 for(const o of trees(on.scene))assert.ok(o.geometry.hasAttribute('aSeason'));
 on.handle.setDate(6,10);assert.equal(on.handle.getDate().month,6);assert.equal(on.handle.getDate().day,10);
 assert.equal(on.handle.gfx2.season.preview,'06-10');
 on.handle.setSeason(.4);assert.deepEqual(on.handle.getDate().share,[.4,.4]);on.handle.setSeason(null);assert.equal(on.handle.gfx2.season.preview,null);
 globalThis.__hp={gfx:{profile:'T3',sentinel:17}};on.handle.gfx2.update(new on.THREE.PerspectiveCamera(),0);assert.equal(__hp.gfx.sentinel,17);assert.equal(__hp.gfx.profile,'T3');assert.ok(__hp.gfx.veg);delete globalThis.__hp;
});
test('XB6 tree season idle refill and atlas seam',async()=>{
 const {THREE}=await buildFixture(undefined,false);const season=createSeason({now:()=>Date.parse('2026-11-05')});
 const recs=Array.from({length:2000},(_,i)=>({x:i,z:i*2,sp:1})),jobs=[];
 let clockMs=0;const state=createTreeSeason({THREE,recs,season,schedule:fn=>jobs.push(fn),clock:()=>clockMs+=.25});state.flush();
 season.setPreview('dong');while(jobs.length) jobs.shift()({timeRemaining:()=>8});
 const c=season.channels('bang',state.hash(recs[0]));assert.ok(Math.abs(state.values[3]-c.red)<1e-6);
 const atlas={texture:new THREE.Texture(),cells:{bang:{red:[.1,.2,.3,.4]}},cellsAreSeasonal:true};
 setVegAtlasSource(()=>atlas);assert.equal(vegAtlasSource().cellsAreSeasonal,true);setVegAtlasSource(null);
 assert.equal(vegAtlasSource().cellsAreSeasonal,false);assert.ok(state.stats().maxSliceMs<=8.5);
});

test('XB6 season slices also bound visible buffer copies and cancellation',async()=>{
 const {THREE}=await buildFixture(undefined,false),season=createSeason({now:()=>Date.parse('2026-11-05')});
 const recs=Array.from({length:2048},(_,i)=>({x:i,z:0,sp:1})),jobs=[];
 const g={cap:recs.length,idx:Int32Array.from(recs,(_,i)=>i),mesh:{count:recs.length,geometry:new THREE.BufferGeometry()},aInst:new THREE.InstancedBufferAttribute(new Float32Array(recs.length*4),4)};
 let time=0;const state=createTreeSeason({THREE,recs,season,groups:[g],schedule:fn=>jobs.push(fn),clock:()=>time+=.25});
 season.setPreview('dong');let copySlices=0;while(jobs.length){if(state.stats().remaining===0)copySlices++;jobs.shift()({timeRemaining:()=>8});}
 assert.ok(copySlices>1,'visible array copies must yield too');assert.ok(state.stats().maxSliceMs<=4.5);
 for(let i=0;i<recs.length;i++)assert.ok(Math.abs(g.aSeason.getW(i)-season.channels(1,state.hash(recs[i])).red)<1e-6);
 season.setPreview('ha');state.dispose();for(const job of jobs)job({timeRemaining:()=>8});assert.equal(state.stats().pending,false);
});

test('XB6 atlas provider changes uniforms and sampling source without changing the shader family',async()=>{
 const {THREE,materials}=await buildFixture(undefined,true),mat=materials.find(r=>r[0]==='tree')[1];
 const before=compileMaterial(THREE,mat,'lambert'),key=mat.customProgramCacheKey(),texture=new THREE.Texture();
 assert.equal(vegAtlasSource().texture,mat.map);assert.equal(vegAtlasSource().cells.bang.green.length,4);
 try{setVegAtlasSource(()=>({texture,cellsAreSeasonal:true,cells:{bang:{green:[0,0,.25,.25],red:[.5,.5,.75,.75]}}}));
 const after=compileMaterial(THREE,mat,'lambert');assert.equal(mat.customProgramCacheKey(),key);assert.equal(after.vertexShader,before.vertexShader);assert.equal(after.fragmentShader,before.fragmentShader);assert.equal(after.uniforms.uVegSeasonal.value,1);assert.equal(mat.map,texture);assert.deepEqual(after.uniforms.uVegCells.value[1*5+3].toArray(),[.5,.5,.75,.75]);
 }finally{setVegAtlasSource(null);}
});
test('XB6 visible regroup data matches records, phase packing fits minimum WebGL2 attributes',async()=>{
 const {THREE,scene,handle}=await buildFixture(undefined,true);handle.setDate(12,28);handle.gfx2.state.flush();
 const camera=new THREE.PerspectiveCamera(60,1,.1,3000);camera.position.set(6070,4,6030);camera.lookAt(6070,6,6000);camera.updateMatrixWorld();
 const warn=console.warn;console.warn=()=>{};try{scene.onBeforeRender({capabilities:{isWebGL2:true},getRenderTarget:()=>null,getContext:()=>({getContextAttributes:()=>({antialias:false})})},scene,camera,null);}finally{console.warn=warn;}
 let sampled=0;for(const mesh of scene.children.filter(o=>o.name.startsWith('trees_')&&o.isInstancedMesh)){assert.ok(Object.keys(mesh.geometry.attributes).length+5<=16);
 const a=mesh.geometry.attributes.aSeason,inst=mesh.geometry.attributes.aInst;
 for(let k=0;k<mesh.count;k++){const x=mesh.instanceMatrix.array[k*16+12],r=handle.recs.find(r=>Math.abs(r.x-x)<.001);assert.ok(r);const c=handle.gfx2.season.channels(r.sp,handle.gfx2.state.hash(r));assert.ok(Math.abs(a.getX(k)-c.foliage)<1e-6);assert.ok(Math.abs(a.getW(k)-(r.sp===2?Math.min(.7,c.flower):c.red))<1e-6);assert.equal(Math.floor(inst.getZ(k)/8),r.sp);sampled++;}}
 assert.ok(sampled>5);
});
