import * as THREE from 'three';
import { parseGfx2 } from '../flags.js';
import { qaAllowed } from '../../qagate.js';
import { registerWarm } from '../warmup.js';
import { windowLit } from '../kits/night.js';
import HLOD_DATA from './horizon_data.js';
import { CITYX_GLSL } from '../../cityx_handoff.js';
import { HORIZON_FOG_BAND } from '../../horizon_policy.js';

export const HORIZON_GFX2_KEY='horizon-buildings-gfx2-v1';
export const HORIZON_GFX2_CITYX_KEY=`${HORIZON_GFX2_KEY}-cityx`;
const SIZE=64,CELLS=8,CELL=SIZE/CELLS,SEED='horizon-buildings-gfx2-fixed-seed',HOUR=20;

export function horizonLookOn(search='') { const f=parseGfx2(search,{qa:qaAllowed()}); return f.on&&f.has('lod'); }

// main starts HLOD before publishing __hp; wait only on the promised profile API.
export async function horizonProfile() {
  const deadline=performance.now()+120000;
  while(!globalThis.__hp?.gfx?.profile){if(performance.now()>deadline)throw Error('Unusable API: __hp.gfx.profile.id');await new Promise(resolve=>setTimeout(resolve,10));}
  const id=globalThis.__hp.gfx.profile.id;
  if(!['T0','T1','T2M','T2','T3'].includes(id))throw Error('Unusable API: __hp.gfx.profile.id = '+id);
  return id;
}

function rgb(kind) {
  return kind==='cool'?[232,244,255]:kind==='tv'?[191,230,255]:kind==='altar'?[255,90,42]:[255,217,160];
}
function scalar(rows,fallback) {
  const values=[];for(const row of rows||[])for(const n of Array.isArray(row)?row:[])if(Number.isFinite(n))values.push(n);
  return values.length?values.reduce((a,b)=>a+b,0)/values.length:fallback;
}
function makeWindowTexture() {
  const data=new Uint8Array(SIZE*SIZE*4);
  for(let floor=0;floor<CELLS;floor++)for(let bay=0;bay<CELLS;bay++) {
    const w=windowLit(SEED,floor,bay,HOUR,{family:'tube_old',floors:CELLS}),c=rgb(w.colour);
    const x0=bay*CELL+1,x1=(bay+1)*CELL-1,y0=floor*CELL+1,y1=(floor+1)*CELL-1;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*SIZE+x)*4;data[i]=c[0];data[i+1]=c[1];data[i+2]=c[2];data[i+3]=w.lit?220:0;}
  }
  const texture=new THREE.DataTexture(data,SIZE,SIZE,THREE.RGBAFormat,THREE.UnsignedByteType);
  texture.name='horizon-hlod-gfx2-windows';texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=true;
  texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;texture.wrapS=THREE.RepeatWrapping;texture.wrapT=THREE.RepeatWrapping;texture.flipY=false;texture.needsUpdate=true;
  return texture;
}
function patchWindows(shader,u) {
  shader.uniforms.uHlodWin=u.uHlodWin;shader.uniforms.uHorizonNight=u.uHorizonNight;shader.uniforms.uHlodBayW=u.uHlodBayW;shader.uniforms.uHlodStoreyH=u.uHlodStoreyH;
  shader.vertexShader='varying vec3 vHlodWorld; varying vec3 vHlodNormal;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n vHlodWorld=(modelMatrix*vec4(transformed,1.)).xyz; vHlodNormal=normalize(mat3(modelMatrix)*objectNormal);');
  shader.fragmentShader='varying vec3 vHlodWorld; varying vec3 vHlodNormal; uniform sampler2D uHlodWin; uniform float uHorizonNight; uniform float uHlodBayW; uniform float uHlodStoreyH;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    vec3 hlodN=normalize(vHlodNormal); float hlodWall=1.-smoothstep(.62,.88,abs(hlodN.y));
    vec2 hlodT=vec2(-hlodN.z,hlodN.x)/max(length(hlodN.xz),.0001); vec2 hlodBlock=floor(vHlodWorld.xz/24.);
    float hlodHash=fract(sin(dot(hlodBlock,vec2(12.9898,78.233)))*43758.5453);
    vec2 hlodUV=(vec2(dot(vHlodWorld.xz,hlodT)/uHlodBayW,vHlodWorld.y/uHlodStoreyH)+hlodHash)/8.;
    vec4 hlodWindow=texture2D(uHlodWin,fract(hlodUV));
    // Far rows average out instead of speckling: fade toward the mean lit fraction and the warm tint, and keep the emissive below tonemap/bloom saturation.
    float hlodFar=smoothstep(500.,1800.,length(vHlodWorld.xz-uHorizonCameraXZ));
    hlodWindow.a=mix(hlodWindow.a,.2,hlodFar); hlodWindow.rgb=mix(hlodWindow.rgb,vec3(1.,.85,.63),hlodFar);
    totalEmissiveRadiance+=hlodWindow.rgb*hlodWindow.a*hlodWall*uHorizonNight*.45;`);
}
function warmObject(material) {
  const geometry=new THREE.BufferGeometry();const p=new Float32Array([-1,0,-1,1,0,-1,1,0,1,-1,0,-1,1,0,1,-1,0,1]);
  geometry.setAttribute('position',new THREE.BufferAttribute(p,3));geometry.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(p.length).fill(0).map((_,i)=>i%3===1?1:0),3));
  geometry.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(18).fill(255),3,true));geometry.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(12),2));geometry.setAttribute('aHorizonCore',new THREE.BufferAttribute(new Uint8Array(6),1));
  return new THREE.Mesh(geometry,material);
}
function patchBase(shader,u,withCityx) {
  shader.uniforms.uHorizonFade=u.uHorizonFade;shader.uniforms.uHorizonTier1=u.uHorizonTier1;shader.uniforms.uHorizonCameraXZ=u.uHorizonCameraXZ;
  shader.vertexShader='attribute float aHorizonCore; varying float vHorizonCore; varying vec2 vHorizonXZ;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvHorizonXZ=(modelMatrix*vec4(transformed,1.)).xz;\nvHorizonCore=aHorizonCore;');
  shader.fragmentShader='varying float vHorizonCore; varying vec2 vHorizonXZ; uniform float uHorizonFade; uniform float uHorizonTier1; uniform vec2 uHorizonCameraXZ;\n'+shader.fragmentShader;
  if(withCityx){shader.uniforms.uCityxMask=u.uCityxMask;shader.fragmentShader=CITYX_GLSL+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>','#include <alphatest_fragment>\nif(cityxNoise()<cityxFade(vHorizonXZ))discard;');}
  shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
    float hf=smoothstep(1598.,1620.,length(vHorizonXZ)); hf=mix(hf,1.,vHorizonCore);
    if(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)>hf*uHorizonFade)discard;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`#include <fog_fragment>
    #ifdef USE_FOG
      float horizonDistance=length(vHorizonXZ-uHorizonCameraXZ);
      float tierFog=1.-uHorizonTier1*smoothstep(${HORIZON_FOG_BAND.start.toFixed(1)},${HORIZON_FOG_BAND.end.toFixed(1)},horizonDistance)*(1.-vHorizonCore);
      gl_FragColor.rgb=mix(fogColor,gl_FragColor.rgb,tierFog);
    #endif`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    vec2 lamp=fract(vHorizonXZ/vec2(19.,23.)); float point=smoothstep(.92,.97,lamp.x)*smoothstep(.91,.96,lamp.y);
    totalEmissiveRadiance+=vec3(.7,.38,.12)*point*uHorizonNight;`);
}
export function createHorizonLook({profile,data=HLOD_DATA,nightU={value:0},fadeU={value:1},tier1U={value:0},cameraU={value:new THREE.Vector2()},cityx=null,bayW,storeyH}={}) {
  const texture=makeWindowTexture(),dimensions=data?.dimensions||{},u={uHlodWin:{value:texture},uHorizonNight:nightU,uHorizonFade:fadeU,uHlodBayW:{value:bayW??scalar(Object.values(dimensions).map(v=>v.bayWidth),3.8)},uHlodStoreyH:{value:storeyH??scalar(Object.values(dimensions).map(v=>v.storeyHeight),3.3)}};
  const material=new THREE.MeshStandardMaterial({roughness:.9,metalness:0,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4});
  const cityxMaterial=material.clone();let disposed=false,removers=[],activeCityx=cityx;const shaders=[],objects=[];
  Object.assign(u,{uHorizonTier1:tier1U,uHorizonCameraXZ:cameraU,uCityxMask:cityx?.uniform??{value:null}});
  for(const [mat,key] of [[material,HORIZON_GFX2_KEY],[cityxMaterial,HORIZON_GFX2_CITYX_KEY]]) { mat.customProgramCacheKey=()=>key;mat.onBeforeCompile=shader=>{patchWindows(shader,u);patchBase(shader,u,mat===cityxMaterial);if(mat===cityxMaterial)shaders.push(shader);}; }
  try { for(const [mat,id] of [[material,HORIZON_GFX2_KEY],[cityxMaterial,HORIZON_GFX2_CITYX_KEY]]){const object=warmObject(mat);objects.push(object);removers.push(registerWarm({id,material:mat,object,targets:['scene'],profiles:profile?[profile]:undefined}));} }
  catch(error) { removers.splice(0).forEach(fn=>fn());objects.forEach(o=>o.geometry.dispose());texture.dispose();material.dispose();cityxMaterial.dispose();throw error; }
  return {get material(){return activeCityx?cityxMaterial:material;},materials:[material,cityxMaterial],texture,uniforms:u,profile,update(v){nightU.value=typeof v==='number'?v:v?.night??nightU.value;return nightU.value;},setCityxHandoff(v){activeCityx=v;u.uCityxMask=v?.uniform??{value:null};for(const shader of shaders)shader.uniforms.uCityxMask=u.uCityxMask;},stats:()=>({schema:data.schema,profile,programShare:2,windowBytes:21844,textureSize:[64,64],keys:[HORIZON_GFX2_KEY,HORIZON_GFX2_CITYX_KEY]}),dispose(){if(disposed)return;disposed=true;removers.splice(0).forEach(fn=>fn());objects.forEach(o=>o.geometry.dispose());texture.dispose();material.dispose();cityxMaterial.dispose();shaders.length=0;}};
}
