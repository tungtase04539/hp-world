import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createJobs4} from '../src/game/jobs4/index.js';
import {createServiceJobs4} from '../src/game/jobs4/service.js';
import {servicePlugins} from '../../js/shared/v2/jobs/service/index.js';
import {createJobHost,settle,groupOutcome} from '../../js/shared/v2/jobs/host.js';
import {rollCatches} from '../../js/shared/v2/jobs/service/fish_catch.js';
import {validateBusEvent} from '../../js/shared/v2/bus_events.js';
import {createV2Bus} from '../src/game/v2/bus.js';
import {tables,atHour,serviceContext,serviceLog} from '../../tests/v2/g6f_contract.test.mjs';

let db;
before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);});
after(async()=>db?.close());
export async function fixture({onCatches,bus,repairBatchSize,log,database=db}={}){
 let at=atHour(10);const account=(await database.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
 const ctx=serviceContext(),service=createServiceJobs4({db:database,now:()=>at,onCatches,repairBatchSize,log});
 const policies=Object.fromEntries(servicePlugins.map(p=>[p.id,{offerContext:async(q,o)=>({...await service.serviceCtx(q,o.account),now:o.at})}]));
 const jobs=createJobs4({db:database,tables,plugins:servicePlugins,policies,now:()=>at,bus});
 const offer=async(jobId='ngu_dan_song')=>(await jobs.offers(account,ctx)).find(o=>o.jobId===jobId);
 const complete=async(jobId='ngu_dan_song',extra={})=>{
  const o=await offer(jobId);assert.equal(o.available,true,o.reason);await jobs.accept(account,{taskId:o.taskId,reqId:1},ctx);
  const events=serviceLog(o.task);at+=events.at(-1).atMs;
  const result=await jobs.finish(account,{taskId:o.taskId,reqId:2,events},{...ctx,...extra});
  return {offer:o,events,result,event:{accountId:account,shiftId:o.taskId,jobId,quality:result.quality||1,valid:result.valid,amount:result.money}};
 };
 return {account,ctx,service,jobs,offer,complete,now:()=>at,advance:ms=>at+=ms};
}

test('G6f migration239 fresh apply, repeat runner, checksum, grams constraint, cascade and public RLS',async()=>{
 const source=fs.readFileSync(new URL('../src/db/migrations/239_fish_catch.sql',import.meta.url),'utf8');
 assert.equal((await db.one('SELECT checksum FROM schema_migrations WHERE version=239')).checksum,createHash('sha256').update(source.replaceAll('\r\n','\n')).digest('hex'));
 assert.deepEqual((await migrate(db)).applied,[]);
 const r=await db.one("SELECT relrowsecurity FROM pg_class WHERE oid='v2_fish_catch'::regclass");assert.equal(r.relrowsecurity,true);
 const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 await assert.rejects(db.query("INSERT INTO v2_fish_catch VALUES($1,'j4:test',0,'river_01',-1,false,now())",[id]),/check constraint/);
 await db.query("INSERT INTO v2_fish_catch VALUES($1,'j4:test',0,'river_01',123,false,now())",[id]);
 await db.query('DELETE FROM accounts WHERE id=$1',[id]);assert.equal((await db.one("SELECT count(*)::int n FROM v2_fish_catch WHERE task_id='j4:test'")).n,0);
 assert.match(source,/CREATE INDEX[\s\S]*account_id\s*,\s*species_id\s*,\s*weight_g DESC/i);
 assert.equal((source.match(/CREATE TABLE/g)||[]).length,1);
});
test('G6f migration239 game schema receives the real runner RLS/role/FK guard',async()=>{
 const game=await createDb({driver:'pglite',pgliteDir:'memory'});
 try{
  await game.exec('CREATE SCHEMA game; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game; SET search_path=game,pg_catalog,pg_temp;');game.schema='game';
  await migrate(game);assert.deepEqual((await migrate(game)).applied,[]);
  const r=await game.one("SELECT relrowsecurity,relforcerowsecurity FROM pg_class WHERE oid='game.v2_fish_catch'::regclass");assert.deepEqual(r,{relrowsecurity:true,relforcerowsecurity:true});
  const policies=(await game.query("SELECT roles FROM pg_policies WHERE schemaname='game' AND tablename='v2_fish_catch'")).rows;assert.equal(policies.length,1);assert.deepEqual(policies[0].roles,['hp_game']);
  assert.equal((await game.one("SELECT count(*)::int n FROM pg_constraint WHERE conrelid='game.v2_fish_catch'::regclass AND confrelid='game.accounts'::regclass AND confdeltype='c'")).n,1);
  assert.equal((await game.one("SELECT has_table_privilege('anon','game.v2_fish_catch','SELECT') allowed")).allowed,false);
 }finally{await game.close();}
});
test('G6f online all six offer, accept, reject early finish, finish, pay and XP equal real G2 settle',async()=>{
 for(const p of servicePlugins){
  const f=await fixture(),o=await f.offer(p.id),events=serviceLog(o.task);
  assert.equal(o.available,true,o.reason);await f.jobs.accept(f.account,{taskId:o.taskId,reqId:1},f.ctx);
  await assert.rejects(f.jobs.finish(f.account,{taskId:o.taskId,reqId:2,events},f.ctx),/not_eligible/);
  f.advance(events.at(-1).atMs);const result=await f.jobs.finish(f.account,{taskId:o.taskId,reqId:2,events},f.ctx);
  const evaluation=createJobHost({tables,plugins:servicePlugins}).evaluate({jobId:p.id,task:o.task,events,elapsedS:events.at(-1).atMs/1000});
  const expected=settle(tables,{evaluation,rank:o.rank,jobId:p.id,modifiers:o.modifiers,accountAgeMs:f.now()-f.ctx.accountCreatedAt});
  assert.equal(result.valid,true,p.id+JSON.stringify(result));assert.equal(result.money,expected.money);assert.equal(result.jobXp,expected.jobXp);
  const ledger=await db.one('SELECT count(*)::int n,sum(amount)::int amount FROM wallet_ledger WHERE account_id=$1',[f.account]);assert.equal(ledger.n,1);assert.equal(ledger.amount,result.money);
  assert.equal((await db.one('SELECT xp FROM v2_job_xp WHERE account_id=$1 AND job_id=$2',[f.account,p.id])).xp,result.jobXp);
 }
});
test('G6f passport provider is account scoped, canonical and never unlocks all stories',async()=>{
 const a=await fixture(),b=await fixture();assert.deepEqual(await a.service.serviceCtx(db,a.account),{soUnlocked:[]});
 await db.query("INSERT INTO passport_stamps(account_id,landmark_id) VALUES($1,'opera')",[a.account]);
 assert.deepEqual(await a.service.serviceCtx(db,a.account),{soUnlocked:['so.cong_trinh.ct01','so.cong_trinh.ct07']});assert.deepEqual(await a.service.serviceCtx(db,b.account),{soUnlocked:[]});
 const custom=createServiceJobs4({db,soProvider:async(q,id)=>{assert.equal(q,db);assert.equal(id,b.account);return ['so.stories.cc01'];}});
 assert.deepEqual(await custom.serviceCtx(db,b.account),{soUnlocked:['so.stories.cc01']});
});
test('G6f public task_id lookup, strict six-field bus, duplicate emits and concurrent repair call confirmation exactly once',async()=>{
 const bus=createV2Bus(),calls=[];const onCatches=async(q,id,catches)=>{calls.push({id,catches});assert.ok(q!==db);};
 const f=await fixture({bus,onCatches}),otherInstance=createServiceJobs4({db,onCatches});
 const done=await f.complete();assert.equal(validateBusEvent('v2.shift.done',done.event),true);
 const row=await db.one('SELECT id,task_id FROM v2_jobs4_task WHERE task_id=$1',[done.offer.taskId]);assert.notEqual(row.id,row.task_id);
 const before=await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1',[f.account]);
 assert.equal(bus.emit('v2.shift.done',{...done.event,extra:true}),false);
 await Promise.all([f.service.recordCatches({...done.event,quality:.8,amount:0}),otherInstance.recordCatches(done.event),f.service.syncCatches(f.account),otherInstance.syncCatches(f.account)]);
 const catches=rollCatches({task:done.offer.task,quality:done.result.quality});assert.equal((await db.one('SELECT count(*)::int n FROM v2_fish_catch WHERE account_id=$1',[f.account])).n,catches.length);
 assert.equal(calls.length,1);assert.equal(calls[0].id,f.account);assert.deepEqual(calls[0].catches,catches.map(({speciesId,soId,weightG})=>({speciesId,soId,weightG})));
 assert.deepEqual(await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1',[f.account]),before);
 const other=await fixture();for(const forged of [{...done.event,accountId:other.account},{...done.event,shiftId:row.id},{...done.event,valid:false},{...done.event,jobId:'sua_xe'}])assert.equal((await f.service.recordCatches(forged)).inserted,0);
});
test('G6f valid non-perfect catches retain final result precision across the numeric(4,3) task column',async()=>{
 for(const mode of ['event','repair','mismatch']){
  const confirmed=[],f=await fixture({onCatches:async(_q,id,catches)=>{confirmed.push({id,catches});}});
  const o=await f.offer();await f.jobs.accept(f.account,{taskId:o.taskId,reqId:1},f.ctx);
  const events=serviceLog(o.task),hook=events.find(e=>e.kind==='hook');assert.ok(hook);
  hook.atMs+=220;hook.reactionMs+=220;f.advance(events.at(-1).atMs);
  const result=await f.jobs.finish(f.account,{taskId:o.taskId,reqId:2,events},f.ctx);
  assert.equal(result.valid,true);assert.ok(result.quality<1.25);
  const row=await db.one('SELECT quality,result FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2',[f.account,o.taskId]);
  assert.notEqual(Number(row.quality),result.quality,'exercise real DB rounding, not a synthetic payload');
  assert.equal(row.result.quality,result.quality);
  if(mode==='mismatch'){
   await db.query('UPDATE v2_jobs4_task SET quality=.8 WHERE account_id=$1 AND task_id=$2',[f.account,o.taskId]);
   assert.equal((await f.service.syncCatches(f.account)).inserted,0);assert.deepEqual(confirmed,[]);continue;
  }
  const expected=rollCatches({task:o.task,quality:result.quality});
  const recorded=mode==='event'?await f.service.recordCatches({accountId:f.account,shiftId:o.taskId,jobId:o.jobId,quality:.8,valid:true,amount:0}):await f.service.syncCatches(f.account);
  assert.equal(recorded.inserted,expected.length,mode);
  assert.deepEqual(confirmed,[{id:f.account,catches:expected.map(({speciesId,soId,weightG})=>({speciesId,soId,weightG}))}]);
 }
});
test('G6f callback rollback/retry and one-shot afterCommit happen only after outer commit, never replay',async()=>{
 let fail=true,attempts=0,notifications=0;const errors=[];
 const f=await fixture({log:{warn:(...args)=>errors.push(args)},onCatches:async(q,id)=>{
  attempts++;assert.ok((await q.one('SELECT count(*)::int n FROM v2_fish_catch WHERE account_id=$1',[id])).n>0);
  if(fail)throw Error('confirmation_failed');
  return async()=>{notifications++;assert.ok((await db.one('SELECT count(*)::int n FROM v2_fish_catch WHERE account_id=$1',[id])).n>0);throw Error('notification_failed');};
 }});
 const done=await f.complete();await assert.rejects(f.service.recordCatches(done.event),/confirmation_failed/);
 assert.equal((await db.one('SELECT count(*)::int n FROM v2_fish_catch WHERE account_id=$1',[f.account])).n,0);assert.equal(notifications,0);
 fail=false;await f.service.recordCatches(done.event);await f.service.recordCatches(done.event);assert.equal(attempts,2);assert.equal(notifications,1);assert.equal(errors.length,1);
 assert.equal((await db.one('SELECT status FROM v2_jobs4_task WHERE task_id=$1',[done.offer.taskId])).status,'done');
});
test('G6f lost events/restart repair uses original finish time, bounded batches converge and mass ranges are half open',async()=>{
 const f=await fixture();const finished=[];
 for(let i=0;i<3;i++)finished.push(await f.complete());
 let calls=0;const repaired=createServiceJobs4({db,now:()=>f.now()+86400000,repairBatchSize:1,onCatches:async()=>{calls++;}});
 const states=[];for(let i=0;i<3;i++)states.push(await repaired.syncCatches(f.account));
 assert.deepEqual(states.map(s=>s.remaining),[2,1,0]);assert.equal(calls,3);
 for(const done of finished){const time=await db.one('SELECT caught_at FROM v2_fish_catch WHERE task_id=$1 LIMIT 1',[done.offer.taskId]);assert.equal(new Date(time.caught_at).getTime(),atHour(10)+finished.slice(0,finished.indexOf(done)+1).reduce((n,d)=>n+d.events.at(-1).atMs,0));}
 const catches=await repaired.fishCatches(db,{accountIds:[f.account],fromMs:atHour(10),toMs:f.now()});
 const last=rollCatches({task:finished.at(-1).offer.task,quality:finished.at(-1).result.quality});
 const all=(await db.query('SELECT weight_g,caught_at FROM v2_fish_catch WHERE account_id=$1',[f.account])).rows;
 assert.equal(catches.length,all.length-last.length);assert.ok(catches.every(c=>c.accountId===f.account&&Number.isInteger(c.weightG)&&c.atMs<f.now()));
 const records=await repaired.fishRecords(db,f.account);assert.ok(Object.values(records).every(Number.isInteger));
 assert.deepEqual(await repaired.fishCatches(db,{accountIds:[],fromMs:0,toMs:f.now()+1}),[]);
});
test('G6f non-fishing, invalid, unfinished and AFK completions cannot mint catches',async()=>{
 for(const jobIdleMs of [tables.economy.afkMs,0]){
  const f=await fixture(),done=await f.complete(jobIdleMs?'ngu_dan_song':'sua_xe',{jobIdleMs});
  await f.service.recordCatches({...done.event,jobId:'ngu_dan_song',valid:true,quality:1.25});await f.service.syncCatches(f.account);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_fish_catch WHERE account_id=$1',[f.account])).n,0);
 }
 const f=await fixture(),o=await f.offer();await f.service.recordCatches({accountId:f.account,shiftId:o.taskId,jobId:'ngu_dan_song',valid:true,quality:1.25,amount:0});
 assert.equal((await db.one('SELECT count(*)::int n FROM v2_fish_catch WHERE account_id=$1',[f.account])).n,0);
});

test('G6f task roster takes authority over a conflicting night puller-count policy',async()=>{
 const f=await fixture();f.advance(atHour(23)-f.now());
 const id=f.account,party=(await db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id',[id])).id;
 await db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)',[id,party]);
 await db.query("INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,'ngu_dan_song',10500,10)",[id]);
 const jobs=createJobs4({db,tables,plugins:servicePlugins,now:f.now,
  policies:{ngu_dan_song:{offerContext:()=>({now:f.now(),pullers:2,groupTask:'night_net'})}},
  authority:{sessionOf:()=>({channel:1,entity:{x:0,z:0}})}});
 const group=await jobs.group.create(id,{jobId:'ngu_dan_song',role:'keo_luoi_1',reqId:1},f.ctx);
 const start=await jobs.group.start(id,{groupId:group.groupId,reqId:2},f.ctx);
 assert.equal(start.tasks[0].task.slots.length,group.roles.length);
});

test('G6f real stall_pair 1/2 and night_net 1/2/3/4: permissions, NPC fill, shared quality and unknown-device wages',async()=>{
 for(const [jobId,counts] of [['ban_hang_cho',[1,2]],['ngu_dan_song',[1,2,3,4]]])for(const count of counts){
  let at=atHour(jobId==='ngu_dan_song'?23:8);const ids=[];
  for(let i=0;i<Math.max(2,count);i++)ids.push((await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id);
  const party=(await db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id',[ids[0]])).id;
  const ctx=serviceContext(jobId==='ngu_dan_song'?23:8),policy=jobId==='ngu_dan_song'?{groupTask:'night_net'}:{groupTask:'stall_pair'};
  for(const id of ids){
   await db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)',[id,party]);
   if(jobId==='ngu_dan_song')await db.query("INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,$2,10500,10)",[id,jobId]);
  }
  const devices=ids.map((_,i)=>i===count-1?null:'g6f-device-'+i);
  const jobs=createJobs4({db,tables,plugins:servicePlugins,now:()=>at,
   policies:{[jobId]:{offerContext:()=>({...policy,now:at})}},authority:{context:()=>ctx,sessionOf:()=>({channel:1,entity:{x:0,z:0}}),deviceIdOf:id=>devices[ids.indexOf(id)]}});
  const roles=jobId==='ngu_dan_song'?['keo_luoi_1','keo_luoi_2','keo_luoi_3','keo_luoi_4']:['bay','chao'];
  const group=await jobs.group.create(ids[0],{jobId,role:roles[0],reqId:1},ctx);
  for(let i=1;i<count;i++)await jobs.group.join(ids[i],{groupId:group.groupId,role:roles[i],reqId:2},ctx);
  await assert.rejects(jobs.group.start(ids[1],{groupId:group.groupId,reqId:3},ctx),/not_party_leader/);
  const start=await jobs.group.start(ids[0],{groupId:group.groupId,reqId:3},ctx);
  assert.equal(start.roles.filter(r=>r.npc).length,roles.length-count);
  const tasks=ids.slice(0,count).map(id=>start.tasks.find(t=>t.accountId===id));
  const logs=tasks.map(o=>serviceLog(o.task));
  if(jobId==='ngu_dan_song'&&count>1)for(const e of logs[1].filter(e=>e.kind==='pull')){e.atMs+=220;e.reactionMs+=220;}
  const host=createJobHost({tables,plugins:servicePlugins}),duration=Math.max(...logs.map(l=>l.at(-1).atMs));
  await assert.rejects(jobs.finish(ids[0],{taskId:tasks[0].taskId,reqId:4,events:logs[0]},ctx),/not_eligible/);
  at+=duration;
  const evaluations=tasks.map((o,i)=>host.evaluate({jobId,task:o.task,events:logs[i],elapsedS:duration/1000}));
  assert.ok(evaluations.every(e=>e.valid),JSON.stringify(evaluations));
  const outcome=groupOutcome(tables,{roles:start.roles,members:ids.slice(0,count).map((id,i)=>({accountId:id,role:roles[i],deviceId:devices[i],evaluation:evaluations[i]}))});
  for(let i=0;i<count;i++)await jobs.finish(ids[i],{taskId:tasks[i].taskId,reqId:4,events:logs[i]},ctx);
  for(let i=0;i<count;i++){
   const result=await jobs.finish(ids[i],{taskId:tasks[i].taskId,reqId:5,events:logs[i]},ctx),o=tasks[i],payment=outcome.payments[i];
   const expected=settle(tables,{evaluation:{...evaluations[i],quality:outcome.quality},jobId,rank:o.rank,modifiers:o.modifiers,accountAgeMs:at-ctx.accountCreatedAt,groupRealPlayers:payment.groupRealPlayers,roleShare:payment.roleShare});
   assert.equal(result.quality,outcome.quality);assert.equal(result.money,expected.money);assert.equal(result.jobXp,expected.jobXp);
   if(devices[i]===null)assert.equal(payment.bonus,0);
  }
 }
});

test('G6f rank/night gates, musician cap and time/weather briefs are evaluated at offer',async()=>{
 const f=await fixture();
 await f.jobs.offers(f.account,f.ctx);
 await db.query("UPDATE v2_job_xp SET xp=10500 WHERE account_id=$1 AND job_id IN ('nghe_si','ngu_dan_song','chup_anh')",[f.account]);
 await db.query("UPDATE v2_jobs4_task SET status='cancelled' WHERE account_id=$1 AND status='offered'",[f.account]);
 const day=await f.jobs.offers(f.account,{...f.ctx,venues:['nghe_si']});
 assert.equal(day.find(o=>o.jobId==='nghe_si').rank,'tho');assert.equal(day.find(o=>o.jobId==='ngu_dan_song').available,false);
 assert.equal(day.find(o=>o.jobId==='chup_anh').available,false);
 f.advance(atHour(23)-f.now());
 const night=await f.jobs.offers(f.account,{...f.ctx,weatherState:'showers'});
 assert.equal(night.find(o=>o.jobId==='ngu_dan_song').available,true);assert.equal(night.find(o=>o.jobId==='chup_anh').available,true);
 const fisher=servicePlugins.find(p=>p.id==='ngu_dan_song');assert.equal(fisher.makeTask(1,'hoc_viec',{...f.ctx,groupTask:'night_net',now:f.now()}).code,'rank_locked');
});

test('G6f afterCommit is discarded when outer catch commit fails; state retry confirms once',async()=>{
 const f=await fixture(),done=await f.complete();let notifications=0,attempts=0;
 const database={...db,tx:fn=>db.tx(async q=>{await fn(q);throw Error('outer_commit_failed');})};
 const callback=async()=>{attempts++;return()=>{notifications++;};};
 const failing=createServiceJobs4({db:database,onCatches:callback});
 await assert.rejects(failing.recordCatches(done.event),/outer_commit_failed/);assert.equal(notifications,0);
 assert.equal((await db.one('SELECT count(*)::int n FROM v2_fish_catch WHERE account_id=$1',[f.account])).n,0);
 await createServiceJobs4({db,onCatches:callback}).syncCatches(f.account);assert.equal(attempts,2);assert.equal(notifications,1);
});

test('G6f bounded repair reports malformed rows and does not starve later valid finishes',async()=>{
 const f=await fixture();const bad=await f.complete(),good=await f.complete();
 await db.query('UPDATE v2_jobs4_task SET task=$2 WHERE account_id=$1 AND task_id=$3',[f.account,JSON.stringify({kind:'forged'}),bad.offer.taskId]);
 const service=createServiceJobs4({db,repairBatchSize:1});
 const first=await service.syncCatches(f.account);assert.equal(first.processed,1);assert.equal(first.skipped,1);assert.equal(first.remaining,2);assert.equal(first.remainingAtLeast,true);
 const second=await service.syncCatches(f.account);assert.equal(second.processed,1);assert.ok(second.inserted>0);assert.equal(second.skipped,0);assert.equal(second.remaining,1);
 assert.equal((await db.one('SELECT count(*)::int n FROM v2_fish_catch WHERE task_id=$1',[bad.offer.taskId])).n,0);
 assert.ok((await db.one('SELECT count(*)::int n FROM v2_fish_catch WHERE task_id=$1',[good.offer.taskId])).n>0);
});
