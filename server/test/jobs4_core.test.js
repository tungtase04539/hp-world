import test, {before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createJobs4,seedLegacyXpSql} from '../src/game/jobs4/index.js';
import {history,JOB_DAILY_CAP_CONTRACT} from '../src/game/jobs4/pay.js';
import {ledger} from '../src/game/quest3_store.js';
import {loadTables} from '../../tests/v2/harness.mjs';
import {dummyPlugin,goodEvents} from '../../tests/v2/fixtures/dummy_plugin.mjs';
import {createJobHost,settle} from '../../js/shared/v2/jobs/host.js';
import {dailyCap,shiftPay,jobXp} from '../../js/shared/v2/econ.js';
import {validateBusEvent} from '../../js/shared/v2/bus_events.js';
import {createV2Bus} from '../src/game/v2/bus.js';
import {realMsUntilGameHour} from '../../js/shared/v2/clock.js';
const tables=loadTables(),host=createJobHost({tables,plugins:[dummyPlugin]});
let db,initialMigration;
before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});initialMigration=await migrate(db);});
after(async()=>{await db?.close();});
async function fixture({plugins=[dummyPlugin],age='18+',played=0,bus,db:database=db}={}){
 let at=Date.now();at=Math.ceil(at+realMsUntilGameHour(at,8));
 const account=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 let used=played*60;const ctx={canPlay:true,dailyLimitReached:false,age,accountCreatedAt:at-96*3600000,jobIdleMs:0};
 const options={db:database,tables,plugins,bus,now:()=>at,playtime:{usedTodayS:async()=>used}};
 const jobs=createJobs4(options);
 const offer=async(id=dummyPlugin.id)=>(await jobs.offers(account,ctx)).find(r=>r.jobId===id);
 const accepted=async()=>{const o=await offer();await jobs.accept(account,{taskId:o.taskId,reqId:1},ctx);return o;};
 const finish=(o,events=goodEvents(o.task),c=ctx,reqId=2)=>jobs.finish(account,{taskId:o.taskId,reqId,events},c);
 return {account,ctx,jobs,offer,accepted,finish,options,advance:ms=>at+=ms,setPlayed:n=>used=n*60,now:()=>at};
}
test('migration 221 applies once, checksum stable, safe FK and RLS',async()=>{
 assert.ok(initialMigration.applied.includes('221_jobs4.sql'));assert.deepEqual((await migrate(db)).applied,[]);
 const source=fs.readFileSync(new URL('../src/db/migrations/221_jobs4.sql',import.meta.url),'utf8');
 assert.equal((await db.one('SELECT checksum FROM schema_migrations WHERE version=221')).checksum,createHash('sha256').update(source.replaceAll('\r\n','\n')).digest('hex'));
 const rows=(await db.query("SELECT relname,relrowsecurity FROM pg_class WHERE relname IN ('v2_job_xp','v2_jobs4_task','v2_jobs4_group','v2_jobs4_group_member') ORDER BY relname")).rows;
 assert.equal(rows.length,4);assert.ok(rows.every(r=>r.relrowsecurity));
 assert.equal((await db.one("SELECT count(*)::int n FROM pg_constraint WHERE contype='f' AND confrelid='accounts'::regclass AND confdeltype NOT IN ('c','n')")).n,0);
});
test('dummy offers → accept → rescore → wallet + XP; eight finishes pay once after commit',async()=>{
 const bus=createV2Bus(),received=[];bus.on('v2.shift.done',p=>received.push(p));bus.on('v2.shift.done',()=>{throw Error('subscriber_failure');});
 const f=await fixture({bus}),o=await f.accepted();f.advance(240000);
 const replies=await Promise.all(Array.from({length:8},(_,i)=>f.finish(o,goodEvents(o.task),f.ctx,i+2)));
 const first=replies.find(r=>!r.replay);assert.equal(replies.filter(r=>!r.replay).length,1);
 for(const reply of replies)assert.deepEqual({...reply,replay:false},first);
 assert.equal((await db.one('SELECT count(*)::int n,sum(amount)::int money FROM wallet_ledger WHERE idempotency_key=$1',['job4:'+o.taskId])).n,1);
 assert.equal((await db.one('SELECT xp FROM v2_job_xp WHERE account_id=$1 AND job_id=$2',[f.account,o.jobId])).xp,first.jobXp);
 assert.equal(received.length,1);assert.equal(validateBusEvent('v2.shift.done',received[0]),true);
 assert.deepEqual(Object.keys(received[0]).sort(),['accountId','amount','jobId','quality','shiftId','valid']);
 assert.equal(received[0].amount,first.money);
 const row=await db.one('SELECT * FROM v2_jobs4_task WHERE task_id=$1',[o.taskId]);
 assert.equal(row.status,'done');assert.equal(Number(row.active_seconds),240);assert.equal(row.job_xp,first.jobXp);assert.ok(row.events_hash);assert.equal(Number(row.to_ms)-Number(row.from_ms),240000);
 assert.equal((await f.finish(o)).replay,true);assert.equal(received.length,1);
});
test('concurrent lists across two engines keep one live offer; expiration renews seed/task',async()=>{
 const f=await fixture(),other=createJobs4(f.options);
 const lists=await Promise.all(Array.from({length:8},(_,i)=>(i%2?other:f.jobs).offers(f.account,f.ctx)));
 const ids=lists.map(list=>list.find(o=>o.jobId===dummyPlugin.id).taskId);assert.equal(new Set(ids).size,1);
 assert.equal((await db.one("SELECT count(*)::int n FROM v2_jobs4_task WHERE account_id=$1 AND status='offered'",[f.account])).n,1);
 f.advance(10*60000);assert.notEqual((await f.offer()).taskId,ids[0]);
});
test('minimum server duration, jobs3 slot, one accepted task and expiry are enforced',async()=>{
 const extra={...dummyPlugin,id:'tra_da'};const f=await fixture({plugins:[dummyPlugin,extra]}),o=await f.accepted();
 await assert.rejects(f.finish(o),/not_eligible/);
 await assert.rejects(f.jobs.accept(f.account,{taskId:(await f.offer('tra_da')).taskId,reqId:2},f.ctx),/not_eligible/);
 assert.deepEqual(await f.jobs.accept(f.account,{taskId:o.taskId,reqId:1},f.ctx),await f.jobs.accept(f.account,{taskId:o.taskId,reqId:1},f.ctx));
 f.advance(21*60000);const next=await f.offer();
 await db.query("INSERT INTO job_contracts(account_id,offer_id,job_id,status,route,expires_at) VALUES($1,$2,'shipper','accepted','[]',$3)",[f.account,'j3:test-'+f.account,new Date(f.now()+60000)]);
 await assert.rejects(f.jobs.accept(f.account,{taskId:next.taskId,reqId:3},f.ctx),/not_eligible/);
});
test('AFK threshold and invalid evidence finish without money, XP or event; emit errors never roll back',async()=>{
 for(const mode of ['afk','reaction','gap']){
  const events=[];const f=await fixture({bus:{emit:(...args)=>events.push(args)}}),o=await f.accepted();f.advance(mode==='gap'?550000:240000);
  const log=goodEvents(o.task);if(mode==='reaction')log[1].reactionMs=119;
  const reply=await f.finish(o,log,{...f.ctx,jobIdleMs:mode==='afk'?300000:0});
  assert.equal(reply.money,0);assert.equal(reply.jobXp,0);assert.equal(reply.valid,false);assert.equal(events.length,0);
  assert.ok(reply.flags.includes(mode==='reaction'?'reaction':'afk'));assert.equal((await db.one('SELECT status FROM v2_jobs4_task WHERE task_id=$1',[o.taskId])).status,'done');
 }
 const f=await fixture({bus:{emit(){throw Error('emit_failure');}}}),o=await f.accepted();f.advance(240000);assert.ok((await f.finish(o)).money>0);
});
test('under 18 daily limit blocks accept and finish and never increases money',async()=>{
 const pair=[];
 for(const age of ['18+','16-17']){
  const f=await fixture({age,played:0}),o=await f.offer();
  await assert.rejects(f.jobs.accept(f.account,{taskId:o.taskId,reqId:1},{...f.ctx,dailyLimitReached:true}),/not_eligible/);
  await f.jobs.accept(f.account,{taskId:o.taskId,reqId:1},f.ctx);f.advance(240000);
  await assert.rejects(f.finish(o,goodEvents(o.task),{...f.ctx,dailyLimitReached:true}),/not_eligible/);
  pair.push(await f.finish(o));
 }
 assert.equal(pair[0].money,pair[1].money);assert.equal(pair[1].jobXp,Math.floor(jobXp(tables.economy,{minutes:4,quality:1.25,u18Minute:0})));assert.equal(pair[1].u18Active,true);
 const later=[];for(const age of ['18+','16-17']){const f=await fixture({age,played:30}),o=await f.accepted();f.advance(240000);later.push(await f.finish(o));}
 assert.equal(later[0].money,later[1].money);assert.equal(later[0].jobXp,later[1].jobXp);
 const blocked=await fixture({age:'16-17',played:60}),o=await blocked.offer();await assert.rejects(blocked.jobs.accept(blocked.account,{taskId:o.taskId,reqId:1},blocked.ctx),/not_eligible/);
});
test('cap sources match contract; mixed ledger ignores other quests, negatives and yesterday',async()=>{
 const contract=fs.readFileSync(new URL('../../docs/v2/CONTRACTS.md',import.meta.url),'utf8');
 assert.deepEqual(JOB_DAILY_CAP_CONTRACT,contract.split(/\r?\n/).filter(l=>/^JOB_DAILY_CAP_(SOURCES|QUEST_KEY):/.test(l)));
 const f=await fixture();f.ctx.accountCreatedAt=f.now();
 const rows=[['job_wage','cap:j3',500000,0],['job4_wage','cap:j4',500000,0],['shop4_counter','cap:g8',400000,0],['quest',`quest:${f.account}:v2vp.sample:today`,100000,0],['quest','otherquest',900000,0],['job4_wage','negative',-100,0],['job4_wage','yesterday',100000,-86400000]];
 for(const [source,key,amount,offset]of rows)await db.query('INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at) VALUES($1,$2,$3,$4,0,1,$5)',[f.account,key+':'+f.account,source,amount,new Date(f.now()+offset)]);
 assert.equal((await history(db,f.account,dummyPlugin.id,f.now())).earnedToday,1500000);
 const o=await f.accepted();f.advance(240000);const result=await f.finish(o);
 assert.equal(result.money,shiftPay(tables.economy,{rank:o.rank,seconds:240,quality:result.quality,modifiers:o.modifiers,earnedToday:1500000,dailyCap:dailyCap(tables.economy,240000)}));
 assert.equal(dailyCap(tables.economy,72*3600000-1),1500000);assert.equal(dailyCap(tables.economy,72*3600000),3500000);
});
test('server settlement equals pure G0 composition over worked × earned × AFK grid',async()=>{
 for(const minutesWorkedToday of [0,150,240])for(const earnedToday of [0,1500000,3500000])for(const afkMs of [0,300000]){
  const f=await fixture(),o=await f.accepted();
  if(earnedToday)await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at) VALUES($1,$2,'shop4_counter',$3,0,1,$4)",[f.account,'grid:'+f.account,earnedToday,new Date(f.now())]);
  if(minutesWorkedToday)await db.query(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,expires_at,min_duration_s,finished_at,active_seconds) VALUES($1,'j4:'||gen_random_uuid(),$2,'hoc_viec','1','{}','done',$3,0,$3,$4)`,[f.account,o.jobId,new Date(f.now()),minutesWorkedToday*60]);
  f.advance(240000);const result=await f.finish(o,goodEvents(o.task),{...f.ctx,jobIdleMs:afkMs});
  const evaluation=host.evaluate({jobId:o.jobId,task:o.task,events:goodEvents(o.task),elapsedS:240,afkMs});
  const expected=settle(tables,{evaluation,rank:o.rank,jobId:o.jobId,modifiers:o.modifiers,minutesWorkedToday,earnedToday,afkMs,accountAgeMs:f.now()-f.ctx.accountCreatedAt});
  assert.equal(result.money,expected.money);assert.equal(result.jobXp,expected.jobXp);
 }
});
test('legacy XP seed copies once, level 6, never mutates jobs3; rank cap and sea gate',async()=>{
 const f=await fixture();await db.query("INSERT INTO job_levels(account_id,job_id,xp,level) VALUES($1,'shipper',2300,6)",[f.account]);
 const first=await f.jobs.offers(f.account,f.ctx);assert.equal(first.find(r=>r.jobId==='giao_hang').level,6);
 for(let i=0;i<2;i++)await db.tx(async q=>{await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',[f.account]);await seedLegacyXpSql(q,f.account,'giao_hang',tables,f.now());});
 assert.equal((await db.one("SELECT xp,seeded_from_legacy FROM v2_job_xp WHERE account_id=$1 AND job_id='giao_hang'",[f.account])).seeded_from_legacy,true);
 assert.equal((await db.one("SELECT xp FROM job_levels WHERE account_id=$1 AND job_id='shipper'",[f.account])).xp,2300);
 await db.query("UPDATE v2_job_xp SET xp=10500 WHERE account_id=$1 AND job_id='nghe_si'",[f.account]);
 const next=await f.jobs.offers(f.account,{...f.ctx,venues:['nghe_si']});assert.equal(next.find(r=>r.jobId==='nghe_si').rank,'tho');assert.equal(next.find(r=>r.jobId==='ngu_dan_bien').available,false);
});
test('ledger/aggregate failure rolls back XP and completion; direct bodies reject score claims',async()=>{
 const failing={...db,tx:fn=>db.tx(q=>fn({...q,query:(sql,args)=>{if(sql.includes('UPDATE v2_job_xp'))throw Error('xp_write_failed');return q.query(sql,args);}}))};
 const f=await fixture({db:failing}),o=await f.accepted();f.advance(240000);
 await assert.rejects(f.finish(o),/xp_write_failed/);assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1',[f.account])).n,0);
 assert.equal((await db.one('SELECT status FROM v2_jobs4_task WHERE task_id=$1',[o.taskId])).status,'accepted');
 for(const key of ['quality','money'])await assert.rejects(f.jobs.finish(f.account,{taskId:o.taskId,reqId:2,events:goodEvents(o.task),[key]:1},f.ctx),e=>e.status===400);
});

test('server account-age boundary, exact API body and authoritative callback context',async()=>{
 const {register}=await import('../src/api/jobs4.js');
 for(const delta of [1,0]){
  const f=await fixture();f.ctx.accountCreatedAt=f.now()+240000-72*3600000+delta;
  f.ctx.questSupported=()=>true;f.ctx.perform=async()=>null;
  const o=await f.accepted();f.advance(240000);assert.equal((await f.finish(o)).dailyCap,delta?1500000:3500000);
 }
 const f=await fixture(),routes=new Map();
 await db.query("UPDATE accounts SET age_band='18+' WHERE id=$1",[f.account]);
 const services={auth:{verifyAccess:async()=>({sub:f.account})},quest3Authority:{context:()=>f.ctx},playtime:{usedTodayS:()=>0}};
 const app={db,config:{v2:{enabled:true}},has:name=>name in services,get:name=>services[name],provide:(name,value)=>services[name]=value,nowMs:f.now,
 http:{get:(path,handler)=>routes.set(path,handler),post:(path,handler)=>routes.set(path,handler)}};
 await register(app,{tables,plugins:[dummyPlugin]});
 const o=await f.offer();
 for(const key of ['quality','money'])await assert.rejects(routes.get('/v1/jobs4/finish')({headers:{authorization:'Bearer fixture'},json:{taskId:o.taskId,reqId:2,events:goodEvents(o.task),[key]:99}}),e=>e.status===400);
 const response=await routes.get('/v1/jobs4')({headers:{authorization:'Bearer fixture'}});
 assert.equal(response.jobs.find(o=>o.jobId===dummyPlugin.id).available,true);
});
test('u18 XP uses the accepted playtime interval, including its first-30-minute boundary',async()=>{
 const f=await fixture({age:'16-17',played:27}),o=await f.accepted();
 f.advance(240000);f.setPlayed(31);
 const result=await f.finish(o);
 assert.equal(result.jobXp,Math.floor(jobXp(tables.economy,{minutes:4,quality:result.quality,u18Minute:27})));
 assert.equal(result.u18Active,true);
 assert.equal(result.money,shiftPay(tables.economy,{rank:o.rank,seconds:240,quality:result.quality,modifiers:o.modifiers,dailyCap:dailyCap(tables.economy,96*3600000)}));
});
test('one plugin declining its prerequisites does not prevent other offers',async()=>{
 const declined={...dummyPlugin,id:'tra_da',makeTask:()=>({ok:false,code:'vehicle_required'}),minDurationS:()=>0};
 const f=await fixture({plugins:[dummyPlugin,declined]});
 const offers=await f.jobs.offers(f.account,f.ctx);
 assert.equal(offers.find(o=>o.jobId===dummyPlugin.id).available,true);
 const unavailable=offers.find(o=>o.jobId===declined.id);
 assert.equal(unavailable.available,false);assert.equal(unavailable.reason,'vehicle_required');
 assert.equal((await db.one('SELECT count(*)::int n FROM v2_jobs4_task WHERE account_id=$1 AND job_id=$2',[f.account,declined.id])).n,0);
});
test('u18 shift crossing VN midnight splits XP while the new day playtime limit is checked',async()=>{
 const f=await fixture({age:'16-17',played:58});f.advance(Date.parse('2026-11-06T16:58:00Z')-f.now());
 const o=await f.accepted();f.advance(240000);f.setPlayed(2);
 const result=await f.finish(o);
 assert.equal(result.jobXp,Math.floor(jobXp(tables.economy,{minutes:2,quality:result.quality,u18Minute:58})+jobXp(tables.economy,{minutes:2,quality:result.quality,u18Minute:0})));
 assert.equal(result.u18Active,true);
 assert.equal(Number((await db.one('SELECT played_minutes_start FROM v2_jobs4_task WHERE task_id=$1',[o.taskId])).played_minutes_start),58);
});
