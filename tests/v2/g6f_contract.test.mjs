import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {servicePlugins} from '../../js/shared/v2/jobs/service/index.js';
import {loadTables} from './harness.mjs';
import {createJobHost} from '../../js/shared/v2/jobs/host.js';
import {normalizeLog,logLimits} from '../../js/shared/v2/jobs/score_util.js';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
import {encodeShot} from '../../js/shared/v2/jobs/service/photo_geom.js';
import {fishingCue} from '../../js/shared/v2/jobs/service/fishing.js';

export const tables=loadTables();
export const atHour=h=>Math.ceil(V2_CLOCK_EPOCH_MS+h/24*GAME_DAY_S*1000);
export const serviceContext=(hour=10)=>({canPlay:true,age:'18+',accountCreatedAt:atHour(hour)-96*3600000,
 position:{x:-441.9,z:-58.8},weather:{state:'clear',wind:.7},now:atHour(hour),gameHour:hour,playedMinutesToday:0});

// Complete deterministic evidence fixtures. Browser acceptance separately obtains
// logs from actual controls; these fixtures exercise the real authority boundary.
export function serviceLog(t) {
 const log=[],add=(kind,payload,atMs,scheduledMs)=>log.push({atMs,reactionMs:atMs-scheduledMs,kind,payload});
 if(t.jobId==='nghe_si'){
  for(const b of t.stimuli)add('tap',{beatId:b.id,lane:b.lane},b.targetAtMs,b.scheduledMs);
  add('complete',{},t.completion.targetAtMs,t.completion.scheduledMs);
 }else if(t.jobId==='chup_anh'){
  add('pose',{i:t.brief.poseIndex},t.poseCue.targetAtMs,t.poseCue.scheduledMs);
  if(t.brief.tripod)add('tripod',{on:1},log.at(-1).atMs+450,log.at(-1).atMs+t.actionDelayMs);
  add('shot',encodeShot({version:1,capturedAtMs:1000000,width:1600,height:900,photoId:'fixture',...structuredClone(t.view)},1),log.at(-1).atMs+1753,log.at(-1).atMs+t.actionDelayMs);
  add('deliver',{s:1},t.delivery.targetAtMs,t.delivery.scheduledMs);
 }else if(t.jobId==='huong_dan'){
  for(const s of t.stops){
   const p={stop:s.i,role:t.role};
   add('walk_start',{...p,stimulusId:s.walk.id,pace:'normal'},s.walk.startAtMs,s.walk.scheduledMs);
   add('walk_end',{...p,stimulusId:s.walk.id},s.walk.endAtMs,s.walk.startAtMs);
   add('gather',{...p,stimulusId:s.gather.id},s.gather.targetAtMs,s.gather.scheduledMs);
   if(s.story)add('story',{...p,stimulusId:s.story.id,id:(s.story.cards.find(c=>c.taggedStop)??s.story.cards[0]).id},s.story.targetAtMs,s.story.scheduledMs);
   if(s.question)add('answer',{...p,stimulusId:s.question.id,id:s.question.correctId},s.question.targetAtMs,s.question.scheduledMs);
   add('stop_done',{...p,stimulusId:s.done.id},s.done.targetAtMs,s.done.scheduledMs);
  }
 }else if(t.jobId==='sua_xe'){
  let previous=-10000;
  for(const s of t.steps){
   const p={stepId:s.id,partId:s.partId},cue=Math.max(s.scheduledMs,previous+t.retryDelayMs);
   const at=Math.max(s.targetAtMs,cue+t.validation.minReactionMs+80);
   add(s.action==='torque'?'press':s.action,p,at,cue);previous=at;
   if(s.action==='torque'){previous=at+s.arcCenterDeg/t.torque.rotationDeg*t.torque.rotationMs;add('release',p,previous,cue);}
  }
 }else if(t.jobId==='ban_hang_cho'){
  const full=t.script.filter(a=>a.role===t.role||t.mode==='solo'||a.kind!=='complete').map(a=>({...a,payload:structuredClone(a.payload)}));
  let previous=-1;
  for(const e of full){
   const c=t.customers.find(c=>c.id===e.payload.customerId);
   const base=e.kind==='place'?t.slots[e.payload.slot].scheduledMs:e.kind==='complete'?t.completion.scheduledMs:c[e.kind==='greet'?'arrivalMs':['offer','deal'].includes(e.kind)?'offerMs':e.kind==='scale'?'scaleMs':e.kind==='weigh'?'weighMs':'wrapMs'];
   e.reactionMs=e.atMs-Math.max(base,previous<0?0:previous+t.retryDelayMs);previous=e.atMs;
   if(e.kind==='offer')e.payload.band=.85;
   if(e.payload.role===t.role||t.mode==='solo')log.push({atMs:e.atMs,reactionMs:e.reactionMs,kind:e.kind,payload:e.payload});
  }
 }else if(t.jobId==='ngu_dan_song'){
  const fish=(kind,payload,at)=>{const e={atMs:at,reactionMs:0,kind,payload:{...payload,role:t.role}};e.reactionMs=at-fishingCue(t,e,log);log.push(e);};
  if(t.mode==='night_net')fish('read_water',{roundId:'night'},t.waterCue.targetAtMs);
  for(const r of t.rounds){
   const p={roundId:r.id};fish('read_water',p,r.read.targetAtMs);
   if(r.gear==='rod'){fish('rod_cast',p,r.cast.targetAtMs);fish('hook',p,r.bite.targetAtMs);}
   else{fish('press',p,r.hold.targetAtMs);const released=r.hold.targetAtMs+.78*t.net.chargeMs;fish('release',p,released);fish('spread',p,released+t.net.flightMs);}
   fish('retrieve',p,r.retrieve.targetAtMs);
  }
  for(const b of t.pulls.filter(b=>b.role===t.role))fish('pull',{beatId:b.id,lane:b.lane},b.targetAtMs);
  if(t.mode==='night_net')fish('retrieve_net',{},t.retrieval.targetAtMs);
  fish('complete',{},t.completion.targetAtMs);
 }else throw Error('unknown_fixture_job');
 return log;
}

test('G6f servicePlugins contains exactly the six original G0 plugin objects',async()=>{
 const modules=[['musician','musicianPlugin'],['photo','photoPlugin'],['guide','guidePlugin'],['mechanic','mechanicPlugin'],['market','marketPlugin'],['fishing','fisherPlugin']];
 assert.equal(servicePlugins.length,6);assert.equal(Object.isFrozen(servicePlugins),true);
 for(const [file,symbol] of modules)assert.ok(servicePlugins.includes((await import(`../../js/shared/v2/jobs/service/${file}.js`))[symbol]));
 assert.equal(new Set(servicePlugins.map(p=>p.id)).size,6);
});

test('G6f all six complete logs survive real G2 limits losslessly and replay to the same quality',()=>{
 const host=createJobHost({tables,plugins:servicePlugins}),limits=logLimits(tables.jobs);
 for(const plugin of servicePlugins){
  const task=plugin.makeTask('g6f-wire','hoc_viec',serviceContext()),events=serviceLog(task);
  assert.deepEqual(normalizeLog(events,limits),events,plugin.id);
  assert.ok(events.length<=limits.maxEvents);assert.ok(events.every(e=>Buffer.byteLength(JSON.stringify(e))<=256));
  assert.ok(Buffer.byteLength(JSON.stringify({taskId:'j4:00000000-0000-4000-8000-000000000001',reqId:1,events}))<256*1024);
  const result=host.evaluate({jobId:plugin.id,task,events,elapsedS:events.at(-1).atMs/1000});
  assert.equal(result.valid,true,plugin.id+JSON.stringify(result));assert.equal(result.quality,1.25,plugin.id);
  assert.deepEqual(host.evaluate({jobId:plugin.id,task:structuredClone(task),events:normalizeLog(events,limits),elapsedS:events.at(-1).atMs/1000}),result);
  for(const change of [e=>e.reverse(),e=>e[0].atMs=NaN,e=>e[0].payload.extra='á'.repeat(256),e=>e[0].reactionMs=Infinity]){
   const bad=structuredClone(events);change(bad);
   assert.notEqual(host.evaluate({jobId:plugin.id,task,events:bad,elapsedS:events.at(-1).atMs/1000}).valid,true,plugin.id);
  }
 }
});

test('G6f all sixteen river icon targets exist; the six D5 gaps use their exact river symbols',()=>{
 const sprite=fs.readFileSync(new URL('../../assets/v2/d2-icons.svg',import.meta.url),'utf8');
 const fish=JSON.parse(fs.readFileSync(new URL('../../content/v2/fish_river.json',import.meta.url)));
 for(const row of fish.rows)assert.ok(sprite.includes(`id="${row.icon.symbol}"`),JSON.stringify(row.icon));
 const gaps={'river_08':'ca-me-hoa','river_09':'ca-troi','river_13':'ca-chim-trang','river_14':'ca-muong','river_15':'ca-chach','river_16':'ca-sac-ran'};
 for(const [id,symbol] of Object.entries(gaps))assert.equal(fish.rows.find(r=>r.id===id).icon.symbol,'d2-fish-'+symbol);
});
