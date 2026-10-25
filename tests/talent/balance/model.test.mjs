import test from 'node:test';
import assert from 'node:assert/strict';
import {branches,stages,simulateTalent,buildMatrix,xpFor,levelAt,baselineDue} from '../../../tools/econ/talent/model.mjs';
import {auditLedger,auditTime,auditAccountCaps,runIntegration} from '../../../tools/econ/talent/audit.mjs';
import {jobWage} from '../../../js/shared/jobs3.js';

test('24 scenarios × allocation policies × saving/spending reconcile independent ledger/time',()=>{
  for(const minutes of [30,120,240])for(const role of branches)for(const stage of stages)for(const spend of [false,true]) {
    const run=simulateTalent({minutes,role,stage,spend,tutorial:true,respec:true});
    auditLedger({closing:run.totals.wallet,entries:run.ledger});
    for(const row of run.rows) {
      auditTime({budgetMinutes:minutes,schedule:row.schedule});
      assert.ok(row.dailyXP<=720 && row.spentPoints<=row.level && row.level<=20);
      assert.equal(row.sources-row.sinks,row.wallet);
    }
    auditAccountCaps(run.ledger.map(e=>({...e,accountId:'balance-account',vnDay:String(e.day)})));
  }
});
test('non-economic talents never increase money in matched neutral schedules',()=>{
  for(const minutes of [30,120,240])for(const role of branches)for(const spend of [false,true]) {
    const base=simulateTalent({minutes,role,stage:'zero',spend,tutorial:true});
    for(const stage of stages) {
      const r=simulateTalent({minutes,role,stage,spend,tutorial:true});
      // Non-wage activities reduce paid time; no talent mints bonus wages.
      assert.ok(r.ledger.filter(e=>e.source==='job_wage').reduce((n,e)=>n+e.amount,0)<=
        base.ledger.filter(e=>e.source==='job_wage').reduce((n,e)=>n+e.amount,0));
    }
  }
});
test('tutorial 60m and story 180m are never charged twice or squeezed into 30m',()=>{
  for(const minutes of [30,120,240]) {
    const r=simulateTalent({minutes,tutorial:true});
    const sum=kind=>r.rows.flatMap(x=>x.schedule).filter(x=>x.kind===kind).reduce((n,x)=>n+x.to-x.from,0);
    assert.equal(sum('tutorial'),60);assert.equal(sum('story'),180);
    assert.equal(r.ledger.filter(e=>e.modelSource==='tutorial_verified').length,1);
    assert.equal(r.ledger.find(e=>e.modelSource==='tutorial_verified').day,minutes===30?2:1);
    assert.equal(r.ledger.filter(e=>e.source==='quest').length,18);
  }
  assert.equal(simulateTalent().ledger.filter(e=>e.modelSource==='tutorial_verified').length,0);
});
test('respec charged at request, waiting 168h; spending decisions rerun',()=>{
  const r=simulateTalent({respec:true,spend:true,stage:'entry',tutorial:true});
  assert.deepEqual(r.ledger.filter(e=>e.source==='talent_respec').map(e=>[e.day,e.amount]),[[2,30000]]);
  assert.equal(r.milestones.respec_ready,9);
  assert.equal(simulateTalent({respec:true,stage:'zero'}).ledger.filter(e=>e.source==='talent_respec').length,0);
});
test('tour/boat 10/20 minutes replace work, four meal ingredients debit',()=>{
  for(const role of ['river','heritage','craft'])for(const roleMinutes of [10,20]) {
    const r=simulateTalent({minutes:240,role,roleMinutes,stage:'peak'});
    const active=r.rows.filter(row=>row.roleMinutes>0);assert.ok(active.length>0);
    assert.ok(active.every(row=>row.roleMinutes===roleMinutes));
    if(role==='craft')assert.equal(r.ledger.filter(e=>e.modelSource==='talent_role:meal_ingredients').length,active.length);
  }
});
test('XP thresholds, group cap and D1 150/240 minute reductions remain real',()=>{
  assert.equal(xpFor(120),600);assert.equal(xpFor(240),720);assert.equal(xpFor(1440,true),720);
  assert.equal(levelAt(1900),10);assert.equal(levelAt(5800),20);
  assert.deepEqual([149,150,239,240].map(minutesWorked=>jobWage({base:10000,minutesWorked})),[10000,7000,7000,4000]);
  assert.equal(baselineDue({distanceM:100}),60000);
  assert.ok(Math.abs(baselineDue({distanceM:1760})-100000)<1e-6);
});
test('audit rejects duplicated sources, overlapping time and shared-account cap splitting',()=>{
  assert.throws(()=>auditLedger({closing:2,entries:[{sourceId:'a',amount:1,kind:'source'},{sourceId:'a',amount:1,kind:'source'}]}),/invalid_ledger/);
  assert.throws(()=>auditTime({budgetMinutes:30,schedule:[{from:0,to:20},{from:10,to:30}]}),/overlap/);
  assert.throws(()=>auditAccountCaps([1,2].map(stallId=>({source:'quan',kind:'source',amount:10000,accountId:'a',vnDay:'2026-10-26',stallId}))),/account_cap/);
  assert.throws(()=>auditAccountCaps(['quan_npc','quan_sale'].map(source=>({source,kind:'source',amount:10000,accountId:'a',vnDay:'2026-10-26'}))),/account_cap/);
});
test('seed sensitivity reproducible; matrix names median as scenario statistic',()=>{
  const a=buildMatrix(),b=buildMatrix();assert.deepEqual(a,b);
  assert.equal(a.scenarios.length,24);assert.equal(a.sensitivity.length,108);
  assert.equal(a.integrationAccepted,false);
});
test('missing adapter fails closed and fixture success cannot certify integration',async()=>{
  assert.equal((await runIntegration()).code,'service_unavailable');
  assert.equal((await runIntegration({runCase:async()=>({ok:true,testOnly:true,evidence:'fixture'})})).ok,false);
});
test('all eight roles retain free shipper fallback with zero wallet, no tutorial or quest grant',()=>{
  for(const role of branches) {
    const r=simulateTalent({minutes:30,role,openingWallet:0,includeStory:false});
    const first=r.ledger.find(e=>e.kind==='source'&&e.amount>0);
    assert.equal(first.source,'job_wage');
    assert.ok(r.rows.every(row=>row.wallet>=0));
    assert.ok(!r.ledger.some(e=>e.source==='quest'||e.modelSource==='tutorial_verified'));
  }
});
