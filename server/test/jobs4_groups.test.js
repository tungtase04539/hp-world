import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createJobs4} from '../src/game/jobs4/index.js';
import {loadTables} from '../../tests/v2/harness.mjs';
import {definePlugin} from '../../js/shared/v2/jobs_api.js';
import {groupMoneyBonus,shiftPay,dailyCap} from '../../js/shared/v2/econ.js';
import {realMsUntilGameHour} from '../../js/shared/v2/clock.js';
const tables=loadTables();let db;

test('G6fFU night_net refuses non-pullers at create/join and stores the same NPC roster in every task', async () => {
 const {fisherPlugin}=await import('../../js/shared/v2/jobs/service/fishing.js');
 for (const count of [1,2,3,4]) {
  const at=Math.ceil(Date.now()+realMsUntilGameHour(Date.now(),23)), ids=[];
  for(let i=0;i<5;i++)ids.push((await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id);
  const party=(await db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id',[ids[0]])).id;
  for(const id of ids){
   await db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)',[id,party]);
   await db.query("INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,'ngu_dan_song',10500,10)",[id]);
  }
  const ctx={canPlay:true,age:'18+',position:{x:-441.9,z:-58.8},weather:{state:'clear',wind:.7}};
  const jobs=createJobs4({db,tables,plugins:[fisherPlugin],now:()=>at,
   policies:{ngu_dan_song:{offerContext:()=>({now:at,groupTask:'night_net',pullers:4})}},
   authority:{context:()=>ctx,sessionOf:()=>({channel:1,entity:{x:0,z:0}})}});
  await assert.rejects(jobs.group.create(ids[0],{jobId:fisherPlugin.id,role:'ngu_dan',reqId:0},ctx),/bad_request/);
  const group=await jobs.group.create(ids[0],{jobId:fisherPlugin.id,role:'keo_luoi_1',reqId:1},ctx);
  assert.deepEqual(group.roles.map(r=>r.id),fisherPlugin.roles.slice(1));
  for(let i=1;i<count;i++)await jobs.group.join(ids[i],{groupId:group.groupId,role:`keo_luoi_${i+1}`,reqId:2},ctx);
  await assert.rejects(jobs.group.join(ids[4],{groupId:group.groupId,role:'ngu_dan',reqId:2},ctx),/bad_request/);
  if(count===4)await assert.rejects(jobs.group.join(ids[4],{groupId:group.groupId,role:'keo_luoi_4',reqId:2},ctx),/role_taken/);
  const started=await jobs.group.start(ids[0],{groupId:group.groupId,reqId:3},ctx);
  assert.equal(started.roles.filter(r=>!r.npc).length,count);
  for(const offer of started.tasks)assert.deepEqual(offer.task.slots.map(({id,npc})=>({id,npc})),started.roles.map(({id,npc})=>({id,npc})));
 }
});
before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);});after(async()=>db?.close());
const roles=['cook','prep','serve','clean','wrap'];
const plugin=definePlugin({id:'banh_mi_que',group:'food',roles,makeTask:(seed,rank,ctx)=>({seed,rank,role:ctx.role,durationS:240}),
 minDurationS:t=>t.durationS,score:events=>({quality:events.at(-1).payload.quality,valid:events.at(-1).payload.valid,flags:[]})});
const log=(quality=1,valid=true)=>[0,60010,120040,180020,240000].map(atMs=>({atMs,reactionMs:180,kind:'step',payload:{quality,valid}}));
async function fixture(count,{devices=Array.from({length:count},(_,i)=>'device'+i),roleShares}={}){
 let at=Date.now();at=Math.ceil(at+realMsUntilGameHour(at,8));
 const ids=[];for(let i=0;i<count;i++)ids.push((await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id);
 const party=(await db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id',[ids[0]])).id;
 for(const id of ids)await db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)',[id,party]);
 const contexts=new Map(ids.map(id=>[id,{canPlay:true,dailyLimitReached:false,age:'18+',accountCreatedAt:at-96*3600000,jobIdleMs:0}]));
 const sessions=new Map(ids.map(id=>[id,{channel:2,entity:{x:0,z:0}}]));
 const events=[];const jobs=createJobs4({db,tables,plugins:[{...plugin,roleShares}],now:()=>at,bus:{emit:(kind,payload)=>events.push({kind,payload})},
 authority:{context:id=>contexts.get(id),sessionOf:id=>sessions.get(id),deviceIdOf:id=>devices[ids.indexOf(id)]},playtime:{usedTodayS:()=>0}});
 const group=await jobs.group.create(ids[0],{jobId:plugin.id,role:roles[0],reqId:1},contexts.get(ids[0]));
 const join=i=>jobs.group.join(ids[i],{groupId:group.groupId,role:roles[i],reqId:2},contexts.get(ids[i]));
 const start=()=>jobs.group.start(ids[0],{groupId:group.groupId,reqId:3},contexts.get(ids[0]));
 const finish=(i,task,quality=1,valid=true)=>jobs.finish(ids[i],{taskId:task.taskId,reqId:4,events:log(quality,valid)},contexts.get(ids[i]));
 return {jobs,ids,party,contexts,sessions,events,group,join,start,finish,advance:ms=>at+=ms,now:()=>at};
}
async function run(count,options={}){
 const f=await fixture(count,options);for(let i=1;i<count;i++)await f.join(i);
 const started=await f.start(),tasks=f.ids.map(id=>started.tasks.find(t=>t.accountId===id));f.advance(240000);
 const pending=[];for(let i=0;i<count;i++)pending.push(await f.finish(i,tasks[i]));
 const results=[];for(let i=0;i<count;i++)results.push(await f.finish(i,tasks[i]));
 return {...f,started,tasks,pending,results};
}
test('1/2/3/4/5 distinct devices: 0/8/10/12/12 percent; NPCs never paid',async()=>{
 for(const count of [1,2,3,4,5]){
  const f=await run(count);assert.equal(f.started.roles.filter(r=>r.npc).length,roles.length-count);
  const bonus=groupMoneyBonus(tables.economy,f.ids.map((accountId,i)=>({accountId,deviceId:'device'+i,verified:true})),f.ids[0]);
  assert.equal(bonus,[0,0,.08,.1,.12,.12][count]);
  for(const [i,result]of f.results.entries()){
   assert.equal(result.replay,true);
   assert.equal(result.money,shiftPay(tables.economy,{rank:'hoc_viec',seconds:240,quality:1,modifiers:f.tasks[i].modifiers,groupRealPlayers:count,dailyCap:dailyCap(tables.economy,96*3600000)}));
   assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE idempotency_key=$1',['job4:'+result.taskId])).n,1);
  }
  assert.equal(f.events.length,count);assert.equal(f.started.tasks.length,count);
  for(const pending of f.pending.slice(0,-1))assert.equal(pending.pending,true);
 }
});
test('same device counts once, unknown self earns no bonus, unknown others do not count',async()=>{
 for(const devices of [['same','same'],['one',null],['one','two',null],['same','same','third']]){
  const f=await run(devices.length,{devices});
  for(let i=0;i<devices.length;i++){
   const bonus=groupMoneyBonus(tables.economy,f.ids.map((accountId,j)=>({accountId,deviceId:devices[j],verified:true})),f.ids[i]);
   const expected=shiftPay(tables.economy,{rank:'hoc_viec',seconds:240,quality:1,dailyCap:dailyCap(tables.economy,96*3600000),groupRealPlayers:Math.max(0,tables.economy.groupMoney.indexOf(bonus)),modifiers:f.tasks[i].modifiers});
   assert.equal(f.results[i].money,expected);
  }
 }
});
test('party membership, channel and 40 m presence are required; roles are exclusive',async()=>{
 const f=await fixture(3);await db.query('DELETE FROM game.party_member WHERE account_id=$1',[f.ids[1]]);await assert.rejects(f.join(1),/not_in_party/);
 f.sessions.get(f.ids[2]).entity.x=40.01;await assert.rejects(f.join(2),/not_present/);
 f.sessions.get(f.ids[2]).entity.x=40;f.sessions.get(f.ids[2]).channel=3;await assert.rejects(f.join(2),/not_present/);
 f.sessions.get(f.ids[2]).channel=2;await f.join(2);
 await assert.rejects(f.jobs.group.join(f.ids[2],{groupId:f.group.groupId,role:'cook',reqId:2},f.contexts.get(f.ids[2])),/role_taken/);
 await f.jobs.group.leave(f.ids[2],{groupId:f.group.groupId,reqId:3});await f.join(2);
 const started=await f.start();assert.equal(started.tasks.length,2);
 await assert.rejects(f.jobs.group.leave(f.ids[2],{groupId:f.group.groupId,reqId:4}),/group_started/);
});
test('shared quality excludes invalid players; normalised roles and per-member cap/decay',async()=>{
 const shares={cook:2,prep:1,serve:1,clean:1,wrap:1};const f=await fixture(3,{roleShares:shares});await f.join(1);await f.join(2);
 const started=await f.start(),tasks=f.ids.map(id=>started.tasks.find(t=>t.accountId===id));
 assert.ok(Math.abs(started.roles.reduce((n,r)=>n+r.share,0)/started.roles.length-1)<1e-12);
 await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at) VALUES($1,$2,'shop4_counter',3500000,0,1,$3)",[f.ids[0],'group-cap:'+f.ids[0],new Date(f.now())]);
 f.advance(240000);await f.finish(0,tasks[0],.8);await f.finish(1,tasks[1],1.2);const bad=await f.finish(2,tasks[2],1.25,false);assert.equal(bad.money,0);
 assert.equal(Number((await db.one('SELECT quality FROM v2_jobs4_group WHERE id=$1',[f.group.groupId])).quality),1);
 for(let i=0;i<2;i++){
  const result=await f.finish(i,tasks[i]);assert.equal(result.quality,1);
  const share=started.roles.find(r=>r.id===roles[i]).share,economy={...tables.economy,rates:{...tables.economy.rates,hoc_viec:tables.economy.rates.hoc_viec*share}};
  const expected=shiftPay(economy,{rank:'hoc_viec',seconds:240,quality:1,groupRealPlayers:2,earnedToday:i===0?3500000:0,dailyCap:3500000,modifiers:tasks[i].modifiers});
  assert.equal(result.money,expected);
 }
 assert.equal(f.events.length,2);
});
test('simultaneous final logs settle every member once; missing member times out to zero',async()=>{
 const f=await fixture(2);await f.join(1);const started=await f.start(),tasks=f.ids.map(id=>started.tasks.find(t=>t.accountId===id));f.advance(240000);
 await Promise.all(Array.from({length:8},(_,i)=>f.finish(i%2,tasks[i%2])));
 assert.equal(f.events.length,2);for(const id of f.ids)assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1',[id])).n,1);
 const g=await fixture(2);await g.join(1);const other=await g.start(),work=g.ids.map(id=>other.tasks.find(t=>t.accountId===id));g.advance(240000);
 assert.equal((await g.finish(0,work[0])).pending,true);g.advance(21*60000);
 const paid=await g.finish(0,work[0]);assert.ok(paid.money>0);assert.equal((await g.finish(1,work[1])).money,0);assert.equal(g.events.length,1);
});
