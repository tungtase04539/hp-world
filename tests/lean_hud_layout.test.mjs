import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const file=process.env.LEAN_PC_SNAPSHOT;
test('real Chrome computed PC layout is identical to a4824d3a, day/night at both wide viewports', {skip:!file && 'Run tools/qa/lean_hud_compare.mjs, then set LEAN_PC_SNAPSHOT to compare.json'}, () => {
  const report=JSON.parse(fs.readFileSync(file,'utf8'));
  assert.equal(report.baseline,'a4824d3ae53180a0688bb73e2857a1d890eeda48');
  assert.equal(report.pc.length,2);
  for(const pair of report.pc){
    assert.ok(pair.viewport.width>=1280);
    assert.deepEqual(pair.before,pair.after,'desktop computed layout at '+pair.viewport.width);
    for(const theme of ['day','night']){
      assert.ok(Object.keys(pair.before[theme]).length>=14);
      assert.deepEqual(pair.before.errors,[]);assert.deepEqual(pair.after.errors,[]);
    }
  }
});
