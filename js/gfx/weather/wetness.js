import { WEATHER_WET_U, WEATHER_SURFACE_U } from '../../weather.js';
import { WEATHER_DATA } from './weather_data.js';

const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
/** XB6-compatible real-second state. Never writes the shared ENV5 inputs. */
export function createWetState() {
 const d=WEATHER_DATA.puddles;
 const uniforms={gfx4d_wetness:{value:0},gfx4d_rain:{value:0},gfx4d_puddleFill:{value:0},gfx4d_sheen:{value:0}};
 let sample,booted=false,wetness=0,rain=0,puddleFill=0,sheen=0,lastTime;
 function setSample(next){if(next!=null)sample=next;return api;}
 function update(dtRealS,next) {
  setSample(next);
  const s=sample??{wetness:WEATHER_WET_U.value,precipitation:WEATHER_SURFACE_U.rain.value};
  wetness=clamp(s.wetness);rain=clamp(s.precipitation??s.rain);
  // PROVISIONAL (XB10/XH1): infer state only for the pre-sample XB6 uniform seam.
  const state=s.state??(rain>=.5?'showers':rain>=.1?'drizzle':'clear');
  const target=WEATHER_DATA.weather[state]?.rain?.puddleFill??0;
  // PROVISIONAL (XB10/XH1): boot fill = current wetness × state's fill target.
  if(!booted){puddleFill=wetness*target;booted=true;}
  const dt=Math.max(0,Number.isFinite(dtRealS)?dtRealS:0);
  const activeTarget=rain>=.5?target:rain>=.1?Math.min(target,d.drizzleCap):0;
  const rate=activeTarget>=1?1/d.fillS:activeTarget>0?d.drizzleCap/d.drizzleS:1/d.drainS;
  if(puddleFill<activeTarget)puddleFill=Math.min(activeTarget,puddleFill+dt*rate);
  else puddleFill=Math.max(activeTarget,puddleFill-dt/d.drainS);
  // PROVISIONAL (XB10/XH1): discrete humid state unless a blended weight is supplied.
  sheen=WEATHER_DATA.wet.model.humidSheen*clamp(s.humidWeight??(state==='humid'?1:0));
  uniforms.gfx4d_wetness.value=wetness;uniforms.gfx4d_rain.value=rain;uniforms.gfx4d_puddleFill.value=puddleFill;uniforms.gfx4d_sheen.value=sheen;
  return api.state();
 }
 const api={get wetness(){return wetness;},get rain(){return rain;},get puddleFill(){return puddleFill;},get sheen(){return sheen;},uniforms,setSample,update,
  state:()=>({wetness,rain,puddleFill,sheen}),
  stepAt(seconds){
   if(!Number.isFinite(seconds))throw new RangeError('Timestamp must be finite');
   const dt=lastTime===undefined?0:Math.max(0,seconds-lastTime);
   // Retain the high-water mark so clock recovery cannot replay elapsed time.
   if(lastTime===undefined||seconds>=lastTime)lastTime=seconds;
   return update(dt);
  }};
 return api;
}
