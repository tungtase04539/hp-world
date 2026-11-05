import {gfx2Profile} from '../veg/gfx2.js';
export {gfx2On} from '../veg/gfx2.js';
import {CLASS_IDS,LAND_CLASSES,SURFACE_GLSL,classUniforms} from './classes.js';
import {bindWetMaterial} from './wet_input.js';
export function applyGroundSurfaces(mat,{THREE,profile=gfx2Profile().profile}={}) {
 if(mat.userData.xb6Surfaces)return;
 const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey(),U={...classUniforms(THREE),...bindWetMaterial(mat,profile)};
 const mapping=`int xb6LandClass(int c){${LAND_CLASSES.map((id,i)=>`if(c==${i})return ${CLASS_IDS.indexOf(id)};`).join('')}return 7;}`;
 Object.defineProperty(mat,'__xb6Base',{value:{compile:prev,key,map:mat.map,color:mat.color?.clone(),roughness:mat.roughness}});
 mat.onBeforeCompile=(sh,r)=>{prev.call(mat,sh,r);Object.assign(sh.uniforms,U);
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\n${SURFACE_GLSL}\n${mapping}\n`)
   .replace('vec3 luClass(float c,','vec3 xb6LuBase(float c,');
  const wrapper=`
vec3 luClass(float c,float dist,float dens,float cov,vec2 w,vec4 d0,vec4 d1,vec4 M,vec4 md,vec3 vcol){
  int cls=xb6LandClass(int(c+0.5));
  vec3 col=xb6Albedo(xb6LuBase(c,dist,dens,cov,w,d0,d1,M,md,vcol),cls);
  col=xb6Wet(col,cls,uSurfaceWetness);
  float p=xb6PuddleMask(w)*uSurfaceWet[cls].w*uSurfaceFill;
  vec3 puddle=cls==${CLASS_IDS.indexOf('ground.soil')}?vec3(0.065,0.036,0.018):vec3(0.02);
  return mix(col,puddle,p*0.65);
}
`;
  sh.fragmentShader=sh.fragmentShader.replace('void main() {',wrapper+'\nvoid main() {');
 };
 mat.customProgramCacheKey=()=>key+`|xb6-surfaces-${profile}`;mat.needsUpdate=true;mat.userData.xb6Surfaces=true;
}
