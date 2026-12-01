import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {loadTables,createMemorySoloStore} from './harness.mjs';
import {createSoloHome,createSoloHomeCostSource} from '../../js/v2/solo/home.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createSoloNeeds} from '../../js/v2/solo/needs.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {initialHomeV2,applyHomeAction,applyHomeShort,homeOwnedQty,validLayoutV2} from '../../js/shared/home.js';
const tables={...loadTables(),furniture:JSON.parse(fs.readFileSync(new URL('../../content/v2/furniture.json',import.meta.url),'utf8'))};
const rootTime=Date.UTC(2026,10,6),requestId=()=>crypto.randomUUID();
function setup(balance=tables.economy.startMoney){
 const store=createMemorySoloStore();let at=rootTime,seconds=600;
 const wallet=createSoloWallet({store,tables,now:()=>at});let n=0;
 while(wallet.balance()<balance)wallet.credit('fixture:'+n++,Math.min(tables.economy.ledger.defaultCredit,balance-wallet.balance()));
 if(balance<wallet.balance())wallet.debit('fixture:short',wallet.balance()-balance);
 const home=createSoloHome({store,tables,wallet,now:()=>at,storage:null});
 const needs=createSoloNeeds({store,tables,wallet,now:()=>at,viewerId:'solo',playtime:{usedTodayS:()=>seconds}});needs.registerSource('home',createSoloHomeCostSource({tables}));
 return{store,wallet,home,needs,day:n=>{at=rootTime+n*86400000;},minutes:n=>{seconds=n*60;},now:()=>at};
}
test('G7 solo applies exactly the server pure transitions, prices, quantities and idempotency',()=>{
 const {home,wallet,now}=setup(100000000);let expected=structuredClone(initialHomeV2(rootTime));
 const sequence=[['rent',{houseId:'room'}],['buy_furniture',{item:'home_chair',qty:5}],['buy',{houseId:'apartment'}],['buy_furniture',{item:'tivi_lon',qty:1}],['layout',{houseId:'apartment',layout:Array.from({length:5},(_,i)=>({item:'home_chair',x:i+1,z:2,rotation:0})),revision:0}],['buy',{houseId:'townhouse'}],['move_in',{houseId:'apartment'}]];
 for(const [action,args] of sequence){const body={action,...args,requestId:requestId()},before=wallet.balance(),r=applyHomeAction(expected,body,{tables,now:now(),legacy:[]});assert.equal(r.ok,true);const actual=home.act(body);assert.equal(actual.ok,true);expected=r.state;
  assert.equal(actual.active,expected.active);assert.deepEqual(actual.homes,expected.homes);assert.deepEqual(actual.furniture,expected.furniture);assert.deepEqual(actual.grants,expected.grants);assert.equal(wallet.balance(),before-r.amount);assert.deepEqual(home.act(body),actual);
  assert.equal(home.act({requestId:body.requestId,action:'move_in',houseId:'ward_bed'}).code,'idempotency_conflict');
 }
 const before=wallet.balance(),out=home.act({action:'buy_furniture',item:'tivi_lon',qty:2,requestId:requestId()});assert.equal(out.code,'qty_over_limit');assert.equal(wallet.balance(),before);
 assert.ok(validLayoutV2(tables.houses,tables.furniture,'apartment',home.state().homes.find(h=>h.houseId==='apartment').layout,homeOwnedQty(expected)));
});
test('G7 solo G10 real runner: grace, qualifying days, replay and never-negative same fallback',()=>{
 const {home,needs,wallet,day,minutes}=setup(20000);
 assert.equal(home.act({action:'rent',houseId:'apartment',requestId:requestId()}).ok,true);
 for(let d=0;d<7;d++){day(d);const before=home.state(),balance=wallet.balance(),result=needs.runDailyCosts();assert.deepEqual(needs.runDailyCosts(),result);assert.ok(wallet.balance()>=0);
  if(result.short.length)assert.equal(home.state().active,applyHomeShort(before,tables.houses,balance).active);
  assert.equal(balance-wallet.balance(),result.charge.reduce((n,r)=>n+r.amount,0));
  if(d===0)assert.equal(home.state().active,'room');if(d===3)assert.equal(balance-wallet.balance(),tables.houses.rows.find(h=>h.id==='room').rentPerPlayedDay);
 }
 assert.equal(home.state().active,'ward_bed');day(8);minutes(9);const before=wallet.balance();assert.deepEqual(needs.runDailyCosts(),{charge:[],short:[]});assert.equal(wallet.balance(),before);
});
test('G7 solo utilities only for active home, owned house retained when short',()=>{
 const {home,wallet,needs,day}=setup(tables.houses.rows.find(h=>h.id==='apartment').buy+1);
 assert.equal(home.act({action:'buy',houseId:'apartment',requestId:requestId()}).ok,true);const before=wallet.history().length;
 assert.equal(needs.runDailyCosts().short.length,1);assert.equal(home.state().active,'apartment');assert.equal(wallet.history().length,before);
 home.act({action:'move_in',houseId:'ward_bed',requestId:requestId()});day(1);assert.equal(needs.runDailyCosts().short.length,0);assert.equal(wallet.balance(),1);
 const poor=setup(0);assert.equal(poor.home.act({action:'buy',houseId:'apartment',requestId:requestId()}).code,'insufficient_funds');assert.ok(!poor.home.state().homes.some(h=>h.houseId==='apartment'));
});
test('G7 solo legacy home key imports once, keeps layout/items/revision, never deletes or charges',()=>{
 const old={layout:[{item:'home_chair',x:2,z:3,rotation:1}],items:['home_chair','home_plant'],revision:19,access:'locked',guest_limit:0};
 const values=new Map([['hp3d.home.solo.v1',JSON.stringify(old)]]);let reads=0;
 const storage={getItem:k=>{if(k==='hp3d.home.solo.v1')reads++;return values.get(k)??null;},setItem:(k,v)=>values.set(k,v),removeItem(){throw Error('legacy_key_must_be_kept');}};
 const store=createLocalSoloStore({storage}),wallet=createSoloWallet({store,tables,now:()=>rootTime});const home=createSoloHome({store,tables,wallet,storage,now:()=>rootTime});const first=home.state();
 assert.equal(first.active,'apartment');assert.equal(first.activeHome.hold,'legacy_free');assert.equal(first.activeHome.revision,19);assert.deepEqual(first.activeHome.layout,old.layout);assert.deepEqual(first.ownedQty,{home_chair:1,home_plant:1});assert.equal(wallet.history().length,0);
 createSoloHome({store,tables,wallet,storage,now:()=>rootTime}).state();assert.equal(reads,1);assert.equal(values.get('hp3d.home.solo.v1'),JSON.stringify(old));
 const restarted=createSoloHome({store:createLocalSoloStore({storage}),tables,storage,now:()=>rootTime});assert.deepEqual(restarted.state(),first);assert.equal(reads,1);
});
test('G7 blocked storage remains a working in-memory home with G20 wallet and atomic receipts',()=>{
 const storage={getItem(){throw new DOMException('blocked','SecurityError');},setItem(){throw new DOMException('blocked','SecurityError');}};
 const store=createLocalSoloStore({storage}),wallet=createSoloWallet({store,tables,now:()=>rootTime}),home=createSoloHome({store,tables,wallet,storage,now:()=>rootTime});
 assert.equal(home.state().active,'ward_bed');assert.equal(store.status().persistent,false);
 home.act({action:'rent',houseId:'room',requestId:requestId()});const body={action:'buy_furniture',item:'home_chair',qty:1,requestId:requestId()},r=home.act(body);assert.equal(r.ok,true);assert.deepEqual(home.act(body),r);assert.equal(r.ownedQty.home_chair,1);
 const bad={...body,item:'tivi_lon',requestId:requestId()};const before=home.state();assert.equal(home.act(bad).code,'home_level_required');assert.deepEqual(home.state(),before);
});
