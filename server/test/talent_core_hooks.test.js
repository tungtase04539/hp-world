import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createTalents} from '../src/game/talent/core.js';
import {createTalentBridge} from '../src/game/talent/bridge.js';
import {createLife2} from '../src/game/life2.js';
import {GEAR,FISHING_SPOTS} from '../../js/shared/life2.js';
import {MODE} from '../../js/shared/constants.js';
test('TAL CORE original LIFE2 service: cast/reel, source transaction rollback and replay',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 let time=Date.now();const svc=createTalents({db,now:()=>time,authority:{verifyFact:async(q,f)=>!!await q.one('SELECT 1 FROM life2_casts WHERE account_id=$1 AND cast_at=$2',[f.accountId,new Date(f.fromMs)])}}),bridge=createTalentBridge({db,talents:svc,now:()=>time});db.talentHooks=bridge;
 for(const itemId of [GEAR.rod.id,GEAR.bait.id])await db.query('INSERT INTO life2_items(account_id,item_id,quantity) VALUES($1,$2,10)',[id,itemId]);
 const spot=FISHING_SPOTS[0],life=createLife2({db,position:()=>({...spot,mode:MODE.WALK,age:0}),now:()=>time});
 await life.command(id,{requestId:'cast-request-1',action:'cast',item:spot.id});const cast=await db.one('SELECT * FROM life2_casts WHERE account_id=$1',[id]);time=new Date(cast.bite_at).getTime();
 const request={requestId:'reel-request-1',action:'reel',item:spot.id};const caught=await life.command(id,request);assert.equal(caught.caught,true);assert.deepEqual(await life.command(id,request),caught);
 assert.equal((await db.one('SELECT count(*)::int n FROM game.talent_activity_intervals WHERE account_id=$1',[id])).n,1);
 await life.command(id,{requestId:'cast-request-2',action:'cast',item:spot.id});const second=await db.one('SELECT * FROM life2_casts WHERE account_id=$1',[id]);time=new Date(second.bite_at).getTime();
 const original=bridge.fishFinished;bridge.fishFinished=async(q,...rest)=>{await original(q,...rest);throw Error('source_rollback');};
 await assert.rejects(life.command(id,{...request,requestId:'reel-request-2'}),/source_rollback/);assert.ok(await db.one('SELECT * FROM life2_casts WHERE account_id=$1',[id]));assert.equal((await db.one('SELECT count(*)::int n FROM game.talent_activity_intervals WHERE account_id=$1',[id])).n,1);
});
test('TAL CORE one workSlot is shared by independent role callers and refuses absent D1 pay adapter',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id,bridge=createTalentBridge({db});
 const one=await db.tx(q=>bridge.workSlots.reserve(q,id,'role-one',1000,2000));await assert.rejects(db.tx(q=>bridge.workSlots.reserve(q,id,'role-two',1500,2500)),/active_session/);
 assert.deepEqual(await db.tx(q=>bridge.workSlots.reserve(q,id,'role-one',1000,2000)),one);
 await assert.rejects(db.tx(q=>bridge.workSlots.settle(q,id,one.slotId,'role:completion')),/service_unavailable/);
 const early=createTalentBridge({db,now:()=>1500,payWork:async()=>{throw Error('must_not_pay_early');}});
 await assert.rejects(db.tx(q=>early.workSlots.settle(q,id,one.slotId,'role:completion')),/not_eligible/);
});

test('TAL CORE original jobs3 service commits D1 wage and talent source together exactly once',async t=>{
 const {createJobs3}=await import('../src/game/jobs3.js'),{loadQuest3Content}=await import('../src/game/quest3_engine.js');
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 const svc=createTalents({db,authority:{verifyFact:async(q,f)=>!!await q.one("SELECT 1 FROM job_contracts WHERE account_id=$1 AND offer_id=$2 AND status='done'",[f.accountId,f.evidence.entityId])}});db.talentHooks=createTalentBridge({db,talents:svc});
 const {balance}=await loadQuest3Content(),jobs=createJobs3({db,config:{enabled:true},balance,authority:{planJob:async()=>({route:[{x:0,z:0,reachable:true,public:true}],routeDistanceM:0}),verifyJob:async()=>({verified:true,afkMs:0})}});
 const ctx={canPlay:true},offer=(await jobs.offers(id,ctx)).find(j=>j.jobId==='shipper');assert.ok(offer);await jobs.accept(id,offer.offerId,1,ctx);
 await db.query("UPDATE job_contracts SET accepted_at=now()-interval '2 minutes' WHERE account_id=$1 AND offer_id=$2",[id,offer.offerId]);
 await jobs.finish(id,offer.offerId,2,ctx);await jobs.finish(id,offer.offerId,2,ctx);
 assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1 AND source='job_wage'",[id])).n,1);
 assert.equal((await db.one('SELECT count(*)::int n FROM game.talent_activity_intervals WHERE account_id=$1',[id])).n,1);assert.ok((await svc.state(id)).xp>=9);
});
