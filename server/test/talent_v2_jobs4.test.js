import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createTalents} from '../src/game/talent/core.js';
import {createTalentBridge} from '../src/game/talent/bridge.js';
import {createTalentV2,subscribeJobs4,loadTalentV2Config,u18SourceId} from '../src/game/talent/v2.js';
import {createV2Bus} from '../src/game/v2/bus.js';
import {groupBonusPct} from '../../js/shared/talent/core.js';

const config=loadTalentV2Config(),time=Date.now(),now=()=>time;
let db;
before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);});
after(async()=>db?.close());
async function account(age='18+'){
 return (await db.one('INSERT INTO accounts(age_band) VALUES($1) RETURNING id',[age])).id;
}
function service({played=0,v2=true}={}){
 let layer,used=played;
 const modules={reconcile:(q,id)=>layer.reconcile(q,id)};
 const talents=createTalents({db,now,modules,...(v2?{v2:config}:{}),authority:{
  verifyFact:(q,f)=>['jobs4','talent_v2'].includes(f.evidence.service)?layer.verifyFact(q,f):true,
 }});
 const bridge=createTalentBridge({db,talents,now,...(v2?{v2:config,afterAppend:(...args)=>layer.afterAppend(...args)}:{})});
 layer=createTalentV2({economy:config.economy,bridge,now,playedSecondsToday:async(q,id)=>{
  assert.notEqual(q,db);assert.ok(await q.one('SELECT id FROM accounts WHERE id=$1',[id]));return used;
 }});
 return {talents,bridge,layer,setPlayed:s=>used=s};
}
async function task(id,{groupId=null,role=null,status='done',valid=true,flags=[],from=time-240000,to=time,revision=2,jobId='phu_bep'}={}){
 const taskId='j4:'+randomUUID();
 await db.query(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,role,group_id,seed,task,status,valid,flags,
  accepted_at,finished_at,expires_at,revision,min_duration_s,active_seconds)
  VALUES($1,$2,$3,'hoc_viec',$4,$5,'1','{}',$6,$7,$8,$9,$10,$11,$12,0,$13)`,
 [id,taskId,jobId,role,groupId,status,valid,JSON.stringify(flags),from===null?null:new Date(from),to===null?null:new Date(to),new Date(time+60000),revision,from===null||to===null?0:(to-from)/1000]);
 return taskId;
}
async function group(count,{club=false,late=false,minor=false,npc=false,invalidLast=false}={}){
 const ids=[];for(let i=0;i<count;i++)ids.push(await account(minor?'16-17':'18+'));
 const groupId=randomUUID(),roles=Array.from({length:4},(_,i)=>({id:'r'+i,npc:i>=count||npc&&i===count-1}));
 await db.query(`INSERT INTO v2_jobs4_group(id,leader_id,job_id,party_id,roles,status,seed,expires_at)
  VALUES($1,$2,'phu_bep',$3,$4,'done','1',$5)`,[groupId,ids[0],randomUUID(),JSON.stringify(roles),new Date(time+60000)]);
 const tasks=[];
 for(let i=0;i<count;i++){
  const tid=await task(ids[i],{groupId,role:'r'+i,valid:!(invalidLast&&i===count-1)});tasks.push(tid);
  await db.query('INSERT INTO v2_jobs4_group_member(group_id,account_id,role,task_id) VALUES($1,$2,$3,$4)',[groupId,ids[i],'r'+i,tid]);
 }
 if(club){
  const clubId=randomUUID();await db.query('INSERT INTO game.clubs(id,name,badge) VALUES($1,$2,$3)',[clubId,'Nhóm '+clubId,'{}']);
  for(const id of ids)await db.query("INSERT INTO game.club_members(account_id,club_id,role,joined_at) VALUES($1,$2,'member',$3)",[id,clubId,new Date(time-240000+(late?1:-1))]);
 }
 return {ids,tasks,groupId};
}
const countIntervals=async id=>(await db.one('SELECT count(*)::int AS n FROM game.talent_activity_intervals WHERE account_id=$1',[id])).n;

test('G19 done task awards XP once across two completion events and reconcile',async()=>{
 const id=await account(),tid=await task(id),s=service(),bus=createV2Bus();
 let deliveries=0;
 const off=subscribeJobs4({bus,db,jobs4Finished:async(...args)=>{deliveries++;return s.layer.jobs4Finished(...args);},log:error=>assert.fail(error.message)});
 const payload={accountId:id,shiftId:tid,jobId:'phu_bep',quality:1,valid:true,amount:0};
 bus.emit('v2.shift.done',payload);bus.emit('v2.shift.done',payload);
 for(let i=0;i<100&&deliveries<2;i++)await new Promise(r=>setTimeout(r,10));
 const state=await s.talents.state(id);off();
 assert.equal(deliveries,2);assert.equal(state.xp,20);assert.equal(await countIntervals(id),1);
 assert.equal(await db.tx(q=>s.layer.jobs4Finished(q,id,tid)),null);
 const invalid=await account(),bad=await task(invalid,{valid:false});
 assert.equal(await db.tx(q=>s.layer.jobs4Finished(q,invalid,bad)),null);assert.equal(await countIntervals(invalid),0);
 const afk=await account(),idle=await task(afk,{flags:['afk']});
 await db.tx(q=>s.layer.jobs4Finished(q,afk,idle));assert.equal((await s.talents.state(afk)).xp,0);
});
test('G19 jobs4 verification binds account, revision, exact interval, kind, source and group',async()=>{
 const id=await account(),tid=await task(id),s=service();
 const fact={sourceId:'jobs4:'+tid+':1',accountId:id,category:'work',kind:'shift',fromMs:time-240000,toMs:time,activeSeconds:240,evidence:{service:'jobs4',entityId:tid,revision:2}};
 for(const bad of [{...fact,evidence:{...fact.evidence,revision:3}},{...fact,fromMs:time-241000,activeSeconds:241},
  {...fact,kind:'contract'},{...fact,sourceId:'jobs4:forged:1'},{...fact,accountId:await account()}]){
  await assert.rejects(db.tx(q=>s.bridge.append(q,bad)),/not_eligible/);
 }
 assert.equal(await countIntervals(id),0);
 const g=await group(2),bonus={...fact,accountId:g.ids[0],sourceId:'jobs4:'+g.tasks[0]+':group',kind:'group_bonus',category:'group_bonus',bonusPct:20,evidence:{service:'jobs4',entityId:g.tasks[0],revision:2}};
 assert.equal(await db.tx(q=>s.layer.verifyFact(q,bonus)),false);
 assert.equal(await db.tx(q=>s.layer.verifyFact(q,{...bonus,instanceId:randomUUID()})),false);
 assert.equal(await db.tx(q=>s.layer.verifyFact(q,{...bonus,instanceId:g.groupId})),true);
 const off=service({v2:false});await assert.rejects(db.tx(q=>off.bridge.append(q,fact)),/bad_payload/);
});
test('G19 real group 2/3/4, prior club, full roles, NPC/invalid exclusion and cap',async()=>{
 const cases=[{n:2,pct:20},{n:3,pct:35},{n:4,pct:75},{n:2,club:true,pct:45},{n:3,club:true,pct:60},
  {n:4,club:true,pct:100},{n:2,club:true,late:true,pct:20},{n:4,npc:true,pct:35},{n:4,invalidLast:true,pct:35}];
 for(const c of cases){
  const g=await group(c.n,c),s=service();
  await db.tx(q=>s.layer.jobs4Finished(q,g.ids[0],g.tasks[0]));
  const snapshot=await s.talents.state(g.ids[0]);
  assert.equal(snapshot.xp,20*(1+c.pct/100),JSON.stringify(c));
  const bonus=await db.one("SELECT segments FROM game.talent_activity_intervals WHERE account_id=$1 AND category='group_bonus'",[g.ids[0]]);
  assert.equal(bonus.segments[0].bonusPct,c.pct);
 }
 const members=Array.from({length:4},(_,i)=>({accountId:String(i),verified:true,npc:false,roleId:'r'+i}));
 assert.equal(groupBonusPct(members,'0',{fullRoles:false,roles:members.map(m=>m.roleId)}),50);
 assert.equal(groupBonusPct(members,'0',{fullRoles:true,roles:['r0','r1','r2','r3']}),75);
 assert.equal(groupBonusPct(members,'0',{fullRoles:true}),50);
 const malformed=await group(2),s=service();
 await db.query('UPDATE v2_jobs4_group SET roles=$2 WHERE id=$1',[malformed.groupId,JSON.stringify([null])]);
 await db.tx(q=>s.layer.reconcile(q,malformed.ids[0]));
 assert.equal((await s.talents.state(malformed.ids[0])).xp,20);
});
test('G19 jobs4 minor bonus adds 50 percent inside the same 100 percent cap; adults never receive it',async()=>{
 for(const [age,expected]of [['16-17',30],['18+',20]]){
  const id=await account(age),tid=await task(id),s=service({played:240});
  await db.tx(q=>s.layer.jobs4Finished(q,id,tid,{u18Active:true}));assert.equal((await s.talents.state(id)).xp,expected);
 }
 for(const [n,club,expected]of [[2,false,34],[3,false,37],[4,false,40],[4,true,40]]){
  const g=await group(n,{minor:true,club}),s=service({played:240});
  await db.tx(q=>s.layer.jobs4Finished(q,g.ids[0],g.tasks[0],{u18Active:true}));
  assert.equal((await s.talents.state(g.ids[0])).xp,expected);
 }
 const id=await account('16-17'),tid=await task(id),s=service({played:34*60});
 assert.equal(await db.tx(q=>s.layer.u18AtShiftStart(q,id,tid)),false);
 s.setPlayed(240);assert.equal(await db.tx(q=>s.layer.u18AtShiftStart(q,id,tid)),true);
 const adult=await account('18+'),adultTask=await task(adult);assert.equal(await db.tx(q=>s.layer.u18AtShiftStart(q,adult,adultTask)),false);
});
test('G19 afterAppend boosts minor fishing and life facts once, uses q, skips late/zero/AFK and hashes long IDs',async()=>{
 for(const kind of ['life2','life'])for(const played of [240,34*60]){
  const id=await account('16-17'),s=service({played});
  const fact={accountId:id,sourceId:kind+':source:1',category:'leisure',kind:'activity',fromMs:time-240000,toMs:time,activeSeconds:240,evidence:{service:kind,entityId:'source'}};
  await db.tx(q=>s.bridge.append(q,fact));await db.tx(q=>s.bridge.append(q,fact));
  assert.equal((await s.talents.state(id)).xp,played===240?30:20);assert.equal(await countIntervals(id),played===240?2:1);
 }
 const id=await account('16-17'),s=service(),sourceId='life2:'+'x'.repeat(154);
 const fact={accountId:id,sourceId,category:'leisure',kind:'reel',fromMs:time-240000,toMs:time,activeSeconds:240,evidence:{service:'life2',entityId:'long'}};
 await db.tx(q=>s.bridge.append(q,fact));assert.equal((await s.talents.state(id)).xp,30);assert.ok(u18SourceId(sourceId).length<=160);
 assert.match(u18SourceId(sourceId),/^talent_v2:u18:[a-f0-9]{64}$/);
 for(const [seconds,afkMs] of [[0,0],[240,300000]]){
  const other=await account('16-17');await db.tx(q=>s.bridge.append(q,{...fact,accountId:other,sourceId:'life2:zero-or-idle:1',fromMs:time-seconds*1000,activeSeconds:seconds,evidence:{service:'life2',entityId:'zero',afkMs}}));
  assert.equal((await s.talents.state(other)).xp,0);assert.equal(await countIntervals(other),1);
 }
 const forged={...fact,accountId:await account('16-17'),sourceId:u18SourceId('missing'),kind:'group_bonus',category:'group_bonus',bonusPct:50,evidence:{service:'talent_v2',entityId:'missing'}};
 await assert.rejects(db.tx(q=>s.bridge.append(q,forged)),/not_eligible/);
});
test('G19 existing group missions combine with minor boost by maximum, never sum',async()=>{
 const id=await account('16-17'),s=service();
 const fact={accountId:id,sourceId:'life:base:1',category:'sport',kind:'exercise',fromMs:time-240000,toMs:time,activeSeconds:240,evidence:{service:'life',entityId:'exercise'}};
 await db.tx(q=>s.bridge.append(q,fact));assert.equal((await s.talents.state(id)).xp,30);
 await db.tx(q=>s.bridge.append(q,{...fact,sourceId:'life:group:1',kind:'group_bonus',category:'group_bonus',bonusPct:75}));
 assert.equal((await s.talents.state(id)).xp,35);
});
test('G19 reconcile skips malformed/missing tasks, bounds work to 50 and two VN days, uses no u18 guess',async()=>{
 const id=await account('16-17'),s=service();
 for(let i=0;i<51;i++)await task(id,{from:time-(i+1)*12000,to:time-i*12000});
 await task(id,{from:null});await task(id,{from:time-3*86400000-240000,to:time-3*86400000});await task(id,{status:'accepted'});
 await db.tx(q=>s.layer.reconcile(q,id));assert.equal(await countIntervals(id),50);
 await db.tx(q=>s.layer.reconcile(q,id));assert.equal(await countIntervals(id),51);
 assert.equal((await s.talents.state(id)).xp,51);
 assert.equal(await db.tx(q=>s.layer.jobs4Finished(q,id,'j4:'+randomUUID())),null);
});
test('G19 completion listener consumes asynchronous rejection and removes its subscription',async()=>{
 const errors=[],unhandled=[],onUnhandled=error=>unhandled.push(error),bus=createV2Bus();process.on('unhandledRejection',onUnhandled);
 try{
  const off=subscribeJobs4({bus,db,jobs4Finished:async()=>{throw Error('injected_failure');},log:error=>errors.push(error.message)});
  bus.emit('v2.shift.done',{accountId:await account(),shiftId:'j4:'+randomUUID(),jobId:'phu_bep',quality:1,valid:true,amount:0});
  for(let i=0;i<100&&!errors.length;i++)await new Promise(r=>setTimeout(r,10));
  await new Promise(r=>setImmediate(r));assert.deepEqual(errors,['injected_failure']);assert.deepEqual(unhandled,[]);off();off();assert.equal(bus.size(),0);
 }finally{process.off('unhandledRejection',onUnhandled);}
});
test('G19 reserve rejects an accepted unexpired jobs4 task only in v2',async()=>{
 const id=await account(),tid=await task(id,{status:'accepted'}),s=service();
 await assert.rejects(db.tx(q=>s.bridge.workSlots.reserve(q,id,randomUUID(),time,time+600000)),/active_session/);
 const off=createTalentBridge({db,now});assert.ok((await db.tx(q=>off.workSlots.reserve(q,id,randomUUID(),time,time+600000))).slotId);
 await db.query("UPDATE v2_jobs4_task SET status='expired' WHERE account_id=$1 AND task_id=$2",[id,tid]);
 await db.query('DELETE FROM game.talent_work_slots WHERE account_id=$1',[id]);
 assert.ok((await db.tx(q=>s.bridge.workSlots.reserve(q,id,randomUUID(),time,time+600000))).slotId);
});
test('G19 G18a final chapter claims, including all six origins, write one unlock/revision without XP',async()=>{
 for(const claim of config.claims){
  const id=await account(),s=service();
  await s.talents.state(id);
  await db.tx(q=>s.bridge.questClaimed(q,id,claim.lastQuestId,'once'));
  await db.tx(q=>s.bridge.questClaimed(q,id,claim.lastQuestId,'once'));
  const n=Number(/^ch([0-6])/.exec(claim.chapter)[1]),snapshot=await s.talents.state(id);
  assert.ok(snapshot.milestones.includes('v2.chapter.'+n+'.done'));assert.equal(snapshot.revision,1);assert.equal(snapshot.xp,0);
 }
});
