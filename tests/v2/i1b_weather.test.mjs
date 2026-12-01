import test from 'node:test';
import assert from 'node:assert/strict';
import {createI1JobWeather} from '../../server/src/game/v2/integration/weather.js';
import {jobWeather} from '../../js/shared/v2/jobs/weather_ctx.js';
import {V2_CLOCK_EPOCH_MS,GAME_DAY_S} from '../../js/shared/v2/clock.js';
import * as clock from '../../js/shared/v2/clock.js';
import {createWeatherSchedule} from '../../js/weather.js';
import {readFileSync} from 'node:fs';

test('I1b weather binds only equal server/client/so/life2 samples including clear, rain and both day boundaries',async()=>{
 const source=await createI1JobWeather();
 assert.equal(source.diagnostics().bound,true);
 const probes=source.diagnostics().samples;
 assert.ok(probes.some(p=>p.weather.rain));assert.ok(probes.some(p=>p.weather.kind==='clear'));
 assert.ok(probes.some(p=>p.reason==='game-day'));assert.ok(probes.some(p=>p.reason==='vn-day'));
 assert.ok(probes.every(p=>p.equal));
 for(const p of probes)assert.deepEqual(source.sample(p.at),p.weather);
 assert.ok(Object.isFrozen(source.sample(V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000)));
 // The private API samplers stay read-only. Pin their actual mode expressions,
 // then compare full output from those exact expressions above.
 for(const path of ['server/src/api/so.js','server/src/api/life2.js'])assert.match(readFileSync(new URL('../../'+path,import.meta.url),'utf8'),/createWeatherSchedule\(\{timeMode:'pho',gameClock\}\)/);
});
test('I1b weather import failure, disagreement, invalid and expired schedule return recorded dry fallback',async()=>{
 for(const options of [{loadWeather:async()=>{throw Error('offline');}},{clientSampler:()=>null},{life2Sampler:()=>({state:'showers'})}]){
  const source=await createI1JobWeather(options);assert.equal(source.diagnostics().bound,false);
  assert.deepEqual(source.sample(V2_CLOCK_EPOCH_MS),jobWeather(null));assert.ok(source.diagnostics().fallbacks>0);
 }
 const source=await createI1JobWeather();assert.deepEqual(source.sample(NaN),jobWeather(null));
 for(const mode of ['null','throw','stale']){
  let broken=false;const real=createWeatherSchedule({timeMode:'pho',gameClock:clock});
  const source=await createI1JobWeather({schedule:{sample(at){
   if(!broken)return real.sample(at);
   if(mode==='throw')throw Error('lost schedule');
   return mode==='null'?null:{...real.sample(at),holdUntil:at};
  }}});
  assert.equal(source.diagnostics().bound,true);broken=true;
  assert.deepEqual(source.sample(V2_CLOCK_EPOCH_MS),jobWeather(null));
  assert.equal(source.diagnostics().fallbacks,1);assert.equal(source.diagnostics().lastFallback,mode==='throw'?'sample_error':'invalid_or_stale');
 }
});
