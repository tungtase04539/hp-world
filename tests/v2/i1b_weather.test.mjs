import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createI1JobWeather} from '../../server/src/game/v2/integration/weather.js';
import {createWeatherSchedule,weatherScheduleOptions} from '../../js/weather.js';
import * as clock from '../../js/shared/v2/clock.js';
import {jobWeather} from '../../js/shared/v2/jobs/weather_ctx.js';
import {spawnSync} from 'node:child_process';
const at=Date.parse('2026-11-07T08:00:00Z');
test('I1b weather is one G1 value for client, jobs, Sổ and life2 at boundaries',async()=>{
 const client=createWeatherSchedule(weatherScheduleOptions(true,'pho',null,clock));
 const so=createWeatherSchedule({timeMode:'pho',gameClock:clock}),life=createWeatherSchedule({timeMode:'pho',gameClock:clock});
 const source=await createI1JobWeather({now:()=>at});
 const samples=[at,at-1,Date.parse('2026-11-07T17:00:00Z')-1,Date.parse('2026-11-07T17:00:00Z'),clock.V2_CLOCK_EPOCH_MS+clock.GAME_DAY_S*1000-1,clock.V2_CLOCK_EPOCH_MS+clock.GAME_DAY_S*1000];
 for(let i=0;i<48;i++)samples.push(at+i*5*60000);
 const states=new Set();
 for(const t of samples){const s=client.sample(t);states.add(s.state);assert.deepEqual(so.sample(t),s);assert.deepEqual(life.sample(t),s);assert.deepEqual(source.weatherOf(t),jobWeather(s));assert.strictEqual(source.weatherOf(t),source.weatherOf(t));}
 assert.ok(states.has('clear'));assert.ok([...states].some(s=>jobWeather({state:s}).rain));
 assert.equal(source.diagnostics.bound,true);
});
test('I1b invalid/mismatched/failed weather stays dry and records fallback',async()=>{
 for(const opts of [{loadWeather:async()=>{throw Error('missing');}},
  {loadWeather:async()=>({weatherScheduleOptions,createWeatherSchedule:()=>({sample:t=>({state:'clear',transitionStart:t-1000,holdUntil:t-1})})})},
  {samplers:{client:()=>null}},{samplers:{so:()=>{throw Error('bad');}}},{samplers:{life2:()=>({state:'invalid'})}}]){
  const source=await createI1JobWeather({now:()=>at,...opts});assert.deepEqual(source.weatherOf(at),jobWeather(null));assert.ok(source.diagnostics.fallbacks.length);
 }
 const source=await createI1JobWeather({now:()=>at});assert.deepEqual(source.weatherOf(NaN),jobWeather(null));
});
test('I1b street events use trusted position and actual zone table',async()=>{
 const read=n=>JSON.parse(fs.readFileSync(new URL('../../content/v2/'+n+'.json',import.meta.url)));
 const tables=Object.fromEntries(['events','transit_geo','world_v2'].map(n=>[n,read(n)]));
 const source=await createI1JobWeather({now:()=>at,tables});
 assert.deepEqual(Object.keys(source.context('account',{position:{x:0,z:0}})).sort(),['streetEvents','weather']);
 assert.ok(Array.isArray(source.context('account',{position:{x:0,z:0}}).streetEvents));assert.deepEqual(source.context('account',{}).streetEvents,[]);
});
test('I1b captures the real read-only api/so and api/life2 samplers without editing their producers',t=>{
 const code=`
 import assert from 'node:assert/strict';
 import {registerHooks} from 'node:module';
 globalThis.i1Captured={};
 // Instrument the constructor boundary only; both real factories and the
 // producer registration callbacks execute their original implementation.
 const hooks=registerHooks({load(url,context,next){
  const result=next(url,context);
  const name=url.endsWith('/server/src/game/so.js')?'So':url.endsWith('/server/src/game/life2.js')?'Life2':null;
  if(!name)return result;
  const original=String(result.source).replace('export function create'+name+'(', 'function realCreate'+name+'(');
  return {...result,source:original+'\\nexport function create'+name+'(options){ globalThis.i1Captured.'+name+'=options.weather;return realCreate'+name+'(options); }'};
 }});
 const {createServices}=await import('./server/src/app.js');
 const {createV2Bus}=await import('./server/src/game/v2/bus.js');
 const {register:so}=await import('./server/src/api/so.js');
 const {register:life2}=await import('./server/src/api/life2.js');
 const {createI1JobWeather}=await import('./server/src/game/v2/integration/weather.js');
 let at=${at};const bus=createV2Bus(),app={...createServices(),db:{},config:{},nowMs:()=>at,onStop(){},http:{get(){},post(){},delete(){}}};
 app.provide('v2bus',bus);so(app,{enabled:true,bus});life2(app);
 const source=await createI1JobWeather({now:()=>at,samplers:{so:t=>{at=t;return i1Captured.So();},life2:t=>{at=t;return i1Captured.Life2();}}});
 assert.equal(source.diagnostics.bound,true,JSON.stringify(source.diagnostics.fallbacks));
 const samples=source.diagnostics.samples;assert.ok(samples.some(s=>s.state==='clear'));assert.ok(samples.some(s=>['drizzle','showers','thunderstorm'].includes(s.state)));
 for(const row of samples)assert.equal(row.so,row.life2);
 console.log(JSON.stringify(samples));source.dispose();hooks.deregister();
 `;
 const result=spawnSync(process.execPath,['--input-type=module','-e',code],{cwd:new URL('../../',import.meta.url),encoding:'utf8',timeout:30000});
 assert.equal(result.status,0,result.stderr);t.diagnostic('actual G1/client/so/life2 samples: '+result.stdout.trim());
});
test('I1b concurrent requests retain the same W across awaits and schedule boundaries',async()=>{
 let time=at;const source=await createI1JobWeather({now:()=>time});
 const samples=source.diagnostics.samples,dry=samples.find(s=>s.state==='clear'),rain=samples.find(s=>jobWeather({state:s.state}).rain);
 assert.ok(dry&&rain);let release;const barrier=new Promise(resolve=>release=resolve);let wetValue,dryValue;
 time=rain.at;const a=source.runContext(async()=>{wetValue=source.weatherOf();await barrier;assert.strictEqual(source.weatherOf(dry.at),wetValue);});
 time=dry.at;const b=source.runContext(async()=>{dryValue=source.weatherOf();await barrier;assert.strictEqual(source.weatherOf(rain.at),dryValue);});
 release();await Promise.all([a,b]);assert.equal(wetValue.rain,true);assert.equal(dryValue.rain,false);source.dispose();
});
