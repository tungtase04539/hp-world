// ENV5 v1: pure deterministic schedule. Milliseconds are REAL world/server time,
// never the seekable/render-smoothed dayNight clock. No per-frame random rolls.
import { dayTAt } from './shared/clock.js';
import { vnHour, loadedGameClock } from './game_time.js';
export const WEATHER_VERSION = 1;
export const WEATHER_SEED = 0x48505735;
export const WEATHER_EPOCH = Date.UTC(2026, 0, 1);
export const STATES = Object.freeze(['clear', 'cloudy', 'overcast', 'drizzle', 'showers', 'thunderstorm', 'fog', 'cold', 'humid']);
export function weatherLabel(state, hour) {
  if(state==='clear')return hour<6||hour>=18?'Trời quang':'Nắng';
  return {cloudy:'Nhiều mây',overcast:'Âm u',drizzle:'Mưa phùn / nồm',showers:'Mưa rào',thunderstorm:'Dông',fog:'Sương sớm',cold:'Gió mùa lạnh',humid:'Nóng oi'}[state] || state;
}
export const SEASONS = Object.freeze({ spring: [15,23,18,25,5,2,7,4,1], summer: [25,15,8,0,25,12,2,0,13], autumn: [35,28,14,2,10,4,5,2,0], winter: [15,22,25,6,2,0,8,22,0] });
export const HOLDS = [[6,12],[5,10],[5,10],[5,9],[3,6],[2,4],[2,5],[7,12],[4,8]];
const HOURS = [[.6,1,1,1.2,.7,.6,1.5,1.2,.4],[1,1,1,1.2,.7,.5,3,1.2,.5],[1.4,1,1,.8,1,1,0,.8,1.8],[1,1,1,.8,1.6,1.8,0,1,1.2],[.7,1,1.1,1,1,.8,.4,1.2,.5]];
// cloud, precipitation, humidity, fog, wind. Drizzle humidity != precipitation.
export const PRESETS = Object.freeze({ clear:[.4,0,.45,0,.1], cloudy:[.65,0,.6,0,.2], overcast:[.9,0,.75,.05,.25], drizzle:[.96,.28,.98,.12,.2], showers:[1,.85,.9,.08,.5], thunderstorm:[1,1,.95,.1,.8], fog:[.72,0,.95,1,.06], cold:[.88,.05,.7,.08,.65], humid:[.5,0,.95,.06,.03] });
const LINKS = [[1,8],[0,2,6,8],[1,3,4,6,7],[2,4,5],[2,3,5],[3,4],[1,2],[2],[0,1]];
export const smooth = (x) => { x = Math.max(0, Math.min(1,x)); return x*x*(3-2*x); };
// F5 opt-in: ordinary rain x0.9, heavy showers x0.8, with no threshold jump.
export function weatherGrip(precipitation) {
  const p=Number.isFinite(precipitation)?Math.max(0,Math.min(1,precipitation)):0;
  return 1-Math.min(1,p/.2)*(.1+.1*smooth((p-.6)/.25));
}
export function seasonAt(ms) { const m = new Date(ms + 7*3600000).getUTCMonth()+1; return m>=2&&m<=4?'spring':m<=8&&m>=5?'summer':m>=9&&m<=11?'autumn':'winter'; }
export function probabilities(season, hour) {
  if (!SEASONS[season] || !Number.isFinite(hour)) throw new RangeError('Invalid season/hour');
  hour = ((hour%24)+24)%24;
  const h = HOURS[hour<5?0:hour<9?1:hour<15?2:hour<19?3:4];
  const w = SEASONS[season].map((v,i)=>v*h[i]), sum=w.reduce((a,b)=>a+b,0);
  return w.map(v=>v/sum);
}
function random(seed, n, lane) { let x = (seed ^ Math.imul(n+1,0x9e3779b1) ^ Math.imul(lane+1,0x85ebca6b))>>>0; x ^= x>>>16; x=Math.imul(x,0x7feb352d); x^=x>>>15; x=Math.imul(x,0x846ca68b); return ((x^(x>>>16))>>>0)/4294967296; }
const mix = (a,b,t)=>a+(b-a)*t;
const wetAt = (w,target,age)=>mix(w,target,1-Math.exp(-age/(target>w?20000:90000)));
// The display clock is a local preference. Online weather always uses one
// server-time policy, even when a player selects the accelerated day/night view.
export function weatherScheduleOptions(online, displayMode, clock, gameClock = loadedGameClock()) {
  if (displayMode === 'pho') return clock ? {dayEpoch:clock.dayEpoch,dayLength:clock.dayLength,timeMode:'pho',gameClock} : {timeMode:'pho',gameClock};
  const timeMode=online?'vietnam':displayMode;
  return clock?{dayEpoch:clock.dayEpoch,dayLength:clock.dayLength,timeMode}:{timeMode};
}
export function createWeatherSchedule({ seed=WEATHER_SEED, epoch=WEATHER_EPOCH, dayEpoch=WEATHER_EPOCH, dayLength=1440, timeMode='fast', gameClock }={}) {
  if (![seed,epoch,dayEpoch,dayLength].every(Number.isFinite)||dayLength<=0) throw new RangeError('Invalid weather clock');
  if (timeMode === 'pho' && (!gameClock || !['gameHourFloat','gameTime','realMsUntilGameHour'].every(key=>typeof gameClock[key]==='function') || !Number.isFinite(gameClock.GAME_DAY_S) || gameClock.GAME_DAY_S<=0)) throw new RangeError('Invalid weather clock');
  const events=[];
  function hourAt(ms) { return timeMode === 'pho' ? gameClock.gameHourFloat(ms) : timeMode === 'vietnam' ? vnHour(ms) : dayTAt(ms,dayEpoch,dayLength)*24; }
  function extend(ms, limit=Infinity) {
    let last=events[events.length-1];
    while ((!last || last.end<=ms) && limit-- > 0) {
      const n=last?last.revision+1:0, start=last?last.end:epoch, season=seasonAt(start);
      const p=probabilities(season,hourAt(start)); let r=random(seed,n,0), i=0;
      for (;i<8&&r>=p[i];i++) r-=p[i];
      // At most one extension: a repeated state is reselected on the next hold.
      if (last && last.i===i && last.extended) { i=(i+1)%9; while (!p[i]) i=(i+1)%9; }
      const [lo,hi]=HOLDS[i], end=start+(lo+(hi-lo)*random(seed,n,1))*60000;
      const prev=last?last.i:0, from=last?[...last.to]:[...PRESETS.clear];
      if(last && last.i===6) from[3]*=1-smooth((start-last.fogNine)/45000);
      const wet=last?wetAt(last.wet,last.wetTarget,last.end-last.start):0;
      last={ fromState:STATES[prev], wetTarget:i===3?.85:i===8?.15:PRESETS[STATES[i]][1], revision:n, i, state:STATES[i], season, start, end, from, to:PRESETS[STATES[i]], wet,
        fogNine:timeMode==='pho'?start+gameClock.realMsUntilGameHour(start,9):start+((9-hourAt(start)+24)%24)/24*(timeMode==='vietnam'?86400:dayLength)*1000, bridge:prev!==i&&!LINKS[prev].includes(i), extended:!!last&&last.i===i };
      events.push(last);
      // Retain recent history only; old QA seeks replay from the fixed epoch.
      // Revision, PRNG and analytic wetness never depend on cache length.
      if(events.length>512)events.splice(0,256);
    }
  }
  return { events, hourAt,
    // Chunk replay when a new server day epoch arrives during play.
    prepare(ms) { extend(ms, 1500); return events[events.length-1].end>ms; },
    sample(ms) {
    if (!Number.isFinite(ms)||ms<epoch) throw new RangeError('Weather time predates epoch');
    if(events.length && ms<events[0].start)events.length=0;
    extend(ms); let lo=0,hi=events.length-1;
    while(lo<hi) { const m=(lo+hi+1)>>1; if(events[m].start<=ms)lo=m;else hi=m-1; }
    const e=events[lo], age=ms-e.start;
    const vals=e.to.map((v,i)=> {
      if(i===1) return mix(e.from[i],v,smooth((age-(e.bridge?45000:0))/10000));
      if(e.bridge && age<45000) return mix(e.from[i],PRESETS.overcast[i],smooth(age/45000));
      return mix(e.bridge?PRESETS.overcast[i]:e.from[i],v,smooth((age-(e.bridge?45000:0))/(e.bridge?45000:60000)));
    });
    // Fog dissipates over 45 real seconds after game 09:00, even within a hold.
    const hour=hourAt(ms);
    if(e.i===6) vals[3]*=1-smooth((ms-e.fogNine)/45000);
    return { version:WEATHER_VERSION, seed, revision:e.revision, state:e.state, season:e.season,
      from:e.fromState, transitionStart:e.start, transitionEnd:e.start+(e.bridge?90000:60000), holdUntil:e.end,
      cloud:vals[0], precipitation:vals[1], humidity:vals[2], fog:vals[3], wind:vals[4], windVector:{x:vals[4],z:vals[4]*.3},
      temperatureBand:e.i===7?'cold':e.i===8?'hot':'mild', label:weatherLabel(e.state,hour), wetness:wetAt(e.wet,e.wetTarget,age), hour };
  }};
}

// Shared uniform, consumed by roadtex without importing the renderer/controller.
export const WEATHER_WET_U = { value: 0 };

// Shared wet-surface shader inputs; typed arrays keep this module renderer independent.
export const WEATHER_SURFACE_U = { env:{value:null}, time:{value:0}, rain:{value:0}, night:{value:0}, lamps:{value:new Float32Array(16)} };
