import test from 'node:test';
import assert from 'node:assert/strict';
import {createMemorySoloStore,loadTables} from './harness.mjs';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createSoloShop4,SHOP4_STORE_KEY} from '../../js/v2/solo/shop4.js';
import {createSoloPlayerRep} from '../../js/v2/solo/player_rep.js';
import {PLAYER_REP_VERSION,repDelta} from '../../js/shared/v2/rep/player_rep.js';
import {counterShift} from '../../js/shared/v2/shop_sim.js';
import {PASSIVE_STORE_KEY} from '../../js/v2/solo/passive.js';
import {createPlayerRep} from '../../server/src/game/v2/player_rep.js';

const FRONT='lot.k3.f01',K2='lot.k2.f01';
// Same one-order, four-minute shift as NX169's server scenario; no DB or timers.
const counter=Object.freeze({
  menuFor:()=>['food_test'],
  makeCounterTask:({jobId,seed})=>({jobId,seed,rank:'chu',mode:'counter',durationS:240,orders:[{id:'order_1',foodId:'food_test'}]}),
  evaluateShift:({events,elapsedS,afkMs})=>({valid:elapsedS>=240&&afkMs<300000&&events.at(-1)?.atMs>=240000,quality:1}),
  serveCustomer:order=>{assert.equal(order.soState.learned,true);return 1;},
});
function localMemory(){
  const data=new Map();
  return createLocalSoloStore({storage:{getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)}});
}
function fixture(raw=createMemorySoloStore()){
  const tables=loadTables();let at=Date.UTC(2026,10,6,5),serial=0,room=null,repWrites=0,fault=null;
  tables.shops.lots=[{id:FRONT,kind:'front',zone:'k3'},{id:K2,kind:'front',zone:'k2'},...tables.shops.lots];
  const store={get:key=>raw.get(key),tx:fn=>raw.tx(()=>fn(store)),set(key,value){
    raw.set(key,value);
    if(key==='player_rep')repWrites++;
    if(key===SHOP4_STORE_KEY&&fault!==null&&repWrites>fault)throw Error('nx198_after_rep_write');
  }};
  const wallet=createSoloWallet({store,tables,now:()=>at});
  const shop=createSoloShop4({store,wallet,tables,now:()=>at,adapter:counter,
    position:()=>({at,room}),soState:()=>({learned:true})});
  const rep=createSoloPlayerRep({store});
  const body=(kind,args={})=>({kind,requestId:'nx198_'+String(++serial).padStart(8,'0'),...args});
  const cmd=(kind,args={})=>{const result=shop.command(body(kind,args));assert.equal(result.ok,true,result.code);return result;};
  for(let remaining=100000000;remaining>0;){
    const amount=Math.min(remaining,tables.economy.ledger.defaultCredit);
    assert.equal(wallet.credit('nx198_funds_'+remaining,amount).ok,true);remaining-=amount;
  }
  function open(lotId=FRONT,stock=0){
    cmd('claim',{lotId,hold:'buy'});cmd('menu',{lotId,shopType:'tra_da',price:3000});
    if(stock)cmd('restock',{lotId,quantity:stock});
    cmd('open',{lotId});room='shop4:'+lotId;
  }
  function ready(lotId=FRONT){
    room='shop4:'+lotId;
    const started=cmd('counter_start',{lotId});
    for(let i=0;i<8;i++){at+=30000;cmd('counter_heartbeat',{shiftId:started.shiftId});}
    return {started,request:body('counter_submit',{shiftId:started.shiftId,events:[{atMs:240000}]})};
  }
  return {store,shop,wallet,rep,tables,body,cmd,open,ready,lot:id=>store.get(SHOP4_STORE_KEY).lots[id],
    advance:ms=>at+=ms,now:()=>at,repWrites:()=>repWrites,fail:()=>fault=repWrites,recover:()=>fault=null};
}
const empty={schema:PLAYER_REP_VERSION,total:0,zones:{}};

test('NX198 three k3 counter shifts match shared deltas, replay adds zero, release and k2 preserve history',t=>{
  const f=fixture();assert.deepEqual(f.rep.read(),empty);f.open();
  let total=0,gain;
  for(let i=0;i<3;i++){
    const before=f.lot(FRONT),{started,request}=f.ready(),result=f.shop.command(request);
    assert.equal(result.ok,true,result.code);
    const expected=counterShift(f.tables,counter,{task:started.task,events:request.events,elapsedS:240,afkMs:0,seconds:240,
      customers:started.task.orders.length,orders:started.task.orders.map(order=>({...order,soState:{learned:true}}))});
    assert.equal(expected.ok,true);assert.ok(expected.reputation>0);
    const delta=repDelta(before,f.lot(FRONT));
    assert.equal(delta,expected.reputation);assert.equal(result.reputation,delta);gain??=delta;assert.equal(delta,gain);total+=delta;
    assert.deepEqual(f.rep.read(),{schema:PLAYER_REP_VERSION,total,zones:{k3:total}});
    const saved=f.store.get('player_rep');
    assert.equal(Object.keys(saved.receipts).length,i+1);
    assert.deepEqual(saved.receipts['shop4_counter:'+started.shiftId],{lotId:FRONT,zone:'k3',delta});
    assert.deepEqual(f.shop.command(request),result);assert.deepEqual(f.store.get('player_rep'),saved);
    assert.equal(f.rep.record({receiptKey:'shop4_counter:'+started.shiftId,lotId:FRONT,zone:'k3',delta}).inserted,false);
    assert.deepEqual(f.store.get('player_rep'),saved,'adapter replay itself adds zero');
  }
  assert.equal(total,3*gain);
  f.cmd('release',{lotId:FRONT});assert.deepEqual(f.rep.read(),{schema:PLAYER_REP_VERSION,total,zones:{k3:total}});
  f.open(K2);assert.equal(f.lot(K2).reputation??0,0);assert.equal(f.rep.read().zones.k2,undefined);
  const {request}=f.ready(K2),before=f.lot(K2),result=f.shop.command(request);
  assert.equal(result.ok,true);const k2=repDelta(before,f.lot(K2));assert.equal(k2,gain);
  assert.deepEqual(f.rep.read(),{schema:PLAYER_REP_VERSION,total:total+k2,zones:{k2,k3:total}});
  f.cmd('release',{lotId:K2});f.open(FRONT);
  assert.deepEqual(f.rep.read(),{schema:PLAYER_REP_VERSION,total:total+k2,zones:{k2,k3:total}});
  const reclaimedBefore=f.lot(FRONT),reclaimed=f.ready(),next=f.shop.command(reclaimed.request);assert.equal(next.ok,true);
  assert.equal(repDelta(reclaimedBefore,f.lot(FRONT)),gain,'reclaim adds only the new delta, regardless of retained lot reputation');
  assert.deepEqual(f.rep.read(),{schema:PLAYER_REP_VERSION,total:total+k2+gain,zones:{k2,k3:total+gain}});
  assert.equal(Object.keys(f.store.get('player_rep').receipts).length,5);
  t.diagnostic('NX198_TOTALS '+JSON.stringify({counterGain:gain,threeK3:total,afterK2:total+k2,afterReclaim:f.rep.read()}));
});

test('NX198 counter failure after reputation and lot writes rolls back the production SoloStore transaction',()=>{
  const f=fixture(localMemory());f.open();const first=f.ready();assert.equal(f.shop.command(first.request).ok,true);
  const {request}=f.ready(),keys=[SHOP4_STORE_KEY,'player_rep','shop4.shifts','v2.wallet','shop4.receipt.'+request.requestId];
  const before=keys.map(key=>f.store.get(key)),writes=f.repWrites();f.fail();
  assert.throws(()=>f.shop.command(request),/nx198_after_rep_write/);
  assert.equal(f.repWrites(),writes+1,'failure occurred after an actual reputation write');
  assert.deepEqual(keys.map(key=>f.store.get(key)),before,'lot, player ledger, wallet, shift and receipt all roll back');
  f.recover();const result=f.shop.command(request);assert.equal(result.ok,true);
  assert.equal(f.rep.read().total,before[1].total+result.reputation,'retry can apply the rolled-back receipt');
});

test('NX198 read shape and verbatim lower-case/stall zone keys equal NX169 server read',async()=>{
  const store=createMemorySoloStore(),rep=createSoloPlayerRep({store});
  let rows=[];
  const q={async query(sql,args){
    assert.match(sql,/GROUP BY zone ORDER BY zone/);assert.deepEqual(args,['solo']);return {rows};
  }};
  const server=createPlayerRep({db:q,bus:{emit(){throw Error('read must not emit');}}});
  assert.deepEqual(rep.read(),await server.read(q,'solo'));
  const entries=[['k3',7],['cho_sat',9],['k2',4],['k3',3]];
  for(const [i,[zone,delta]]of entries.entries())assert.equal(rep.record({receiptKey:'nx198_shape_'+i,lotId:FRONT,zone,delta}).inserted,true);
  rows=[{zone:'cho_sat',total:'9'},{zone:'k2',total:'4'},{zone:'k3',total:'10'}];
  assert.deepEqual(rep.read(),await server.read(q,'solo'));
  assert.deepEqual(Object.keys(rep.read()),['schema','total','zones']);
  assert.deepEqual(Object.keys(rep.read().zones),['cho_sat','k2','k3'],'same zone form and sorted keys as server');
  const detached=rep.read();detached.zones.k3=999;assert.equal(rep.read().zones.k3,10);
  assert.deepEqual(createSoloPlayerRep({store}).read(),await server.read(q,'solo'),'new adapter reads the saved ledger');
});

test('NX198 passive state read followed by command records each shared interval delta exactly once',t=>{
  const f=fixture();f.open(FRONT,100);const before=f.lot(FRONT);f.advance(600000);
  assert.equal(f.shop.state().ok,true);const after=f.lot(FRONT),delta=repDelta(before,after);assert.ok(delta>0);
  assert.deepEqual(f.rep.read(),{schema:PLAYER_REP_VERSION,total:delta,zones:{k3:delta}});
  const saved=f.store.get('player_rep'),credits=f.store.get(PASSIVE_STORE_KEY).credits,rows=Object.entries(saved.receipts);
  assert.ok(rows.length>0);assert.equal(rows.reduce((sum,[,row])=>sum+row.delta,0),delta);
  for(const [key,row]of rows){
    assert.match(key,/^shop4_passive:lot\.k3\.f01:\d+:\d+:\d+$/);assert.ok(Object.hasOwn(credits,key),'same receipt as passive money');
    assert.deepEqual(row,{lotId:FRONT,zone:'k3',delta:row.delta});assert.ok(row.delta>0);
    assert.equal(f.rep.record({receiptKey:key,...row}).inserted,false);
  }
  assert.equal(f.shop.state().ok,true);f.cmd('collect',{lotId:FRONT});assert.deepEqual(f.store.get('player_rep'),saved);
  // A command can also be the first caller to advance the next interval.
  const nextBefore=f.lot(FRONT);f.advance(300000);f.cmd('collect',{lotId:FRONT});
  const nextDelta=repDelta(nextBefore,f.lot(FRONT));assert.ok(nextDelta>0);assert.equal(f.rep.read().total,delta+nextDelta);
  const nextSaved=f.store.get('player_rep');f.shop.state();assert.deepEqual(f.store.get('player_rep'),nextSaved);
  t.diagnostic('NX198_PASSIVE '+JSON.stringify({stateDelta:delta,commandDelta:nextDelta,total:f.rep.read().total,receipts:Object.keys(nextSaved.receipts).length}));
});

test('NX198 passive failure on a state read rolls back both saved documents and can retry',()=>{
  const f=fixture(localMemory());f.open(FRONT,100);const keys=[SHOP4_STORE_KEY,'player_rep',PASSIVE_STORE_KEY,'v2.wallet'];
  const before=keys.map(key=>f.store.get(key)),writes=f.repWrites();f.advance(600000);f.fail();
  assert.throws(()=>f.shop.state(),/nx198_after_rep_write/);assert.ok(f.repWrites()>writes);
  assert.deepEqual(keys.map(key=>f.store.get(key)),before);f.recover();assert.equal(f.shop.state().ok,true);
  assert.equal(f.rep.read().total,repDelta(before[0].lots[FRONT],f.lot(FRONT)));assert.ok(f.rep.read().total>0);
});

test('NX198 passive gains still count when the shared till budget has no room',()=>{
  const f=fixture();f.open(FRONT,100);
  const budget=f.shop.passive.load();
  assert.equal(f.shop.passive.credit({bucket:'fleet',source:'nx198_fixture',amount:budget.cap,key:'nx198_full_budget'}).applied,budget.cap);
  const before=f.lot(FRONT);f.advance(600000);assert.equal(f.shop.state().ok,true);const after=f.lot(FRONT);
  assert.equal(after.till,before.till);const delta=repDelta(before,after);assert.ok(delta>0);
  assert.deepEqual(f.rep.read(),{schema:PLAYER_REP_VERSION,total:delta,zones:{k3:delta}});
});

test('NX198 adapter ignores nonpositive/invalid deltas without reserving receipts and preserves lifetime replay',()=>{
  const store=createMemorySoloStore(),rep=createSoloPlayerRep({store}),row={receiptKey:'__proto__',lotId:FRONT,zone:'k3'};
  for(const delta of [0,-1,0.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1])assert.equal(rep.record({...row,delta}).inserted,false);
  assert.equal(store.get('player_rep'),undefined);assert.deepEqual(rep.read(),empty);
  assert.equal(rep.record({...row,delta:2}).inserted,true);
  assert.equal(createSoloPlayerRep({store}).record({...row,zone:'k2',delta:99}).inserted,false,'receipt identity wins as on the server');
  assert.deepEqual(rep.read(),{schema:PLAYER_REP_VERSION,total:2,zones:{k3:2}});
  const before=store.get('player_rep');
  assert.throws(()=>rep.record({...row,receiptKey:'overflow',delta:Number.MAX_SAFE_INTEGER}),/player_rep_total_out_of_range/);
  assert.deepEqual(store.get('player_rep'),before,'unsafe SUM cannot partially persist');
});
