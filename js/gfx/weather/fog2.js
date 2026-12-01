import { ShaderMaterial, RawShaderMaterial, GLSL3, DataTexture, RGBAFormat, UnsignedByteType, LinearFilter, Vector2, Vector3, Matrix4, PlaneGeometry, InstancedMesh } from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { LIGHTGRID_GLSL } from '../light/lightgrid.js';
import { WEATHER_DATA } from './weather_data.js';

const clamp=v=>Math.max(0,Math.min(1,v));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};

export function riverFogAmount({hours=12,sunEl=45,rising=hours<12,season='spring',state='clear',humidity=0,minutesSinceRainEnd=Infinity}={}) {
 const d=WEATHER_DATA.riverFog;if(state==='fog')return 1;
 const h=(hours%24+24)%24;let amount=0;
 if(rising&&h>=d.formsHours[0]&&h<12){
  amount=h<d.formsHours[1]?d.peak*smooth(d.formsHours[0],d.formsHours[1],h):d.peak+(1-d.peak)*smooth(-6,0,sunEl); // PROVISIONAL (XB10/XH1): .8 → 1 over -6° → 0° in the peak phase.
  amount*=1-smooth(...d.burnSunEl,sunEl);
 }
 if(h>=d.evening.hours[0]&&h<=d.evening.hours[1]&&humidity>=d.evening.humidity&&minutesSinceRainEnd>=0&&minutesSinceRainEnd<d.evening.durationMin){
  // XD6 §6: formation in the first 0–10 min. PROVISIONAL (XB10/XH1): soften the last 10 min too.
  amount=Math.max(amount,d.evening.amount*smooth(0,10,minutesSinceRainEnd)*(1-smooth(50,60,minutesSinceRainEnd)));
 }
 return clamp(amount*(d.season[season]??1)*(d.state[state]??1));
}
export function fogDensity(h,{core=.035,coreTop=4,fadeTop=11}={}) {return h<0?0:core*(1-smooth(coreTop*.4,fadeTop,h));}
/** Exact integral of the clamped cubic density along a straight view ray. */
export function fogIntegral(h0,h1,distance,{core=.035,coreTop=4,fadeTop=11}={}) {
 const span=Math.abs(h1-h0);if(span===0)return Math.max(0,distance)*fogDensity(h0,{core,coreTop,fadeTop});
 const lo=Math.max(0,Math.min(h0,h1)),hi=Math.min(fadeTop,Math.max(h0,h1)),a=coreTop*.4;
 if(hi<=lo)return 0;
 let integral=Math.max(0,Math.min(hi,a)-lo);const start=Math.max(lo,a);
 if(hi>start){
  // Divided difference of the primitive, factored before evaluation. Using
  // distance below the top also avoids cancellation as density approaches 0.
  const t0=(fadeTop-start)/(fadeTop-a),t1=(fadeTop-hi)/(fadeTop-a);
  integral+=(hi-start)*(t0*t0+t0*t1+t1*t1-.5*(t0+t1)*(t0*t0+t1*t1));
 }
 return Math.max(0,distance)*core*integral/span;
}
// PROVISIONAL (XB10/XH1): smooth interpolation through XD6 §6's full/half/zero anchors.
export function inlandFalloff(distance,{state='clear',lake=false}={}) {
 const d=WEATHER_DATA.riverFog.inland,zero=state==='fog'?d.fogStateZeroAtM:d.zeroAtM;
 const value=distance<=0?1:distance<=d.halfAtM?1-.5*smooth(0,d.halfAtM,distance):.5*(1-smooth(d.halfAtM,zero,distance));
 return value*(lake?.5:1);
}

/** Water's R saturates at ~40m. Extend the CPU distance band before sampling 70/160m fog.
 * PROVISIONAL (XB10/XH1): eight-neighbour metric outside the unsaturated band;
 * source texels within the band are retained exactly. No terrain/game import. */
export function extendShoreDistance(source) {
 const image=source?.image;if(!image?.data||!image.width||!image.height)return null;
 const {data,width:w,height:h}=image,n=w*h,channels=data.length/n,dist=new Float32Array(n),sign=new Int8Array(n),heapI=[],heapD=[];
 function push(i,d){let j=heapI.length;heapI.push(i);heapD.push(d);while(j){const p=(j-1)>>1;if(heapD[p]<=d)break;heapI[j]=heapI[p];heapD[j]=heapD[p];j=p;}heapI[j]=i;heapD[j]=d;}
 function pop(){const i=heapI[0],d=heapD[0],li=heapI.pop(),ld=heapD.pop();if(heapI.length){let j=0;while(j*2+1<heapI.length){let c=j*2+1;if(c+1<heapI.length&&heapD[c+1]<heapD[c])c++;if(heapD[c]>=ld)break;heapI[j]=heapI[c];heapD[j]=heapD[c];j=c;}heapI[j]=li;heapD[j]=ld;}return [i,d];}
 for(let i=0;i<n;i++){const r=data[i*channels],sd=(128-r)*40/127;sign[i]=sd<0?-1:1;dist[i]=r>0&&r<255?Math.abs(sd):Infinity;if(Number.isFinite(dist[i]))push(i,dist[i]);}
 const stepX=4096/w,stepZ=4096/h;
 while(heapI.length){const [i,d]=pop();if(d>dist[i]+1e-5)continue;const x=i%w,y=(i/w)|0;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
  if(!dx&&!dz||x+dx<0||x+dx>=w||y+dz<0||y+dz>=h)continue;const j=i+dz*w+dx;if(sign[j]!==sign[i])continue;const next=d+Math.hypot(dx*stepX,dz*stepZ);if(next<dist[j]-1e-5){dist[j]=next;push(j,next);}
 }}
 const out=new Uint8Array(n*4);for(let i=0;i<n;i++){const sd=(Number.isFinite(dist[i])?dist[i]:4095)*sign[i],q=Math.round((Math.max(-4096,Math.min(4095.875,sd))+4096)*8);out.set([q>>8,data[i*channels+1]??0,q&255,255],i*4);}
 const texture=new DataTexture(out,w,h,RGBAFormat,UnsignedByteType);texture.minFilter=texture.magFilter=LinearFilter;texture.generateMipmaps=false;texture.needsUpdate=true;texture.name='gfx4d extended shore distance';return texture;
}

/** Extend the nearest water surface across its banks, without changing the
 * shore distance/lake channels or importing terrain into the weather package.
 * Alpha stores a normalized regional datum; its range remains in metres. */
function bindWaterDatum(shore,source,waterLevelAt) {
 const {width:w,height:h,data}=shore.image,n=w*h,src=source.image.data,channels=src.length/n,nearest=new Int32Array(n).fill(-1),levels=new Float32Array(n);
 let low=Infinity,high=-Infinity;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x;if(src[i*channels]<128)continue;
  const level=waterLevelAt(((x+.5)/w-.5)*4096,((y+.5)/h-.5)*4096);
  if(!Number.isFinite(level))throw new RangeError('Expected finite regional water height');
  levels[i]=level;nearest[i]=i;low=Math.min(low,level);high=Math.max(high,level);
 }
 if(low===Infinity)return [0,0];
 // Two raster sweeps propagate nearest surface labels, not the height of dry
 // terrain (which would otherwise pull the datum back to zero at the bank).
 for(const forward of [true,false])for(let row=0;row<h;row++)for(let col=0;col<w;col++){
  const x=forward?col:w-1-col,y=forward?row:h-1-row,i=y*w+x;
  let best=nearest[i],distance=best<0?Infinity:((best%w-x)*4096/w)**2+((Math.floor(best/w)-y)*4096/h)**2;
  for(const [dx,dy]of (forward?[[-1,0],[-1,-1],[0,-1],[1,-1]]:[[1,0],[1,1],[0,1],[-1,1]])){
   if(x+dx<0||x+dx>=w||y+dy<0||y+dy>=h)continue;const at=nearest[i+dy*w+dx];if(at<0)continue;
   const d=((at%w-x)*4096/w)**2+((Math.floor(at/w)-y)*4096/h)**2;if(d<distance){best=at;distance=d;}
  }
  nearest[i]=best;
 }
 const span=high-low;
 for(let i=0;i<n;i++)data[i*4+3]=span?Math.round(255*clamp((levels[nearest[i]]-low)/span)):0;
 shore.needsUpdate=true;return [low,span];
}

export const FOG_GLSL=/* glsl */`
uniform sampler2D gfx4d_shore;
uniform float gfx4d_hasShore;
uniform float gfx4d_fogAmount;
uniform float gfx4d_fogCore;
uniform float gfx4d_coreTop;
uniform float gfx4d_fadeTop;
uniform float gfx4d_inlandZero;
uniform float gfx4d_waterLevel;
uniform float gfx4d_waterSpan;
uniform float gfx4d_cityCore;
uniform vec3 gfx4d_fogColor;
uniform vec3 gfx4d_fogDrift;
uniform float gfx4d_fogNoise;
uniform float gfx4d_fogNight;
float gfx4d_integral(float gfx4d_h0,float gfx4d_h1,float gfx4d_distance,float gfx4d_core){
 float gfx4d_span=abs(gfx4d_h1-gfx4d_h0);
 if(gfx4d_span==0.0)return gfx4d_h0<0.0?0.0:max(0.0,gfx4d_distance)*gfx4d_core*(1.0-smoothstep(gfx4d_coreTop*0.4,gfx4d_fadeTop,gfx4d_h0));
 float gfx4d_lo=max(0.0,min(gfx4d_h0,gfx4d_h1)),gfx4d_hi=min(gfx4d_fadeTop,max(gfx4d_h0,gfx4d_h1)),gfx4d_a=gfx4d_coreTop*0.4;
 if(gfx4d_hi<=gfx4d_lo)return 0.0;
 float gfx4d_integrated=max(0.0,min(gfx4d_hi,gfx4d_a)-gfx4d_lo),gfx4d_start=max(gfx4d_lo,gfx4d_a);
 if(gfx4d_hi>gfx4d_start){
  vec2 gfx4d_t=(vec2(gfx4d_fadeTop)-vec2(gfx4d_start,gfx4d_hi))/(gfx4d_fadeTop-gfx4d_a);
  float gfx4d_squares=dot(gfx4d_t,gfx4d_t);
  gfx4d_integrated+=(gfx4d_hi-gfx4d_start)*(gfx4d_squares+gfx4d_t.x*gfx4d_t.y-0.5*(gfx4d_t.x+gfx4d_t.y)*gfx4d_squares);
 }
 return max(0.0,gfx4d_distance)*gfx4d_core*gfx4d_integrated/gfx4d_span;
}
float gfx4d_inland(float gfx4d_sd,float gfx4d_lake){
 float gfx4d_amount=gfx4d_sd<=0.0?1.0:gfx4d_sd<=25.0?1.0-0.5*smoothstep(0.0,25.0,gfx4d_sd):0.5*(1.0-smoothstep(25.0,gfx4d_inlandZero,gfx4d_sd));
 return gfx4d_amount*mix(1.0,0.5,gfx4d_lake);
}
vec2 gfx4d_shoreAt(vec2 gfx4d_xz){
 if(gfx4d_hasShore<0.5||any(greaterThan(abs(gfx4d_xz),vec2(2048.0))))return vec2(4095.0,0.0);
 vec4 gfx4d_encoded=texture2D(gfx4d_shore,gfx4d_xz/4096.0+0.5);
 return vec2((gfx4d_encoded.r*65280.0+gfx4d_encoded.b*255.0)/8.0-4096.0,gfx4d_encoded.g);
}
float gfx4d_waterLevelAt(vec2 gfx4d_xz){
 if(gfx4d_hasShore<0.5||any(greaterThan(abs(gfx4d_xz),vec2(2048.0))))return gfx4d_waterLevel;
 return gfx4d_waterLevel+texture2D(gfx4d_shore,gfx4d_xz/4096.0+0.5).a*gfx4d_waterSpan;
}
float gfx4d_noiseHash(vec2 gfx4d_p){return fract(sin(dot(gfx4d_p,vec2(127.1,311.7)))*43758.5453);}
float gfx4d_fogNoiseAt(vec2 gfx4d_p){vec2 gfx4d_i=floor(gfx4d_p),gfx4d_f=fract(gfx4d_p);gfx4d_f=gfx4d_f*gfx4d_f*(3.0-2.0*gfx4d_f);return mix(mix(gfx4d_noiseHash(gfx4d_i),gfx4d_noiseHash(gfx4d_i+vec2(1.0,0.0)),gfx4d_f.x),mix(gfx4d_noiseHash(gfx4d_i+vec2(0.0,1.0)),gfx4d_noiseHash(gfx4d_i+1.0),gfx4d_f.x),gfx4d_f.y);}
float gfx4d_fogFactor(vec3 gfx4d_eye,vec3 gfx4d_world){
 vec2 gfx4d_shoreValue=gfx4d_shoreAt(gfx4d_world.xz);
 float gfx4d_distance=length(gfx4d_world-gfx4d_eye);
 float gfx4d_datum=gfx4d_waterLevelAt(gfx4d_world.xz);
 float gfx4d_river=gfx4d_integral(gfx4d_eye.y-gfx4d_datum,gfx4d_world.y-gfx4d_datum,gfx4d_distance,gfx4d_fogCore)*gfx4d_inland(gfx4d_shoreValue.x,gfx4d_shoreValue.y)*gfx4d_fogAmount;
 vec2 gfx4d_moving=gfx4d_world.xz-gfx4d_fogDrift.xy;
 float gfx4d_noise=0.5*(gfx4d_fogNoiseAt(gfx4d_moving/25.0+gfx4d_fogDrift.z)+gfx4d_fogNoiseAt(gfx4d_moving/70.0-gfx4d_fogDrift.z));
 // PROVISIONAL (XB10/XH1): ±15% optical-depth modulation, no change to the mean density.
 gfx4d_river*=mix(1.0,mix(0.85,1.15,gfx4d_noise),gfx4d_fogNoise);
 float gfx4d_city=gfx4d_integral(gfx4d_eye.y,gfx4d_world.y,gfx4d_distance,gfx4d_cityCore);
 return 1.0-exp(-gfx4d_river-gfx4d_city);
}
`;
const VS='varying vec2 gfx4d_uv;void main(){gfx4d_uv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
function fragment(grid) {return /* glsl */`
uniform sampler2D gfx4d_sceneColor;
uniform sampler2D gfx4d_sceneDepth;
uniform vec2 gfx4d_depthScale;
uniform vec2 gfx4d_depthTexel;
uniform vec2 gfx4d_colorScale;
uniform mat4 gfx4d_inverseProjection;
uniform mat4 gfx4d_cameraWorld;
uniform vec3 gfx4d_eye;
uniform float gfx4d_orthographic;
uniform float gfx4d_debugFog;
varying vec2 gfx4d_uv;
${FOG_GLSL}
${grid?LIGHTGRID_GLSL:''}
void main(){
 vec2 gfx4d_depthUv=clamp(gfx4d_uv*gfx4d_depthScale,gfx4d_depthTexel*0.5,gfx4d_depthScale-gfx4d_depthTexel*0.5);
 float gfx4d_depth=texture2D(gfx4d_sceneDepth,gfx4d_depthUv).r;
 vec4 gfx4d_view=gfx4d_inverseProjection*vec4(gfx4d_uv*2.0-1.0,gfx4d_depth*2.0-1.0,1.0);gfx4d_view/=gfx4d_view.w;
 vec3 gfx4d_world=(gfx4d_cameraWorld*gfx4d_view).xyz;
 // Orthographic pixels have parallel rays, each starting at its own point on
 // the camera plane. A shared perspective eye adds a spurious lateral path.
 vec3 gfx4d_rayEye=gfx4d_orthographic>0.5?(gfx4d_cameraWorld*vec4(gfx4d_view.xy,0.0,1.0)).xyz:gfx4d_eye;
 float gfx4d_factor=gfx4d_depth<1.0?gfx4d_fogFactor(gfx4d_rayEye,gfx4d_world):0.0;
 vec3 gfx4d_color=gfx4d_fogColor;
 ${grid?'if(gfx4d_fogNight>0.0){vec3 gfx4d_lamp=gfx4c_grid(vec3(gfx4d_world.x,gfx4d_waterLevelAt(gfx4d_world.xz)+gfx4d_coreTop*0.5,gfx4d_world.z),vec3(0.0,1.0,0.0));gfx4d_color=mix(gfx4d_color,gfx4d_lamp,gfx4d_fogNight);}':''}
 vec4 gfx4d_source=texture2D(gfx4d_sceneColor,gfx4d_uv*gfx4d_colorScale);
 gl_FragColor=gfx4d_debugFog>0.5?vec4(vec3(gfx4d_factor),1.0):vec4(mix(gfx4d_source.rgb,gfx4d_color,gfx4d_factor),gfx4d_source.a);
}
`;}
function insert(source,chunk,code,after=true) {
 const pattern=new RegExp('^[ \\t]*#include <'+chunk+'>[ \\t]*$','gm'),matches=[...source.matchAll(pattern)];
 if(matches.length!==1)throw Error('xb4d: missing <'+chunk+'>');
 return source.replace(pattern,line=>after?line+'\n'+code:code+'\n'+line);
}
function vertexPatch(uniforms,lightGrid) {
 const marker='// gfx4d_vertex_fog_v1';
 return {id:'xb4d-river-fog-vertex',cacheKey:'gfx2:xb4d:river-fog-vertex:v1',uniforms,xb3Chunks:[],appliesTo:m=>!!(m?.isMeshLambertMaterial||m?.isMeshPhongMaterial||m?.isMeshStandardMaterial||m?.isMeshPhysicalMaterial),transform(shader){
  if(shader.vertexShader.includes(marker)&&shader.fragmentShader.includes(marker)){Object.assign(shader.uniforms,uniforms);return;}
  let vertex=insert(shader.vertexShader,'common',marker+'\nvarying vec4 gfx4d_vertexFog;\n'+FOG_GLSL+(lightGrid?'\n#ifndef GFX4C_SPEC\n#define GFX4C_SPEC 0\n#endif\n'+LIGHTGRID_GLSL:''));
  vertex=insert(vertex,'fog_vertex',/* glsl */`
vec4 gfx4d_world=vec4(transformed,1.0);
#ifdef USE_BATCHING
 gfx4d_world=batchingMatrix*gfx4d_world;
#endif
#ifdef USE_INSTANCING
 gfx4d_world=instanceMatrix*gfx4d_world;
#endif
gfx4d_world=modelMatrix*gfx4d_world;
vec3 gfx4d_vertexFogColor=gfx4d_fogColor;
${lightGrid?'if(gfx4d_fogNight>0.0){vec3 gfx4d_lamp=gfx4c_grid(vec3(gfx4d_world.x,gfx4d_waterLevelAt(gfx4d_world.xz)+gfx4d_coreTop*0.5,gfx4d_world.z),vec3(0.0,1.0,0.0));gfx4d_vertexFogColor=mix(gfx4d_vertexFogColor,gfx4d_lamp,gfx4d_fogNight);}':''}
vec3 gfx4d_rayEye=cameraPosition;
if(isOrthographic){
 float gfx4d_viewZ=(viewMatrix*gfx4d_world).z;
 gfx4d_rayEye=gfx4d_world.xyz-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])*gfx4d_viewZ;
}
gfx4d_vertexFog=vec4(gfx4d_vertexFogColor,gfx4d_fogFactor(gfx4d_rayEye,gfx4d_world.xyz));
`);
  let frag=insert(shader.fragmentShader,'common',marker+'\nvarying vec4 gfx4d_vertexFog;');
  frag=insert(frag,'opaque_fragment','outgoingLight=mix(outgoingLight,gfx4d_vertexFog.rgb,gfx4d_vertexFog.a);',false);
  shader.vertexShader=vertex;shader.fragmentShader=frag;Object.assign(shader.uniforms,uniforms);
 }};
}
function createWisps(profile,uniforms,shore,lightGrid) {
 const cap=WEATHER_DATA.tiers[profile].wisps;if(!cap)return null;
 // X0d warms scene materials with Mesh; raw GLSL avoids a second instancing variant.
 const material=new RawShaderMaterial({glslVersion:GLSL3,uniforms,defines:{GFX4C_SPEC:0},transparent:true,depthWrite:false,toneMapped:false,
  vertexShader:/* glsl */`
precision highp float;
precision highp int;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform vec3 cameraPosition;
in vec3 position;
in vec2 uv;
in mat4 instanceMatrix;
out vec2 gfx4d_wispUv;out float gfx4d_wispFade;out vec3 gfx4d_wispWorld;
void main(){
 gfx4d_wispUv=uv;
 vec3 gfx4d_center=instanceMatrix[3].xyz;
 vec3 gfx4d_right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
 vec3 gfx4d_world=gfx4d_center+gfx4d_right*position.x+vec3(0.0,position.y,0.0);
 float gfx4d_distance=length(cameraPosition-gfx4d_center);
 // PROVISIONAL (XB10/XH1): an 8m near-fade band and .35 cosine grazing band.
 float gfx4d_grazing=abs(dot(normalize(cameraPosition.xz-gfx4d_center.xz),normalize(instanceMatrix[2].xz)));
 gfx4d_wispFade=smoothstep(8.0,16.0,gfx4d_distance)*(1.0-smoothstep(160.0,200.0,gfx4d_distance))*smoothstep(0.0,0.35,gfx4d_grazing);
 gfx4d_wispWorld=gfx4d_world;
 gl_Position=projectionMatrix*viewMatrix*vec4(gfx4d_world,1.0);
}`,fragmentShader:/* glsl */`
precision highp float;
precision highp int;
precision highp sampler2D;
#define texture2D texture
out vec4 gfx4d_wispOut;
`+FOG_GLSL+(lightGrid?LIGHTGRID_GLSL:'')+/* glsl */`
in vec2 gfx4d_wispUv;in float gfx4d_wispFade;in vec3 gfx4d_wispWorld;
void main(){
 float gfx4d_soft=pow(max(0.0,1.0-length((gfx4d_wispUv-0.5)*2.0)),2.0);
 vec2 gfx4d_moving=gfx4d_wispWorld.xz-gfx4d_fogDrift.xy;
 float gfx4d_noise=0.5*(gfx4d_fogNoiseAt(gfx4d_moving/25.0+gfx4d_fogDrift.z)+gfx4d_fogNoiseAt(gfx4d_moving/70.0-gfx4d_fogDrift.z));
 float gfx4d_alpha=(1.0-exp(-gfx4d_fogCore*6.0))*gfx4d_fogAmount*gfx4d_soft*gfx4d_wispFade*mix(0.85,1.15,gfx4d_noise);
 vec3 gfx4d_color=gfx4d_fogColor;
 ${lightGrid?'if(gfx4d_fogNight>0.0){vec3 gfx4d_lamp=gfx4c_grid(vec3(gfx4d_wispWorld.x,gfx4d_waterLevelAt(gfx4d_wispWorld.xz)+gfx4d_coreTop*0.5,gfx4d_wispWorld.z),vec3(0.0,1.0,0.0));gfx4d_color=mix(gfx4d_color,gfx4d_lamp,gfx4d_fogNight);}':''}
 gfx4d_wispOut=vec4(gfx4d_color,gfx4d_alpha);
}`});
 const object=new InstancedMesh(new PlaneGeometry(30,6),material,cap);object.frustumCulled=false;object.name='gfx4d river fog wisps';object.count=0;
 const banks=[],image=shore?.image;if(image?.data){const {data,width:w,height:h}=image,sdAt=(x,y)=>{const i=(y*w+x)*4;return (data[i]*256+data[i+2])/8-4096;};for(let y=1;y<h-1;y+=2)for(let x=1;x<w-1;x+=2){const sd=sdAt(x,y);if(Math.abs(sd)<8)banks.push({x:((x+.5)/w-.5)*4096,z:((y+.5)/h-.5)*4096,angle:Math.atan2(sdAt(x+1,y)-sdAt(x-1,y),sdAt(x,y+1)-sdAt(x,y-1))});}}
 // Keep only bank indices in the instance-owned grid; coordinates stay on the records.
 const cellSize=64,bankBins=new Map();let minCellX=Infinity,maxCellX=-Infinity,minCellZ=Infinity,maxCellZ=-Infinity;
 for(let i=0;i<banks.length;i++){
  const p=banks[i],x=Math.floor(p.x/cellSize),z=Math.floor(p.z/cellSize),key=x+','+z;
  let bin=bankBins.get(key);if(!bin){bin=[];bankBins.set(key,bin);}bin.push(i);
  minCellX=Math.min(minCellX,x);maxCellX=Math.max(maxCellX,x);minCellZ=Math.min(minCellZ,z);maxCellZ=Math.max(maxCellZ,z);
 }
 const matrix=new Matrix4(),eye=new Vector3();let lastX=Infinity,lastZ=Infinity;
 function update(camera){if(!camera)return;if(camera.getWorldPosition)camera.getWorldPosition(eye);else eye.copy(camera.position);if(Math.hypot(eye.x-lastX,eye.z-lastZ)<16)return;lastX=eye.x;lastZ=eye.z;const candidates=[],chosen=[];
  const x0=Math.max(minCellX,Math.floor((lastX-200)/cellSize)),x1=Math.min(maxCellX,Math.floor((lastX+200)/cellSize)),z0=Math.max(minCellZ,Math.floor((lastZ-200)/cellSize)),z1=Math.min(maxCellZ,Math.floor((lastZ+200)/cellSize));
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
   const dx=Math.max(x*cellSize-lastX,0,lastX-(x+1)*cellSize),dz=Math.max(z*cellSize-lastZ,0,lastZ-(z+1)*cellSize);
   if(Math.hypot(dx,dz)>200)continue;
   const bin=bankBins.get(x+','+z);if(!bin)continue;
   for(const index of bin){const p=banks[index],d=Math.hypot(p.x-lastX,p.z-lastZ);if(d>8&&d<200)candidates.push({index,d});}
  }
  // Bin traversal changes encounter order; restore the original stable distance ties.
  candidates.sort((a,b)=>a.d-b.d||a.index-b.index);
  for(const candidate of candidates){const p=banks[candidate.index];if(chosen.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<200/cap))continue;chosen.push(p);if(chosen.length===cap)break;}object.count=chosen.length;chosen.forEach((p,i)=>{const x=Math.max(0,Math.min(image.width-1,Math.floor((p.x/4096+.5)*image.width))),y=Math.max(0,Math.min(image.height-1,Math.floor((p.z/4096+.5)*image.height))),datum=uniforms.gfx4d_waterLevel.value+image.data[(y*image.width+x)*4+3]/255*uniforms.gfx4d_waterSpan.value;matrix.makeRotationY(p.angle);matrix.setPosition(p.x,3+datum,p.z);object.setMatrixAt(i,matrix);});object.instanceMatrix.needsUpdate=true;
 }
 return {object,material,update,invalidate(){lastX=Infinity;lastZ=Infinity;},dispose(){bankBins.clear();banks.length=0;object.geometry.dispose();material.dispose();object.dispose();}};
}

export function createFog2Pass({profile,shoreTexture,uvScale,lightGrid}={}) {
 profile=typeof profile==='string'?profile:profile?.id??'T0';if(profile==='T0')return null;
 const shore=extendShoreDistance(shoreTexture),empty=shore??new DataTexture(new Uint8Array([255,0,255,255]),1,1);empty.needsUpdate=true;
 const uniforms={gfx4d_shore:{value:empty},gfx4d_hasShore:{value:+!!shore},gfx4d_fogAmount:{value:0},gfx4d_fogCore:{value:.035},gfx4d_coreTop:{value:4},gfx4d_fadeTop:{value:11},gfx4d_inlandZero:{value:70},gfx4d_waterLevel:{value:0},gfx4d_waterSpan:{value:0},gfx4d_cityCore:{value:0},gfx4d_fogColor:{value:new Vector3(...WEATHER_DATA.riverFog.colors.day)},gfx4d_fogDrift:{value:new Vector3()},gfx4d_fogNoise:{value:1},gfx4d_fogNight:{value:0}};
 Object.assign(uniforms,lightGrid?.uniforms??{});
 const patch=profile==='T1'?vertexPatch(uniforms,lightGrid):null;
 let elapsed=0,disposed=false,distanceFogDensity=null,clearAirBase=.00075,cityWeight=0,waterSampler=null;
 const paletteColor=new Vector3(...WEATHER_DATA.riverFog.colors.day),distanceFogColor=new Vector3();let hasDistanceColor=false;
 const luminance=v=>.2126*v.x+.7152*v.y+.0722*v.z;
 function syncColor(){
  // Both extinction terms describe the same lit air. XD6 supplies its linear
  // tint; the scene's horizon supplies its current radiance. Feeding a fixed
  // display-bright palette into an adapted dawn scene overlights near props.
  const scale=hasDistanceColor?luminance(distanceFogColor)/Math.max(1e-12,luminance(paletteColor)):1;
  uniforms.gfx4d_fogColor.value.copy(paletteColor).multiplyScalar(scale);
 }
 function setWaterLevelAt(sample){
  if(typeof sample!=='function')throw new TypeError('Expected regional water sampler');
  if(!shore||sample===waterSampler)return;
  const [low,span]=bindWaterDatum(shore,shoreTexture,sample);
  uniforms.gfx4d_waterLevel.value=low;uniforms.gfx4d_waterSpan.value=span;waterSampler=sample;wisps?.invalidate();
 }
 function syncCity(){
  const density=distanceFogDensity??clearAirBase*WEATHER_DATA.weather.fog.fog.densityMul;
  uniforms.gfx4d_cityCore.value=cityWeight*Math.max(0,(Math.log(50)-(density*120)**2)/120);
 }
 // XB4's scene fog already includes time-of-day and near-view factors. Use
 // its actual optical depth, rather than subtracting a second base estimate.
 function setDistanceFog(density,color){
  if(!Number.isFinite(density)||density<0)throw new RangeError('Expected finite nonnegative scene fog density');
  distanceFogDensity=density;syncCity();
  if(color){
   const rgb=[color.r??color.x??color[0],color.g??color.y??color[1],color.b??color.z??color[2]];
   if(!rgb.every(v=>Number.isFinite(v)&&v>=0))throw new RangeError('Expected finite nonnegative linear fog colour');
   distanceFogColor.fromArray(rgb);hasDistanceColor=true;syncColor();
  }
 }
 if(patch)Object.assign(patch,{setDistanceFog,setWaterLevelAt});
 const wisps=createWisps(profile,uniforms,shore,lightGrid);
 function update(frame={}) {
  const w=frame.weather??{},d=WEATHER_DATA.riverFog,state=w.state??'clear',from=WEATHER_DATA.weather[w.from]?w.from:state;
  // The bridge supplies ENV5's real/server clock (or an already eased T).
  // Keep this weather module independent of the optional sky package.
  const t=from===state?1:Number.isFinite(w.transitionT)?clamp(w.transitionT):Number.isFinite(w.now)&&w.transitionEnd>w.transitionStart?smooth(w.transitionStart,w.transitionEnd,w.now):1,mix=(a,b)=>a+(b-a)*t;
  // weather_flag (18/11/2026): weather off ⇒ the sample carries riverFog:false — no morning/evening river fog either.
  const amountAt=state=>riverFogAmount({...frame,season:w.season??'spring',state,humidity:w.humidity??0}),amount=w.riverFog===false?0:mix(amountAt(from),amountAt(state));
  cityWeight=mix(+(from==='fog'),+(state==='fog'));
  uniforms.gfx4d_fogAmount.value=amount;uniforms.gfx4d_fogCore.value=d.layer.densityCore+(d.layer.densityPeakFogState-d.layer.densityCore)*cityWeight;
  const clearTop=d.layer.coreTopM+(d.liftTopM-d.layer.coreTopM)*smooth(...d.burnSunEl,frame.sunEl??45);
  uniforms.gfx4d_coreTop.value=clearTop+(d.layer.coreTopM-clearTop)*cityWeight;uniforms.gfx4d_inlandZero.value=d.inland.zeroAtM+(d.inland.fogStateZeroAtM-d.inland.zeroAtM)*cityWeight;
  // Keep the existing 2%/120m city target. Guarded daynight plumbing binds the
  // scene's actual FogExp2 density; standalone callers retain the base estimate.
  clearAirBase=frame.clearAirFogDensity??.00075;syncCity();
  uniforms.gfx4d_fogNight.value=clamp(frame.night??0);
  const c=d.colors,el=frame.sunEl??45,rising=frame.rising??(frame.hours??12)<12;
  // PROVISIONAL (XB10/XH1): palette bands at -2°/8°; XD6 gives colours without blend boundaries.
  const color=rising?(el<-2?c.predawn:el<8?c.sunriseTopLit:c.day):(el<8?c.dusk:c.day);paletteColor.set(...color);syncColor();
  const dt=frame.timefreeze?0:Math.max(0,frame.realDt??frame.dt??0);elapsed+=dt;
  // XD6 §3: wind FROM 135° in summer, 45° in winter/cold, otherwise 90°.
  // +X east/+Z south: a from-bearing advects toward (-sin(a),cos(a)).
  const bearing=(w.state==='cold'||w.season==='winter'?45:w.season==='summer'?135:90)*Math.PI/180;
  const wind=w.windVector??{x:-Math.sin(bearing),z:Math.cos(bearing)},n=Math.hypot(wind.x,wind.z)||1,speed=d.motion.driftMs[0]+(d.motion.driftMs[1]-d.motion.driftMs[0])*clamp(w.wind??0);
  uniforms.gfx4d_fogDrift.value.x+=wind.x/n*speed*dt;uniforms.gfx4d_fogDrift.value.y+=wind.z/n*speed*dt;uniforms.gfx4d_fogDrift.value.z=elapsed*d.motion.evolveHz;
  wisps?.update(frame.camera);
  if(frame.camera&&pass.isPass){uniforms.gfx4d_inverseProjection.value.copy(frame.camera.projectionMatrixInverse);uniforms.gfx4d_cameraWorld.value.copy(frame.camera.matrixWorld);frame.camera.getWorldPosition(uniforms.gfx4d_eye.value);uniforms.gfx4d_orthographic.value=+!!frame.camera.isOrthographicCamera;}
  if(uvScale&&pass.isPass)uniforms.gfx4d_depthScale.value.set(uvScale.x??uvScale[0],uvScale.y??uvScale[1]);
  return amount;
 }
 function dispose(){if(disposed)return;disposed=true;empty.dispose();wisps?.dispose();pass.material?.dispose();pass.quad?.dispose();}
 const info=()=>({profile,pass:!patch,vertexTint:!!patch,amount:uniforms.gfx4d_fogAmount.value,shoreEncoding:shore?'extended 16-bit metres/8':'absent',waterLevel:uniforms.gfx4d_waterLevel.value,waterSpan:uniforms.gfx4d_waterSpan.value,regionalDatum:!!waterSampler,wisps:wisps?.object.count??0,cityCore:uniforms.gfx4d_cityCore.value,drawCalls:patch?0:1});
 const pass=patch?{enabled:false,riverFogVertexPatch:patch,uniforms,update,setDistanceFog,setWaterLevelAt,info,dispose}:new Pass();
 if(!patch){
  Object.assign(uniforms,lightGrid?.uniforms??{},{gfx4d_sceneColor:{value:null},gfx4d_sceneDepth:{value:null},gfx4d_depthScale:{value:new Vector2(uvScale?.x??uvScale?.[0]??1,uvScale?.y??uvScale?.[1]??1)},gfx4d_depthTexel:{value:new Vector2(1,1)},gfx4d_colorScale:{value:new Vector2(1,1)},gfx4d_inverseProjection:{value:new Matrix4()},gfx4d_cameraWorld:{value:new Matrix4()},gfx4d_eye:{value:new Vector3()},gfx4d_orthographic:{value:0},gfx4d_debugFog:{value:0}});
  const material=new ShaderMaterial({vertexShader:VS,fragmentShader:fragment(!!lightGrid),uniforms,defines:{GFX4C_SPEC:0},depthTest:false,depthWrite:false,toneMapped:false}),quad=new FullScreenQuad(material);
  Object.assign(pass,{uniforms,material,quad,update,setDistanceFog,setWaterLevelAt,info,dispose,wisps,
   setSceneInputs({depthTexture,camera,colorUvScale}={}){uniforms.gfx4d_sceneDepth.value=depthTexture;if(colorUvScale)uniforms.gfx4d_colorScale.value.copy(colorUvScale);if(camera){uniforms.gfx4d_inverseProjection.value.copy(camera.projectionMatrixInverse);uniforms.gfx4d_cameraWorld.value.copy(camera.matrixWorld);camera.getWorldPosition(uniforms.gfx4d_eye.value);uniforms.gfx4d_orthographic.value=+!!camera.isOrthographicCamera;}return pass;},
   render(renderer,writeBuffer,readBuffer){
    if(!uniforms.gfx4d_sceneDepth.value)throw Error('xb4d: fog needs the resolved scene depth texture');
    const image=uniforms.gfx4d_sceneDepth.value.image,w=image?.width??1,h=image?.height??1;uniforms.gfx4d_depthTexel.value.set(1/w,1/h);
    const scale=uniforms.gfx4d_depthScale.value,sx=uvScale?.x??uvScale?.[0]??scale.x,sy=uvScale?.y??uvScale?.[1]??scale.y;
    // The installer refreshes this shared viewport just before composition.
    // An already integral ratio must survive floating point round-off.
    scale.set(Math.floor(sx*w+1e-7)/w,Math.floor(sy*h+1e-7)/h);
    uniforms.gfx4d_sceneColor.value=readBuffer.texture;renderer.setRenderTarget(pass.renderToScreen?null:writeBuffer);quad.render(renderer);
   }});
 }
 return pass;
}
