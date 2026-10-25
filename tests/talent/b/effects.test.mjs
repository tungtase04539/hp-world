import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {nodesB,stringsB,applyB,artsPatternsB} from '../../../js/shared/talent/branches-b.js';
import {parametersB,reelDeadlineB,pauseTourB,replayAllowedB,createEffectsB} from '../../../server/src/game/talent/effects-b.js';
const full = {nodes:nodesB.map(n=>n.id)};
test('20 unique v1 nodes: costs, gates, chain and bilingual namespace',()=>{
 assert.equal(nodesB.length,20); assert.equal(new Set(full.nodes).size,20);
 for (const b of ['river','heritage','sport','arts']) {
  const ns=nodesB.filter(n=>n.branchId===b);
  assert.deepEqual(ns.map(n=>n.cost),[1,2,2,2,3]);
  assert.deepEqual(ns.map(n=>n.minLevel),[1,3,5,8,10]);
  assert.deepEqual(ns.map(n=>n.milestone),['talent.trial.chosen','story.2.3.claimed','story.3.3.claimed','story.4.3.claimed','story.6.3.claimed']);
  for (const n of ns) { assert.deepEqual(n.requires,n.tier===1?[]:[`${b}.t${n.tier-1}`]); assert.ok(stringsB.vi[`talent.node.${n.id}.name`]); assert.ok(n.description.en); }
  assert.equal(ns[4].roleId,b);
 }
});
test('scope and percentages stay visible to rankFor, even at low allocation',()=>{
 assert.equal(applyB({nodes:['sport.t2'],context:{discipline:'shuttle',ranked:true}}).modifiers['sport.shuttle_window_pct'],25);
 assert.deepEqual(applyB({nodes:full.nodes,context:{activity:'road'}}).modifiers,{});
 assert.equal(applyB({nodes:full.nodes}).capabilities['role.river'],'river');
 assert.equal(applyB({nodes:['sport.t1'],context:{discipline:'relay'}}).modifiers['sport.rhythm_window_pct'],20);
 assert.equal(applyB({nodes:['arts.t3'],context:{discipline:'performance'}}).modifiers['arts.pose_count'],5);
 assert.equal(applyB({nodes:['heritage.t2'],context:{discipline:'clue_hunt'}}).modifiers['heritage.clue_zoom_pct'],25);
});
test('v1 fixture is isolated, has all scenarios and consistent earned levels',()=>{
 const f=JSON.parse(fs.readFileSync(new URL('../../../phaseD/talent/impl/B/fixture-v1.json',import.meta.url)));
 assert.equal(f.testOnly,true);assert.equal(f.catalogVersion,'talent-1');
 assert.match(f.accountId,/^[a-f0-9-]{36}$/);
 for(const s of Object.values(f.snapshots)) {
  assert.equal(s.apiVersion,1);assert.equal(s.earnedPoints,s.level);
  assert.ok(s.spentPoints<=s.earnedPoints);assert.ok(s.revision>=0);
 }
 assert.equal(f.roster.length,4);assert.equal(f.serviceAbsent.code,'service_unavailable');
 assert.equal(f.snapshots.daily719.daily.xp,719);
 assert.equal(f.snapshots.midnight.serverNow-f.snapshots.zero.serverNow,1000);
 assert.equal(f.snapshots.respecPending.respec.readyAt-f.snapshots.respecPending.respec.requestedAt,168*3600000);
 const manifest=JSON.parse(fs.readFileSync(new URL('../../../phaseD/talent/impl/B/manifest.json',import.meta.url)));
 assert.equal(manifest.apiVersion,1);
 for(const file of [...manifest.pagesFiles,...manifest.dockerFiles]) assert.ok(!file.includes('fixture'));
});
test('actual LIFE2 baseline 2800 -> 3500; repeated calculation never stacks',()=>{
 const cast={biteAt:1790000000000,baselineExpiresAt:1790000002800};
 assert.equal(reelDeadlineB(full,cast),cast.biteAt+3500);
 assert.equal(reelDeadlineB(full,cast),cast.biteAt+3500);
 assert.equal(reelDeadlineB({nodes:[]},cast),cast.baselineExpiresAt);
 assert.equal(parametersB(full,{activity:'untangle'},{untangleSeconds:10}).values.untangleSeconds,8);
 assert.equal(parametersB(full,{activity:'rowing'},{driftForce:4}).values.driftForce,3);
});
test('sports budgets per player, no clock remains null, no per-move increment',()=>{
 for(const [base,expected] of [[180000,216000],[300000,360000],[null,null]]) {
  assert.equal(parametersB(full,{discipline:'chess'},{clockMs:base}).values.clockMs,expected);
  assert.equal(parametersB({nodes:[]},{discipline:'chess'},{clockMs:base}).values.clockMs,base);
 }
 assert.equal(parametersB(full,{discipline:'rhythm'},{rhythmWindowMs:180}).values.rhythmWindowMs,216);
 assert.equal(parametersB(full,{discipline:'shuttle'},{shuttleWindowMs:240}).values.shuttleWindowMs,300);
 assert.equal(replayAllowedB({state:'active',endedAt:1}),false);
 assert.equal(replayAllowedB({state:'completed',endedAt:1}),true);
});
test('tour checkpoint and single persisted pause leave rank deadline alone across midnight/reconnect',()=>{
 assert.equal(parametersB(full,{activity:'tour'},{checkpointWindowMs:40000}).values.checkpointWindowMs,50000);
 const midnight=Date.parse('2026-10-26T00:00:00+07:00');
 const state={state:'active',tourDeadline:midnight+10000,rankDeadline:midnight+5000};
 const paused=pauseTourB(full,state,midnight-5000);
 assert.equal(paused.tourDeadline,midnight+70000); assert.equal(paused.rankDeadline,midnight+5000);
 assert.throws(()=>pauseTourB(full,JSON.parse(JSON.stringify(paused)),midnight+1000),/not_eligible/);
});
test('arts timing, pose, transition and no financial effects',()=>{
 assert.equal(parametersB(full,{activity:'performance'},{beatWindowMs:160,transitionSeconds:10}).values.beatWindowMs,200);
 assert.equal(parametersB(full,{activity:'performance'},{}).values.transitionSeconds,8);
 assert.equal(parametersB(full,{activity:'photo'},{}).values.poseCount,5);
 assert.ok(nodesB.every(n=>n.effects.every(e=>! /money|price|xp|cap/.test(e.key))));
 assert.equal(artsPatternsB.length,4);
 assert.equal(new Set(artsPatternsB.map(p=>p.beats.join(','))).size,4);
 assert.ok(artsPatternsB.every(p=>Object.isFrozen(p.beats)&&p.beats.every(n=>Number.isInteger(n)&&n>=0&&n<8)));
});
test('missing adapter is 503; q preserved; one-use remains trusted LIFE2 responsibility',async()=>{
 await assert.rejects(createEffectsB().timing({},{}),{code:'service_unavailable',status:503});
 const q={}, seen=new Set();
 const service=createEffectsB({reel:async(tx,input)=>{assert.equal(tx,q); if(seen.has(input.castId)) throw Error('cast_missing');seen.add(input.castId);return {caught:true};}});
 const input={snapshot:full,cast:{biteAt:1000,baselineExpiresAt:3800},castId:'test-cast'};
 assert.deepEqual(await service.reel(q,input),{caught:true});
 await assert.rejects(service.reel(q,input),/cast_missing/);
});
