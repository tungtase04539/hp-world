import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as T from 'three';
import * as M from '../js/models_kit.js';
import { actorMaterial } from '../js/actor_material.js';
import { actorLook, setActorLookOverride, isActorMaterial, registerActorPatch } from '../js/gfx/actors/look.js';
import { shaderFor, assignStyle } from '../tools/qa/gfx/xb7_shader_capture.mjs';
const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const hooked=src('js/actor_material.js').includes('applySkinned(material)');
function material(look){const m=actorMaterial(new T.MeshStandardMaterial());if(!hooked)look.applySkinned(m);return m;}
const count=(s,m)=>s.split(m).length-1;
const fake={id:'fake',cacheKey:'fake:1',uniforms:{test:{value:1}},appliesTo:m=>!!(m.isMeshStandardMaterial||m.isMeshLambertMaterial),transform(s){if(s.fragmentShader.includes('// fake:grid'))return;s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n// fake:grid');Object.assign(s.uniforms,this.uniforms);}};
test('XB7 overwrite composition, npc4 reentry, clone call and WeakSet identity',()=>{
 try{for(const style of ['skin','npc','club']){
  setActorLookOverride({actors:true,profile:'T3'});registerActorPatch(fake);registerActorPatch({...fake});const look=actorLook(),base=material(look);let m=assignStyle(base,style);
  if(style==='club')assert.equal(isActorMaterial(m),false);
  const s=shaderFor(T,m);m.onBeforeCompile(s,null);
  assert.equal(count(s.fragmentShader,'// xb7:wet:albedo'),1,style);assert.equal(count(s.fragmentShader,'// fake:grid'),1,style);assert.equal(count(m.customProgramCacheKey(),'|xb7:'),1,style);assert.equal(count(m.customProgramCacheKey(),'fake:1'),1,style);
  assert.match(s.vertexShader+s.fragmentShader,new RegExp('capture:'+(style==='npc'?'cloth':style)));assert.throws(()=>registerActorPatch({...fake,id:'late'}),/compil/i);
 }}finally{setActorLookOverride(null);}
});
test('XB7FU Standard cheap keeps source lighting maps/scalar; Lambert escape composes',()=>{
 try{for(const fallback of [false,true]){
  setActorLookOverride({actors:true,profile:'T1',...(fallback?{cheapPath:'lambert'}:{})});registerActorPatch(fake);const look=actorLook(),map=new T.Texture(),source=new T.MeshStandardMaterial({map,roughness:.1,normalMap:new T.Texture(),roughnessMap:new T.Texture()});
  source.normalScale.set(.7,.8);
  const m=look.cheap(source);assert.notEqual(m,source);assert.equal(m.map,map);assert.equal(m.metalness??0,0);
  if(fallback){assert.ok(!m.normalMap);assert.ok(!m.roughnessMap);}
  else{assert.equal(m.normalMap,source.normalMap);assert.equal(m.roughnessMap,source.roughnessMap);assert.equal(m.roughness,source.roughness);assert.deepEqual(m.normalScale,source.normalScale);assert.notEqual(m.normalScale,source.normalScale);}
  for(const k of ['metalnessMap','aoMap','emissiveMap'])assert.ok(!m[k]);assert.ok(fallback?m.isMeshLambertMaterial:m.isMeshStandardMaterial);look.applySkinned(m);const s=shaderFor(T,m);m.onBeforeCompile(s);assert.match(s.fragmentShader,/fake:grid/);assert.ok(s.fragmentShader.indexOf('// fake:grid')<s.fragmentShader.indexOf('// xb7:contact:fragment'));
 }}finally{setActorLookOverride(null);}
});
test('XB7FU unmapped cheap roughness retains the scalar clamp',()=>{
 try{setActorLookOverride({actors:true});for(const [source,want]of [[.1,.45],[.8,.8],[1,.9]])assert.equal(actorLook().cheap(new T.MeshStandardMaterial({roughness:source})).roughness,want);}finally{setActorLookOverride(null);}
});
test('XB7 repeat apply is inert; roughness maps preserved; fill unchanged',()=>{
 try{setActorLookOverride({actors:true,profile:'T1'});const look=actorLook(),m=material(look),hook=m.onBeforeCompile,key=m.customProgramCacheKey;actorMaterial(m);look.applySkinned(m);assert.equal(m.onBeforeCompile,hook);assert.equal(m.customProgramCacheKey,key);assert.equal(m.emissiveIntensity,.085);assert.equal(m.envMapIntensity,.85);
 const mapped=new T.MeshStandardMaterial({roughness:.2,roughnessMap:new T.Texture()});look.applySkinned(mapped);assert.equal(mapped.roughness,.2);const plain=new T.MeshStandardMaterial({roughness:.2});look.applySkinned(plain);assert.equal(plain.roughness,.45);assert.equal(isActorMaterial(plain.clone()),false);
 }finally{setActorLookOverride(null);}
});
test('XB7 integration literals and single PBR kit cache', {skip:!src('js/models_kit.js').includes("if (look) std = true;")},()=>{
 const s=src('js/models_kit.js');for(const line of ["import { actorLook } from './gfx/actors/look.js';","  const look = actorLook();","  if (look) std = true;","  const key = [walk, shirts, std, name].join('|') + (look ? '|xb7' : '');","  if (look) look.applyKit(m, { walk, shirts });"])assert.equal(count(s,line),1);
 try{setActorLookOverride({actors:true,profile:'T1'});for(const name of ['veh','traffic_walk','props_ped']){const a=M.kitMaterial({std:false,name}),b=M.kitMaterial({std:true,name});assert.equal(a,b);assert.ok(a.isMeshStandardMaterial);}}finally{setActorLookOverride(null);}
});
test('XB7 N1 convert exact material expression preserves off and replaces low tier under flag', {skip:!src('js/n1_character.js').includes('actorLook().cheap(m)')},()=>{
 const s=src('js/n1_character.js'),expression=s.match(/const out = ([\s\S]*?);\n\s*actorMaterial\(out\)/)[1];const m=new T.MeshStandardMaterial(),run=(TIER,look)=>vm.runInNewContext(expression,{TIER,THREE:T,m,actorLook:()=>look});
 assert.ok(run(1,null).isMeshLambertMaterial);assert.equal(run(3,null),m);try{setActorLookOverride({actors:true,profile:'T1'});assert.ok(run(1,actorLook()).isMeshStandardMaterial);}finally{setActorLookOverride(null);}
});
test('XB7FUFU N1 uses the same unshadowed lighting path on PC/phone only under actors',()=>{
 const expression=src('js/n1_character.js').match(/o\.receiveShadow = ([^;]+);/)[1];
 for(const TIER of [0,1,2,3])for(const active of [false,true]){
  const actual=vm.runInNewContext(expression,{TIER,actorLook:()=>active?{}:null});
  assert.equal(actual,active?false:TIER>=2,`tier ${TIER}, actors ${active}`);
 }
});
test('XB7 direct Lambert kit fallback is a valid wet/contact/registered-patch program',()=>{
 try{
  setActorLookOverride({actors:false});const m=M.kitMaterial({std:false,name:'fallback_direct'});assert.ok(m.isMeshLambertMaterial);
  setActorLookOverride({actors:true,profile:'T1',cheapPath:'lambert'});registerActorPatch(fake);const look=actorLook();look.applyKit(m,{});const s=shaderFor(T,m);m.onBeforeCompile(s);assert.ok(m.isMeshLambertMaterial);assert.match(s.fragmentShader,/#ifdef STANDARD\nroughnessFactor/);assert.equal(count(s.fragmentShader,'// fake:grid'),1);
 }finally{setActorLookOverride(null);}
});
