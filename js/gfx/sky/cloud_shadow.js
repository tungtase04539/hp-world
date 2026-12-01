import { Vector3, Vector4 } from 'three';
import { SKY_DATA } from './sky_data.js';
import { cloudUniformGLSL } from './clouds.js';

const mix=(a,b,t)=>a+(b-a)*t;
function components(s){return Array.isArray(s)||ArrayBuffer.isView(s)?s:[s.x,s.y,s.z];}
export function createCloudShadow({clouds,profile='T0'}={}){
  if(!clouds)throw Error('Cloud shadow requires clouds');const id=typeof profile==='string'?profile:profile.id;
  if(!SKY_DATA.profiles[id])throw new RangeError('Unknown cloud-shadow profile: '+id);
  const uniforms={...clouds.uniforms,gfx4a_shadowSun:{value:new Vector3(0,1,0)},gfx4a_shadowA:{value:new Vector4()},gfx4a_shadowB:{value:new Vector4()},gfx4a_shadowLod:{value:0},gfx4a_shadowActive:{value:1},gfx4a_shadowDebug:{value:0}};
  const pars=cloudUniformGLSL(false)+`
uniform vec3 gfx4a_shadowSun;
uniform vec4 gfx4a_shadowA, gfx4a_shadowB;
uniform float gfx4a_shadowLod, gfx4a_shadowActive, gfx4a_shadowDebug;
float gfx4a_direct(float gfx4a_mask, vec4 gfx4a_wx) {
  return mix(1.0-gfx4a_wx.y*gfx4a_mask, gfx4a_wx.z+gfx4a_wx.w*(1.0-gfx4a_mask), gfx4a_wx.x);
}
vec3 gfx4a_shadowFactors(vec3 gfx4a_wp) {
  if(gfx4a_shadowActive<0.5 || gfx4a_cloudEnabled<0.5) return vec3(1.0,1.0,0.0);
  vec2 gfx4a_uv = (gfx4a_wp.xz + gfx4a_shadowSun.xz/gfx4a_shadowSun.y*gfx4a_cloudProjection.x + gfx4a_cloudProjection.zw)/gfx4a_cloudProjection.y;
  vec2 gfx4a_masks = gfx4a_remappedPair(gfx4a_uv,gfx4a_shadowLod);
  float gfx4a_mask = mix(gfx4a_masks.x,gfx4a_masks.y,gfx4a_cloudMix);
  float gfx4a_sun = mix(gfx4a_direct(gfx4a_masks.x,gfx4a_shadowA),gfx4a_direct(gfx4a_masks.y,gfx4a_shadowB),gfx4a_cloudMix);
  return vec3(gfx4a_sun,1.0-0.10*gfx4a_mask,gfx4a_mask); // XD6 §4.
}
`;
  const light=`
// gfx4a_cloud_shadow_v1
vec3 gfx4a_wp = (-vViewPosition-viewMatrix[3].xyz)*mat3(viewMatrix);
vec3 gfx4a_factors = gfx4a_shadowFactors(gfx4a_wp);
reflectedLight.directDiffuse *= gfx4a_factors.x;
reflectedLight.directSpecular *= gfx4a_factors.x;
reflectedLight.indirectDiffuse *= gfx4a_factors.y;
if(gfx4a_shadowDebug>0.5) {
  reflectedLight.directDiffuse = vec3(gfx4a_factors.z);
  reflectedLight.directSpecular = vec3(0.0);
  reflectedLight.indirectDiffuse = vec3(0.0);
  reflectedLight.indirectSpecular = vec3(0.0);
}
`;
  function update(frame={}){
    const sun=frame.sunDir?components(frame.sunDir):components(uniforms.gfx4a_shadowSun.value);uniforms.gfx4a_shadowSun.value.set(...sun);uniforms.gfx4a_shadowActive.value=sun[1]>.02?1:0;
    const state=clouds.state(),a=SKY_DATA.weather[state.a],b=SKY_DATA.weather[state.b];
    for(const[w,u]of[[a,uniforms.gfx4a_shadowA],[b,uniforms.gfx4a_shadowB]])u.value.set(w.shadow.mode==='uniform'?1:0,w.shadow.density,w.light.sunMul,w.shadow.maskBreaks);
    const c=state.cloud,res=SKY_DATA.profiles[id].resolution,blur=SKY_DATA.cloudShadow,edge=Math.max(blur.penumbraM[0],Math.min(blur.penumbraM[1],c.altitudeM*blur.sunConeRad));
    uniforms.gfx4a_shadowLod.value=Math.max(0,Math.log2(edge/(c.tileM/res)));return uniforms;
  }
  function sample(x,z,sunDir=uniforms.gfx4a_shadowSun.value){
    const sun=components(sunDir);if(sun[1]<=.02||uniforms.gfx4a_cloudEnabled.value<.5)return {mask:0,direct:1,ambient:1};
    const p=uniforms.gfx4a_cloudProjection.value,uv=[(x+sun[0]/sun[1]*p.x+p.z)/p.y,(z+sun[2]/sun[1]*p.x+p.w)/p.y],m=clouds.samplePair(...uv,uniforms.gfx4a_shadowLod.value),state=clouds.state();
    const direct=(mask,u)=>mix(1-u.y*mask,u.z+u.w*(1-mask),u.x);return {mask:m.mask,direct:mix(direct(m.a,uniforms.gfx4a_shadowA.value),direct(m.b,uniforms.gfx4a_shadowB.value),state.t),ambient:1-SKY_DATA.cloudShadow.ambientDensity*m.mask};
  }
  function include(source,name){const re=new RegExp('^[ \\t]*#include <'+name+'>[ \\t]*$','gm');if([...source.matchAll(re)].length!==1)throw Error('xb4a: missing <'+name+'>');return re;}
  const patch={id:'xb4a-cloud-shadow',cacheKey:'gfx2:xb4a:cloud-shadow:v1:'+id,uniforms,
    appliesTo(material){return !!(material&&(material.isMeshLambertMaterial||material.isMeshPhongMaterial||material.isMeshStandardMaterial||material.isMeshPhysicalMaterial)&&!material.isShaderMaterial&&!material.isRawShaderMaterial&&!material.isMeshDepthMaterial&&!material.isMeshDistanceMaterial&&!material.isMeshBasicMaterial);},
    transform(shader){if(shader.fragmentShader.includes('// gfx4a_cloud_shadow_v1')){Object.assign(shader.uniforms,uniforms);return;}const common=include(shader.fragmentShader,'common'),end=include(shader.fragmentShader,'lights_fragment_end');shader.fragmentShader=shader.fragmentShader.replace(common,line=>line+'\n'+pars).replace(end,line=>line+'\n'+light);Object.assign(shader.uniforms,uniforms);},
    xb3Chunks:[{slot:'frag_pars',id:'xb4a-cloud-shadow-pars',code:pars,uniforms},{slot:'light_end',id:'xb4a-cloud-shadow-light',code:light,uniforms}],
  };
  update();return {uniforms,patch,sample,update};
}
