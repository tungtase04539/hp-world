import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {levelAt} from '../../../tools/econ/talent/model.mjs';
const fixture=JSON.parse(fs.readFileSync(new URL('../../../phaseD/talent/impl/BAL/fixtures.json',import.meta.url),'utf8'));
test('BAL fixture snapshots retain v1 bounds, UUIDs and model-only provenance',()=>{
  assert.equal(fixture.testOnly,true);assert.equal(fixture.catalogVersion,'talent-1');
  for(const key of ['accountId','instanceId'])assert.match(fixture[key],/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
  for(const s of Object.values(fixture.snapshots)) {
    assert.equal(s.apiVersion,1);assert.equal(s.catalogVersion,'talent-1');
    assert.equal(s.level,levelAt(s.xp));assert.equal(s.earnedPoints,s.level);
    assert.ok(s.spentPoints<=s.earnedPoints && s.daily.xp<=720);
    for(const n of s.nodes)assert.match(n,/^(trade|drive|craft|social|river|heritage|sport|arts)\.t[1-5]$/);
    if(s.respec)assert.equal(s.respec.readyAt-s.respec.requestedAt,168*3600000);
  }
  assert.equal(fixture.roster.length,4);
});
