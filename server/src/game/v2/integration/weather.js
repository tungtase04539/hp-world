// Owner G1/G15; I1b binds their read-only schedules, never the visual weather.
import * as gameClock from '../../../../../js/shared/v2/clock.js';
import {jobWeather} from '../../../../../js/shared/v2/jobs/weather_ctx.js';
import {zoneOf} from '../../../../../js/shared/v2/world/objects.js';
import {streetEventsAt} from '../../../../../js/shared/v2/world/street.js';
import {AsyncLocalStorage} from 'node:async_hooks';

export async function createI1JobWeather({now=Date.now,tables={},displayMode='pho',clock=null,
  loadWeather=()=>import('../../../../../js/weather.js'),samplers={}}={}) {
  const fallbacks=[],samples=[];
  const operations=new AsyncLocalStorage();
  let bound=false, stopped=false, schedule, cachedAt, cached;
  const fallback=reason=>{if(fallbacks.at(-1)!==reason)fallbacks.push(reason);return {weather:jobWeather(null),state:null};};
  const valid=(state,at)=>state && jobWeather(state).kind!==null &&
    Number.isFinite(state.transitionStart) && Number.isFinite(state.holdUntil) &&
    state.transitionStart<=at && at<state.holdUntil;
  try {
    const {createWeatherSchedule,weatherScheduleOptions}=await loadWeather();
    schedule=createWeatherSchedule(weatherScheduleOptions(true,displayMode,clock,gameClock));
    // Read-only equivalents of api/so.js:28-30 and api/life2.js:16-17.
    // Their producers stay untouched; the integration test captures both actual
    // injected callbacks and compares their full states to these options.
    const client=createWeatherSchedule(weatherScheduleOptions(true,displayMode,clock,gameClock));
    const so=createWeatherSchedule({timeMode:'pho',gameClock});
    const life2=createWeatherSchedule({timeMode:'pho',gameClock});
    const readers={client:t=>client.sample(t),so:t=>so.sample(t),life2:t=>life2.sample(t),...samplers};
    const at=Math.floor(now()),day=Date.parse(gameClock.vnDay(at)+'T00:00:00+07:00');
    const times=new Set([at,day-1,day,day+86400000-1,day+86400000,
      at+gameClock.realMsUntilGameHour(at,6)-1,at+gameClock.realMsUntilGameHour(at,6),
      at+gameClock.realMsUntilGameHour(at,18)-1,at+gameClock.realMsUntilGameHour(at,18)]);
    for(let i=0;i<48;i++)times.add(at+i*5*60000);
    let dry=false,rain=false;
    for(const t of [...times].sort((a,b)=>a-b)){
      const value=schedule.sample(t);
      if(!valid(value,t))throw Error('stale');
      const states=Object.fromEntries(Object.entries(readers).map(([name,read])=>[name,read(t)]));
      if(Object.values(states).some(s=>!valid(s,t)||JSON.stringify(s)!==JSON.stringify(value)))throw Error('mismatch');
      dry ||= value.state==='clear';rain ||= jobWeather(value).rain;
      samples.push(Object.freeze({at:t,state:value.state,revision:value.revision,client:states.client.state,so:states.so.state,life2:states.life2.state}));
    }
    if(!dry||!rain)throw Error('coverage');
    bound=true;
  } catch(error) { fallback(['stale','mismatch','coverage'].includes(error?.message)?error.message:'import_or_sampler_failure'); }
  function sample(at=now()){
    if(stopped||!bound)return fallback(stopped?'disposed':'unbound');
    if(!Number.isFinite(at))return fallback('invalid_time');
    if(at===cachedAt)return cached;
    try {
      const state=schedule.sample(at);
      if(!valid(state,at))return fallback('stale');
      cachedAt=at;cached=Object.freeze({weather:jobWeather(state),state:Object.freeze(state)});
      return cached;
    } catch {return fallback('sample_failure');}
  }
  // A request may cross a schedule boundary while awaiting SQL. Retain ONE W
  // for its identity, every group member and G5 offer policy; concurrent HTTP
  // requests have separate async scopes, never an account-keyed mutable cache.
  const snapshot=(at=now())=>operations.getStore()??sample(at);
  const runContext=work=>operations.run(sample(now()),work);
  const weatherOf=(at=now())=>snapshot(at).weather;
  function eventsAt(ctx,at=now()){
    const p=ctx?.position;
    if(!Number.isFinite(p?.x)||!Number.isFinite(p?.z))return [];
    const zone=zoneOf(tables,p.x,p.z);
    if(typeof zone!=='string')return [];
    const rows=streetEventsAt(tables,zone,at);
    return Array.isArray(rows)?rows:[];
  }
  return Object.freeze({weatherOf,snapshot,eventsAt,runContext,
    context:(_account,ctx)=>({weather:weatherOf(),streetEvents:eventsAt(ctx)}),
    diagnostics:Object.freeze({get bound(){return bound&&!stopped;},get fallbacks(){return [...fallbacks];},get samples(){return [...samples];}}),
    dispose(){if(stopped)return;stopped=true;cached=null;schedule=null;operations.disable();},
  });
}
