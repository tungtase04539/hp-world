import { DataArrayTexture, RGBAFormat, UnsignedByteType, LinearFilter, RepeatWrapping, Vector3 } from 'three';
import { LAMP_TYPES } from '../light/lamps.js';
import { WEATHER_DATA } from './weather_data.js';

const clamp=v=>Math.max(0,Math.min(1,v));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const fract=x=>x-Math.floor(x);
let notedFallback=false;

/** XB3 has no kerb distance. XB6 owns gutter/crown weighting; lowPoint here is 1. */
export function puddleWeight(mask,fill,layerPuddles=1) {
 // PROVISIONAL (XB10/XH1): a .02-wide mask threshold, raised as fill drains.
 return clamp(mask)*clamp(fill)*clamp(layerPuddles)*smooth(1-clamp(fill),1-clamp(fill)+.02,mask);
}
export function maskClassFor(tokenId) {
 if(/^ground\.(?:paver_|stone_paving)/.test(tokenId))return 1;
 return tokenId.startsWith('ground.')?0:2;
}
export function lampStreakGeometry(lamp,camera) {
 const dx=camera.x-lamp.x,dz=camera.z-lamp.z,n=Math.hypot(dx,dz),range=WEATHER_DATA.puddles.streak.lengthM;
 return {origin:[lamp.x,lamp.z],axis:n>1e-8?[dx/n,dz/n]:[0,1],length:range[0]+(range[1]-range[0])*((lamp.seed??0)>>>0)/4294967295,width:WEATHER_DATA.puddles.streak.widthM};
}

function depthAt(u,v,layer) {
 // PROVISIONAL (XB10/XH1): deterministic tileable depth fields until XD6 KTX2 is published.
 if(layer===1){const x=fract(u*20)-.5,z=fract(v*20)-.5;const cell=Math.floor(u*20)+37*Math.floor(v*20);return clamp((.48-Math.max(Math.abs(x),Math.abs(z)))*2)*(0.35+0.65*fract(Math.sin(cell*12.9898+3.1)*43758.5453));}
 const sx=layer===0?3:4,sz=layer===0?5:4;
 const x=Math.sin(u*Math.PI*2*sx+.25*Math.sin(v*Math.PI*4));
 const z=Math.sin(v*Math.PI*2*sz+.35*Math.sin(u*Math.PI*2));
 return clamp((x*z-.28)/.72);
}
function makeFallback() {
 const n=128,data=new Uint8Array(n*n*3*4); // PROVISIONAL (XB10/XH1): 128² per mask, no mips.
 for(let layer=0;layer<3;layer++)for(let y=0;y<n;y++)for(let x=0;x<n;x++)data.set([Math.round(depthAt((x+.5)/n,(y+.5)/n,layer)*255),0,0,255],((layer*n+y)*n+x)*4);
 const texture=new DataArrayTexture(data,n,n,3);texture.format=RGBAFormat;texture.type=UnsignedByteType;texture.minFilter=texture.magFilter=LinearFilter;texture.wrapS=texture.wrapT=RepeatWrapping;texture.generateMipmaps=false;texture.needsUpdate=true;
 return texture;
}
/** Bilinear CPU mirror of a data-mask sampler, including repeat and texel centres. */
export function sampleMaskTexture(texture,x,z,layer=0) {
 const {data,width,height}=texture.image,tile=WEATHER_DATA.puddles.tileM[layer],u=fract(x/tile)*width-.5,v=fract(z/tile)*height-.5;
 const ix=Math.floor(u),iy=Math.floor(v),fx=fract(u),fy=fract(v);
 const at=(a,b)=>data[((layer*height+(b%height+height)%height)*width+(a%width+width)%width)*4]/255;
 return (at(ix,iy)*(1-fx)+at(ix+1,iy)*fx)*(1-fy)+(at(ix,iy+1)*(1-fx)+at(ix+1,iy+1)*fx)*fy;
}

// XD6 §5.2: .25m cells, .12m radius, .6s lifetime; the task requires inline evaluation.
export const RIPPLES_GLSL=/* glsl */`
float gfx4d_hash(vec2 gfx4d_p) { return fract(sin(dot(gfx4d_p,vec2(127.1,311.7)))*43758.5453); }
vec2 gfx4d_ripples(vec2 gfx4d_world, float gfx4d_time, float gfx4d_rainAmount, float gfx4d_density) {
 vec2 gfx4d_cell=floor(gfx4d_world/0.25);
 if(gfx4d_hash(gfx4d_cell+7.0)>=gfx4d_density)return vec2(0.0);
 vec2 gfx4d_local=fract(gfx4d_world/0.25)*0.25-0.125;
 float gfx4d_phase=fract(gfx4d_time/0.6+gfx4d_hash(gfx4d_cell));
 float gfx4d_radius=gfx4d_phase*0.12;
 float gfx4d_d=length(gfx4d_local);
 // PROVISIONAL (XB10/XH1): ring width 8mm, slope amplitude .04.
 float gfx4d_ring=exp(-pow((gfx4d_d-gfx4d_radius)/0.008,2.0))*(1.0-gfx4d_phase);
 return gfx4d_local/max(gfx4d_d,0.001)*gfx4d_ring*gfx4d_rainAmount*0.04;
}
`;
const NO_SSR=/* glsl */`
vec4 gfx4d_ssr(vec3 gfx4d_world,vec3 gfx4d_normal,float gfx4d_roughness){return vec4(0.0);}
`;
const PARS=/* glsl */`
uniform highp sampler2DArray gfx4d_masks;
uniform vec3 gfx4d_maskLayers;
uniform float gfx4d_puddleFill;
uniform float gfx4d_rain;
uniform float gfx4d_wetness;
uniform float gfx4d_time;
uniform float gfx4d_night;
uniform float gfx4d_rippleDensity;
uniform float gfx4d_reflectionMode;
uniform float gfx4d_debugPuddle;
uniform vec3 gfx4d_lampCamera;
uniform vec4 gfx4d_lamps[4];
uniform vec3 gfx4d_lampColors[4];

bool gfx4d_classMatch(float gfx4d_rough,float gfx4d_porosity,float gfx4d_dry) {
 return abs(vGfx2.z-gfx4d_rough)<0.0001&&abs(vGfx3.y-gfx4d_porosity)<0.0001&&abs(vGfx3.x-gfx4d_dry)<0.0001;
}
float gfx4d_maskClass() {
 // XB3 exposes wet-class numeric signatures, not a token ID. Never use pool-local layer IDs as global class IDs.
 if(gfx4d_classMatch(0.35,0.7,1.3)||gfx4d_classMatch(0.4,0.85,1.6)||gfx4d_classMatch(0.2,0.3,1.0))return 1.0;
 if(gfx4d_classMatch(0.22,0.6,1.2)||gfx4d_classMatch(0.28,0.7,1.3)||gfx4d_classMatch(0.5,0.9,2.0)||gfx4d_classMatch(0.3,0.5,1.2)||gfx4d_classMatch(0.18,0.5,1.0))return 0.0;
 return 2.0;
}
float gfx4d_mask(vec2 gfx4d_world) {
 float gfx4d_class=gfx4d_maskClass();
 float gfx4d_tile=gfx4d_class<0.5?12.0:gfx4d_class<1.5?6.0:8.0;
 float gfx4d_layer=gfx4d_class<0.5?gfx4d_maskLayers.x:gfx4d_class<1.5?gfx4d_maskLayers.y:gfx4d_maskLayers.z;
 return texture(gfx4d_masks,vec3(gfx4d_world/gfx4d_tile,gfx4d_layer)).r;
}
vec3 gfx4d_streaks(vec3 gfx4d_world) {
 vec3 gfx4d_sum=vec3(0.0);
 for(int gfx4d_i=0;gfx4d_i<4;gfx4d_i++){
  vec4 gfx4d_lamp=gfx4d_lamps[gfx4d_i];
  if(gfx4d_lamp.w<=0.0)continue;
  vec2 gfx4d_axis=gfx4d_lampCamera.xz-gfx4d_lamp.xz;
  gfx4d_axis=length(gfx4d_axis)>0.0001?normalize(gfx4d_axis):vec2(0.0,1.0);
  vec2 gfx4d_delta=gfx4d_world.xz-gfx4d_lamp.xz;
  float gfx4d_along=dot(gfx4d_delta,gfx4d_axis);
  float gfx4d_across=abs(dot(gfx4d_delta,vec2(-gfx4d_axis.y,gfx4d_axis.x)));
  // XD6 §5.2: .3m wide, 3–8m long, intensity .35 times lamp colour.
  float gfx4d_shape=(1.0-smoothstep(0.0,0.15,gfx4d_across))*(1.0-smoothstep(0.0,gfx4d_lamp.w,gfx4d_along))*step(0.0,gfx4d_along);
  gfx4d_sum+=gfx4d_lampColors[gfx4d_i]*gfx4d_shape*0.35;
 }
 return gfx4d_sum*gfx4d_night;
}
`;
// PROVISIONAL (XB10/XH1): water Fresnel uses Schlick F0=.02 and exponent 5.
const LIGHT=/* glsl */`
// gfx4d_puddles_light: XB3 light_end, after cloud shadow and the light grid.
vec3 gfx4d_world=(-vViewPosition-viewMatrix[3].xyz)*mat3(viewMatrix);
vec3 gfx4d_worldN=normalize(normal*mat3(viewMatrix));
float gfx4d_depthMask=gfx4d_mask(gfx4d_world.xz);
float gfx4d_fill=clamp(gfx4d_puddleFill,0.0,1.0);
float gfx4d_threshold=1.0-gfx4d_fill;
float gfx4d_p=gfx4d_depthMask*gfx4d_fill*vGfx2.w*smoothstep(gfx4d_threshold,gfx4d_threshold+0.02,gfx4d_depthMask);
// PROVISIONAL (XB10/XH1): horizontal receivers only; XB3 has no semantic ground varying.
gfx4d_p*=smoothstep(0.7,0.95,gfx4d_worldN.y);
vec2 gfx4d_worldDx=dFdx(gfx4d_world.xz),gfx4d_worldDy=dFdy(gfx4d_world.xz);
vec2 gfx4d_maskD=vec2(dFdx(gfx4d_depthMask),dFdy(gfx4d_depthMask));
float gfx4d_det=gfx4d_worldDx.x*gfx4d_worldDy.y-gfx4d_worldDx.y*gfx4d_worldDy.x;
vec2 gfx4d_gradient=abs(gfx4d_det)>0.00000001?vec2(gfx4d_maskD.x*gfx4d_worldDy.y-gfx4d_maskD.y*gfx4d_worldDx.y,gfx4d_maskD.y*gfx4d_worldDx.x-gfx4d_maskD.x*gfx4d_worldDy.x)/gfx4d_det:vec2(0.0);
float gfx4d_slope=length(gfx4d_gradient);
float gfx4d_edgeDistance=(gfx4d_threshold-gfx4d_depthMask)/max(gfx4d_slope,0.0001);
float gfx4d_rim=(1.0-smoothstep(0.0,mix(0.06,0.15,gfx4d_wetness),max(0.0,gfx4d_edgeDistance)))*step(0.0,gfx4d_edgeDistance)*step(0.001,gfx4d_depthMask)*step(0.001,gfx4d_fill)*vGfx2.w*smoothstep(0.7,0.95,gfx4d_worldN.y);
float gfx4d_fullWetDark=mix(1.0,vGfx2.x,mix(1.0,vGfx3.y,vGfx5.w));
float gfx4d_rimDark=mix(1.0,gfx4d_fullWetDark/max(0.0001,mix(1.0,vGfx2.x,gfxDarkFactor)),gfx4d_rim);
reflectedLight.directDiffuse*=gfx4d_rimDark;reflectedLight.indirectDiffuse*=gfx4d_rimDark;
if(gfx4d_p>0.0){
 vec2 gfx4d_ripple=gfx4d_ripples(gfx4d_world.xz,gfx4d_time,gfx4d_rain,gfx4d_rippleDensity);
 vec3 gfx4d_waterN=normalize(vec3(gfx4d_ripple.x,1.0,gfx4d_ripple.y));
 vec3 gfx4d_viewN=normalize((viewMatrix*vec4(gfx4d_waterN,0.0)).xyz);
 vec3 gfx4d_viewDir=normalize(vViewPosition);
 float gfx4d_fresnel=0.02+0.98*pow(1.0-clamp(dot(gfx4d_viewN,gfx4d_viewDir),0.0,1.0),5.0);
 vec3 gfx4d_water=vec3(0.02);
 if(gfx4d_classMatch(0.5,0.9,2.0))gfx4d_water=0.04*gfxAlbedoLin/max(max(gfxAlbedoLin.r,gfxAlbedoLin.g),max(gfxAlbedoLin.b,0.0001));
 vec3 gfx4d_diffuseScale=mix(vec3(1.0),gfx4d_water/max(diffuseColor.rgb,vec3(0.0001)),gfx4d_p);
 reflectedLight.directDiffuse*=gfx4d_diffuseScale;reflectedLight.indirectDiffuse*=gfx4d_diffuseScale;
 vec3 gfx4d_reflection=vec3(0.0);
 if(gfx4d_reflectionMode>0.5){
  #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
   gfx4d_reflection=getIBLRadiance(gfx4d_viewDir,gfx4d_viewN,mix(0.05,0.02,gfx4d_rain));
  #endif
  if(gfx4d_reflectionMode>1.5){vec4 gfx4d_screen=gfx4d_ssr(gfx4d_world,gfx4d_waterN,mix(0.05,0.02,gfx4d_rain));gfx4d_reflection=mix(gfx4d_reflection,gfx4d_screen.rgb,gfx4d_screen.a);}
  else gfx4d_reflection+=gfx4d_streaks(gfx4d_world);
 }
 reflectedLight.directSpecular*=1.0-gfx4d_p;
 reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,gfx4d_reflection*gfx4d_fresnel,gfx4d_p);
 normal=normalize(mix(normal,gfx4d_viewN,gfx4d_p));
}
if(gfx4d_debugPuddle>0.5){
 reflectedLight.directDiffuse=vec3(0.0);reflectedLight.indirectDiffuse=vec3(0.0);reflectedLight.directSpecular=vec3(0.0);reflectedLight.indirectSpecular=vec3(0.0);
 if(gfx4d_debugPuddle<1.5)totalEmissiveRadiance=vec3(gfx4d_p);
 else if(gfx4d_debugPuddle<2.5)totalEmissiveRadiance=vec3(step(0.0039215686,gfx4d_p));
 else if(gfx4d_debugPuddle<3.5)totalEmissiveRadiance=gfx4d_streaks(gfx4d_world);
 else {vec4 gfx4d_probe=gfx4d_ssr(gfx4d_world,vec3(0.0,1.0,0.0),0.02);totalEmissiveRadiance=gfx4d_debugPuddle<4.5?gfx4d_probe.rgb*gfx4d_probe.a:vec3(gfx4d_probe.a);}
}
`;

/** Puddle code is exclusively an XB3 extension; no built-in material patch. */
export function createPuddles({profile,wet,textures,texManifest,lampIndex,ssr,library}={}) {
 profile=typeof profile==='string'?profile:profile?.id??'T0';
 let fallback=true,route='procedural',disposed=false,lease=null,lastX=Infinity,lastZ=Infinity,seconds=0,ownsMask=true;
 let maskTexture=makeFallback();const lamps=[],position=new Vector3();
 const uniforms={gfx4d_masks:{value:maskTexture},gfx4d_maskLayers:{value:new Vector3(0,1,2)},
  gfx4d_puddleFill:wet?.uniforms?.gfx4d_puddleFill??{value:wet?.puddleFill??0},gfx4d_rain:wet?.uniforms?.gfx4d_rain??{value:wet?.rain??0},gfx4d_wetness:wet?.uniforms?.gfx4d_wetness??{value:wet?.wetness??0},
  gfx4d_time:{value:0},gfx4d_night:{value:0},gfx4d_rippleDensity:{value:WEATHER_DATA.tiers[profile].ripples},gfx4d_reflectionMode:{value:profile==='T0'?0:ssr?.enabled?2:1},gfx4d_debugPuddle:{value:0},gfx4d_lampCamera:{value:new Vector3()},gfx4d_lamps:{value:new Float32Array(16)},gfx4d_lampColors:{value:new Float32Array(12)},...ssr?.uniforms};
 const xb3Chunks=[{slot:'frag_pars',id:'30-xb4d-puddles-pars',code:PARS+RIPPLES_GLSL+(ssr?.GLSL??NO_SSR),uniforms},{slot:'light_end',id:'30-xb4d-puddles',code:LIGHT,uniforms}];
 function note(){if(!notedFallback){notedFallback=true;console.info('XB4d: unpublished puddle masks; deterministic procedural fallback');}}
 const ready=(async()=>{
  const ids=['road','paver','scatter'].map(n=>'XD6/puddle_mask_'+n),published=new Set((texManifest?.files??[]).map(f=>f.path)),rows=ids.map(uid=>texManifest?.rows?.find(r=>r.uid===uid));
  if(!rows.every(r=>r&&Object.values(r.maps?.mask??{}).some(f=>typeof f==='string'&&published.has(f)))){note();return;}
  try{
   let texture,layers;
   if(library?.maskArray){
    lease=await library.acquire(ids);const slots=ids.map(uid=>lease.slots.find(s=>s.uid===uid)),poolKey=slots[0]?.poolKey;
    if(slots.some(s=>!s||s.poolKey!==poolKey))throw Error('XD6 masks must share a single XB3 array');
    texture=library.maskArray().find(p=>p.poolKey===poolKey)?.texture;if(!texture)throw Error('XB3 mask pool not allocated');layers=slots.map(s=>s.layer);route='library.maskArray';
   }else if(textures?.loadArray){texture=await textures.loadArray(rows,'mask');layers=[0,1,2];route='textures.loadArray';}
   else{note();return;}
   if(disposed){if(lease){library.release(lease);lease=null;}return;}
   maskTexture.dispose();maskTexture=texture;ownsMask=false;uniforms.gfx4d_masks.value=texture;uniforms.gfx4d_maskLayers.value.set(...layers);fallback=false;
  }catch(error){if(lease){library.release(lease);lease=null;}route='procedural';note();}
 })();
 function update(frame={}) {
  if(disposed)return;
  seconds=frame.timeS??seconds+Math.max(0,frame.realDt??frame.dt??0);uniforms.gfx4d_time.value=seconds;uniforms.gfx4d_night.value=clamp(frame.night??0);
  if(!wet?.uniforms){uniforms.gfx4d_puddleFill.value=wet?.puddleFill??0;uniforms.gfx4d_rain.value=wet?.rain??0;uniforms.gfx4d_wetness.value=wet?.wetness??0;}
  const camera=frame.camera;if(camera?.getWorldPosition)camera.getWorldPosition(position);else position.set(camera?.position?.x??0,camera?.position?.y??0,camera?.position?.z??0);
  uniforms.gfx4d_lampCamera.value.copy(position);
  if(lampIndex&&Math.hypot(position.x-lastX,position.z-lastZ)>4){
   lastX=position.x;lastZ=position.z;lamps.length=0;lampIndex.nearest(position.x,position.z,4,lamps);uniforms.gfx4d_lamps.value.fill(0);uniforms.gfx4d_lampColors.value.fill(0);
   lamps.slice(0,4).forEach((lamp,i)=>{const streak=lampStreakGeometry(lamp,position),color=lamp.color??LAMP_TYPES[lamp.type]?.color??[1,1,1];uniforms.gfx4d_lamps.value.set([lamp.x,lamp.y??0,lamp.z,streak.length],i*4);uniforms.gfx4d_lampColors.value.set(color,i*3);});
  }
 }
 return {uniforms,xb3Chunks,ready,get maskTexture(){return maskTexture;},update,info:()=>({profile,fallback,maskRoute:route,reflection:profile==='T0'?'none':ssr?.enabled?'ssr-lite':'lamp-streak + environment',rippleDensity:WEATHER_DATA.tiers[profile].ripples,lowPoint:1,drawCalls:0}),dispose(){if(disposed)return;disposed=true;if(ownsMask)maskTexture.dispose();if(lease){library.release(lease);lease=null;}}};
}
