import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fixture,front,stall} from '../../tests/v2/fixtures/g8_server.mjs';
import {createShop4Queue} from '../src/game/shop4_queue.js';
import {counterShiftPay,dailyCap} from '../../js/shared/v2/econ.js';
import {JOB_DAILY_CAP_SOURCES,JOB_DAILY_CAP_QUEST_KEY} from '../../js/shared/v2/shop_sim.js';

test('G8 authority: a lot never has two holders, unique constraints and exact request receipts',async t=>{
 const f=await fixture(t),a=await f.account(),b=await f.account();
 const results=await Promise.allSettled([a,b].map(id=>f.cmd(id,'claim',{lotId:front,hold:'buy'})));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(results.find(r=>r.status==='rejected').reason.message,'lot_held');
 const loser=[a,b][results.findIndex(r=>r.status==='rejected')];assert.equal((await f.ledgerRows()).filter(r=>r.account_id===loser&&r.source==='front_buy').length,0);
 await assert.rejects(f.db.query('INSERT INTO v2_shop4_holders SELECT * FROM v2_shop4_holders WHERE lot_id=$1',[front]),/duplicate key/);
 const winner=[a,b][results.findIndex(r=>r.status==='fulfilled')],body=f.body('close',{lotId:front});
 assert.deepEqual(await f.shop.command(winner,body),await f.shop.command(winner,body));
 await assert.rejects(f.shop.command(winner,{...body,kind:'open'}),/idempotency_conflict/);
 console.log('G8 concurrency: one success, one lot_held, loser front_buy rows=0; duplicate INSERT rejected');
});
test('G8 cart geometry and per-account limits are enforced in the authority transaction',async t=>{
 const f=await fixture(t,{frontDoors:()=>[{minX:100,maxX:105,minZ:0,maxZ:5}],hotspots:()=>[{x:0,z:0,radius:90}]}),ids=[];
 for(let i=0;i<5;i++)ids.push(await f.account());
 const carts=[];for(const id of ids)carts.push((await f.cmd(id,'buy_cart')).lotId);
 for(let i=0;i<3;i++){f.positions.set(ids[i],{x:i*20,z:0,sidewalk:true,at:f.now()});await f.cmd(ids[i],'open',{lotId:carts[i]});}
 f.positions.set(ids[3],{x:60,z:0,sidewalk:true,at:f.now()});await assert.rejects(f.cmd(ids[3],'open',{lotId:carts[3]}),/place_invalid/);
 f.positions.set(ids[3],{x:102,z:2,sidewalk:true,at:f.now()});await assert.rejects(f.cmd(ids[3],'open',{lotId:carts[3]}),/place_invalid/);
 f.positions.set(ids[4],{x:14.99,z:0,sidewalk:true,at:f.now()});await assert.rejects(f.cmd(ids[4],'open',{lotId:carts[4]}),/place_invalid/);
 f.positions.set(ids[4],{x:150,z:0,sidewalk:true,at:f.now()-2501});await assert.rejects(f.cmd(ids[4],'open',{lotId:carts[4]}),/place_invalid/);
 await f.cmd(ids[0],'buy_cart');await assert.rejects(f.cmd(ids[0],'buy_cart'),/holding_limit/);
 await f.cmd(ids[0],'claim',{lotId:front,hold:'rent'});await assert.rejects(f.cmd(ids[0],'claim',{lotId:'lot.k1.g8_b',hold:'rent'}),/holding_limit/);
 await f.cmd(ids[0],'claim',{lotId:stall,hold:'rent'});
});
test('G8 queues: eligibility, max two zones, same device, position, decline and three-day expiry',async t=>{
 const f=await fixture(t,{oneFront:true}),shared='one_device',a=await f.account({deviceId:shared}),b=await f.account(),c=await f.account({deviceId:shared}),novice=await f.account({level:1});
 await assert.rejects(f.cmd(a,'queue_join',{zone:'k1'}),/ineligible/);
 for(const [index,id]of [a,b,c,novice].entries()){
  const cart=(await f.cmd(id,'buy_cart')).lotId;f.positions.set(id,{x:index*30,z:0,at:f.now(),sidewalk:true});await f.cmd(id,'open',{lotId:cart});
 }
 await assert.rejects(f.cmd(novice,'queue_join',{zone:'k1'}),/ineligible/);
 await f.cmd(a,'queue_join',{zone:'k1'});await f.cmd(b,'queue_join',{zone:'k1'});await assert.rejects(f.cmd(c,'queue_join',{zone:'k1'}),/device_queued/);
 await f.cmd(a,'queue_join',{zone:'k2'});await assert.rejects(f.cmd(a,'queue_join',{zone:'k3'}),/zone_limit/);
 assert.equal((await f.shop.state(a)).queues.k1,1);
 const queue=createShop4Queue({shop:f.shop});await queue.run();assert.equal((await f.shop.state(a)).offers[0].expiresAt,f.now()+3*86400000);
 await f.cmd(a,'offer_decline',{lotId:front});assert.equal((await f.shop.state(a)).queues.k1,2);
 await queue.run();assert.equal((await f.shop.state(b)).offers[0].lotId,front);
 f.advance(3*86400000);await queue.run();assert.equal((await f.shop.state(b)).queues.k1,2);
 const offers=(await f.db.query('SELECT * FROM v2_shop4_offers')).rows;assert.ok(offers.some(o=>o.account_id===a));
 const owned=offers.find(o=>o.account_id===a).lot_id;
 const accepts=await Promise.allSettled([a,b].map(id=>f.cmd(id,'offer_accept',{lotId:owned,hold:'buy'})));
 assert.equal(accepts.filter(r=>r.status==='fulfilled').length,1);assert.equal((await f.ledgerRows()).filter(r=>r.source==='front_buy'&&r.account_id===b).length,0);
 await assert.rejects(f.cmd(a,'queue_join',{zone:'k8'}),/already_holds/);
});
test('G8 counter: server task replay, shared ledger daily cap, negative/unrelated/yesterday excluded',async t=>{
 const f=await fixture(t),id=await f.account();await f.cmd(id,'claim',{lotId:stall,hold:'rent'});
 await f.cmd(id,'menu',{lotId:stall,shopType:'tra_da',price:3000});await f.cmd(id,'open',{lotId:stall});f.positions.set(id,{x:0,z:0,at:f.now(),room:'shop4:'+stall});
 const base=f.now();let serial=0;
 for(const [source,amount,key,days]of [['job_wage',600000,'job',0],['job4_wage',600000,'job4',0],['shop4_counter',400000,'counter',0],['quest',200000,`quest:${id}:v2vp.a:2026-11-06`,0],['quest',300000,'quest:other',0],['fixture',100000,'other',0],['job_wage',-2000,'negative',0],['job4_wage',100000,'old',-1]]){
  await f.db.query('INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at) VALUES($1,$2,$3,$4,100000000,$5,$6)',[id,key,source,amount,100+(serial++),new Date(base+days*86400000)]);
 }
 assert.equal(await f.db.tx(q=>f.shop.earnedToday(q,id,base)),1800000);
 const started=await f.cmd(id,'counter_start',{lotId:stall});
 await assert.rejects(f.cmd(id,'counter_submit',{shiftId:started.shiftId,events:[{atMs:240001}]}),/invalid_log/);
 assert.equal((await f.ledgerRows()).filter(r=>r.source==='shop4_counter').length,1);
 for(let i=0;i<8;i++){f.advance(30000);f.positions.set(id,{at:f.now(),room:'shop4:'+stall});await f.cmd(id,'counter_heartbeat',{shiftId:started.shiftId});}
 const body=f.body('counter_submit',{shiftId:started.shiftId,events:[{atMs:200,reactionMs:200},{atMs:240000,reactionMs:200}]}),result=await f.shop.command(id,body);
 const expected=counterShiftPay(f.tables.economy,{customers:1,seconds:240,quality:1,dailyCap:dailyCap(f.tables.economy,0),earnedToday:1800000,minutesWorkedToday:0,afkMs:0});
 assert.equal(result.pay,expected);assert.deepEqual(await f.shop.command(id,body),result);
 assert.equal((await f.shop.state(id)).places.find(p=>p.id===stall).reputation,2);
 assert.equal((await f.ledgerRows()).filter(r=>r.idempotency_key==='shop4_counter:'+started.shiftId).length,1);
 await assert.rejects(f.cmd(id,'counter_submit',{shiftId:started.shiftId,events:body.events}),/unknown_shift/);
 const doc=fs.readFileSync(new URL('../../docs/v2/CONTRACTS.md',import.meta.url),'utf8');
 assert.equal(doc.match(/^JOB_DAILY_CAP_SOURCES: (.+)$/m)[1],JOB_DAILY_CAP_SOURCES.join(', '));assert.equal(doc.match(/^JOB_DAILY_CAP_QUEST_KEY: (.+)$/m)[1],JOB_DAILY_CAP_QUEST_KEY);
});
test('G8 menu/helper/upgrade policies and passive income is till-only and collection preserves day usage',async t=>{
 const f=await fixture(t),id=await f.account(),lot=(await f.cmd(id,'buy_cart')).lotId;
 await assert.rejects(f.cmd(id,'menu',{lotId:lot,shopType:'tra_da',price:3601}),/price_out_of_band/);
 await f.cmd(id,'menu',{lotId:lot,shopType:'tra_da',price:3000});await assert.rejects(f.cmd(id,'helpers',{lotId:lot,count:3}),/helper_limit/);
 await f.cmd(id,'upgrade');await f.cmd(id,'upgrade');await f.cmd(id,'upgrade');assert.equal((await f.shop.state(id)).level,4);
 await f.cmd(id,'restock',{lotId:lot,quantity:100});f.positions.set(id,{x:0,z:0,at:f.now(),sidewalk:true});await f.cmd(id,'open',{lotId:lot});
 const before=await f.balance(id);f.advance(600000);await f.shop.tick();
 assert.ok((await f.db.one('SELECT till FROM v2_shop4_holders WHERE lot_id=$1',[lot])).till>0,'timer accrues without an app poll');
 const view=await f.shop.state(id);assert.ok(view.places[0].till>0);assert.ok(view.places[0].till<=120000);
 assert.equal(before-await f.balance(id),5000);
 const earned=(await f.db.one('SELECT earned FROM v2_passive_day WHERE account_id=$1',[id])).earned;
 await f.cmd(id,'collect',{lotId:lot});assert.equal((await f.db.one('SELECT earned FROM v2_passive_day WHERE account_id=$1',[id])).earned,earned);
});
test('G8 counter mode: online earns only the shift wage, resumes NPC sales afterwards and cancels on temporary close',async t=>{
 const f=await fixture(t),id=await f.account();
 for(const [kind,args]of [['claim',{lotId:stall,hold:'rent'}],['menu',{lotId:stall,shopType:'tra_da',price:3000}],['restock',{lotId:stall,quantity:100}],['open',{lotId:stall}]])await f.cmd(id,kind,args);
 f.advance(600000);assert.ok((await f.shop.state(id)).places[0].till>0);f.positions.set(id,{at:f.now(),room:'shop4:'+stall});
 const shift=await f.cmd(id,'counter_start',{lotId:stall}),before=(await f.shop.state(id)).places[0];
 for(let i=0;i<8;i++){f.advance(30000);f.positions.set(id,{at:f.now(),room:'shop4:'+stall});await f.cmd(id,'counter_heartbeat',{shiftId:shift.shiftId});}
 const result=await f.cmd(id,'counter_submit',{shiftId:shift.shiftId,events:[{atMs:240000}]}),after=(await f.shop.state(id)).places[0];
 assert.ok(result.pay>0);assert.equal(after.till,before.till);assert.deepEqual(after.stock,before.stock);assert.equal(after.reputation,before.reputation+2);
 f.advance(300000);assert.ok((await f.shop.state(id)).places[0].till>after.till);
 f.positions.set(id,{at:f.now(),room:'shop4:'+stall});const next=await f.cmd(id,'counter_start',{lotId:stall});
 f.advance(3*86400000);const {createShop4Reclaim}=await import('../src/game/shop4_reclaim.js');await createShop4Reclaim({shop:f.shop}).run();
 assert.equal((await f.db.one('SELECT finished FROM v2_shop4_shifts WHERE shift_id=$1',[next.shiftId])).finished,true);
});
