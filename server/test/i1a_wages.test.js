import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {fixture,stall} from '../../tests/v2/fixtures/g8_server.mjs';
import {loadTables} from '../../tests/v2/harness.mjs';
import {dummyPlugin,goodEvents} from '../../tests/v2/fixtures/dummy_plugin.mjs';
import {history,JOB_DAILY_CAP_SOURCES} from '../src/game/jobs4/pay.js';
import {jobEarnedToday,JOB_DAILY_CAP_SOURCES as shopSources} from '../../js/shared/v2/shop_sim.js';
import {createJobs4} from '../src/game/jobs4/index.js';
import {createServices} from '../src/game/services.js';
import {createRoleWage} from '../src/game/talent/v2.js';
import {createQuest3Store} from '../src/game/quest3_store.js';
import {ledger} from '../src/game/quest3_store.js';
import {createQuest3Engine,loadQuest3Content,questCycle} from '../src/game/quest3_engine.js';
import {loadV2StoryContent} from '../src/game/quest3_world.js';
import {shiftPay,counterShiftPay,dailyCap} from '../../js/shared/v2/econ.js';
import {vnDay,realMsUntilGameHour} from '../../js/shared/v2/clock.js';

const sources=['job_wage','job4_wage','shop4_counter','svc_wage','talent_role_wage'];
const facts={origin:null,chaptersDone:[],ranks:{},relLevels:null,qualityShifts:null,owns:null,reputation:null,shopLevel:null};
const ctx={canPlay:true,age:'18+',gameHour:10,position:{x:0,z:0},jobIdleMs:0};
test('I1a every committed wage source caps real jobs4, counter, ride, street task and talent pay',async t=>{
 const f=await fixture(t),tables=loadTables(),cap=dailyCap(tables.economy,0);let serial=0;
 assert.deepEqual(JOB_DAILY_CAP_SOURCES,sources);assert.deepEqual(shopSources,sources);
 const create=async source=>{
  const id=await f.account({level:7});await f.db.query('UPDATE accounts SET created_at=$2 WHERE id=$1',[id,new Date(f.now())]);
  const key='i1-cap:'+id;
  await f.db.tx(async q=>{await ledger(q,id,key,source,cap,'none','income');await q.query('UPDATE wallet_ledger SET created_at=$2 WHERE idempotency_key=$1',[key,new Date(f.now())]);});
  assert.equal((await history(f.db,id,'giao_hang',f.now())).earnedToday,cap);
  assert.equal(await f.db.tx(q=>f.shop.earnedToday(q,id,f.now())),cap);
  return id;
 };
 const content=await loadV2StoryContent(await loadQuest3Content());
 for(const name of ['main','side','daily','weekly','season','collections','jobs'])if(content[name]?.quests)content[name].quests=[];
 const q={id:'v2vp.i1a.cap',version:1,kind:'daily',status:'live',phase:'personal',title:{vi:'Thử trần',en:'Cap fixture'},summary:{vi:'Thử trần',en:'Cap fixture'},giver:{npcId:'man_ga'},requires:{},repeat:{mode:'daily'},steps:[{id:'i1a.wait',kind:'wait',text:{vi:'Chờ',en:'Wait'}}],rewards:{},v2:{source:'G13c',task:'i1a.cap',pay:{payMinutes:6,rel:0,giver:'n08_minh',jobId:'giao_hang'}}};
 content.daily.quests=[q];
 const store=createQuest3Store(f.db),engine=createQuest3Engine({db:f.db,store,content,config:{enabled:true,intentRate:1000},now:f.now,readFacts:async()=>facts});t.after(()=>engine.close());
 for(const source of sources){
  f.setNow(Math.ceil(f.now()+realMsUntilGameHour(f.now(),8)));
  const id=await create(source),jobs=createJobs4({db:f.db,tables,plugins:[dummyPlugin],now:f.now,playtime:{usedTodayS:async()=>0}}),jobCtx={...ctx,accountCreatedAt:f.now()};
  const o=(await jobs.offers(id,jobCtx)).find(o=>o.jobId===dummyPlugin.id);assert.ok(o);
  await jobs.accept(id,{taskId:o.taskId,reqId:1},jobCtx);f.advance(240000);
  const done=await jobs.finish(id,{taskId:o.taskId,reqId:2,events:goodEvents(o.task)},jobCtx);
  assert.equal(done.money,shiftPay(tables.economy,{rank:o.rank,seconds:240,quality:done.quality,modifiers:o.modifiers,earnedToday:cap,dailyCap:cap}),source+' -> jobs4');

  const counter=await create(source);await f.cmd(counter,'claim',{lotId:stall,hold:'rent'});await f.cmd(counter,'menu',{lotId:stall,shopType:'tra_da',price:3000});await f.cmd(counter,'open',{lotId:stall});f.positions.set(counter,{at:f.now(),room:'shop4:'+stall});
  const started=await f.cmd(counter,'counter_start',{lotId:stall});
  for(let i=0;i<8;i++){f.advance(30000);f.positions.set(counter,{at:f.now(),room:'shop4:'+stall});await f.cmd(counter,'counter_heartbeat',{shiftId:started.shiftId});}
  const paid=await f.cmd(counter,'counter_submit',{shiftId:started.shiftId,events:[{atMs:240000}]});
  assert.equal(paid.pay,counterShiftPay(tables.economy,{customers:1,seconds:240,quality:1,rank:'chu',earnedToday:cap,dailyCap:cap,minutesWorkedToday:0,afkMs:0}),source+' -> counter');
  await f.cmd(counter,'close',{lotId:stall});await f.cmd(counter,'release',{lotId:stall});

  const seller=await create(source),buyer=await f.account();for(const aid of [seller,buyer])await f.db.query("INSERT INTO identities(account_id,provider,subject) VALUES($1,'device',$2)",[aid,'i1:'+aid]);
  const sessions=new Map([seller,buyer].map(aid=>[aid,{state:'active',entity:{x:0,z:0},lastAcceptT:f.now(),channel:1}]));
  const svc=createServices({db:f.db,tables,now:f.now,passive:f.shop.passive,ledger,sessions:()=>({byAccount:sessions}),social:()=>({blocked:async()=>false}),friends:()=>({isFriend:async()=>true}),authority:()=>({context:async()=>ctx}),trust:()=>({level:async()=>1})});
  svc.registerProvider('ride',{jobId:()=> 'xe_om',quote:async()=>({price:10000}),verify:async()=>({seconds:300,quality:1.25,routeVerified:true}),deliver:async(q,order)=>{assert.ok(await q.one('SELECT id FROM accounts WHERE id=$1',[order.buyer_id]));}});
  const order=await svc.start(buyer,{kind:'ride',sellerId:seller,target:{},requestId:'ride_cap_'+serial++});f.advance(300000);
  const receipt=await svc.complete(buyer,{orderId:order.id});assert.equal(receipt.earnedToday,cap);
  assert.equal(receipt.sellerGets,shiftPay(tables.economy,{rank:'hoc_viec',seconds:300,quality:1.25,earnedToday:cap,dailyCap:cap}),source+' -> ride');

  const task=await create(source);await store.saveProgress(task,{questId:q.id,version:1,status:'done',stepId:null,counters:{},choices:{definition:q},eventIds:[]},{cycle:questCycle(q,f.now())});
  const state=await engine.state(task,ctx);await engine.command(task,{kind:'claim',targetId:q.id,reqId:1,sessionRevision:state.revision},ctx);
  assert.equal((await f.db.one("SELECT amount FROM wallet_ledger WHERE account_id=$1 AND source='quest'",[task])).amount,shiftPay(tables.economy,{rank:'hoc_viec',seconds:360,quality:1,earnedToday:cap,dailyCap:cap}),source+' -> street task');

  const talent=await create(source),instance=randomUUID(),slotId=randomUUID();await f.db.query("INSERT INTO game.talent_instances(id,kind,definition_id,owner_id,state) VALUES($1,'role','drive',$2,'active')",[instance,talent]);
  const roleWage=createRoleWage({tables,economy:tables.economy,ledger,authority:{context:async()=>ctx},now:f.now});
  const role=await f.db.tx(q=>roleWage(q,talent,{slot_id:slotId,instance_id:instance,from_ms:f.now()-480000,to_ms:f.now()},'i1a'));
  assert.equal(role.wage,shiftPay(tables.economy,{rank:'hoc_viec',seconds:480,quality:1,earnedToday:cap,dailyCap:cap}),source+' -> talent');
 }
});

test('I1a cap windows are half-open VN days; quest exception and passive exclusion do not double-count talent',async t=>{
 const f=await fixture(t),id=await f.account(),start=Date.parse(vnDay(f.now())+'T00:00:00+07:00');let serial=0;
 for(const [source,amount,key,at]of [
  ...sources.map(source=>[source,10,'i1-window:'+source,start]),
  ['quest',20,`quest:${id}:v2vp.window`,start+86400000-1],['quest',500,'quest:unrelated',start],
  ['talent_role_wage',500,'outside:end',start+86400000],['job_wage',500,'outside:start',start-1],
  ['job_wage',-100,'negative:wage',start],['v2_till',500,'passive:collect',start],['fleet_collect',500,'passive:fleet',start],
 ])await f.db.query('INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at) VALUES($1,$2,$3,$4,100000000,$5,$6)',[id,key,source,amount,100+serial++,new Date(at)]);
 assert.equal((await history(f.db,id,'giao_hang',start)).earnedToday,70);
 assert.equal(await f.db.tx(q=>f.shop.earnedToday(q,id,start)),70);
 const rows=(await f.db.query('SELECT * FROM wallet_ledger WHERE account_id=$1',[id])).rows.map(r=>({...r,created_at:new Date(r.created_at).getTime()}));
 assert.equal(jobEarnedToday(rows,id,start),70);
 assert.equal((await history(f.db,id,'giao_hang',start+86400000)).earnedToday,500);
 const talent=await f.account(),instance=randomUUID(),tables=loadTables();
 await f.db.query('UPDATE accounts SET created_at=$2 WHERE id=$1',[talent,new Date(f.now())]);
 await f.db.query("INSERT INTO game.talent_instances(id,kind,definition_id,owner_id,state) VALUES($1,'role','drive',$2,'active')",[instance,talent]);
 await f.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at) VALUES($1,'talent-half-cap','talent_role_wage',800000,1000000,1,$2)",[talent,new Date(f.now())]);
 const pay=createRoleWage({tables,economy:tables.economy,ledger,authority:{context:async()=>ctx},now:f.now});
 const once=await f.db.tx(q=>pay(q,talent,{slot_id:randomUUID(),instance_id:instance,from_ms:f.now()-480000,to_ms:f.now()},'i1a'));
 assert.equal(once.wage,shiftPay(tables.economy,{rank:'hoc_viec',seconds:480,quality:1,earnedToday:800000,dailyCap:1500000}));
 assert.ok(once.wage>shiftPay(tables.economy,{rank:'hoc_viec',seconds:480,quality:1,earnedToday:1600000,dailyCap:1500000}));
});
