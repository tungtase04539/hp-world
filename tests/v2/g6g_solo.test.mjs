import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createSoloTourPhoto} from '../../js/v2/solo/service_tour.js';
import {createSoloServiceJobs4} from '../../js/v2/solo/service.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createMemorySoloStore, loadTables, seededRandom, replayLog} from './harness.mjs';
import {guidePlugin} from '../../js/shared/v2/jobs/service/guide.js';
import {photoPlugin} from '../../js/shared/v2/jobs/service/photo.js';
import {tourSim} from '../../js/shared/v2/jobs/service/tour_sim.js';
import {encodeShot, subjectBounds} from '../../js/shared/v2/jobs/service/photo_geom.js';
import {planMixedSettlement} from '../../js/shared/v2/jobs/port/ship_settle.js';
import {createJobHost} from '../../js/shared/v2/jobs/host.js';
import {validateBusEvent} from '../../js/shared/v2/bus_events.js';
import {GAME_DAY_S, V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';

const tables = loadTables();
const start = Math.ceil(V2_CLOCK_EPOCH_MS + 10 / 24 * GAME_DAY_S * 1000);
const context = {canPlay:true, age:'18+', accountCreatedAt:start-7*86400000, playedMinutesToday:0,
  position:{x:0,z:0}, weather:{state:'clear'}, soUnlocked:[], jobIdleMs:0};
function guideLog(t) {
  const out=[], add=(kind,payload,atMs,scheduledMs)=>out.push({atMs,reactionMs:atMs-scheduledMs,kind,payload});
  for(const s of t.stops) {
    const p={stop:s.i,role:t.role};
    add('walk_start',{...p,stimulusId:s.walk.id,pace:'normal'},s.walk.startAtMs,s.walk.scheduledMs);
    add('walk_end',{...p,stimulusId:s.walk.id},s.walk.endAtMs,s.walk.startAtMs);
    add('gather',{...p,stimulusId:s.gather.id},s.gather.targetAtMs,s.gather.scheduledMs);
    if(s.story)add('story',{...p,stimulusId:s.story.id,id:(s.story.cards.find(c=>c.taggedStop)??s.story.cards[0]).id},s.story.targetAtMs,s.story.scheduledMs);
    if(s.question)add('answer',{...p,stimulusId:s.question.id,id:s.question.correctId},s.question.targetAtMs,s.question.scheduledMs);
    if(s.tasting)add('taste',{...p,stimulusId:s.tasting.id,id:s.tasting.cards[0].id},s.tasting.targetAtMs,s.tasting.scheduledMs);
    add('stop_done',{...p,stimulusId:s.done.id},s.done.targetAtMs,s.done.scheduledMs);
  }
  return out;
}
function photoLog(t) {
  const events=[{atMs:t.poseCue.targetAtMs,reactionMs:t.poseCue.targetAtMs-t.poseCue.scheduledMs,kind:'pose',payload:{i:t.brief.poseIndex}}];
  if(t.brief.tripod)events.push({atMs:events.at(-1).atMs+450,reactionMs:450-t.actionDelayMs,kind:'tripod',payload:{on:1}});
  const atMs=events.at(-1).atMs+1753, sim=tourSim(t.tour.task,t.tour.actions,atMs);
  const subject=subjectBounds(sim.tourists.map(v=>({...v.position,subjectRadiusM:t.tour.subjectRadiusM})));
  const c=t.view.camera, bearing=2*Math.atan2(c.qy,c.qw), d=subject.subjectRadiusM/Math.tan(.45*c.fov*Math.PI/360);
  const camera={...c,x:subject.x+Math.sin(bearing)*d,y:subject.y,z:subject.z+Math.cos(bearing)*d};
  events.push({atMs,reactionMs:1753-t.actionDelayMs,kind:'shot',payload:encodeShot({camera,position:{x:camera.x,y:0,z:camera.z},width:1600,height:900},1)});
  events.push({atMs:t.delivery.targetAtMs,reactionMs:t.delivery.targetAtMs-t.delivery.scheduledMs,kind:'deliver',payload:{s:1}});
  return events;
}
function fixture(role='huong_dan', store=createMemorySoloStore()) {
  let at=start;const events=[];
  const options={store,tables,now:()=>at,rng:seededRandom(7),onEvent:(kind,payload)=>events.push({kind,payload})};
  const make=()=>createSoloTourPhoto(options), api=make();
  let state=api.create('solo',{role,reqId:'create'},context).state;
  state=api.start('solo',{shiftId:state.shiftId,revision:state.revision,reqId:'start'},context).state;
  const log=role==='huong_dan'?guideLog(state.task):photoLog(state.task);
  const body=()=>({shiftId:state.shiftId,taskId:state.taskId,revision:state.revision,reqId:'submit',events:log});
  return {store,api,make,options,events,log,body,get state(){return state;},now:()=>at,advance:ms=>at+=ms,
    refresh(){state=make().state('solo',{shiftId:state.shiftId},context).state;return state;}};
}

test('G6g solo both real role choices use actual G6c tasks, NPC teammates, real planner and durable G2 wallet/XP',()=>{
  for(const role of ['huong_dan','tho_anh']) {
    const f=fixture(role), own=f.state.task, plugin=role==='huong_dan'?guidePlugin:photoPlugin;
    assert.equal(f.state.roles.filter(r=>!r.npc).length,1);
    assert.equal(f.state.roles.find(r=>r.role==='xe_om').npc,true);
    assert.equal(f.state.task.kind,'service_task');
    assert.equal(replayLog(tables,plugin,own,f.log).valid,true);
    if(role==='tho_anh') {
      assert.equal(own.brief.groupTour,true);assert.match(own.brief.description.vi,/cả đoàn trong khung/i);
      assert.deepEqual(own.subjects.map(s=>s.id),own.tour.task.tourists.map(t=>t.id));
      assert.equal(replayLog(tables,guidePlugin,own.tour.task,own.tour.actions).valid,true,'NPC guide uses the same stored schedule/scorer');
    }
    f.advance(f.log.at(-1).atMs);
    const evaluation=createJobHost({tables,plugins:[guidePlugin,photoPlugin]}).evaluate({jobId:plugin.id,task:own,events:f.log,elapsedS:f.log.at(-1).atMs/1000});
    const expected=planMixedSettlement({tables,roleJobs:{huong_dan:'huong_dan',tho_anh:'chup_anh'},members:[{
      accountId:'solo',role,npc:false,verified:true,evaluation,xp:0,hasVenue:false,deviceId:null,afkMs:0,earnedToday:0,
      minutesWorkedToday:0,accountAgeMs:f.now()-context.accountCreatedAt,playedMinutesToday:0,isMinor:false,modifiers:[]}]}).members[0];
    const result=f.make().submit('solo',f.body(),context).state.result;
    assert.equal(result.valid,true,JSON.stringify(result));assert.equal(result.money,expected.money);assert.equal(result.jobXp,expected.jobXp);
    const account=f.store.get('v2.jobs4.account.solo');
    assert.equal(account.xp[plugin.id],result.jobXp);assert.equal(f.store.get('v2.jobs4.pendingWallet'),result.money);
    assert.equal(account.tasks.find(t=>t.taskId===result.taskId).status,'done');
    const before=JSON.stringify(f.store.get('v2.service.tourPhoto.solo'));
    const replay=f.make().submit('solo',{...f.body(),reqId:'new-request'},context);
    assert.equal(replay.replay,true);assert.deepEqual(replay.state.result,result);
    assert.equal(JSON.stringify(f.store.get('v2.service.tourPhoto.solo')),before);
    assert.equal(f.store.get('v2.jobs4.pendingWallet'),result.money);
    assert.equal(f.events.length,1);assert.equal(validateBusEvent(f.events[0].kind,f.events[0].payload),true);
    assert.deepEqual(Object.keys(f.events[0].payload).sort(),['accountId','shiftId','jobId','quality','valid','amount'].sort());
  }
});

test('G6g solo real G6 service adapter cannot accept/finish the mixed reservation, and mixed cannot overlap ordinary work',()=>{
  const f=fixture(), ordinary=createSoloServiceJobs4({...f.options,soUnlocked:[]});
  const slot=f.store.get('v2.jobs4.account.solo').tasks.find(t=>t.status==='accepted');
  assert.equal(slot.jobId,'tour_photo');assert.equal(slot.task.kind,'tour_photo');assert.equal(slot.groupId,null);
  assert.throws(()=>ordinary.finish('solo',{taskId:slot.taskId,reqId:1,events:f.log},context),/not_eligible/);
  const offer=ordinary.offers('solo',context).find(o=>o.available);
  assert.throws(()=>ordinary.accept('solo',{taskId:offer.taskId,reqId:2},context),/not_eligible/);
  assert.equal(f.store.get('v2.jobs4.pendingWallet')??0,0);
  const other=createMemorySoloStore(), jobs=createSoloServiceJobs4({...f.options,store:other,soUnlocked:[]});
  const o=jobs.offers('solo',context).find(t=>t.available);jobs.accept('solo',{taskId:o.taskId,reqId:1},context);
  assert.throws(()=>createSoloTourPhoto({...f.options,store:other}).create('solo',{role:'huong_dan',reqId:'busy'},context),/not_eligible/);
});

test('G6g solo exact uploads, original ordering, age, rank/window, NPC-only role, revision and task ownership gates',()=>{
  const f=fixture();
  for(const extra of [{task:{}},{seed:1},{money:1},{quality:1},{elapsedS:500},{accountId:'other'},{deviceId:'x'},{speciesId:'river_01'},{weightG:1}])
    assert.throws(()=>f.api.submit('solo',{...f.body(),...extra},context),/bad_request/);
  assert.throws(()=>f.api.submit('solo',{...f.body(),events:[...f.log].reverse()},context),/bad_request/);
  assert.throws(()=>f.api.submit('solo',{...f.body(),revision:99},context),/stale_revision/);
  assert.throws(()=>f.api.submit('solo',{...f.body(),taskId:'j4:00000000-0000-4000-8000-000000000000'},context),/not_found/);
  assert.throws(()=>f.api.join('solo',{shiftId:f.state.shiftId,role:'xe_om',revision:f.state.revision,reqId:'third'},context),/npc_only|bad_request/);
  for(const patch of [{canPlay:false},{dailyLimitReached:true},{age:'u12'},{age:'16-17',playedMinutesToday:60}])
    assert.throws(()=>createSoloTourPhoto(f.options).create('other',{role:'huong_dan',reqId:'gate'},{...context,...patch}),/not_eligible/);
  assert.equal(f.store.get('v2.jobs4.pendingWallet')??0,0);
});

test('G6g solo AFK, cancellation and lazy deadline recovery produce finite zero receipts without events',()=>{
  for(const mode of ['afk','cancel','timeout']) {
    const f=fixture();
    if(mode==='cancel')f.api.cancel('solo',{shiftId:f.state.shiftId,revision:f.state.revision,reqId:'cancel'},context);
    else {
      f.advance(mode==='timeout'?f.state.deadlineMs-f.now():f.log.at(-1).atMs);
      if(mode==='timeout')f.refresh();else f.api.submit('solo',f.body(),{...context,jobIdleMs:tables.economy.afkMs});
    }
    const state=f.refresh();assert.ok(Number.isFinite(state.quality));assert.equal(state.result.money,0);assert.equal(state.result.jobXp,0);
    assert.equal(f.store.get('v2.jobs4.pendingWallet')??0,0);assert.deepEqual(f.events,[]);
  }
});

test('G6g solo rollback keeps slot, evidence, receipt, XP and pending wallet atomic',()=>{
  const f=fixture();f.advance(f.log.at(-1).atMs);
  const before=f.store.get('v2.service.tourPhoto.solo'),oldAccount=f.store.get('v2.jobs4.account.solo');
  const broken={...f.store,tx:fn=>f.store.tx(q=>fn({...q,set:(key,value)=>{if(key==='v2.jobs4.pendingWallet')throw Error('forced_wallet_failure');return q.set(key,value);}}))};
  assert.throws(()=>createSoloTourPhoto({...f.options,store:broken}).submit('solo',f.body(),context),/forced_wallet_failure/);
  assert.deepEqual(f.store.get('v2.service.tourPhoto.solo'),before);assert.deepEqual(f.store.get('v2.jobs4.account.solo'),oldAccount);
  assert.equal(f.make().submit('solo',f.body(),context).state.result.valid,true);
});

test('G6g solo guide authority and deadline prevent NPC substitution or late rewards',()=>{
  for(const role of ['huong_dan','tho_anh']){
    const f=fixture(role),stored=f.store.get('v2.service.tourPhoto.solo').shifts[0];
    assert.equal(stored.scenario.guideNpc,role==='tho_anh');
    f.advance(f.state.deadlineMs-f.now());
    const reply=f.make().submit('solo',f.body(),context);
    assert.equal(reply.state.result.money,0);assert.equal(reply.state.result.jobXp,0);
    const terminal=f.store.get('v2.service.tourPhoto.solo').shifts[0];
    assert.equal(terminal.state.submission,null);assert.equal(f.events.length,0);
  }
});

test('G6g real G20 store persists the reservation, terminal receipt, XP and pending wallet across reload',()=>{
  const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))};
  const f=fixture('tho_anh',createLocalSoloStore({storage}));f.advance(f.log.at(-1).atMs);
  const first=createSoloTourPhoto({...f.options,store:createLocalSoloStore({storage})}).submit('solo',f.body(),context);
  assert.equal(first.state.result.valid,true);
  const saved=values.get('hp3d.v2.solo.v1'),restored=createLocalSoloStore({storage});
  const replay=createSoloTourPhoto({...f.options,store:restored}).submit('solo',{...f.body(),reqId:'after-page-reload'},context);
  assert.equal(replay.replay,true);assert.deepEqual(replay.state.result,first.state.result);
  assert.equal(values.get('hp3d.v2.solo.v1'),saved);
  assert.equal(restored.get('v2.jobs4.pendingWallet'),first.state.result.money);
  assert.equal(restored.get('v2.jobs4.account.solo').xp.chup_anh,first.state.result.jobXp);
});

test('G6g static owner boundaries: no ordinary tour plugin, direct storage, default wiring, world/render or copied economy',()=>{
  const runtime=['server/src/game/jobs4/service_tour.js','js/v2/solo/service_tour.js'];
  for(const file of runtime) {
    const source=fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8');
    assert.doesNotMatch(source,/localStorage|sessionStorage|from\s+['"][^'"]*(?:world|terrain|main|photo4)\.js/);
    assert.doesNotMatch(source,/\b(?:195000|255000|320000|380000|1500000|3500000|300000)\b|0\.35|2\.5/);
  }
  const source=fs.readFileSync(new URL('../../js/shared/v2/jobs/service/index.js',import.meta.url),'utf8');
  assert.doesNotMatch(source,/tour_photo/);
  for(const file of ['js/main.js','server/src/main.js','js/v2/registry.js','server/src/game/v2/registry.js'])
    assert.doesNotMatch(fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8'),/service_tour/);
});
