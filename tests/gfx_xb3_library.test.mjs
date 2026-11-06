import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {ShaderLib,BoxGeometry,InstancedMesh,MeshStandardMaterial} from 'three';
import {createMaterialLibrary} from '../js/gfx/materials/library.js';
import {createChunks} from '../js/gfx/materials/chunks.js';
import {patchShader,REPLACE_TARGETS} from '../js/gfx/materials/city_pbr.js';
import {sizePools,kitClasses} from '../tools/gfx/material_budget.mjs';
import {BUDGET} from '../js/gfx/budget.js';import {predictFormat,chainBytes} from '../js/gfx/tex_formats.js';
const catalog=JSON.parse(fs.readFileSync(new URL('../content/gfx/materials.json',import.meta.url)));
test('XB3 fixed key set, immutable state, shared wet object and lifetime',async()=>{
 for(const profile of Object.keys(BUDGET)){
  const wet={value:0},lib=createMaterialLibrary({profile,catalog,wetUniform:wet,capacities:{default:8}});await lib.ready;
  assert.equal(lib.programKeys().length,profile==='T0'?3:profile==='T1'?4:7);
  assert.equal(lib.wet.uniform,wet);lib.wet.set(.5);assert.equal(wet.value,.5);
  const lease=await lib.acquire(['wall_plaster_white_a']);const p=lib.place('wall_plaster_white_a');assert.equal(typeof p.layer,'number');assert.equal(p.kind,'opaque');
  const m=lib.material(p.poolKey,p.kind);assert.ok(m.vertexColors);assert.equal(m.envMap,null);
  for(const bad of [{vertexColors:false},{side:123},{transparent:true},{instanceColor:true},{fog:false},{skinning:true}])assert.throws(()=>lib.material(p.poolKey,p.kind,bad));
  const inst=new InstancedMesh(new BoxGeometry(),m,2);lib.setInstance(inst,1,'wall_plaster_white_a',{shelter:.8,mode:2,offset:[3,4]});assert.equal(inst.geometry.getAttribute('gfxLayer').getX(1),p.layer);assert.ok(Math.abs(inst.geometry.getAttribute('gfxAux').getX(1)-.8)<1e-6);
  if(['T1','T0'].includes(profile)){assert.equal(lib.place('door_grille_folding_a').kind,'opaque');assert.throws(()=>lib.material(p.poolKey,'cut'));}
  assert.equal(lib.decalBatch('poster',2)===null,['T1','T0'].includes(profile));if(profile==='T0')assert.equal(lib.decalBatch('rgba',2),null);
  lib.release(lease);assert.ok(lib.info().fallbackPools.length);assert.ok(lib.stats().bytes>0);lib.dispose();assert.throws(()=>lib.place('wall_plaster_white_a'));
 }
});
test('XB3 chunk registry: deterministic hash, target checks, freeze at warm',()=>{
 const a=createChunks(),b=createChunks();a.registerChunk('frag_pars',{id:'b',code:'uniform float xb3B;'});a.registerChunk('vertex_pars',{id:'a',code:'// a'});b.registerChunk('vertex_pars',{id:'a',code:'// a'});b.registerChunk('frag_pars',{id:'b',code:'uniform float xb3B;'});assert.equal(a.hash(),b.hash());a.freeze();assert.throws(()=>a.registerChunk('fog',{id:'c',code:''}));assert.throws(()=>b.registerChunk('unknown',{id:'c',code:''}));
 for(const profile of Object.keys(BUDGET))for(const kind of ['opaque',...(['T1','T0'].includes(profile)?[]:['cut']),...(profile==='T0'?[]:['decal'])]){
 const shader={vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}};patchShader(shader,{profile,kind,chunks:b});assert.ok(shader.vertexShader.includes('texelFetch'));assert.ok(shader.fragmentShader.includes('sampler2DArray'));}
 for(const [stage,names]of Object.entries(REPLACE_TARGETS))for(const name of names)assert.ok(ShaderLib.standard[stage].includes('#include <'+name+'>'),name);
 assert.throws(()=>patchShader({vertexShader:'',fragmentShader:'',uniforms:{}},{profile:'T3',kind:'opaque',chunks:b}),/target/i);
});
test('XB3 residency: exact allocated capacities, paired tables and hard failure',()=>{
 const target=predictFormat('albedo',{bptc:true}),demand=[{key:'albedo:64x64',w:64,h:64,levels:7,layers:5,target,table:true}];
 const a=sizePools(demand,{budgetBytes:1e8,flatSlots:0});assert.equal(a.headroom,1.25);assert.equal(a.pools[0].capacity,8);assert.equal(a.pools[0].textureBytes,chainBytes(64,64,7,target,8));assert.equal(a.bytes,a.pools[0].textureBytes+8*8*16);
 const b=sizePools(demand,{budgetBytes:1,flatSlots:0});assert.equal(b.fits,false);assert.equal(b.headroom,1);assert.equal(b.pools[0].capacity,8);
 assert.throws(()=>sizePools([{...demand[0],layers:257}],{budgetBytes:1e8}),/256/);
});
test('XB3 static fence: inert imports and new files only',()=>{
 for(const file of fs.readdirSync(new URL('../js/gfx/materials/',import.meta.url))){const text=fs.readFileSync(new URL('../js/gfx/materials/'+file,import.meta.url),'utf8');assert.ok(!/isWebGL2|LuminanceFormat|getContext\(['"]webgl['"]/.test(text));for(const m of text.matchAll(/(?:from\s*|import\s*)['"]([^'"]+)['"]/g))assert.ok(m[1]==='three'||m[1].startsWith('three/addons/')||m[1].startsWith('.'),m[1]);}
});

test('XB3 configured residency boots T0 with ground pools and rejects unbudgeted pools on demand',async()=>{
 const residency=JSON.parse(fs.readFileSync(new URL('../content/gfx/material_residency.json',import.meta.url)));
 const lib=createMaterialLibrary({profile:'T0',catalog,residency});await lib.ready;
 assert.ok(lib.info().pools.length);assert.ok(lib.info().pools.every(p=>p.key.startsWith('albedo')));
 const flat=lib.place('metal.stainless');assert.ok(lib.info().pools.some(p=>p.key===flat.poolKey));
 const wide=catalog.materials.find(r=>r.srcW!==r.srcH);assert.ok(wide);
 await assert.rejects(lib.acquire([wide.uid]),/Missing fixed residency capacity/);
 const ground=await lib.acquire(['road_asphalt_a']);await ground.ready;assert.ok(lib.place('road_asphalt_a').layer!=null);
 lib.release(ground);lib.dispose();
});
test('XB3 concurrent leases share queued uploads, and paired slots survive RGB/alpha LRU reuse',async()=>{
 const rows=['wall_plaster_white_a','wall_plaster_white_c','door_grille_folding_a'].map(id=>catalog.materials.find(r=>r.id===id));
 const small={...catalog,materials:rows,decals:[]};const lib=createMaterialLibrary({profile:'T2',catalog:small,capacities:{default:1}});await lib.ready;
 const [a,b]=await Promise.all([lib.acquire([rows[0].uid]),lib.acquire([rows[0].uid])]);
 assert.equal(a.slots[0].layer,b.slots[0].layer);assert.equal(lib.stats().pools.find(p=>p.key.startsWith('nrao:')).used,1);
 lib.release(a);assert.notEqual(lib.place(rows[0].uid).layer,null);lib.release(b);
 const c=await lib.acquire([rows[2].uid]);lib.release(c);
 const d=await lib.acquire([rows[1].uid]);lib.release(d);
 const again=await lib.acquire([rows[0].uid]);assert.equal(again.slots[0].layer,0);assert.equal(lib.place(rows[0].uid).layer,0);lib.release(again);lib.dispose();
});

test('XB3 residency reads generic part.m and explicit material classes across kit dialects',()=>{
 const classes=kitClasses({modules:[{parts:[{m:'stucco'},{m:'roofMetal'},{m:'glass'},{m:'emit'}]}],materials:{base:{class:'wall_tile_glazed'}}},catalog);
 for(const name of ['wall.stucco','roof.sheet','door.glass','wall.tile'])assert.ok(classes.includes(name),name);
 assert.ok(!classes.includes('prop.sign_panel'));assert.ok(kitClasses({modules:[{m:'wall'}]},catalog).includes('wall.plaster'));
});
