import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createFleet,loadFleetTables} from '../src/game/fleet.js';
import {createShop4,loadShop4Tables} from '../src/game/shop4.js';
import {createPassive} from '../src/game/passive.js';
import {createI1EconomyPorts} from '../src/game/v2/integration/economy.js';
import {createServices} from '../src/app.js';
import {createServices as createPlayerServices} from '../src/game/services.js';
import {ledger} from '../src/game/quest3_store.js';
import {loadTables} from '../../tests/v2/harness.mjs';
import {vnDay} from '../../js/shared/v2/clock.js';
async function fixture(t){const db=await createDb({driver:'pglite'});t.after(()=>db.close());await migrate(db);let at=Date.parse('2026-11-05T00:00:00+07:00');const app={...createServices(),db,nowMs:()=>at};const ports=createI1EconomyPorts(app);await ports.link();return {db,app,ports,now:()=>at,setNow:n=>at=n};}
async function owner(f){const id=(await f.db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;await f.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',1,10000000,1)",[id,'seed:'+id]);await f.db.query("INSERT INTO job_levels(account_id,job_id,xp,level) VALUES($1,'taxi',10000,10)",[id]);return id;}
test('I1a one real passive serves G8/G9 and concurrent credits, bucket collect, midnight and restart without legacy writes',async t=>{
 const f=await fixture(t),id=await owner(f),p=f.ports.passive;
 const shop=createShop4({db:f.db,passive:p,now:f.now}),fleet=createFleet({db:f.db,passive:p,now:f.now});assert.equal(shop.passive,p);
 for(const body of [{action:'licence'},{action:'buy',kind:'car'},{action:'assign',vehicleId:'vehicle.1',slot:1},{action:'driver_hire',vehicleId:'vehicle.1'}])await fleet.transact(id,{...body,requestId:'setup_'+body.action});
 f.setNow(f.now()+12*3600000);const view=await fleet.state(id);assert.equal(view.till,15000);assert.equal((await f.db.one('SELECT count(*)::int AS n FROM v2_fleet_till')).n,0);
 const again=createFleet({db:f.db,passive:p,now:f.now});assert.equal((await again.state(id)).till,15000);
 await Promise.all(Array.from({length:8},(_,i)=>f.db.tx(q=>p.credit(q,{accountId:id,vnDay:vnDay(f.now()),bucket:i%2?'shop':'fleet',source:'i1a_test',amount:10000,key:'i1a:credit:'+i}))));
 const state=await f.db.tx(q=>p.load(q,id));assert.equal(state.earned,state.cap);assert.equal(state.till.total,state.cap);
 const requestId='R'.repeat(80),collect=await fleet.transact(id,{action:'collect',requestId});assert.equal(collect.amount,state.till.fleet);assert.equal(collect.state.till,0);assert.equal(collect.requestId,requestId);
 assert.deepEqual(await fleet.transact(id,{action:'collect',requestId}),collect);
 assert.equal((await f.db.tx(q=>p.load(q,id))).earned,state.earned);
 f.setNow(f.now()+12*3600000);assert.equal((await again.state(id)).till,0);assert.equal((await f.db.tx(q=>p.load(q,id))).earned,0);
});
test('I1a real G8 and G9 accrual fill one budget and collect only their own buckets',async t=>{
 const f=await fixture(t),id=await owner(f),p=f.ports.passive,tables=loadShop4Tables();tables.shops.lots=[];f.setNow(Date.UTC(2026,10,6,5));
 const shop=createShop4({db:f.db,passive:p,capSources:f.ports.capSources,now:f.now,tables,
  position:async()=>({x:0,z:0,at:f.now(),sidewalk:true}),hotspots:()=>[{x:0,z:0,radius:90}]});
 const fleet=createFleet({db:f.db,passive:p,now:f.now});
 let serial=0;const cmd=(kind,args={})=>shop.command(id,{kind,requestId:'shop_i1a_'+serial++,...args});
 const lotId=(await cmd('buy_cart')).lotId;
 for(const [kind,args]of [['menu',{lotId,shopType:'tra_da',price:3000}],['restock',{lotId,quantity:100}],['open',{lotId}]])await cmd(kind,args);
 for(const [i,body]of [{action:'licence'},{action:'buy',kind:'car'},{action:'assign',vehicleId:'vehicle.1',slot:1},{action:'driver_hire',vehicleId:'vehicle.1'}].entries())await fleet.transact(id,{...body,requestId:'combined_setup_'+i});
 f.setNow(f.now()+600000);await shop.tick();await fleet.state(id);
 const accrued=await f.db.tx(q=>p.load(q,id));assert.ok(accrued.till.shop>0);assert.ok(accrued.till.fleet>0);
 assert.equal(accrued.earned,accrued.till.total);
 const sources=(await f.db.query('SELECT source,sum(applied)::int AS n FROM v2_passive_credit WHERE account_id=$1 GROUP BY source',[id])).rows;
 assert.equal(sources.find(r=>r.source==='shop4_passive').n,accrued.till.shop);assert.equal(sources.find(r=>r.source==='fleet_accrual').n,accrued.till.fleet);
 await Promise.all(Array.from({length:8},(_,i)=>f.db.tx(q=>p.credit(q,{accountId:id,vnDay:vnDay(f.now()),bucket:'fleet',source:'i1a_test',amount:20000,key:'combined:'+i}))));
 const full=await f.db.tx(q=>p.load(q,id));assert.equal(full.earned,full.cap);assert.equal(full.till.total,full.cap);
 await cmd('collect',{lotId});const shopCollected=await f.db.tx(q=>p.load(q,id));assert.equal(shopCollected.till.shop,0);assert.equal(shopCollected.till.fleet,full.till.fleet);
 await fleet.transact(id,{action:'collect',requestId:'combined_collect'});const collected=await f.db.tx(q=>p.load(q,id));assert.equal(collected.till.total,0);assert.equal(collected.earned,full.cap);
 assert.equal((await f.db.one('SELECT count(*)::int AS n FROM v2_fleet_till')).n,0);
});
test('I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay',async t=>{
 const dir=fs.mkdtempSync('/work/i1a-restart-');let db;
 t.after(async()=>{await db?.close();fs.rmSync(dir,{recursive:true,force:true});});
 let at=Date.parse('2026-11-05T23:59:00+07:00');const now=()=>at;
 const open=async()=>{db=await createDb({driver:'pglite',pgliteDir:dir});const app={...createServices(),db,nowMs:now};const ports=createI1EconomyPorts(app);await ports.link();return createFleet({db,passive:ports.passive,now});};
 db=await createDb({driver:'pglite',pgliteDir:dir});await migrate(db);const id=await owner({db});await db.close();db=null;
 let fleet=await open();for(const [i,body]of [{action:'licence'},{action:'buy',kind:'car'},{action:'assign',vehicleId:'vehicle.1',slot:1},{action:'driver_hire',vehicleId:'vehicle.1'}].entries())await fleet.transact(id,{...body,requestId:'persist_setup_'+i});
 at+=1234567;const before=await fleet.state(id),cursor=(await db.one("SELECT result FROM v2_fleet_receipts WHERE account_id=$1 AND request_id='i1_accrual_cursor'",[id])).result;
 const days=(await db.query('SELECT vn_day::text AS day,sum(applied)::int AS amount FROM v2_passive_credit WHERE account_id=$1 GROUP BY vn_day ORDER BY vn_day',[id])).rows;
 assert.deepEqual(days.map(r=>r.day),['2026-11-05','2026-11-06']);assert.ok(days.every(r=>r.amount>0));assert.equal(before.till,days.reduce((n,r)=>n+r.amount,0));assert.equal(before.earnedPassive,days[1].amount);
 assert.ok(cursor.remainder>0);const credits=Number((await db.one('SELECT count(*) AS n FROM v2_passive_credit WHERE account_id=$1',[id])).n);
 await db.close();db=null;fleet=await open();assert.deepEqual(await fleet.state(id),before);
 assert.deepEqual((await db.one("SELECT result FROM v2_fleet_receipts WHERE account_id=$1 AND request_id='i1_accrual_cursor'",[id])).result,cursor);
 assert.equal(Number((await db.one('SELECT count(*) AS n FROM v2_passive_credit WHERE account_id=$1',[id])).n),credits);
 const receipt=await fleet.transact(id,{action:'collect',requestId:'persist_collect'});await db.close();db=null;fleet=await open();
 assert.deepEqual(await fleet.transact(id,{action:'collect',requestId:'persist_collect'}),receipt);
 assert.equal((await fleet.state(id)).till,0);assert.equal((await db.one('SELECT count(*)::int AS n FROM v2_fleet_till')).n,0);
});
test('I1a integrated startup refuses nonzero legacy till, and full wallet collection rolls back',async t=>{
 const f=await fixture(t),id=await owner(f),legacy=createFleet({db:f.db,now:f.now});
 await legacy.transact(id,{action:'licence',requestId:'legacy_licence'});await f.db.query('UPDATE v2_fleet_till SET balance=1 WHERE account_id=$1',[id]);
 const other={...createServices(),db:f.db,nowMs:f.now};await assert.rejects(createI1EconomyPorts(other).link(),/i1_fleet_till_legacy/);
 await f.db.query('UPDATE v2_fleet_till SET balance=0 WHERE account_id=$1',[id]);
 const fleet=createFleet({db:f.db,passive:f.ports.passive,now:f.now});
 // A passive credit needs real owned capacity, installed by the coordinator.
 await legacy.transact(id,{action:'buy',kind:'car',requestId:'legacy_buy_car'});await legacy.transact(id,{action:'assign',vehicleId:'vehicle.1',slot:1,requestId:'legacy_assign'});await legacy.transact(id,{action:'driver_hire',vehicleId:'vehicle.1',requestId:'legacy_driver'});
 await f.db.tx(q=>f.ports.passive.credit(q,{accountId:id,vnDay:vnDay(f.now()),bucket:'fleet',source:'i1a_test',amount:100,key:'i1a:rollback'}));
 await f.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',1,2000000000,999)",[id,'full:'+id]);
 await assert.rejects(fleet.transact(id,{action:'collect',requestId:'full_collect'}),{message:'wallet_full',status:409});
 assert.equal((await f.db.tx(q=>f.ports.passive.load(q,id))).till.fleet,100);
 assert.equal((await f.db.one("SELECT count(*)::int AS n FROM v2_fleet_receipts WHERE request_id='full_collect'")).n,0);
});

test('I1a query budget: shared snapshot adds at most two queries and idle state has no writes',async t=>{
 const f=await fixture(t),start=f.now();
 createShop4({db:f.db,passive:f.ports.passive,now:f.now}); // Real G8 capacity source, including empty shops.
 let trace=null;
 const db={...f.db,tx:work=>f.db.tx(q=>work({...q,...Object.fromEntries(['one','query','exec'].map(method=>[method,async(sql,args)=>{
  trace?.push(sql);return q[method](sql,args);
 }]))}))};
 const measured={};
 let integratedId;
 for(const integrated of [false,true]){
  f.setNow(start);const id=await owner(f);if(integrated)integratedId=id;
  const fleet=createFleet({db,now:f.now,...(integrated?{passive:f.ports.passive}:{})});
  for(const [i,body]of [{action:'licence'},{action:'buy',kind:'car'},{action:'assign',vehicleId:'vehicle.1',slot:1},{action:'driver_hire',vehicleId:'vehicle.1'}].entries())await fleet.transact(id,{...body,requestId:'budget_setup_'+i});
  const rows={};
  for(const name of ['idle','accrue','collect']){
   if(name==='accrue')f.setNow(f.now()+3600000);
   trace=[];const result=name==='collect'?await fleet.transact(id,{action:'collect',requestId:'budget_collect'}):await fleet.state(id);
   rows[name]={queries:trace.length,till:name==='collect'?result.amount:result.till};
   if(integrated&&name==='idle')assert.ok(trace.every(sql=>!/^\s*(INSERT|UPDATE|DELETE)/i.test(sql)),'idle poll must not write unchanged fleet/cursor');
   trace=null;
  }
  measured[integrated?'integrated':'legacy']=rows;
 }
 for(const name of ['idle','accrue','collect']){
  assert.ok(measured.integrated[name].queries<=measured.legacy[name].queries+2,name+': '+JSON.stringify(measured));
  assert.equal(measured.integrated[name].till,measured.legacy[name].till);
 }
 t.diagnostic(JSON.stringify(measured));
 // A thrown scope must release its lock marker, even within the same q.
 const p=f.ports.passive;
 await f.db.tx(async q=>{
  await assert.rejects(p.withAccount(q,integratedId,async()=>{throw Error('scope_failure');}),/scope_failure/);
  await q.query("UPDATE accounts SET status='banned' WHERE id=$1",[integratedId]);
  await assert.rejects(p.load(q,integratedId),/account_unavailable/);
  await q.query("UPDATE accounts SET status='active' WHERE id=$1",[integratedId]);
 });
 const before=await f.db.tx(q=>p.load(q,integratedId));
 // Even names inherited from Object.prototype remain ordinary source names.
 p.registerCapSource('toString',async()=>({fleet:[{kind:'motorbike',active:true,npcDriver:true}]}));
 assert.equal((await f.db.tx(q=>p.load(q,integratedId))).cap,before.cap+loadFleetTables().fleet.rows.find(r=>r.id==='motorbike').passivePerDay);
});

test('I1a fleet rental uses real G11 quote, lease, passive cap and transactional rollback',async t=>{
 const f=await fixture(t),seller=await owner(f),buyer=await owner(f),other=await owner(f),tables=loadTables(),p=f.ports.passive;
 for(const id of [seller,buyer,other])await f.db.query("INSERT INTO identities(account_id,provider,subject) VALUES($1,'device',$2)",[id,'i1:'+id]);
 const fleet=createFleet({db:f.db,passive:p,now:f.now});
 for(const [i,body]of [{action:'licence'},{action:'buy',kind:'car'},{action:'buy',kind:'motorbike'},{action:'assign',vehicleId:'vehicle.2',slot:1},{action:'driver_hire',vehicleId:'vehicle.2'}].entries())await fleet.transact(seller,{...body,requestId:'rental_setup_'+i});
 const svc=createPlayerServices({db:f.db,tables,passive:p,ledger,now:f.now,authority:()=>({context:async()=>({canPlay:true})}),social:()=>({blocked:async()=>false}),trust:()=>({level:async()=>1})});
 svc.registerProvider('fleet_rental',f.ports.fleetRental);
 const input={kind:'fleet_rental',sellerId:seller,target:{vehicle_id:'vehicle.1'},requestId:'rental_first'};
 assert.equal((await svc.quote(buyer,input)).price,tables.economy.services.find(r=>r.id==='fleet_rental').buyerMin);
 const order=await svc.start(buyer,input);
 await f.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,'rental-empty','fixture',-1,0,90)",[buyer]);
 await assert.rejects(svc.complete(buyer,{orderId:order.id}),/insufficient_funds/);
 assert.equal((await f.db.one('SELECT count(*)::int AS n FROM v2_service_log WHERE order_id=$1',[order.id])).n,0);
 assert.equal((await f.db.one('SELECT status FROM v2_service_order WHERE id=$1',[order.id])).status,'open');
 await f.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,'rental-restore','fixture',1,1000000,91)",[buyer]);
 const replies=await Promise.all(Array.from({length:8},()=>svc.complete(buyer,{orderId:order.id})));assert.equal(replies.filter(r=>!r.replay).length,1);
 const paid=replies.find(r=>!r.replay);assert.ok(paid.intoTill>0);assert.equal(paid.sellerGets,paid.intoTill);
 assert.equal((await f.db.tx(q=>p.load(q,seller))).till.fleet,paid.intoTill);
 const lease=await f.db.one('SELECT lease_from,lease_until FROM v2_service_log WHERE order_id=$1',[order.id]);assert.equal(new Date(lease.lease_until)-new Date(lease.lease_from),tables.economy.services.find(r=>r.id==='fleet_rental').rentalHours*3600000);
 await assert.rejects(svc.start(other,{...input,requestId:'rental_overlap'}),/rental_active/);
 assert.equal((await f.db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE idempotency_key=$1',['svc_buy:'+order.id])).n,1);
 assert.equal((await f.db.one("SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1 AND source='svc_wage'",[seller])).n,0);
 assert.equal((await f.db.one('SELECT count(*)::int AS n FROM v2_fleet_till')).n,0);
 // A later rental still debits its buyer once, while its seller has only one
 // unit of shared daily room. G11 owns the lease and the capped settlement.
 f.setNow(f.now()+tables.economy.services.find(r=>r.id==='fleet_rental').rentalHours*3600000+1);
 await f.db.tx(async q=>{const state=await p.load(q,seller);await p.credit(q,{accountId:seller,vnDay:vnDay(f.now()),bucket:'fleet',source:'i1a_test',amount:Math.max(0,state.room-1),key:'rental_near_cap'});});
 const next=await svc.start(other,{...input,requestId:'rental_cap_next'}),capped=await svc.complete(other,{orderId:next.id});
 assert.equal(capped.intoTill,1);assert.equal(capped.sellerGets,1);const cappedState=await f.db.tx(q=>p.load(q,seller));assert.equal(cappedState.room,0);assert.equal(cappedState.till.total,cappedState.cap);
 assert.deepEqual(await svc.complete(other,{orderId:next.id}),{...capped,replay:true});
});
test('I1a snapshot cap equals the registered shop4/fleet callback cap on a fixture with shops and vehicles',async t=>{
 const f=await fixture(t),id=await owner(f),p=f.ports.passive;
 const shop=createShop4({db:f.db,passive:p,now:f.now}),fleet=createFleet({db:f.db,passive:p,now:f.now});
 for(const body of [{action:'licence'},{action:'buy',kind:'car'},{action:'assign',vehicleId:'vehicle.1',slot:1},{action:'driver_hire',vehicleId:'vehicle.1'}])await fleet.transact(id,{...body,requestId:'parity_'+body.action});
 // Reference passive: no readSnapshot, so every cap comes from the registered callbacks.
 const tables=Object.fromEntries(['economy','shops','fleet','jobs','houses'].map(name=>[name,JSON.parse(fs.readFileSync(new URL(`../../content/v2/${name}.json`,import.meta.url),'utf8'))]));
 const ref=createPassive({tables,now:f.now});
 createShop4({db:f.db,passive:ref,now:f.now});ref.registerCapSource('fleet',f.ports.capSources[0]);
 for(const at of [f.now(),f.now()+6*3600000]){
  f.setNow(at);
  const [a,b]=await f.db.tx(async q=>[await p.load(q,id),await ref.load(q,id)]);
  assert.ok(a.cap>0);assert.equal(a.cap,b.cap);
 }
});
