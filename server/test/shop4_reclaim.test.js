import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,front,stall} from '../../tests/v2/fixtures/g8_server.mjs';
import {createShop4Reclaim} from '../src/game/shop4_reclaim.js';
import {vnDay} from '../../js/shared/v2/clock.js';
const count=async(db,sql)=>Number((await db.one(sql)).n);
async function dump(db){
 const names=(await db.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND (tablename LIKE 'v2_shop4_%' OR tablename='wallet_ledger') ORDER BY tablename")).rows.map(r=>r.tablename),out={};
 for(const name of names)out[name]=(await db.query(`SELECT to_jsonb(t) AS row FROM ${name} t ORDER BY to_jsonb(t)::text`)).rows;
 return out;
}
test('G8 reclaim: 3/7/12/14, real ledger refund, storage/till, idempotent full dump and claim serial 2',async t=>{
 const f=await fixture(t),a=await f.account(),b=await f.account(),start=f.now();
 await f.cmd(a,'claim',{lotId:front,hold:'buy'});await f.cmd(a,'open',{lotId:front});await f.cmd(a,'upgrade');
 await f.db.query("UPDATE v2_shop4_holders SET till=1234,data=data||$2::jsonb WHERE lot_id=$1",[front,JSON.stringify({decor:[{id:'chair',kind:'decor'}],stock:[{id:'flour',quantity:7}]})]);
 const job=createShop4Reclaim({shop:f.shop});
 f.setNow(start+3*86400000);await job.run();let view=await f.shop.state(a);assert.equal(view.places[0].open,false);assert.equal(view.level,2);
 const rowsBefore=await f.ledgerRows();f.setNow(start+7*86400000);await job.run();f.setNow(start+12*86400000);await job.run();
 assert.deepEqual((await f.shop.state(a)).notices.map(n=>n.marker),[7,12]);
 assert.equal((await f.ledgerRows()).filter(r=>r.source==='shop4_open_day').length,0);assert.equal((await f.ledgerRows()).length,rowsBefore.length);
 f.setNow(start+14*86400000);await job.run();view=await f.shop.state(a);assert.equal(view.places.length,0);assert.equal(view.level,2);
 const refund=(await f.ledgerRows()).find(r=>r.source==='front_refund');assert.equal(refund.amount,30000000);assert.equal(refund.idempotency_key,'refund:purchase:'+front+':1');
 assert.equal(await f.balance(a),100000000-2500000+1234);
 const stored=await f.db.one('SELECT decor,stock FROM v2_shop4_storage WHERE lot_id=$1',[front]);assert.equal(stored.decor[0].id,'chair');assert.equal(stored.stock[0].quantity,7);
 const first=await dump(f.db);await job.run();assert.deepEqual(await dump(f.db),first);console.log('G8 reclaim idempotence: all shop4 tables and wallet_ledger byte-equivalent after second same-day run');
 await f.cmd(b,'claim',{lotId:front,hold:'buy'});assert.equal((await f.shop.state(b)).places[0].claimSerial,2);
 f.advance(14*86400000);await job.run();const refunds=(await f.ledgerRows()).filter(r=>r.source==='front_refund');assert.equal(refunds.length,2);assert.equal(refunds[1].idempotency_key,'refund:purchase:'+front+':2');assert.equal(await f.balance(b),100000000);
});
test('G8 reclaim: rentals zero refund, carts persist, no HQ and freed stall offered to queue head',async t=>{
 const f=await fixture(t),a=await f.account(),b=await f.account(),start=f.now(),cart=(await f.cmd(a,'buy_cart')).lotId;
 await f.cmd(a,'claim',{lotId:stall,hold:'rent'});await f.cmd(a,'open',{lotId:stall});await f.cmd(b,'queue_join',{zone:'cho_sat'});
 const job=createShop4Reclaim({shop:f.shop});f.setNow(start+3*86400000);await job.run();assert.equal((await f.shop.state(a)).places.find(p=>p.id===stall).open,false);
 f.setNow(start+14*86400000);await job.run();assert.equal((await f.shop.state(a)).places[0].id,cart);assert.equal((await f.shop.state(b)).offers[0].lotId,stall);
 assert.equal((await f.ledgerRows()).filter(r=>r.source==='front_refund').length,0);
 assert.equal(await count(f.db,"SELECT count(*) AS n FROM v2_shop4_reclaim_runs WHERE lot_id LIKE 'lot.hq.%' OR lot_id LIKE '%cart_%'"),0);
});
test('G8 N3 both ways: daily qualifying played days without selling; account level survives relocation',async t=>{
 const run=async(N3,t)=>{
  const f=await fixture(t,{N3}),id=await f.account(),start=f.now();await f.cmd(id,'upgrade');await f.cmd(id,'upgrade');await f.cmd(id,'claim',{lotId:front,hold:'buy'});
  const job=createShop4Reclaim({shop:f.shop});
  for(let d=1;d<=14;d++){f.setNow(start+d*86400000);await f.db.query('INSERT INTO v2_day(account_id,vn_day,played_s) VALUES($1,$2,600)',[id,vnDay(f.now())]);await job.run();}
  const view=await f.shop.state(id);assert.equal(view.places.some(p=>p.id===front),!N3);assert.equal(view.level,3);
  assert.equal((await f.ledgerRows()).filter(r=>r.source==='front_refund').length,N3?1:0);
  if(N3){await f.cmd(id,'claim',{lotId:stall,hold:'rent'});assert.equal((await f.shop.state(id)).level,3);}
 };
 await t.test('N3 true',t=>run(true,t));await t.test('N3 false',t=>run(false,t));
});
test('G8 full wallet preserves pending refund entitlement and later retry pays it once',async t=>{
 const f=await fixture(t),id=await f.account({balance:2000000000}),start=f.now();await f.cmd(id,'claim',{lotId:front,hold:'buy'});
 await f.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,'fill-cap','fixture',30000000,2000000000,3)",[id]);
 f.setNow(start+14*86400000);const job=createShop4Reclaim({shop:f.shop});await job.run();assert.equal((await f.shop.state(id)).pending[0].amount,30000000);assert.equal((await f.ledgerRows()).filter(r=>r.source==='front_refund').length,0);
 await f.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,'spend-cap','fixture',-30000000,1970000000,4)",[id]);
 assert.equal((await f.shop.state(id)).pending.length,0);assert.equal(await f.balance(id),2000000000);await f.shop.state(id);
 assert.equal((await f.ledgerRows()).filter(r=>r.source==='front_refund').length,1);
});
test('G8 reclaimed front is offered to queue head; parallel accepts have one winner and no loser debit',async t=>{
 const f=await fixture(t,{oneFront:true}),owner=await f.account(),a=await f.account(),b=await f.account();
 await f.cmd(owner,'claim',{lotId:front,hold:'buy'});
 for(const [index,id]of [a,b].entries()){
  const lotId=(await f.cmd(id,'buy_cart')).lotId;f.positions.set(id,{x:index*30,z:0,at:f.now(),sidewalk:true});await f.cmd(id,'open',{lotId});await f.cmd(id,'queue_join',{zone:'k1'});
 }
 f.advance(14*86400000);await createShop4Reclaim({shop:f.shop}).run();assert.equal((await f.shop.state(a)).offers[0].lotId,front);
 const accepted=await Promise.allSettled([a,b].map(id=>f.cmd(id,'offer_accept',{lotId:front,hold:'buy'})));
 assert.equal(accepted.filter(r=>r.status==='fulfilled').length,1);assert.equal(accepted[1].status,'rejected');
 assert.equal((await f.ledgerRows()).filter(r=>r.account_id===b&&r.source==='front_buy').length,0);
 assert.equal((await f.db.one('SELECT count(*) AS n FROM v2_shop4_holders WHERE lot_id=$1',[front])).n,1);
 console.log('G8 reclaimed-front concurrency: Promise.all accepts -> 1 winner, 0 loser debit');
});
test('G8 three-day temporary closure stops previously charged rent and helper wages; reopening needs played day',async t=>{
 const f=await fixture(t),id=await f.account(),start=f.now();
 await f.cmd(id,'claim',{lotId:stall,hold:'rent'});await f.cmd(id,'menu',{lotId:stall,shopType:'tra_da',price:3000});await f.cmd(id,'helpers',{lotId:stall,count:2});await f.cmd(id,'restock',{lotId:stall,quantity:100});await f.cmd(id,'open',{lotId:stall});
 f.advance(600000);await f.shop.state(id);
 assert.equal((await f.ledgerRows()).filter(r=>r.source==='shop4_open_day').reduce((n,r)=>n-r.amount,0),110000);
 f.setNow(start+3*86400000);await createShop4Reclaim({shop:f.shop}).run();assert.equal((await f.shop.state(id)).places[0].open,false);
 const before=await f.ledgerRows();f.advance(86400000);await f.shop.state(id);assert.deepEqual(await f.ledgerRows(),before);
 await assert.rejects(f.cmd(id,'open',{lotId:stall}),/play_day_required/);
 await f.db.query('INSERT INTO v2_day(account_id,vn_day,played_s) VALUES($1,$2,600)',[id,vnDay(f.now())]);assert.equal((await f.cmd(id,'open',{lotId:stall})).ok,true);
});
test('G8 live played days read authoritative legacy playtime as well as G0 v2_day without summing duplicate time',async t=>{
 const f=await fixture(t,{N3:false}),id=await f.account(),start=f.now();await f.cmd(id,'claim',{lotId:stall,hold:'rent'});await f.cmd(id,'open',{lotId:stall});
 const job=createShop4Reclaim({shop:f.shop});
 for(let day=1;day<=14;day++){
  f.setNow(start+day*86400000);await f.db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,$2,600)',[id,vnDay(f.now())]);await job.run();
 }
 assert.equal((await f.shop.state(id)).places[0].open,true);
 f.advance(86400000);await f.cmd(id,'close',{lotId:stall});
 await f.db.query('INSERT INTO v2_day(account_id,vn_day,played_s) VALUES($1,$2,300)',[id,vnDay(f.now())]);
 await f.db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,$2,300)',[id,vnDay(f.now())]);
 const state=await f.db.tx(q=>f.shop.read(q,id));assert.equal(state.accounts[id].lastPlayedDay,vnDay(f.now()-86400000));
});
