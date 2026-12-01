import {test} from 'node:test';
import assert from 'node:assert/strict';
import {simulate,buildReport,fishSales,stallSales,COSTS} from '../tools/econ/sim.mjs';
import {QUAN_DAILY_CAP,DISHES} from '../js/shared/quan.js';
import {FISH_DAILY_CAP} from '../js/shared/life2.js';

test('14-day scenarios conserve money and share one daily time budget',()=>{
  const report=buildReport();
  assert.equal(report.scenarios.length,12);
  for(const s of [...report.scenarios,...report.sensitivity,...report.comparison]){
    assert.equal(s.rows.length,14);
    for(const r of s.rows){
      assert.equal(r.source-r.sink,r.wallet);
      assert.equal(r.netChange,r.job+r.fish+r.quan+r.quest+r.freeRefund+r.paidRefund-r.operating-r.purchases-r.spinCost);
      assert.ok(r.wallet>=0);
      assert.equal(r.jobMinutes+r.sideMinutes+r.unallocatedMinutes,r.minutes);
      assert.ok(r.fish<=FISH_DAILY_CAP);
      assert.ok(r.quan<=s.quanCap);
    }
  }
  assert.deepEqual(report,buildReport());
});
test('D1 wage/catalog pace remains 160 job minutes and vehicle days 1/4/7',()=>{
  const s=simulate({mode:'d1',days:21,spend:true,paidSpins:1});
  // Spending lane adds chair/stock, so compare direct saving lane for canonical D1 targets.
  const saving=simulate({mode:'d1',days:21});
  assert.equal(saving.milestones.outfit.jobMinutes,160);
  assert.deepEqual([0,1,2].map(i=>saving.milestones['vehicle'+i].day),[1,4,7]);
  assert.ok(s.milestones.bought_vehicle3.day>=14&&s.milestones.bought_vehicle3.day<=21);
  assert.deepEqual(COSTS.vehicles,[400000,1300000,2800000,8900000]);
  const mixed=simulate();
  assert.deepEqual([0,1,2].map(i=>mixed.milestones['vehicle'+i].day),[1,4,7]);
  assert.equal(mixed.milestones.outfit.jobMinutes,150);
  const spending=simulate({spend:true,paidSpins:1,days:21});
  assert.equal(spending.milestones.bought_vehicle3.day,21);
});
test('repeatable side sources stay bounded for every dish; paid spins always destroy money',()=>{
  assert.equal(QUAN_DAILY_CAP+FISH_DAILY_CAP,30000);
  for(const minutes of [0,1,30,240,1440]){
    assert.ok(fishSales({minutes}).gross<=FISH_DAILY_CAP);
    for(const dish of DISHES)assert.ok(stallSales({minutes,dish}).gross<=QUAN_DAILY_CAP);
  }
  const report=buildReport();
  assert.ok(report.stress.uncappedFish.gross>FISH_DAILY_CAP*10);
  assert.ok(report.stress.uncappedQuan.gross>QUAN_DAILY_CAP*10);
  assert.ok(report.stress.paidSpinNetLoss[0]>0);
  for(const seed of [1,25,891]){
    const s=simulate({seed,spend:true,paidSpins:10});
    for(const r of s.rows)assert.ok(r.paidRefund<=r.spinCost);
  }
});
