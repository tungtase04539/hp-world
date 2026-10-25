import test from 'node:test';
import assert from 'node:assert/strict';
import {createGroupTalentAdapter} from '../../../server/src/game/talent/group/talents.js';
const fact={accountId:'00000000-0000-4000-8000-000000000001',instanceId:'00000000-0000-4000-8000-000000000002',sourceId:'completion:fixture',category:'group',kind:'mission',fromMs:0,toMs:120000,activeSeconds:120,bonusPct:25,evidence:{service:'talent_group',entityId:'fixture'}};
test('GROUP adapter observes base before bonus in the same q, not a second time fact',async()=>{
  const q={},calls=[],adapter=createGroupTalentAdapter({observe:async(tx,f)=>{assert.equal(tx,q);calls.push(f);return {xpDelta:f.kind==='group_bonus'?2:10};}});
  assert.deepEqual(await adapter.observeGroup(q,fact),{xpDelta:12});
  assert.equal(calls[0].sourceId,fact.sourceId);assert.equal(calls[0].kind,'mission');assert.equal(calls[1].kind,'group_bonus');assert.equal(calls[1].category,'group_bonus');assert.notEqual(calls[0].sourceId,calls[1].sourceId);assert.ok(!Object.hasOwn(calls[0],'bonusPct'));
});
test('GROUP adapter does not pay AFK gaps; requires trusted intervals when elapsed differs',async()=>{
  const q={},calls=[],split={...fact,toMs:180000};
  const adapter=createGroupTalentAdapter({intervals:async(tx)=>{assert.equal(tx,q);return [{fromMs:0,toMs:60000},{fromMs:120000,toMs:180000}];},observe:async(_,f)=>{calls.push(f);return {xpDelta:0};}});
  await adapter.observeGroup(q,split);assert.equal(calls.length,4);assert.equal(new Set(calls.map(f=>f.sourceId)).size,4);assert.ok(calls.every(f=>f.activeSeconds===60));
  await assert.rejects(createGroupTalentAdapter({observe:async()=>({xpDelta:0})}).observeGroup(q,split),/service_unavailable/);
});
test('GROUP adapter delegates current catalog modifiers and emits no bonus for practice',async()=>{
  const calls=[],adapter=createGroupTalentAdapter({effects:async(s,c)=>{assert.equal(c.catalogVersion,'talent-1');return {modifiers:{'sport.shuttle_window_pct':25}};},observe:async(_,f)=>{calls.push(f);return {xpDelta:0};}});
  assert.deepEqual(await adapter.modifiers({}, {catalogVersion:'talent-1'}, {discipline:'shuttle'}),{'sport.shuttle_window_pct':25});
  await adapter.observeGroup({}, {...fact,bonusPct:0});assert.equal(calls.length,1);
  await assert.rejects(adapter.observeGroup({}, {...fact,bonusPct:101}),/bad_payload/);
});
