import { MeshStandardMaterial,FrontSide,DoubleSide,ShaderLib } from 'three';
export const shaderTargets={vertex:['common','worldpos_vertex','fog_vertex'],fragment:['common','map_fragment','roughnessmap_fragment','metalnessmap_fragment','normal_fragment_maps','lights_fragment_end','aomap_fragment','opaque_fragment','fog_fragment']};
export const VERTEX_PARS=/* glsl */`
attribute float gfxLayer;
attribute vec3 gfxTint;
attribute vec4 gfxAux;
uniform highp sampler2D gfxTable;
varying vec3 vGfxWorld;
varying vec3 vGfxNormal;
varying vec2 vGfxUV;
flat varying float vGfxLayer;
flat varying vec3 vGfxTint;
flat varying vec4 vGfxAux;
flat varying vec4 vGfx0;
flat varying vec4 vGfx1;
flat varying vec4 vGfx2;
flat varying vec4 vGfx3;
flat varying vec4 vGfx4;
flat varying vec4 vGfx5;
#ifdef GFX_DECAL
attribute vec4 gfxDecal;
flat varying vec4 vGfxDecal;
#endif
`;
export const BATCH_PARAMS_VERTEX=/* glsl */`
#ifdef USE_BATCHING
 // r186 matrices occupy the original square. XB3 appends two RGBA texels per instance.
 ivec2 gfxBatchSize=textureSize(batchingTexture,0);
 int gfxBatchIndex=gfxBatchSize.x*gfxBatchSize.x+int(getIndirectIndex(gl_DrawID))*2;
 vec4 gfxBatch0=texelFetch(batchingTexture,ivec2(gfxBatchIndex%gfxBatchSize.x,gfxBatchIndex/gfxBatchSize.x),0);
 gfxBatchIndex++;
 vGfxLayer=gfxBatch0.x;
 vGfxTint=gfxBatch0.yzw;
 vGfxAux=texelFetch(batchingTexture,ivec2(gfxBatchIndex%gfxBatchSize.x,gfxBatchIndex/gfxBatchSize.x),0);
#endif
`;
export const VERTEX_END=/* glsl */`
vec4 gfxWorld = vec4(transformed, 1.0);
#ifdef USE_BATCHING
 gfxWorld = batchingMatrix * gfxWorld;
#endif
#ifdef USE_INSTANCING
 gfxWorld = instanceMatrix * gfxWorld;
#endif
vGfxWorld = (modelMatrix * gfxWorld).xyz;
vGfxNormal = inverseTransformDirection(transformedNormal, viewMatrix);
vGfxUV = uv;
vGfxLayer = gfxLayer;
vGfxTint = gfxTint;
vGfxAux = gfxAux;
${BATCH_PARAMS_VERTEX}
int gfxIndex = int(vGfxLayer + 0.5);
vGfx0 = texelFetch(gfxTable, ivec2(gfxIndex,0),0);
vGfx1 = texelFetch(gfxTable, ivec2(gfxIndex,1),0);
vGfx2 = texelFetch(gfxTable, ivec2(gfxIndex,2),0);
vGfx3 = texelFetch(gfxTable, ivec2(gfxIndex,3),0);
vGfx4 = texelFetch(gfxTable, ivec2(gfxIndex,4),0);
vGfx5 = texelFetch(gfxTable, ivec2(gfxIndex,5),0);
vGfx4.y += 2.0 * texelFetch(gfxTable, ivec2(gfxIndex,6),0).x;
#ifdef GFX_DECAL
 vGfxDecal = gfxDecal;
#endif
`;
export const FRAGMENT_PARS=/* glsl */`
uniform highp sampler2DArray gfxAlbedo;
#if !defined(GFX_T0) && !defined(GFX_DECAL)
uniform highp sampler2DArray gfxNrao;
#endif
uniform float gfxWet;
uniform float gfxDebug;
uniform vec4 gfxDetail;
uniform float gfxNear;
varying vec3 vGfxWorld;
varying vec3 vGfxNormal;
varying vec2 vGfxUV;
flat varying float vGfxLayer;
flat varying vec3 vGfxTint;
flat varying vec4 vGfxAux;
flat varying vec4 vGfx0;
flat varying vec4 vGfx1;
flat varying vec4 vGfx2;
flat varying vec4 vGfx3;
flat varying vec4 vGfx4;
flat varying vec4 vGfx5;
#ifdef GFX_DECAL
flat varying vec4 vGfxDecal;
#endif
float gfxLuma(vec3 a) { return dot(a,vec3(0.2126,0.7152,0.0722)); }
void gfxAxes(vec3 n, out vec3 t, out vec3 b) {
 vec3 a=abs(n);
 if(vGfxAux.y>0.5 && vGfxAux.y<1.5 || a.y>=a.x && a.y>=a.z) {
  t=vec3(n.y<0.0?-1.0:1.0,0.0,0.0); b=vec3(0.0,0.0,-1.0);
 } else if(a.x>a.z) {
  t=vec3(0.0,0.0,n.x<0.0?1.0:-1.0); b=vec3(0.0,1.0,0.0);
 } else { t=vec3(n.z<0.0?-1.0:1.0,0.0,0.0); b=vec3(0.0,1.0,0.0); }
}
vec2 gfxCoordinates(vec3 t,vec3 b) {
 vec2 tile=max(vGfx0.xy,vec2(0.0001));
 vec2 p=vec2(dot(vGfxWorld,t),-dot(vGfxWorld,b))/tile;
 if(vGfxAux.y>1.5 && vGfxAux.y<2.5)p=vGfxUV/tile;
 else if(vGfxAux.y>2.5 && vGfxAux.y<3.5)p=vGfxUV;
 else if(vGfxAux.y>3.5)p=vec2(vGfxUV.x/tile.x,vGfxUV.y);
 p+=vGfxAux.zw;
 #ifdef GFX_DECAL
 p=vGfxUV; if(vGfxDecal.z>0.5)p.x=1.0-p.x;
 #endif
 // Samplers repeat for every pool. Clamp to texel centres on authored edges.
 vec2 inset=0.5/vec2(textureSize(gfxAlbedo,0).xy);
 if(vGfx3.z<1.5)p.y=clamp(p.y,inset.y,1.0-inset.y);
 if(vGfx3.z<0.5)p.x=clamp(p.x,inset.x,1.0-inset.x);
 return p;
}
`;
export const MAP_FRAGMENT=/* glsl */`
vec3 gfxT,gfxB;
vec3 gfxWorldN=normalize(vGfxNormal);
gfxAxes(gfxWorldN,gfxT,gfxB);
vec2 gfxUV=gfxCoordinates(gfxT,gfxB);
vec2 gfxDx=dFdx(gfxUV),gfxDy=dFdy(gfxUV);
vec4 gfxColour=vec4(vGfx5.rgb,1.0);
if(vGfx3.w<0.5)gfxColour=textureGrad(gfxAlbedo,vec3(gfxUV,vGfxLayer),gfxDx,gfxDy);
vec4 gfxNumeric=vec4(0.5,0.5,vGfx0.z,1.0);
float gfxDistance=length(vViewPosition);
#if !defined(GFX_T0) && !defined(GFX_DECAL)
 #ifdef GFX_T1
 if(gfxDistance<gfxNear && vGfx3.w<0.5 && vGfx4.y<1.5)gfxNumeric=textureGrad(gfxNrao,vec3(gfxUV,vGfxLayer),gfxDx,gfxDy);
 #else
 if(vGfx3.w<0.5 && vGfx4.y<1.5)gfxNumeric=textureGrad(gfxNrao,vec3(gfxUV,vGfxLayer),gfxDx,gfxDy);
 #endif
#endif
vec3 gfxAlbedoLin=gfxColour.rgb;
bool gfxHasTint=dot(vGfxTint,vGfxTint)>0.0;
if(vGfx3.w>0.5)gfxAlbedoLin=gfxHasTint?vGfxTint:vGfx5.rgb;
else if(vGfx4.w>0.5 && gfxHasTint)gfxAlbedoLin*=vGfxTint;
if(vGfx4.w>0.5 && gfxHasTint){
 float l=gfxLuma(gfxAlbedoLin),cl=clamp(l,vGfx1.y,vGfx1.z);
 gfxAlbedoLin=l>0.000001?gfxAlbedoLin*(cl/l):vec3(cl);
}
float gfxExposure=(1.0-clamp(vGfxAux.x,0.0,1.0))*mix(0.55,1.0,abs(gfxWorldN.y));
float gfxWetFactor=clamp(gfxWet,0.0,1.0)*gfxExposure;
float gfxDarkFactor=gfxWetFactor*mix(1.0,vGfx3.y,vGfx5.w);
gfxAlbedoLin*=mix(1.0,vGfx2.x,gfxDarkFactor);
#ifndef GFX_T0
 gfxAlbedoLin=max(vec3(0.0),mix(vec3(gfxLuma(gfxAlbedoLin)),gfxAlbedoLin,mix(1.0,vGfx2.y,gfxWetFactor)));
#endif
#ifdef GFX_CUT
 diffuseColor.a=gfxColour.a;
#endif
#ifdef GFX_DECAL
 // X0e premultiplies in linear light. Shade straight colour, then premultiply once at output.
 gfxAlbedoLin=gfxColour.a>0.00001?gfxAlbedoLin/gfxColour.a:vec3(0.0);
 diffuseColor.a=gfxColour.a*vGfxDecal.y;
 if(vGfxDecal.w>0.5){if(gfxColour.a<0.5)discard;diffuseColor.a=1.0;}
#endif
if(gfxDebug>0.5)diffuseColor.a=1.0;
diffuseColor.rgb*=gfxAlbedoLin;
`;
export const ROUGH_FRAGMENT=/* glsl */`
float roughnessFactor=gfxNumeric.b;
#if defined(GFX_T0) || defined(GFX_T1)
 roughnessFactor=vGfx0.z;
#endif
#ifdef GFX_DECAL
 roughnessFactor=vGfxDecal.x;
#endif
#ifndef GFX_T0
 roughnessFactor=mix(roughnessFactor,vGfx2.z,gfxWetFactor);
#endif
roughnessFactor=clamp(roughnessFactor,0.04,1.0);
`;
export const METAL_FRAGMENT=/* glsl */`
float metalnessFactor=vGfx4.x>0.5?gfxColour.a:vGfx0.w;
`;
export const NORMAL_FRAGMENT=/* glsl */`
#if !defined(GFX_T0) && !defined(GFX_DECAL)
 vec2 gfxSlope=gfxNumeric.rg*2.0-1.0;
 #ifdef GFX_DETAIL
 if(vGfx4.z>0.5 && vGfx3.w<0.5){
  vec2 detailSlope=textureGrad(gfxNrao,vec3(gfxUV*gfxDetail.x,vGfxLayer),gfxDx*gfxDetail.x,gfxDy*gfxDetail.x).rg*2.0-1.0;
  gfxSlope+=detailSlope*gfxDetail.w*(1.0-smoothstep(gfxDetail.y,gfxDetail.z,gfxDistance));
 }
 #endif
 if(vGfx3.w>0.5 || vGfx4.y>1.5)gfxSlope=vec2(0.0);
 vec3 gfxTangentN=vec3(gfxSlope,sqrt(max(0.0,1.0-dot(gfxSlope,gfxSlope))));
 if(vGfxAux.y>1.5){
  vec3 px=dFdx(vGfxWorld),py=dFdy(vGfxWorld);
  float determinant=gfxDx.x*gfxDy.y-gfxDx.y*gfxDy.x;
  if(abs(determinant)>0.0000001){
   gfxT=normalize((px*gfxDy.y-py*gfxDx.y)/determinant);
   gfxB=-normalize((py*gfxDx.x-px*gfxDy.x)/determinant);
  }else{gfxTangentN=vec3(0.0,0.0,1.0);}
 }
 vec3 gfxPerturbed=normalize(gfxT*gfxTangentN.x+gfxB*gfxTangentN.y+gfxWorldN*gfxTangentN.z);
 #ifdef DOUBLE_SIDED
 gfxPerturbed*=faceDirection;
 #endif
 normal=normalize((viewMatrix*vec4(gfxPerturbed,0.0)).xyz);
#endif
`;
export const AO_FRAGMENT=/* glsl */`
reflectedLight.indirectDiffuse*=gfxNumeric.a*vGfx1.x;
reflectedLight.indirectSpecular*=gfxNumeric.a*vGfx1.x;
`;
export const DEBUG_FRAGMENT=/* glsl */`
if(gfxDebug>0.5 && gfxDebug<1.5){
 outgoingLight=vGfx3.w>0.5?vGfx5.rgb:textureLod(gfxAlbedo,vec3(0.5,0.5,vGfxLayer),0.0).rgb;
 diffuseColor.a=1.0;
}else if(gfxDebug>1.5 && gfxDebug<2.5){outgoingLight=gfxNumeric.rgb;diffuseColor.a=1.0;}
else if(gfxDebug>2.5 && gfxDebug<3.5){outgoingLight=gfxColour.rgb;diffuseColor.a=1.0;}
else if(gfxDebug>3.5){outgoingLight=gfxNumeric.rgb;diffuseColor.a=1.0;}
`;
export function fixedState(kind,profile,msaa,render){
 const cut=kind==='cut',decal=kind==='decal';
 if(!['opaque','cut','decal'].includes(kind)||cut&&['T1','T0'].includes(profile)||decal&&profile==='T0')throw Error('Program unavailable '+profile+':'+kind);
 return {vertexColors:!decal,side:cut?DoubleSide:FrontSide,shadowSide:DoubleSide,flatShading:false,transparent:decal,alphaTest:cut||kind==='opaque'&&!['T1','T0'].includes(profile)?render.cutAlphaTest:0,alphaToCoverage:cut&&!!msaa&&['T3','T2'].includes(profile),premultipliedAlpha:decal,fog:true,toneMapped:true,depthWrite:!decal,polygonOffset:decal,polygonOffsetFactor:decal?-1:0,polygonOffsetUnits:decal?-1:0,forceSinglePass:true};
}
export function assertOptions(opts,state){for(const [k,v]of Object.entries(opts)){if(k==='name')continue;if(!(k in state)||state[k]!==v)throw Error('XB3 fixed program state: '+k);}}
function replace(shader,chunk,code){const target='#include <'+chunk+'>';if(!shader.includes(target))throw Error('Missing three chunk '+target);return shader.replace(target,code);}
export function createCityMaterial({kind,profile,msaa,render,pool,nrao,wetUniform,chunks}){
 const state=fixedState(kind,profile,msaa,render);
 for(const [stage,targets]of Object.entries(shaderTargets))for(const target of targets)if(!ShaderLib.standard[stage+'Shader'].includes('#include <'+target+'>'))throw Error('Missing standard chunk '+target);
 const material=new MeshStandardMaterial({...state,color:0xffffff,roughness:1,metalness:1});
 material.defines={...(kind==='cut'?{GFX_CUT:1}:{}),...(kind==='decal'?{GFX_DECAL:1}:{}),...(profile==='T0'?{GFX_T0:1}:{}),...(profile==='T1'?{GFX_T1:1}:{}),...(render.detail.profiles.includes(profile)?{GFX_DETAIL:1}:{})};
 const uniforms={gfxTable:{value:pool.table},gfxAlbedo:{value:pool.texture},gfxNrao:{value:nrao?.texture??null},gfxWet:wetUniform,gfxDebug:{value:0},gfxNear:{value:render.t1NearM},gfxDetail:{value:[render.detail.frequency,...render.detail.fadeM,render.detail.strength]}};
 material.userData.gfx2=true;material.userData.gfx={poolKey:pool.key,kind,uniforms};
 material.customProgramCacheKey=()=>`gfx2:xb3:v1:${kind}:${profile}:${chunks.hash()}`;
 material.onBeforeCompile=function(shader){
  // NX54 clones already own a distinct program key. Inspect the compile
  // receiver, leaving the borrowed page-library source and outdoor GLSL intact.
  const scope={outdoor:this.userData.nx54?.route!=='converted'};
  const extra=chunks.uniforms(scope);for(const k of Object.keys(extra))if(k in uniforms)throw Error('Reserved XB3 uniform '+k);Object.assign(shader.uniforms,uniforms,extra);
  shader.vertexShader=replace(shader.vertexShader,'common','#include <common>\n'+VERTEX_PARS+'\n'+chunks.code('vertex_pars',scope));
  shader.vertexShader=replace(shader.vertexShader,'worldpos_vertex','#include <worldpos_vertex>\n'+VERTEX_END);
  shader.vertexShader=replace(shader.vertexShader,'fog_vertex','#include <fog_vertex>\n'+chunks.code('vertex_end',scope));
  shader.fragmentShader=replace(shader.fragmentShader,'common','#include <common>\n'+FRAGMENT_PARS+'\n'+chunks.code('frag_pars',scope));
  for(const [target,code]of [['map_fragment',MAP_FRAGMENT],['roughnessmap_fragment',ROUGH_FRAGMENT],['metalnessmap_fragment',METAL_FRAGMENT],['normal_fragment_maps',NORMAL_FRAGMENT],['aomap_fragment',AO_FRAGMENT]])shader.fragmentShader=replace(shader.fragmentShader,target,code);
  shader.fragmentShader=replace(shader.fragmentShader,'lights_fragment_end','#include <lights_fragment_end>\n'+chunks.code('light_end',scope));
  shader.fragmentShader=replace(shader.fragmentShader,'opaque_fragment',DEBUG_FRAGMENT+'\n#include <opaque_fragment>');
  if(chunks.code('fog',scope))shader.fragmentShader=replace(shader.fragmentShader,'fog_fragment',chunks.code('fog',scope));
 };
 material.onBeforeRender=(_renderer,_scene,_camera,geometry,object)=>{
  if(object?.instanceColor||object?._colorsTexture)throw Error('XB3 tint uses gfxTint; instanceColor/batchingColor is forbidden');
  if(Object.values(geometry?.morphAttributes??{}).some(a=>a.length)||object?.isSkinnedMesh)throw Error('XB3 morph/skin requires a separate owner program');
 };
 return material;
}
