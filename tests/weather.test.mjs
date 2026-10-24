import test from 'node:test';
import assert from 'node:assert/strict';
import { STATES, SEASONS, HOLDS, probabilities, seasonAt, WEATHER_EPOCH as E, createWeatherSchedule } from '../js/weather.js';
import { ClockSync, dayTAt } from '../js/shared/clock.js';
import { weatherSky } from '../js/skymodel.js';
import { weatherGrip } from '../js/weather.js';
import { gripMul } from '../js/vehfeel.js';
test('opt-in grip preserves the F5 values through the existing vehicle adapter',()=>{
  for(const [rain,expected] of [[0,1],[.28,.9],[.85,.8],[1,.8]]){
    assert.ok(Math.abs(weatherGrip(rain)-expected)<1e-12);
    assert.ok(Math.abs(gripMul((1-weatherGrip(rain))/.25,'moto')-expected)<1e-12);
  }
  assert.ok(Math.abs(weatherGrip(.60001)-weatherGrip(.59999))<.001);
  assert.equal(weatherGrip(NaN),1);
});
test('different client clocks converge through the existing server clock channel',()=>{
  const a=new ClockSync(),b=new ClockSync();
  a.addSample(1000,E+3000,1150);b.addSample(900000,E+3000,900150);
  const ta=a.serverNow(1150),tb=b.serverNow(900150);
  assert.ok(Math.abs(ta-tb)<=250);
  assert.deepEqual(createWeatherSchedule().sample(ta),createWeatherSchedule().sample(tb));
  assert.deepEqual(weatherSky(.4),{sun:1,saturation:1});
  const epoch=E+345678,s=createWeatherSchedule({dayEpoch:epoch});
  assert.equal(s.hourAt(epoch),9,'reuse the world clock 09:00 start offset');
  for(const t of [E,E+1234567,E+9876543])assert.equal(s.hourAt(t),dayTAt(t,epoch,1440)*24);
});
test('A1 seasonal totals and normalized hourly probabilities',()=>{
  assert.equal(STATES.length,9);
  for(const [season,weights] of Object.entries(SEASONS)){
    assert.equal(weights.reduce((a,b)=>a+b),100);
    for(let hour=0;hour<24;hour+=.5){const p=probabilities(season,hour);assert.ok(Math.abs(p.reduce((a,b)=>a+b)-1)<1e-12);assert.ok(p.every(v=>v>=0));if(hour>=9&&hour<19)assert.equal(p[6],0);}
  }
  const p=probabilities('summer',16).map(v=>+(v*100).toFixed(2));
  assert.deepEqual(p,[19.97,11.98,6.39,0,31.95,17.25,0,0,12.46]);
  assert.equal(seasonAt(Date.UTC(2026,0,31,17)),'spring');
  assert.equal(seasonAt(Date.UTC(2026,11,1)),'winter');
});
test('late join, reload, rewind and differing local clocks reproduce every parameter',()=>{
  const a=createWeatherSchedule(), b=createWeatherSchedule();
  for(let t=E;t<E+86400000;t+=31781)a.sample(t);
  for(const t of [E+86400000,E+1234567,E+7e6,E])assert.deepEqual(a.sample(t),b.sample(t));
  assert.notDeepEqual(a.sample(E+1e6),createWeatherSchedule({seed:4}).sample(E+1e6));
});
test('holds bounded, finite transitions, and no repeated indefinite extension',()=>{
  const s=createWeatherSchedule();s.sample(E+86400000);
  for(const [n,e] of s.events.entries()){
    assert.ok(e.end-e.start>=HOLDS[e.i][0]*60000&&e.end-e.start<=HOLDS[e.i][1]*60000);
    if(n>1)assert.ok(!(e.i===s.events[n-1].i&&e.i===s.events[n-2].i));
    for(const t of [e.start,e.start+10000,e.start+45000,e.start+90000]){
      const w=s.sample(t);for(const k of ['cloud','precipitation','fog','wetness','wind'])assert.ok(w[k]>=0&&w[k]<=1,`${k}=${w[k]}`);
    }
    if(n){const a=s.sample(e.start-.01),b=s.sample(e.start);for(const k of ['cloud','precipitation','fog','wetness','wind'])assert.ok(Math.abs(a[k]-b[k])<.001,`${k} discontinuous at ${n}: ${a[k]} / ${b[k]}`);}
  }
});
test('invalid clock and input fail explicitly',()=>{
  assert.throws(()=>createWeatherSchedule({dayLength:0}),RangeError);
  assert.throws(()=>createWeatherSchedule().sample(NaN),RangeError);
  assert.throws(()=>probabilities('wrong',8),RangeError);
});
test('chunked reconnect replay equals a fresh late join',()=>{
  const t=Date.UTC(2026,9,24),a=createWeatherSchedule({dayEpoch:E+100000}),b=createWeatherSchedule({dayEpoch:E+100000});
  let slices=0;while(!a.prepare(t))slices++;
  assert.ok(slices>1);
  assert.deepEqual(a.sample(t),b.sample(t));
  assert.ok(a.events.length<=512,'history cache is bounded');
  assert.deepEqual(a.sample(E+600000),createWeatherSchedule({dayEpoch:E+100000}).sample(E+600000));
  assert.deepEqual(a.sample(t),b.sample(t),'eviction and old seek preserve revision/parameters');
});

test('A4 thick cover hides direct sun while clear remains neutral',()=>{
  assert.ok(weatherSky(.9).sun<.01);
  assert.equal(weatherSky(1).sun,0);
  let prev=1;for(let c=.4;c<=1;c+=.01){const w=weatherSky(c);assert.ok(w.sun<=prev&&w.sun>=0);prev=w.sun;}
});
