import test from 'node:test';
import assert from 'node:assert/strict';
import {loadTables,seededRandom} from './harness.mjs';
import {shiftPay,counterShiftPay} from '../../js/shared/v2/econ.js';
import {passiveCap} from '../../js/shared/v2/own.js';
import * as sim from '../../js/shared/v2/shop_sim.js';
const tables=loadTables();
const adapter={serveCustomer:()=>1,evaluateShift:()=>({valid:true,quality:1})};
test('G8 customer flow: price monotone, nights, clamp, injected seed',()=>{
 const args={placeKind:'front',shopType:'banh_da_cua',gameHour:12,weather:'clear',reputation:1,decor:1};
 const counts=[.8,1,1.2].map(priceFactor=>sim.customersPerGameHour(tables,{...args,priceFactor}));
 assert.ok(counts[0]>counts[1]&&counts[1]>counts[2]);
 assert.ok(sim.customersPerGameHour(tables,{...args,gameHour:0})<counts[1]);
 assert.equal(sim.customersPerGameHour(tables,{...args,shopType:'tra_da',gameHour:0}),sim.customersPerGameHour(tables,{...args,shopType:'tra_da'}));
 for(const placeKind of ['cart','stall','front'])assert.equal(sim.customersPerGameHour(tables,{...args,placeKind,decor:100,reputation:100}),tables.shops.places.find(p=>p.id===placeKind).customersPerGameHour);
 assert.deepEqual(sim.customerTickets(tables,{...args,minutes:10,random:seededRandom(42)}),sim.customerTickets(tables,{...args,minutes:10,random:seededRandom(42)}));
 const managed=sim.shopTrafficFactors({decor:[{},{}],reputation:100});
 assert.ok(sim.customersPerGameHour(tables,{...args,...managed})>sim.customersPerGameHour(tables,args));
});
test('G8 no customer-flow money leak: chu shift 0/4/8/16/32/160, caps and soft cap',()=>{
 const args={seconds:360,quality:1,dailyCap:1500000,earnedToday:0,minutesWorkedToday:0,orders:[]};
 for(const earnedToday of [0,1500000])for(const minutesWorkedToday of [0,60,180])for(const customers of [0,4,8,16,32,160]){
  const result=sim.counterShift(tables,adapter,{...args,earnedToday,minutesWorkedToday,customers,orders:Array.from({length:customers},(_,i)=>({orderId:'fixture_'+i}))});
  assert.equal(result.pay,shiftPay(tables.economy,{...args,earnedToday,minutesWorkedToday,rank:'chu'}));
  assert.equal(result.pay,counterShiftPay(tables.economy,{...args,earnedToday,minutesWorkedToday,customers}));
 }
});
test('G8 till is net passive only; 1x/10x, place and aggregate caps, collect keeps earned',()=>{
 for(const [place,cap] of [['cart',120000],['stall',200000],['front',300000]]){
  const account={shopLevel:4,shops:[{place,open:true}],fleet:[]};
  for(const customers of [16,160]){
   const r=sim.tillStep(tables,{account,vnDay:'2026-11-06',placeKind:place,till:0,minutes:14400,customers,earnedPassive:0});
   assert.equal(r.amount,cap);assert.equal(r.cap,passiveCap(tables,account,'2026-11-06'));
   assert.equal(sim.tillStep(tables,{account,vnDay:'2026-11-06',placeKind:place,till:0,minutes:14400,customers,earnedPassive:cap}).amount,0);
  }
 }
 const account={shopLevel:4,shops:[{place:'front',open:true},{place:'stall',open:true}],fleet:[{kind:'car',npcDriver:true}]};
 assert.equal(sim.tillStep(tables,{account,vnDay:'2026-11-06',placeKind:'front',till:0,minutes:14400,customers:160,earnedPassive:340000}).amount,10000);
});
test('G8 tables supply prices, helpers, costs, usable level and metadata job IDs',()=>{
 assert.deepEqual(Object.keys(sim.SHOP_TYPE_META).sort(),tables.shops.types.map(r=>r.id).sort());
 for(const meta of Object.values(sim.SHOP_TYPE_META))if(meta.jobId)assert.ok(tables.jobs.rows.some(r=>r.id===meta.jobId));
 assert.equal(sim.priceInRange(tables,10000,8000),true);assert.equal(sim.priceInRange(tables,10000,12001),false);
 assert.equal(sim.ingredientCost(tables,10000),3500);
 assert.equal(sim.usableLevel(tables,4,'cart'),2);assert.equal(sim.usableLevel(tables,4,'stall'),3);
 assert.equal(sim.helperLimit(tables,1),2);assert.equal(sim.helperLimit(tables,4),3);
 assert.equal(sim.openDayCost(tables,{placeKind:'front',hold:'buy',helpers:2,level:1,open:true}),105000);
 assert.equal(sim.openDayCost(tables,{placeKind:'front',hold:'buy',helpers:2,level:1,open:true,temporaryClosed:true}),0);
 for(const f of Object.values(sim))if(typeof f==='function'||typeof f==='object')assert.ok(Object.isFrozen(f));
});
test('G8 legacyQuanToShop keeps cart, facade, dish, stock and ingredients',()=>{
 for(const mode of ['cart','indoor','mall']){
  const row={mode,x:12,z:34,facade:'rb-123',dish_id:'che',stock:7,ingredients:11};
  const out=sim.legacyQuanToShop(row);assert.equal(out.placeKind,'cart');assert.equal(out.dishId,'che');assert.equal(out.stock,7);assert.equal(out.ingredients,11);
  if(mode==='cart')assert.deepEqual(out.position,{x:12,z:34});else assert.equal(out.legacyFacade,'rb-123');
  assert.equal(row.mode,mode);
 }
});
test('G8 player meal quotes use pairAllowed/servicePay, same device never counts and all pay goes to capped till',()=>{
 const args={log:[],buyer:'buyer',seller:'seller',sameDevice:false,day:'2026-11-06',account:{shopLevel:4,shops:[{place:'cart',open:true}],fleet:[]},placeKind:'cart',till:119999,shopEarned:119999,earnedPassive:119999,price:10000,quality:1,seconds:360,dailyCap:1500000};
 const quote=sim.playerMeal(tables,args);assert.equal(quote.counted,true);assert.equal(quote.sellerGets,1);assert.equal(quote.intoTill,1);assert.ok(quote.buyerPays>0);
 const same=sim.playerMeal(tables,{...args,sameDevice:true});assert.equal(same.counted,false);assert.equal(same.sellerGets,0);
 const log=[1,2].map(()=>({buyer:'buyer',seller:'seller',kind:'eat',vnDay:args.day,counted:true}));assert.equal(sim.playerMeal(tables,{...args,log}).counted,false);
 assert.equal(sim.playerMeal(tables,{...args,earnedPassive:120000}).sellerGets,0);
});
test('G8 counter rejects invalid G4 logs and typed learning/serving errors',()=>{
 const args={seconds:360,orders:[{}],customers:1,task:{},events:[],elapsedS:0,afkMs:0};
 assert.equal(sim.counterShift(tables,{...adapter,evaluateShift:()=>({valid:false,quality:1})},args).code,'invalid_log');
 for(const code of ['not_learned','not_served','unknown_order','invalid_log'])assert.equal(sim.counterShift(tables,{...adapter,serveCustomer(){throw Object.assign(Error(code),{code});}},args).code,code);
 assert.equal(sim.counterShift(tables,{serveCustomer:()=>1},args).code,'counter_unavailable');
 assert.equal(sim.counterShift(tables,adapter,{...args,customers:Number.MAX_VALUE}).code,'counter_unavailable');
 assert.equal(sim.counterShift(tables,adapter,null).code,'invalid_log');
});
