/** Named GLSL blocks keep the Standard integration local for a later TSL port. */
import {MeshStandardMaterial,FrontSide,DoubleSide,ShaderLib} from 'three';
export const REPLACE_TARGETS=Object.freeze({vertexShader:['common','worldpos_vertex'],fragmentShader:['common','map_fragment','roughnessmap_fragment','metalnessmap_fragment','normal_fragment_maps','lights_fragment_end','aomap_fragment','opaque_fragment','tonemapping_fragment','fog_fragment']});
export const VERTEX_PARS=/* glsl */`
attribute float gfxLayer;
attribute vec3 gfxTint;
attribute vec4 gfxAux;
#ifdef GFX_DECAL
attribute vec4 gfxDecal;
flat varying vec4 vGfxDecal;
#endif
uniform highp sampler2D gfxTable;
#ifdef USE_BATCHING
uniform highp sampler2D gfxBatchParams;
#endif
flat varying vec4 vGfx0;
flat varying vec4 vGfx1;
flat varying vec4 vGfx2;
flat varying vec4 vGfx3;
flat varying vec4 vGfx4;
flat varying vec4 vGfx5;
flat varying vec4 vGfxTintShelter;
flat varying vec4 vGfxMapping;
varying vec3 vGfxWorld;
varying vec3 vGfxWorldNormal;
varying vec2 vGfxUv;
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
vGfxWorldNormal = normalize(transpose(mat3(viewMatrix)) * normalize(transformedNormal));
vGfxUv = uv;
float gfxSlot = gfxLayer;
vec3 gfxPaint = gfxTint;
vec4 gfxExtra = gfxAux;
#ifdef USE_BATCHING
int gfxBatchIndex = int(getIndirectIndex(gl_DrawID)) * 2;
int gfxBatchWidth = textureSize(gfxBatchParams,0).x;
vec4 gfxBatch0 = texelFetch(gfxBatchParams,ivec2(gfxBatchIndex % gfxBatchWidth,gfxBatchIndex / gfxBatchWidth),0);
int gfxBatchNext = gfxBatchIndex + 1;
gfxSlot = gfxBatch0.x;
gfxPaint = gfxBatch0.yzw;
gfxExtra = texelFetch(gfxBatchParams,ivec2(gfxBatchNext % gfxBatchWidth,gfxBatchNext / gfxBatchWidth),0);
#endif
int gfxI = int(floor(gfxSlot + 0.5));
vGfx0 = texelFetch(gfxTable, ivec2(gfxI,0), 0);
vGfx1 = texelFetch(gfxTable, ivec2(gfxI,1), 0);
vGfx2 = texelFetch(gfxTable, ivec2(gfxI,2), 0);
vGfx3 = texelFetch(gfxTable, ivec2(gfxI,3), 0);
vGfx4 = texelFetch(gfxTable, ivec2(gfxI,4), 0);
vGfx5 = texelFetch(gfxTable, ivec2(gfxI,5), 0);
vGfxTintShelter = vec4(gfxPaint, gfxExtra.x);
vGfxMapping = vec4(gfxExtra.yzw, gfxSlot);
#ifdef GFX_DECAL
vGfxDecal = gfxDecal;
#endif
`;
export const FRAGMENT_PARS=/* glsl */`
uniform highp sampler2DArray gfxAlbedo;
#ifdef GFX_NRAO
uniform highp sampler2DArray gfxNrao;
#endif
uniform float gfxWet;
uniform float gfxDebug;
uniform vec4 gfxDetail;
uniform float gfxNear;
flat varying vec4 vGfx0;
flat varying vec4 vGfx1;
flat varying vec4 vGfx2;
flat varying vec4 vGfx3;
flat varying vec4 vGfx4;
flat varying vec4 vGfx5;
flat varying vec4 vGfxTintShelter;
flat varying vec4 vGfxMapping;
varying vec3 vGfxWorld;
varying vec3 vGfxWorldNormal;
varying vec2 vGfxUv;
#ifdef GFX_DECAL
flat varying vec4 vGfxDecal;
#endif
float gfxLum(vec3 c) { return dot(c, vec3(0.2126,0.7152,0.0722)); }
vec3 gfxLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055,vec3(2.4)),step(vec3(0.04045),c)); }
vec2 gfxCoords() {
 float mode = vGfxMapping.x;
 vec3 n = normalize(vGfxWorldNormal), a = abs(n);
 vec2 coord;
 if(mode < 0.5) {
  if(a.y > a.x && a.y > a.z) coord = vec2(vGfxWorld.x * sign(n.y),vGfxWorld.z) / vGfx0.xy;
  else if(a.x > a.z) coord = vec2(-vGfxWorld.z * sign(n.x),-vGfxWorld.y) / vGfx0.xy;
  else coord = vec2(vGfxWorld.x * sign(n.z),-vGfxWorld.y) / vGfx0.xy;
 } else if(mode < 1.5) coord = vGfxWorld.xz / vGfx0.xy;
 else if(mode < 2.5) coord = vGfxUv / vGfx0.xy;
 else if(mode < 3.5) coord = vGfxUv;
 else coord = vec2(vGfxUv.x / vGfx0.x,vGfxUv.y);
 return coord + vGfxMapping.yz;
}
vec2 gfxClamp(vec2 p) {
 vec2 edge = 0.5 / vec2(textureSize(gfxAlbedo,0).xy);
 if(vGfx3.z < 0.5) p = clamp(p,edge,vec2(1.0)-edge);
 else if(vGfx3.z < 1.5) p.y = clamp(p.y,edge.y,1.0-edge.y);
 return p;
}
vec3 gfxNormal(vec3 mapN, vec3 geomView, vec2 coords) {
 vec3 n = normalize(transpose(mat3(viewMatrix)) * geomView);
 vec3 t, b;
 if(vGfxMapping.x < 1.5) {
  vec3 a = abs(vGfxWorldNormal);
  if(vGfxMapping.x > 0.5 || (a.y > a.x && a.y > a.z)) t = vec3(1.0,0.0,0.0) * (vGfxMapping.x > 0.5 ? 1.0 : sign(vGfxWorldNormal.y));
  else if(a.x > a.z) t = vec3(0.0,0.0,-sign(vGfxWorldNormal.x));
  else t = vec3(sign(vGfxWorldNormal.z),0.0,0.0);
  t = normalize(t - n * dot(n,t)); b = normalize(cross(n,t));
 } else {
  vec3 px = dFdx(vGfxWorld), py = dFdy(vGfxWorld);
  vec2 ux = dFdx(coords), uy = dFdy(coords);
  float det = ux.x * uy.y - ux.y * uy.x;
  float safeDet = (det < 0.0 ? -1.0 : 1.0) * max(abs(det),1e-8);
  t = (px * uy.y - py * ux.y) / safeDet;
  b = -(py * ux.x - px * uy.x) / safeDet;
  t = normalize(t - n * dot(n,t)); b = normalize(b - n * dot(n,b));
 }
 return normalize(mat3(viewMatrix) * (t * mapN.x + b * mapN.y + n * mapN.z));
}
`;
export const ALBEDO_BLOCK=/* glsl */`
vec2 gfxUV = gfxCoords();
#ifdef GFX_DECAL
if(vGfxDecal.z > 0.5) gfxUV.x = 1.0 - gfxUV.x;
#endif
vec2 gfxDx = dFdx(gfxUV), gfxDy = dFdy(gfxUV);
vec2 gfxSampleUV = gfxClamp(gfxUV);
vec4 gfxRaw = vGfx3.w > 0.5 ? vec4(vGfx5.rgb,1.0) : texture(gfxAlbedo,vec3(gfxSampleUV,vGfxMapping.w));
if(gfxDebug > 0.5 && gfxDebug < 1.5 && vGfx3.w < 0.5) gfxRaw = textureLod(gfxAlbedo,vec3(0.5,0.5,vGfxMapping.w),0.0);
vec4 gfxNR = vec4(0.5,0.5,vGfx0.z,1.0);
#ifdef GFX_NRAO
 #ifdef GFX_T1
  if(length(vViewPosition) < gfxNear && vGfx3.w < 0.5) gfxNR = textureGrad(gfxNrao,vec3(gfxSampleUV,vGfxMapping.w),gfxDx,gfxDy);
 #else
  if(vGfx3.w < 0.5) gfxNR = textureGrad(gfxNrao,vec3(gfxSampleUV,vGfxMapping.w),gfxDx,gfxDy);
 #endif
#endif
#ifdef GFX_DECAL
// The stored pixels are premultiplied in linear light. Standard's final chunk premultiplies once.
vec3 gfxColour = gfxRaw.rgb / max(gfxRaw.a,1e-5);
diffuseColor.a = gfxRaw.a * vGfxDecal.y;
if(vGfxDecal.w > 0.5) { if(gfxRaw.a < 0.5 && gfxDebug < 0.5) discard; diffuseColor.a = 1.0; }
#else
vec3 gfxColour = gfxRaw.rgb;
if(any(notEqual(vGfxTintShelter.rgb,vec3(0.0)))) {
 if(vGfx3.w > 0.5) gfxColour = vGfxTintShelter.rgb;
 else if(vGfx4.w > 0.5) gfxColour *= vGfxTintShelter.rgb;
}
if(vGfx4.w > 0.5 && vGfx3.w < 0.5) {
 float lum = gfxLum(gfxColour), limit = clamp(lum,vGfx1.y,vGfx1.z);
 gfxColour = lum > 1e-8 ? gfxColour * (limit/lum) : vec3(limit);
}
 #ifdef GFX_CUT
 diffuseColor.a = gfxRaw.a;
 #endif
#endif
float gfxExposure = clamp(gfxWet,0.0,1.0) * (1.0-clamp(vGfxTintShelter.w,0.0,1.0));
gfxExposure *= abs(normalize(vGfxWorldNormal).y) < 0.5 ? 0.55 : 1.0;
float gfxDarkExposure = vGfx5.w > 0.5 ? gfxExposure * vGfx3.y : gfxExposure;
gfxColour *= mix(1.0,vGfx2.x,gfxDarkExposure);
#ifndef GFX_T0
float gfxSaturation = mix(1.0,vGfx2.y,gfxExposure);
gfxColour = max(vec3(0.0),mix(vec3(gfxLum(gfxColour)),gfxColour,gfxSaturation));
#endif
diffuseColor.rgb *= gfxColour;
if(gfxDebug > 0.5) diffuseColor.a = 1.0;
`;
export const ROUGHNESS_BLOCK=/* glsl */`
float roughnessFactor = vGfx0.z;
#if defined(GFX_NRAO) && !defined(GFX_T1)
if(vGfx3.w < 0.5) roughnessFactor = gfxNR.b;
#endif
#ifdef GFX_DECAL
roughnessFactor = vGfxDecal.x;
#endif
#if !defined(GFX_T0) && !defined(GFX_DECAL)
roughnessFactor = mix(roughnessFactor,vGfx2.z,gfxExposure);
#endif
`;
export const METALNESS_BLOCK=/* glsl */`
float metalnessFactor = vGfx0.w;
if(vGfx4.x > 0.5 && vGfx3.w < 0.5) metalnessFactor = gfxRaw.a;
#ifdef GFX_DECAL
metalnessFactor = 0.0;
#endif
`;
export const NORMAL_BLOCK=/* glsl */`
#ifdef GFX_NRAO
vec2 gfxSlope = (gfxNR.rg * 2.0 - 1.0) * vGfx1.w;
#ifdef GFX_DETAIL
if(vGfx4.z > 0.5 && vGfx3.w < 0.5) {
 float f = (1.0-smoothstep(gfxDetail.y,gfxDetail.z,length(vViewPosition))) * gfxDetail.w;
 vec2 detailN = textureGrad(gfxNrao,vec3(gfxClamp(gfxUV * gfxDetail.x),vGfxMapping.w),gfxDx*gfxDetail.x,gfxDy*gfxDetail.x).rg * 2.0 - 1.0;
 gfxSlope += detailN * f;
}
#endif
vec3 gfxMapN = normalize(vec3(gfxSlope,sqrt(max(0.0,1.0-dot(gfxSlope,gfxSlope)))));
normal = gfxNormal(gfxMapN,normal,gfxUV);
#endif
`;
export const AO_BLOCK=/* glsl */`
reflectedLight.indirectDiffuse *= gfxNR.a * vGfx1.x;
reflectedLight.indirectSpecular *= gfxNR.a * vGfx1.x;
`;
export const DEBUG_BLOCK=/* glsl */`
if(gfxDebug > 0.5) {
 if(gfxDebug > 6.5) outgoingLight = gfxLinear(gfxNR.rgb);
 else if(gfxDebug > 5.5) outgoingLight = gfxRaw.rgb;
 else if(gfxDebug < 1.5) outgoingLight = gfxRaw.rgb;
 else if(gfxDebug < 2.5) outgoingLight = gfxLinear(gfxNR.rgb);
 else if(gfxDebug < 3.5) outgoingLight = vec3(max(0.0,dot(normal,normalize(vec3(1.0,0.0,1.0)))));
 else outgoingLight = vGfx5.rgb;
 diffuseColor.a = 1.0;
}
`;
function replaceInclude(shader,stage,name,code){const target='#include <'+name+'>';if(!shader[stage].includes(target))throw Error('Missing shader target '+stage+': '+target);shader[stage]=shader[stage].replace(target,code);}
export function patchShader(shader,{profile,kind,chunks,uniforms={}}){
 for(const [stage,targets]of Object.entries(REPLACE_TARGETS))for(const name of targets)if(!shader[stage].includes('#include <'+name+'>'))throw Error('Missing shader target '+name);
 const defs=[profile==='T0'?'GFX_T0':'',profile==='T1'?'GFX_T1':'',profile!=='T0'&&kind!=='decal'?'GFX_NRAO':'',['T3','T2'].includes(profile)&&kind!=='decal'?'GFX_DETAIL':'',kind==='cut'?'GFX_CUT':'',kind==='decal'?'GFX_DECAL':''].filter(Boolean).map(d=>'#define '+d).join('\n');
 replaceInclude(shader,'vertexShader','common','#include <common>\n'+defs+'\n'+VERTEX_PARS+'\n'+(chunks?.code('vertex_pars')??''));
 replaceInclude(shader,'vertexShader','worldpos_vertex','#include <worldpos_vertex>\n'+VERTEX_END+'\n'+(chunks?.code('vertex_end')??''));
 replaceInclude(shader,'fragmentShader','common','#include <common>\n'+defs+'\n'+FRAGMENT_PARS+'\n'+(chunks?.code('frag_pars')??''));
 for(const [target,code]of [['map_fragment',ALBEDO_BLOCK],['roughnessmap_fragment',ROUGHNESS_BLOCK],['metalnessmap_fragment',METALNESS_BLOCK],['normal_fragment_maps',NORMAL_BLOCK],['aomap_fragment',AO_BLOCK]])replaceInclude(shader,'fragmentShader',target,code);
 replaceInclude(shader,'fragmentShader','lights_fragment_end','#include <lights_fragment_end>\n'+(chunks?.code('light_end')??''));
 replaceInclude(shader,'fragmentShader','opaque_fragment',DEBUG_BLOCK+'\n#include <opaque_fragment>');
 replaceInclude(shader,'fragmentShader','tonemapping_fragment','if(gfxDebug < 0.5) {\n#include <tonemapping_fragment>\n}');
 const fog=chunks?.code('fog');if(fog)replaceInclude(shader,'fragmentShader','fog_fragment',fog);
 Object.assign(shader.uniforms,uniforms,chunks?.uniforms());return shader;
}
export function createCityMaterial({profile,kind,chunks,uniforms,msaa=false,catalog}){
 if(!['opaque','cut','decal'].includes(kind)||kind==='cut'&&['T1','T0'].includes(profile)||kind==='decal'&&profile==='T0')throw Error('Program unavailable '+profile+'/'+kind);
 for(const [stage,targets]of Object.entries(REPLACE_TARGETS))for(const name of targets)if(!ShaderLib.standard[stage].includes('#include <'+name+'>'))throw Error('Missing Standard target '+name);
 const decal=kind==='decal',m=new MeshStandardMaterial({color:0xffffff,roughness:1,metalness:0,vertexColors:!decal,side:kind==='cut'?DoubleSide:FrontSide,flatShading:false,transparent:decal,alphaTest:kind==='cut'?catalog.render.cutAlphaTest.value:0,alphaToCoverage:kind==='cut'&&!!msaa&&['T3','T2'].includes(profile),premultipliedAlpha:decal,fog:true,toneMapped:true,depthWrite:!decal,polygonOffset:decal,polygonOffsetFactor:decal?-1:0,polygonOffsetUnits:decal?-1:0});
 m.name='gfx2:xb3:'+kind;m.customProgramCacheKey=()=> 'gfx2:xb3:v1:'+kind+':'+profile+':'+chunks.hash();m.onBeforeCompile=shader=>patchShader(shader,{profile,kind,chunks,uniforms});m.userData.gfx2=true;return m;
}
