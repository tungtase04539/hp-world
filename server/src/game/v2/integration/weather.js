import * as gameClock from '../../../../../js/shared/v2/clock.js';
import {jobWeather} from '../../../../../js/shared/v2/jobs/weather_ctx.js';

// The ONLINE v2 display is pho (js/game_time.js). api/so.js:29-30 and
// api/life2.js:17 independently use {timeMode:'pho',gameClock}. Keep them read-only.
export async function createI1JobWeather(options={}) {
  let schedule,bound=false,reason=null,fallbacks=0,lastFallback=null;
  const samples=[];
  const fallback=code=>{
    fallbacks++;lastFallback=code;
    try{options.onFallback?.(code);}catch{}
    return jobWeather(null);
  };
  const valid=(s,at)=>s&&jobWeather(s).kind!==null&&Number.isFinite(s.transitionStart)&&
    Number.isFinite(s.holdUntil)&&s.transitionStart<=at&&at<s.holdUntil;
  try {
    const {createWeatherSchedule,weatherScheduleOptions,WEATHER_EPOCH}=await (options.loadWeather??(()=>import('../../../../../js/weather.js')))();
    schedule=options.schedule??createWeatherSchedule(weatherScheduleOptions(true,options.displayMode??'pho',options.clock,gameClock));
    const client=options.clientSampler??createWeatherSchedule(weatherScheduleOptions(true,'pho',options.clock,gameClock)).sample;
    const so=options.soSampler??createWeatherSchedule({timeMode:'pho',gameClock}).sample;
    const life=options.life2Sampler??createWeatherSchedule({timeMode:'pho',gameClock}).sample;
    const probes=new Map();
    const add=(at,label)=>probes.set(at,label);
    const gameDay=gameClock.V2_CLOCK_EPOCH_MS+gameClock.GAME_DAY_S*1000;
    const vnDay=Date.parse(gameClock.vnDay(WEATHER_EPOCH)+'T00:00:00+07:00')+86400000;
    for(const [at,label] of [[gameDay,'game-day'],[vnDay,'vn-day']])for(const delta of [-1,0,1])add(at+delta,label);
    const seen=new Set();
    for(let at=WEATHER_EPOCH;at<WEATHER_EPOCH+86400000;at+=60000){
      const w=jobWeather(schedule.sample(at));
      if(w.kind==='clear'&&!seen.has('clear')){add(at,'clear');seen.add('clear');}
      if(w.rain&&!seen.has('rain')){add(at,'rain');seen.add('rain');}
      if(seen.size===2)break;
    }
    if(seen.size!==2)throw Error('probe_coverage');
    for(const [at,label] of [...probes].sort(([a],[b])=>a-b)){
      const states=[schedule.sample(at),client(at),so(at),life(at)];
      const equal=states.every(s=>valid(s,at))&&states.every(s=>JSON.stringify(s)===JSON.stringify(states[0]));
      samples.push({at,reason:label,equal,weather:jobWeather(states[0]),states});
      if(!equal)throw Error('sampler_mismatch');
    }
    bound=true;
  } catch(error){reason=error.message;}
  function snapshot(at){
    if(!bound)return {weather:fallback(reason??'unbound'),state:null};
    try{
      if(!Number.isFinite(at))return {weather:fallback('invalid_time'),state:null};
      const state=schedule.sample(at);
      if(!valid(state,at))return {weather:fallback('invalid_or_stale'),state:null};
      return Object.freeze({weather:jobWeather(state),state:Object.freeze({...state})});
    }catch{return {weather:fallback('sample_error'),state:null};}
  }
  return Object.freeze({snapshot,sample:at=>snapshot(at).weather,
    diagnostics:()=>({bound,reason,fallbacks,lastFallback,samples:structuredClone(samples)})});
}
