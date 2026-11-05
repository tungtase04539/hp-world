import test from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../../server/src/db/db.js';
import {migrate} from '../../server/src/db/migrate.js';
import {register} from '../../server/src/game/v2/registry.js';
import {ledger} from '../../server/src/game/quest3_store.js';

test('G0b ledger: named debit limits, durable exact refund, retries, foreign/reused/invented keys and off bounds',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const ids=[];for(let i=0;i<2;i++){
  const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;ids.push(id);
  await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000000,100000000,1)",[id,id]);
 }
 const [account,other]=ids,token=crypto.randomUUID(),purchaseKey=`v2:front_buy:lot.k1.a:${token}`,refundKey=`v2:front_refund:lot.k1.a:${token}`;
 const run=(id,key,source,amount,flow,ref)=>db.tx(async q=>{await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',[id]);return ledger(q,id,key,source,amount,'none',flow,ref);});
 await assert.rejects(run(account,purchaseKey,'front_buy',-30000000,'expense'),/bad_amount/);
 let stop;const start=()=>register({config:{v2:{enabled:true}},provide:()=>{},onStop:fn=>{stop=fn;}},{send:()=>{}});await start();t.after(()=>stop());
 const longPurchase=`v2:front_buy:lot.k1.${'a'.repeat(103)}:${token}`;
 assert.equal(longPurchase.length,160);
 await assert.rejects(run(account,longPurchase,'front_buy',-1000,'expense'),/bad_purchase_key/,'every accepted purchase must leave room for its derived refund key');
 await run(account,purchaseKey,'front_buy',-30000000,'expense');
 for(const [source,amount,flow] of [['house_buy',-50000001,'expense'],['house_buy',1,'expense'],['house_buy',-1,'income'],['quest',1500001,'income'],['front_refund',-1,'refund']]){
  await assert.rejects(run(account,crypto.randomUUID(),source,amount,flow),/bad_amount|bad_flow/);
 }
 for(const [id,key,amount,ref] of [
  [account,refundKey,30000000,null],
  [other,refundKey,30000000,{purchaseKey}],
  [account,refundKey,30000001,{purchaseKey}],
  [account,refundKey,1,{purchaseKey}],
  [account,refundKey+':again',30000000,{purchaseKey}],
  [account,refundKey,30000000,{purchaseKey:purchaseKey.replace(token,crypto.randomUUID())}],
  [account,refundKey,30000000,Object.assign(Object.create({purchaseKey}),{other:true})],
 ])await assert.rejects(run(id,key,'front_refund',amount,'refund',ref),/bad_refund_reference/);
 const missing=`v2:front_buy:lot.k1.b:${crypto.randomUUID()}`;
 await assert.rejects(run(account,missing.replace('front_buy','front_refund'),'front_refund',1000,'refund',{purchaseKey:missing}),/bad_refund_reference/);
 const wrongSource=`v2:front_buy:lot.k1.c:${crypto.randomUUID()}`;
 await run(account,wrongSource,'quest',-1000,'expense');
 await assert.rejects(run(account,wrongSource.replace('front_buy','front_refund'),'front_refund',1000,'refund',{purchaseKey:wrongSource}),/bad_refund_reference/);
 await run(account,'restore-fixture','quest',1000,'income');
 const before=await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[account]);assert.equal(before.balance,70000000);
 stop();await start(); // lifecycle restart retains only the database receipt.
 const paid=await run(account,refundKey,'front_refund',30000000,'refund',{purchaseKey});assert.equal(paid.balance,100000000);
 const rows=await Promise.all(Array.from({length:4},()=>run(account,refundKey,'front_refund',30000000,'refund',{purchaseKey})));
 assert.ok(rows.every(r=>r.already&&r.balance===100000000));
 assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE source='front_refund'")).n,1);
 assert.equal(Number((await db.one("SELECT total_amount FROM economy_daily WHERE source='front_refund'")).total_amount),30000000);
 await run(account,'house-debit','house_buy',-50000000,'expense');
 stop();await assert.rejects(run(account,'disabled-house','house_buy',-1500001,'expense'),/bad_amount/);
 // The legacy path keeps the exact original validation and receipt SQL.
 const small=await run(account,'legacy-small','quest',1,'income');assert.equal(small.balance,50000001);
});
