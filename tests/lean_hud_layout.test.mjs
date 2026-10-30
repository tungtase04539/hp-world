import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const file=process.env.LEAN_PC_SNAPSHOT;
test('real Chrome PC layout follows the approved lean geometry at three viewports, day/night', {skip:!file&&'Run lean_hud_compare.mjs --pc-only; set LEAN_PC_SNAPSHOT'},()=>{
  const report=JSON.parse(fs.readFileSync(file,'utf8'));
  assert.equal(report.baseline,'a4824d3ae53180a0688bb73e2857a1d890eeda48');assert.equal(report.pc.length,3);
  assert.deepEqual(report.pc.map(p=>p.viewport.width),[1280,1920,1366]);
  for(const pair of report.pc){
    for(const theme of ['day','night']){
      const l=pair.after[theme];assert.deepEqual([l['#phoneLauncher'].x,l['#phoneLauncher'].y,l['#phoneLauncher'].w],[24,24,44]);
      assert.deepEqual([l['#hud-map'].w,l['#hud-map'].h],[144,144]);assert.equal(l['#hud-objective'].y,76);
      assert.equal(l['.u3-pc-quickbar'].display,'none');
    }
    for(const s of pair.after.states)if(s.state!=='moving-fade'){
      assert.equal(s.count,{walking:4,driving:5,dialogue:1}[s.state]);
      if(s.state==='dialogue')assert.deepEqual(s.exposed,[],'no visible HUD descendants outside the panel');
    }
    assert.deepEqual(pair.after.errors,[]);assert.deepEqual(pair.before.errors,[]);
  }
  assert.equal(report.touchLaptop.kind,'pc');assert.equal(report.touchLaptop.afterTouch,true);assert.equal(report.touchLaptop.afterKeyboard,false);assert.equal(report.touchLaptop.secondTouch,true);assert.equal(report.touchLaptop.afterPhoneKey,false);assert.equal(report.touchLaptop.afterMouse,false);
});
