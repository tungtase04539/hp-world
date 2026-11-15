import * as THREE from 'three';
import { LAMP_TYPES, createLampIndex } from './lamps.js';

const SPAN=384, HEIGHT_SCALE=64, HEIGHT_BIAS=32, WALL_Y=1.5;
const profileId=p=>typeof p==='string'?p:p?.id;
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
/** XD6 §7.2: radial offset (dx,dz), receiver height relative to foot, unit normal. */
export function irradianceFor(type,dx,y,dz,nx,ny,nz){
 const h=type.headH-y,d2=dx*dx+dz*dz+h*h;if(d2<1e-8)return 0;
 const r=Math.hypot(dx,dz),theta=Math.atan2(r,h),cone=type.cone;
 const f=!cone||cone.omni?1:smooth(0,1,(cone.outerDeg-theta*180/Math.PI)/(cone.outerDeg-(cone.innerDeg??cone.outerDeg*.7)));
 return type.intensity0*(1+(type.bat||0)*Math.sin(theta)**2)*f*Math.max(0,(-dx*nx+h*ny-dz*nz)/Math.sqrt(d2))/d2;
}

// A second MRT attachment stores four nonnegative horizontal irradiance moments.
// This preserves wall direction without guessing it from a scalar height channel.
// Both attachments are produced by ONE instanced draw (not two light passes).
// PROVISIONAL (XB10/XH1): four-cardinal wall moments, green-weighted height,
// and a 3m exponential height fade for the otherwise unspecified arch receiver.
export const LIGHTGRID_GLSL=/* glsl */`
uniform sampler2D gfx4c_static;
uniform sampler2D gfx4c_staticWall;
uniform sampler2D gfx4c_dynamic;
uniform sampler2D gfx4c_dynamicWall;
uniform vec2 gfx4c_center;
uniform float gfx4c_span;
uniform float gfx4c_groundY;
uniform float gfx4c_exposure;
uniform float gfx4c_night;
uniform float gfx4c_hasDynamic;
uniform float gfx4c_debug;
// Bound the combined grid + nearest-lamp contribution in linear scene units.
// One scalar preserves HPS/halogen chromaticity when a source saturates.
vec3 gfx4c_limit(vec3 gfx4c_rgb, float gfx4c_cap) {
 return gfx4c_rgb*min(1.0,gfx4c_cap/max(max(gfx4c_rgb.r,gfx4c_rgb.g),max(gfx4c_rgb.b,0.000001)));
}
vec3 gfx4c_decode(vec4 gfx4c_g, vec4 gfx4c_w, vec3 gfx4c_p, vec3 gfx4c_n) {
 if(gfx4c_g.g < 0.000001) return vec3(0.0);
 float gfx4c_h=64.0*gfx4c_g.a/gfx4c_g.g-32.0;
 float gfx4c_y=gfx4c_p.y-gfx4c_groundY;
 if(gfx4c_h<0.0 && dot(gfx4c_w,vec4(1.0))<0.000001) return gfx4c_g.rgb*max(-gfx4c_n.y,0.0)*exp(-abs(gfx4c_y+gfx4c_h)/3.0);
 gfx4c_h=max(gfx4c_h,0.0); // RGBA8 moment rounding must not turn a downlight into an uplight.
 // PROVISIONAL (XB10/XH1): one weighted height, 3m horizontal footprint,
 // bounded inverse-cube transfer outside the exact 0m / 1.5m receiver planes.
 float gfx4c_v=min(4.0,pow((gfx4c_h*gfx4c_h+9.0)/(pow(gfx4c_h-gfx4c_y,2.0)+9.0),1.5));
 float gfx4c_f=min(4.0,pow((pow(gfx4c_h-1.5,2.0)+9.0)/(pow(gfx4c_h-gfx4c_y,2.0)+9.0),1.5));
 float gfx4c_top=1.0-smoothstep(gfx4c_h,gfx4c_h+3.0,gfx4c_y);
 float gfx4c_wall=dot(gfx4c_w,vec4(max(gfx4c_n.x,0.0),max(-gfx4c_n.x,0.0),max(gfx4c_n.z,0.0),max(-gfx4c_n.z,0.0)));
 return (gfx4c_g.rgb*max(gfx4c_n.y,0.0)*gfx4c_v+gfx4c_g.rgb/gfx4c_g.g*gfx4c_wall*gfx4c_f)*gfx4c_top;
}
vec3 gfx4c_grid(vec3 gfx4c_worldPos, vec3 gfx4c_worldNormal) {
 if(gfx4c_night<=0.0) return vec3(0.0);
 vec2 gfx4c_uv=(gfx4c_worldPos.xz-gfx4c_center)/gfx4c_span+0.5;
 if(any(lessThan(gfx4c_uv,vec2(0.0)))||any(greaterThan(gfx4c_uv,vec2(1.0)))) return vec3(0.0);
 vec3 gfx4c_e=gfx4c_decode(texture2D(gfx4c_static,gfx4c_uv)*gfx4c_exposure,texture2D(gfx4c_staticWall,gfx4c_uv)*gfx4c_exposure,gfx4c_worldPos,gfx4c_worldNormal);
 if(gfx4c_hasDynamic>0.5) gfx4c_e+=gfx4c_decode(texture2D(gfx4c_dynamic,gfx4c_uv)*gfx4c_exposure,texture2D(gfx4c_dynamicWall,gfx4c_uv)*gfx4c_exposure,gfx4c_worldPos,gfx4c_worldNormal);
 return gfx4c_limit(gfx4c_e*gfx4c_night,1.5*3.14159265359);
}
#if GFX4C_SPEC
uniform vec4 gfx4c_lampPos[4];
uniform vec4 gfx4c_lampColor[4];
uniform vec4 gfx4c_lampShape[4];
#endif
`;
const LIGHT_CODE=/* glsl */`
// gfx4c:light:end:v1
vec3 gfx4c_wp=(-vViewPosition-viewMatrix[3].xyz)*mat3(viewMatrix);
vec3 gfx4c_wn=normalize(normal*mat3(viewMatrix));
vec3 gfx4c_added=gfx4c_grid(gfx4c_wp,gfx4c_wn);
vec3 gfx4c_diffuse=gfx4c_added*BRDF_Lambert(diffuseColor.rgb);
vec3 gfx4c_specular=vec3(0.0);
#if GFX4C_SPEC && defined(STANDARD)
 if(gfx4c_night>0.0 && gfx4c_debug<0.5) {
  for(int gfx4c_i=0;gfx4c_i<4;gfx4c_i++) {
   if(gfx4c_lampPos[gfx4c_i].w==0.0) continue;
   vec3 gfx4c_delta=gfx4c_lampPos[gfx4c_i].xyz-gfx4c_wp;
   float gfx4c_d2=max(dot(gfx4c_delta,gfx4c_delta),0.01);
   vec3 gfx4c_ld=mat3(viewMatrix)*gfx4c_delta*inversesqrt(gfx4c_d2);
   float gfx4c_nl=max(dot(normal,gfx4c_ld),0.0);
   if(gfx4c_nl<=0.0) continue;
   vec3 gfx4c_half=normalize(gfx4c_ld+geometryViewDir);
   float gfx4c_nh=max(dot(normal,gfx4c_half),0.0),gfx4c_nv=max(dot(normal,geometryViewDir),0.001);
   // PROVISIONAL (XB10/XH1): isotropic GGX/Schlick geometry term for the four-lamp detail.
   float gfx4c_alpha=pow(max(material.roughness,0.0525),2.0),gfx4c_a2=gfx4c_alpha*gfx4c_alpha;
   float gfx4c_den=gfx4c_nh*gfx4c_nh*(gfx4c_a2-1.0)+1.0;
   float gfx4c_D=gfx4c_a2/(3.14159265359*gfx4c_den*gfx4c_den);
   float gfx4c_k=pow(material.roughness+1.0,2.0)/8.0;
   float gfx4c_G=(gfx4c_nv/(gfx4c_nv*(1.0-gfx4c_k)+gfx4c_k))*(gfx4c_nl/(gfx4c_nl*(1.0-gfx4c_k)+gfx4c_k));
   vec3 gfx4c_f0=material.specularColorBlended; // r186 PhysicalMaterial, including IOR/metalness.
   vec3 gfx4c_F=gfx4c_f0+(1.0-gfx4c_f0)*pow(1.0-max(dot(geometryViewDir,gfx4c_half),0.0),5.0);
   float gfx4c_angle=degrees(acos(clamp(gfx4c_delta.y*gfx4c_lampPos[gfx4c_i].w/sqrt(gfx4c_d2),-1.0,1.0)));
   vec4 gfx4c_shape=gfx4c_lampShape[gfx4c_i];
   float gfx4c_cone=gfx4c_shape.y>=179.0?1.0:1.0-smoothstep(gfx4c_shape.x,gfx4c_shape.y,gfx4c_angle);
   float gfx4c_bat=1.0+gfx4c_shape.z*(1.0-gfx4c_delta.y*gfx4c_delta.y/gfx4c_d2);
   float gfx4c_edge=1.0-smoothstep(gfx4c_shape.w*0.8,gfx4c_shape.w,length(gfx4c_delta.xz));
   gfx4c_specular+=gfx4c_lampColor[gfx4c_i].rgb*gfx4c_cone*gfx4c_bat*gfx4c_edge/gfx4c_d2*gfx4c_D*gfx4c_G*gfx4c_F/(4.0*gfx4c_nv)*gfx4c_night;
  }
 }
#endif
// Clamp the sum, so overlapping pools and a narrow GGX peak cannot each
// spend a separate 1.5x albedo budget. Retain a zero budget on black albedo.
vec3 gfx4c_budget=1.5*max(diffuseColor.rgb,vec3(0.0));
vec3 gfx4c_sum=gfx4c_diffuse+gfx4c_specular;
float gfx4c_scale=min(1.0,min(min(gfx4c_budget.r/max(gfx4c_sum.r,0.000001),gfx4c_budget.g/max(gfx4c_sum.g,0.000001)),gfx4c_budget.b/max(gfx4c_sum.b,0.000001)));
reflectedLight.indirectDiffuse+=gfx4c_diffuse*gfx4c_scale;
reflectedLight.indirectSpecular+=gfx4c_specular*gfx4c_scale;
// QA reads the added irradiance in linear float, independent of the BRDF.
if(gfx4c_debug>0.5) {
 reflectedLight.directDiffuse=vec3(0.0);reflectedLight.indirectDiffuse=gfx4c_added;
 reflectedLight.directSpecular=vec3(0.0);reflectedLight.indirectSpecular=vec3(0.0);
 totalEmissiveRadiance=vec3(0.0);
}
`;
function insertAfter(source,chunk,code){
 const re=new RegExp('^[ \\t]*#include <'+chunk+'>[ \\t]*$','gm');
 const matches=source.match(re);if(matches?.length!==1)throw Error('xb4c: missing <'+chunk+'>');
 return source.replace(re,line=>line+'\n'+code);
}
function makePatch(profile,uniforms){
 const pars=`// gfx4c:pars:v1\n#define GFX4C_SPEC ${profile==='T3'?1:0}\n${LIGHTGRID_GLSL}`;
 return {id:'xb4c-light',appliesTo:m=>!!(m?.isMeshLambertMaterial||m?.isMeshPhongMaterial||m?.isMeshStandardMaterial||m?.isMeshPhysicalMaterial),cacheKey:`gfx2:xb4c:v2:${profile}`,uniforms,
  transform(shader){if(shader.fragmentShader.includes('// gfx4c:pars:v1'))return;let fragment=insertAfter(shader.fragmentShader,'common',pars);fragment=insertAfter(fragment,'lights_fragment_end',LIGHT_CODE);shader.fragmentShader=fragment;Object.assign(shader.uniforms,uniforms);},
  xb3Chunks:[{slot:'frag_pars',id:'20-xb4c-light-pars',code:pars,uniforms},{slot:'light_end',id:'20-xb4c-light',code:LIGHT_CODE,uniforms}]};
}
const SPLAT_VERTEX=/* glsl */`
precision highp float;
in vec2 gfx4c_corner;
in vec3 gfx4c_source;
in vec3 gfx4c_color;
in vec4 gfx4c_shape;
in vec4 gfx4c_power;
in vec4 gfx4c_box;
uniform vec2 gfx4c_center;
uniform float gfx4c_span;
flat out vec3 gfx4c_src;
flat out vec3 gfx4c_rgb;
flat out vec4 gfx4c_s;
flat out vec4 gfx4c_p;
flat out vec4 gfx4c_b;
void main(){
 vec2 gfx4c_xz=gfx4c_source.xz+gfx4c_corner*gfx4c_shape.y;
 gfx4c_src=gfx4c_source;gfx4c_rgb=gfx4c_color;gfx4c_s=gfx4c_shape;gfx4c_p=gfx4c_power;gfx4c_b=gfx4c_box;
 gl_Position=vec4((gfx4c_xz-gfx4c_center)/gfx4c_span*2.0,0.0,1.0);
}
`;
// PROVISIONAL (XB10/XH1): radial edge fade over the outer 20%; box edges
// .5m sideways / .25m at the facade / .75m at the end, wall response toward
// its opening; quadratic range fade for headlights. CPU uses the same kernels.
const SPLAT_FRAGMENT=/* glsl */`
precision highp float;
flat in vec3 gfx4c_src;
flat in vec3 gfx4c_rgb;
flat in vec4 gfx4c_s;
flat in vec4 gfx4c_p;
flat in vec4 gfx4c_b;
uniform float gfx4c_groundY;
uniform float gfx4c_exposure;
uniform vec2 gfx4c_center;
uniform float gfx4c_span;
uniform float gfx4c_splatSize;
layout(location=0) out vec4 gfx4c_groundOut;
layout(location=1) out vec4 gfx4c_wallOut;
float gfx4c_distribution(float gfx4c_r,float gfx4c_h){
 float gfx4c_d2=max(gfx4c_r*gfx4c_r+gfx4c_h*gfx4c_h,0.0001);
 float gfx4c_angle=degrees(atan(gfx4c_r,gfx4c_h));
 float gfx4c_c=gfx4c_s.w>=179.0?1.0:1.0-smoothstep(gfx4c_s.z,gfx4c_s.w,gfx4c_angle);
 return gfx4c_p.x*(1.0+gfx4c_p.y*gfx4c_r*gfx4c_r/gfx4c_d2)*gfx4c_c/pow(gfx4c_d2,1.5);
}
void main(){
 // Exact texel centres avoid subpixel rasterisation of the splat boundary
 // moving the interpolated world position (notably on a 2m tail splat).
 vec2 gfx4c_xz=gfx4c_center+(gl_FragCoord.xy/gfx4c_splatSize-0.5)*gfx4c_span;
 vec2 gfx4c_d=gfx4c_src.xz-gfx4c_xz;
 float gfx4c_r=length(gfx4c_d),gfx4c_h=gfx4c_src.y-gfx4c_groundY;
 float gfx4c_e=0.0;vec4 gfx4c_w=vec4(0.0);
 if(gfx4c_s.x<0.5 || gfx4c_s.x>2.5){
  if(gfx4c_r>=gfx4c_s.y) discard;
  float gfx4c_edge=1.0-smoothstep(gfx4c_s.y*0.8,gfx4c_s.y,gfx4c_r);
  if(gfx4c_s.x>2.5) {gfx4c_e=gfx4c_distribution(gfx4c_r,6.0)*6.0;gfx4c_h=-(gfx4c_h+6.0);}
  else {
   gfx4c_e=gfx4c_distribution(gfx4c_r,gfx4c_h)*max(gfx4c_h,0.0);
   float gfx4c_wall=gfx4c_distribution(gfx4c_r,gfx4c_h-1.5);
   gfx4c_w=vec4(max(gfx4c_d.x,0.0),max(-gfx4c_d.x,0.0),max(gfx4c_d.y,0.0),max(-gfx4c_d.y,0.0))*gfx4c_wall;
  }
  gfx4c_e*=gfx4c_edge;gfx4c_w*=gfx4c_edge;
 } else if(gfx4c_s.x<1.5) {
  vec2 gfx4c_q=-gfx4c_d;
  float gfx4c_u=dot(gfx4c_q,vec2(gfx4c_b.y,-gfx4c_b.x)),gfx4c_v=dot(gfx4c_q,gfx4c_b.xy);
  gfx4c_e=gfx4c_p.x*(1.0-smoothstep(gfx4c_b.z-0.5,gfx4c_b.z,abs(gfx4c_u)))*smoothstep(0.0,0.25,gfx4c_v)*(1.0-smoothstep(gfx4c_b.w-0.75,gfx4c_b.w,gfx4c_v));
  gfx4c_w=vec4(max(-gfx4c_b.x,0.0),max(gfx4c_b.x,0.0),max(-gfx4c_b.y,0.0),max(gfx4c_b.y,0.0))*gfx4c_e;
 } else {
  float gfx4c_forward=dot(-gfx4c_d,gfx4c_b.xy),gfx4c_side=dot(-gfx4c_d,vec2(gfx4c_b.y,-gfx4c_b.x));
  if(gfx4c_forward<=0.0||gfx4c_r>=gfx4c_s.y) discard;
  float gfx4c_angle=degrees(atan(abs(gfx4c_side),gfx4c_forward));
  gfx4c_e=gfx4c_p.x*pow(1.0-gfx4c_r/gfx4c_s.y,2.0)*(1.0-smoothstep(gfx4c_s.z,gfx4c_s.w,gfx4c_angle));
  vec2 gfx4c_dir=gfx4c_d/max(gfx4c_r,0.01);
  gfx4c_w=vec4(max(gfx4c_dir.x,0.0),max(-gfx4c_dir.x,0.0),max(gfx4c_dir.y,0.0),max(-gfx4c_dir.y,0.0))*gfx4c_e;
 }
 gfx4c_e*=gfx4c_rgb.g;gfx4c_w*=gfx4c_rgb.g;
 gfx4c_groundOut=vec4(gfx4c_rgb/gfx4c_rgb.g*gfx4c_e,gfx4c_e*clamp((gfx4c_h+32.0)/64.0,0.0,1.0))/gfx4c_exposure;
 gfx4c_wallOut=gfx4c_w/gfx4c_exposure;
}
`;
function target(size,half){const rt=new THREE.WebGLRenderTarget(size,size,{count:2,type:half?THREE.HalfFloatType:THREE.UnsignedByteType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,stencilBuffer:false,generateMipmaps:false});for(const t of rt.textures){t.colorSpace=THREE.NoColorSpace;t.internalFormat=half?'RGBA16F':'RGBA8';}return rt;}
function testHalf(renderer){
 const previous=renderer.getRenderTarget(),clear=renderer.getClearColor(new THREE.Color()),alpha=renderer.getClearAlpha(),auto=renderer.autoClear;
 const rt=target(1,true),scene=new THREE.Scene(),camera=new THREE.Camera(),geometry=new THREE.PlaneGeometry(2,2);
 const material=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:'precision highp float;in vec3 position;void main(){gl_Position=vec4(position,1.0);}',fragmentShader:'precision highp float;layout(location=0)out vec4 gfx4c_a;layout(location=1)out vec4 gfx4c_b;void main(){gfx4c_a=vec4(0.25);gfx4c_b=vec4(0.25);}',depthTest:false,depthWrite:false,transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendEquation:THREE.AddEquation});
 scene.add(new THREE.Mesh(geometry,material),new THREE.Mesh(geometry,material));let complete=false,value=null,error=null;
 try{renderer.autoClear=false;renderer.setRenderTarget(rt);renderer.setClearColor(0,0);renderer.clear();const gl=renderer.getContext();complete=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;renderer.render(scene,camera);const pixels=new Uint16Array(4);renderer.readRenderTargetPixels(rt,0,0,1,1,pixels);value=THREE.DataUtils.fromHalfFloat(pixels[1]);error=gl.getError();}
 catch(e){error=String(e.message);}
 finally{renderer.setRenderTarget(previous);renderer.setClearColor(clear,alpha);renderer.autoClear=auto;geometry.dispose();material.dispose();rt.dispose();}
 return {complete,value,error,ok:complete&&Math.abs(value-.5)<.01&&error===0};
}
function capabilities(renderer,caps){
 if(!renderer||caps.cpuOnly)return {cpuOnly:true,colorBufferFloat:false,colorBufferHalfFloat:false,floatBlend:false,renderTest:null,format:caps.forceRGBA8?'RGBA8':'RGBA16F',forcedRGBA8:!!caps.forceRGBA8};
 const colorBufferFloat=renderer.extensions.has('EXT_color_buffer_float'),colorBufferHalfFloat=renderer.extensions.has('EXT_color_buffer_half_float'),floatBlend=renderer.extensions.has('EXT_float_blend');
 const renderTest=(colorBufferFloat||colorBufferHalfFloat)?testHalf(renderer):null;
 return {cpuOnly:false,colorBufferFloat,colorBufferHalfFloat,floatBlend,renderTest,format:!caps.forceRGBA8&&renderTest?.ok?'RGBA16F':'RGBA8',forcedRGBA8:!!caps.forceRGBA8};
}
function sourceRow(s,groundY){
 const t=LAMP_TYPES[s.type];if(!t)throw Error('xb4c: unknown source '+s.type);
 const color=s.color||(s.hps?LAMP_TYPES.L_HPS_COBRA.color:t.color)||[1,1,1],intensity=s.on===false?0:(s.intensity??1);
 let kind=0,radius=s.radius??t.radius??2,inner=t.cone?.innerDeg??(t.cone?.outerDeg??180)*.7,outer=t.cone?.outerDeg??180,power=t.intensity0??s.intensity0??0,bat=t.bat??0;
 let y=s.y??groundY+(t.headH??1);
 if(t.spill){kind=1;radius=Math.hypot(s.width??3.5*t.spill.widthFromOpening,s.depth??t.spill.depthM);power=t.targetsLinear.sidewalk1m5;y=(s.y??groundY)+t.spill.heightM;}
 else if(t.rangeM){kind=2;radius=t.rangeM;power=Math.min(s.intensity0??1,.6);} // PROVISIONAL (XB10/XH1): headlight irradiance amplitude, XD6 supplies range/colour only.
 else if(s.type==='V_TAIL'){radius=2;power=s.intensity0??.06;inner=outer=180;y=s.y??groundY+.65;} // PROVISIONAL (XB10/XH1): small tail radius/power/head height; power .06 (XB4HFUFU: .12 read as saturated red wash under cars).
 else if(t.cone?.up){kind=3;power=t.targetsLinear.surface*36;} // PROVISIONAL (XB10/XH1): arch test surface 6m above head (XD6 has no placement/I0).
 return {x:s.x,y,z:s.z,color:color.map(c=>c*intensity),kind,radius,inner,outer,power,bat,dirX:s.dirX??0,dirZ:s.dirZ??1,halfWidth:(s.width??3.5*(t.spill?.widthFromOpening??1))/2,depth:s.depth??t.spill?.depthM??0};
}
function splatter(uniforms){
 const material=new THREE.RawShaderMaterial({name:'gfx4c-splat',glslVersion:THREE.GLSL3,vertexShader:SPLAT_VERTEX,fragmentShader:SPLAT_FRAGMENT,uniforms,depthTest:false,depthWrite:false,transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendEquation:THREE.AddEquation,toneMapped:false});
 material.customProgramCacheKey=()=> 'gfx2:xb4c:splat:v1';
 function layer(){const geometry=new THREE.InstancedBufferGeometry();geometry.setAttribute('gfx4c_corner',new THREE.Float32BufferAttribute([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1],2));geometry.setDrawRange(0,6);const scene=new THREE.Scene(),mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;scene.add(mesh);let capacity=0;
  function fill(rows){if(rows.length>capacity){capacity=Math.max(16,2**Math.ceil(Math.log2(rows.length)));for(const [key,size]of [['source',3],['color',3],['shape',4],['power',4],['box',4]])geometry.setAttribute('gfx4c_'+key,new THREE.InstancedBufferAttribute(new Float32Array(capacity*size),size).setUsage(THREE.DynamicDrawUsage));}
   for(let i=0;i<rows.length;i++){const s=rows[i];geometry.attributes.gfx4c_source.setXYZ(i,s.x,s.y,s.z);geometry.attributes.gfx4c_color.setXYZ(i,...s.color);geometry.attributes.gfx4c_shape.setXYZW(i,s.kind,s.radius,s.inner,s.outer);geometry.attributes.gfx4c_power.setXYZW(i,s.power,s.bat,0,0);geometry.attributes.gfx4c_box.setXYZW(i,s.dirX,s.dirZ,s.halfWidth,s.depth);}
   for(const a of Object.values(geometry.attributes))if(a.isInstancedBufferAttribute)a.needsUpdate=true;geometry.instanceCount=rows.length;
  }return {scene,fill,bytes:()=>Object.values(geometry.attributes).reduce((n,a)=>n+a.array.byteLength,0),dispose:()=>geometry.dispose()};
 }return {material,layer};
}
function cpuSplat(s,x,z,groundY){
 const dx=s.x-x,dz=s.z-z,r=Math.hypot(dx,dz);let h=s.y-groundY,e=0,w=[0,0,0,0];
 const distribution=dy=>{const d2=Math.max(r*r+dy*dy,.0001),angle=Math.atan2(r,dy)*180/Math.PI,c=s.outer>=179?1:1-smooth(s.inner,s.outer,angle);return s.power*(1+s.bat*r*r/d2)*c/Math.pow(d2,1.5);};
 if(s.kind===0||s.kind===3){if(r>=s.radius)return null;const edge=1-smooth(s.radius*.8,s.radius,r);if(s.kind===3){e=distribution(6)*6;h=-(h+6);}else{e=distribution(h)*Math.max(h,0);const f=distribution(h-WALL_Y);w=[Math.max(dx,0)*f,Math.max(-dx,0)*f,Math.max(dz,0)*f,Math.max(-dz,0)*f];}e*=edge;w=w.map(v=>v*edge);}
 else if(s.kind===1){const u=-dx*s.dirZ+dz*s.dirX,v=-dx*s.dirX-dz*s.dirZ;e=s.power*(1-smooth(s.halfWidth-.5,s.halfWidth,Math.abs(u)))*smooth(0,.25,v)*(1-smooth(s.depth-.75,s.depth,v));w=[Math.max(-s.dirX,0)*e,Math.max(s.dirX,0)*e,Math.max(-s.dirZ,0)*e,Math.max(s.dirZ,0)*e];}
 else{const forward=-dx*s.dirX-dz*s.dirZ,side=-dx*s.dirZ+dz*s.dirX;if(forward<=0||r>=s.radius)return null;const angle=Math.atan2(Math.abs(side),forward)*180/Math.PI;e=s.power*(1-r/s.radius)**2*(1-smooth(s.inner,s.outer,angle));w=[Math.max(dx,0),Math.max(-dx,0),Math.max(dz,0),Math.max(-dz,0)].map(v=>v/Math.max(r,.01)*e);}
 return [...s.color.map(c=>c*e),e*s.color[1]*Math.max(0,Math.min(1,(h+HEIGHT_BIAS)/HEIGHT_SCALE)),...w.map(v=>v*s.color[1])];
}
function decode(g,w,y,n){
 if(g[1]<1e-6)return [0,0,0];let h=HEIGHT_SCALE*g[3]/g[1]-HEIGHT_BIAS;
 if(h<0&&w.reduce((a,b)=>a+b,0)<1e-6)return g.slice(0,3).map(c=>c*Math.max(-n[1],0)*Math.exp(-Math.abs(y+h)/3));
 h=Math.max(h,0);const v=Math.min(4,((h*h+9)/((h-y)**2+9))**1.5),f=Math.min(4,(((h-WALL_Y)**2+9)/((h-y)**2+9))**1.5),top=1-smooth(h,h+3,y),wall=w[0]*Math.max(n[0],0)+w[1]*Math.max(-n[0],0)+w[2]*Math.max(n[2],0)+w[3]*Math.max(-n[2],0);
 return g.slice(0,3).map(c=>(c*Math.max(n[1],0)*v+c/g[1]*wall*f)*top);
}

/** Construction allocates only when called. A renderer-less CPU mirror is useful
 * to worker/Node consumers; it never pretends to be a GPU capability measurement. */
export function createLightGrid({renderer,profile,caps={}}={}){
 const id=profileId(profile);if(id==='T0')return null;if(!['T3','T2','T2M','T1'].includes(id))throw Error('xb4c: unknown profile '+id);
 const size=id==='T1'?256:512,dynamicSize=id==='T2M'?128:id==='T1'?0:256,cap=capabilities(renderer,caps),half=cap.format==='RGBA16F',gpu=renderer&&!cap.cpuOnly;
 const rt=gpu?target(size,half):null,dynRT=gpu&&dynamicSize?target(dynamicSize,half):null;
 const zero=new THREE.DataTexture(new Uint8Array(4),1,1);zero.needsUpdate=true;
 const uniforms={gfx4c_static:{value:rt?.textures[0]??zero},gfx4c_staticWall:{value:rt?.textures[1]??zero},gfx4c_dynamic:{value:dynRT?.textures[0]??zero},gfx4c_dynamicWall:{value:dynRT?.textures[1]??zero},gfx4c_center:{value:new THREE.Vector2()},gfx4c_span:{value:SPAN},gfx4c_splatSize:{value:size},gfx4c_groundY:{value:0},gfx4c_exposure:{value:half?1:2},gfx4c_night:{value:0},gfx4c_hasDynamic:{value:0},gfx4c_debug:{value:0},gfx4c_lampPos:{value:Array.from({length:4},()=>new THREE.Vector4())},gfx4c_lampColor:{value:Array.from({length:4},()=>new THREE.Vector4())},gfx4c_lampShape:{value:Array.from({length:4},()=>new THREE.Vector4())}};
 const patch=makePatch(id,uniforms),splat=gpu?splatter(uniforms):null,staticLayer=splat?.layer(),dynamicLayer=dynamicSize?splat?.layer():null,camera=gpu?new THREE.Camera():null;
 let lamps=[],spill=[],lampIndex=createLampIndex([]),staticRows=[],dynamicRows=[],sourceHash='',dirty=true,forced=false,disposed=false,elapsed=0,lastStatic=-Infinity,initialized=false;
 const nearest=[],counts={staticRenders:0,dynamicRenders:0,staticSplats:0,dynamicSplats:0,staticDraws:0,dynamicDraws:0,lastStaticDraws:0,lastDynamicDraws:0};
 function open(){if(disposed)throw Error('xb4c: disposed');}
 function setSources(sources={}){open();if(sources.lamps){lampIndex=createLampIndex(sources.lamps);lamps=sources.lamps;dirty=true;}if(sources.spill)spill=sources.spill;}
 function hashSources(){let h=2166136261;for(const list of [lamps,spill])for(const s of list){const text=`${s.id}:${s.type}:${s.x}:${s.y}:${s.z}:${s.on}:${(s.intensity??1).toFixed(5)}:${s.color?.join(',')}:${s.dirX}:${s.dirZ}:${s.width}:${s.depth}:${s.radius}:${s.intensity0}`;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}}return h;}
 function rows(list){const result=[],c=uniforms.gfx4c_center.value;for(const s of list){if(s.on===false||(s.intensity??1)<=0)continue;const row=sourceRow(s,uniforms.gfx4c_groundY.value);if(Math.abs(row.x-c.x)>SPAN/2+row.radius||Math.abs(row.z-c.y)>SPAN/2+row.radius)continue;if(row.color[1]>0)result.push(row);}return result;}
 function draw(layer,target,items){if(!gpu)return items.length?1:0;uniforms.gfx4c_splatSize.value=target.width;layer.fill(items);const gl=renderer.getContext(),dither=!half&&gl.isEnabled(gl.DITHER);if(!half)gl.disable(gl.DITHER);const prev=renderer.getRenderTarget(),clear=renderer.getClearColor(new THREE.Color()),alpha=renderer.getClearAlpha(),auto=renderer.autoClear,reset=renderer.info.autoReset,before=renderer.info.render.calls;
  try{renderer.info.autoReset=false;renderer.autoClear=false;renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();renderer.render(layer.scene,camera);return renderer.info.render.calls-before;}
  finally{renderer.setRenderTarget(prev);renderer.setClearColor(clear,alpha);renderer.autoClear=auto;renderer.info.autoReset=reset;if(dither)gl.enable(gl.DITHER);}
 }
 function update(frame={}){
  open();elapsed+=frame.timefreeze?0:Math.max(0,frame.realDt??frame.dt??0);uniforms.gfx4c_night.value=Math.max(0,Math.min(1,frame.night??1));
  const pos=frame.playerPos??frame.camera?.position??{x:0,y:0,z:0},c=uniforms.gfx4c_center.value,moved=!initialized||Math.hypot(pos.x-c.x,pos.z-c.y)>16;
  const hash=hashSources();if(hash!==sourceHash){sourceHash=hash;dirty=true;}
  // A deliberate source edit or camera move still applies while frozen. Only
  // the refresh clock stops; resuming never accrues the paused real seconds.
  if(moved||forced||(dirty&&(frame.timefreeze||elapsed-lastStatic>=1))){
   if(moved){c.set(Math.floor(pos.x/(SPAN/size))*(SPAN/size),Math.floor(pos.z/(SPAN/size))*(SPAN/size));uniforms.gfx4c_groundY.value=frame.groundY??pos.y??0;}
   staticRows=rows(lamps).concat(rows(spill));
   if(!half){
    // PROVISIONAL (XB10/XH1): power-of-two exposure, min 2, calibrated from
    // overlapping sources at their heads/opening centres; clipping remains exposed.
    let peak=0;for(const s of staticRows){const x=s.x+s.dirX*(s.kind===1?1.5:0),z=s.z+s.dirZ*(s.kind===1?1.5:0);const sums=new Array(8).fill(0);for(const q of staticRows){const v=cpuSplat(q,x,z,uniforms.gfx4c_groundY.value);if(v)for(let k=0;k<8;k++)sums[k]+=v[k];}peak=Math.max(peak,...sums);}
    uniforms.gfx4c_exposure.value=Math.max(2,2**Math.ceil(Math.log2(Math.max(1,peak*1.05))));
   }
   counts.lastStaticDraws=draw(staticLayer,rt,staticRows);counts.staticDraws+=counts.lastStaticDraws;counts.staticRenders++;counts.staticSplats=staticRows.length;lastStatic=elapsed;dirty=false;forced=false;initialized=true;
  }
  if(dynamicSize){dynamicRows=rows(frame.headlights?.sources??frame.dynamicSources??[]);counts.lastDynamicDraws=draw(dynamicLayer,dynRT,dynamicRows);counts.dynamicDraws+=counts.lastDynamicDraws;counts.dynamicRenders++;counts.dynamicSplats=dynamicRows.length;uniforms.gfx4c_hasDynamic.value=dynamicRows.length?1:0;}
  if(id==='T3'){
   lampIndex.nearest(pos.x,pos.z,4,nearest);
   for(let i=0;i<4;i++){const s=nearest[i],p=uniforms.gfx4c_lampPos.value[i],color=uniforms.gfx4c_lampColor.value[i],shape=uniforms.gfx4c_lampShape.value[i];if(!s){p.set(0,0,0,0);color.set(0,0,0,0);shape.set(0,180,0,1);continue;}const row=sourceRow(s,uniforms.gfx4c_groundY.value);p.set(row.x,row.y,row.z,row.kind===3?-1:1);color.set(...row.color.map(c=>c*row.power),1);shape.set(row.inner,row.outer,row.bat,row.radius);}
  }
 }
 function sampleLayer(items,n,x,y,z,nx,ny,nz){
  if(!items.length)return [0,0,0];const c=uniforms.gfx4c_center.value,step=SPAN/n,px=(x-c.x+SPAN/2)/step-.5,pz=(z-c.y+SPAN/2)/step-.5,ix=Math.floor(px),iz=Math.floor(pz),fx=px-ix,fz=pz-iz,e=uniforms.gfx4c_exposure.value;
  const accum=new Array(8).fill(0);
  for(let j=0;j<2;j++)for(let i=0;i<2;i++){const tx=Math.max(0,Math.min(n-1,ix+i)),tz=Math.max(0,Math.min(n-1,iz+j)),wx=c.x-SPAN/2+(tx+.5)*step,wz=c.y-SPAN/2+(tz+.5)*step,weight=(i?fx:1-fx)*(j?fz:1-fz),pixel=new Array(8).fill(0);
   for(const row of items){const v=cpuSplat(row,wx,wz,uniforms.gfx4c_groundY.value);if(!v)continue;for(let k=0;k<8;k++){const sum=pixel[k]+v[k]/e;pixel[k]=half?THREE.DataUtils.fromHalfFloat(THREE.DataUtils.toHalfFloat(sum)):Math.round(Math.max(0,Math.min(1,sum))*255)/255;}}
   for(let k=0;k<8;k++)accum[k]+=pixel[k]*weight*e;
  }return decode(accum.slice(0,4),accum.slice(4),y-uniforms.gfx4c_groundY.value,[nx,ny,nz]);
 }
 function sample(x,y,z,nx=0,ny=1,nz=0){open();const c=uniforms.gfx4c_center.value,night=uniforms.gfx4c_night.value;if(!night||Math.abs(x-c.x)>SPAN/2||Math.abs(z-c.y)>SPAN/2)return [0,0,0];const a=sampleLayer(staticRows,size,x,y,z,nx,ny,nz),b=dynamicSize?sampleLayer(dynamicRows,dynamicSize,x,y,z,nx,ny,nz):[0,0,0];const result=a.map((v,i)=>(v+b[i])*night),scale=Math.min(1,1.5*Math.PI/Math.max(...result,1e-6));return result.map(v=>v*scale);}
 function info(){return {profile:id,format:cap.format,caps:cap,size,spanM:SPAN,texelM:SPAN/size,dynamicSize,attachments:2,encoding:'RGB ground irradiance; A green-weighted height; MRT1 cardinal wall irradiance at 1.5m',center:[uniforms.gfx4c_center.value.x,uniforms.gfx4c_center.value.y],groundY:uniforms.gfx4c_groundY.value,exposure:uniforms.gfx4c_exposure.value,cacheKey:patch.cacheKey};}
 function stats(){const textureBytes=(size*size+dynamicSize*dynamicSize)*2*4*(half?2:1)+(dynamicSize?0:4),bufferBytes=(staticLayer?.bytes()??0)+(dynamicLayer?.bytes()??0);return {...counts,textureBytes,bufferBytes,bytes:textureBytes+bufferBytes};}
 const api={texture:uniforms.gfx4c_static.value,dynTexture:uniforms.gfx4c_dynamic.value,uniforms,patch,setSources,update,sample,stats,info,invalidate(){open();forced=true;},warmMaterials:splat?[splat.material]:[],dispose(){if(disposed)return;disposed=true;rt?.dispose();dynRT?.dispose();zero.dispose();staticLayer?.dispose();dynamicLayer?.dispose();splat?.material.dispose();staticRows=[];dynamicRows=[];if(diagnostic?.light===diagnosticEntry)delete diagnostic.light;}};
 const diagnostic=typeof window!=='undefined'?window.__hp?.gfx:null,diagnosticEntry={info,stats,caps:cap};if(diagnostic)diagnostic.light=diagnosticEntry;
 return api;
}
