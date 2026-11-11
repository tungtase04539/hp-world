import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import '../net/register.mjs';
import * as THREE from 'three';
import {createMaterialLibrary} from '../../js/gfx/materials/library.js';
import {xb4Xb3Chunks,installMaterialPatches} from '../../js/gfx/xb4_install.js';
import {createClouds} from '../../js/gfx/sky/clouds.js';
import {createCloudShadow} from '../../js/gfx/sky/cloud_shadow.js';
import {createLightGrid} from '../../js/gfx/light/lightgrid.js';
import {createPuddles} from '../../js/gfx/weather/puddles.js';
import {createFog2Pass} from '../../js/gfx/weather/fog2.js';
import {createHomeMaterialPort} from '../../js/interior/home_material_port.js';
import {createHomeScene} from '../../js/interior/home.js';
import {installCanvasStubs} from './fixtures/nx54/legacy_snapshot.mjs';

const catalog=JSON.parse(fs.readFileSync(new URL('../../content/gfx/materials.json',import.meta.url)));
const furniture=JSON.parse(fs.readFileSync(new URL('../../content/v2/furniture.json',import.meta.url)));
installCanvasStubs();
function compile(material){
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
  material.onBeforeCompile(shader);return shader;
}

test('NX55 local-control analysis isolates the corrected metal and still detects changed surroundings',async t=>{
  const {compareCapture}=await import('./fixtures/nx55/analyze.mjs');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nx55-local-mask-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.writeFileSync(path.join(dir,'local.rgba'),Buffer.from([100,100,100,255,20,20,20,255,25,25,25,255]));
  fs.writeFileSync(path.join(dir,'base.rgba'),Buffer.from([120,120,120,255,20,20,20,255,25,25,25,255]));
  fs.writeFileSync(path.join(dir,'mask.rgba'),Buffer.from([148,148,148,255,0,0,0,255,0,0,0,255]));
  const a={image:{width:3,height:1,rgba:'local.rgba'},mask:{rgba:'mask.rgba'}},b={image:{width:3,height:1,rgba:'base.rgba'}};
  assert.equal(compareCapture(dir,a,b,{write:false}).meanAbs,20,'the actual metal change remains in the evidence');
  assert.equal(compareCapture(dir,a,b,{write:false,excludeMasked:true}).meanAbs,0,'only metal may change versus BASE');
  fs.writeFileSync(path.join(dir,'base.rgba'),Buffer.from([120,120,120,255,21,21,21,255,25,25,25,255]));
  assert.ok(compareCapture(dir,a,b,{write:false,excludeMasked:true}).meanAbs>0,'a changed non-metal pixel must fail the exact gate');
});
const source=shader=>[shader.vertexShader,shader.fragmentShader];
const digest=shader=>createHash('sha256').update(source(shader).join('\0')).digest('hex');

for(const tier of [1,3])for(const manifest of [false,true]){
  test(`NX55 T${tier} ${manifest?'manifest':'token'}: real home port excludes outdoor XB4 chunks and preserves the shared source`,async t=>{
    const profile='T'+tier,clouds=createClouds({profile}),grid=createLightGrid({profile}),fog=createFog2Pass({profile});
    const puddles=createPuddles({profile,wet:{wetness:1,rain:1,puddleFill:1}});
    t.after(()=>{clouds.dispose();grid.dispose();fog.dispose();puddles.dispose();});
    await Promise.all([clouds.ready,puddles.ready]);
    const sky=createCloudShadow({profile,clouds});
    const systems={sky:{patches:[sky.patch]},light:{patches:[grid.patch]},weatherFx:{puddles,patches:fog.riverFogVertexPatch?[fog.riverFogVertexPatch]:[]}};
    const entries=xb4Xb3Chunks(systems),options={profile,catalog,capacities:8,...(manifest?{texManifest:{rows:[],files:[]}}:{})};
    const library=createMaterialLibrary(options),control=createMaterialLibrary(options);
    t.after(()=>{library.dispose();control.dispose();});
    // An unrelated library extension must survive the indoor variant too.
    for(const lib of [library,control])lib.registerChunk('frag_pars',{id:'owner-extension',code:'// keep owner extension',uniforms:{ownerLive:{value:7}}});
    for(const e of entries)library.registerChunk(e.slot,e);
    await Promise.all([library.ready,control.ready]);
    const patches=installMaterialPatches(THREE,[sky.patch,grid.patch,...systems.weatherFx.patches],{shareOpaquePrograms:tier===1});
    t.after(()=>patches.dispose());
    const port=await createHomeMaterialPort({library,profile}),plainPort=await createHomeMaterialPort({library:control,profile});
    t.after(()=>{port.dispose();plainPort.dispose();});
    const src=library.material(library.place('flat:metal').poolKey),key=src.customProgramCacheKey(),keys=library.programKeys();
    const before=compile(src),borrowed=src.userData.gfx.uniforms.gfxWet;
    console.log('NX55_OUTDOOR_SHADER '+JSON.stringify({profile,manifest,key,sha256:digest(before)}));
    for(const e of entries){
      assert.ok(source(before).some(s=>s.includes(e.code)),e.id+' remains in outdoor shader');
      for(const [name,u]of Object.entries(e.uniforms??{}))assert.equal(before.uniforms[name],u);
    }
    for(const lib of [library,control])lib.wet.set(1);
    const view=createHomeScene({furniture,houseId:'townhouse',cell:'nhapho_t1',tier,materialPort:port});
    const reference=createHomeScene({furniture,houseId:'townhouse',cell:'nhapho_t1',tier,materialPort:plainPort});
    const local=createHomeScene({furniture,houseId:'townhouse',cell:'nhapho_t1',tier});
    t.after(()=>{view.dispose();reference.dispose();local.dispose();});
    const converted=[];view.scene.traverse(m=>{if(m.material?.userData?.nx54?.route==='converted')converted.push(m);});
    assert.ok(converted.length,'real home metal stays converted');
    for(const mesh of converted){
      const other=reference.scene.getObjectByName(mesh.name),shader=compile(mesh.material),expected=compile(other.material);
      assert.equal(digest(shader),digest(expected),'BASE regression: outdoor sky/light/puddle/fog code leaked into home metal');
      assert.ok(shader.fragmentShader.includes('// keep owner extension'));
      assert.equal(shader.uniforms.ownerLive,before.uniforms.ownerLive);
      for(const e of entries)for(const name of Object.keys(e.uniforms??{}))assert.equal(shader.uniforms[name],undefined,'outdoor uniform '+name);
      assert.equal(shader.uniforms.gfxWet,borrowed,'wet state remains shared and unmodified');
      assert.equal(borrowed.value,1);assert.notEqual(mesh.material.customProgramCacheKey(),key);
      assert.deepEqual(Array.from(mesh.geometry.getAttribute('gfxAux').array).filter((_,i)=>i%4===0),Array(mesh.count).fill(1));
      const localMetal=local.scene.getObjectByName(mesh.name).material;
      assert.doesNotMatch(source(compile(localMetal)).join('\n'),/gfx4a_|gfx4c_|gfx4d_/,'local G7 metal must also exclude outdoor prototype hooks');
    }
    assert.deepEqual(source(compile(src)),source(before),'port compilation must not mutate outdoor shader');
    assert.equal(src.customProgramCacheKey(),key);assert.deepEqual(library.programKeys(),keys);
    assert.equal(src.userData.nx54,undefined);
    view.dispose();reference.dispose();local.dispose();port.dispose();plainPort.dispose();
    assert.deepEqual(source(compile(src)),source(before),'release leaves outdoor composition intact');
  });
}
