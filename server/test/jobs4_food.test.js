import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createFoodJobs4} from '../src/game/jobs4/food.js';
import {register} from '../src/api/jobs4.js';
import {createRouter} from '../src/http/router.js';
import {createTransport} from '../src/net/transport.js';
import {createJobHost,settle} from '../../js/shared/v2/jobs/host.js';
import {logLimits} from '../../js/shared/v2/jobs/score_util.js';
import {createSoloJobs4} from '../../js/v2/solo/jobs4.js';
import {createMemorySoloStore,seededRandom} from '../../tests/v2/harness.mjs';
import {setup,solution} from '../../tests/v2/g4f_fixtures.test.mjs';
import {realMsUntilGameHour} from '../../js/shared/v2/clock.js';

const env=setup(),{tables,plugins}=env;let db,migration;
before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});migration=await migrate(db);});
after(async()=>{await db?.close();});
async function fixture(){
  let at=Date.parse('2026-11-06T00:00:00Z');at=Math.ceil(at+realMsUntilGameHour(at,8));
  const account=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  const ctx={canPlay:true,dailyLimitReached:false,age:'18+',accountCreatedAt:at-96*3600000,jobIdleMs:0};
  const composition=createFoodJobs4({...env,db,now:()=>at,playtime:{usedTodayS:()=>0}}),jobs=composition.jobs;
  const accepted=async id=>{const offer=(await jobs.offers(account,ctx)).find(o=>o.jobId===id);assert.equal(offer.available,true,JSON.stringify(offer));await jobs.accept(account,{taskId:offer.taskId,reqId:1},ctx);return offer;};
  return {composition,jobs,account,ctx,accepted,now:()=>at,advance:ms=>at+=ms};
}
test('G4f F1 real migration runner includes 221 and composition keeps external plugins unchanged',async()=>{
  assert.ok(migration.applied.includes('221_jobs4.sql'));const f=await fixture();
  assert.deepEqual(Object.keys(f.composition).sort(),['authority','counter','jobs']);
  assert.deepEqual(createJobHost({tables,plugins}).jobIds,plugins.map(p=>p.id));assert.equal(f.composition.authority.code,'unavailable');
});
for(const id of ['phu_bep','tra_da','banh_da_cua','banh_mi_que','nem_cua_be','ca_phe'])test('G4f F1 '+id+' real offer/accept/finish equals settle; concurrent retries pay one ledger row',async()=>{
  const f=await fixture(),offer=await f.accepted(id),events=solution(offer.task);f.advance(offer.task.durationS*1000);
  const host=createJobHost({tables,plugins}),evaluation=host.evaluate({jobId:id,task:offer.task,events,elapsedS:offer.task.durationS,afkMs:0});
  const expected=settle(tables,{evaluation,rank:offer.rank,jobId:id,modifiers:offer.modifiers,accountAgeMs:f.now()-f.ctx.accountCreatedAt});
  const results=await Promise.all(Array.from({length:8},(_,i)=>f.jobs.finish(f.account,{taskId:offer.taskId,reqId:i+2,events},f.ctx)));
  assert.equal(results.filter(r=>!r.replay).length,1);for(const r of results){assert.equal(r.valid,true,JSON.stringify(r));assert.equal(r.money,expected.money);assert.equal(r.jobXp,expected.jobXp);}
  const ledger=await db.one('SELECT count(*)::int n,sum(amount)::int amount FROM wallet_ledger WHERE account_id=$1 AND idempotency_key=$2',[f.account,'job4:'+offer.taskId]);
  assert.equal(ledger.n,1);assert.equal(ledger.amount,expected.money);
  assert.equal((await db.one('SELECT xp FROM v2_job_xp WHERE account_id=$1 AND job_id=$2',[f.account,id])).xp,expected.jobXp);
});
test('G4f F1 raw future, reordered and unknown-key food logs never normalize into a paid shift; AFK and u18 remain G2-owned',async()=>{
  for(const mode of ['future','server-future','reordered','extra','payload-extra','event-limit','afk']){
    const f=await fixture(),offer=await f.accepted('banh_mi_que'),events=solution(offer.task);f.advance(offer.task.durationS*1000);
    if(mode==='future')events.at(-1).atMs=offer.task.durationS*1000+1;
    if(mode==='server-future')f.advance((offer.minDurationS-offer.task.durationS)*1000);
    if(mode==='reordered')events.reverse();if(mode==='extra')events[0].quality=1;if(mode==='payload-extra')events[0].payload.extra=true;
    if(mode==='event-limit')events.push(...Array.from({length:logLimits(tables.jobs).maxEvents+1},()=>structuredClone(events[0])));
    let result;try{result=await f.jobs.finish(f.account,{taskId:offer.taskId,reqId:2,events},{...f.ctx,jobIdleMs:mode==='afk'?tables.economy.afkMs:0});}catch(error){assert.equal(error.status,400);}
    if(result){assert.equal(result.valid,false,mode);assert.equal(result.money,0,mode);assert.equal(result.jobXp,0,mode);}
    assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1',[f.account])).n,0);
  }
  const f=await fixture(),offer=await f.accepted('tra_da');f.advance(offer.task.durationS*1000);
  await assert.rejects(f.jobs.finish(f.account,{taskId:offer.taskId,reqId:2,events:solution(offer.task)},{...f.ctx,age:'16-17',dailyLimitReached:true}),/not_eligible/);
});
test('G4f F1 composition preserves the injected G2 gameplay authority and u18 settlement',async()=>{
  const f=await fixture();let calls=0;
  const composition=createFoodJobs4({...env,db,now:f.now,authority:{context:()=>{calls++;return {...f.ctx,age:'16-17'};}},playtime:{usedTodayS:()=>0}});
  const offer=(await composition.jobs.offers(f.account,f.ctx)).find(o=>o.jobId==='banh_mi_que');assert.equal(offer.available,true);
  await composition.jobs.accept(f.account,{taskId:offer.taskId,reqId:1});f.advance(offer.task.durationS*1000);
  const events=solution(offer.task),result=await composition.jobs.finish(f.account,{taskId:offer.taskId,reqId:2,events});
  const evaluation=createJobHost({tables,plugins}).evaluate({jobId:offer.jobId,task:offer.task,events,elapsedS:offer.task.durationS,afkMs:0});
  const expected=settle(tables,{evaluation,rank:offer.rank,jobId:offer.jobId,modifiers:offer.modifiers,accountAgeMs:f.now()-f.ctx.accountCreatedAt,isMinor:true,playedMinutesToday:0});
  assert.ok(calls>0);assert.equal(result.valid,true);assert.equal(result.money,expected.money);assert.equal(result.jobXp,expected.jobXp);assert.equal(result.u18Active,true);
});
test('G4f F1 actual HTTP router rejects oversized finish at 256KiB before food scoring',async()=>{
  const f=await fixture(),router=createRouter(),services={auth:{verifyAccess:async()=>({sub:f.account})},quest3Authority:{context:()=>f.ctx},playtime:{usedTodayS:()=>0}};
  const app={db,http:router,nowMs:f.now,config:{v2:{enabled:true}},has:k=>k in services,get:k=>services[k],provide:(k,v)=>services[k]=v};
  await register(app,{tables,plugins});const transport=await createTransport({kind:'ws',limits:{bodyLimit:512*1024}});transport.onHttp(router.handle);const port=await transport.listen('127.0.0.1',0);
  try{
    const offer=(await services.jobs4.offers(f.account,f.ctx)).find(o=>o.jobId==='banh_mi_que');await services.jobs4.accept(f.account,{taskId:offer.taskId,reqId:1},f.ctx);f.advance(offer.task.durationS*1000);
    const body=JSON.stringify({taskId:offer.taskId,reqId:2,events:[{atMs:1,reactionMs:600,kind:'serve',payload:{value:'x'.repeat(262144)}}]});
    const response=await fetch('http://127.0.0.1:'+port+'/v1/jobs4/finish',{method:'POST',headers:{authorization:'Bearer fixture','content-type':'application/json'},body});
    assert.equal(response.status,413);assert.ok((await response.json()).error);assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1',[f.account])).n,0);
  }finally{await transport.close();}
});
test('G4f F1 identical task/log/time produces equal real paid-solo and server settlement',async()=>{
  const f=await fixture(),store=createMemorySoloStore(),solo=createSoloJobs4({...env,store,now:f.now,rng:seededRandom(53)}),offer=await f.accepted('banh_mi_que');
  solo.offers('solo',f.ctx);const saved=store.get('v2.jobs4.account.solo'),own=saved.tasks.find(t=>t.jobId===offer.jobId);
  Object.assign(own,structuredClone(offer),{status:'offered',acceptedAt:null});store.set('v2.jobs4.account.solo',saved);solo.accept('solo',{taskId:offer.taskId,reqId:1},f.ctx);
  f.advance(offer.task.durationS*1000);const body={taskId:offer.taskId,reqId:2,events:solution(offer.task)},server=await f.jobs.finish(f.account,body,f.ctx),local=solo.finish('solo',body,f.ctx);
  for(const key of ['money','jobXp','quality','valid','verifiedMinutes','u18Active','talentXpMul'])assert.equal(local[key],server[key],key);
});
test('G4f F3 lessons beside the real paid service change no wallet, XP or v2_jobs4_task row',async()=>{
  const f=await fixture(),store=createMemorySoloStore(),food=env.catalog.byFood.banh_mi_que;
  const transaction=(account,fn)=>store.tx(q=>fn({readSo:()=>q.get('test.so')??{entries:{}},writeSo:state=>q.set('test.so',state),readReceipt:id=>q.get('receipt:'+id),writeReceipt:(id,rec)=>q.set('receipt:'+id,rec)}));
  const evidence=()=>({npcId:food.seller??food.teacher,atMs:f.now(),verified:true});
  const composed=createFoodJobs4({...env,db,now:f.now,transaction,rng:seededRandom(17),proofs:{find:evidence,taste:evidence,teacherNear:()=>true}});
  const offer=(await composed.jobs.offers(f.account,f.ctx)).find(o=>o.jobId==='banh_mi_que');await composed.jobs.accept(f.account,{taskId:offer.taskId,reqId:1},f.ctx);
  const snapshot=async()=>({tasks:(await db.query('SELECT * FROM v2_jobs4_task WHERE account_id=$1 ORDER BY task_id',[f.account])).rows,xp:(await db.query('SELECT * FROM v2_job_xp WHERE account_id=$1 ORDER BY job_id',[f.account])).rows,ledger:(await db.query('SELECT * FROM wallet_ledger WHERE account_id=$1',[f.account])).rows});
  const before=await snapshot();
  for(const stage of ['find','taste'])assert.equal(composed.authority.confirm(f.account,{requestId:stage,foodId:food.id,stage,evidenceId:stage}).ok,true);
  const lesson=composed.authority.startLesson(f.account,{requestId:'start',foodId:food.id});assert.equal(lesson.ok,true);f.advance(lesson.task.durationS*1000);
  const result=composed.authority.finishLesson(f.account,{requestId:'finish',lessonId:lesson.lessonId,events:solution(lesson.task)});assert.equal(result.ok,true);assert.equal(result.emits.length,1);
  assert.deepEqual(await snapshot(),before);
  f.advance((offer.task.durationS-lesson.task.durationS)*1000);assert.ok((await composed.jobs.finish(f.account,{taskId:offer.taskId,reqId:2,events:solution(offer.task)},f.ctx)).money>0);
});
