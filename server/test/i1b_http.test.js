import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {bootTestServer,testConfig} from './helpers/client.mjs';
import {register as jobsApi} from '../src/api/jobs4.js';
import {register as talentsApi} from '../src/api/talents.js';
import {createServiceJobs4} from '../src/game/jobs4/service.js';
import {createV2Bus} from '../src/game/v2/bus.js';
import {ledger} from '../src/game/quest3_store.js';
import {createI1JobComposition} from '../src/game/v2/integration/jobs.js';
import {inputs as portLog} from '../../tests/v2/g3h_acceptance.test.mjs';
import {solution as foodLog} from '../../tests/v2/g4f_fixtures.test.mjs';
import {serviceLog,atHour} from '../../tests/v2/g6f_contract.test.mjs';
import {fixture as transportFixture,recording} from '../../tests/v2/helpers/g5g_fixture.mjs';
import {gameHourFloat,GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
import {shiftModifiers,shiftWindowOpen} from '../../js/shared/v2/jobs/rank.js';
import {shiftPay,dailyCap} from '../../js/shared/v2/econ.js';
let run,c,at,contextPort,contexts=new Map(),sessions={byAccount:new Map()},observed=[];
before(async()=>{
 at=atHour(8);const transport=transportFixture();
 run=await bootTestServer({}, {config:{...testConfig({TRANSPORT:'ws'}),v2:{enabled:true}},features:[['i1b_http',{async register(app){
  app.nowMs=()=>at;app.provide('v2bus',createV2Bus());app.provide('sessions',sessions);
  app.provide('social',{sessionOf:id=>sessions.byAccount.get(id)});
  app.provide('quest3Authority',{context:async id=>contexts.get(id)});
  app.provide('playtime',{usedTodayS:()=>0});app.provide('auth',{verifyAccess:async token=>({sub:token})});
  await talentsApi(app);
  c=await createI1JobComposition(app,{transportTable:transport.table,transportPorts:transport.ports});
  app.provide('jobs4Service',createServiceJobs4({db:app.db,now:()=>at,soProvider:c.collection.soProvider,onCatches:c.collection.onCatches}));
  await c.link();
  const plugins=c.plugins.map(p=>({...p,makeTask(seed,rank,ctx){observed.push({id:p.id,talent:ctx.talent});return p.makeTask(seed,rank,ctx);}}));
  contextPort=c.context;
  await jobsApi(app,{enabled:true,bus:app.get('v2bus'),tables:c.tables,plugins,policies:c.policies,context:(...args)=>contextPort(...args),runContext:c.weather.runContext});
 }}]]});
});
after(async()=>run?.app.stop('i1b-http'));
async function actor(){
 at=atHour(8);const db=run.app.db,id=(await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id",[new Date(at-96*3600000)])).id;
 await db.tx(q=>ledger(q,id,'seed:'+id,'fixture',1000000));
 contexts.set(id,{canPlay:true,age:'18+',accountCreatedAt:at-96*3600000,jobIdleMs:0,position:{x:0,z:0}});
 sessions.byAccount.set(id,{accountId:id,state:'active',channel:1,lastAcceptT:at,entity:{x:0,z:0,spd:0,yaw:0}});
 const call=async(path,body)=>{
  const response=await fetch(run.game+path,{method:body?'POST':'GET',headers:{authorization:'Bearer '+id,'content-type':'application/json'},body:body?JSON.stringify(body):undefined});
  const result=await response.json();return {status:response.status,body:result};
 };
 const offer=async job=>{const r=await call('/v1/jobs4');assert.equal(r.status,200,JSON.stringify(r.body));const o=r.body.jobs.find(o=>o.jobId===job);assert.equal(o.available,true,JSON.stringify(o));return o;};
 return {id,call,offer};
}
for(const [id,log]of [['hoa_tieu',portLog],['banh_mi_que',foodLog],['taxi',recording],['nghe_si',serviceLog]])test('I1b REAL HTTP '+id+' offers/accept/finish uses the composed family, real ledger and replay',async()=>{
 const f=await actor(),offer=await f.offer(id);
 const accepts=await Promise.all(Array.from({length:8},()=>f.call('/v1/jobs4/accept',{taskId:offer.taskId,reqId:1})));
 assert.ok(accepts.every(r=>r.status===200),JSON.stringify(accepts));
 const events=log(offer.task);at+=Math.ceil(Math.max(offer.minDurationS*1000,offer.task.durationS*1000||0,events.at(-1).atMs))+1;
 const last=events.findLast(e=>e.kind==='tel');if(last)contexts.get(f.id).position=last.payload;
 const finished=await f.call('/v1/jobs4/finish',{taskId:offer.taskId,reqId:2,events});assert.equal(finished.status,200,JSON.stringify(finished));
 assert.equal(finished.body.valid,true,JSON.stringify(finished.body));assert.ok(finished.body.money>0);assert.ok(finished.body.jobXp>0);
 const replay=await f.call('/v1/jobs4/finish',{taskId:offer.taskId,reqId:3,events});assert.equal(replay.body.replay,true);
 const wages=await run.app.db.one("SELECT count(*)::int n,sum(amount)::int amount FROM wallet_ledger WHERE account_id=$1 AND source='job4_wage'",[f.id]);
 assert.equal(wages.n,1);assert.equal(wages.amount,finished.body.money);
 if(id==='taxi')assert.equal((await run.app.db.one("SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1 AND source='job4_rental'",[f.id])).n,1);
});
test('I1b REAL HTTP work-slot refusal precedes taxi fee on ordinary and group start; successful group retry charges once',async()=>{
 const db=run.app.db;
 for(const group of [false,true]){
  const f=await actor();let offer,body,path;
  if(group){
   const party=(await db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id',[f.id])).id;
   await db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)',[f.id,party]);
   const created=await f.call('/v1/jobs4/group/create',{jobId:'taxi',role:'tai_xe',reqId:1});assert.equal(created.status,200,JSON.stringify(created));
   body={groupId:created.body.groupId,reqId:2};path='/v1/jobs4/group/start';
  }else{offer=await f.offer('taxi');body={taskId:offer.taskId,reqId:1};path='/v1/jobs4/accept';}
  await db.query('INSERT INTO game.talent_work_slots(account_id,instance_id,from_ms,to_ms) VALUES($1,$2,$3,$4)',[f.id,'fixture:work',at,at+60000]);
  const refused=await f.call(path,body);assert.equal(refused.status,409,JSON.stringify(refused));assert.equal(refused.body.error,'active_session');
  assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1 AND source='job4_rental'",[f.id])).n,0);
  await db.query('UPDATE game.talent_work_slots SET settled_source=$2 WHERE account_id=$1',[f.id,'fixture:released']);
  const accepted=await f.call(path,body);assert.equal(accepted.status,200,JSON.stringify(accepted));assert.equal((await f.call(path,body)).status,200);
  assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1 AND source='job4_rental'",[f.id])).n,1);
 }
});
test('I1b real G19 params envelope reaches the original makeTask and far taxi finish pays zero',async()=>{
 const f=await actor();await run.app.db.query('INSERT INTO game.talent_nodes(account_id,node_id,learned_at) VALUES($1,$2,$3)',[f.id,'drive.t2',at]);
 observed=[];const offer=await f.offer('taxi');assert.ok(observed.some(o=>o.id==='taxi'&&o.talent.toleranceMul===1.25),JSON.stringify(observed));
 assert.equal((await f.call('/v1/jobs4/accept',{taskId:offer.taskId,reqId:1})).status,200);
 const events=recording(offer.task);at+=Math.ceil(Math.max(offer.minDurationS*1000,events.at(-1).atMs))+1;contexts.get(f.id).position={x:10000,z:10000};
 const r=await f.call('/v1/jobs4/finish',{taskId:offer.taskId,reqId:2,events});assert.equal(r.status,200,JSON.stringify(r));assert.equal(r.body.valid,false);assert.equal(r.body.money,0);assert.equal(r.body.jobXp,0);
});
test('I1b real trusted street occurrence and rain reach HTTP pay through the existing modifier cap',async()=>{
 const f=await actor(),point={position:{x:0,z:0}};let found;
 for(let delta=0;delta<GAME_DAY_S*1000*100;delta+=10000){
  const t=Math.ceil(V2_CLOCK_EPOCH_MS+delta),W=c.weather.weatherOf(t),events=c.weather.eventsAt(point,t);
  const modifiers=shiftModifiers(c.tables,{jobId:'xe_om',gameHour:gameHourFloat(t),weather:W,streetEvents:events});
  if(W.rain&&events.length&&shiftWindowOpen(c.tables,{jobId:'xe_om',rank:'hoc_viec',gameHour:gameHourFloat(t)})&&modifiers.reduce((a,b)=>a+b,0)>.35){found={t,W,events,modifiers};break;}
 }
 assert.ok(found,'real scheduled occurrence with overlapping modifiers');at=found.t;sessions.byAccount.get(f.id).lastAcceptT=at;
 const offer=await f.offer('xe_om');assert.equal(offer.task.weather.rain,true);assert.deepEqual(offer.modifiers,found.modifiers);
 assert.equal((await f.call('/v1/jobs4/accept',{taskId:offer.taskId,reqId:1})).status,200);
 const events=recording(offer.task);at+=Math.ceil(Math.max(offer.minDurationS*1000,events.at(-1).atMs))+1;contexts.get(f.id).position=events.findLast(e=>e.kind==='tel').payload;
 const result=await f.call('/v1/jobs4/finish',{taskId:offer.taskId,reqId:2,events});assert.equal(result.status,200,JSON.stringify(result));assert.equal(result.body.valid,true);
 const expected=shiftPay(c.tables.economy,{rank:offer.rank,seconds:result.body.verifiedMinutes*60,quality:result.body.quality,modifiers:found.modifiers,
  dailyCap:dailyCap(c.tables.economy,96*3600000),minutesWorkedToday:0,earnedToday:0,groupRealPlayers:1,afkMs:0});
 assert.equal(result.body.money,expected);assert.ok(result.body.money>0);
});
test('I1b HTTP context port runs after authority validation and refuses a third key',async()=>{
 const f=await actor(),saved=contextPort;let calls=0;
 contextPort=(...args)=>{calls++;return {...saved(...args),soUnlocked:['forged']};};
 try{
  contexts.get(f.id).canPlay=false;
  assert.equal((await f.call('/v1/jobs4')).status,403);assert.equal(calls,0);
  contexts.get(f.id).canPlay=true;
  const refused=await f.call('/v1/jobs4');assert.equal(refused.status,503);assert.equal(refused.body.error,'service_unavailable');assert.equal(calls,1);
 }finally{contextPort=saved;}
 assert.equal((await f.call('/v1/jobs4')).status,200);
});
