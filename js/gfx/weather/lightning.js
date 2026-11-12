import { RawShaderMaterial, GLSL3, PlaneGeometry, InstancedMesh, Matrix4, Vector3, DataArrayTexture, AdditiveBlending } from 'three';
import { WEATHER_DATA } from './weather_data.js';
import { LIGHT_DATA } from '../light/light_data.js';

const clamp=v=>Math.max(0,Math.min(1,v));
function randomFor(seed,revision) {
 let s=((seed??0)^Math.imul((revision??0)+1,0x9e3779b1))>>>0;
 return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};
}
export function thunderDelayS(distanceM){
 if(!Number.isFinite(distanceM))throw new RangeError('distanceM must be a finite number');
 return Math.max(0,distanceM)/WEATHER_DATA.lightning.soundSpeedMs;
}

/** Absolute schedule relative to the revision's transitionStart (real seconds). */
export function lightningSchedule({seed=0,revision=0,durationS=600}={}) {
 if(!Number.isFinite(durationS)||durationS<0)throw new RangeError('durationS must be a finite nonnegative number');
 const d=WEATHER_DATA.lightning,rng=randomFor(seed,revision),range=a=>a[0]+(a[1]-a[0])*rng();
 const result=[];let timeS=0;
 while((timeS+=range(d.intervalS))<=durationS){
  const count=2+Math.floor(rng()*3);let pulses,duration;
  do{pulses=[];duration=0;for(let i=0;i<count;i++){const gapS=i?range(d.gapMs)/1000:0,durationS=range(d.pulseMs)/1000;duration+=gapS;pulses.push({startS:duration,durationS,gapS});duration+=durationS;}}while(duration<d.totalMs[0]/1000||duration>d.totalMs[1]/1000);
  result.push({timeS,durationS:duration,pulses,azimuth:rng()*Math.PI*2,distanceM:range(d.bolt.distanceM),heightM:range(d.bolt.heightM),intraCloud:rng()<d.bolt.intraCloudShare,sprite:Math.floor(rng()*4),boltFrames:1+Math.floor(rng()*3)}); // XD6 §5.4: 2×2 atlases, 1–3 visible frames.
 }
 return result;
}

/** Conservative additive frame-mean proxy, in units of linear display white.
 * Daylight ambient = 1; night ambient is XD6's .072 wall
 * ambient. Assume the whole viewport sees the 40° flash region: a sky-solid-angle
 * fraction would underestimate a camera looking directly at the bolt.
 * Bolt energy is part of this full-sky budget, not an extra uncapped signal. */
// PROVISIONAL (XB10/XH1): unit daylight ambient; XD6 night ambient; full-viewport sky upper bound.
export function luminanceProxy({hemiMul=1,skyAdd=0,night=1}={}) {
 if(![hemiMul,skyAdd,night].every(Number.isFinite))throw new RangeError('luminance inputs must be finite numbers');
 const ambient=1+(LIGHT_DATA.ambientAssumed.wall-1)*clamp(night);
 return ambient*Math.max(0,hemiMul-1)+Math.max(0,skyAdd);
}
function rawAt(strike,age,reduced) {
 const d=WEATHER_DATA.lightning,t=age-strike.timeS;
 if(reduced){const duration=d.safety.reducedMs/1000;return {flash:t>0&&t<duration?Math.sin(Math.PI*t/duration)**2:0,pulse:-1};}
 // XD6's four-pulse possibility is scheduled, but its fourth pulse is suppressed:
 // safety <=3 flashes in ANY rolling second wins over the 2–4 pulse look range.
 const pulses=strike.pulses.slice(0,d.safety.flashesPerS);
 for(let i=0;i<pulses.length;i++){const p=pulses[i];if(t>=p.startS&&t<p.startS+p.durationS)return {flash:1,pulse:i};}
 const last=pulses.at(-1),end=last.startS+last.durationS,after=d.afterglowMs/1000;
 return {flash:t>=end&&t<end+after?1-(t-end)/after:0,pulse:-1};
}
const VS=/* glsl */`
precision highp float;
precision highp int;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
in vec3 position;
in vec2 uv;
uniform vec3 gfx4d_boltCenter;
uniform vec2 gfx4d_boltSize;
out vec2 gfx4d_boltUv;
void main(){
 gfx4d_boltUv=uv;
 vec3 gfx4d_right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
 vec3 gfx4d_up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
 vec3 gfx4d_world=gfx4d_boltCenter+gfx4d_right*position.x*gfx4d_boltSize.x+gfx4d_up*position.y*gfx4d_boltSize.y;
 gl_Position=projectionMatrix*viewMatrix*vec4(gfx4d_world,1.0);
}`;
const FS=/* glsl */`
precision highp float;
precision highp int;
uniform highp sampler2DArray gfx4d_boltSprites;
uniform float gfx4d_useBoltSprites;
uniform vec3 gfx4d_boltColor;
uniform float gfx4d_boltAlpha;
uniform float gfx4d_boltType;
uniform float gfx4d_boltSprite;
uniform float gfx4d_boltSeed;
in vec2 gfx4d_boltUv;
out vec4 gfx4d_boltOut;
float gfx4d_boltHash(float gfx4d_n){return fract(sin(gfx4d_n*127.1+gfx4d_boltSeed)*43758.5453);}
void main(){
 float gfx4d_alpha;
 if(gfx4d_useBoltSprites>0.5){vec2 gfx4d_cell=vec2(mod(gfx4d_boltSprite,2.0),floor(gfx4d_boltSprite/2.0));vec4 gfx4d_texel=texture(gfx4d_boltSprites,vec3((gfx4d_boltUv+gfx4d_cell)*0.5,gfx4d_boltType));gfx4d_alpha=gfx4d_texel.a*dot(gfx4d_texel.rgb,vec3(0.2126,0.7152,0.0722));}
 else{
  vec2 gfx4d_uv=gfx4d_boltType>0.5?gfx4d_boltUv.yx:gfx4d_boltUv;
  // PROVISIONAL (XB10/XH1): 16 jagged segments, .22 billboard width, soft .006 core.
  float gfx4d_y=gfx4d_uv.y*16.0,gfx4d_cell=floor(gfx4d_y);
  float gfx4d_path=0.5+0.22*mix(gfx4d_boltHash(gfx4d_cell)-0.5,gfx4d_boltHash(gfx4d_cell+1.0)-0.5,fract(gfx4d_y));
  float gfx4d_d=abs(gfx4d_uv.x-gfx4d_path);
  gfx4d_alpha=exp(-gfx4d_d*gfx4d_d/0.000036)*smoothstep(0.0,0.03,gfx4d_uv.y)*(1.0-smoothstep(0.97,1.0,gfx4d_uv.y));
 }
 gfx4d_boltOut=vec4(gfx4d_boltColor*gfx4d_boltAlpha*gfx4d_alpha,gfx4d_alpha*gfx4d_boltAlpha);
}`;

export function createLightning({profile,seed=0,textures,texManifest,reducedFlash}={}) {
 profile=typeof profile==='string'?profile:profile?.id??'T0';const d=WEATHER_DATA.lightning;
 if(reducedFlash===undefined){try{reducedFlash=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;}catch{reducedFlash=false;}}
 let reduced=!!reducedFlash,disposed=false,schedule=[],scheduleRevision,scheduleDuration=0,lastProxy=0,lastBoltKey='',boltFrames=0,clockSource='UTC',fallback=true;
 const eye=new Vector3();
 const spriteFallback=new DataArrayTexture(new Uint8Array(8).fill(255),1,1,2);spriteFallback.needsUpdate=true;
 const uniforms={gfx4d_boltCenter:{value:new Vector3()},gfx4d_boltSize:{value:new Vector3(1,1,0)},gfx4d_boltColor:{value:new Vector3(...d.color)},gfx4d_boltAlpha:{value:0},gfx4d_boltType:{value:0},gfx4d_boltSprite:{value:0},gfx4d_boltSeed:{value:0},gfx4d_boltSprites:{value:spriteFallback},gfx4d_useBoltSprites:{value:0}};
 // Raw GLSL keeps X0d's Mesh warm-up and the actual InstancedMesh on one program.
 const material=WEATHER_DATA.tiers[profile].bolts?new RawShaderMaterial({glslVersion:GLSL3,uniforms,vertexShader:VS,fragmentShader:FS,transparent:true,blending:AdditiveBlending,depthWrite:false,depthTest:true,toneMapped:false}):null;
 const object=material?new InstancedMesh(new PlaneGeometry(1,1),material,1):null;if(object){object.setMatrixAt(0,new Matrix4());object.frustumCulled=false;object.name='gfx4d lightning';object.visible=false;}
 let fallbackAnchor;
 const ready=(async()=>{
  if(!object||!textures?.loadArray)return;
  const ids=['XD6/fx_lightning_bolts','XD6/fx_lightning_intracloud'],rows=ids.map(uid=>texManifest?.rows?.find(r=>r.uid===uid));
  if(rows.some(r=>!r?.maps?.albedo))return;
  try{const texture=await textures.loadArray(rows,'albedo');if(!disposed){uniforms.gfx4d_boltSprites.value=texture;uniforms.gfx4d_useBoltSprites.value=1;fallback=false;}}catch{/* Keep the deterministic strip; no define or program changes. */}
 })();
 let last={flash:0,skyAdd:0,azimuth:0,hemiMul:1,boltVisible:false,pulseId:null};
 function update(frame={}) {
  if(disposed)return last;
  const weather=frame.weather??{};
  // Reject the whole frame before advancing clocks, schedules or the safety envelope.
  if([frame.nowMs,weather.nowMs,frame.night,weather.precipitation,weather.transitionStart].some(v=>v!=null&&!Number.isFinite(v)))return last;
  const active=weather.state==='thunderstorm'&&(weather.precipitation??0)>=d.minIntensity;
  const nowMs=frame.nowMs??weather.nowMs??Date.now();clockSource=frame.nowMs!=null||weather.nowMs!=null?'injected UTC':'local UTC';
  if(scheduleRevision!==weather.revision){scheduleRevision=weather.revision;schedule=[];scheduleDuration=0;fallbackAnchor=nowMs;}
  const age=(nowMs-(weather.transitionStart??fallbackAnchor))/1000;
  let strike=null,index=-1,raw={flash:0,pulse:-1};
  if(active&&age>=0){
   if(age>scheduleDuration||!schedule.length){scheduleDuration=Math.max(600,age+120);schedule=lightningSchedule({seed,revision:weather.revision,durationS:scheduleDuration});}
   for(let i=0;i<schedule.length;i++){if(schedule[i].timeS>age)break;strike=schedule[i];index=i;}
   if(strike)raw=rawAt(strike,age,reduced);
  }
  // Preserve the safety envelope even across clock corrections and revision changes.
  const gain=luminanceProxy({hemiMul:1+d.ambientGain,skyAdd:d.skyAdd,night:frame.night??1});
  // Reduced mode's entire glow fits inside one jump budget, so its 400ms support
  // stays exact even when frames are sparse. The peak is derived from safety, not a new look value.
  const desired=raw.flash*(reduced?Math.min(gain,d.safety.luminanceJump):gain),proxy=Math.max(0,Math.min(lastProxy+d.safety.luminanceJump,Math.max(lastProxy-d.safety.luminanceJump,desired))),flash=gain>0?clamp(proxy/gain):0;lastProxy=flash*gain;
  const pulseId=raw.pulse>=0&&!reduced?`${weather.revision}:${index}:${raw.pulse}`:null;
  if(pulseId!==lastBoltKey){lastBoltKey=pulseId;boltFrames=0;}
  const boltVisible=!!object&&!reduced&&pulseId!==null&&boltFrames<(strike?.boltFrames??0);
  if(boltVisible)boltFrames++;
  // PROVISIONAL (XB10/XH1): cloud height is the ground bolt's top and the intracloud bolt's centre;
  // ground width=.25*height, intracloud width=height, viewer-anchored billboards.
  if(object){object.visible=boltVisible;if(strike){if(frame.camera?.getWorldPosition)frame.camera.getWorldPosition(eye);else eye.set(frame.camera?.position?.x??0,frame.camera?.position?.y??0,frame.camera?.position?.z??0);uniforms.gfx4d_boltCenter.value.set(eye.x+Math.sin(strike.azimuth)*strike.distanceM,eye.y+strike.heightM*(strike.intraCloud?1:.5),eye.z-Math.cos(strike.azimuth)*strike.distanceM);uniforms.gfx4d_boltSize.value.set(strike.heightM*(strike.intraCloud?1:.25),strike.heightM,0);uniforms.gfx4d_boltAlpha.value=flash;uniforms.gfx4d_boltType.value=+strike.intraCloud;uniforms.gfx4d_boltSprite.value=strike.sprite;uniforms.gfx4d_boltSeed.value=index+seed;}}
  last={flash,skyAdd:d.skyAdd*flash,azimuth:strike?.azimuth??0,hemiMul:1+d.ambientGain*flash,boltVisible,pulseId};return last;
 }
 return {update,object,uniforms,ready,setReducedFlash(on){reduced=!!on;},info:()=>({profile,reducedFlash:reduced,boltFallback:fallback,boltTextureRoute:fallback?'procedural':'textures.loadArray',scheduled:schedule.length,clockSource,suppressedFourthPulses:schedule.filter(s=>s.pulses.length===4).length,skyAngleDeg:d.skyAngleDeg,drawCalls:object?.visible?1:0,proxy:lastProxy}),dispose(){if(disposed)return;disposed=true;object?.geometry.dispose();object?.dispose();material?.dispose();spriteFallback.dispose();}};
}
