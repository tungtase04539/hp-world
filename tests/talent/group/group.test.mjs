import test from 'node:test';
import assert from 'node:assert/strict';
import {createGroupModule,missionDefinitions,disciplineDefinitions,snapshotRoster,validate} from '../../../server/src/game/talent/group/index.js';
import {rankFor,competitionRules,partyRank} from '../../../js/talent/group/rank.js';
import {fixtureV1,groupHarness} from '../../../phaseD/talent/impl/GROUP/fixtures.mjs';
import {validStepEvidence} from '../../../server/src/game/talent/group/evidence.js';
async function start(h,def,count=4,practice=true) {
  const mod=createGroupModule(h.deps),ids=def.roles.slice(0,count).map(r=>h.add(r));
  let s=await h.tx(q=>mod.create(q,ids[0],{missionId:def.id,ranked:false}));
  for(let i=1;i<ids.length;i++)await h.tx(q=>mod.join(q,ids[i],{instanceId:s.id,roleId:def.roles[i]}));
  await h.tx(q=>mod.action(q,ids[0],{instanceId:s.id,actionId:'assign',payload:{memberId:ids[0],optionId:def.roles[0]}}));
  for(const id of ids)s=await h.tx(q=>mod.action(q,id,{instanceId:s.id,actionId:'ready',payload:practice&&count<4&&id===ids[0]?{optionId:'practice'}:{}}));
  return {mod,ids,s};
}
async function steps(h,{mod,ids,s},def) {
  for(const step of def.steps) {
    const effectiveRole=h.data.instances[s.id].stepRoles[step.id];
    const id=h.data.instances[s.id].members.find(m=>m.roleId===effectiveRole)?.accountId??ids[0];
    await h.tx(q=>mod.action(q,id,{instanceId:s.id,actionId:step.kind==='checkpoint'?'checkpoint':'perform',payload:{stepId:step.id,...(step.kind==='photo'?{photoId:`photo:${id}`}:{})}}));
  }
}
test('catalog and fixture v1 are namespaced and complete',()=>{
  assert.equal(missionDefinitions.length,4);assert.equal(disciplineDefinitions.length,13);
  assert.equal(fixtureV1.testOnly,true);
  assert.equal(fixtureV1.craft.spentPoints,10);assert.equal(fixtureV1.dual.spentPoints,20);assert.equal(fixtureV1.unspent.spentPoints,0);
  for(const d of missionDefinitions){assert.equal(new Set(d.roles).size,4);assert.ok(d.durationMs>=720000&&d.durationMs<=1200000);for(const s of d.steps)assert.ok(s.id.startsWith(`mission.${d.id}.step.`));}
});
test('earned points, strict power thresholds, relevant apex and season floor',()=>{
  for(const [earnedPoints,rank] of [[0,'rookie'],[5,'rookie'],[6,'skilled'],[13,'skilled'],[14,'expert'],[20,'expert']])assert.equal(rankFor({earnedPoints,discipline:'chess'}),rank);
  for(const [pct,rank] of [[10,'rookie'],[10.1,'skilled'],[20,'skilled'],[20.1,'expert'],[25,'expert']])assert.equal(rankFor({earnedPoints:3,discipline:'shuttle',modifiers:{'sport.shuttle_window_pct':pct}}),rank);
  assert.equal(rankFor({earnedPoints:0,discipline:'chess',rankFloor:'expert'}),'expert');
  assert.equal(rankFor({earnedPoints:0,discipline:'chess',modifiers:{'role.craft':true}}),'rookie');
  assert.equal(rankFor({earnedPoints:0,discipline:'cooking',modifiers:{'craft.batch_size':5}}),'expert');
  assert.equal(rankFor({earnedPoints:0,discipline:'photo',modifiers:{'arts.pose_count':5}}),'expert');
  assert.equal(partyRank([{rank:'rookie'},{rank:'expert'}]),'expert');
});
test('competition rules preserve authority, clocks, no cash or street speed',()=>{
  for(const longChess of [false,true])assert.equal(competitionRules({discipline:'chess',longChess,modifiers:{'sport.clock_pct':20}}).clockSeconds,longChess?360:216);
  assert.equal(competitionRules({discipline:'chess'}).hints,false);
  for(const d of disciplineDefinitions){const r=competitionRules({discipline:d.id});assert.equal(r.cashPrize,0);assert.equal(r.streetSpeedMultiplier,1);assert.equal(r.serverTiming,true);}
});
for(const def of missionDefinitions)for(const count of [1,2,3,4])test(`${def.id}: ${count} humans, fixture authority steps and completion intent`,async()=>{
  const h=groupHarness(),ctx=await start(h,def,count);assert.equal(ctx.s.state,'active');
  await assert.rejects(h.tx(q=>ctx.mod.action(q,ctx.ids[0],{instanceId:ctx.s.id,actionId:'finish'})),/not_eligible/);
  await steps(h,ctx,def);h.advance(def.durationMs);
  const done=await h.tx(q=>ctx.mod.action(q,ctx.ids[0],{instanceId:ctx.s.id,actionId:'finish'}));
  assert.equal(done.state,'completed');assert.equal(h.data.observed.length,count);
  for(const fact of h.data.observed)assert.equal(fact.bonusPct,count===4?100:0);
  assert.equal(h.data.awards.length,count===4?4:0);
  for(const a of h.data.awards){assert.equal(a.merit,12);assert.equal(a.points,6);}
  await assert.rejects(h.tx(q=>ctx.mod.action(q,ctx.ids[0],{instanceId:ctx.s.id,actionId:'finish'})),/active_session/);
  assert.ok(h.data.reservations.every(r=>r.consumed));
});
test('no forged payload/duplicate role/one human with two apexes',async()=>{
  assert.throws(()=>validate({actionId:'perform',payload:{completed:true}}),/bad_payload/);
  assert.throws(()=>validate({actionId:'perform',payload:{timestamp:1}}),/bad_payload/);
  const h=groupHarness(),d=missionDefinitions[0],{mod,ids,s}=await start(h,d,2);
  await assert.rejects(h.tx(q=>mod.join(q,h.add('craft'),{instanceId:s.id,roleId:'craft'})),/active_session/);
  h.data.snapshots[ids[0]]=structuredClone(fixtureV1.dual);
  await assert.rejects(h.tx(q=>mod.action(q,ids[0],{instanceId:s.id,actionId:'assign',payload:{memberId:ids[0],optionId:'craft'}})),/not_eligible/);
  assert.equal(h.data.instances[s.id].roster.members.length,2);
});
test('transaction rollback on missing adapters prevents consume and rewards',async()=>{
  const h=groupHarness(),d=missionDefinitions[0],ctx=await start(h,d);await steps(h,ctx,d);h.advance(d.durationMs);
  delete h.deps.talents.observeGroup;
  await assert.rejects(h.tx(q=>ctx.mod.action(q,ctx.ids[0],{instanceId:ctx.s.id,actionId:'finish'})),/service_unavailable/);
  assert.equal(h.data.awards.length,0);assert.equal(h.data.reservations[0].consumed,true);assert.equal(h.data.instances[ctx.s.id].state,'active');
  await assert.rejects(createGroupModule().create(h.q,ctx.ids[0],{missionId:'dinner'}),/service_unavailable/);
});
test('wrong role, stale STATE, invalid photo rejected without advancing',async()=>{
  const h=groupHarness(),d=missionDefinitions[1],ctx=await start(h,d);
  await assert.rejects(h.tx(q=>ctx.mod.action(q,ctx.ids[1],{instanceId:ctx.s.id,actionId:'checkpoint',payload:{stepId:d.steps[0].id}})),/not_eligible/);
  h.deps.positions.accepted=async()=>({at:0});
  await assert.rejects(h.tx(q=>ctx.mod.action(q,ctx.ids[0],{instanceId:ctx.s.id,actionId:'checkpoint',payload:{stepId:d.steps[0].id}})),/not_eligible/);
  assert.equal(h.data.instances[ctx.s.id].steps.length,0);
});
test('leaving waits 60 seconds, then practice removes group bonus',async()=>{
  const h=groupHarness(),ctx=await start(h,missionDefinitions[0]);
  await h.tx(q=>ctx.mod.leave(q,ctx.ids[1],{instanceId:ctx.s.id}));
  h.advance(59999);await h.tx(q=>ctx.mod.maintenance(q,{instanceId:ctx.s.id}));assert.equal(h.data.instances[ctx.s.id].practice,false);
  h.advance(1);await h.tx(q=>ctx.mod.maintenance(q,{instanceId:ctx.s.id}));assert.equal(h.data.instances[ctx.s.id].practice,true);assert.equal(h.data.active[ctx.ids[1]],undefined);
});
test('change club invalidates merit; snapshot remains frozen on respec',async()=>{
  const h=groupHarness(),d=missionDefinitions[0],ctx=await start(h,d);
  const frozen=structuredClone(h.data.instances[ctx.s.id].roster);
  h.data.snapshots[ctx.ids[0]].nodes=[];h.data.memberships[ctx.ids[0]]={id:'other',joinedAt:0};
  await steps(h,ctx,d);h.advance(d.durationMs);await h.tx(q=>ctx.mod.action(q,ctx.ids[0],{instanceId:ctx.s.id,actionId:'finish'}));
  assert.deepEqual(h.data.instances[ctx.s.id].roster,frozen);assert.equal(h.data.awards.length,3);
});
test('snapshot rejects duplicates; CORE compatible validate accepts full command',async()=>{
  const h=groupHarness(),id=h.add('trade');
  await assert.rejects(snapshotRoster(h.q,{members:[{accountId:id},{accountId:id}]},h.deps),/bad_payload/);
  assert.equal(createGroupModule(h.deps).validate(h.q,id,{kind:'group_action',actionId:'ready',payload:{}}),true);
});
test('same-bracket replacement accepted once; other joins and repeat leave rejected',async()=>{
  const h=groupHarness(),ctx=await start(h,missionDefinitions[0]);
  await h.tx(q=>ctx.mod.leave(q,ctx.ids[1],{instanceId:ctx.s.id}));
  const until=h.data.instances[ctx.s.id].replacementUntil;
  await assert.rejects(h.tx(q=>ctx.mod.leave(q,ctx.ids[1],{instanceId:ctx.s.id})),/active_session/);
  assert.equal(h.data.instances[ctx.s.id].replacementUntil,until);
  const newId=h.add('drive');
  const replaced=await h.tx(q=>ctx.mod.join(q,newId,{instanceId:ctx.s.id,roleId:'drive'}));
  assert.equal(replaced.members.length,4);assert.equal(replaced.replacementUntil,null);assert.equal(replaced.fullRoles,false);
  assert.equal(h.data.instances[ctx.s.id].members.find(m=>m.accountId===newId).clubAtStart,null);
  assert.ok(!Object.hasOwn(replaced.members[0],'clubAtStart'));assert.ok(!Object.hasOwn(replaced,'roster'));
  assert.equal(h.data.active[ctx.ids[1]],undefined);
  await assert.rejects(h.tx(q=>ctx.mod.join(q,h.add('drive'),{instanceId:ctx.s.id,roleId:'drive'})),/active_session/);
});
test('replacement bracket cannot lower the frozen roster',async()=>{
  const h=groupHarness(),ctx=await start(h,missionDefinitions[0]);
  await h.tx(q=>ctx.mod.leave(q,ctx.ids[1],{instanceId:ctx.s.id}));
  const id=h.add('drive',5);h.data.snapshots[id].nodes=['drive.t1','drive.t2','drive.t3'];h.data.snapshots[id].spentPoints=5;
  await assert.rejects(h.tx(q=>ctx.mod.join(q,id,{instanceId:ctx.s.id,roleId:'drive'})),/not_eligible/);
  assert.equal(h.data.instances[ctx.s.id].members.length,4);
});
test('Google/age/play-limit and block eligibility fail closed',async()=>{
  const h=groupHarness(),id=h.add('trade'),mod=createGroupModule(h.deps);
  h.deps.policy.canPlay=async()=>({allowed:false,ranked:false});
  await assert.rejects(h.tx(q=>mod.create(q,id,{missionId:'dinner'})),/not_eligible/);
  h.deps.policy.canPlay=async()=>({allowed:true,ranked:false});
  await assert.rejects(h.tx(q=>mod.create(q,id,{missionId:'dinner',ranked:true})),/not_eligible/);
  const s=await h.tx(q=>mod.create(q,id,{missionId:'dinner'}));
  h.deps.policy.canJoin=async()=>false;
  await assert.rejects(h.tx(q=>mod.join(q,h.add('drive'),{instanceId:s.id,roleId:'drive'})),/not_eligible/);
  assert.equal(h.data.instances[s.id].members.length,1);
});
test('a member cannot fill duplicate roles even before activation or claim another human',async()=>{
  const h=groupHarness(),a=h.add('trade'),b=h.add('trade'),mod=createGroupModule(h.deps);
  const s=await h.tx(q=>mod.create(q,a,{missionId:'dinner'}));
  await h.tx(q=>mod.action(q,a,{instanceId:s.id,actionId:'assign',payload:{memberId:a,optionId:'trade'}}));
  h.data.snapshots[a]=structuredClone(fixtureV1.dual);
  await assert.rejects(h.tx(q=>mod.join(q,b,{instanceId:s.id,roleId:'trade'})),/not_eligible/);
  await assert.rejects(h.tx(q=>mod.join(q,a,{instanceId:s.id,roleId:'craft'})),/active_session/);
  await assert.rejects(h.tx(q=>mod.action(q,a,{instanceId:s.id,actionId:'assign',payload:{memberId:b,optionId:'trade'}})),/bad_payload/);
  const c=h.add('craft');h.data.snapshots[c].nodes=['craft.t1','craft.t2'];
  await assert.rejects(h.tx(q=>mod.join(q,c,{instanceId:s.id,roleId:'craft'})),/not_eligible/);
});
test('foreign photos and replayed step sources cannot complete a mission',async()=>{
  const h=groupHarness(),def=missionDefinitions[1],ctx=await start(h,def);
  for(const step of def.steps.slice(0,3)){const id=ctx.ids[def.roles.indexOf(step.roleId)];await h.tx(q=>ctx.mod.action(q,id,{instanceId:ctx.s.id,actionId:step.kind==='checkpoint'?'checkpoint':'perform',payload:{stepId:step.id}}));}
  await assert.rejects(h.tx(q=>ctx.mod.action(q,ctx.ids[3],{instanceId:ctx.s.id,actionId:'perform',payload:{stepId:def.steps[3].id,photoId:`photo:${ctx.ids[0]}`}})),/not_eligible/);
  assert.equal(h.data.instances[ctx.s.id].steps.length,3);
  h.deps.authority.step=async()=>({verified:true,sourceId:h.data.instances[ctx.s.id].steps[0].sourceId});
  await assert.rejects(h.tx(q=>ctx.mod.action(q,ctx.ids[3],{instanceId:ctx.s.id,actionId:'perform',payload:{stepId:def.steps[3].id,photoId:`photo:${ctx.ids[3]}`}})),/not_eligible/);
});
test('terminal finish at VN midnight retains source intervals and canonical completion claim',async()=>{
  const h=groupHarness(),d=missionDefinitions[0],ctx=await start(h,d);await steps(h,ctx,d);
  h.setTime(Date.parse('2026-10-25T17:02:00Z'));
  await h.tx(q=>ctx.mod.action(q,ctx.ids[0],{instanceId:ctx.s.id,actionId:'finish'}));
  for(const fact of h.data.observed){assert.ok(fact.fromMs<Date.parse('2026-10-25T17:00:00Z'));assert.ok(fact.toMs>Date.parse('2026-10-25T17:00:00Z'));assert.equal(fact.sourceId,`completion:${ctx.s.id}:${fact.accountId}`);}
  const before=h.data.observed.length;
  await assert.rejects(h.tx(q=>ctx.mod.action(q,ctx.ids[0],{instanceId:ctx.s.id,actionId:'finish'})),/active_session/);
  assert.equal(h.data.observed.length,before); // Actual receipt retry/daily accounting belong to CORE integration.
});
for(const def of missionDefinitions)for(const count of [2,3])test(`${def.id}: ordinary ${count}-human variant has base merit and the group/guild XP bonus`,async()=>{
  const h=groupHarness(),ctx=await start(h,def,count,false);
  assert.equal(ctx.s.practice,false);assert.equal(ctx.s.variant,count===2?'small':'trio');
  await steps(h,ctx,def);h.advance(def.durationMs);
  await h.tx(q=>ctx.mod.action(q,ctx.ids[0],{instanceId:ctx.s.id,actionId:'finish'}));
  assert.equal(h.data.awards.length,count);for(const award of h.data.awards){assert.equal(award.merit,10);assert.equal(award.points,5);}
  for(const fact of h.data.observed)assert.equal(fact.bonusPct,count===2?45:60);
});
test('checkpoint water/walk separation, speed and epoch are checked beyond a positive service ACK',()=>{
  const step=missionDefinitions[1].steps[0],position={epoch:5,room:null};
  const good={verified:true,kind:'checkpoint',completedCount:1,routeVerified:true,mode:'water',epoch:5,room:null,speedMps:2,maxSpeedMps:4};
  assert.equal(validStepEvidence(step,good,position),true);
  for(const change of [{mode:'walk'},{speedMps:5},{epoch:4},{room:'other'},{routeVerified:false},{completedCount:0}])assert.equal(validStepEvidence(step,{...good,...change},position),false);
});
test('craft consume failure rolls back stage and reservation; successful retry consumes once',async()=>{
  const h=groupHarness(),d=missionDefinitions[0],ctx=await start(h,d);
  for(const step of d.steps.slice(0,2)){const id=ctx.ids[d.roles.indexOf(step.roleId)];await h.tx(q=>ctx.mod.action(q,id,{instanceId:ctx.s.id,actionId:step.kind==='checkpoint'?'checkpoint':'perform',payload:{stepId:step.id}}));}
  assert.equal(h.data.reservations[0].consumed,false);
  const consume=h.deps.inventory.consume;h.deps.inventory.consume=async()=>{throw Error('inventory unavailable');};
  await assert.rejects(h.tx(q=>ctx.mod.action(q,ctx.ids[2],{instanceId:ctx.s.id,actionId:'perform',payload:{stepId:d.steps[2].id}})),/inventory unavailable/);
  assert.equal(h.data.instances[ctx.s.id].steps.length,2);assert.equal(h.data.reservations[0].consumed,false);
  h.deps.inventory.consume=consume;
  await h.tx(q=>ctx.mod.action(q,ctx.ids[2],{instanceId:ctx.s.id,actionId:'perform',payload:{stepId:d.steps[2].id}}));
  assert.equal(h.data.reservations[0].consumed,true);
});
test('account erasure releases peers and only unconsumed reservations',async()=>{
  const h=groupHarness(),d=missionDefinitions[0],ctx=await start(h,d);
  await h.tx(q=>ctx.mod.action(q,ctx.ids[0],{instanceId:ctx.s.id,actionId:'perform',payload:{stepId:d.steps[0].id}}));
  await h.tx(q=>ctx.mod.erase(q,ctx.ids[1]));
  assert.equal(h.data.instances[ctx.s.id],undefined);assert.deepEqual(h.data.active,{});assert.equal(h.data.reservations[0].released,true);assert.equal(h.data.reservations[0].consumed,false);
});
test('last human leaves before craft: timeout cancels without consuming inventory',async()=>{
  const h=groupHarness(),d=missionDefinitions[0],ctx=await start(h,d,1);
  await h.tx(q=>ctx.mod.action(q,ctx.ids[0],{instanceId:ctx.s.id,actionId:'perform',payload:{stepId:d.steps[0].id}}));
  await h.tx(q=>ctx.mod.leave(q,ctx.ids[0],{instanceId:ctx.s.id}));h.advance(60000);
  await h.tx(q=>ctx.mod.maintenance(q,{instanceId:ctx.s.id}));
  assert.equal(h.data.instances[ctx.s.id].state,'cancelled');assert.equal(h.data.reservations[0].released,true);assert.equal(h.data.reservations[0].consumed,false);
});
test('two departures keep the deadline pending until both replacements consent',async()=>{
  const h=groupHarness(),ctx=await start(h,missionDefinitions[0]);
  for(const id of ctx.ids.slice(1,3))await h.tx(q=>ctx.mod.leave(q,id,{instanceId:ctx.s.id}));
  const first=h.add('drive');
  await h.tx(q=>ctx.mod.join(q,first,{instanceId:ctx.s.id,roleId:'drive'}));
  assert.ok(h.data.instances[ctx.s.id].replacementUntil);
  const second=h.add('craft');
  await h.tx(q=>ctx.mod.join(q,second,{instanceId:ctx.s.id,roleId:'craft'}));
  assert.equal(h.data.instances[ctx.s.id].replacementUntil,null);
  assert.equal(h.data.instances[ctx.s.id].members.length,4);
});
test('owner choosing full keeps two ready people forming until four distinct roles consent',async()=>{
  const h=groupHarness(),mod=createGroupModule(h.deps),def=missionDefinitions[0];
  const ids=def.roles.map(r=>h.add(r));let s=await h.tx(q=>mod.create(q,ids[0],{missionId:def.id}));
  await h.tx(q=>mod.action(q,ids[0],{instanceId:s.id,actionId:'assign',payload:{memberId:ids[0],optionId:'trade'}}));
  await h.tx(q=>mod.join(q,ids[1],{instanceId:s.id,roleId:'drive'}));
  await h.tx(q=>mod.action(q,ids[0],{instanceId:s.id,actionId:'ready',payload:{optionId:'full'}}));
  s=await h.tx(q=>mod.action(q,ids[1],{instanceId:s.id,actionId:'ready'}));assert.equal(s.state,'forming');
  for(const i of [2,3]){await h.tx(q=>mod.join(q,ids[i],{instanceId:s.id,roleId:def.roles[i]}));s=await h.tx(q=>mod.action(q,ids[i],{instanceId:s.id,actionId:'ready'}));}
  assert.equal(s.state,'active');assert.equal(s.fullRoles,true);
});
test('lost accepted STATE starts the same 60-second window without a leave intent',async()=>{
  const h=groupHarness(),ctx=await start(h,missionDefinitions[0]),accepted=h.deps.positions.accepted;
  h.deps.positions.accepted=(q,id)=>id===ctx.ids[1]?null:accepted(q,id);
  await h.tx(q=>ctx.mod.maintenance(q,{instanceId:ctx.s.id}));
  const state=h.data.instances[ctx.s.id];assert.ok(state.members.find(m=>m.accountId===ctx.ids[1]).leftAt);assert.ok(state.replacementUntil);assert.equal(state.practice,false);
  h.advance(60000);await h.tx(q=>ctx.mod.maintenance(q,{instanceId:ctx.s.id}));
  assert.equal(h.data.instances[ctx.s.id].practice,true);assert.equal(h.data.active[ctx.ids[1]],undefined);
});
