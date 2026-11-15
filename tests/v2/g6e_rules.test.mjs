import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fisherPlugin, fishingCue, rodPhase, fishingProgress } from '../../js/shared/v2/jobs/service/fishing.js';
import { SERVICE_DESIGN } from '../../js/shared/v2/jobs/service/design.js';
import { definePlugin, scoreLog } from '../../js/shared/v2/jobs_api.js';
import { gameTime, gameHourFloat, GAME_DAY_S, V2_CLOCK_EPOCH_MS } from '../../js/shared/v2/clock.js';
import { biteDelayMs, castPhase } from '../../js/shared/life2.js';
import { FISHING_SPOTS } from '../../js/shared/fish_spots.js';
import { serviceRandom } from '../../js/shared/v2/jobs/service/common.js';
import { loadTables, runTask, replayLog, createMemorySoloStore } from './harness.mjs';

const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/g6e_contexts.json', import.meta.url)));
const tables = loadTables(), atHour = h => Math.ceil(V2_CLOCK_EPOCH_MS + h / 24 * GAME_DAY_S * 1000);
const context = (hour = 10) => ({ position: fixture.spots.tam_bac, now: atHour(hour), weather: fixture.weather });
function logs(task, grade = 'perfect') {
  const events = [];
  const add = (kind, payload, atMs) => {
    const e = { atMs, reactionMs: 0, kind, payload: { ...payload, role: task.role } };
    e.reactionMs = atMs - fishingCue(task, e, events);
    events.push(e);
  };
  if (task.mode === 'night_net') add('read_water', { roundId: 'night' }, task.waterCue.targetAtMs);
  for (const round of task.rounds) {
    add('read_water', { roundId: round.id }, round.read.targetAtMs);
    if (round.gear === 'rod') {
      add('rod_cast', { roundId: round.id }, round.cast.targetAtMs);
      const error = grade === 'perfect' ? 0 : grade === 'good' ? 220 : 600;
      add('hook', { roundId: round.id }, round.bite.targetAtMs + error);
    } else {
      add('press', { roundId: round.id }, round.hold.targetAtMs);
      const power = grade === 'perfect' ? .78 : grade === 'good' ? .6 : .3;
      const released = round.hold.targetAtMs + Math.round(power * task.net.chargeMs);
      add('release', { roundId: round.id }, released);
      const error = grade === 'perfect' ? 0 : grade === 'good' ? 200 : 600;
      add('spread', { roundId: round.id }, released + task.net.flightMs + error);
    }
    add('retrieve', { roundId: round.id }, round.retrieve.targetAtMs);
  }
  for (const beat of task.pulls.filter(b => b.role === task.role)) {
    const error = grade === 'perfect' ? 0 : grade === 'good' ? 220 : 600;
    add('pull', { beatId: beat.id, lane: beat.lane }, beat.targetAtMs + error);
  }
  if (task.mode === 'night_net') add('retrieve_net', {}, task.retrieval.targetAtMs);
  add('complete', {}, task.completion.targetAtMs);
  return events;
}
const validScore = (task, events) => scoreLog(tables.jobs, fisherPlugin, events, task);

test('G6fFU night_net group slots follow the real roster, including one to four people', () => {
  for (const count of [1, 2, 3, 4]) {
    const groupRoles = Array.from({length: 4}, (_, i) => ({id: `keo_luoi_${i + 1}`, npc: i >= count}));
    for (let i = 0; i < count; i++) {
      const task = fisherPlugin.makeTask('g6f-roster', 'tho_ca', {...context(23), groupTask: 'night_net', pullers: 4, role: groupRoles[i].id, groupRoles});
      assert.equal(task.kind, 'service_task', task.code);
      assert.deepEqual(task.slots.map(({id, npc}) => ({id, npc})), groupRoles);
    }
  }
  assert.deepEqual(fisherPlugin.groupRoles, ['keo_luoi_1', 'keo_luoi_2', 'keo_luoi_3', 'keo_luoi_4']);
  assert.equal(Object.isFrozen(fisherPlugin.groupRoles), true);
});

test('G6e plugin is frozen G0 service contract with unique string roles', () => {
  assert.equal(definePlugin(fisherPlugin).id, 'ngu_dan_song');
  assert.equal(fisherPlugin.group, 'service');
  assert.ok(Object.isFrozen(fisherPlugin));
  assert.deepEqual(fisherPlugin.roles, ['ngu_dan', 'keo_luoi_1', 'keo_luoi_2', 'keo_luoi_3', 'keo_luoi_4']);
  assert.equal(new Set(fisherPlugin.roles).size, fisherPlugin.roles.length);
});

test('G6e refuses missing/nonfinite position, time/weather and invalid ranks/roles', () => {
  for (const p of [undefined, null, {}, {x:NaN,z:0}, {x:0,z:Infinity}, {x:'0',z:0}]) {
    assert.equal(fisherPlugin.makeTask(1,'hoc_viec',{...context(),position:p}).code,'invalid_position');
  }
  for (const c of [{...context(),now:NaN}, {...context(),weather:null}, {...context(),weather:{state:'clear',wind:NaN}}]) assert.equal(fisherPlugin.makeTask(1,'tho',c).ok,false);
  for (const rank of ['unknown',null,1]) assert.equal(fisherPlugin.makeTask(1,rank,context()).code,'rank_locked');
  for (const role of ['keo_luoi','keo_luoi_1',1]) assert.equal(fisherPlugin.makeTask(1,'tho',{...context(),role}).ok,false);
});

test('G6e nearest source spot, exact kind/water mapping and deterministic id tie-break', () => {
  const cases = [['lake',['ho']],['tam_bac',['song_tam_bac']],['cam',['song_cam','cua_song']],['river',['song_cam','song_tam_bac','cua_song']]];
  for (const [key,waters] of cases) {
    const c={...context(),position:fixture.spots[key]}, task=fisherPlugin.makeTask('water:'+key,'hoc_viec',c);
    assert.deepEqual(task.spot.poolWaters,waters);
    const near=[...FISHING_SPOTS].sort((a,b)=>Math.hypot(a.x-c.position.x,a.z-c.position.z)-Math.hypot(b.x-c.position.x,b.z-c.position.z)||(a.id<b.id?-1:a.id>b.id?1:0))[0];
    assert.equal(task.spot.id,near.id);assert.equal(task.spot.water,near.water);assert.equal(task.spot.kind,near.kind);
    assert.ok(task.catchPool.every(f=>waters.includes(f.catchRules.water)));
  }
  const a=FISHING_SPOTS.find(s=>s.id==='tam_bac_ke_1'),b=FISHING_SPOTS.find(s=>s.id==='fish_song_tam_bac_m5454_m943');
  const c={...context(),position:{x:(a.x+b.x)/2,z:(a.z+b.z)/2}};
  const distance=Math.hypot(a.x-c.position.x,a.z-c.position.z);assert.equal(distance,Math.hypot(b.x-c.position.x,b.z-c.position.z));
  assert.ok(FISHING_SPOTS.every(s=>Math.hypot(s.x-c.position.x,s.z-c.position.z)>=distance));
  assert.equal(fisherPlugin.makeTask(9,'tho',c).spot.id,b.id); // Smaller id appears later in the source list.
  assert.deepEqual(fisherPlugin.makeTask(9,'tho',c),fisherPlugin.makeTask(9,'tho',structuredClone(c)));
  assert.equal(fisherPlugin.makeTask(9,'tho',context()).boat.id,'wooden_river_boat');
});

test('RGCLEAN3b all ranks replay with the projected boat and unchanged dimensions and bow eye', () => {
  for (const rank of ['hoc_viec', 'tho', 'tho_ca', 'chu']) for (const seed of [0, 0xffffffff, 'rgclean3b']) {
    const ctx = context(['tho_ca', 'chu'].includes(rank) ? 23 : 10);
    const task = fisherPlugin.makeTask(seed, rank, ctx);
    assert.equal(task.kind, 'service_task');
    assert.deepEqual(task, fisherPlugin.makeTask(seed, rank, structuredClone(ctx)));
    assert.deepEqual(task, JSON.parse(JSON.stringify(task)));
    assert.deepEqual(task.boat, rank === 'hoc_viec' ? null : { id: 'wooden_river_boat', LOA: 5.8, beam: 1.4, depth: .55, bowEyePort: 'D7/G5f' });
    assert.ok(task.props.some(p => p.id === 'wooden_river_boat'));
    assert.ok(!task.props.some(p => p.id === 'river_boat_ghe'));
    const events = logs(task), score = validScore(task, events);
    assert.equal(score.valid, true);
    assert.deepEqual(score, validScore(JSON.parse(JSON.stringify(task)), structuredClone(events)));
  }
});

test('G6e night gates use G0 nightShift, unique slots and solo NPC fill', () => {
  for (const h of [6,10,18,20,21.99]) for (const rank of ['tho_ca','chu']) assert.equal(fisherPlugin.makeTask(1,rank,context(h)).code,'night_closed');
  for (const rank of ['hoc_viec','tho']) assert.equal(fisherPlugin.makeTask(1,rank,{...context(23),mode:'night_net'}).code,'rank_locked');
  for (const h of [0,5.99,22,23.9]) for (const rank of ['tho_ca','chu']) for (const pullers of [2,3,4]) {
    const task=fisherPlugin.makeTask('night:'+h,rank,{...context(h),pullers});
    assert.equal(task.mode,'night_net');assert.equal(task.activeRank,'tho_ca');assert.equal(gameTime(task.epochMs).nightShift,true);
    assert.equal(task.slots.length,pullers);assert.equal(task.slots.filter(s=>s.npc).length,pullers-1);
    assert.equal(new Set(task.slots.map(s=>s.id)).size,pullers);assert.ok(task.slots.every(s=>s.baseRole==='keo_luoi'));
  }
  for (const n of [1,5,NaN,2.5]) assert.equal(fisherPlugin.makeTask(1,'tho_ca',{...context(23),pullers:n}).ok,false);
  const group=fisherPlugin.makeTask(1,'tho_ca',{...context(23),pullers:4,role:'keo_luoi_3',groupTask:'night_net'});
  assert.equal(group.role,'keo_luoi_3');assert.ok(group.slots.every(s=>!s.npc));
});

test('G6e seeded randomInt/life2 delay and stored epoch castPhase stay in one clock domain', () => {
  const task=fisherPlugin.makeTask('clock-domain','hoc_viec',context(10));
  assert.ok(task.epochMs>1e12);assert.equal(task.epochMs,context(10).now);
  for (const r of task.rounds.filter(r=>r.gear==='rod')) {
    const random=serviceRandom(r.biteSeed), ints=[];
    const delay=biteDelayMs(max=>{const n=Math.floor(random()*max);ints.push([n,max]);return n;},{hour:task.offer.gameHour,kind:task.spot.kind});
    assert.equal(r.biteDelayMs,delay);assert.ok(ints.every(([n,max])=>Number.isInteger(n)&&n>=0&&n<max));
    assert.ok(Number.isFinite(Date.parse(r.castEpoch.biteAt)));assert.ok(Number.isFinite(Date.parse(r.castEpoch.expiresAt)));
    for (const [ms,phase] of [[r.bite.scheduledMs-1,'waiting'],[r.bite.scheduledMs,'bite'],[r.bite.deadlineMs,'bite'],[r.bite.deadlineMs+1,'expired']]) {
      assert.equal(rodPhase(task,r,ms),phase);assert.equal(castPhase(r.castEpoch,task.epochMs+ms),phase);
    }
  }
  const hourOnly=fisherPlugin.makeTask(1,'tho',{position:fixture.spots.tam_bac,gameHour:6.5,weather:fixture.weather});
  assert.equal(hourOnly.offer.clockSource,'injected_game_hour');assert.ok(Math.abs(gameHourFloat(hourOnly.epochMs)-6.5)<.001);
  assert.equal(fisherPlugin.makeTask(1,'tho_ca',{position:fixture.spots.tam_bac,gameHour:23,weather:fixture.weather}).ok,false);
});

test('G6e deterministic tasks, G0 runTask/replay parity and perfect/good/sloppy targets for all ranks', () => {
  for (const rank of ['hoc_viec','tho','tho_ca','chu']) for (const [grade,target] of [['perfect',1.25],['good',1],['sloppy',.8]]) {
    const c=context(rank==='hoc_viec'||rank==='tho'?10:23);
    const run=runTask(tables,fisherPlugin,{seed:'opaque:G2:'+rank,rank,ctx:c,makeEvents:t=>logs(t,grade)});
    assert.ok(Object.isFrozen(run.task));assert.deepEqual(run.task,fisherPlugin.makeTask('opaque:G2:'+rank,rank,c));
    assert.equal(run.score.valid,true,JSON.stringify(run.score));assert.ok(Math.abs(run.score.quality-target)<.03,JSON.stringify(run.score));
    assert.deepEqual(run.score,replayLog(tables,fisherPlugin,run.task,run.events));
    assert.ok(run.events.at(-1).atMs>=fisherPlugin.minDurationS(run.task)*1000);assert.ok(run.task.durationMs<=run.task.maxDurationMs);
    assert.ok(run.events.every(e=>Buffer.byteLength(JSON.stringify(e))<=256));
    assert.ok(Buffer.byteLength(JSON.stringify({events:run.events}))<262144);assert.ok(run.events.length<=2048);
  }
});

test('G6e rejects forged reaction, early reactions, unknown/duplicate/order/role/claim events and mixed task', () => {
  const task=fisherPlugin.makeTask(8,'tho',context()), good=logs(task);
  const altered=fn=>{const e=structuredClone(good);fn(e);return validScore(task,e);};
  assert.equal(altered(e=>e[0].reactionMs=120).valid,false);
  assert.equal(altered(e=>{e[0].atMs=task.rounds[0].read.scheduledMs+119;e[0].reactionMs=119;}).valid,false);
  assert.equal(altered(e=>e[1].kind='award').valid,false);
  assert.equal(altered(e=>e.splice(1,0,{...e[0],atMs:e[0].atMs+1,reactionMs:e[0].reactionMs+1})).valid,false);
  assert.equal(altered(e=>e.reverse()).valid,false);
  assert.equal(altered(e=>e[0].payload.role='keo_luoi_2').valid,false);
  assert.equal(altered(e=>e[0].payload.speciesId='river_15').valid,false);
  assert.equal(altered(e=>e[0].payload.weightG=999999).valid,false);
  assert.notEqual(altered(e=>e[0].atMs=NaN).valid,true);
  assert.equal(altered(e=>e.pop()).valid,false);
  assert.equal(altered(e=>e.splice(0,1)).valid,false);
  assert.equal(fisherPlugin.score(good,{...task,kind:'tour_photo',innerTask:task}).valid,false);
  assert.equal(fisherPlugin.score(good,{...task,catchPool:[]}).valid,false);
});

test('G6e omitted timed-out rod/apex/pull beats retain weight, missing cast/retrieval is invalid', () => {
  for (const [rank,h] of [['tho',10],['tho_ca',23]]) {
    const task=fisherPlugin.makeTask(7,rank,context(h)),perfect=logs(task);
    const timed=perfect.filter(e=>!['hook','spread','pull'].includes(e.kind));
    const score=validScore(task,timed);assert.equal(score.valid,true,JSON.stringify(score));assert.ok(score.quality<1.25);
    assert.equal(fisherPlugin.score(timed,task).beats.length,fisherPlugin.score(perfect,task).beats.length);
    for (const kind of rank==='tho'?['rod_cast','press','release','retrieve']:['retrieve_net']) assert.equal(validScore(task,perfect.filter(e=>e.kind!==kind)).valid,false,kind);
  }
});

test('G6e cloned tolerances/weights drive grades and stimulus tolerance without regenerated task', () => {
  const original=fisherPlugin.makeTask(4,'tho',context()), task=structuredClone(original),events=logs(task,'good');
  task.tolerances.pull.perfect.predicates[0].value=250;
  task.tolerances.spread.perfect.predicates.find(p=>p.metric==='timingErrorMs').value=250;
  task.tolerances.spread.perfect.predicates.find(p=>p.metric==='spreadRatio').value=.8;
  task.tolerances.power.perfect.predicates[0].min=.55;
  assert.ok(validScore(task,events).quality>validScore(original,events).quality);
  const forged=logs(original);forged[0].reactionMs+=51;
  assert.equal(validScore(original,forged).valid,false);const wider=structuredClone(original);wider.stimulusToleranceMs=51;assert.equal(validScore(wider,forged).valid,true);
  assert.equal(fishingProgress(logs(original).slice(0,2),original,original.rounds[0].cast.targetAtMs).state.roundIndex,0);
});

test('G6e job finish harness preserves legacy solo life2 records with v2 both off/on', () => {
  for (const enabled of [false,true]) {
    const store=createMemorySoloStore();for (const key of ['life2_items','life2_sell','hp.life2.fish','hobby.fish.state']) store.set(key,{rows:[{id:'ca_bong',count:2}],day:'2026-11-06',sold:12000});
    const before=Object.fromEntries(['life2_items','life2_sell','hp.life2.fish','hobby.fish.state'].map(k=>[k,store.get(k)]));
    const run=runTask(tables,fisherPlugin,{seed:2,rank:'hoc_viec',ctx:{...context(),enabled},makeEvents:t=>logs(t)});assert.equal(run.score.valid,true);
    assert.deepEqual(Object.fromEntries(Object.keys(before).map(k=>[k,store.get(k)])),before);
  }
});

test('G6e deterministic uniform interval bot is rejected by unchanged G0 jitter gate', () => {
  const task=structuredClone(fisherPlugin.makeTask('bot','tho_ca',context(23)));
  const own=task.pulls.filter(b=>b.role===task.role);
  // A synthetically cloned stored schedule isolates G0 jitter from the job timing rule.
  const step=Math.ceil(task.minimumDurationMs/(own.length+3));
  task.waterCue={scheduledMs:step-task.cueLeadMs,targetAtMs:step,deadlineMs:step+task.cueLeadMs};
  for (const [i,b] of own.entries()) {b.targetAtMs=step*(i+2);b.scheduledMs=b.targetAtMs-task.cueLeadMs;b.deadlineMs=b.targetAtMs+task.cueLeadMs;}
  task.pulls=own;task.stimuli=own;task.retrieval={scheduledMs:step*(own.length+2)-task.cueLeadMs,targetAtMs:step*(own.length+2),deadlineMs:step*(own.length+2)+task.cueLeadMs};
  task.durationMs=step*(own.length+3);task.completion={scheduledMs:task.durationMs-task.cueLeadMs,targetAtMs:task.durationMs,deadlineMs:task.maxDurationMs};
  assert.equal(fisherPlugin.score(logs(task),task).valid,true);
  const result=validScore(task,logs(task));assert.equal(result.valid,false);assert.ok(result.flags.includes('zero_jitter'),JSON.stringify(result));
});

test('G6e G2 host normalizes the real event envelope without changing order and accepts all completed ranks',async()=>{
 const {createJobHost}=await import('../../js/shared/v2/jobs/host.js');
 const {logLimits,normalizeLog}=await import('../../js/shared/v2/jobs/score_util.js');
 const host=createJobHost({tables,plugins:[fisherPlugin]}),limits=logLimits(tables.jobs);
 const api=fs.readFileSync(new URL('../../server/src/api/jobs4.js',import.meta.url),'utf8');assert.match(api,/256\s*\*\s*1024|262144/);
 for(const rank of ['hoc_viec','tho','tho_ca','chu']){
  const offer=host.makeOffer({jobId:fisherPlugin.id,seed:'G2-limit:'+rank,rank,ctx:context(rank==='tho_ca'||rank==='chu'?23:10)});assert.ok(offer.task);
  const events=logs(offer.task),normalized=normalizeLog(events,limits);assert.deepEqual(normalized,events);assert.ok(events.length<=limits.maxEvents);
  assert.ok(events.every(e=>Buffer.byteLength(JSON.stringify(e))<=limits.maxEventBytes));assert.ok(Buffer.byteLength(JSON.stringify({jobId:fisherPlugin.id,taskId:'authority-task-id',events,reqId:'g6e-limits'}))<262144);
  const result=host.evaluate({jobId:fisherPlugin.id,task:offer.task,events,elapsedS:events.at(-1).atMs/1000});assert.equal(result.valid,true,JSON.stringify(result));assert.equal(result.quality,1.25);
  const invalid=host.evaluate({jobId:fisherPlugin.id,task:offer.task,events:events.slice(1),elapsedS:events.at(-1).atMs/1000});assert.equal(invalid.quality,0);
 }
});

test('G6e exact power, spread, roundness and night timing boundaries read stored predicates',()=>{
 const task=fisherPlugin.makeTask('boundaries','tho',context()),r=task.rounds.find(r=>r.gear==='net');
 for(const [power,want] of [[.5495,'miss'],[.55,'good'],[.6995,'good'],[.7,'perfect'],[.85,'perfect'],[.8505,'good'],[.95,'good'],[.9505,'miss']]){
  const events=logs(task),release=events.find(e=>e.kind==='release'&&e.payload.roundId===r.id),spread=events.find(e=>e.kind==='spread'&&e.payload.roundId===r.id);release.atMs=r.hold.targetAtMs+power*task.net.chargeMs;release.reactionMs=release.atMs-r.hold.scheduledMs;spread.atMs=release.atMs+task.net.flightMs;spread.reactionMs=task.net.flightMs;
  const result=fisherPlugin.score(events,task);assert.equal(result.valid,true);assert.equal(result.beats.find(b=>b.id===r.id+':power').grade,want);
 }
 for(const [error,want]of [[-251,'miss'],[-250,'good'],[-121,'good'],[-120,'perfect'],[120,'perfect'],[121,'good'],[250,'good'],[251,'miss']]){
  const events=logs(task),spread=events.find(e=>e.kind==='spread'&&e.payload.roundId===r.id);spread.atMs+=error;spread.reactionMs+=error;const result=fisherPlugin.score(events,task);assert.equal(result.valid,true);assert.equal(result.beats.find(b=>b.id===r.id+':spread').grade,want);
 }
 const thin=structuredClone(task);thin.net.spreadDecayMs=1000;const events=logs(thin),spread=events.find(e=>e.kind==='spread'&&e.payload.roundId===r.id);spread.atMs+=101;spread.reactionMs+=101;assert.equal(fisherPlugin.score(events,thin).beats.find(b=>b.id===r.id+':spread').grade,'good');
 const night=fisherPlugin.makeTask('night-boundary','tho_ca',context(23)),b=night.pulls.find(b=>b.role===night.role);
 for(const [error,want]of [[-301,'miss'],[-300,'good'],[-151,'good'],[-150,'perfect'],[150,'perfect'],[151,'good'],[300,'good'],[301,'miss']]){
  const events=logs(night),e=events.find(e=>e.payload.beatId===b.id);e.atMs+=error;e.reactionMs+=error;assert.equal(fisherPlugin.score(events,night).beats.find(v=>v.id===b.id).grade,want);
 }
});

test('G6e malformed stored task numbers, props, seed and cue ordering fail closed',()=>{
 const task=fisherPlugin.makeTask('malformed','tho',context());
 for(const change of [t=>t.boat.LOA=NaN,t=>t.seed='',t=>t.epochMs=Infinity,t=>t.rounds[1].release.targetAtMs=NaN,t=>t.rounds[0].bite.deadlineMs=t.maxDurationMs+1,t=>t.tolerances.spread.perfect.predicates[1].value=NaN,t=>t.durationMs=1e8]){
  const t=structuredClone(task);change(t);assert.equal(fisherPlugin.score(logs(task),t).valid,false);
 }
});

test('G6e real solo finish/replay transaction keeps legacy fish keys unchanged for both injected v2 decisions',async()=>{
 const {createSoloJobs4}=await import('../../js/v2/solo/jobs4.js');const {isV2Enabled}=await import('../../js/v2/registry.js');
 for(const search of ['', '?v2=1']){
  const enabled=isV2Enabled({search}),store=createMemorySoloStore(),writes=[],set=store.set;
  store.set=(key,value)=>{writes.push(key);return set(key,value);};
  const keys=['life2_items','life2_sell','hp.life2.fish','hobby.fish.state'];for(const key of keys)store.set(key,{id:'ca_bong',count:2,legacy:true});
  const before=keys.map(k=>store.get(k));let now=context().now;const ctx={...context(),canPlay:true,age:'18+',accountCreatedAt:now,playedMinutesToday:0,enabled};
  const service=createSoloJobs4({store,tables,plugins:[fisherPlugin],now:()=>now,rng:serviceRandom('legacy-isolation'),policies:{ngu_dan_song:{offerContext:(_q,offer)=>({now:offer.at,weather:fixture.weather})}}});
  const offer=service.offers('g6e',ctx).find(o=>o.jobId===fisherPlugin.id);assert.equal(offer.available,true,offer.reason);
  service.accept('g6e',{taskId:offer.taskId,reqId:1},ctx);const events=logs(offer.task);now+=events.at(-1).atMs;
  const reply=service.finish('g6e',{taskId:offer.taskId,reqId:2,events},ctx);assert.equal(reply.finished,true);assert.equal(reply.valid,true);assert.equal(reply.quality,1.25);
  const pending=service.state('g6e').pendingWallet;assert.ok(pending>0);assert.equal(service.finish('g6e',{taskId:offer.taskId,reqId:3,events},ctx).replay,true);assert.equal(service.state('g6e').pendingWallet,pending);
  assert.deepEqual(keys.map(k=>store.get(k)),before);assert.deepEqual(writes.filter(k=>keys.includes(k)),keys);
 }
});
