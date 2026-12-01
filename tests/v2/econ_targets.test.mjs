import test from 'node:test';
import assert from 'node:assert/strict';
import { runSim } from '../../tools/economy_sim_v2.mjs';
import * as e from '../../js/shared/v2/econ.js';
import * as needs from '../../js/shared/v2/needs.js';
import { servicePay, pairAllowed } from '../../js/shared/v2/services.js';
import { jobWage } from '../../js/shared/jobs3.js';
import { groupBonusPct } from '../../js/shared/talent/core.js';
import { loadTables, seededRandom } from './harness.mjs';
const t=loadTables(),table=t.economy,base={rank:'chu',seconds:3600,quality:1,dailyCap:1500000};
test('all model gates, deterministic replay, rate mutation trips pacing gate',()=>{
  const a=runSim(t),b=runSim(t);assert.deepEqual(a,b);
  for(const g of a.gates)assert.equal(g.status,'PASS',JSON.stringify(g));
  const changed=structuredClone(t);for(const rank of Object.keys(changed.economy.rates))changed.economy.rates[rank]*=2;
  assert.equal(runSim(changed).gates.find(g=>g.id==='a').status,'FAIL');
});
test('legacy decay/soft cap/AFK parity grid including exact boundaries',()=>{
  for(const minutesWorked of [0,149.999,150,239.999,240,300])for(const earnedToday of [0,1499999,1500000,3500000])for(const afkMs of [0,299999,300000,999999]){
    assert.equal(e.shiftPay(table,{...base,minutesWorkedToday:minutesWorked,earnedToday,afkMs}),jobWage({base:380000,minutesWorked,earnedToday,dailyCap:1500000,afkMs}));
  }
  assert.equal(e.shiftPay(table,{...base,seconds:240,rank:'hoc_viec'}),13000);
  assert.equal(e.dailyCap(table,72*3600000-1),1500000);assert.equal(e.dailyCap(table,72*3600000),3500000);
  assert.equal(e.ledgerLimit(table,'front_refund'),50000000);assert.equal(e.ledgerLimit(table,'job_pay'),1500000);
});
test('quality/weather clamps and real group multiplier outside modifier cap',()=>{
  assert.equal(e.shiftPay(table,{...base,quality:99}),475000);assert.equal(e.shiftPay(table,{...base,quality:-99}),304000);
  assert.equal(e.shiftPay(table,{...base,modifiers:[.1,.15,.25],groupRealPlayers:4}),Math.floor(380000*1.35*1.12));
  const members=n=>Array.from({length:n},(_,i)=>({accountId:`a${i}`,deviceId:`d${i}`,verified:true}));
  for(let n=1;n<=6;n++)assert.equal(e.groupMoneyBonus(table,members(n),'a0'),[0,0,.08,.1,.12,.12,.12][n]);
  const m=members(4);m[1].deviceId=m[0].deviceId;assert.equal(e.groupMoneyBonus(table,m,'a0'),.1);m[2].npc=true;m[3].verified=false;assert.equal(e.groupMoneyBonus(table,m,'a0'),0);
  assert.equal(e.groupMoneyBonus(table,m,'missing'),0);
  assert.equal(e.talentXpMul(table,{groupBonusPct:100,u18Active:true}),2);
  const g=members(4).map((m,i)=>({...m,clubId:'c',clubJoinedAt:0,roleId:['trade','drive','craft','social'][i]}));
  const pct=groupBonusPct(g,'a0',{fullRoles:true,startedAt:1});assert.equal(pct,100);assert.equal(e.talentXpMul(table,{groupBonusPct:pct,u18Active:true}),2);
});
test('XP boost boundaries, additive origin, no musician owner, no money boost keys',()=>{
  assert.deepEqual(Object.keys(e.u18Boost(table,{playedMinutesToday:0})),['active','jobXpMul','talentXpMul']);
  assert.equal(e.u18Boost(table,{playedMinutesToday:30}).active,false);
  assert.equal(e.jobXp(table,{minutes:1,quality:1,u18Minute:0,originBonus:true}),4);
  assert.equal(e.jobXp(table,{minutes:2,quality:1,u18Minute:29}),6.25);
  for(let level=1;level<=10;level++)assert.notEqual(e.rankOf(level,{hasVenue:true,rankCap:'tho'}),'chu');
  assert.equal(e.rankOf(10,{hasVenue:false}),'tho_ca');assert.equal(e.rankOf(10,{hasVenue:true}),'chu');
});
test('needs never reduce quality or pay; hunger freezes offline and buffs refresh only',()=>{
  for(const stats of [{hunger:0,energy:0},{hunger:29,energy:29},{hunger:100,energy:100}]){
    const effects=needs.effects(stats);assert.deepEqual(Object.keys(effects),['moveMul','canRun','heavyTaskMul']);assert.equal(e.shiftPay(table,{...base,...effects}),e.shiftPay(table,base));
  }
  assert.deepEqual(needs.evaluateNeeds(t.needs,{hunger:80,energy:50},{seconds:99999,online:false}),{hunger:80,energy:50});
  assert.equal(needs.evaluateNeeds(t.needs,{hunger:100,energy:0},{seconds:180,mode:'sleep'}).energy,100);
  assert.equal(needs.effects({hunger:0,energy:0}).canRun,false);
  const a=needs.refreshBuff({},0),b=needs.refreshBuff(a,1000);assert.equal(b.refreshedUntil,a.refreshedUntil+1000);
  assert.equal(needs.buffQuality(t,1.25,b,1001),1.25);assert.equal(needs.buffQuality(t,1,b,1001),1.05);
});
test('10,000 seeded service sequences cannot exceed equivalent NPC work or passive room',()=>{
  const random=seededRandom(19),kinds=table.services.map(r=>r.id),day='2026-11-02';
  for(let seq=0;seq<10000;seq++){
    const log=[];let seller=0,npc=0,remainingPassive=350000,tillRoom=350000;
    for(let n=0;n<8;n++){
      const kind=kinds[Math.floor(random()*kinds.length)],seconds=kind==='fleet_rental'?86400:240+Math.floor(random()*241),sameDevice=random()<.2,quality=.8+random()*.45,rank=['hoc_viec','tho','tho_ca','chu'][Math.floor(random()*4)];
      const allowed=pairAllowed(log,'buyer','seller',kind,day,sameDevice),row=table.services.find(r=>r.id===kind),args={sellerRank:rank,seconds,quality,quotedPrice:row.buyerMin+random()*(row.buyerMax-row.buyerMin),priceFactor:1,realCustomer:true,allowed,sameDevice,routeVerified:true,remainingPassive,tillRoom,minutesWorkedToday:n*6,earnedToday:seller,dailyCap:1500000};
      const p=servicePay(table,kind,args);assert.equal(p.buyerEffect,true);assert.ok(p.buyerPays>=0);assert.ok(p.sellerGets>=0);if(sameDevice)assert.equal(p.sellerGets,0);
      if(p.counted)log.push({buyer:'buyer',seller:'seller',kind,vnDay:day,counted:true});
      seller+=p.sellerGets;remainingPassive-=p.intoTill;tillRoom-=p.intoTill;
      // NPC comparison has the same evidenced quality budget, including the real-customer allowance.
      npc+=e.shiftPay(table,{...args,rank,quality:quality*(1+row.realBonus)});
      assert.ok(seller<=npc,`sequence ${seq}`);assert.ok(remainingPassive>=0);
    }
  }
});
test('invalid economic inputs fail closed without NaN or negative money',()=>{
  for(const x of [NaN,Infinity,null,'1',-1]){
    assert.equal(e.shiftPay(table,{...base,seconds:x}),0);assert.equal(e.jobXp(table,{minutes:x}),0);assert.equal(e.dailyCap(table,x),0);
  }
  assert.equal(e.shiftPay(table,{...base,modifiers:[-.1]}),0);assert.equal(e.shiftPay({},base),0);
  assert.equal(servicePay(table,'bad',{}).ok,false);
});
