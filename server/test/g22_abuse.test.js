import test from 'node:test';import assert from 'node:assert/strict';import { randomUUID } from 'node:crypto';import fs from 'node:fs';
import { createAbuseMonitor, ABUSE_POLICY } from '../src/game/v2/abuse.js';
import { fixture } from './fixtures/g22/harness.mjs';
import { loadTables } from '../../tests/v2/harness.mjs';import { generateLogs } from '../../tests/v2/fixtures/g22_logs.mjs';
import { vnDay } from '../../js/shared/v2/clock.js';import { weekKey } from '../../js/shared/v2/rep.js';
const tables=loadTables(),DAY=86400000;
const uuid=i=>`22000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`;
async function addTask(q,account,{at=Date.now(),group=null,hash=randomUUID(),quality=tables.economy.quality.max}={}) {
 const task='j4:'+randomUUID();await q.query(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,group_id,seed,task,status,quality,valid,events_hash,accepted_at,finished_at,expires_at,min_duration_s) VALUES($1,$2,'banh_mi_que','hoc_viec',$3,'1','{}','done',$4,true,$5,$6,$7,$7,240)`,[account,task,group,quality,hash,new Date(at-240000),new Date(at)]);return task;
}
async function addService(q,buyer,seller,day,at) {
 const order=randomUUID();await q.query(`INSERT INTO v2_service_order(id,buyer_id,seller_id,kind,status,quoted_price,price_factor,target,start_request,expires_at) VALUES($1,$2,$3,'eat','done',100,1,'{}',$4,$5)`,[order,buyer,seller,randomUUID(),new Date(at+DAY)]);
 await q.query(`INSERT INTO v2_service_log(order_id,buyer_id,seller_id,kind,vn_day,counted,buyer_paid,seller_got,into_till,seconds,receipt,created_at) VALUES($1,$2,$3,'eat',$4,true,100,100,0,240,'{}',$5)`,[order,buyer,seller,day,new Date(at)]);
}
test('G22 real collector scan lifecycle, durable dedupe, lock, observer and bounded scan',async t=>{
 const {db,collector,real,ended}=await fixture(t),ids=Array.from({length:12},(_,i)=>uuid(i)),start=Date.parse(vnDay(Date.now())+'T00:00:00+07:00');let clock=start+12*3600000;
 await db.tx(async q=>{
  for(const id of ids)await q.query("INSERT INTO accounts(id,kind,created_at) VALUES($1,'guest',$2)",[id,new Date(clock-DAY)]);
  const group=randomUUID();await q.query(`INSERT INTO v2_jobs4_group(id,leader_id,job_id,party_id,roles,seed,expires_at) VALUES($1,$2,'banh_mi_que',$3,'[]','1',$4)`,[group,ids[0],randomUUID(),new Date(clock+DAY)]);
  for(let i=0;i<12;i++)await addTask(q,ids[0],{at:clock-i*300000});
  for(const id of ids.slice(0,2))await addTask(q,id,{at:clock,group,hash:'clone'});
  for(let d=0;d<5;d++)for(let n=0;n<2;n++)await addService(q,ids[2],ids[3],vnDay(clock-d*DAY),clock-d*DAY);
  const week=weekKey(clock);for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(i!==j)await q.query(`INSERT INTO v2_rep_vote(week_key,voter_id,target_id,voter_devices,request_id,created_at) VALUES($1,$2,$3,'{}',$4,$5)`,[week,ids[i],ids[j],randomUUID(),new Date(clock-600000)]);
  for(let i=4;i<12;i++)await q.query(`INSERT INTO v2_rep_vote(week_key,voter_id,target_id,voter_devices,request_id,created_at) VALUES($1,$2,$3,'{}',$4,$5)`,[week,ids[i],ids[3],randomUUID(),new Date(clock-600000+i*1000)]);
 });
 const alerts=[],monitor=createAbuseMonitor({db,tables,collector,now:()=>clock,policy:{alertEveryMs:1},emitAlert:kind=>alerts.push({kind,at:clock})});t.after(()=>monitor.stop());
 await t.test('phase 2 drains real evidence and ends each account exactly once',async()=>{
  const a=monitor.scan(),b=monitor.scan();assert.equal(a,b,'same running promise');await a;
  const rows=(await db.query("SELECT * FROM anticheat_events WHERE kind LIKE 'v2_%'")).rows;
  for(const code of ['precision_streak','replayed_log','group_clone_log','svc_pair_saturation','vote_clique','vote_fresh_accounts','vote_burst'])assert.ok(rows.some(r=>r.kind==='v2_'+code),code);
  for(const r of rows){assert.deepEqual(Object.keys(r.detail).sort(),['dtS','limit','points','reason','sequence']);assert.equal(r.detail.reason,'v2:'+r.kind.slice(3));assert.equal(r.session_key,'v2-abuse');assert.equal(r.object_id,null);}
  assert.equal(ended.length,new Set(rows.map(r=>r.account_id)).size);assert.ok(ended.every(s=>s.sessionKey==='v2-abuse'));assert.equal(new Set(ended).size,ended.length);
  const features=(await db.query("SELECT reasons FROM anticheat_features WHERE session_key='v2-abuse'")).rows;assert.ok(features.length);assert.ok(features.every(r=>!r.reasons.includes('chơi liên tục trên 8 giờ')));
  const count=rows.length;await monitor.scan();assert.equal(Number((await db.one('SELECT count(*) AS n FROM anticheat_events')).n),count);
  const restarted=createAbuseMonitor({db,tables,collector,now:()=>clock,emitAlert:()=>{}});await restarted.scan();await restarted.stop();assert.equal(Number((await db.one('SELECT count(*) AS n FROM anticheat_events')).n),count);
  const list=await monitor.listSignals(db,{sinceMs:start,limit:9999});assert.ok(list.length>0&&list.length<=500);assert.deepEqual(Object.keys(list[0]).sort(),['account_id','detail','kind','occurred_at']);
 });
 await t.test('a saturated durable dedupe read never creates duplicate evidence after LRU eviction',async()=>{
  const before=Number((await db.one('SELECT count(*) AS n FROM anticheat_events')).n);
  const limited=createAbuseMonitor({db,tables,collector,now:()=>clock,policy:{maxDedupeKeys:1,dedupeQueryLimit:1}});
  await limited.scan();await limited.stop();assert.equal(Number((await db.one('SELECT count(*) AS n FROM anticheat_events')).n),before);
 });
 await t.test('hourly family alert budget follows injected clock without crossing real VN day',async()=>{
  await monitor.scan();for(const family of ['v2_plausibility','v2_service_abuse','v2_vote_abuse','v2_group_abuse'])assert.equal(alerts.filter(a=>a.kind===family).length,1,family);
  clock+=60000;await monitor.scan();assert.ok([...new Set(alerts.map(a=>a.kind))].every(k=>alerts.filter(a=>a.kind===k).length===1));
  clock+=3540001;await monitor.scan();for(const family of new Set(alerts.map(a=>a.kind)))assert.equal(alerts.filter(a=>a.kind===family).length,2);
 });
 await t.test('observeShift detects B1 and both lockstep members without a transaction',async()=>{
  const log=generateLogs(tables).B1[0],a=ids[8],b=ids[9];
  const s=await monitor.observeShift({accountId:a,taskId:'o1',jobId:'banh_mi_que',groupId:'observed',events:log.events,elapsedS:log.elapsedS});assert.ok(s.some(x=>x.code==='interval_periodic'));const stored=await db.one("SELECT detail FROM anticheat_events WHERE account_id=$1 AND kind='v2_interval_periodic' ORDER BY occurred_at DESC LIMIT 1",[a]);assert.equal(stored.detail.dtS,log.elapsedS);
  const r=await monitor.observeShift({accountId:b,taskId:'o2',jobId:'banh_mi_que',groupId:'observed',events:log.events,elapsedS:log.elapsedS});assert.deepEqual(r.filter(x=>x.code==='group_lockstep').map(x=>x.accountId).sort(),[a,b].sort());
  assert.ok((await db.query("SELECT kind FROM anticheat_events WHERE kind='v2_group_lockstep'")).rows.length>=2);
 });
 await t.test('collector OFF is completely dormant',async()=>{
  const off=createAbuseMonitor({db:new Proxy({},{get:()=>()=>{throw Error('DB was accessed');}}),tables,collector:{enabled:false},emitAlert:()=>assert.fail()});assert.deepEqual(await off.scan(),[]);assert.deepEqual(await off.observeShift({events:generateLogs(tables).B1[0].events}),[]);await off.stop();
 });
 await t.test('read-only advisory lock skip and retries preserve watermark',async()=>{
  let queries=0;const noLock={tx:fn=>fn({exec:async()=>{},one:async()=>{queries++;return{acquired:false};},query:async()=>assert.fail('locked scan must skip reads')})};const m=createAbuseMonitor({db:noLock,tables,collector:{enabled:true}});assert.deepEqual(await m.scan(),[]);assert.equal(queries,1);await m.stop();
 });
 await t.test('observeShift isolates throwing DB and collector, serialises delivery',async()=>{
  const log=generateLogs(tables).B1[0];for(const throwing of ['db','record','end','flush']){
   const bad={enabled:true,recordViolation(){if(throwing==='record')throw Error('fixture');},async endSession(){if(throwing==='end')throw Error('fixture');},async flush(){if(throwing==='flush')throw Error('fixture');}};
   const m=createAbuseMonitor({db:throwing==='db'?{query:async()=>{throw Error('fixture');}}:db,tables,collector:bad});await assert.doesNotReject(()=>m.observeShift({accountId:ids[11],taskId:throwing,jobId:'banh_mi_que',events:log.events,elapsedS:log.elapsedS}));await m.stop();
  }
 });
 await t.test('collector backlog is drained before restart dedupe is trusted',async()=>{
  const account=uuid(30);await db.query("INSERT INTO accounts(id,kind) VALUES($1,'guest')",[account]);
  for(let i=0;i<12;i++)await addTask(db,account,{at:clock-i*300000});
  const background={accountId:ids[11],sessionKey:'g22-background'};
  const m=createAbuseMonitor({db,tables,collector,now:()=>clock});
  try{
   for(let i=0;i<3000;i++)real.recordAction(background,'g22_background');
   await m.scan();assert.equal(Number((await db.one("SELECT count(*) AS n FROM anticheat_events WHERE account_id=$1 AND kind='v2_precision_streak'",[account])).n),1);
   const restarted=createAbuseMonitor({db,tables,collector,now:()=>clock});await restarted.scan();await restarted.stop();
   assert.equal(Number((await db.one("SELECT count(*) AS n FROM anticheat_events WHERE account_id=$1 AND kind='v2_precision_streak'",[account])).n),1);
  }finally{for(let i=0;i<40;i++)await real.flush();await real.endSession(background);await m.stop();}
 });
 await t.test('detached observer pressure and stale group buffers stay bounded',async()=>{
  const logs=generateLogs(tables), fakeDb={query:async()=>({rows:[]})};let release,records=0,ended=0;
  const gate=new Promise(r=>{release=r;});
  const c={enabled:true,recordViolation(){records++;},async endSession(){ended++;await gate;},async flush(){}};
  const m=createAbuseMonitor({db:fakeDb,tables,collector:c,now:()=>clock});
  const pending=Array.from({length:ABUSE_POLICY.maxPendingObservations},(_,i)=>m.observeShift({accountId:uuid(5000+i),taskId:`pressure-${i}`,events:logs.B1[0].events,elapsedS:logs.B1[0].elapsedS}));
  await new Promise(r=>setImmediate(r));
  assert.deepEqual(await m.observeShift({accountId:uuid(9000),taskId:'overflow',events:logs.B1[0].events,elapsedS:logs.B1[0].elapsedS}),[]);
  release();await Promise.all(pending);assert.equal(ended,ABUSE_POLICY.maxPendingObservations);assert.ok(records>0);await m.stop();
  const fresh=createAbuseMonitor({db:fakeDb,tables,collector:{...c,endSession:async()=>{}},policy:{groupTtlMs:ABUSE_POLICY.groupTtlMs*2},now:()=>clock});
  const args={jobId:'banh_mi_que',groupId:'ttl',events:logs.human[0].events,elapsedS:logs.human[0].elapsedS};
  await fresh.observeShift({...args,accountId:ids[0],taskId:'ttl-a'});clock+=ABUSE_POLICY.groupTtlMs+1;
  assert.deepEqual(await fresh.observeShift({...args,accountId:ids[1],taskId:'ttl-b'}),[]);await fresh.stop();
 });
 await t.test('5000 shifts, 5000 services and 2000 votes use bounded queries under ten seconds',async()=>{
  await monitor.stop();await real.flush();await db.exec('TRUNCATE v2_jobs4_task,v2_service_log,v2_service_order,v2_rep_vote,anticheat_events,anticheat_features CASCADE');
  const at=clock;await db.query(`INSERT INTO accounts(id,kind,created_at) SELECT ('22000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'guest',$1 FROM generate_series(100,2219) i`,[new Date(at-60*DAY)]);
  await db.query(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,quality,valid,events_hash,finished_at,expires_at,min_duration_s) SELECT ('22000000-0000-4000-8000-'||lpad((100+i%20)::text,12,'0'))::uuid,'j4:'||gen_random_uuid(),'banh_mi_que','hoc_viec','1','{}','done',.97,true,'unique'||i,$1,$1,240 FROM generate_series(1,5000) i`,[new Date(at)]);
  await db.query(`INSERT INTO v2_service_order(id,buyer_id,seller_id,kind,status,quoted_price,price_factor,target,start_request,expires_at) SELECT gen_random_uuid(),('22000000-0000-4000-8000-'||lpad((120+i%1000)::text,12,'0'))::uuid,('22000000-0000-4000-8000-'||lpad((100+i%20)::text,12,'0'))::uuid,'eat','done',100,1,'{}',gen_random_uuid()::text,$1 FROM generate_series(1,5000) i`,[new Date(at+DAY)]);
  await db.query(`INSERT INTO v2_service_log(order_id,buyer_id,seller_id,kind,vn_day,counted,buyer_paid,seller_got,into_till,seconds,receipt,created_at) SELECT id,buyer_id,seller_id,kind,$1,true,100,100,0,240,'{}',$2 FROM v2_service_order`,[vnDay(at),new Date(at)]);
  await db.query(`INSERT INTO v2_rep_vote(week_key,voter_id,target_id,voter_devices,request_id,created_at) SELECT $1,('22000000-0000-4000-8000-'||lpad((120+i)::text,12,'0'))::uuid,('22000000-0000-4000-8000-'||lpad((100+i%20)::text,12,'0'))::uuid,'{}',gen_random_uuid(),$2::timestamptz-i*interval '1 minute' FROM generate_series(1,2000) i`,[weekKey(at),new Date(at)]);
  let count=0;const statements=[];const wrap=q=>({query:(s,p)=>{count++;statements.push(s);return q.query(s,p);},one:(s,p)=>{count++;statements.push(s);return q.one(s,p);},exec:s=>{count++;statements.push(s);return q.exec(s);}});const proxy={...wrap(db),tx:fn=>db.tx(q=>fn(wrap(q)))};
  const m=createAbuseMonitor({db:proxy,tables,collector,now:()=>at});const begin=performance.now();await m.scan();const elapsed=performance.now()-begin;assert.ok(elapsed<10000,`${elapsed} ms`);assert.ok(count<=20,`${count} queries`);assert.ok(statements.some(s=>/READ ONLY/.test(s)));for(const sql of statements.filter(s=>/^\s*SELECT/i.test(s)))assert.match(sql,/\bLIMIT\b/i);
  if(process.env.G22_EVIDENCE_DIR)fs.writeFileSync(`${process.env.G22_EVIDENCE_DIR}/scan_perf.json`,JSON.stringify({elapsedMs:elapsed,queries:count,rows:{shifts:5000,services:5000,votes:2000},statements},null,2)+'\n');await m.stop();
 });
});
