import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { rollCatches } from '../../js/shared/v2/jobs/service/fish_catch.js';
import { fisherPlugin } from '../../js/shared/v2/jobs/service/fishing.js';
import { SERVICE_DESIGN, RIVER_FISH } from '../../js/shared/v2/jobs/service/design.js';
import { serviceRandom } from '../../js/shared/v2/jobs/service/common.js';
import { GAME_DAY_S,V2_CLOCK_EPOCH_MS } from '../../js/shared/v2/clock.js';
const f=JSON.parse(fs.readFileSync(new URL('./fixtures/g6e_contexts.json',import.meta.url)));
const make=(spot='river',h=10,seed=1,design=SERVICE_DESIGN,weather=f.weather)=>fisherPlugin.makeTask(seed,'tho',{position:f.spots[spot],now:Math.round(V2_CLOCK_EPOCH_MS+h/24*GAME_DAY_S*1000),weather,design});

test('G6e deterministic catch records preserve id/soId/order/integer grams, no client or global inputs',()=>{
  const task=make(),snapshot=structuredClone(task),a=rollCatches({task,quality:1.25});
  assert.ok(Array.isArray(a));assert.ok(Object.isFrozen(a));assert.deepEqual(a,rollCatches({task:structuredClone(task),quality:1.25,events:[{speciesId:'fake'}],random:()=>0,caughtAt:999}));assert.deepEqual(task,snapshot);
  for(const [idx,c] of a.entries()) {const row=RIVER_FISH.find(r=>r.id===c.speciesId);assert.ok(row);assert.deepEqual(Object.keys(c).sort(),['idx','rare','soId','speciesId','weightG']);assert.equal(c.idx,idx);assert.equal(c.soId,row.soId);assert.equal(c.rare,row.rare);assert.ok(Number.isInteger(c.weightG)&&c.weightG>=row.weightG[0]&&c.weightG<=row.weightG[1]);}
});

test('G6e quality bands and job peakHours are independent half-open windows',()=>{
  const jobs=JSON.parse(fs.readFileSync(new URL('../../content/v2/jobs.json',import.meta.url))),job=jobs.rows.find(r=>r.id==='ngu_dan_song');
  for(const h of [0,3.99,4,5.99,6,6.999,7,10.999,11,13.999,14,16.999,17,17.999,18,21.999,22,23.99]) for(const [q,n] of f.qualityCases){
    const t=make('river',h);assert.deepEqual(t.catchPolicy.peakHours,job.peakHours);
    const extra=job.peakHours.some(([start,end])=>t.offer.gameHour>=start&&t.offer.gameHour<end)?1:0;
    assert.equal(rollCatches({task:t,quality:q}).length,n+extra,`${h}/${q}`);
  }
});

test('G6e all sixteen eligible IDs and only four designated rares appear across fixed seeds and spot pools',()=>{
  const seen=new Set(),rares=new Set();
  for(const spot of ['lake','tam_bac','cam','river']){
    const base=make(spot,10);const eligible=new Set(base.catchPool.map(r=>r.id));
    for(let seed=0;seed<900;seed++){
      const t={...base,seed},catches=rollCatches({task:t,quality:1.25});assert.ok(Array.isArray(catches));assert.ok(catches.filter(c=>c.rare).length<=1);
      for(const c of catches){assert.ok(eligible.has(c.speciesId));seen.add(c.speciesId);if(c.rare)rares.add(c.speciesId);const row=RIVER_FISH.find(r=>r.id===c.speciesId);assert.ok(c.weightG>=row.weightG[0]&&c.weightG<=row.weightG[1]);}
    }
  }
  assert.deepEqual([...seen].sort(),RIVER_FISH.map(r=>r.id).sort());assert.deepEqual([...rares].sort(),f.rares);
});

test('G6e catches use stored seed LCG, squared weight curve and remove all rare weight after first rare',()=>{
  const d=structuredClone(SERVICE_DESIGN);d.catchModel.rare=1e9;
  const t=make('river',12,99,d),c=rollCatches({task:t,quality:1.25});assert.equal(c[0].rare,true);assert.ok(c.slice(1).every(r=>!r.rare));
  const single=structuredClone(make('lake',0,17));single.catchPolicy.countBands=[{below:null,count:1}];
  const r=serviceRandom(`${single.seed}:fishing:catches`),pick=r(),u=r();
  const pool=single.catchPool,total=pool.reduce((s,row)=>s+(row.rare?single.catchPolicy.rare:single.catchPolicy.common),0);
  let n=pick*total,chosen=pool.at(-1);for(const row of pool){n-=row.rare?single.catchPolicy.rare:single.catchPolicy.common;if(n<0){chosen=row;break;}}
  const out=rollCatches({task:single,quality:1});assert.equal(out[0].speciesId,chosen.id);assert.equal(out[0].weightG,Math.round(chosen.weightG[0]+(chosen.weightG[1]-chosen.weightG[0])*u*u));
});

test('G6e cloned proposals affect count/weights/weather/periods once per category, stored task wins',()=>{
  const d=structuredClone(SERVICE_DESIGN);d.catchModel.countBands=[{below:null,count:2}];d.catchModel.dawnDuskExtra=2;d.catchModel.bestPeriodMultiplier=7;d.catchModel.bestWeatherMultiplier=9;
  const t=make('river',6.5,'proposal',d);assert.equal(rollCatches({task:t,quality:1.25}).length,4);
  const source=make('river',10,'proposal');const duplicate=structuredClone(source);
  for(const row of duplicate.catchPool){row.catchRules.bestPeriods.push(...row.catchRules.bestPeriods);row.catchRules.bestWeather.push(...row.catchRules.bestWeather);}
  assert.deepEqual(rollCatches({task:duplicate,quality:1.25}),rollCatches({task:source,quality:1.25}));
  const both=structuredClone(source);for(const row of both.catchPool){row.catchRules.bestWeather=['mua','gio'];row.catchRules.bestPeriods=['sang','overlap'];}both.catchPolicy.periodHours.overlap=[7,11];both.offer.weather={state:'drizzle',wind:.8};
  const once=structuredClone(both);for(const row of once.catchPool){row.catchRules.bestWeather=['mua'];row.catchRules.bestPeriods=['sang'];}
  assert.deepEqual(rollCatches({task:both,quality:1.25}),rollCatches({task:once,quality:1.25}));
  const altered=structuredClone(source);altered.catchPolicy.common=100;altered.catchPolicy.rare=1e6;
  assert.notDeepEqual(rollCatches({task:altered,quality:1.25}),rollCatches({task:source,quality:1.25}));
});

test('G6e rejects invalid quality0/nonfinite/out-of-policy and malformed pools, never awards a fallback',()=>{
  const task=make();for(const quality of [0,-1,.7999,1.25001,NaN,Infinity,null,'1',{}, {quality:1.25,valid:false}]) assert.equal(rollCatches({task,quality}).code,'invalid_quality');
  for(const change of [t=>t.catchPool=[],t=>t.catchPool.push(t.catchPool[0]),t=>t.catchPool[0].id='sea_01',t=>t.catchPool[0].soId='fake',t=>t.catchPool[0].weightG=[NaN,5],t=>t.catchPool[0].weightG=[500,10],t=>t.catchPool[0].rare=!t.catchPool[0].rare,t=>t.catchPool[0].catchRules.water='sea',t=>t.spot.kind='lake',t=>t.catchPolicy.common=-1,t=>t.catchPolicy.maxRare=2,t=>t.offer.gameHour=NaN,t=>t.offer.weather.wind=Infinity]){
    const t=structuredClone(task);change(t);assert.equal(rollCatches({task:t,quality:1}).ok,false);
  }
});

test('G6e weather wind threshold and every period endpoint change only matching bonuses',()=>{
  let differences=0;for(let seed=0;seed<100;seed++) {
    const low=make('cam',15,seed,SERVICE_DESIGN,{state:'overcast',wind:.59999}),high=make('cam',15,seed,SERVICE_DESIGN,{state:'overcast',wind:.6});
    if(JSON.stringify(rollCatches({task:low,quality:1.25}))!==JSON.stringify(rollCatches({task:high,quality:1.25})))differences++;
  }assert.ok(differences>0);
  const data=JSON.parse(fs.readFileSync(new URL('../../content/v2/jobs_service.json',import.meta.url)));
  assert.deepEqual(make().catchPolicy.periodHours,data.proposals.periodHours.value);assert.deepEqual(make().catchPolicy.weatherMap,data.proposals.weatherMap.value);
  assert.deepEqual(make().catchPolicy.countBands,data.proposals.catchesPerShift.value);
});

test('G6e every best-period boundary is half-open and every canonical weather alias applies once',()=>{
 let observed=0;
 for(const [tag,[start,end]]of Object.entries(SERVICE_DESIGN.periodHours))for(const hour of [start-.001,start,end-.001,end]){
  if(hour<0||hour>=24)continue;
  const task=structuredClone(make('river',12,'period:'+tag));task.offer.gameHour=hour;task.catchPolicy.dawnDuskExtra=0;task.catchPolicy.bestPeriodMultiplier=100;
  for(const row of task.catchPool){row.catchRules.bestPeriods=[];row.catchRules.bestWeather=[];}task.catchPool[0].catchRules.bestPeriods=[tag];
  const expected=structuredClone(task);if(hour>=start&&hour<end)expected.catchPolicy.periodHours[tag]=[0,24];else expected.catchPool[0].catchRules.bestPeriods=[];
  assert.deepEqual(rollCatches({task,quality:1.25}),rollCatches({task:expected,quality:1.25}),`${tag}/${hour}`);
  const neutral=structuredClone(task);neutral.catchPool[0].catchRules.bestPeriods=[];if(hour>=start&&hour<end&&JSON.stringify(rollCatches({task,quality:1.25}))!==JSON.stringify(rollCatches({task:neutral,quality:1.25})))observed++;
 }
 assert.ok(observed>0);
 for(const [tag,rule]of Object.entries(SERVICE_DESIGN.weatherMap))for(const state of rule.states||[]){
  const task=structuredClone(make('river',12,'weather:'+tag));task.offer.weather={state,wind:0};task.catchPolicy.bestWeatherMultiplier=100;
  for(const row of task.catchPool){row.catchRules.bestPeriods=[];row.catchRules.bestWeather=[];}task.catchPool[0].catchRules.bestWeather=[tag];
  const alias=structuredClone(task);alias.offer.weather.state='fixture-canonical';alias.catchPolicy.weatherMap[tag]={states:['fixture-canonical']};
  assert.deepEqual(rollCatches({task,quality:1.25}),rollCatches({task:alias,quality:1.25}),tag+'/'+state);
 }
});

test('G6e a newer injected jobs peakHours changes only the stored dawn/dusk extra',()=>{
 const jobs=JSON.parse(fs.readFileSync(new URL('../../content/v2/jobs.json',import.meta.url)));jobs.rows.find(r=>r.id==='ngu_dan_song').peakHours=[[12,13]];
 for(const [hour,extra]of [[11.999,0],[12,1],[12.999,1],[13,0],[6.5,0]]){
  const task=fisherPlugin.makeTask('new-peak','tho',{position:f.spots.river,now:Math.ceil(V2_CLOCK_EPOCH_MS+hour/24*GAME_DAY_S*1000),weather:f.weather,jobsTable:jobs});
  assert.deepEqual(task.catchPolicy.peakHours,[[12,13]]);assert.deepEqual(task.catchPolicy.periodHours,SERVICE_DESIGN.periodHours);assert.equal(rollCatches({task,quality:1.25}).length,4+extra);
 }
});
