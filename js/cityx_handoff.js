// Shared fragment ownership. Far city/sky are never culled to make room for detail.
import * as THREE from 'three';
import {CITYX_TILE,CITYX_FADE_SECONDS} from './cityx_policy.js';
export const CITYX_MASK = Object.freeze({x:-5,z:-3,width:15,height:11});
const HLOD_NEAR=500,HLOD_FAR=700;
// Material.clone JSON-serializes userData. The shared road material keeps its
// large texture there: cloning that diagnostic field can block for >300 ms.
// Three's normal copy still shares maps/uniform textures; no pixel copy is needed.
export function cloneCityxMaterial(base){
  // Preserve prototype accessors such as alphaTest while shadowing diagnostic
  // userData; object spread loses those accessors and makes leaf cards opaque.
  const mat=new base.constructor().copy(Object.assign(Object.create(base),{userData:{}}));
  mat.onBeforeCompile=base.onBeforeCompile;mat.customProgramCacheKey=base.customProgramCacheKey;
  return mat;
}
// Shadow casters share the exact same cell ownership as their visible surface.
// The cutout texture is borrowed; only the depth material belongs to the cell.
export function cityxDepthMaterial(source,handoff,tile,options={}){
  const alphaTest=source.alphaTest||0;
  const mat=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,
    map:alphaTest?source.map:null,alphaTest,side:source.side===THREE.DoubleSide?THREE.DoubleSide:THREE.BackSide});
  patchCityxDetail(mat,handoff,tile,options);return mat;
}
export const CITYX_GLSL = `
uniform sampler2D uCityxMask;
float cityxFade(vec2 p){
  vec2 cell=floor(p/${CITYX_TILE}.0)-vec2(${CITYX_MASK.x}.0,${CITYX_MASK.z}.0);
  if(any(lessThan(cell,vec2(0.)))||any(greaterThanEqual(cell,vec2(${CITYX_MASK.width}.0,${CITYX_MASK.height}.0))))return 0.;
  return texture2D(uCityxMask,(cell+.5)/vec2(${CITYX_MASK.width}.0,${CITYX_MASK.height}.0)).r;
}
float cityxNoise(){return fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);}
`;
export function createCityxHandoff(){
  const data=new Uint8Array(CITYX_MASK.width*CITYX_MASK.height*4),fades=new Map();
  let viewX=0,viewZ=0,distanceFade=false;
  const texture=new THREE.DataTexture(data,CITYX_MASK.width,CITYX_MASK.height,THREE.RGBAFormat);
  texture.minFilter=texture.magFilter=THREE.NearestFilter;texture.generateMipmaps=false;texture.needsUpdate=true;
  function set(key,value){
    const [x,z]=key.split(',').map(Number),cx=x-CITYX_MASK.x,cz=z-CITYX_MASK.z;
    if(!Number.isInteger(cx)||!Number.isInteger(cz)||cx<0||cx>=CITYX_MASK.width||cz<0||cz>=CITYX_MASK.height)return;
    if(distanceFade){
      // Fade before the 700 m selection boundary using the existing shared
      // mask. No extra geometry, shader work, or longer retirement residency.
      const d=Math.hypot(Math.max(x*CITYX_TILE-viewX,0,viewX-(x+1)*CITYX_TILE),
        Math.max(z*CITYX_TILE-viewZ,0,viewZ-(z+1)*CITYX_TILE));
      const t=Math.max(0,Math.min(1,(HLOD_FAR-d)/(HLOD_FAR-HLOD_NEAR)));
      value*=t*t*(3-2*t);
    }
    const i=(cz*CITYX_MASK.width+cx)*4,v=Math.round(Math.max(0,Math.min(1,value))*255);
    if(data[i]!==v){data[i]=v;texture.needsUpdate=true;}
  }
  return {uniform:{value:texture},glsl:CITYX_GLSL,
    setView(position,tier){viewX=position.x;viewZ=position.z;distanceFade=tier===2;},
    add(key){const fade=fades.get(key)?.fade||0;fades.set(key,{fade,target:1,done:null});set(key,fade);},
    remove(key,done=()=>{}){
      const state=fades.get(key);
      if(!state||state.fade===0){set(key,0);fades.delete(key);done();return;}
      state.target=0;state.done=done;
    },
    forget(key){set(key,0);fades.delete(key);},
    update(dt){for(const [key,state]of fades){
      const step=Math.max(0,dt)/CITYX_FADE_SECONDS;
      state.fade=state.target?Math.min(1,state.fade+step):Math.max(0,state.fade-step);set(key,state.fade);
      // Restore HLOD ownership before the owner removes/disposes the detail.
      if(!state.target&&state.fade===0){fades.delete(key);state.done?.();}
    }},
    dispose(){texture.dispose();fades.clear();},stats:()=>({cells:fades.size,transitioning:[...fades.values()].filter(s=>s.fade!==s.target).length})};
}
export function patchCityxDetail(mat,handoff,tile,{ground=false,minRadius=0,maxRadius=0,anchorCell=false}={}){
  const original=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.onBeforeCompile=(s,r)=>{
    original.call(mat,s,r);s.uniforms.uCityxMask=handoff.uniform;
    s.uniforms.uCityxCell={value:new THREE.Vector2(tile.x,tile.z)};
    s.vertexShader='varying vec2 vCityxXZ;\n'+s.vertexShader;
    // Depth materials do not reliably include worldpos_vertex. Capture the
    // same object/instance position and assign the varying after the canonical
    // project_vertex chunk so shadow discard tests see the correct cell.
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec4 cityxPosition=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      cityxPosition=instanceMatrix*cityxPosition;
      #endif`);
    s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vCityxXZ=(modelMatrix*cityxPosition).xz;`);
    // Small test/fallback shaders may omit the standard chunks; retain a
    // conservative world-position path for those materials.
    if(!s.vertexShader.includes('vCityxXZ=')){
      if(s.vertexShader.includes('vec4 cityxPosition=vec4(transformed,1.)'))s.vertexShader=s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n      vCityxXZ=(modelMatrix*cityxPosition).xz;');
      else s.vertexShader=s.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
        vec4 cityxPosition=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        cityxPosition=instanceMatrix*cityxPosition;
        #endif
        vCityxXZ=(modelMatrix*cityxPosition).xz;`);
    }
    s.fragmentShader='varying vec2 vCityxXZ; uniform vec2 uCityxCell;\n'+CITYX_GLSL+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
      vec2 cell=floor(vCityxXZ/${CITYX_TILE}.0);
      ${anchorCell?'':'if(any(notEqual(cell,uCityxCell)))discard;'}
      ${ground?'if(length(vCityxXZ)<1600.)discard;':''}
      ${minRadius?`if(length(vCityxXZ)<=${minRadius}.0)discard;`:''}
      ${maxRadius?`if(length(vCityxXZ)>${maxRadius}.0)discard;`:''}
      if(cityxNoise()>=cityxFade(${anchorCell?`(uCityxCell+.5)*${CITYX_TILE}.0`:'vCityxXZ'}))discard;`);
  };
  mat.customProgramCacheKey=()=>`${key}-cityx-${ground?1:0}-${minRadius}-${maxRadius}-${anchorCell?1:0}`;
}
