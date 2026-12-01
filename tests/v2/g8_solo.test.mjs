import test from 'node:test';import assert from 'node:assert/strict';
import {createMemorySoloStore,loadTables} from './harness.mjs';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createSoloShop4} from '../../js/v2/solo/shop4.js';
import {SHOP4_STORE_KEY} from '../../js/v2/solo/shop4.js';
import {passiveCap} from '../../js/shared/v2/own.js';
import {counterShiftPay,dailyCap} from '../../js/shared/v2/econ.js';
const body=(kind,args={})=>({kind,requestId:crypto.randomUUID(),...args});
function setup(options={}){
 const tables=loadTables(),store=createMemorySoloStore();let at=Date.UTC(2026,10,6,5);
 tables.shops.lots=[{id:'lot.k1.fixture_front',kind:'front',zone:'k1'},...tables.shops.lots];
 const wallet=createSoloWallet({store,tables,now:()=>at});
 const adapter=createSoloShop4({store,wallet,tables,now:()=>at,position:()=>({x:0,z:0,at,sidewalk:true}),...options});
 return {tables,store,wallet,adapter,now:()=>at,advance:ms=>at+=ms};
}
test('G8 solo: every front vacant, same online price, no queue/reclaim with memory SoloStore',()=>{
 const f=setup(),lotId='lot.k1.fixture_front';
 assert.ok(f.adapter.state().available.some(l=>l.id===lotId));
 assert.equal(f.adapter.command(body('claim',{lotId,hold:'buy'})).code,'insufficient_funds');
 for(let i=0;i<30;i++)f.wallet.credit('fixture_'+i,1500000);
 assert.equal(f.adapter.command(body('claim',{lotId,hold:'buy'})).ok,true);
 assert.equal(f.wallet.history().find(r=>r.kind==='front_buy').amount,f.tables.shops.places.find(r=>r.id==='front').buy);
 assert.equal(f.adapter.command(body('queue_join',{zone:'k1'})).code,'solo_no_queue');
 f.advance(100*86400000);assert.equal(f.adapter.state().places[0].id,lotId);
 const state=f.store.get(SHOP4_STORE_KEY);assert.equal(state.solo,true);assert.equal(state.accounts.solo.shopLevel,1);
});
test('G8 solo counter: trusted location, G4 replay, chu wage, doubled reputation and receipt replay',()=>{
 let room=null,f;
 const adapter={menuFor:()=>['tea'],makeCounterTask:({jobId})=>({jobId,rank:'chu',mode:'counter',durationS:240,orders:[{id:'one',foodId:'tea'}]}),
  evaluateShift:({elapsedS,afkMs})=>({valid:elapsedS>=240&&afkMs===0,quality:1}),serveCustomer:()=>1};
 f=setup({adapter,position:()=>({at:f.now(),room})});f.wallet.credit('counter_fund',1500000);
 const lotId=f.tables.shops.lots.find(l=>l.kind==='stall').id;
 for(const [kind,args]of [['claim',{lotId,hold:'rent'}],['menu',{lotId,shopType:'tra_da',price:3000}],['open',{lotId}]])assert.equal(f.adapter.command(body(kind,args)).ok,true);
 assert.equal(f.adapter.command(body('counter_start',{lotId})).code,'shop_far');room='shop4:'+lotId;
 const start=f.adapter.command(body('counter_start',{lotId}));assert.equal(start.ok,true);
 for(let i=0;i<8;i++){f.advance(30000);assert.equal(f.adapter.command(body('counter_heartbeat',{shiftId:start.shiftId})).ok,true);}
 const submit=body('counter_submit',{shiftId:start.shiftId,events:[{atMs:240000}]}),result=f.adapter.command(submit);
 assert.equal(result.pay,counterShiftPay(f.tables.economy,{seconds:240,quality:1,customers:1,dailyCap:dailyCap(f.tables.economy,0)}));
 assert.equal(f.adapter.state().places[0].reputation,2);assert.deepEqual(f.adapter.command(submit),result);assert.equal(f.adapter.state().places[0].reputation,2);
 assert.equal(f.wallet.history().filter(r=>r.kind==='shop4_counter').length,1);
});
test('G8 solo: management receipts and rollback, inherited level, till caps and collection usage',()=>{
 const f=setup();for(let i=0;i<30;i++)f.wallet.credit('fund_'+i,1500000);
 const cart=f.adapter.command(body('buy_cart')).lotId;
 f.adapter.command(body('upgrade'));f.adapter.command(body('upgrade'));f.adapter.command(body('upgrade'));
 assert.equal(f.adapter.state().level,4);
 const bad=f.adapter.command(body('menu',{lotId:cart,shopType:'tra_da',price:3601}));assert.equal(bad.code,'price_out_of_band');
 f.adapter.command(body('menu',{lotId:cart,shopType:'tra_da',price:3000}));f.adapter.command(body('restock',{lotId:cart,quantity:100}));f.adapter.command(body('open',{lotId:cart}));
 f.advance(600000);const s=f.adapter.state();assert.ok(s.places[0].till>0);assert.ok(s.places[0].till<=120000);assert.equal(s.cap,passiveCap(f.tables,{shopLevel:4,shops:[{place:'cart',open:true}],fleet:[]},'2026-11-06'));
 const collect=body('collect',{lotId:cart}),earned=f.adapter.passive.load().earned;
 const once=f.adapter.command(collect);assert.deepEqual(f.adapter.command(collect),once);assert.equal(f.adapter.passive.load().earned,earned);
 assert.equal(f.adapter.command({...collect,kind:'close'}).code,'idempotency_conflict');
});
test('G8 solo: a fake G9 fleet and the shop share one 350000 budget and till ceiling',()=>{
 const f=setup({capSources:[()=>({fleet:[{kind:'car',npcDriver:true}]})]});for(let i=0;i<30;i++)f.wallet.credit('fund_'+i,1500000);
 for(let i=0;i<3;i++)assert.equal(f.adapter.command(body('upgrade')).ok,true);
 const front='lot.k1.fixture_front',stall=f.tables.shops.lots.find(l=>l.kind==='stall').id;
 for(const lotId of [front,stall]){
  assert.equal(f.adapter.command(body('claim',{lotId,hold:'rent'})).ok,true);
  assert.equal(f.adapter.command(body('menu',{lotId,shopType:'tra_da',price:3000})).ok,true);
  assert.equal(f.adapter.command(body('restock',{lotId,quantity:100})).ok,true);
  assert.equal(f.adapter.command(body('open',{lotId})).ok,true);
 }
 assert.equal(f.adapter.passive.capOf(),350000);
 assert.equal(f.adapter.passive.credit({bucket:'fleet',source:'fake_g9',amount:340000,key:'g8_fleet'}).applied,340000);
 f.advance(600000);const view=f.adapter.state(),budget=f.adapter.passive.load();
 assert.ok(view.places.reduce((n,p)=>n+p.till,0)>0);assert.ok(budget.earned>340000&&budget.earned<=350000);assert.ok(budget.till.total<=350000);
 assert.equal(f.adapter.passive.credit({bucket:'fleet',source:'fake_g9',amount:100000,key:'g8_fleet_more'}).applied,350000-budget.earned);
 assert.equal(f.adapter.passive.load().earned,350000);assert.equal(f.adapter.passive.load().till.total,350000);
 f.adapter.command(body('collect',{lotId:front}));assert.equal(f.adapter.passive.load().earned,350000);
});
test('G8 counter mode: solo persists pre-shift NPC accrual and suppresses passive sales until the shift ends',()=>{
 let f;const adapter={menuFor:()=>['tea'],makeCounterTask:({jobId})=>({jobId,rank:'chu',mode:'counter',durationS:240,orders:[{id:'one',foodId:'tea'}]}),evaluateShift:()=>({valid:true,quality:1}),serveCustomer:()=>1};
 f=setup({adapter,position:()=>({at:f.now(),room:'shop4:'+f.tables.shops.lots.find(l=>l.kind==='stall').id})});f.wallet.credit('counter_stock_fund',1500000);
 const lotId=f.tables.shops.lots.find(l=>l.kind==='stall').id;
 for(const [kind,args]of [['claim',{lotId,hold:'rent'}],['menu',{lotId,shopType:'tra_da',price:3000}],['restock',{lotId,quantity:100}],['open',{lotId}]])assert.equal(f.adapter.command(body(kind,args)).ok,true);
 f.advance(600000);assert.ok(f.adapter.state().places[0].till>0);f.advance(60000);
 const shift=f.adapter.command(body('counter_start',{lotId}));assert.equal(shift.ok,true);const before=f.adapter.state().places[0];
 for(let i=0;i<8;i++){f.advance(30000);assert.equal(f.adapter.command(body('counter_heartbeat',{shiftId:shift.shiftId})).ok,true);}
 const result=f.adapter.command(body('counter_submit',{shiftId:shift.shiftId,events:[{atMs:240000}]}));assert.equal(result.ok,true);assert.ok(result.pay>0);
 const after=f.adapter.state().places[0];assert.equal(after.till,before.till);assert.deepEqual(after.stock,before.stock);assert.equal(after.reputation,before.reputation+2);
 f.advance(300000);assert.ok(f.adapter.state().places[0].till>after.till);
});
