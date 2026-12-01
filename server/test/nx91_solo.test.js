import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createMemorySoloStore,loadTables} from '../../tests/v2/harness.mjs';
import {setup,solution,learned} from '../../tests/v2/g4f_fixtures.test.mjs';
import {createFoodCounterAdapter} from '../../js/shared/v2/jobs/food/counter.js';
import {createSoloShop4,SHOP4_STORE_KEY} from '../../js/v2/solo/shop4.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createSoloPassive,PASSIVE_STORE_KEY} from '../../js/v2/solo/passive.js';
import {counterShiftPay,dailyCap} from '../../js/shared/v2/econ.js';
import {SERVICE_PAIR_CAPS} from '../../js/shared/v2/services.js';

// Applicable nxw.parity.v1 cases are inlined: services stay online-only; solo
// keeps the same counter formula, replay, rollback and shared till semantics.
const cases={replay:{effectCount:1,servicePaymentCount:1},rollback:{committedChanges:0},
 quality:{min:.8,max:1.25},bonus:{eat:.2,ride:.1,afterQualityClamp:true},
 pairCaps:{eat:2,ride:3,repair:3,photo:2,tour:2},servicesOnlineOnly:true};

test('NX91 solo twin retains the real G4 counter wage and one receipt, without service actions',()=>{
 const f=setup(),tables={...loadTables(undefined,['economy','ranks','jobs','shops','fleet','needs','places']),foods:f.tables.foods};
 const store=createMemorySoloStore();let at=Date.parse('2026-11-07T08:00:00Z');
 const wallet=createSoloWallet({store,tables,now:()=>at});assert.equal(wallet.credit('nx91_fund',1000000).ok,true);
 const adapter=createFoodCounterAdapter(f),soState=learned(f.catalog,['tra_da']),lot=tables.shops.lots.find(l=>l.kind==='stall').id;
 const solo=createSoloShop4({store,wallet,tables,adapter,soState:()=>soState,now:()=>at,position:()=>({at,room:'shop4:'+lot})});
 const command=(kind,args={})=>solo.command({kind,requestId:randomUUID(),...args});
 for(const [kind,args]of [['claim',{lotId:lot,hold:'rent'}],['menu',{lotId:lot,shopType:'tra_da',price:3000}],['open',{lotId:lot}]])assert.equal(command(kind,args).ok,true);
 const shift=command('counter_start',{lotId:lot});assert.equal(shift.ok,true);
 for(let s=0;s<shift.task.durationS;s+=30){at+=30000;assert.equal(command('counter_heartbeat',{shiftId:shift.shiftId}).ok,true);}
 const submit={kind:'counter_submit',requestId:randomUUID(),shiftId:shift.shiftId,events:solution(shift.task)},result=solo.command(submit);
 assert.equal(result.ok,true);assert.equal(result.quality,cases.quality.max);
 assert.equal(result.pay,counterShiftPay(tables.economy,{seconds:shift.task.durationS,quality:result.quality,customers:shift.task.orders.length,dailyCap:dailyCap(tables.economy,0)}));
 assert.equal(result.customers,shift.task.orders.length);assert.equal(result.reputation,2*result.customers);
 const committed=JSON.stringify(store.get(SHOP4_STORE_KEY));assert.deepEqual(solo.command(submit),result);assert.equal(JSON.stringify(store.get(SHOP4_STORE_KEY)),committed);
 assert.equal(wallet.history().filter(r=>r.kind==='shop4_counter').length,1);
 assert.equal(command('eat').code,'bad_request');assert.equal('start' in solo,false);assert.equal('complete' in solo,false);assert.equal(cases.servicesOnlineOnly,true);
 for(const [kind,cap]of Object.entries(cases.pairCaps))assert.equal(SERVICE_PAIR_CAPS[kind],cap);
});

test('NX91 solo passive twin shares room across buckets, replays once, rolls back and retains earned after collect',()=>{
 const tables=loadTables(),store=createMemorySoloStore(),wallet=createSoloWallet({store,tables}),passive=createSoloPassive({store,tables,wallet:{balance:wallet.balance,credit:(n,k)=>wallet.credit(k,n,'v2_till')},now:()=>Date.parse('2026-11-07T08:00:00Z')});
 passive.registerCapSource('nx91',()=>({shopLevel:4,shops:[{place:'stall',open:true}],fleet:[{kind:'car',npcDriver:true}]}));
 const cap=passive.capOf(),fleet={bucket:'fleet',source:'fixture',amount:cap-1,key:'nx91:fleet'},shop={bucket:'shop',source:'fixture',amount:2,key:'nx91:shop'};
 assert.equal(passive.credit(fleet).applied,cap-1);assert.equal(passive.credit(shop).applied,1);assert.equal(passive.credit(shop).replay,true);
 assert.equal(passive.load().till.total,cap);assert.equal(passive.load().earned,cap);assert.equal(passive.load().room,0);
 const before=JSON.stringify(store.get(PASSIVE_STORE_KEY));
 assert.throws(()=>store.tx(()=>{passive.credit({bucket:'shop',source:'fixture',amount:1,key:'nx91:rollback'});throw Error('nx91_rollback');}),/nx91_rollback/);
 assert.equal(JSON.stringify(store.get(PASSIVE_STORE_KEY)),before);
 const collect=passive.collect({requestId:'nx91_collect'});assert.equal(collect.amount,cap);assert.equal(passive.collect({requestId:'nx91_collect'}).replay,true);
 assert.equal(passive.load().earned,cap);assert.equal(passive.load().till.total,0);assert.equal(passive.load().room,0);
});
