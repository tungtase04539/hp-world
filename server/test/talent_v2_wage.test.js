import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createRoleWage,ROLE_JOBS,loadTalentV2Config} from '../src/game/talent/v2.js';
import {createTalentBridge} from '../src/game/talent/bridge.js';
import {ledger} from '../src/game/quest3_store.js';
import {dailyCap,shiftPay,rankOf} from '../../js/shared/v2/econ.js';

const config=loadTalentV2Config(),time=Date.now(),now=()=>time;
let db;
before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);});
after(async()=>db?.close());
async function fixture({role='drive',level=1,ctx={canPlay:true,dailyLimitReached:false,jobIdleMs:0},age='18+',hours=96,seed=true}={}){
 const id=(await db.one('INSERT INTO accounts(age_band,created_at) VALUES($1,$2) RETURNING id',[age,new Date(time-hours*3600000)])).id;
 const instanceId=randomUUID(),jobId=ROLE_JOBS[role];
 await db.query("INSERT INTO game.talent_instances(id,kind,definition_id,owner_id,state) VALUES($1,'role',$2,$3,'active')",[instanceId,role,id]);
 if(seed&&jobId)await db.query('INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,$2,0,$3)',[id,jobId,level]);
 let context=ctx;
 const payWork=createRoleWage({economy:config.economy,tables:config.tables,ledger,authority:{context:async()=>context},now});
 const bridge=createTalentBridge({db,payWork,now,v2:config});
 const {slotId}=await db.tx(q=>bridge.workSlots.reserve(q,id,instanceId,time-600000,time));
 return {id,jobId,slotId,bridge,setContext:v=>context=v,settle:()=>db.tx(q=>bridge.workSlots.settle(q,id,slotId,'talent_role:completion'))};
}
test('G19 wage roles use mapped jobs and G0 pay/rank/max shift; retry returns the same ledger',async()=>{
 for(const role of ['drive','river','heritage'])for(const level of [1,4,7,10]){
  const f=await fixture({role,level}),paid=await f.settle();
  const expected=shiftPay(config.economy,{rank:rankOf(level),seconds:480,quality:1,modifiers:[],groupRealPlayers:1,
   dailyCap:dailyCap(config.economy,96*3600000),minutesWorkedToday:0,earnedToday:0,afkMs:0});
  assert.equal(paid.wage,expected,role+'/'+level);assert.ok(paid.ledgerId);
  assert.deepEqual(await f.settle(),paid);
  const rows=(await db.query('SELECT * FROM wallet_ledger WHERE account_id=$1',[f.id])).rows;
  assert.equal(rows.length,1);assert.equal(rows[0].idempotency_key,'talent_role:'+f.slotId);assert.equal(rows[0].source,'talent_role_wage');
  assert.equal((await db.one('SELECT job_id FROM v2_job_xp WHERE account_id=$1',[f.id])).job_id,f.jobId);
  assert.equal((await db.one('SELECT xp FROM v2_job_xp WHERE account_id=$1',[f.id])).xp,0);
 }
});
test('G19 role wage shares G2 per-job minutes and daily money cap, including other role wages',async()=>{
 const f=await fixture({hours:0});
 const entries=[['job_wage',500000],['job4_wage',500000],['talent_role_wage',500000]];
 for(const [source,amount]of entries)await db.query(`INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at)
  VALUES($1,$2,$3,$4,0,1,$5)`,[f.id,'cap:'+source+':'+f.id,source,amount,new Date(time)]);
 await db.query(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,expires_at,finished_at,min_duration_s,active_seconds)
  VALUES($1,'j4:'||gen_random_uuid(),$2,'hoc_viec','1','{}','done',$3,$3,0,9000)`,[f.id,f.jobId,new Date(time)]);
 const paid=await f.settle();
 assert.equal(paid.wage,shiftPay(config.economy,{rank:'hoc_viec',seconds:480,quality:1,modifiers:[],groupRealPlayers:1,
  minutesWorkedToday:150,earnedToday:1500000,dailyCap:dailyCap(config.economy,0),afkMs:0}));
 assert.equal(paid.wage,9100);
 const shared=await fixture({hours:0});
 for(const [source,key]of [['shop4_counter','counter'],['quest','quest:'+shared.id+':v2vp.sample:today']])
  await db.query(`INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at)
   VALUES($1,$2,$3,750000,0,1,$4)`,[shared.id,key,source,new Date(time)]);
 assert.equal((await shared.settle()).wage,13000);
});
test('G19 missing session, blocked/limited minors, AFK and non-wage roles settle with zero; zero remains final',async()=>{
 for(const ctx of [null,{canPlay:false},{canPlay:true,dailyLimitReached:true},{canPlay:true,jobIdleMs:300000}]){
  const f=await fixture({age:'16-17',ctx});assert.deepEqual(await f.settle(),{wage:0,ledgerId:null});
  assert.equal((await db.one('SELECT settled_source FROM game.talent_work_slots WHERE account_id=$1',[f.id])).settled_source,'talent_role:completion');
  f.setContext({canPlay:true,jobIdleMs:0});assert.deepEqual(await f.settle(),{wage:0,ledgerId:null});
  assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1',[f.id])).n,0);
 }
 for(const role of ['trade','craft','social','sport','arts']){const f=await fixture({role});assert.deepEqual(await f.settle(),{wage:0,ledgerId:null});}
});
test('G19 wage lazy legacy seed uses G2 export once, preserving jobs3 XP',async()=>{
 const f=await fixture({seed:false});
 await db.query("INSERT INTO job_levels(account_id,job_id,xp,level) VALUES($1,'xeom',800,4)",[f.id]);
 assert.equal((await f.settle()).wage,34000);
 const xp=await db.one('SELECT xp,level,seeded_from_legacy FROM v2_job_xp WHERE account_id=$1 AND job_id=$2',[f.id,f.jobId]);
 assert.deepEqual(xp,{xp:800,level:4,seeded_from_legacy:true});
 assert.deepEqual(await db.one('SELECT xp,level FROM job_levels WHERE account_id=$1',[f.id]),{xp:800,level:4});
});
test('G19 release is additive without v2, frees an unsettled slot, is idempotent, rejects foreign slots',async()=>{
 const f=await fixture(),other=await fixture(),bridge=createTalentBridge({db,now});
 const release=()=>db.tx(q=>bridge.workSlots.release(q,f.id,f.slotId,'role:release'));
 await assert.rejects(db.tx(q=>bridge.workSlots.release(q,other.id,f.slotId,'role:foreign')),/not_eligible/);
 assert.deepEqual(await release(),{released:true});assert.deepEqual(await release(),{released:true});
 assert.equal((await db.one('SELECT settled_source FROM game.talent_work_slots WHERE account_id=$1',[f.id])).settled_source,'role:release');
 const next=await db.tx(q=>bridge.workSlots.reserve(q,f.id,randomUUID(),time-1000,time+1000));assert.notEqual(next.slotId,f.slotId);
 assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1',[f.id])).n,0);
});
