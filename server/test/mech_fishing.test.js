import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createLife2} from '../src/game/life2.js';
test('bait is authoritative; received hook timing, replay after lost ACK, isolation, cap and erasure',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 const other=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000,100000,1)",[id,'fixture:'+id]);
 let pos={x:-1056,z:210,age:0,mode:0},clock=Date.now();
 const svc=createLife2({db,position:()=>pos,now:()=>clock});
 let xpFacts=0;db.talentHooks={fishFinished:async()=>{xpFacts++;}};
 const cmd=(action,item,extra={})=>({action,item,requestId:crypto.randomUUID(),...extra});
 for(const item of ['life2_rod','life2_bait','life2_bait_grain'])await svc.command(id,cmd('buy',item));
 const legacy=cmd('cast','tam_bac_ke_1'),legacyResult={action:'cast',item:'tam_bac_ke_1',biteAt:new Date(clock+3000).toISOString(),expiresAt:new Date(clock+5800).toISOString()};
 await db.query('INSERT INTO life2_receipts(account_id,request_id,intent,result) VALUES($1,$2,$3,$4)',[id,legacy.requestId,{action:legacy.action,item:legacy.item},legacyResult]);
 assert.deepEqual(await svc.command(id,legacy),legacyResult,'pre-migration receipt remains replayable');
 await assert.rejects(svc.command(id,{...legacy,baitId:'life2_bait_grain'}),/idempotency_conflict/);
 await db.query('INSERT INTO life2_casts(account_id,spot_id,cast_at,bite_at,expires_at) VALUES($1,$2,$3,$4,$5)',[id,'tam_bac_ke_1',new Date(clock),new Date(clock),new Date(clock)]);
 assert.equal((await svc.state(id)).cast.bait_id,'life2_bait');
 await db.query('DELETE FROM life2_casts WHERE account_id=$1',[id]);
 pos={x:-450,z:-52,age:0,mode:0};
 await assert.rejects(svc.command(id,cmd('cast','tam_bac_ke_1',{baitId:'free_bait'})),/bad_item/);
 const castBody=cmd('cast','tam_bac_ke_1',{baitId:'life2_bait_grain'});
 const cast=await svc.command(id,castBody);assert.equal((await svc.state(id)).cast.bait_id,'life2_bait_grain');
 await assert.rejects(svc.command(id,{...castBody,baitId:'life2_bait'}),/idempotency_conflict/);
 assert.equal((await svc.state(other)).cast,null);
 // Delayed response/reconnect never changes a result already committed at arrival.
 clock=Date.parse(cast.expiresAt);const hook=cmd('reel','tam_bac_ke_1');
 const result=await svc.command(id,hook);assert.equal(result.caught,true);
 assert.ok(['fish_ca_chep','fish_ca_ro_phi'].includes(result.fishId));
 clock+=60000;pos=null;assert.deepEqual(await svc.command(id,hook),result);
 assert.equal((await svc.state(id)).items.find(i=>i.item_id===result.fishId).quantity,1);
 assert.equal(xpFacts,1);
 pos={x:-450,z:-52,age:0,mode:0};
 for(const [offset,reason] of [[-1,'early'],[2801,'late']]){
  const c=await svc.command(id,cmd('cast','tam_bac_ke_1'));clock=Date.parse(c.biteAt)+offset;
  const r=await svc.command(id,cmd('reel','tam_bac_ke_1',{inputTime:Date.parse(c.biteAt)}));
  assert.equal(r.caught,false);assert.equal(r.reason,reason);
 }
 assert.equal(xpFacts,1,'missed/replayed casts must not mint talent facts');
 pos={x:-1056,z:210,age:0,mode:0};
 await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,'cap-fixture','life2_sell',12000,110000,5)",[id]);
 await assert.rejects(svc.command(id,cmd('sell',result.fishId)),/daily_cap/);
 await db.query('DELETE FROM accounts WHERE id=$1',[id]);
 for(const table of ['life2_casts','life2_receipts','life2_items'])assert.equal((await db.one(`SELECT count(*)::int AS n FROM ${table} WHERE account_id=$1`,[id])).n,0);
});
