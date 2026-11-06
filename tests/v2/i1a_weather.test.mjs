import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {jobWeather} from '../../js/shared/v2/jobs/weather_ctx.js';
import {shiftModifiers} from '../../js/shared/v2/jobs/rank.js';
import {shiftPay} from '../../js/shared/v2/econ.js';
import {eventModifiers} from '../../js/shared/v2/events.js';
import {loadTables} from './harness.mjs';
const tables={...loadTables(),events:JSON.parse(fs.readFileSync(new URL('../../content/v2/events.json',import.meta.url)))};
test('I1a jobWeather maps the schedule only, freezes data, and never invents wind',()=>{
 const keys={clear:null,cloudy:null,overcast:null,drizzle:'drizzle',showers:'rain',thunderstorm:'rain',fog:'fog',cold:'cold',humid:'heat'};
 for(const [kind,key] of Object.entries(keys)){
  const input={kind},before=structuredClone(input),result=jobWeather(input);
  assert.deepEqual(result,{kind,rain:['drizzle','showers','thunderstorm'].includes(kind),key});
  assert.ok(Object.isFrozen(result));assert.deepEqual(input,before);
 }
 for(const value of [undefined,null,{},'rain',{kind:'wind'},{kind:4}])assert.deepEqual(jobWeather(value),{kind:null,rain:false,key:null});
 assert.deepEqual(jobWeather({state:'showers'}),{kind:'showers',rain:true,key:'rain'});
 assert.ok(Object.isFrozen(jobWeather));
});
test('I1a old string modifiers match the BASE formula, object keys and street events share shiftPay cap',()=>{
 for(const row of tables.jobs.rows)for(const gameHour of [0,5.99,6,12,17,21.99,22,23.99])for(const weather of [undefined,'rain','wind','fog','cold','heat','drizzle','unknown']){
  const inside=([a,b])=>a<b?gameHour>=a&&gameHour<b:gameHour>=a||gameHour<b;
  const expected=[];if(row.peakHours.some(inside))expected.push(row.peakBonus);if(inside([22,6]))expected.push(tables.economy.nightBonus);
  if(typeof weather==='string'&&Object.hasOwn(row.weatherModifiers,weather))expected.push(row.weatherModifiers[weather]);
  assert.deepEqual(shiftModifiers(tables,{jobId:row.id,gameHour,weather}),expected);
  assert.deepEqual(shiftModifiers(tables,{jobId:row.id,gameHour,weather:{key:weather}}),expected);
 }
 const combined=structuredClone(tables);
 const row=combined.jobs.rows.find(r=>Object.keys(r.weatherModifiers).length&&combined.events.rows.some(e=>e.jobModifiers.some(m=>m.jobId===r.id)));
 // Exercise simultaneous peak/night composition; authored peak rates stay
 // unchanged and only this test fixture's peak interval moves to night.
 row.peakHours=[[22,24]];
 const event=combined.events.rows.find(e=>e.jobModifiers.some(m=>m.jobId===row.id));
 const occurrences=[{id:'i1a.event',type:event.id}],weather=Object.keys(row.weatherModifiers)[0],gameHour=23;
 const modifiers=shiftModifiers(combined,{jobId:row.id,gameHour,weather:{key:weather},streetEvents:occurrences});
 assert.deepEqual(modifiers,[row.peakBonus,tables.economy.nightBonus,row.weatherModifiers[weather],...eventModifiers(tables.events,occurrences,row.id)]);
 const input={rank:'chu',seconds:600,quality:1,earnedToday:0,dailyCap:1500000,minutesWorkedToday:0,groupRealPlayers:1};
 assert.ok(modifiers.reduce((sum,n)=>sum+n,0)>.35);
 assert.equal(shiftPay(tables.economy,{...input,modifiers}),shiftPay(tables.economy,{...input,modifiers:[.35]}));
});
