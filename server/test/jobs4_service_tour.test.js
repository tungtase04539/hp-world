import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createTourPhoto, register} from '../src/game/jobs4/service_tour.js';
import {createPortShips} from '../src/game/jobs4/port.js';
import {createJobs4} from '../src/game/jobs4/index.js';
import {expireTasks} from '../src/game/jobs4/task.js';
import {register as registerJobs4} from '../src/api/jobs4.js';
import {createRouter} from '../src/http/router.js';
import {createV2Bus} from '../src/game/v2/bus.js';
import {validateBusEvent} from '../../js/shared/v2/bus_events.js';
import {servicePlugins} from '../../js/shared/v2/jobs/service/index.js';
import {guidePlugin} from '../../js/shared/v2/jobs/service/guide.js';
import {photoPlugin} from '../../js/shared/v2/jobs/service/photo.js';
import {tourSim} from '../../js/shared/v2/jobs/service/tour_sim.js';
import {encodeShot, subjectBounds} from '../../js/shared/v2/jobs/service/photo_geom.js';
import {loadTables, replayLog} from '../../tests/v2/harness.mjs';
import {planMixedSettlement} from '../../js/shared/v2/jobs/port/ship_settle.js';
import {gameTime, vnDay, GAME_DAY_S, V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';

const tables=loadTables(), start=Math.ceil(V2_CLOCK_EPOCH_MS+10/24*GAME_DAY_S*1000);
let db;
before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);});
after(async()=>db?.close());
const denied=(work,status)=>assert.rejects(work,e=>e.status===status);
async function fixture(count=2,extra={}) {
  let at=start, request=0, state;
  const ids=[], contexts=new Map(), sessions=new Map(), devices=new Map(), played=new Map();
  for(let i=0;i<count;i++) {
    const {id}=await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id",[new Date(start-7*86400000)]);
    ids.push(id);contexts.set(id,{canPlay:true,dailyLimitReached:false,age:'18+',jobIdleMs:0,position:{x:0,z:0},weather:{state:'clear'},gameHour:23});
    sessions.set(id,{channel:2,entity:{x:i,z:0}});devices.set(id,'device:'+id);played.set(id,0);
  }
  const party=(await db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id',[ids[0]])).id;
  for(const id of ids)await db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)',[id,party]);
  const bus=createV2Bus(), events=[];bus.on('v2.shift.done',p=>{assert.equal(validateBusEvent('v2.shift.done',p),true);events.push(p);});
  const options={db,tables,bus,now:()=>at,authority:{context:id=>contexts.get(id),sessionOf:id=>sessions.get(id),deviceIdOf:id=>devices.get(id)},
    playtime:{usedTodayS:id=>played.get(id)},...extra};
  const tour=createTourPhoto(options);
  const create=async(role='huong_dan',reqId='create')=>{const r=await tour.create(ids[0],{role,reqId});state=r.state;return r;};
  const call=async(op,i=0,fields={},service=tour)=>{
    const r=await service[op](ids[i],{shiftId:state.shiftId,...(op==='state'?{}:{revision:state.revision,reqId:'r:'+ ++request}),...fields});state=r.state;return r;
  };
  const setup=async(real=2)=>{await create();if(real===2)await call('join',1,{role:'tho_anh'});await call('start');return state;};
  const tick=async(ms,online=ids.slice(0,2))=>{
    const target=at+ms;
    while(at<target){at=Math.min(target,at+25000);for(const id of online){const i=ids.indexOf(id);await call('state',i);}}
  };
  const row=()=>db.one("SELECT * FROM v2_jobs4_mixed_shift WHERE kind='tour_photo' AND id=$1",[state.shiftId]);
  return {ids,party,contexts,sessions,devices,played,options,tour,events,bus,create,call,setup,tick,row,
    get state(){return state;},now:()=>at,advance:ms=>at+=ms};
}
function guideLog(t) {
  const out=[],add=(kind,payload,atMs,scheduledMs)=>out.push({atMs,reactionMs:atMs-scheduledMs,kind,payload});
  for(const s of t.stops){const p={stop:s.i,role:t.role};
    add('walk_start',{...p,stimulusId:s.walk.id,pace:'normal'},s.walk.startAtMs,s.walk.scheduledMs);
    add('walk_end',{...p,stimulusId:s.walk.id},s.walk.endAtMs,s.walk.startAtMs);
    add('gather',{...p,stimulusId:s.gather.id},s.gather.targetAtMs,s.gather.scheduledMs);
    if(s.story)add('story',{...p,stimulusId:s.story.id,id:(s.story.cards.find(c=>c.taggedStop)??s.story.cards[0]).id},s.story.targetAtMs,s.story.scheduledMs);
    if(s.question)add('answer',{...p,stimulusId:s.question.id,id:s.question.correctId},s.question.targetAtMs,s.question.scheduledMs);
    if(s.tasting)add('taste',{...p,stimulusId:s.tasting.id,id:s.tasting.cards[0].id},s.tasting.targetAtMs,s.tasting.scheduledMs);
    add('stop_done',{...p,stimulusId:s.done.id},s.done.targetAtMs,s.done.scheduledMs);
  }return out;
}
function photoLog(t,actions,quality='perfect',shotAt) {
  const events=[{atMs:t.poseCue.targetAtMs,reactionMs:t.poseCue.targetAtMs-t.poseCue.scheduledMs,kind:'pose',payload:{i:quality==='good'?(t.brief.poseIndex+1)%3:t.brief.poseIndex}}];
  if(t.brief.tripod)events.push({atMs:events.at(-1).atMs+450,reactionMs:450-t.actionDelayMs,kind:'tripod',payload:{on:1}});
  const atMs=shotAt??events.at(-1).atMs+1753,sim=tourSim(t.tour.task,actions,atMs),subject=subjectBounds(sim.tourists.map(v=>({...v.position,subjectRadiusM:t.tour.subjectRadiusM})));
  const c=t.view.camera,bearing=2*Math.atan2(c.qy,c.qw),d=subject.subjectRadiusM/Math.tan(.45*c.fov*Math.PI/360);
  const camera={...c,x:subject.x+Math.sin(bearing)*d,y:subject.y,z:subject.z+Math.cos(bearing)*d};
  if(quality==='sloppy'){camera.qy=Math.cos(bearing/2);camera.qw=-Math.sin(bearing/2);}
  events.push({atMs,reactionMs:atMs-events.at(-1).atMs-t.actionDelayMs,kind:'shot',payload:encodeShot({camera,position:{x:camera.x,y:0,z:camera.z},width:1600,height:900},1)});
  events.push({atMs:t.delivery.targetAtMs,reactionMs:t.delivery.targetAtMs-t.delivery.scheduledMs,kind:'deliver',payload:{s:1}});return events;
}
async function prepared(f,{quality='perfect',real=2}={}) {
  const views=[];for(let i=0;i<real;i++)views.push((await f.call('state',i)).state);
  const guide=guideLog(views[0].task), logs=[guide];
  if(real===2)logs.push(photoLog(views[1].task,guide,quality));
  await f.tick(Math.max(...logs.map(l=>l.at(-1).atMs)),f.ids.slice(0,real));
  return {views,logs,body:i=>({shiftId:f.state.shiftId,taskId:views[i].taskId,revision:f.state.revision,reqId:'submit:'+i,events:logs[i]})};
}
const payoutRows=ids=>db.query('SELECT * FROM wallet_ledger WHERE account_id=ANY($1::uuid[]) AND source=\'job4_wage\' ORDER BY account_id',[ids]);

test('G6g one real guide and two real roles are valid; third human and xe_om role are refused',async()=>{
  for(const real of [1,2]){
    const f=await fixture(3);await f.create();
    assert.equal(f.state.roles.find(r=>r.role==='xe_om').npc,true);
    if(real===2)await f.call('join',1,{role:'tho_anh'});
    await denied(f.call('join',2,{role:'xe_om'}),403);
    if(real===2)await denied(f.call('join',2,{role:'tho_anh'}),409);
    await f.call('start');assert.equal(f.state.roles.filter(r=>!r.npc).length,real);
    const p=await prepared(f,{real});
    for(let i=0;i<real;i++)await f.call('submit',i,{taskId:p.views[i].taskId,events:p.logs[i]});
    const receipt=(await f.row()).state.receipt;
    const paid=receipt.results.filter(r=>r.accountId);assert.equal(paid.length,real);assert.ok(paid.every(r=>r.valid&&r.money>0&&r.jobXp>0));
    assert.equal((await payoutRows(f.ids)).rows.length,real);assert.equal(f.events.length,real);
    assert.equal((await db.one('SELECT count(*)::int n FROM v2_job_xp WHERE account_id=$1',[f.ids[2]])).n,0);
  }
});

test('G6g shared guide tourists/route/seed use G6c photo geometry; own job/rank/XP and distinct/same/unknown devices use real planner',async()=>{
  for(const devices of [['a','b'],['same','same'],['known',null],[null,null]]){
    const f=await fixture();f.devices.set(f.ids[0],devices[0]);f.devices.set(f.ids[1],devices[1]);
    // REAL G2 legacy seeding: the guide starts as Thợ, the photographer as Học việc.
    await db.query("INSERT INTO job_levels(account_id,job_id,xp,level) VALUES($1,'guide',800,4)",[f.ids[0]]);
    await f.setup();const p=await prepared(f,{quality:'good'}),photo=p.views[1].task,guide=p.views[0].task;
    assert.equal(photo.brief.groupTour,true);assert.match(photo.brief.description.vi,/cả đoàn trong khung/i);
    assert.equal(photo.seed,guide.seed);assert.deepEqual(photo.tour.task,guide);
    assert.deepEqual(photo.subjects.map(s=>s.id),guide.tourists.map(t=>t.id));
    assert.equal(replayLog(tables,guidePlugin,guide,p.logs[0]).valid,true);
    const scored=replayLog(tables,photoPlugin,{...photo,tour:{...photo.tour,actions:p.logs[0]}},p.logs[1]);assert.equal(scored.quality,1);
    await f.call('submit',1,{taskId:p.views[1].taskId,events:p.logs[1]});
    await f.call('submit',0,{taskId:p.views[0].taskId,events:p.logs[0]});
    const receipt=(await f.row()).state.receipt;assert.equal(receipt.quality,1.125);
    assert.deepEqual(receipt.results.map(r=>r.jobId).sort(),['chup_anh','huong_dan']);
    for(const r of receipt.results){
      const i=f.ids.indexOf(r.accountId),count=devices[i]?new Set(devices.filter(Boolean)).size:0;
      assert.equal(r.groupRealPlayers,count);assert.equal(r.rank,i===0?'tho':'hoc_viec');
      assert.equal((await db.one('SELECT xp FROM v2_job_xp WHERE account_id=$1 AND job_id=$2',[r.accountId,r.jobId])).xp,(i===0?800:0)+r.jobXp);
      const task=await db.one('SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2',[r.accountId,r.taskId]);
      assert.equal(task.job_id,r.jobId);assert.equal(task.status,'done');assert.equal(task.group_id,null);
      assert.deepEqual(task.task.innerTask,i===0?guide:photo,'stored inner tasks remain immutable');
    }
    assert.equal((await db.one("SELECT xp FROM job_levels WHERE account_id=$1 AND job_id='guide'",[f.ids[0]])).xp,800);
    const planner=planMixedSettlement({tables,roleJobs:{huong_dan:'huong_dan',tho_anh:'chup_anh'},members:receipt.inputs});
    for(const result of receipt.results){const expected=planner.members.find(m=>m.accountId===result.accountId);assert.equal(result.money,expected.money);assert.equal(result.jobXp,expected.jobXp);}
    for(const event of f.events){assert.equal(validateBusEvent('v2.shift.done',event),true);assert.equal(Object.keys(event).length,6);assert.match(event.shiftId,/^j4:/);}
  }
});

test('G6g photograph replays the real guide evidence rather than an NPC guide schedule',async()=>{
  const f=await fixture();await f.setup();
  const guide=(await f.call('state')).state.task,photo=(await f.call('state',1)).state.task;
  const moving=guide.stops[1],shotAt=Math.floor((moving.walk.startAtMs+moving.walk.endAtMs)/2);
  const log=photoLog(photo,[],'perfect',shotAt);
  const expected=replayLog(tables,photoPlugin,{...photo,tour:{...photo.tour,actions:[]}},log);
  assert.equal(expected.quality,1.25);
  await f.tick(Math.max(guide.durationMs,photo.durationMs));
  await f.call('submit',0,{taskId:(await f.call('state')).state.taskId,events:[]});
  await f.call('submit',1,{taskId:(await f.call('state',1)).state.taskId,events:log});
  const receipt=(await f.row()).state.receipt;
  assert.equal(receipt.evaluations.tho_anh.quality,expected.quality);
  assert.equal(receipt.evaluations.huong_dan.valid,false);
  assert.equal(receipt.quality,expected.quality);
});

test('G6g photographer state exposes committed guide movement for the shared G6c geometry',async()=>{
  const f=await fixture();await f.setup();const p=await prepared(f);
  await f.call('submit',0,{taskId:p.views[0].taskId,events:p.logs[0]});
  const own=(await f.call('state',1)).state.task;
  assert.deepEqual(own.tour.actions,p.logs[0].filter(e=>['walk_start','walk_end','gather'].includes(e.kind)));
  const sample=p.views[0].task.stops[1].walk.endAtMs;
  assert.deepEqual(tourSim(own.tour.task,own.tour.actions,sample),tourSim(own.tour.task,p.logs[0],sample));
  const reservation=await db.one('SELECT task FROM v2_jobs4_task WHERE task_id=$1',[p.views[1].taskId]);
  assert.deepEqual(reservation.task.innerTask,p.views[1].task,'immutable photo task remains the issued task');
});

test('G6g deadline recovery excludes late evidence and maintenance preserves valid prior receipts',async()=>{
  for(const maintenance of [false,true]){
    const f=await fixture();await f.setup();const p=await prepared(f);
    await f.call('submit',0,{taskId:p.views[0].taskId,events:p.logs[0]});
    const deadline=f.state.deadlineMs;
    while(f.now()<deadline){f.advance(Math.min(25000,deadline-f.now()));if(f.now()<deadline){await f.call('state');await f.call('state',1);}}
    if(maintenance)await createTourPhoto(f.options).finalizeDue();
    else await f.call('submit',1,{taskId:p.views[1].taskId,events:p.logs[1]});
    const row=await f.row(),receipt=row.state.receipt;
    assert.equal(receipt.results.find(r=>r.accountId===f.ids[0]).valid,true);
    assert.equal(receipt.results.find(r=>r.accountId===f.ids[1]).money,0);
    assert.equal((await db.one('SELECT log FROM v2_jobs4_mixed_member WHERE shift_id=$1 AND account_id=$2',[row.id,f.ids[1]])).log.length,0);
    const stable=structuredClone(row);await createTourPhoto(f.options).finalizeDue();assert.deepEqual(await f.row(),stable);
  }
});

test('G6g every tour route and lazy recovery leave ca_tau byte-identical and outsider/wrong-kind state causes zero mutations',async()=>{
  const f=await fixture(3);await f.setup();
  const ca=randomUUID();await db.query("INSERT INTO v2_jobs4_mixed_shift(id,kind,leader,party_id,seed,status,state,scenario,expires_at) VALUES($1,'ca_tau',$2,$3,'private','running','{\"private\":true}','{\"private\":true}',$4)",[ca,f.ids[0],f.party,new Date(f.now()-1)]);
  await db.query("INSERT INTO v2_jobs4_mixed_member(shift_id,account_id,role,log,result) VALUES($1,$2,'ra_hieu','[{\"atMs\":1}]','{\"unchanged\":true}')",[ca,f.ids[0]]);
  const snapshot=async(id)=>({shift:await db.one('SELECT * FROM v2_jobs4_mixed_shift WHERE id=$1',[id]),members:(await db.query('SELECT * FROM v2_jobs4_mixed_member WHERE shift_id=$1 ORDER BY account_id',[id])).rows});
  const before=await snapshot(ca),tourBefore=await snapshot(f.state.shiftId);
  await denied(f.tour.state(f.ids[2],{shiftId:f.state.shiftId}),404);
  await denied(f.tour.submit(f.ids[2],{shiftId:f.state.shiftId,taskId:f.state.taskId,revision:f.state.revision,reqId:'outsider',events:[]}),404);
  assert.deepEqual(await snapshot(f.state.shiftId),tourBefore);
  for(const op of ['state','join','leave','start','submit','cancel']){
    const body={shiftId:ca,...(op==='state'?{}:{revision:0,reqId:'wrong:'+op}),...(op==='join'?{role:'tho_anh'}:{}),...(op==='submit'?{taskId:'j4:'+randomUUID(),events:[]}: {})};
    await denied(f.tour[op](f.ids[0],body),404);
  }
  await denied(f.create('tho_anh','wrong-leader'),403);
  const p=await prepared(f);await f.call('submit',0,{taskId:p.views[0].taskId,events:p.logs[0]});
  await f.call('leave',1);await f.call('state');
  assert.deepEqual(await snapshot(ca),before);
  const done=await snapshot(f.state.shiftId);
  await f.tour.finalizeDue(f.now());
  const port=createPortShips({...f.options,weatherOf:()=>({key:'clear'})});
  for(const op of ['state','join','leave','start','action','submit','cancel']){
    const body={shiftId:f.state.shiftId,...(op==='state'?{}:{reqId:'port:'+op,revision:done.shift.revision}),
      ...(op==='join'?{role:'ra_hieu'}:{}),...(op==='submit'?{round:1,events:[]}:{}),
      ...(op==='action'?{round:1,action:{}}:{})};
    await denied(port[op](f.ids[0],body),404);
  }
  assert.deepEqual(await snapshot(f.state.shiftId),done,'real G3 routes keep the tour receipt intact');
});

test('G6g real ordinary G2 accept/finish/group APIs cannot pay or replace the mixed reservation/evidence',async()=>{
  const f=await fixture();await f.setup();
  const jobs=createJobs4({...f.options,plugins:servicePlugins}),before=await f.row();
  const slot=await db.one('SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2',[f.ids[0],f.state.taskId]);
  assert.equal(slot.job_id,'tour_photo');assert.equal(slot.group_id,null);assert.equal(slot.task.kind,'tour_photo');
  assert.equal(slot.task.shiftId,f.state.shiftId);assert.match(slot.task_id,/^j4:[0-9a-f-]{36}$/);
  const offer=(await jobs.offers(f.ids[0],f.contexts.get(f.ids[0]))).find(o=>o.available);
  await denied(jobs.accept(f.ids[0],{taskId:offer.taskId,reqId:1},f.contexts.get(f.ids[0])),403);
  for(const delta of [0,60000]){
    f.advance(delta);await denied(jobs.finish(f.ids[0],{taskId:slot.task_id,reqId:1,events:guideLog(slot.task.innerTask)},f.contexts.get(f.ids[0])),403);
  }
  for(const op of ['join','leave','start'])await denied(jobs.group[op](f.ids[0],{groupId:f.state.shiftId,reqId:1,...(op==='join'?{role:'huong_dan'}:{})},f.contexts.get(f.ids[0])),404);
  await denied(jobs.group.create(f.ids[0],{jobId:'tour_photo',role:'huong_dan',reqId:1},f.contexts.get(f.ids[0])),400);
  const ordinary=await jobs.group.create(f.ids[0],{jobId:'huong_dan',role:'huong_dan',reqId:1},f.contexts.get(f.ids[0]));
  await denied(jobs.group.start(f.ids[0],{groupId:ordinary.groupId,reqId:2},f.contexts.get(f.ids[0])),403);
  assert.deepEqual(await f.row(),before);assert.deepEqual(await db.one('SELECT * FROM v2_jobs4_task WHERE id=$1',[slot.id]),slot);
  assert.equal((await payoutRows(f.ids)).rows.length,0);
  for(const plugin of [guidePlugin,photoPlugin])assert.equal(replayLog(tables,plugin,slot.task,guideLog(slot.task.innerTask)).valid,false);
});

test('G6g start never expires or rewrites an accepted ca_tau reservation',async()=>{
  const f=await fixture();await f.create();
  const taskId='j4:'+randomUUID();
  await db.query(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,expires_at,min_duration_s)
    VALUES($1,$2,'ca_tau','hoc_viec','port','{"kind":"ca_tau_round"}','accepted',$3,0)`,[f.ids[0],taskId,new Date(f.now()-1)]);
  const before=await db.one('SELECT * FROM v2_jobs4_task WHERE task_id=$1',[taskId]);
  await denied(f.call('start'),403);
  assert.deepEqual(await db.one('SELECT * FROM v2_jobs4_task WHERE task_id=$1',[taskId]),before);
});

test('G6g two instances/restart, lost response, alternate request IDs and concurrent submits pay exactly once',async()=>{
  const f=await fixture(),other=createTourPhoto(f.options);
  const created=await Promise.all([f.create(),other.create(f.ids[0],{role:'huong_dan',reqId:'create'})]);
  assert.equal(created.filter(r=>r.replay).length,1);assert.equal(created[0].state.shiftId,created[1].state.shiftId);
  await f.call('join',1,{role:'tho_anh'});
  const body={shiftId:f.state.shiftId,revision:f.state.revision,reqId:'parallel-start'};
  const starts=await Promise.all([f.tour.start(f.ids[0],body),other.start(f.ids[0],body)]);assert.equal(starts.filter(r=>r.replay).length,1);
  await f.call('state');const p=await prepared(f);
  await f.call('submit',0,{taskId:p.views[0].taskId,events:p.logs[0]});
  const submit={...p.body(1),reqId:'last'};
  const replies=await Promise.all([f.tour.submit(f.ids[1],submit),other.submit(f.ids[1],submit)]);
  assert.equal(replies.filter(r=>r.replay).length,1);
  const stored=await f.row(),xp=(await db.query('SELECT * FROM v2_job_xp WHERE account_id=ANY($1::uuid[]) ORDER BY account_id,job_id',[f.ids])).rows;
  const replay=await createTourPhoto(f.options).submit(f.ids[1],{...submit,reqId:'after-restart',events:[]});
  assert.equal(replay.replay,true);assert.deepEqual(replay.state.result,replies[0].state.result);
  assert.deepEqual(await f.row(),stored);assert.deepEqual((await db.query('SELECT * FROM v2_job_xp WHERE account_id=ANY($1::uuid[]) ORDER BY account_id,job_id',[f.ids])).rows,xp);
  assert.equal((await payoutRows(f.ids)).rows.length,2);assert.equal(f.events.length,2);
});

test('G6g rollback during the second recipient leaves no half-pay, XP, log or terminal receipt',async()=>{
  const f=await fixture();await f.setup();const p=await prepared(f);
  await f.call('submit',0,{taskId:p.views[0].taskId,events:p.logs[0]});const stable=await f.row();
  const xp=(await db.query('SELECT * FROM v2_job_xp WHERE account_id=ANY($1::uuid[]) ORDER BY account_id,job_id',[f.ids])).rows;
  let writes=0;const broken={...db,tx:fn=>db.tx(q=>fn({...q,query:(sql,args)=>{if(sql.startsWith('UPDATE v2_job_xp')&&++writes===2)throw Error('forced_second_xp_failure');return q.query(sql,args);}}))};
  await assert.rejects(createTourPhoto({...f.options,db:broken}).submit(f.ids[1],p.body(1)),/forced_second_xp_failure/);
  assert.deepEqual(await f.row(),stable);assert.deepEqual((await db.query('SELECT * FROM v2_job_xp WHERE account_id=ANY($1::uuid[]) ORDER BY account_id,job_id',[f.ids])).rows,xp);
  assert.equal((await payoutRows(f.ids)).rows.length,0);assert.equal(f.events.length,0);
  await f.tour.submit(f.ids[1],p.body(1));assert.equal((await payoutRows(f.ids)).rows.length,2);
});

test('G6g file-backed database restart retains pending evidence and immutable money/XP receipts',async()=>{
  const original=db,dir=fs.mkdtempSync(path.join(os.tmpdir(),'g6g-durable-'));
  try{
    db=await createDb({driver:'pglite',pgliteDir:dir});await migrate(db);
    const f=await fixture();await f.setup();const p=await prepared(f);
    await f.call('submit',0,{taskId:p.views[0].taskId,events:p.logs[0]});
    const pending=await f.row();await db.close();db=await createDb({driver:'pglite',pgliteDir:dir});
    assert.deepEqual(await f.row(),pending);
    await f.call('submit',1,{taskId:p.views[1].taskId,events:p.logs[1]},createTourPhoto({...f.options,db}));
    const complete=await f.row(),xp=(await db.query('SELECT * FROM v2_job_xp ORDER BY account_id,job_id')).rows;
    await db.close();db=await createDb({driver:'pglite',pgliteDir:dir});
    const replay=await createTourPhoto({...f.options,db}).submit(f.ids[0],{...p.body(0),reqId:'disk-replay'});
    assert.equal(replay.replay,true);assert.deepEqual(await f.row(),complete);
    assert.deepEqual((await db.query('SELECT * FROM v2_job_xp ORDER BY account_id,job_id')).rows,xp);
    assert.equal((await payoutRows(f.ids)).rows.length,2);
  }finally{if(db!==original)await db.close();db=original;fs.rmSync(dir,{recursive:true,force:true});}
});

test('G6g mutation locks accounts sorted before the shift and member tasks, and failed emissions never repay',async()=>{
  const f=await fixture();await f.setup();const p=await prepared(f),locks=[],errors=[];
  const traced={...db,tx:fn=>db.tx(q=>fn({...q,one:(sql,args)=>{if(/FOR UPDATE/.test(sql))locks.push({sql,id:args[0]});return q.one(sql,args);}}))};
  const service=createTourPhoto({...f.options,db:traced,bus:{emit(){throw Error('forced_bus_failure');}},onEmissionError:e=>errors.push(e.message)});
  for(let i=0;i<2;i++){
    locks.length=0;await f.call('submit',i,{taskId:p.views[i].taskId,events:p.logs[i]},service);
    assert.deepEqual(locks.slice(0,2).map(l=>l.id),[...f.ids].sort());
    assert.match(locks[2].sql,/v2_jobs4_mixed_shift/);
    if(i===1)assert.deepEqual(locks.slice(3).map(l=>l.id),[...f.ids].sort());
  }
  assert.equal(errors.length,2);const stable=await f.row();
  await f.call('submit',0,{taskId:p.views[0].taskId,events:[],reqId:'bus-replay'},service);
  assert.deepEqual(await f.row(),stable);assert.equal((await payoutRows(f.ids)).rows.length,2);
});

test('G6g stale revisions, exact fields, original ordering, size/finite bounds and caller task ownership cannot mutate evidence',async()=>{
  const f=await fixture();await f.setup();const p=await prepared(f),before=await f.row(),body=p.body(0);
  for(const extra of [{seed:1},{task:{}},{rank:'chu'},{accountId:f.ids[1]},{deviceId:'a'},{quality:1},{money:1},{duration:480},{speciesId:'river_01'},{weightG:1}])await denied(f.tour.submit(f.ids[0],{...body,...extra}),400);
  await denied(f.tour.submit(f.ids[0],{...body,revision:0}),409);
  await denied(f.tour.submit(f.ids[0],{...body,taskId:p.views[1].taskId}),404);
  for(const events of [[...body.events].reverse(),[{...body.events[0],atMs:NaN}],body.events.map((e,i)=>i?e:{...e,payload:{...e.payload,padding:'x'.repeat(300)}})])
    await denied(f.tour.submit(f.ids[0],{...body,events}),400);
  assert.deepEqual(await f.row(),before);assert.equal((await payoutRows(f.ids)).rows.length,0);
});

test('G6g party/presence/age/canPlay/u18/ordinary work/rank gates are checked at create, join and start',async()=>{
  for(const mode of ['wrong_party','absent','channel','u12','canPlay','daily','u18','jobs3','jobs4']){
    const f=await fixture();await f.create();
    if(mode==='wrong_party')await db.query('DELETE FROM game.party_member WHERE account_id=$1',[f.ids[1]]);
    if(mode==='absent')f.sessions.get(f.ids[1]).entity.x=41;
    if(mode==='channel')f.sessions.get(f.ids[1]).channel=9;
    if(mode==='u12')await db.query("UPDATE accounts SET age_band='u12' WHERE id=$1",[f.ids[1]]);
    if(mode==='canPlay')f.contexts.get(f.ids[1]).canPlay=false;
    if(mode==='daily')f.contexts.get(f.ids[1]).dailyLimitReached=true;
    if(mode==='u18'){await db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1",[f.ids[1]]);f.played.set(f.ids[1],tables.economy.u18.dailyLimitMinutes*60);}
    if(mode==='jobs3')await db.query("INSERT INTO job_contracts(account_id,offer_id,job_id,status,route,expires_at) VALUES($1,$2,'guide','accepted','[]',$3)",[f.ids[1],'j3:'+f.ids[1],new Date(f.now()+60000)]);
    if(mode==='jobs4')await db.query("INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,expires_at,min_duration_s) VALUES($1,$2,'huong_dan','hoc_viec','x','{}','accepted',$3,0)",[f.ids[1],'j4:'+randomUUID(),new Date(f.now()+60000)]);
    await assert.rejects(f.call('join',1,{role:'tho_anh'}),e=>[403,404].includes(e.status),mode);
  }
  const f=await fixture();await f.create();await f.call('join',1,{role:'tho_anh'});
  f.contexts.get(f.ids[1]).canPlay=false;await denied(f.call('start'),403);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_jobs4_task WHERE account_id=ANY($1::uuid[])',[f.ids])).n,0);
  f.contexts.get(f.ids[1]).canPlay=true;await f.call('start');
  const actual=gameTime(start);assert.equal(f.state.task.gameHour,actual.hour+actual.minute/60,'ignores legacy gateway gameHour 23');
  // Current service rows are open 24h; an injected restricted owner table
  // proves the actual shiftWindowOpen seam without inventing a live window.
  const limited=structuredClone(tables);limited.jobs.rows.find(j=>j.id==='huong_dan').shiftWindows=[{start:6,end:18,minRank:'hoc_viec'}];
  const night=await fixture(2,{tables:limited});night.advance(Math.ceil(V2_CLOCK_EPOCH_MS+23/24*GAME_DAY_S*1000)-night.now());
  await denied(night.create(),403);
  const closing=await fixture(2,{tables:limited});closing.advance(Math.ceil(V2_CLOCK_EPOCH_MS+(17+55/60)/24*GAME_DAY_S*1000)-closing.now());
  await closing.create();closing.advance(60000);await denied(closing.call('start'),403);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_jobs4_task WHERE account_id=$1',[closing.ids[0]])).n,0);
});

test('G6g nonleader start/cancel, changed party leader and wrong-party state perform zero mutations',async()=>{
  const f=await fixture();await f.create();await f.call('join',1,{role:'tho_anh'});const before=await f.row();
  await denied(f.call('start',1),403);await denied(f.call('cancel',1),403);assert.deepEqual(await f.row(),before);
  await db.query('UPDATE game.party SET leader_id=$2 WHERE id=$1',[f.party,f.ids[1]]);
  await denied(f.call('start'),403);await denied(f.call('cancel'),403);assert.deepEqual(await f.row(),before);
  await db.query('DELETE FROM game.party_member WHERE account_id=$1',[f.ids[0]]);
  await denied(f.call('state'),404);assert.deepEqual(await f.row(),before);
});

test('G6g eligibility lost after valid submit is checked again for every recipient immediately before settlement',async()=>{
  for(const mode of ['authority','age','u18','status','party']){
    const f=await fixture();await f.setup();const p=await prepared(f);
    await f.call('submit',0,{taskId:p.views[0].taskId,events:p.logs[0]});
    assert.equal((await f.row()).state.receipt,null);
    if(mode==='authority')f.contexts.get(f.ids[0]).canPlay=false;
    if(mode==='age')await db.query("UPDATE accounts SET age_band='u12' WHERE id=$1",[f.ids[0]]);
    if(mode==='u18'){await db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1",[f.ids[0]]);f.played.set(f.ids[0],tables.economy.u18.dailyLimitMinutes*60);}
    if(mode==='status')await db.query("UPDATE accounts SET status='banned' WHERE id=$1",[f.ids[0]]);
    if(mode==='party')await db.query('DELETE FROM game.party_member WHERE account_id=$1',[f.ids[0]]);
    await f.call('submit',1,{taskId:p.views[1].taskId,events:p.logs[1]},createTourPhoto(f.options));
    const receipt=(await f.row()).state.receipt, r=receipt.results.find(r=>r.accountId===f.ids[0]);
    assert.equal(receipt.evaluations.huong_dan.valid,true,'prior honest log remains valid');
    assert.equal(r.money,0);assert.equal(r.jobXp,0);assert.ok(r.flags.includes('not_eligible'));
    assert.equal(receipt.results.find(r=>r.accountId===f.ids[1]).valid,true);
  }
});

test('G6g AFK, invalid, withdrawn, disconnected and cancelled real members earn zero; another poll never refreshes them',async()=>{
  for(const mode of ['afk','invalid','withdrawn','disconnect','cancel']){
    const f=await fixture();await f.setup();
    if(mode==='disconnect'){
      const before=(await f.row()).state.members.find(m=>m.accountId===f.ids[1]).lastSeenMs;
      await f.tick(75000,[f.ids[0]]);
      const member=(await f.row()).state.members.find(m=>m.accountId===f.ids[1]);assert.equal(member.lastSeenMs,before);assert.equal(member.disconnected,true);
      await f.call('state',1);assert.equal((await f.row()).state.members.find(m=>m.accountId===f.ids[1]).disconnected,true);
      await f.tick(f.state.deadlineMs-f.now(),[f.ids[0]]);
    }else{
      const p=await prepared(f);
      if(mode==='afk')f.contexts.get(f.ids[1]).jobIdleMs=tables.economy.afkMs;
      if(mode==='withdrawn')await f.call('leave',1);
      else if(mode==='cancel')await f.call('cancel');
      else await f.call('submit',1,{taskId:p.views[1].taskId,events:mode==='invalid'?[]:p.logs[1]});
      if(mode!=='cancel')await f.call('submit',0,{taskId:p.views[0].taskId,events:p.logs[0]});
    }
    const receipt=(await f.row()).state.receipt;assert.ok(Number.isFinite(receipt.quality));
    const r=receipt.results.find(r=>r.accountId===f.ids[1]);assert.equal(r.money,0,mode);assert.equal(r.jobXp,0,mode);
    if(mode==='cancel'||mode==='disconnect'){
      assert.ok(receipt.results.every(r=>r.money===0&&r.jobXp===0));
      assert.equal(receipt.quality,tables.economy.quality.min);
    }
    assert.equal(f.events.some(e=>e.accountId===f.ids[1]),false);
  }
});

test('G6g lazy deadline, missing members and real G2 expiry/cancel-row races recover only from mixed receipts',async()=>{
  for(const mode of ['expire','cancelled','missing','deleted']){
    const f=await fixture();await f.setup();const p=await prepared(f);
    await f.call('submit',0,{taskId:p.views[0].taskId,events:p.logs[0]});
    if(mode==='cancelled')await db.query("UPDATE v2_jobs4_task SET status='cancelled',revision=revision+1 WHERE task_id=$1",[p.views[0].taskId]);
    if(mode==='missing')await db.query('DELETE FROM v2_jobs4_mixed_member WHERE shift_id=$1 AND account_id=$2',[f.state.shiftId,f.ids[1]]);
    if(mode==='deleted')await db.query('DELETE FROM accounts WHERE id=$1',[f.ids[1]]);
    const deadline=f.state.deadlineMs;
    while(f.now()<deadline){f.advance(Math.min(25000,deadline-f.now()));
      if(f.now()===deadline)break;
      await f.call('state');if(!['missing','deleted'].includes(mode))await f.call('state',1);
    }
    if(mode==='expire')await db.tx(q=>expireTasks(q,f.ids[0],f.now()+10*60000));
    const restarted=createTourPhoto(f.options);
    await Promise.all([restarted.state(f.ids[0],{shiftId:f.state.shiftId}),createJobs4({...f.options,plugins:servicePlugins}).state(f.ids[0],f.contexts.get(f.ids[0]))]);
    const row=await f.row(),receipt=row.state.receipt,r=receipt.results.find(r=>r.accountId===f.ids[0]);
    assert.equal(r.valid,true,JSON.stringify(r));assert.ok(r.money>0);assert.equal(receipt.results.find(r=>r.accountId===f.ids[1]).money,0);
    const rowTask=await db.one('SELECT * FROM v2_jobs4_task WHERE task_id=$1',[r.taskId]);assert.equal(rowTask.status,'done');assert.equal(rowTask.job_id,'huong_dan');
    await restarted.submit(f.ids[0],{...p.body(0),reqId:'replay-after-expire'});
    assert.deepEqual(await f.row(),row);assert.equal((await payoutRows(f.ids)).rows.length,1);
  }
});

test('G6g real G2 history, soft/daily caps and u18 XP flow through the imported planner without another wage formula',async()=>{
  const f=await fixture();await db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1",[f.ids[0]]);await f.setup();
  for(const source of ['job_wage','job4_wage','svc_wage'])await db.query('INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at) VALUES($1,$2,$3,500000,0,1,$4)',[f.ids[0],source+f.ids[0],source,new Date(f.now())]);
  const p=await prepared(f);await f.call('submit',0,{taskId:p.views[0].taskId,events:p.logs[0]});await f.call('submit',1,{taskId:p.views[1].taskId,events:p.logs[1]});
  const receipt=(await f.row()).state.receipt,input=receipt.inputs.find(i=>i.accountId===f.ids[0]);
  assert.equal(input.earnedToday,3*500000);assert.equal(input.isMinor,true);assert.equal(input.playedMinutesToday,0);
  const expected=planMixedSettlement({tables,roleJobs:{huong_dan:'huong_dan',tho_anh:'chup_anh'},members:receipt.inputs});
  for(const r of receipt.results){const e=expected.members.find(e=>e.accountId===r.accountId);assert.equal(r.money,e.money);assert.equal(r.jobXp,e.jobXp);}
  assert.equal(receipt.results.find(r=>r.accountId===f.ids[0]).u18Active,true);
  assert.equal(vnDay(f.now()),vnDay(start));
});

test('G6g HTTP registration provides 7 real routes, strict bounded bodies/query, identity/safe and cleanup',async()=>{
  const f=await fixture(),http=createRouter(),services={auth:{verifyAccess:async token=>({sub:token})},quest3Authority:f.options.authority,playtime:f.options.playtime,social:f.options.authority},stops=[];
  const app={db,http,config:{v2:{enabled:true}},nowMs:f.now,has:n=>n in services,get:n=>services[n],provide:(n,v)=>services[n]=v,onStop:fn=>stops.push(fn)};
  await register(app,{...f.options,enabled:true});await registerJobs4(app,{tables,plugins:servicePlugins,enabled:true});
  const request=async(path,{account=f.ids[0],method='POST',body={},raw,query=''}={})=>{
    let result;const res={sent:false,aborted:false,send(status,headers,text){this.sent=true;result={status,body:text?JSON.parse(text):null};}};
    await http.handle({method,path,query,headers:account?{authorization:'Bearer '+account}:{},body:async()=>raw??Buffer.from(JSON.stringify(body))},res);return result;
  };
  const prefix='/v1/jobs4/service/tour/';assert.equal(http.routes.filter(r=>r.includes(prefix)).length,7);
  for(const op of ['create','join','leave','start','submit','cancel'])assert.equal((await request(prefix+op,{account:null})).status,401);
  assert.equal((await request(prefix+'state',{method:'GET',account:null})).status,401);
  const c=await request(prefix+'create',{body:{role:'huong_dan',reqId:'http'}});assert.equal(c.status,200);let s=c.body.state;
  assert.equal((await request(prefix+'state',{method:'GET',query:'shiftId='+s.shiftId+'&shiftId='+s.shiftId})).status,400);
  assert.equal((await request(prefix+'state',{method:'GET',query:'shiftId='+s.shiftId+'&seed=1'})).status,400);
  assert.equal((await request(prefix+'start',{query:'x=1',body:{shiftId:s.shiftId,revision:s.revision,reqId:'start'}})).status,400);
  const a=await request(prefix+'start',{body:{shiftId:s.shiftId,revision:s.revision,reqId:'start'}});assert.equal(a.status,200);s=a.body.state;
  const slot=await db.one('SELECT * FROM v2_jobs4_task WHERE task_id=$1',[s.taskId]);
  assert.equal((await request('/v1/jobs4/finish',{body:{taskId:s.taskId,reqId:1,events:[]}})).status,403);
  assert.deepEqual((await db.one('SELECT task FROM v2_jobs4_task WHERE task_id=$1',[s.taskId])).task,slot.task);
  for(const op of ['join','leave','start','submit','cancel']){
    const body={shiftId:s.shiftId,revision:s.revision,reqId:'extra:'+op,...(op==='join'?{role:'tho_anh'}:{}),...(op==='submit'?{taskId:s.taskId,events:[]}:{}),quality:1};
    assert.equal((await request(prefix+op,{body})).status,400);
  }
  const body={shiftId:s.shiftId,taskId:s.taskId,revision:s.revision,reqId:'byte-boundary:đoàn',events:[]},json=Buffer.from(JSON.stringify(body));
  const exact=Buffer.concat([json,Buffer.alloc(262144-json.length,32)]);
  assert.notEqual((await request(prefix+'submit',{raw:exact})).status,413);
  assert.equal((await request(prefix+'submit',{raw:Buffer.concat([exact,Buffer.from(' ')])})).status,413);
  assert.equal(stops.length,1);await stops[0]();
  assert.equal((await request(prefix+'state',{method:'GET',query:'shiftId='+s.shiftId})).status,503);
});

test('G6g flag off/default/explicit false expose 404 and make zero app, DB, bus or timer calls',async()=>{
  let calls=0;const old=process.env.V2_ENABLED;
  const forbidden=new Proxy({}, {get(){calls++;throw Error('disabled_dependency');}});
  try{
    process.env.V2_ENABLED='1';await register(forbidden,{enabled:false});
    for(const flag of [undefined,'0']){
      if(flag===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=flag;
      const app=new Proxy({config:{}},{get(t,k){if(k==='config')return t[k];calls++;throw Error('disabled_dependency');}});await register(app);
    }
    process.env.V2_ENABLED='1';await register({config:{v2:{enabled:false}},db:forbidden});
    const http=createRouter();await register({config:{},http},{enabled:false});
    let status;await http.handle({method:'GET',path:'/v1/jobs4/service/tour/state',query:'',headers:{}},{sent:false,send:s=>status=s});assert.equal(status,404);
    assert.equal(calls,0);
  }finally{if(old===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=old;}
});
