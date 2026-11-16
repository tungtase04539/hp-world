import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as T from 'three';
import * as M from '../js/models_kit.js';
import { actorLook, setActorLookOverride, kitActorClass, headlampClassFor, isActorMaterial, registerActorPatch, KIT_CLASS_GLSL, headlampMask } from '../js/gfx/actors/look.js';
import { ACTOR_LOOK } from '../js/gfx/actors/look_data.js';
import { contactOcclusionPatch } from '../js/gfx/actors/contact.js';
import { capture, shaderFor, KIT_VARIANTS } from '../tools/qa/gfx/xb7_shader_capture.mjs';
const base=JSON.parse(readFileSync(new URL('./fixtures/gfx_xb7/shader_base.json',import.meta.url)));
// Archive root noibo 4ce709a; SHA256 of fresh ShaderLib source and cache key.
test('XB7 off: all kit/actor captures equal base; exact flag grammar',async()=>{
 try {
  // VETCAM1 owner 17/11 mandates the actor clamp cache key even with XB7 off.
  const expected=base.map(row=>{if(!/^actor:(true|false):(plain|club)$/.test(row.id))return row;
   const key=row.key.replace(' {}',' {}:actor_lod_clamp_v1:1.5');
   return {...row,key,cache:createHash('sha256').update(key).digest('hex')};});
  setActorLookOverride(null);assert.deepEqual(await capture(),expected);
  assert.ok(M.kitMaterial({std:false}).isMeshLambertMaterial);
  for(const search of ['','?gfx2=0','?gfx2=core','?gfx2=light']){globalThis.location={search,hostname:'localhost'};setActorLookOverride(null);assert.equal(actorLook(),null);}
  for(const search of ['?gfx2=actors','?gfx2=core,actors','?gfx2=1']){globalThis.location={search,hostname:'localhost'};setActorLookOverride(null);assert.ok(actorLook());}
  delete globalThis.location;setActorLookOverride(null);assert.equal(actorLook(),null);
 }finally{globalThis.location={search:'',hostname:'localhost'};setActorLookOverride(null);}
});
test('XB7 kit shader parts: one each, tokens, shared wet uniform, all variants',()=>{
 try{for(const profile of ['T1','T3']){
  setActorLookOverride({actors:true,profile});const look=actorLook();
  for(const opt of KIT_VARIANTS){const material=M.kitMaterial({...opt,std:true,name:'test_'+opt.name});look.applyKit(material,opt);const s=shaderFor(T,material);material.onBeforeCompile(s,null);
   for(const marker of ['kit:class','lamp:recolor','wet:albedo','wet:rough','contact:fragment'])assert.equal(s.fragmentShader.split('// xb7:'+marker).length+s.vertexShader.split('// xb7:'+marker).length-2,1,marker);
   assert.match(s.vertexShader,/clamp\(vKitRM.x/);assert.match(s.fragmentShader,/xb7_wet/);assert.match(material.customProgramCacheKey(),/\|xb7:[^|]+:standard$/);
   const before=[s.vertexShader,s.fragmentShader];look.applyKit(material,opt);assert.equal(isActorMaterial(material),true);assert.deepEqual(before,[s.vertexShader,s.fragmentShader]);
  }
 }}finally{setActorLookOverride(null);}
});
test('XB7 classification covers CH and uses generated rules, including sleeve/shorts',()=>{
 const body=KIT_CLASS_GLSL.slice(KIT_CLASS_GLSL.indexOf('{')+1,KIT_CLASS_GLSL.lastIndexOf('}'));
 const glsl=Function('xb7_ch','xb7_opt','xb7_rough','xb7_metal','xb7_lum','mod','floor',body);
 for(const ch of Object.values(M.CH))for(const opt of [0,32,64,1024,2048,8192*255])for(const rough of [.1,.8])for(const metal of [0,1])for(const lum of [.01,.2])assert.equal(ACTOR_LOOK.classIds[glsl(ch,opt,rough,metal,lum,(a,b)=>a%b,Math.floor)],kitActorClass({ch,opt,rough,metal,lum}));
 assert.equal(kitActorClass({ch:M.CH.SKIN}),'skin');assert.equal(kitActorClass({ch:M.CH.LOWLEG,opt:64}),'skin');assert.equal(kitActorClass({ch:M.CH.FOREARM,opt:32}),'cloth');assert.equal(kitActorClass({ch:M.CH.FOREARM,opt:0}),'skin');
 for(const ch of [0,1,2,5,25,26,27,28])assert.match(KIT_CLASS_GLSL,new RegExp('xb7_ch == '+ch+'\\b'));
 for(const [rough,metal,lum,want] of [[.1,0,.2,'glass'],[.9,0,.01,'rubber'],[.5,0,.2,'plastic'],[.1,1,.2,'metal']])assert.equal(kitActorClass({ch:0,rough,metal,lum}),want);
});
test('XB7 256 seed mask exactly matches XB4c classes and colours',async()=>{
 const {headlightClassFor}=await import('../js/gfx/light/headlights.js');let halogen=0;const mask=headlampMask();
 for(let i=0;i<256;i++){const c=headlampClassFor(i),other=headlightClassFor(i),n=(mask[i>>>4]>>>((i&15)*2))&3;
  assert.equal(c.id,other.id);assert.deepEqual(c.color,other.color);assert.equal(ACTOR_LOOK.lampClasses[n].id,c.id);halogen+=c.id==='V_HEAD_HALOGEN';}
 assert.equal(halogen,154);
});
test('XB7 geometry inventory is unchanged across overrides',()=>{
 const inventory=()=>[...M.CAR_TYPES.map(t=>M.carGeometry(t)),...M.BIKE_TYPES.flatMap(t=>[0,1,2].map(det=>M.motorbikeGeometry(t,{det,rider:'ride'}))),M.humanoidGeometry({hat:0,longHair:false,backpack:0,shirt:0x445566,skin:0xc8906a,hair:0x201810,shorts:0x304050,cap:0x445566})].map(g=>{const row={tri:M.triCount(g),attributes:Object.keys(g.attributes).sort()};g.dispose();return row;});
 try{setActorLookOverride(null);const off=inventory();setActorLookOverride({actors:true,profile:'T1'});assert.deepEqual(inventory(),off);}finally{setActorLookOverride(null);}
});
test('XB7 contact contract validates kind and anchors; contact follows every light_end insertion',()=>{
 for(const kind of ['kit','skinned']){const p=contactOcclusionPatch(kind),m=new T.MeshStandardMaterial(),s=shaderFor(T,m);assert.ok(p.appliesTo(m));assert.equal(typeof p.cacheKey,'string');p.transform(s);const code=s.fragmentShader;p.transform(s);assert.equal(s.fragmentShader,code);
 s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n// fake:grid');assert.ok(s.fragmentShader.indexOf('// fake:grid')<s.fragmentShader.indexOf('// xb7:contact:fragment'));}
 assert.throws(()=>contactOcclusionPatch('other'));
 const p=contactOcclusionPatch('kit');for(const vertexShader of ['', '#include <project_vertex>\n#include <project_vertex>'])assert.throws(()=>p.transform({vertexShader,fragmentShader:'',uniforms:{}}));
});
test('XB7 only extends gfx.actors; profile resolves at compile and cached key time',()=>{
 try{setActorLookOverride({actors:true,profile:'T1'});const look=actorLook(),m=new T.MeshStandardMaterial();look.applySkinned(m);const gfx={sentinel:123,profile:{id:'T3'}};globalThis.window={__hp:{gfx}};m.customProgramCacheKey();m.onBeforeCompile(shaderFor(T,m));assert.equal(gfx.sentinel,123);assert.equal(gfx.actors.profile,'T3');assert.equal(look.profile(),'T3');assert.equal(gfx.actors.cheapPath,'standard');assert.ok(gfx.actors.patched);}
 finally{globalThis.window=globalThis;setActorLookOverride(null);}
});
test('XB7FU late profile: creation does not resolve a key, and fallback/installed profiles share one shader key',()=>{
 const oldWindow=globalThis.window;
 try {
  for(const kind of ['kit','skinned'])for(const id of ['T3','T2M','T1']) {
   globalThis.window={};setActorLookOverride({actors:true});const look=actorLook();
   // Fresh materials exercise the hook independently of the kit cache.
   const material=new T.MeshStandardMaterial();
   let calls=0;material.customProgramCacheKey=function(){calls++;return 'source:'+this.type;};
   look[kind==='kit'?'applyKit':'applySkinned'](material);
   assert.equal(calls,0,'no eager cache key at material creation');
   const keys=new Set([material.customProgramCacheKey()]);
   const before=shaderFor(T,material);material.onBeforeCompile(before);
   globalThis.window.__hp={gfx:{profile:{id}}};
   for(let i=0;i<3;i++)keys.add(material.customProgramCacheKey());
   const after=shaderFor(T,material);material.onBeforeCompile(after);
   assert.equal(keys.size,1,kind+': no duplicate program when '+id+' appears');
   assert.equal(look.profile(),id);assert.equal(window.__hp.gfx.actors.profile,id);
   assert.equal(before.vertexShader,after.vertexShader);assert.equal(before.fragmentShader,after.fragmentShader);
   delete window.__hp.gfx.profile;assert.equal(look.profile(),'T2','fallback is never latched');
  }
 } finally {globalThis.window=oldWindow;setActorLookOverride(null);}
});
test('XB7FU lazy default keys preserve different source hooks beneath a shared wrapper',()=>{
 try{setActorLookOverride({actors:true});const look=actorLook();for(const kind of ['applyKit','applySkinned']){
  const a=new T.MeshStandardMaterial(),b=new T.MeshStandardMaterial();
  a.onBeforeCompile=s=>{s.fragmentShader+='\n// source A';};b.onBeforeCompile=s=>{s.fragmentShader+='\n// source B';};
  look[kind](a);look[kind](b);assert.notEqual(a.customProgramCacheKey(),b.customProgramCacheKey());
 }}finally{setActorLookOverride(null);}
});
