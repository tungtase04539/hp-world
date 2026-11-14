// Static imports retain selector edges to every program/patch factory.
import fs from 'node:fs';
import * as THREE from 'three';
import {createFacadeCardMaterial,createLod2Material,createKitLodDepthMaterial} from '../../../js/gfx/materials/facade_card.js';
import {createCityMaterial} from '../../../js/gfx/materials/city_pbr.js';
import {createKitEmitMaterial} from '../../../js/gfx/materials/kit_emit.js';
import {createChunks} from '../../../js/gfx/materials/chunks.js';
import * as runtime from '../../../js/gfx/kits/runtime.js';
import * as renderConstants from '../../../js/gfx/kits/render_consts.js';
import * as fadeConstants from '../../../js/gfx/kits/fade.js';
import * as worker from '../../../js/gfx/kits/worker.js';
import * as lod1 from '../../../js/gfx/kits/lod1.js';
import {buildLod2Chunks} from '../../../js/gfx/kits/lod2.js';
import {fixture,families,catalog as kitCatalog} from '../gfx_xb2a/inputs.mjs';
import {planCards} from '../../../tools/gfx/bake_kit_cards.mjs';
import {createShadowCache} from '../../../js/gfx/shadow/cache.js';
import {cascadeLayout} from '../../../js/gfx/shadow/csm.js';
import {createClouds} from '../../../js/gfx/sky/clouds.js';
import {createCloudShadow} from '../../../js/gfx/sky/cloud_shadow.js';
import {createLightGrid} from '../../../js/gfx/light/lightgrid.js';
import {createFog2Pass} from '../../../js/gfx/weather/fog2.js';
import {createPuddles} from '../../../js/gfx/weather/puddles.js';
import {createSsrLite} from '../../../js/gfx/weather/ssr_lite.js';
import {installMaterialPatches,xb4Xb3Chunks} from '../../../js/gfx/xb4_install.js';
import * as streetMaterials from '../../../js/gfx/street/render.js';
import {STREET_SIGN_SYSTEM} from '../../../js/gfx/street/street_data.js';
import {countStages,stageSamplers} from '../../../tools/qa/sampler_probe.mjs';
import {GFX2_NAMES} from '../../../js/gfx/flags.js';

export {countStages,stageSamplers,worker,lod1,runtime,createFacadeCardMaterial,buildLod2Chunks,fixture,families,kitCatalog,cardCatalog,createStreetPageArray,syncStreetPageArray,THREE,GFX2_NAMES};
const {buildBatchedStreetSigns,createStreetPageArray,syncStreetPageArray}=streetMaterials;
const cardCatalog=await planCards({inputs:families.map(f=>fixture(f)),materials:kitCatalog});
const constants={...renderConstants,...fadeConstants};
export const profiles=['T3','T2','T2M','T1','T0'];
const read=p=>fs.readFileSync(new URL('../../../'+p,import.meta.url),'utf8');
const catalog=JSON.parse(read('content/gfx/materials.json'));
const systems=new Map();
function setup(profile){
 if(systems.has(profile))return systems.get(profile);
 const scene=new THREE.Scene(),sun=new THREE.DirectionalLight(),camera=new THREE.PerspectiveCamera();sun.castShadow=true;scene.add(sun);
 const renderer={shadowMap:{enabled:true},capabilities:{maxTextureSize:16384},getContext:()=>({MAX_TEXTURE_SIZE:0x0D33,getParameter:()=>16384})};
 const shadow=createShadowCache({renderer,scene,sun,camera,profile,layout:cascadeLayout(profile)});
 const shadowWithoutAtlas=createShadowCache({renderer:{...renderer,capabilities:{maxTextureSize:0}},scene,sun,camera,profile,layout:cascadeLayout(profile)});
 const clouds=createClouds({profile}),cloud=createCloudShadow({clouds,profile}),grid=createLightGrid({profile});
 const ssr=createSsrLite({profile}),puddles=createPuddles({profile,ssr}),fog=createFog2Pass({profile,lightGrid:grid});
 const fogNoLight=createFog2Pass({profile});
 const s={shadow,shadowWithoutAtlas,clouds,cloud,grid,ssr,puddles,fog,fogNoLight,sky:{patches:[cloud.patch]},light:{patches:grid?[grid.patch]:[]},weatherFx:{puddles,patches:fog?.riverFogVertexPatch?[fog.riverFogVertexPatch]:[]}};
 s.patches=[shadow.patch,cloud.patch,grid?.patch,fog?.riverFogVertexPatch].filter(Boolean);
 const known=new Set(['xb4b-cascades','xb4a-cloud-shadow','xb4c-light','xb4d-river-fog-vertex']);
 for(const patch of s.patches)if(!known.has(patch.id))throw Error('Unbudgeted XB4 patch '+patch.id);
 systems.set(profile,s);return s;
}
export function disposeSystems(){for(const s of systems.values())for(const owner of [s.shadowWithoutAtlas,s.shadow,s.clouds,s.grid,s.ssr,s.puddles,s.fog,s.fogNoLight])owner?.dispose();systems.clear();}
export function fadeChunks(){
 const source=read('js/gfx/kits/runtime.js'),entries=[];
 for(const m of source.matchAll(/s\.library\.registerChunk\('([^']+)',({[^\n]*})\);/g)){
  const entry=Function(...Object.keys(constants),'uniforms','return ('+m[2]+')')(...Object.values(constants),{});
  if(entry.id.startsWith('xb2c.fade.'))entries.push({slot:m[1],...entry});
 }
 if(entries.length!==4)throw Error('Unknown kit fade chunk registration');return entries;
}
export function expandIncludes(source){return source.replace(/^[ \t]*#include +<([\w\d./]+)>/gm,(_,name)=>{if(!(name in THREE.ShaderChunk))throw Error('Unknown r186 include '+name);return expandIncludes(THREE.ShaderChunk[name]);});}
function lettering(profile){
 const [shopType,shop]=Object.entries(STREET_SIGN_SYSTEM.shop_types).find(([,s])=>s.words.length),frame=STREET_SIGN_SYSTEM.frames.band;
 const sign={id:'gsamp',bayId:'bay',groupId:'group',cell:'0,0',shopType,frame:'band',palette:Object.keys(shop.pal)[0],substrate:frame.substrate[0],age:0,size:[3,1],pose:{x:0,y:3,z:0,yaw:0},blade:false,lit:true,words:{primary:shop.words[0],secondary:null}};
 const owner=buildBatchedStreetSigns({profile,signs:[sign]},{placeholders:true,autoSchedule:false,registerWarm:()=>()=>{},id:'gsamp-node'});
 if(!owner.meshes.length)throw Error('Missing real lettering material');return {material:owner.meshes[0].material,dispose:()=>owner.dispose()};
}
export function buildProgram(family,profile,{banks=4,patches=true,atlas=true}={}){
 const s=setup(profile),chunks=createChunks(),flags=new Set(patches===true?['sky','light','weather']:patches===false?[]:patches);
 const fog=flags.has('light')?s.fog:s.fogNoLight;
 const selected={sky:flags.has('sky')?s.sky:null,light:flags.has('light')?s.light:null,weatherFx:flags.has('weather')?{puddles:s.puddles,patches:fog?.riverFogVertexPatch?[fog.riverFogVertexPatch]:[]}:null};
 if(['xb3_opaque','xb3_cut','city_pbr'].includes(family)){
  for(const {slot,...entry}of xb4Xb3Chunks(selected))chunks.register(slot,entry);
  if(family!=='city_pbr')for(const {slot,...entry}of fadeChunks())chunks.register(slot,entry);
 }
 const selectedPatches=[...(flags.has('light')?[(atlas?s.shadow:s.shadowWithoutAtlas).patch,...(s.light.patches)]:[]),...(selected.sky?.patches??[]),...(selected.weatherFx?.patches??[])];
 const installation=installMaterialPatches(THREE,selectedPatches);let material,owner;
 try{
  if(family==='card')material=createFacadeCardMaterial({profile,banks});
  else if(family==='lod2')material=createLod2Material({profile,banks});
  else if(family==='kit_emit')material=createKitEmitMaterial({profile});
  else if(family==='kit_depth')material=createKitLodDepthMaterial({profile});
  else if(family==='street_lettering'){owner=lettering(profile);material=owner.material;}
  else if(['xb3_opaque','xb3_cut','city_pbr'].includes(family))material=createCityMaterial({kind:family==='xb3_cut'&&!['T1','T0'].includes(profile)?'cut':'opaque',profile,render:catalog.render,chunks,wetUniform:{value:0},pool:{key:'gsamp',table:new THREE.DataTexture(),texture:new THREE.DataArrayTexture()}});
  else throw Error('Unbudgeted gfx2 family '+family);
  const lib=THREE.ShaderLib[family==='street_lettering'?'lambert':family==='kit_emit'?'basic':family==='kit_depth'?'depth':'standard'];
  const shader={uniforms:THREE.UniformsUtils.clone(lib.uniforms),vertexShader:lib.vertexShader,fragmentShader:lib.fragmentShader};
  material.onBeforeCompile(shader,{});
  const defines={HIGH_PRECISION:1,USE_UV:1,USE_NORMAL:1,USE_FOG:1,FOG_EXP2:1,...material.defines};
  if(['xb3_opaque','xb3_cut','city_pbr','kit_emit'].includes(family))defines.USE_BATCHING='';
  if(material.isMeshStandardMaterial)Object.assign(defines,{STANDARD:'',USE_ENVMAP:'',ENVMAP_TYPE_CUBE_UV:'',ENVMAP_MODE_REFLECTION:'',CUBEUV_TEXEL_WIDTH:1/768,CUBEUV_TEXEL_HEIGHT:1/1024,CUBEUV_MAX_MIP:'8.0'});
  if(material.isMeshDepthMaterial)defines.DEPTH_PACKING=THREE.RGBADepthPacking;
  if(material.map){defines.USE_MAP='';defines.MAP_UV='uv';}
  if(material.alphaTest>0)defines.USE_ALPHATEST='';
  const shadowOn=profile!=='T0'&&!(flags.has('light')&&profile==='T1');
  if(!['kit_emit','kit_depth'].includes(family)&&shadowOn)Object.assign(defines,{USE_SHADOWMAP:'',SHADOWMAP_TYPE_PCF:''});
  const lightNums={NUM_SUN_LIGHTS:0,NUM_SUN_LIGHT_SHADOWS:0,NUM_DIR_LIGHTS:2,NUM_DIR_LIGHT_SHADOWS:profile==='T0'?0:1,NUM_POINT_LIGHTS:0,NUM_POINT_LIGHT_SHADOWS:0,NUM_SPOT_LIGHTS:0,NUM_SPOT_LIGHT_SHADOWS:0,NUM_SPOT_LIGHT_MAPS:0,NUM_SPOT_LIGHT_COORDS:0,NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS:0,NUM_RECT_AREA_LIGHTS:0,NUM_HEMI_LIGHTS:1,NUM_CLIPPING_PLANES:0,UNION_CLIPPING_PLANES:0};
  const prefix=Object.entries({...defines,...lightNums}).map(([key,value])=>'#define '+key+' '+value).join('\n')+'\n';
  const vertex=prefix+expandIncludes(shader.vertexShader),fragment=prefix+expandIncludes(shader.fragmentShader);
  const counts=countStages({vertex,fragment}),samplers={vertex:stageSamplers(vertex),fragment:stageSamplers(fragment)};
  return {family,profile,banks,patches:[...flags],counts,samplers,vertex,fragment,key:material.customProgramCacheKey()};
 }finally{if(owner)owner.dispose();else material?.dispose();installation.dispose();}
}
export function computedBudget(){
 const variants={};for(let mask=0;mask<8;mask++){
  const patches=['sky','light','weather'].filter((_,i)=>mask&(1<<i)),programs={};
  for(const family of ['card','lod2','xb3_opaque','xb3_cut','kit_emit','kit_depth','street_lettering','city_pbr']){
   programs[family]={};for(const profile of profiles){programs[family][profile]={};for(const banks of [4,2,1])programs[family][profile][banks]=buildProgram(family,profile,{banks,patches}).counts;}
  }
  variants[patches.join(',')||'off']=programs;
 }
 const atlasSavings={};for(const [family,rows]of Object.entries(variants['sky,light,weather'])){atlasSavings[family]={};for(const profile of profiles){const without=buildProgram(family,profile,{banks:2,atlas:false}).counts,withAtlas=rows[profile][2];atlasSavings[family][profile]=Object.fromEntries(['vertex','fragment','combined'].map(stage=>[stage,without[stage]-withAtlas[stage]]));}}
 // The shared XB3 library's complete sky/light/weather path is cap-exact at
 // T3 (16), and retains one spare unit at T2 (15). It has no card bank/meta
 // tables to consolidate. Keep this exception explicit and narrowly scoped;
 // card, LOD2 and lettering still require two units of fragment headroom.
 const fragmentExceptions=Object.fromEntries(['xb3_opaque','xb3_cut','city_pbr'].map(family=>[family,{
  T3:{limit:16,id:'library-cap-exact-T3',reason:'Shared XB3 library with all patches; no cardMeta samplers; D3D11 LINK_STATUS is the GPU gate'},
  T2:{limit:15,id:'library-one-spare-T2',reason:'Same shared library with one fewer shadow cascade'}
 }]));
 return {schema:'hp.gfx.sampler-budget/1',headroom:2,limits:{fragment:16,vertex:16,combined:32},fragmentExceptions,programs:variants['sky,light,weather'],variants,atlasSavings};
}
