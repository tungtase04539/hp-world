import test from 'node:test';
import assert from 'node:assert/strict';
import * as api from '../../js/shared/v2/index.js';
import { settleService, rentalAvailable } from '../../js/shared/v2/services.js';
import { queueSim } from '../../tools/economy_sim_v2.mjs';
import { loadTables } from './harness.mjs';
const t=loadTables(), start=api.V2_CLOCK_EPOCH_MS;

test('S1 nested schemas reject missing required fields at every depth and invalid ranges',()=>{
  let checked=0;
  for(const [name,table] of Object.entries(t)) {
    assert.equal(api.validateRuleTable(name,table),true,name);
    const check=(s,v,path=[])=>{
      if(s.anyOf){const branch=s.anyOf.find(x=>x.type&&v!==null);if(branch)check(branch,v,path);return;}
      if(s.type==='object'&&s.properties)for(const key of s.required) {
        const bad=structuredClone(table);let target=bad;for(const p of path)target=target[p];delete target[key];
        assert.equal(api.validateRuleTable(name,bad).ok,false,`${name}.${[...path,key].join('.')}`);checked++;
      }
      if(v&&typeof v==='object')for(const [key,item]of Object.entries(v)) {
        const child=s.properties?.[key]||s.items||s.values;
        if(child)check(child,item,[...path,key]);
      }
    };
    check(api.RULE_TABLE_SCHEMAS[name],table);
  }
  assert.ok(checked>500);
  for(const [name,path,value]of [['needs',['sleepFullSeconds'],0],['economy',['rates','chu'],-1],['economy',['quality','max'],Infinity],['shops',['limits','front'],1.5],['jobs',['rows',0,'shiftWindows',0,'start'],24]]){
    const bad=structuredClone(t[name]);let target=bad;for(const p of path.slice(0,-1))target=target[p];target[path.at(-1)]=value;
    assert.equal(api.validateRuleTable(name,bad).ok,false);
  }
  assert.equal(api.validateRuleTable('economy',null).ok,false);
});

const account=()=>({wallet:1000000,till:0,earnedPassive:{},shopLevel:4,shops:[{place:'front',open:true}],fleet:[{kind:'car',npcDriver:true}]});
const state=()=>({accounts:{a:account(),b:account(),c:account()},log:[],rentals:[],receipts:{}});
const request=(requestId,now=start,seller='b',kind='fleet_rental')=>({requestId,buyer:'a',seller,kind,now,sameDevice:false,sellerRank:'chu',seconds:kind==='fleet_rental'?86400:3600,quality:1,quotedPrice:25000,dailyCap:1500000,routeVerified:true});
test('rental lease excludes another seller across VN midnight; receipt and payment are one transition',()=>{
  const now=Date.UTC(2026,10,2,16,59),r=request('r1',now),initial=state();
  const first=settleService(t,initial,r);assert.equal(first.ok,true);assert.equal(initial.accounts.a.wallet,1000000);
  assert.equal(first.state.accounts.a.wallet,975000);assert.equal(first.state.accounts.b.till,15000);
  assert.deepEqual(settleService(t,first.state,r).state,first.state);
  const replayState=structuredClone(first.state),replay=settleService(t,replayState,{...r,now:now+86400000});
  assert.equal(replay.replayed,true);assert.deepEqual(replay.state,first.state);assert.equal(Object.isFrozen(replayState),false);
  assert.equal(settleService(t,first.state,{...r,quotedPrice:26000}).code,'idempotency_conflict');
  assert.equal(settleService(t,first.state,request('r2',now+120000,'c')).code,'rental_active');
  assert.equal(rentalAvailable(first.state.rentals,'a',now+86400000-1),false);
  assert.equal(settleService(t,first.state,request('r3',now+86400000,'c')).ok,true);
  const broke=state();broke.accounts.a.wallet=1;
  assert.equal(settleService(t,broke,r).code,'insufficient_funds');assert.deepEqual(broke.receipts,{});assert.deepEqual(broke.rentals,[]);
  const malformed=structuredClone(t);delete malformed.economy.services.find(s=>s.id==='fleet_rental').buyerMin;
  assert.equal(settleService(malformed,state(),r).code,'invalid_service_payment');
});
test('collecting repeatedly never resets passive day budget and same-device still delivers effect',()=>{
  let s=state();const day=api.vnDay(start);s.accounts.b.earnedPassive[day]=325000;
  for(let i=0;i<4;i++) {
    const result=settleService(t,s,request(`eat${i}`,start+i,'b','eat'));assert.equal(result.ok,true);
    s=structuredClone(result.state);assert.ok(s.accounts.b.earnedPassive[day]<=330000);
    s.accounts.b.wallet+=s.accounts.b.till;s.accounts.b.till=0;
  }
  assert.equal(s.accounts.b.earnedPassive[day],330000);
  const p=settleService(t,state(),{...request('same',start,'b','eat'),sameDevice:true});
  assert.equal(p.payment.sellerGets,0);assert.equal(p.payment.buyerEffect,true);
});
test('insolvent rental downgrades without debt; malformed ownership state rejected by additive preflight',()=>{
  const quote=wallet=>api.livingFallback(t.houses,{wallet,houseId:'apartment',playedDays:4,minutes:10,shopCost:80000});
  assert.deepEqual(quote(20000),{wallet:5000,houseId:'room',hold:'rent',housePaid:15000,shopPaid:0,shopOpen:false,downgraded:true});
  assert.equal(quote(0).houseId,'ward_bed');assert.equal(quote(0).wallet,0);
  let s=api.createOwnershipState(t,{accounts:{a:{wallet:10}}});assert.equal(api.validateOwnershipState(s),true);
  for(const bad of [-1,NaN,Infinity,'1']){s=structuredClone(s);s.accounts.a.wallet=bad;assert.equal(api.validateOwnershipState(s).code,'invalid_account');}
  s=api.createOwnershipState(t,{accounts:{a:{wallet:10}}});s=structuredClone(s);s.accounts.a.storage={};assert.equal(api.validateOwnershipState(s).ok,false);
});
test('compact queue simulation matches real reducers on an identical reduced trace',()=>{
  const tables=structuredClone(t);tables.shops.counts.frontsByZone={k1:1,k2:1};Object.assign(tables.shops.simulation,{queuePlayers:8,queueDays:70,acceptance:.5,absenceProbability14Days:{it:1,vua:1,cham:1}});
  const trace=[];queueSim(tables,{it:{front:{eligibilityDay:1}},vua:{front:{eligibilityDay:1}},cham:{front:{eligibilityDay:1}}},77,{observe:x=>trace.push(x)});
  let s=api.createOwnershipState(tables,{lots:[...['k1','k2'].map(zone=>({id:`lot.${zone}.sim_0`,kind:'front',zone})),...Array.from({length:8},(_,i)=>({id:`lot.k1.cart_${i}`,kind:'cart',zone:'k1'}))],accounts:Object.fromEntries(Array.from({length:8},(_,i)=>[`p${i}`,{wallet:1000000,rank:'tho_ca',deviceId:`device${i}`}]))});
  const next=r=>{assert.equal(r.ok,true,JSON.stringify(r));s=r.state;};
  for(let i=0;i<8;i++)next(api.claimLot(s,`lot.k1.cart_${i}`,`p${i}`,'buy',300000,start));
  const seen=new Set();
  for(const snapshot of trace){const now=start+snapshot.day*86400000;for(const a of snapshot.actions){seen.add(a.kind);
    if(a.kind==='join')next(api.queueJoin(s,a.account,a.zone,now));
    if(a.kind==='offer')next(api.queueOffer(s,a.lot,now));
    if(a.kind==='release')next(api.releaseLot(s,a.lot,a.account,now));
    if(a.kind==='accept'||a.kind==='decline')next(api.queueRespond(s,a.account,a.lot,{accept:a.kind==='accept',now,hold:'rent'}));
  }
    for(const [zone,q]of Object.entries(snapshot.queues))assert.deepEqual((s.queues[zone]||[]).map(e=>e.accountId),q);
    for(const l of snapshot.lots){assert.equal(s.lots[l.id].holder,l.holder);const offer=s.offers[l.id];assert.equal(offer?.accountId??null,l.offer?.accountId??null);if(offer)assert.equal(offer.expiresAt,start+l.offer.expiresDay*86400000);}
  }
  assert.deepEqual([...seen].sort(),['accept','decline','join','offer','release']);
});
