import test from 'node:test';
import assert from 'node:assert/strict';
import {createJobHost, settle} from '../../js/shared/v2/jobs/host.js';
import {normalizeLog, eventsHash, within, ratio, meanAbsDev} from '../../js/shared/v2/jobs/score_util.js';
import {jobRankState, shiftModifiers, shiftWindowOpen, jobOfferable} from '../../js/shared/v2/jobs/rank.js';
import {shiftPay, dailyCap, jobXp} from '../../js/shared/v2/econ.js';
import {effects} from '../../js/shared/v2/needs.js';
import {loadTables} from './harness.mjs';
import {verifyTask} from '../../server/src/game/jobs4/verify.js';
import {dummyPlugin, goodEvents} from './fixtures/dummy_plugin.mjs';
const tables = loadTables(), host = createJobHost({tables, plugins: [dummyPlugin]});
const offer = host.makeOffer({jobId: dummyPlugin.id, seed: 42, rank: 'hoc_viec'});
const input = {jobId: dummyPlugin.id, task: offer.task, events: goodEvents(offer.task), elapsedS: 240};
test('G2 host runs the unchanged G0 plugin and deterministic server/client paths', () => {
  const first = host.evaluate(input), next = createJobHost({tables, plugins: {dummy: dummyPlugin}}).evaluate(structuredClone(input));
  assert.deepEqual(first, next);
  assert.deepEqual(verifyTask(host,tables,{job_id:input.jobId,task:input.task,accepted_at:new Date(0),min_duration_s:240},input.events,{jobIdleMs:0},240000).evaluation,first);
  assert.ok(host.makeOffer({jobId:dummyPlugin.id,seed:42,rank:'hoc_viec',ctx:{questSupported:()=>true,perform:async()=>null}}).task); assert.equal(first.valid, true); assert.equal(first.quality, 1.25);
  assert.equal(first.verifiedMinutes, 4); assert.ok(Object.isFrozen(first));
  const withNeeds = host.evaluate({...input, ctx: {stats: {hunger: 0, energy: 0}, effects: effects({hunger: 0, energy: 0})}});
  assert.deepEqual(withNeeds, first);
  assert.deepEqual(settle(tables, {evaluation: first, rank: 'hoc_viec', jobId: dummyPlugin.id}), settle(tables, {evaluation: withNeeds, rank: 'hoc_viec', jobId: dummyPlugin.id}));
});
test('G0 generic checks reject reactions, zero jitter, bad order, future time, invalid plugins', () => {
  const fast = goodEvents(offer.task); fast[1].reactionMs = 119;
  assert.ok(host.evaluate({...input, events: fast}).flags.includes('reaction'));
  const even = goodEvents(offer.task).map((e, i) => ({...e, atMs: i * 60000}));
  assert.ok(host.evaluate({...input, events: even}).flags.includes('zero_jitter'));
  assert.equal(host.evaluate({...input, elapsedS: 239}).valid, false);
  assert.equal(host.evaluate({...input, events: input.events.toReversed()}).valid, false);
  assert.ok(host.evaluate({...input, afkMs: tables.economy.afkMs}).flags.includes('afk'));
  assert.throws(() => createJobHost({tables, plugins: [{}]}), /invalid_plugin/);
  const long = [...input.events, {...input.events.at(-1), atMs: 480000}];
  assert.equal(host.evaluate({...input, events: long, elapsedS: 500}).verifiedMinutes, 8);
  const boundedTask = {...offer.task, maxDurationMs: 360000};
  assert.equal(host.evaluate({...input,task:boundedTask,elapsedS:450}).verifiedMinutes,6);
  assert.equal(verifyTask(host,tables,{job_id:input.jobId,task:boundedTask,accepted_at:new Date(0),min_duration_s:240},input.events,{},450000).evaluation.verifiedMinutes,6);
  assert.equal(host.evaluate({...input, elapsedS: 550}).valid, false, 'idle tail is evidence too');
});
test('normalization bounds original UTF-8 bytes, sorts, preserves envelope, drops extra keys', () => {
  const e = {atMs: 20, reactionMs: 150, kind: 'hit', payload: {x: 2}, bogus: 9};
  assert.deepEqual(normalizeLog([e, {...e, atMs: 10}]), [10,20].map(atMs => ({atMs, reactionMs: 150, kind: 'hit', payload: {x: 2}})));
  for (const bad of [[e,e], [{...e,atMs:NaN}], [{...e,payload:{x:Infinity}}], [{...e,payload:{x:'ế'.repeat(100)}}]]) assert.equal(normalizeLog(bad).ok, false);
  assert.equal(normalizeLog([e], {maxEvents: 0}).ok, false);
  assert.equal(normalizeLog(Array.from({length:2001},(_,i)=>({...e,atMs:i}))).ok, false);
  assert.equal(eventsHash([{a:1,b:2}]), eventsHash([{b:2,a:1}]));
  assert.notEqual(eventsHash([{a:1}]), eventsHash([{a:2}]));
  assert.equal(within(2,1,3),true); assert.equal(ratio(2,0),0); assert.equal(meanAbsDev([1,3]),1);
});
test('rank thresholds, musician cap, sea gate, night shift and additive modifiers use G0 data', () => {
  assert.equal(jobRankState(tables,{jobId:'giao_hang',xp:2300}).level,6);
  assert.equal(jobRankState(tables,{jobId:'nghe_si',xp:10500,hasVenue:true}).rank,'tho');
  assert.equal(jobRankState(tables,{jobId:'giao_hang',xp:10500,hasVenue:true}).rank,'chu');
  assert.equal(jobOfferable(tables,{jobId:'ngu_dan_bien'}),false);
  assert.equal(jobOfferable(tables,{jobId:'ngu_dan_bien',flags:{seaOpen:true}}),true);
  for(const gameHour of [0,5.99,22,23.99]) {assert.equal(shiftWindowOpen(tables,{jobId:'lai_cau',rank:'hoc_viec',gameHour}),false);assert.equal(shiftWindowOpen(tables,{jobId:'lai_cau',rank:'tho',gameHour}),true);}
  for(const gameHour of [6,14,21.99]) assert.equal(shiftWindowOpen(tables,{jobId:'lai_cau',rank:'hoc_viec',gameHour}),true);
  const modifiers=shiftModifiers(tables,{jobId:'hoa_tieu',gameHour:23,weather:'fog'});
  assert.deepEqual(modifiers,[tables.economy.nightBonus,.25]);
  const args={rank:'hoc_viec',seconds:240,dailyCap:dailyCap(tables.economy,0)};
  assert.equal(shiftPay(tables.economy,{...args,modifiers}),shiftPay(tables.economy,{...args,modifiers:[tables.economy.modifierCap]}));
});
test('u18 XP only, boundary split, data rates flow through settle and role shares', () => {
  const args={evaluation:host.evaluate(input),rank:'hoc_viec',jobId:dummyPlugin.id,playedMinutesToday:0};
  const adult=settle(tables,args),minor=settle(tables,{...args,isMinor:true});
  assert.equal(minor.money,adult.money);assert.equal(minor.jobXp,Math.floor(4*1.25*2.5*1.5));assert.equal(minor.u18Active,true);
  assert.equal(settle(tables,{...args,isMinor:true,playedMinutesToday:30}).jobXp,adult.jobXp);
  const twice=structuredClone(tables); for(const k of Object.keys(twice.economy.rates))twice.economy.rates[k]*=2;
  assert.equal(settle(twice,args).money,adult.money*2);
  assert.equal(settle(tables,{...args,roleShare:2}).money,adult.money*2);
  assert.equal(settle(tables,{...args,evaluation:{...args.evaluation,valid:false}}).jobXp,0);
});
test('host preserves plugin refusal and always returns an invalid evaluation for a broken scorer', () => {
  const declined = createJobHost({tables, plugins: [{...dummyPlugin, makeTask: () => ({ok:false,code:'vehicle_required'}), minDurationS: () => 0}]});
  assert.deepEqual(declined.makeOffer({jobId:dummyPlugin.id,seed:1,rank:'hoc_viec'}), {ok:false,code:'vehicle_required'});
  const broken = createJobHost({tables, plugins: [{...dummyPlugin,minDurationS:()=>{throw Error('bad task');}}]});
  const result = broken.evaluate(input);
  assert.equal(result.valid,false);assert.equal(result.quality,0);assert.equal(result.verifiedMinutes,0);
});
test('verified XP intervals split at VN midnight and retain fractional server duration',()=>{
 const fromMs=Date.parse('2026-11-06T16:58:00Z'),evaluation=host.evaluate(input);
 const result=settle(tables,{evaluation,jobId:dummyPlugin.id,rank:'hoc_viec',isMinor:true,playedMinutesToday:58,fromMs,toMs:fromMs+240000});
 const expected=Math.floor(jobXp(tables.economy,{minutes:2,quality:evaluation.quality,u18Minute:58})+jobXp(tables.economy,{minutes:2,quality:evaluation.quality,u18Minute:0}));
 assert.equal(result.jobXp,expected);assert.equal(result.u18Active,true);
 const fractional=settle(tables,{evaluation:{...evaluation,verifiedMinutes:241.001/60},jobId:dummyPlugin.id,rank:'hoc_viec',isMinor:true,playedMinutesToday:0,fromMs:0,toMs:241001});
 assert.ok(fractional.money>0);assert.ok(fractional.jobXp>0);
});
