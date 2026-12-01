import { WebGLRenderTarget, RawShaderMaterial, GLSL3, HalfFloatType, FloatType, RGBAFormat, LinearFilter, NearestFilter, Matrix4, Vector2 } from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { qaAllowed } from '../../qagate.js';
import { WEATHER_DATA } from './weather_data.js';

const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
/** A zero-weight border is intentional, including the exact 8% boundary. */
// PROVISIONAL (XB10/XH1): fade ramps .08→.16 at edges, .05→.5 in roughness; T2 full resolution.
export function edgeFade(uv) {const d=Math.min(uv[0],uv[1],1-uv[0],1-uv[1]);return d<=.080000000001?0:smooth(.08,.16,d);}
const VS=/* glsl */`
in vec3 position;
in vec2 uv;
out vec2 gfx4d_uv;
void main(){gfx4d_uv=uv;gl_Position=vec4(position.xy,0.0,1.0);}
`;
const COPY_FS=/* glsl */`
precision highp float;
uniform sampler2D gfx4d_sceneColor;
uniform sampler2D gfx4d_sceneDepth;
uniform vec2 gfx4d_captureScale;
uniform vec2 gfx4d_captureTexel;
uniform vec2 gfx4d_nearFar;
uniform float gfx4d_orthographic;
in vec2 gfx4d_uv;
layout(location=0) out vec4 gfx4d_colorOut;
layout(location=1) out vec4 gfx4d_depthOut;
void main(){
 vec2 gfx4d_source=clamp(gfx4d_uv*gfx4d_captureScale,gfx4d_captureTexel*0.5,gfx4d_captureScale-gfx4d_captureTexel*0.5);
 float gfx4d_depth=texture(gfx4d_sceneDepth,gfx4d_source).r;
 float gfx4d_linear=mix(gfx4d_nearFar.x*gfx4d_nearFar.y/(gfx4d_nearFar.y-gfx4d_depth*(gfx4d_nearFar.y-gfx4d_nearFar.x)),mix(gfx4d_nearFar.x,gfx4d_nearFar.y,gfx4d_depth),gfx4d_orthographic);
 gfx4d_colorOut=texture(gfx4d_sceneColor,gfx4d_source);
 gfx4d_depthOut=vec4(gfx4d_linear,0.0,0.0,1.0);
}
`;
function rayGLSL(steps) {return /* glsl */`
uniform sampler2D gfx4d_historyColor;
uniform sampler2D gfx4d_historyDepth;
uniform mat4 gfx4d_prevVP;
uniform mat4 gfx4d_prevView;
uniform mat4 gfx4d_projection;
uniform mat4 gfx4d_currentView;
uniform vec2 gfx4d_historyScale;
uniform float gfx4d_historyValid;

float gfx4d_ssrEdge(vec2 gfx4d_uv) {
 float gfx4d_d=min(min(gfx4d_uv.x,gfx4d_uv.y),min(1.0-gfx4d_uv.x,1.0-gfx4d_uv.y));
 return smoothstep(0.08,0.16,gfx4d_d);
}
float gfx4d_rayDelta(vec3 gfx4d_point,out vec2 gfx4d_hitUv) {
 vec4 gfx4d_h=gfx4d_prevVP*vec4(gfx4d_point,1.0);
 gfx4d_hitUv=gfx4d_h.xy/max(gfx4d_h.w,0.00001)*0.5+0.5;
 if(gfx4d_h.w<=0.0||any(lessThan(gfx4d_hitUv,vec2(0.0)))||any(greaterThan(gfx4d_hitUv,vec2(1.0))))return -1e10;
 float gfx4d_z=-(gfx4d_prevView*vec4(gfx4d_point,1.0)).z;
 return gfx4d_z-texture(gfx4d_historyDepth,gfx4d_hitUv*gfx4d_historyScale).r;
}
vec4 gfx4d_ssr(vec3 gfx4d_world,vec3 gfx4d_normal,float gfx4d_roughness) {
 if(gfx4d_historyValid<0.5)return vec4(0.0);
 vec3 gfx4d_direction=reflect(normalize(gfx4d_world-cameraPosition),gfx4d_normal);
 // PROVISIONAL (XB10/XH1): .03m surface bias, 80m range, .25m + .5% depth thickness.
 vec3 gfx4d_start=gfx4d_world+gfx4d_normal*0.03;
 vec3 gfx4d_end=gfx4d_start+gfx4d_direction*80.0;
 vec4 gfx4d_a=gfx4d_projection*gfx4d_currentView*vec4(gfx4d_start,1.0);
 vec4 gfx4d_b=gfx4d_projection*gfx4d_currentView*vec4(gfx4d_end,1.0);
 if(gfx4d_a.w<=0.0)return vec4(0.0);
 if(gfx4d_b.w<=0.01){float gfx4d_clip=(gfx4d_a.w-0.01)/(gfx4d_a.w-gfx4d_b.w);gfx4d_end=mix(gfx4d_start,gfx4d_end,gfx4d_clip);gfx4d_b=gfx4d_projection*gfx4d_currentView*vec4(gfx4d_end,1.0);}
 vec3 gfx4d_q0=gfx4d_start/gfx4d_a.w,gfx4d_q1=gfx4d_end/gfx4d_b.w;
 float gfx4d_k0=1.0/gfx4d_a.w,gfx4d_k1=1.0/gfx4d_b.w;
 vec2 gfx4d_screen0=gfx4d_a.xy/gfx4d_a.w*0.5+0.5,gfx4d_screen1=gfx4d_b.xy/gfx4d_b.w*0.5+0.5;
 float gfx4d_lastT=0.0,gfx4d_lastDelta=-1e10;
 for(int gfx4d_step=1;gfx4d_step<=${steps};gfx4d_step++){
  float gfx4d_t=float(gfx4d_step)/float(${steps});
  vec2 gfx4d_screen=mix(gfx4d_screen0,gfx4d_screen1,gfx4d_t);
  if(any(lessThan(gfx4d_screen,vec2(0.0)))||any(greaterThan(gfx4d_screen,vec2(1.0))))break;
  vec3 gfx4d_point=mix(gfx4d_q0,gfx4d_q1,gfx4d_t)/mix(gfx4d_k0,gfx4d_k1,gfx4d_t);
  vec2 gfx4d_uv;float gfx4d_delta=gfx4d_rayDelta(gfx4d_point,gfx4d_uv);
  if(gfx4d_delta>=0.0&&gfx4d_lastDelta<0.0){
   float gfx4d_lo=gfx4d_lastT,gfx4d_hi=gfx4d_t;
   for(int gfx4d_refine=0;gfx4d_refine<2;gfx4d_refine++){
    float gfx4d_mid=(gfx4d_lo+gfx4d_hi)*0.5;
    vec3 gfx4d_refined=mix(gfx4d_q0,gfx4d_q1,gfx4d_mid)/mix(gfx4d_k0,gfx4d_k1,gfx4d_mid);
    float gfx4d_diff=gfx4d_rayDelta(gfx4d_refined,gfx4d_uv);
    if(gfx4d_diff>=0.0)gfx4d_hi=gfx4d_mid;else gfx4d_lo=gfx4d_mid;
   }
   gfx4d_point=mix(gfx4d_q0,gfx4d_q1,gfx4d_hi)/mix(gfx4d_k0,gfx4d_k1,gfx4d_hi);
   gfx4d_delta=gfx4d_rayDelta(gfx4d_point,gfx4d_uv);
   float gfx4d_depth=texture(gfx4d_historyDepth,gfx4d_uv*gfx4d_historyScale).r;
   float gfx4d_thickness=max(0.25,gfx4d_depth*0.005);
   if(gfx4d_delta<=gfx4d_thickness){
    float gfx4d_weight=gfx4d_ssrEdge(gfx4d_screen0)*gfx4d_ssrEdge(gfx4d_uv)*gfx4d_ssrEdge(gfx4d_screen)*(1.0-smoothstep(0.05,0.5,gfx4d_roughness));
    return vec4(texture(gfx4d_historyColor,gfx4d_uv*gfx4d_historyScale).rgb,gfx4d_weight);
   }
   // A failed thickness test is an environment miss, never a clamped history edge.
   return vec4(0.0);
  }
  gfx4d_lastT=gfx4d_t;gfx4d_lastDelta=gfx4d_delta;
 }
 return vec4(0.0);
}
`;}
const OFF_GLSL='vec4 gfx4d_ssr(vec3 gfx4d_world,vec3 gfx4d_normal,float gfx4d_roughness){return vec4(0.0);}';

/** Call capture AFTER the resolved scene draw. The next scene uses that history. */
export function createSsrLite({renderer,profile}={}) {
 profile=typeof profile==='string'?profile:profile?.id??'T0';
 let qaOn=false;
 try{qaOn=profile==='T2M'&&qaAllowed()&&new URLSearchParams(globalThis.location?.search??'').get('ssr')==='on';}catch{}
 const steps=profile==='T3'?16:profile==='T2'?8:qaOn?4:0,enabled=steps>0,scale=qaOn ? .5 : 1;
 const uniforms={gfx4d_historyColor:{value:null},gfx4d_historyDepth:{value:null},gfx4d_prevVP:{value:new Matrix4()},gfx4d_prevView:{value:new Matrix4()},gfx4d_projection:{value:new Matrix4()},gfx4d_currentView:{value:new Matrix4()},gfx4d_historyScale:{value:new Vector2(1,1)},gfx4d_historyValid:{value:0}};
 const copyUniforms={gfx4d_sceneColor:{value:null},gfx4d_sceneDepth:{value:null},gfx4d_captureScale:{value:new Vector2(1,1)},gfx4d_captureTexel:{value:new Vector2(1,1)},gfx4d_nearFar:{value:new Vector2(.1,10000)},gfx4d_orthographic:{value:0}};
 const material=enabled?new RawShaderMaterial({glslVersion:GLSL3,vertexShader:VS,fragmentShader:COPY_FS,uniforms:copyUniforms,depthTest:false,depthWrite:false,toneMapped:false}):null;
 const quad=enabled?new FullScreenQuad(material):null,size=new Vector2();let target=null,captures=0,disposed=false;
 function setCamera(camera){if(!enabled||!camera)return;uniforms.gfx4d_projection.value.copy(camera.projectionMatrix);uniforms.gfx4d_currentView.value.copy(camera.matrixWorldInverse);}
 function capture(sceneColor,sceneDepth,camera,uvScale) {
  if(!enabled||disposed)return;if(!renderer||!sceneColor||!sceneDepth||!camera)throw Error('xb4d: SSR capture needs renderer, resolved color/depth and camera');
  renderer.getDrawingBufferSize(size);const w=Math.max(1,Math.ceil((sceneColor.image?.width??size.x)*scale)),h=Math.max(1,Math.ceil((sceneColor.image?.height??size.y)*scale));
  const old=renderer.getRenderTarget(),oldFace=renderer.getActiveCubeFace?.(),oldMip=renderer.getActiveMipmapLevel?.();
  const sx=uvScale?.x??uvScale?.[0]??1,sy=uvScale?.y??uvScale?.[1]??1;
  const vw=Math.max(1,Math.floor(w*sx)),vh=Math.max(1,Math.floor(h*sy));
  const sw=sceneColor.image?.width??size.x,sh=sceneColor.image?.height??size.y;
  // The only history target may be reallocated or partly overwritten below.
  uniforms.gfx4d_historyValid.value=0;
  let failed=false,failure;
  try{
   if(!target){target=new WebGLRenderTarget(w,h,{count:2,type:HalfFloatType,format:RGBAFormat,depthBuffer:false,minFilter:LinearFilter,magFilter:LinearFilter});target.textures[1].type=FloatType;target.textures[1].minFilter=target.textures[1].magFilter=NearestFilter;target.texture.name='gfx4d SSR previous colour';target.textures[1].name='gfx4d SSR previous linear depth';}
   else if(target.width!==w||target.height!==h)target.setSize(w,h);
   target.viewport.set(0,0,vw,vh);target.scissor.copy(target.viewport);target.scissorTest=true;
   copyUniforms.gfx4d_sceneColor.value=sceneColor;copyUniforms.gfx4d_sceneDepth.value=sceneDepth;copyUniforms.gfx4d_captureScale.value.set(Math.floor(sw*sx)/sw,Math.floor(sh*sy)/sh);copyUniforms.gfx4d_captureTexel.value.set(1/sw,1/sh);copyUniforms.gfx4d_nearFar.value.set(camera.near,camera.far);copyUniforms.gfx4d_orthographic.value=+!!camera.isOrthographicCamera;
   renderer.setRenderTarget(target);quad.render(renderer);
  }catch(error){failed=true;failure=error;}
  try{renderer.setRenderTarget(old,oldFace,oldMip);}catch(error){
   if(!failed)throw error;
   // Keep the original thrown value, even when it cannot carry cleanup detail.
   try{Object.defineProperty(failure,'ssrRestoreError',{value:error,configurable:true});}catch{}
  }
  if(failed)throw failure;
  uniforms.gfx4d_historyColor.value=target.textures[0];uniforms.gfx4d_historyDepth.value=target.textures[1];uniforms.gfx4d_historyScale.value.set(vw/w,vh/h);
  uniforms.gfx4d_prevView.value.copy(camera.matrixWorldInverse);uniforms.gfx4d_prevVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);setCamera(camera);captures++;uniforms.gfx4d_historyValid.value=1;
 }
 return {enabled,uniforms,GLSL:enabled?rayGLSL(steps):OFF_GLSL,material,setCamera,capture,get historyTexture(){return target?.textures[0]??null;},get historyTarget(){return target;},info:()=>({profile,enabled,steps,resolutionScale:scale,qaOn,captures,drawCallsPerCapture:enabled?1:0,width:target?.width??0,height:target?.height??0,historyValid:!!uniforms.gfx4d_historyValid.value}),dispose(){if(disposed)return;disposed=true;target?.dispose();quad?.dispose();material?.dispose();uniforms.gfx4d_historyValid.value=0;uniforms.gfx4d_historyColor.value=null;uniforms.gfx4d_historyDepth.value=null;}};
}
