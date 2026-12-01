// XB4d replacement seam: keep state()/update(real seconds), replace the source.
import { WEATHER_WET_U,WEATHER_SURFACE_U } from '../../weather.js';
const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
let xb4Wet=null;
export function setXb4WetState(state) {xb4Wet=state||null;}
export function createWetInput() {
 let fill=0,wetness=0,rain=0,last=null;
 const api={
  update(dtRealSeconds,input={wetness:WEATHER_WET_U.value,rain:WEATHER_SURFACE_U.rain.value}) {
   if(xb4Wet)return xb4Wet.state(); // XB4-H advances it once per rendered sample.
   const dt=Math.max(0,Number.isFinite(dtRealSeconds)?dtRealSeconds:0);wetness=clamp(input.wetness);rain=clamp(input.rain);
   if(rain>=.5)fill=Math.min(1,fill+dt/480);
   else if(rain>=.1)fill=fill<.35?Math.min(.35,fill+dt*.35/1500):Math.max(.35,fill-dt/1500);
   else fill=Math.max(0,fill-dt/1500);
   return api.state();
  },
  stepAt(seconds){
   if(!Number.isFinite(seconds))throw new RangeError('Timestamp must be finite');
   const dt=last===null?0:Math.max(0,seconds-last);
   // Track valid rendered timestamps even while update delegates to XB4.
   if(last===null||seconds>=last)last=seconds;
   return api.update(dt);
  },
  state:()=>xb4Wet?xb4Wet.state():({wetness,rain,puddleFill:fill})};return api;
}
let shared;
export function wetInput(){return shared||(shared=createWetInput());}
export function bindWetMaterial(mat,profile) {
 const input=wetInput(),U={uSurfaceWetness:WEATHER_WET_U,uSurfaceRain:WEATHER_SURFACE_U.rain,uSurfaceTime:WEATHER_SURFACE_U.time,uSurfaceFill:{value:input.state().puddleFill}};
 const before=mat.onBeforeRender;let published;
 mat.onBeforeRender=function(...args){before.apply(this,args);U.uSurfaceFill.value=input.stepAt(performance.now()/1000).puddleFill;
  const hp=globalThis.window?.__hp;if(hp&&published!==hp){hp.gfx=hp.gfx||{};hp.gfx.surfaces={state:()=>({...input.state(),profile,classes:11,extraDrawCalls:0,source:'weather uniforms; provisional real-time fill'})};published=hp;}};
 return U;
}
