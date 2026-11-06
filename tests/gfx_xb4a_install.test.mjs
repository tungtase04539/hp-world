import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { Scene, FogExp2, Color, Mesh, BoxGeometry, MeshBasicMaterial, BackSide, Vector3 } from 'three';
import { installSky2 } from '../js/gfx/sky/index.js';
import { skyColorJS } from '../js/gfx/sky/sky2.js';
import { xd6TextureBudget } from '../js/gfx/sky/clouds.js';
import { BUDGET } from '../js/gfx/budget.js';
import { pickVariant } from '../js/gfx/tex_formats.js';

test('XB4a installer adds only its dome; existing fog, lights, HPSky and environment stay owned by the caller',async()=>{
  const scene=new Scene(),fog=scene.fog=new FogExp2(),environment=scene.environment={sentinel:'env'},background=scene.background=new Color(.1,.2,.3),old=new Mesh(new BoxGeometry(),new MeshBasicMaterial());old.material.name='HPSky';scene.add(old);
  const existing=globalThis.window.__hp;globalThis.window.__hp={gfx:{sentinel:1}};const registered=[],removed=[];
  const install=installSky2({scene,profile:'T0',seed:3,registerWarm:entry=>{registered.push(entry);return()=>removed.push(entry.id);}});await install.ready;
  try{assert.deepEqual(scene.children,[old,install.sky2.mesh]);assert.equal(scene.fog,fog);assert.equal(scene.background,background);assert.equal(scene.environment,environment);assert.deepEqual(Object.keys(window.__hp.gfx).sort(),['sentinel','sky']);assert.equal(registered.length,2);assert.deepEqual(registered.map(e=>e.targets),[['scene'],['post']]);assert.equal(install.sky2.mesh.renderOrder,1e6);assert.equal(install.sky2.mesh.material.side,BackSide);assert.equal(install.sky2.mesh.material.depthWrite,false);assert.equal(install.sky2.envMaterial.uniforms.uEnv.value,1);
    const sunDir=new Vector3(.2,.8,.3).normalize();install.update({dt:1,gameDt:0,hours:12,doy:171,sunDir,weather:{state:'clear'}});assert.deepEqual(install.sky2.uniforms.uSunDir.value.toArray(),sunDir.toArray());assert.equal(scene.fog,fog);assert.equal(scene.environment,environment);assert.equal(install.patches[0],install.cloudShadow.patch);
  }finally{install.dispose();install.dispose();assert.deepEqual(scene.children,[old]);assert.equal(removed.length,2);assert.deepEqual(window.__hp.gfx,{sentinel:1});globalThis.window.__hp=existing;old.geometry.dispose();old.material.dispose();}
});
test('XB4a dedicated X0e budget selects the authored cloud sizes without mutating generic texture policy',async()=>{
  const rules=JSON.parse(await fs.readFile(new URL('../tools/gfx/tex_rules.json',import.meta.url))),before=JSON.stringify(rules),budget=xd6TextureBudget({profiles:BUDGET,rules}),row={uid:'XD6/cloud_cloudy',kind:'mask',lite:512,maps:{mask:{w:1024,h:1024,levels:11,full:'f',lite:'l'}}};
  for(const[profile,size]of[['T3',1024],['T2',1024],['T2M',512],['T1',256],['T0',256]])assert.equal(pickVariant(profile,row,budget).w,size);
  assert.equal(JSON.stringify(rules),before);assert.equal(BUDGET.T1.tilingTexRes,512);
});
test('XB4a flash adds six scene-linear units inside the authored 40-degree azimuth cone',()=>{
  const uniforms={uGain:{value:1},uSat:{value:1},uHaze:{value:0},gfx4a_flash:{value:0},gfx4a_flashAz:{value:0}},direction=[0,.5,-Math.sqrt(.75)],base=skyColorJS(direction,{hours:12,doy:278,uniforms});uniforms.gfx4a_flash.value=1;const flashed=skyColorJS(direction,{hours:12,doy:278,uniforms});for(let i=0;i<3;i++)assert.ok(Math.abs(flashed[i]-base[i]-6)<1e-9);uniforms.gfx4a_flashAz.value=Math.PI;assert.deepEqual(skyColorJS(direction,{hours:12,doy:278,uniforms}),base);
});
