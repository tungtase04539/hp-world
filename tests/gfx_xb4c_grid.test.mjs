import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ShaderLib, MeshLambertMaterial, MeshPhongMaterial, MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial } from 'three';
import { createLightGrid, LIGHTGRID_GLSL, irradianceFor } from '../js/gfx/light/lightgrid.js';
import { LAMP_TYPES } from '../js/gfx/light/lamps.js';
import { installLightGrid } from '../js/gfx/light/index.js';
const input=JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_xb4c/xd6.json',import.meta.url)));
const near=(a,b,e=.15)=>assert.ok(Math.abs(a-b)<=Math.max(.0001,Math.abs(b)*e),`${a} versus ${b}`);
// Independent transcription of build_xd6.mjs, light-grid targets (XD6 §7.2).
function E(t,r,y,wall=false){const h=t.headH-y,d2=r*r+h*h,theta=Math.atan2(r,h),c=t.cone;let f=1;if(c&&!c.omni){const o=c.outerDeg,i=c.innerDeg??o*.7,a=Math.max(0,Math.min(1,(o-theta*180/Math.PI)/(o-i)));f=a*a*(3-2*a);}return t.intensity0*(1+(t.bat||0)*Math.sin(theta)**2)*f*(wall?r:h)/Math.pow(d2,1.5);}
test('XB4c distribution and all derived XD6 E values independently reproduced',()=>{
 for(const t of input.lamps.catalogue.filter(t=>t.intensity0)){
  const primary=Object.keys(t.targetsLinear)[0],r=primary==='ground1m'?1:0;near(E(t,r,0),t.targetsLinear[primary],.002);
  for(const [point,{E:value}]of Object.entries(t.derivedTargets))near(E(t,point==='wall3m'?3:point==='ground30m'?30:6,point==='wall3m'?1.5:0,point==='wall3m'),value,.003);
  for(const r of [0,1,3,6])near(irradianceFor(t,r,0,0,0,1,0),E(t,r,0),1e-6);
 }
});
test('XB4c CPU grid samples every XD6 primary, wall and ground target on every active profile',()=>{
 for(const profile of ['T3','T2','T2M','T1'])for(const type of Object.values(LAMP_TYPES).filter(t=>t.intensity0)){
  const grid=createLightGrid({profile,caps:{cpuOnly:true}});grid.setSources({lamps:[{id:'one',type:type.id,x:0,y:type.headH,z:0,seed:0}],spill:[]});grid.update({playerPos:{x:0,y:0,z:0},night:1,realDt:1});
  const primary=Object.keys(type.targetsLinear)[0];near(grid.sample(primary==='ground1m'?1:0,0,0,0,1,0)[1],type.targetsLinear[primary]);
  for(const [point,{E:value}]of Object.entries(type.derivedTargets))near(grid.sample(point==='wall3m'?3:point==='ground30m'?30:6,point==='wall3m'?1.5:0,0,point==='wall3m'?-1:0,point==='wall3m'?0:1,0)[1],value);
  grid.dispose();
 }
});
test('XB4c refresh snaps centre only after >16m, holds stable sets and rate limits activity',()=>{
 const g=createLightGrid({profile:'T2',caps:{cpuOnly:true}});g.setSources({lamps:[{id:'a',type:'L_HPS_COBRA',x:0,y:9.4,z:0,seed:0}]});
 const frame=(x,realDt=1)=>g.update({playerPos:{x,y:0,z:0},night:1,realDt});frame(0);const n=g.stats().staticRenders;
 for(let i=0;i<100;i++)frame(0,.1);assert.equal(g.stats().staticRenders,n);frame(16);assert.equal(g.stats().staticRenders,n);frame(16.1);assert.equal(g.stats().staticRenders,n+1);assert.equal(g.info().center[0]%g.info().texelM,0);
 for(let i=0;i<10;i++){g.setSources({lamps:[{id:'a',type:'L_HPS_COBRA',x:0,y:9.4,z:0,intensity:i/10}]});frame(16.1,.1);}assert.ok(g.stats().staticRenders<=n+2);
 g.invalidate();frame(16.1,1);assert.ok(g.stats().staticRenders>=n+2);g.dispose();assert.equal(installLightGrid({profile:'T0'}),null);
});
test('XB4c patch only inserts whole includes, shares uniform references, is idempotent and cache-stable',()=>{
 const grid=createLightGrid({profile:'T3',caps:{cpuOnly:true}}),p=grid.patch,key=p.cacheKey;
 for(const m of [new MeshLambertMaterial(),new MeshPhongMaterial(),new MeshStandardMaterial(),new MeshPhysicalMaterial()])assert.ok(p.appliesTo(m));assert.equal(p.appliesTo(new MeshBasicMaterial()),false);
 for(const name of ['lambert','phong','standard','physical']){
  const s={vertexShader:ShaderLib[name].vertexShader,fragmentShader:ShaderLib[name].fragmentShader,uniforms:{}};const vertex=s.vertexShader;p.transform(s);const fragment=s.fragmentShader;p.transform(s);assert.equal(s.fragmentShader,fragment);assert.equal(s.vertexShader,vertex);for(const [k,u]of Object.entries(p.uniforms))assert.equal(s.uniforms[k],u);
  assert.throws(()=>p.transform({fragmentShader:ShaderLib[name].fragmentShader.replace('#include <lights_fragment_end>',''),uniforms:{}}),/xb4c: missing <lights_fragment_end>/);
  assert.throws(()=>p.transform({fragmentShader:ShaderLib[name].fragmentShader+'\n#include <common>',uniforms:{}}),/xb4c: missing <common>/);
 }
 assert.equal(p.xb3Chunks.length,2);assert.deepEqual(p.xb3Chunks.map(c=>c.slot),['frag_pars','light_end']);assert.ok(!p.xb3Chunks[1].code.includes('uniform '));assert.ok(LIGHTGRID_GLSL.includes('vec3 gfx4c_grid('));
 grid.update({night:0,playerPos:{x:32,y:0,z:0},realDt:1});assert.equal(p.cacheKey,key);grid.dispose();
});
test('XB4c installer keeps game meshes and diagnostics intact and unregisters warm entries',()=>{
 const previous=globalThis.window.__hp,sentinel={value:1},pool={name:'props_lamp_pools',visible:true},registrations=[],removed=[];globalThis.window.__hp={gfx:{sentinel}};
 const instance=installLightGrid({profile:'T2',world:{groundHeight:()=>2,weatherLampHeads:[]},scene:{traverse(fn){fn(pool);}},propsLists:{cobraI:[{x:0,z:0,rx:0,rz:1,c:'p',heading:0}]},registerWarm:e=>{registrations.push(e);return ()=>removed.push(e.id);}});
 instance.update({realDt:1,dt:1/60,hours:21,sunEl:-20,rising:false,night:1,weather:{cloud:0,precipitation:0},playerPos:{x:0,y:2,z:0}});
 assert.equal(pool.visible,true);assert.equal(globalThis.window.__hp.gfx.sentinel,sentinel);assert.deepEqual(Object.keys(globalThis.window.__hp.gfx).sort(),['light','sentinel']);assert.equal(instance.lamps[0].y,11.65);
 instance.dispose();instance.dispose();assert.equal(removed.length,registrations.length);assert.deepEqual(Object.keys(globalThis.window.__hp.gfx),['sentinel']);globalThis.window.__hp=previous;
});

test('XB4HFUFU overlapping lamp pools and extreme headlights retain hue below the linear cap',()=>{
 const make=lamps=>{const g=createLightGrid({profile:'T3',caps:{cpuOnly:true}});g.setSources({lamps});g.update({playerPos:{x:0,y:0,z:0},night:1,realDt:1});return g;};
 const lamp={type:'L_HPS_COBRA',x:0,y:9.4,z:0,seed:0};
 const one=make([{...lamp,id:'one'}]),many=make(Array.from({length:200},(_,i)=>({...lamp,id:String(i)})));
 try{const a=one.sample(0,0,0),b=many.sample(0,0,0);assert.ok(Math.max(...b)<=1.5*Math.PI+1e-6);assert.ok(b[0]>b[1]&&b[1]>b[2]);for(let i=1;i<3;i++)near(b[i]/b[0],a[i]/a[0],.02);}
 finally{one.dispose();many.dispose();}
 const grid=make([]);try{const source={type:'V_HEAD_HALOGEN',x:0,y:.65,z:0,dirX:0,dirZ:1};const frame=power=>grid.update({night:1,playerPos:{x:0,y:0,z:0},dynamicSources:[{...source,intensity0:power}]});frame(.6);const reference=grid.sample(0,0,3);frame(1e6);assert.deepEqual(grid.sample(0,0,3),reference);}finally{grid.dispose();}
});
