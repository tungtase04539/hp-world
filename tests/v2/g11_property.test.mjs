import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {deepFreeze,assertDeepFrozen,shareFrozen,writableCollectState,assertFixtureIsolation,checkedSettlement,assertCloneBudget,createStepAudit,capture} from './fixtures/nx160/state.mjs';
import {loadTables,seededRandom} from './harness.mjs';
import {settleRequest,settleWithOwnerBonus} from '../../server/src/game/services.js';
import {servicePay,SERVICE_PAIR_CAPS,serviceTable} from '../../js/shared/v2/services.js';
import {shiftPay,dailyCap,ruleFunction} from '../../js/shared/v2/econ.js';
import {passiveCap} from '../../js/shared/v2/own.js';
import {vnDay} from '../../js/shared/v2/clock.js';
const tables=loadTables(),rows=serviceTable(tables.economy),jobs={eat:'phu_bep',ride:'xe_om',repair:'sua_xe',photo:'chup_anh',tour:'huong_dan',fleet_rental:'taxi'};
const epoch=Date.parse('2026-11-05T08:00:00Z');
const account=wallet=>({wallet,till:0,earnedPassive:{},shopLevel:4,shops:[{place:'front',open:true}],fleet:[{kind:'car',npcDriver:true},{kind:'car',npcDriver:true}]});
function request(kind,{now=epoch,quality=1,seconds=300,...extra}={}){
 return settleRequest({tables,order:{id:'order_0001',buyer_id:'A',seller_id:'B',kind,job_id:jobs[kind],quoted_price:rows.find(r=>r.id===kind).buyerMin,price_factor:1,created_at:now-900000},verify:{seconds,quality,routeVerified:true,hasVenue:true},now,sameDevice:false,level:10,earnedToday:0,minutesWorkedToday:0,sellerCreatedAt:now-10*86400000,...extra});
}
test('G11FUFU bonus: same-quality NPC +20% eat / +10% ride at q=1 and q=1.25',()=>{
 const values={};
 for(const quality of [1,tables.economy.quality.max])for(const kind of ['eat','ride']){
  const req=request(kind,{quality});
  const npcArgs={...req,rank:req.sellerRank};
  const npc=shiftPay(tables.economy,npcArgs),state={accounts:{A:account(100000),B:account(0)},log:[],rentals:[],receipts:{}};
  const result=settleWithOwnerBonus(tables,state,req);assert.equal(result.ok,true);
  const bonus=rows.find(r=>r.id===kind).realBonus;
  assert.equal(result.payment.sellerGets,Math.floor(npc*(1+bonus)));
  assert.equal(shiftPay(tables.economy,npcArgs),npc);
  values[`${kind}:${quality}`]={npc,customer:result.payment.sellerGets};
 }
 console.log('G11 premium values '+JSON.stringify(values));
});
test('G11FUFU ride bonus just under dailyCap stays within floor(shiftPay*1.1)',()=>{
 const cap=dailyCap(tables.economy,10*86400000);
 for(const earnedToday of [cap-1,Math.floor(cap*.9),Math.floor(cap/2)]){
  const req=request('ride',{earnedToday}),pay=shiftPay(tables.economy,{...req,rank:req.sellerRank});
  const state={accounts:{A:account(100000),B:account(0)},log:[],rentals:[],receipts:{}};
  const result=settleWithOwnerBonus(tables,state,req);assert.equal(result.ok,true);
  assert.ok(result.payment.sellerGets<=Math.floor(pay*1.1),`earned ${earnedToday}`);
  assert.ok(result.payment.sellerGets>=Math.min(pay,Math.floor(pay*1.1)));
 }
});
test('G11 property: 2000 seeded sequences, up to 40 steps, at least 3 VN days, P1-P5 with same-quality NPC and capped ride bounds',()=>{
 const seed=20261105,rng=seededRandom(seed),maxRatio=Object.fromEntries(rows.map(r=>[r.id,0])),start=performance.now();
 let settlements=0,replays=0,collects=0;
 const audit=createStepAudit();
 const proofFixtures=deepFreeze({buyer:account(tables.economy.walletCap),log:[],rentals:[],receipts:{}});
 const pureCases=deepFreeze(Object.fromEntries(rows.map(row=>[row.id,[['A',0,row.buyerMin,.8],['C',tables.economy.walletCap,row.buyerMax,1.2]]])));
 const proofCases=deepFreeze(Object.fromEntries(rows.map(row=>[row.id,[['proof_a',row.buyerMin,.8],['proof_c',row.buyerMax,1.2]]])));
 function clone(value){audit.copied();return structuredClone(value);}
 for(let sequence=0;sequence<2000;sequence++){
  try{
   let state={accounts:Object.fromEntries(['A','B','C'].map(id=>[id,account(sequence%13===0?0:sequence%17===0?tables.economy.walletCap:Math.floor(rng()*tables.economy.walletCap))])),log:[],rentals:[],receipts:{}};
   for(const a of Object.values(state.accounts)){a.shopLevel=1+Math.floor(rng()*4);a.shops=[{place:['cart','stall','front'][Math.floor(rng()*3)],open:true}];a.fleet=rng()<.5?[]:[{kind:tables.fleet.rows[Math.floor(rng()*tables.fleet.rows.length)].id,npcDriver:true}];}
   deepFreeze(state);
   const wages={},minutes={},credits={},pairs={},bounds={A:0,B:0,C:0},paid={A:0,B:0,C:0};
   for(let step=0;step<(sequence%50===0?40:24);step++){
    audit.begin(sequence,step);
    const now=epoch+Math.floor(step/8)*86400000+(step%8)*120000,day=vnDay(now),row=rows[(step+sequence)%rows.length],kind=row.id;
    const buyer=['A','B','C'][step%3],seller=['A','B','C'][(step%3+1+(step%2))%3],key=seller+day,jobKey=key+jobs[kind];
    const earnedToday=sequence%5===0?dailyCap(tables.economy,10*86400000):(wages[key]||0),minutesWorkedToday=(minutes[jobKey]||0)+(sequence%7===0?240:0);
    const quality=.5+rng()*1.5,seconds=Math.floor(rng()*901),sameDevice=rng()<.2,routeVerified=rng()<.8;
    const quote=Math.floor(row.buyerMin+rng()*(row.buyerMax-row.buyerMin+1)),priceFactor=.8+rng()*.4;
    const order={id:`s${sequence}_${step}`,buyer_id:buyer,seller_id:seller,kind,job_id:jobs[kind],quoted_price:quote,price_factor:priceFactor,created_at:now-Math.floor(rng()*901000)};
    const verify={seconds,quality,routeVerified,hasVenue:rng()<.5,modifiers:[rng()*.2],afkMs:rng()<.02?300000:0};
    const req=settleRequest({tables,order,verify,now,sameDevice,level:1+Math.floor(rng()*10),earnedToday,minutesWorkedToday,sellerCreatedAt:now-10*86400000});
    capture('request',{sequence,step,request:req});
    const cap=passiveCap(tables,state.accounts[seller],day),room=Math.max(0,Math.min(cap-(state.accounts[seller].earnedPassive[day]||0),cap-state.accounts[seller].till));
    // P1 fixes seller evidence and counted; neither customer identity, funds nor price sets wages.
    const common={...req,realCustomer:true,allowed:true,sameDevice:false,routeVerified:true,remainingPassive:room,tillRoom:room};
    const fixed=servicePay(tables.economy,kind,common).sellerGets;
    for(const [otherBuyer,buyerWallet,quotedPrice,factor] of pureCases[kind]){
     assert.equal(servicePay(tables.economy,kind,{...common,buyer:otherBuyer,buyerWallet,quotedPrice,priceFactor:factor}).sellerGets,fixed);
    }
    // Also exercise the persisted transition with different successful buyers:
    // isolate pair/lease history so counted and every seller input stay fixed.
    if(step<6){
     let reference;
     for(const [customer,price,factor] of proofCases[kind]){
      const proofState=Object.freeze({accounts:Object.freeze({[customer]:proofFixtures.buyer,[seller]:shareFrozen(state.accounts[seller])}),log:proofFixtures.log,rentals:proofFixtures.rentals,receipts:proofFixtures.receipts});
      const proofReq=settleRequest({tables,order:{...order,buyer_id:customer,quoted_price:price,price_factor:factor},verify,now,sameDevice:false,level:10,earnedToday,minutesWorkedToday,sellerCreatedAt:now-10*86400000});
      const proof=checkedSettlement(settleWithOwnerBonus,tables,proofState,proofReq);
      capture('proof',{sequence,step,request:proofReq,input:proofState,result:proof});
      const observable=proof.ok?{sellerGets:proof.payment.sellerGets,counted:proof.payment.counted}:{code:proof.code};
      if(reference)assert.deepEqual(observable,reference,'P1 transition independent of customer/quote');reference=observable;
     }
    }
    const before=state,r=checkedSettlement(settleWithOwnerBonus,tables,state,req);
    assert.strictEqual(state,before,'NX160: input identity');
    capture('settle',{sequence,step,request:req,input:state,result:r});
    if(!r.ok){assert.deepEqual(state,before);assert.ok(['insufficient_funds','wallet_full','rental_active'].includes(r.code),r.code);audit.end();continue;}
    settlements++;const p=r.payment;
    const npc=shiftPay(tables.economy,{...req,rank:req.sellerRank});
    let bound=kind==='fleet_rental'?row.tillPayment:Math.floor(npc*(1+row.realBonus));
    if(kind==='ride'&&earnedToday>=req.dailyCap)bound=npc;
    if(row.intoTill)bound=Math.min(bound,room);
    assert.ok(p.sellerGets<=bound,`P2 ${kind}: ${p.sellerGets}>${bound}`);
    if(npc>0&&kind!=='fleet_rental')maxRatio[kind]=Math.max(maxRatio[kind],p.sellerGets/npc);
    if(kind==='fleet_rental')maxRatio[kind]=Math.max(maxRatio[kind],p.sellerGets/row.tillPayment);
    if(p.counted&&earnedToday>=req.dailyCap&&['ride','repair','photo','tour'].includes(kind))assert.equal(p.sellerGets,npc);
    if(sameDevice){assert.equal(p.sellerGets,0);assert.equal(p.buyerEffect,true);}
    assert.equal(p.buyerEffect,true);
    paid[seller]+=p.sellerGets;bounds[seller]+=bound;wages[key]=(wages[key]||0)+p.sellerGets-p.intoTill;
    if(p.counted)minutes[jobKey]=(minutes[jobKey]||0)+req.seconds/60;
    credits[key]=(credits[key]||0)+p.intoTill;assert.ok(credits[key]<=cap);
    state=r.state;
    for(const [id,a] of Object.entries(state.accounts)){const accountCap=passiveCap(tables,a,day);assert.ok(a.wallet>=0&&a.wallet<=tables.economy.walletCap);assert.ok(a.till<=accountCap);assert.ok((a.earnedPassive[day]||0)<=accountCap);}
    const pairKey=[buyer,seller,kind,day].join(':');if(p.counted)pairs[pairKey]=(pairs[pairKey]||0)+1;assert.ok((pairs[pairKey]||0)<=SERVICE_PAIR_CAPS[kind]);
    for(const id of ['A','B','C'])assert.ok(state.rentals.filter(x=>x.buyer===id&&x.from<=now&&now<x.until).length<=1);
    if(rng()<.25){const old=state,again=checkedSettlement(settleWithOwnerBonus,tables,state,{...req,now:now+1000});assert.strictEqual(state,old,'NX160: replay input identity');assert.equal(again.replayed,true);assert.deepEqual(again.payment,p);assert.deepEqual(again.state,old);replays++;capture('replay',{sequence,step,request:{...req,now:now+1000},input:state,result:again});}
    let collectAttempted=false;
    if(rng()<.2){collectAttempted=true;capture('collect-before',{sequence,step,request:req,state});state=writableCollectState(state,seller,clone);const a=state.accounts[seller],earned=a.earnedPassive[day]||0,oldRoom=Math.max(0,cap-earned);if(a.wallet+a.till<=tables.economy.walletCap){a.wallet+=a.till;a.till=0;collects++;assert.equal(a.earnedPassive[day]||0,earned);assert.ok(Math.max(0,Math.min(cap-earned,cap-a.till))<=oldRoom);}deepFreeze(state);capture('collect-after',{sequence,step,request:req,state});}
    audit.end(collectAttempted);
   }
   assert.ok(paid.A+paid.B<=bounds.A+bounds.B,'P5 collusion bound');
  }catch(e){e.message+=` (seed=${seed}, sequence=${sequence})`;throw e;}
 }
 const copyCounts=audit.finish();
 const runtimeMs=Math.round(performance.now()-start);assert.ok(runtimeMs<90000,`runtime ${runtimeMs}`);
 console.log('G11 property metrics '+JSON.stringify({seed,sequences:2000,stepsPerSequence:'24 or 40',minVnDays:3,maxVnDays:5,settlements,replays,collects,runtimeMs,maxSellerToNpcRatio:maxRatio}));
 console.log('NX160 property copies '+JSON.stringify(copyCounts));
});


test('NX160: fixture reuse preserves exact settlements and isolated state',()=>{
 const oracle=deepFreeze(JSON.parse(readFileSync(new URL('./fixtures/nx160/settlements.json',import.meta.url),'utf8')));
 assert.equal(oracle.seed,20261105);
 assert.deepEqual(new Set(oracle.cases.filter(c=>c.result.ok).map(c=>c.request.kind)),new Set(rows.map(r=>r.id)));
 for(const entry of oracle.cases){
  const input=entry.input,retained=input;
  const result=checkedSettlement(settleWithOwnerBonus,tables,input,entry.request);
  assert.strictEqual(input,retained);
  assert.deepEqual(result,entry.result,'NX160: exact recorded request/payment/state/receipt');
  if(!result.ok){assert.deepEqual(input,entry.input);continue;}
  assertFixtureIsolation(input,result.state);
  const old=result.state,again=checkedSettlement(settleWithOwnerBonus,tables,old,{...entry.request,now:entry.request.now+1000});
  assert.equal(again.replayed,true);
  assert.deepEqual(again.payment,result.payment);
  assert.deepEqual(again.state,old,'NX160: replay returns the same structure');
  let copies=0;
  function clone(value){copies++;return structuredClone(value);}
  const collected=writableCollectState(old,entry.request.seller,clone),a=collected.accounts[entry.request.seller],day=vnDay(entry.request.now),earned=a.earnedPassive[day]||0;
  if(a.wallet+a.till<=tables.economy.walletCap){a.wallet+=a.till;a.till=0;}
  deepFreeze(collected);
  assertDeepFrozen(collected);
  assertFixtureIsolation(old,collected);
  assert.notStrictEqual(collected.accounts[entry.request.seller],old.accounts[entry.request.seller]);
  assert.equal(a.earnedPassive[day]||0,earned,'NX160: collect retains earned');
  assertCloneBudget(copies,true,entry.sequence,entry.step);
  assert.deepEqual(result,entry.result,'NX160: collect leaves the prior settlement isolated');
 }

 const input=deepFreeze({accounts:{A:account(100000),B:account(0)},log:[],rentals:[],receipts:{}}),req=request('eat');
 // Use the production error boundary too: a forbidden mutation must not hide as invalid_input.
 const mutating=ruleFunction((_tables,state)=>{state.accounts.A.wallet--;return {ok:true};});
 assert.throws(()=>checkedSettlement(mutating,tables,input,req),/invalid_input/);
 const shallow=()=>Object.freeze({ok:true,state:Object.freeze({accounts:{A:account(0)}}),payment:Object.freeze({})});
 assert.throws(()=>checkedSettlement(shallow,tables,input,req),/mutable nested fixture/);

 const child={},symbol=Symbol('nested'),parent=Object.freeze({child,alias:child});
 child.parent=parent;
 child[symbol]={value:1};
 Object.defineProperty(child,'hidden',{value:{value:2},enumerable:false});
 assert.throws(()=>assertDeepFrozen(parent),/mutable nested fixture/);
 assert.throws(()=>shareFrozen(parent),/mutable nested fixture/);
 deepFreeze(parent);
 assertDeepFrozen(parent);
 assert.equal(Object.isFrozen(child[symbol]),true);
 assert.equal(Object.isFrozen(child.hidden),true);
 assert.strictEqual(shareFrozen(parent),parent);
 let current=deepFreeze({value:1});
 const accessor=Object.freeze({get child(){return current;}});
 assertDeepFrozen(accessor);
 current={value:2};
 assert.throws(()=>assertDeepFrozen(accessor),/mutable nested fixture/);

 const unsafe=Object.freeze({accounts:{A:account(1)}});
 assert.throws(()=>writableCollectState(unsafe,'A',()=>assert.fail('NX160: unsafe fixture reached copy')),/mutable nested fixture/);
 const shared={wallet:1},left={account:shared},right={account:shared};
 assert.throws(()=>assertFixtureIsolation(left,right),/mutable nested fixture/);
 deepFreeze(shared);
 assertFixtureIsolation(left,right);
 assert.throws(()=>assertCloneBudget(1,false,0,0),/only collect needs a writable copy/);
 const omitted=createStepAudit(1);
 assert.throws(()=>omitted.begin(0,1),/exact step order/);
 const reordered=createStepAudit(1);
 reordered.begin(0,0);reordered.end();
 assert.throws(()=>reordered.begin(0,2),/exact step order/);
 assert.throws(()=>reordered.finish(),/no omitted steps/);
 console.log('NX160 controls '+JSON.stringify({inputMutation:true,shallowFrozenOutput:true,sharedMutableFixture:true,collectIsolation:true,cyclesAliasesHiddenKeys:true,omittedReorderedSteps:true,copyBudget:true,exactSettlementCases:oracle.cases.length}));
});
