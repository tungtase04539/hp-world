import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createTalents} from '../src/game/talent/core.js';
import {instanceStore} from '../src/game/talent/store.js';
import {createGroupModule,missionDefinitions} from '../src/game/talent/group/index.js';
import {createProductionGroupAdapters} from '../src/game/talent/group/production.js';
import {groupStepPlan,verifyGroupFact} from '../src/game/talent/group/authority.js';
import {createGroupTalentAdapter} from '../src/game/talent/group/talents.js';
import {createGroupClubs} from '../src/game/talent/group/clubs.js';
import {nodesA} from '../../js/shared/talent/branches-a.js';
import {nodesB} from '../../js/shared/talent/branches-b.js';
import {waterOk} from '../../js/shared/move.js';
import {MODE} from '../../js/shared/constants.js';

// Positions are explicit accepted-STATE fixtures, not browser/real-control proof.
// Every step result, reservation, receipt and XP interval uses production code.
async function setup(t,missionId='dinner') {
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
  let time=Date.UTC(2026,9,26,10);const now=()=>time;
  const sessions={byAccount:new Map()},production=createProductionGroupAdapters({sessions,now});
  const instances=instanceStore(now),def=missionDefinitions.find(m=>m.id===missionId),ids=[];
  const modules={nodesA,nodesB};
  const core=createTalents({db,now,modules,authority:{verifyFact:verifyGroupFact}});
  const adapter=createGroupTalentAdapter({observe:core.observe,intervals:async(_q,f)=>f.segments});
  const deps={clock:{now},instances,authority:production.authority,inventory:production.inventory,photos:production.photos,
    positions:{accepted:async(_q,id)=>production.world.current(id)},policy:{canPlay:async()=>({allowed:true,ranked:true}),canJoin:async()=>true},
    clubs:createGroupClubs({now}),talents:{snapshot:core.stateInTransaction,modifiers:async()=>({}),lockRank:async()=>{},observeGroup:adapter.observeGroup}};
  modules.group=createGroupModule(deps);
  for(const role of def.roles){const id=(await db.one("INSERT INTO accounts(status,age_band) VALUES('active','18+') RETURNING id")).id;ids.push(id);await core.state(id);await db.query('UPDATE game.talent_accounts SET xp=17200,level=20 WHERE account_id=$1',[id]);
    for(let n=1;n<=3;n++)await db.query('INSERT INTO game.talent_nodes VALUES($1,$2,$3)',[id,`${role}.t${n}`,time]);
    sessions.byAccount.set(id,{id:randomUUID(),accountId:id,state:'active',corrEpoch:0,lastAcceptT:time,entity:{x:0,z:0,mode:MODE.WALK},v:{pending:false}});
    await db.query("INSERT INTO player_quan(account_id,name,zone,x,z,dish_id,ingredients,mode) VALUES($1,'Test stall','cho_sat',-1060,210,'banh_da_cua',8,'cart')",[id]);
  }
  const club=randomUUID();await db.query("INSERT INTO game.clubs(id,name,badge) VALUES($1,'Fixture club','{}')",[club]);
  for(const id of ids){await db.query("INSERT INTO identities(account_id,provider,subject) VALUES($1,'google',$2)",[id,id]);await db.query("INSERT INTO game.club_members(account_id,club_id,role,joined_at) VALUES($1,$2,'member',$3)",[id,club,new Date(time-1000)]);}
  function state(id,p,dt=0){time+=dt;const s=sessions.byAccount.get(id);Object.assign(s.entity,p);s.lastAcceptT=time;production.world.observeState(s);}
  function tick(ms){for(let n=0;n<ms;n+=250){time+=Math.min(250,ms-n);for(const id of ids)state(id,{});}}
  function travel(id,target,mode=MODE.WALK){const start={...sessions.byAccount.get(id).entity},d=Math.hypot(start.x-target.x,start.z-target.z),speed=mode===MODE.BOAT?4:mode===MODE.MOTO?10:3,steps=Math.max(1,Math.ceil(d/speed*4));
    for(let n=1;n<=steps;n++){time+=250;for(const other of ids){if(other===id)state(id,{x:start.x+(target.x-start.x)*n/steps,z:start.z+(target.z-start.z)*n/steps,mode});else state(other,{});}}
  }
  const cmd=async(id,kind,extra={})=>core.command(id,{apiVersion:1,reqId:randomUUID(),expectedRevision:(await core.state(id)).revision,kind,...extra});
  let g=(await cmd(ids[0],'group_create',{missionId,ranked:false})).result;
  for(let i=1;i<4;i++)await cmd(ids[i],'group_join',{instanceId:g.id,roleId:def.roles[i]});
  await cmd(ids[0],'group_action',{instanceId:g.id,actionId:'assign',payload:{memberId:ids[0],optionId:def.roles[0]}});
  for(const id of ids)g=(await cmd(id,'group_action',{instanceId:g.id,actionId:'ready',payload:{}})).result;
  const load=()=>db.tx(q=>instances.load(q,g.id));
  const act=(id,step,payload={})=>cmd(id,'group_action',{instanceId:g.id,actionId:step.kind==='checkpoint'?'checkpoint':'perform',payload:{stepId:step.id,...payload}});
  async function play(step){const s=await load(),plan=groupStepPlan(s,step),id=ids[def.roles.indexOf(step.roleId)];
    // Relocation here is a labelled starting-position fixture; never route proof.
    const anchor=plan.route?.[0]??plan.anchor;state(id,{...anchor,mode:plan.mode==='water'?MODE.BOAT:plan.mode==='road'?MODE.MOTO:MODE.WALK},3000);
    if(step.kind==='inventory')return act(id,step,{optionId:'supplies'});
    if(step.kind==='checkpoint') {await act(id,step,{targetId:plan.route[0].id});for(const target of plan.route.slice(1)){travel(id,target,plan.mode==='water'?MODE.BOAT:plan.mode==='road'?MODE.MOTO:MODE.WALK);await act(id,step,{targetId:target.id,...(plan.answer?{optionId:plan.answer}:{})});}return;}
    if(step.kind==='act'){await act(id,step,{optionId:'begin'});for(const [i,optionId] of plan.options.entries()){if(plan.legs)travel(id,plan.legs[i]);else tick(plan.periodMs);await act(id,step,{optionId,...(plan.legs?{targetId:plan.legs[i].id}:{})});}return;}
    for(const peer of ids)if(peer!==id)state(peer,{...anchor,mode:MODE.WALK});
    const pending=await act(id,step,{optionId:'capture'}),captureId=pending.result.stepProgress.captureId;
    const photoId=randomUUID();await db.tx(async q=>{await q.query("INSERT INTO game.player_photo(id,account_id,image) VALUES($1,$2,'x')",[photoId,id]);const current=await instances.load(q,g.id);current.authorityState=await production.authority.capture(q,{instance:current,accountId:id,captureId,photoId});await instances.save(q,current);});
    await act(id,step,{photoId});
  }
  return {db,now,core,cmd,act,play,load,ids,def,g,instances,sessions,production,state,tick,travel,advance:ms=>time+=ms};
}

for(const missionId of ['dinner','river_guests','street_lights','neighborhood_games'])test(`G5 production/PGlite ${missionId}: all roles/stages, source intervals, durable receipts and one settlement`,async t=>{
  const h=await setup(t,missionId);
  for(const step of h.def.steps)await h.play(step);
  const before=await h.load();assert.equal(before.steps.length,4);
  // Give each human a short real movement chain; stationary waiting earns zero.
  for(const id of h.ids){h.state(id,{mode:MODE.WALK},3000);const p=h.production.world.current(id);h.travel(id,{x:p.x+2,z:p.z});}
  h.tick(Math.max(0,before.startedAt+h.def.durationMs-h.now()));
  const id=h.ids[0],request={apiVersion:1,reqId:randomUUID(),expectedRevision:(await h.core.state(id)).revision,kind:'group_action',instanceId:h.g.id,actionId:'finish',payload:{}};
  const results=await Promise.all([h.core.command(id,request),h.core.command(id,request)]);assert.deepEqual(results[0],results[1]);assert.equal(results[0].result.state,'completed');
  const done=await h.load();assert.equal(done.state,'completed');
  for(const f of done.authorityCompletions){assert.ok(f.activeSeconds>0&&f.activeSeconds<h.def.durationMs/1000);assert.equal(f.activeSeconds,f.segments.reduce((n,s)=>n+(s.toMs-s.fromMs)/1000,0));}
  assert.equal((await h.db.one("SELECT count(*)::int n FROM game.club_ledger WHERE source='talent_group'")).n,8);
  assert.equal((await h.db.one('SELECT count(*)::int n FROM game.talent_receipts WHERE account_id=$1 AND req_id=$2',[id,request.reqId])).n,1);
  assert.equal((await h.db.one('SELECT count(*)::int n FROM game.talent_members WHERE instance_id=$1 AND left_at IS NULL',[h.g.id])).n,0);
  await assert.rejects(h.core.command(id,{...request,payload:{optionId:'spoof'}}),/req_reused/);
  const otherCore=createTalents({db:h.db,now:h.now});assert.deepEqual(await otherCore.command(id,request),results[0]);
  const f=done.authorityCompletions[0],seg=f.segments[0];
  assert.equal(await h.db.tx(q=>verifyGroupFact(q,{...f,...seg,instanceId:done.id,kind:'mission',category:'group',sourceId:'completion:forged'})),false);
  assert.equal((await h.db.one("SELECT count(*)::int n FROM wallet_ledger WHERE source='talent_group'")).n,0);
});

test('G5 production authority: wrong role, forged coordinates, stale/future STATE, pending correction and replay race',async t=>{
  const h=await setup(t),[trade,drive]=h.ids,step=h.def.steps[0],plan=groupStepPlan(await h.load(),step);
  h.state(trade,plan.anchor);await assert.rejects(h.act(drive,step),/not_eligible/);
  const call=(position)=>h.db.tx(q=>h.production.authority.step(q,{instance:h._s,step,accountId:trade,payload:{stepId:step.id},position,receivedAt:h.now()}));
  h._s=await h.load();await assert.rejects(call({...h.production.world.current(trade),x:99999}),/not_eligible/);
  h.sessions.byAccount.get(trade).lastAcceptT=h.now()+1;await assert.rejects(h.act(trade,step),/not_eligible/);h.state(trade,{});
  h.sessions.byAccount.get(trade).v.pending=true;await assert.rejects(h.act(trade,step),/not_eligible/);h.sessions.byAccount.get(trade).v.pending=false;
  h.advance(2501);await assert.rejects(h.act(trade,step),/not_eligible/);h.state(trade,{});
  const request={apiVersion:1,reqId:randomUUID(),expectedRevision:(await h.core.state(trade)).revision,kind:'group_action',instanceId:h.g.id,actionId:'perform',payload:{stepId:step.id}};
  const race=await Promise.all([h.core.command(trade,request),h.core.command(trade,request)]);assert.deepEqual(race[0],race[1]);assert.equal((await h.load()).steps.length,1);
  assert.equal((await h.db.one('SELECT ingredients FROM player_quan WHERE account_id=$1',[trade])).ingredients,4);
  await assert.rejects(h.act(trade,step),/not_eligible/);
});

test('G5 production routes: destination spoof, skipped checkpoint, wrong mode, correction epoch and disconnect invalidate travel',async t=>{
  const h=await setup(t,'river_guests'),step=h.def.steps[0],id=h.ids[0],plan=groupStepPlan(await h.load(),step);
  for(const p of plan.route)assert.ok(waterOk(p.x,p.z));
  h.state(id,{...plan.route[0],mode:MODE.WALK});await assert.rejects(h.act(id,step,{targetId:plan.route[0].id}),/not_eligible/);
  h.state(id,{mode:MODE.BOAT});await h.act(id,step,{targetId:plan.route[0].id});
  h.state(id,plan.route[1],10000);await assert.rejects(h.act(id,step,{targetId:plan.route[1].id}),/not_eligible/);
  h.state(id,plan.route[0],3000);h.sessions.byAccount.get(id).corrEpoch++;h.state(id,{});await h.act(id,step,{targetId:plan.route[0].id});
  h.travel(id,plan.route[1],MODE.BOAT);h.sessions.byAccount.get(id).corrEpoch++;h.state(id,{});await assert.rejects(h.act(id,step,{targetId:plan.route[1].id}),/not_eligible/);
  h.sessions.byAccount.get(id).state='detached';await assert.rejects(h.act(id,step,{targetId:plan.route[1].id}),/not_eligible/);
});

test('G5 production timing: quantity/option spoof, early/late cue, rollback and epoch reset',async t=>{
  const h=await setup(t,'street_lights');await h.play(h.def.steps[0]);const step=h.def.steps[1],id=h.ids[1],plan=groupStepPlan(await h.load(),step);
  h.state(id,plan.anchor,3000);await h.act(id,step,{optionId:'begin'});
  await assert.rejects(h.act(id,step,{optionId:plan.options[0]}),/not_eligible/);
  h.tick(plan.periodMs);await assert.rejects(h.act(id,step,{optionId:'piece.4'}),/not_eligible/);
  const before=await h.load();await assert.rejects(h.db.tx(async q=>{await h.production.authority.step(q,{instance:before,step,accountId:id,payload:{stepId:step.id,optionId:plan.options[0]},position:h.production.world.current(id),receivedAt:h.now()});throw Error('abort');}),/abort/);
  assert.equal((await h.load()).authorityState.steps[step.id].index,0);
  await h.act(id,step,{optionId:plan.options[0]});h.tick(10000);const reset=await h.act(id,step,{optionId:plan.options[1]});assert.equal(reset.result.stepProgress.index,0);
  h.sessions.byAccount.get(id).corrEpoch++;h.state(id,{});const epochReset=await h.act(id,step,{optionId:'begin'});assert.equal(epochReset.result.stepProgress.index,0);
});

test('G5 leave/expiry: no wall-time XP; reservation rollback and terminal release',async t=>{
  const h=await setup(t);await h.play(h.def.steps[0]);
  const incomplete=await h.load();await assert.rejects(h.db.tx(q=>h.production.authority.completion(q,incomplete)),/not_eligible/);
  await h.cmd(h.ids[1],'group_leave',{instanceId:h.g.id});await assert.rejects(h.act(h.ids[0],h.def.steps[1]),/active_session/);
  h.advance(60001);for(const id of [h.ids[0],h.ids[2],h.ids[3]])h.state(id,{});
  await h.db.tx(q=>createGroupModule({clock:{now:h.now},instances:h.instances,positions:{accepted:async(_q,id)=>h.production.world.current(id)},policy:{canPlay:async()=>({allowed:true})},inventory:h.production.inventory}).maintenance(q,{instanceId:h.g.id}));
  assert.equal((await h.load()).practice,true);
  h.advance(h.def.durationMs+600001);
  const maintenance=createGroupModule({clock:{now:h.now},instances:h.instances,inventory:h.production.inventory});
  await h.db.tx(q=>maintenance.maintenance(q,{instanceId:h.g.id}));assert.equal((await h.load()).state,'expired');
  assert.equal((await h.db.one('SELECT ingredients FROM player_quan WHERE account_id=$1',[h.ids[0]])).ingredients,8);
  assert.equal((await h.db.one('SELECT count(*)::int n FROM game.talent_activity_intervals')).n,0);
});

test('G5 D4 source: foreign/unattested/expired photo, wrong epoch, peer readiness, single-use ticket and upload rollback',async t=>{
  const h=await setup(t,'neighborhood_games');for(const step of h.def.steps.slice(0,3))await h.play(step);
  const step=h.def.steps[3],id=h.ids[3],plan=groupStepPlan(await h.load(),step);
  for(const peer of h.ids)h.state(peer,{...plan.anchor,mode:MODE.WALK},3000);
  const foreign=randomUUID(),own=randomUUID();await h.db.query("INSERT INTO game.player_photo(id,account_id,image) VALUES($1,$2,'x'),($3,$4,'x')",[foreign,h.ids[0],own,id]);
  await assert.rejects(h.act(id,step,{photoId:foreign}),/not_eligible/);
  await assert.rejects(h.act(id,step,{photoId:own}),/not_eligible/);
  const capture=async(captureId,photoId=own)=>h.db.tx(async q=>{const s=await h.instances.load(q,h.g.id);s.authorityState=await h.production.authority.capture(q,{instance:s,accountId:id,captureId,photoId});await h.instances.save(q,s);});
  let ticket=(await h.act(id,step,{optionId:'capture'})).result.stepProgress.captureId;
  await assert.rejects(capture(randomUUID()),/not_eligible/);
  h.tick(120001);await assert.rejects(capture(ticket),/not_eligible/);
  ticket=(await h.act(id,step,{optionId:'capture'})).result.stepProgress.captureId;
  h.sessions.byAccount.get(id).corrEpoch++;h.state(id,{});await assert.rejects(capture(ticket),/not_eligible/);
  ticket=(await h.act(id,step,{optionId:'capture'})).result.stepProgress.captureId;
  h.state(h.ids[0],{x:plan.anchor.x+100,z:plan.anchor.z});await assert.rejects(capture(ticket),/not_eligible/);h.state(h.ids[0],plan.anchor);
  h.state(h.ids[0],{mode:MODE.MOTO});await assert.rejects(capture(ticket),/not_eligible/);h.state(h.ids[0],{mode:MODE.WALK});
  await assert.rejects(h.db.tx(async q=>{const s=await h.instances.load(q,h.g.id);s.authorityState=await h.production.authority.capture(q,{instance:s,accountId:id,captureId:ticket,photoId:own});await h.instances.save(q,s);throw Error('abort');}),/abort/);
  assert.equal((await h.load()).authorityState.steps[step.id].photoId,undefined);
  await capture(ticket);await assert.rejects(capture(ticket),/not_eligible/);await h.act(id,step,{photoId:own});assert.equal((await h.load()).steps.length,4);
});

test('G5 competing distinct reqIds serialize the stage and reject changed quantities',async t=>{
  const h=await setup(t),id=h.ids[0],step=h.def.steps[0];h.state(id,groupStepPlan(await h.load(),step).anchor);
  await assert.rejects(h.act(id,step,{quantity:1}),/not_eligible/);
  const b={apiVersion:1,expectedRevision:(await h.core.state(id)).revision,kind:'group_action',instanceId:h.g.id,actionId:'perform',payload:{stepId:step.id}};
  const results=await Promise.allSettled([h.core.command(id,{...b,reqId:randomUUID()}),h.core.command(id,{...b,reqId:randomUUID()})]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.match(results.find(r=>r.status==='rejected').reason.message,/revision_conflict/);
  assert.equal((await h.load()).steps.length,1);assert.equal((await h.db.one('SELECT ingredients FROM player_quan WHERE account_id=$1',[id])).ingredients,4);
});
