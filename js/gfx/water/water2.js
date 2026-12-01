import * as THREE from 'three';
import { gfx2Profile } from '../veg/gfx2.js';
export { gfx2On } from '../veg/gfx2.js';
import { SURFACE_DATA } from '../surfaces/surface_data.js';
import { WEATHER_SURFACE_U } from '../../weather.js';
import { RIPPLES_GLSL,rippleDensity } from './ripples.js';
import { shoreGLSL } from './shore.js';
let reflectionSource=null;
// Reserved seam for SSR. No sampling or render-target allocation yet.
export function setWaterReflectionSource(texture) {reflectionSource=texture||null;}
export function applyWater2(mat,{profile=gfx2Profile().profile}={}) {
  if(mat.userData.xb6Water)return mat.userData.xb6Water;
  const river=SURFACE_DATA.materials.find(m=>m.id==='water.river_cam'),lake=SURFACE_DATA.materials.find(m=>m.id==='water.tambac_lake');
  Object.defineProperty(mat,'__xb6Base',{value:{compile:mat.onBeforeCompile,key:mat.customProgramCacheKey(),map:mat.map,color:mat.color.clone(),roughness:mat.roughness}});
  mat.color.set(river.albedo_srgb.typ);mat.roughness=(river.roughness[0]+river.roughness[1])/2;
  const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey(),density=rippleDensity(profile);
  mat.onBeforeCompile=(sh,r)=>{
    prev.call(mat,sh,r);
    sh.uniforms.uLakeCol.value.set(lake.albedo_srgb.typ);
    sh.uniforms.uWaterTime=WEATHER_SURFACE_U.time;sh.uniforms.uWaterRain=WEATHER_SURFACE_U.rain;
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nuniform float uWaterTime,uWaterRain;\n${density?RIPPLES_GLSL:''}`)
      .replace('#include <alphamap_fragment>',shoreGLSL(profile)+'\n#include <alphamap_fragment>');
    if(density)sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec2 xbRipple=xb6RippleNormal(vHpWXZ,uWaterTime,uWaterRain,${density.toFixed(1)});
      normal=normalize(normal+mat3(viewMatrix)*vec3(xbRipple.x,0.0,xbRipple.y));`);
    sh.fragmentShader=sh.fragmentShader.replace('roughnessFactor = mix( roughnessFactor, 0.32, hpShoreW * 0.8 );',
      `roughnessFactor=mix(roughnessFactor,${((lake.roughness[0]+lake.roughness[1])/2).toFixed(3)},hpLake);
       roughnessFactor=mix(roughnessFactor,0.32,hpShoreW*0.8);`);
  };
  // The legacy key is the original compile function text. Fix the enabled key to
  // a small session-wide family; flag-off leaves that original text untouched.
  mat.customProgramCacheKey=()=>`xb6-water-${profile}`;
  mat.needsUpdate=true;
  const state=()=>({profile,river:river.albedo_srgb.typ,lake:lake.albedo_srgb.typ,rippleDensity:density,rain:WEATHER_SURFACE_U.rain.value,reflectionSource:!!reflectionSource,extraDrawCalls:0});
  const before=mat.onBeforeRender;let published;
  mat.onBeforeRender=function(...args){before.apply(this,args);const hp=globalThis.window?.__hp;if(hp&&published!==hp){hp.gfx=hp.gfx||{};hp.gfx.water={state};published=hp;}};
  mat.userData.xb6Water={state,legacyCacheKey:key};return mat.userData.xb6Water;
}
