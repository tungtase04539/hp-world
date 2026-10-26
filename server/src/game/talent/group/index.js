import {groupBonusPct} from '../../../../../js/shared/talent/core.js';
import { randomUUID } from 'node:crypto';
import { missionDefinitions, disciplineDefinitions } from '../../../../../content/talent/group/catalog.js';
import { rankFor, partyRank } from '../../../../../js/talent/group/rank.js';
import { validStepEvidence } from './evidence.js';
import {groupStepPlan} from './authority.js';
export { createGroupStore } from './store.js';
export { createGroupTalentAdapter } from './talents.js';
export { missionDefinitions, disciplineDefinitions, rankFor };
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const fail = (code,status=400) => { throw Object.assign(new Error(code),{code,status,retryable:status===503}); };
const check = (v,c='bad_payload',s=400) => { if(!v) fail(c,s); };
const clone = x=>structuredClone(x);
const need = (d,k) => { check(typeof d?.[k]==='function','service_unavailable',503); return d[k].bind(d); };
const actions = ['ready','assign','perform','checkpoint','finish'];
export function publicGroup(s) {
  const step=s.catalogSnapshot.steps[s.steps.length];
  const plan=step?groupStepPlan(s,step):null;
  if(plan?.clue){delete plan.answer;plan.route=plan.route.slice(0,1);}
  return {id:s.id,instanceId:s.id,missionId:s.definitionId,catalogVersion:s.catalogVersion,revision:s.revision,
    state:s.state,ownerId:s.ownerId,practice:s.practice,variant:s.variant??null,variantChoice:s.variantChoice??null,
    fullRoles:s.fullRoles??false,rank:s.roster?.rank??null,startedAt:s.startedAt??null,endedAt:s.endedAt??null,
    replacementUntil:s.replacementUntil??null,nextStepId:step?.id??null,nextRoleId:step?(s.stepRoles?.[step.id]??step.roleId):null,
    stepProgress:s.stepProgress??null,
    stepPlan:plan,
    members:s.members.map(m=>({accountId:m.accountId,roleId:m.roleId,ready:m.ready,leftAt:m.leftAt??null}))};
}
function withApex(modifiers,snapshot) {
  const value=clone(modifiers);
  check(value&&typeof value==='object'&&!Array.isArray(value),'service_unavailable',503);
  for(const node of snapshot.nodes)if(node.endsWith('.t5'))value[`role.${node.split('.')[0]}`]=true;
  return value;
}
export function validate({actionId,payload={}}) {
  check(actions.includes(actionId));
  check(payload && !Array.isArray(payload) && typeof payload==='object');
  const allowed=['stepId','targetId','optionId','memberId','itemId','quantity','photoId'];
  check(Object.keys(payload).every(k=>allowed.includes(k)));
  for(const [k,v] of Object.entries(payload)) check(k==='quantity'?Number.isInteger(v)&&v>0&&v<=4:typeof v==='string'&&v.length>0&&v.length<=160);
  if(payload.memberId) check(uuid.test(payload.memberId));
  const perAction={ready:['optionId'],assign:['memberId','optionId'],perform:['stepId','targetId','optionId','itemId','quantity','photoId'],checkpoint:['stepId','targetId','optionId'],finish:[]};
  check(Object.keys(payload).every(k=>perAction[actionId].includes(k)));
  if(actionId==='assign')check(payload.memberId&&payload.optionId);
  if(['perform','checkpoint'].includes(actionId))check(payload.stepId);
  if(actionId==='ready'&&payload.optionId)check(['practice','small','trio','full'].includes(payload.optionId));
  return true;
}
// Called inside CORE's transaction after sorted account locks. Never reads client snapshots.
export async function snapshotRoster(q,{members,discipline='club_mixed',ranked=true},deps) {
  check(q && Array.isArray(members) && members.length>=2 && members.length<=4);
  check(new Set(members.map(m=>m.accountId)).size===members.length);
  const roster=[];
  for(const member of [...members].sort((a,b)=>a.accountId.localeCompare(b.accountId))) {
    check(uuid.test(member.accountId));
    const s=await need(deps.talents,'snapshot')(q,member.accountId);
    check(s?.catalogVersion==='talent-1' && Number.isInteger(s.revision),'service_unavailable',503);
    const modifiers=withApex(await need(deps.talents,'modifiers')(q,s,{discipline,ranked:true}),s);
    const rank=rankFor({earnedPoints:s.earnedPoints,modifiers,rankFloor:s.rank?.[discipline]?.floor??'rookie',discipline});
    roster.push({...member,revision:s.revision,nodes:clone(s.nodes),modifiers:clone(modifiers),rank,catalogVersion:s.catalogVersion});
    if(ranked)await need(deps.talents,'lockRank')(q,member.accountId,discipline,rank);
  }
  return {catalogVersion:'talent-1',discipline:clone(disciplineDefinitions.find(d=>d.id===discipline)),members:roster,rank:partyRank(roster)};
}
export function createGroupModule(deps={}) {
  const now=()=>{const value=need(deps.clock,'now')();check(Number.isSafeInteger(value)&&value>=0,'service_unavailable',503);return value;};
  const save=(q,s)=>need(deps.instances,'save')(q,s);
  async function eligible(q,id,ranked=false) {
    check(uuid.test(id)); const p=await need(deps.policy,'canPlay')(q,id);
    check(p?.allowed&&(!ranked||p.ranked),'not_eligible',403);
  }
  async function load(q,id,actor) {
    check(q && uuid.test(id)); const s=clone(await need(deps.instances,'load')(q,id));
    check(s && s.members.some(m=>m.accountId===actor),'not_eligible',403);
    check(!['completed','cancelled','expired'].includes(s.state),'active_session',409);
    return s;
  }
  async function create(q,id,{missionId,ranked=false}) {
    const def=missionDefinitions.find(m=>m.id===missionId);check(def && typeof ranked==='boolean');
    await eligible(q,id,ranked);
    const s={id:randomUUID(),kind:'group',definitionId:missionId,ownerId:id,state:'forming',revision:0,ranked,
      catalogVersion:'talent-1',catalogSnapshot:clone(def),members:[{accountId:id,roleId:null,ready:false,joinedAt:now()}],steps:[],createdAt:now(),practice:false};
    await need(deps.instances,'claim')(q,id,s.id); await save(q,s);return publicGroup(s);
  }
  async function join(q,id,{instanceId,roleId}) {
    check(uuid.test(instanceId));await eligible(q,id);
    const s=clone(await need(deps.instances,'load')(q,instanceId));
    check(s && (s.state==='forming'||s.state==='active'&&s.replacementUntil&&now()<s.replacementUntil),'active_session',409);await eligible(q,id,s.ranked);
    const def=s.catalogSnapshot;check(def?.id===s.definitionId,'service_unavailable',503);
    const departed=s.members.find(m=>m.leftAt&&m.roleId===roleId);
    check((s.members.length<4||departed)&&!s.members.some(m=>m.accountId===id),'active_session',409);
    check(def.roles.includes(roleId));
    check(await need(deps.policy,'canJoin')(q,id,s.members.map(m=>m.accountId)),'not_eligible',403);
    const snap=await need(deps.talents,'snapshot')(q,id);
    check(snap.nodes.includes(`${roleId}.t3`),'not_eligible',403);
    check(!s.members.some(m=>!m.leftAt&&m.roleId===roleId),'not_eligible',403);
    let replacement;
    if(s.state==='active') {
      check(departed,'not_eligible',403);
      check(snap.catalogVersion===s.catalogVersion,'service_unavailable',503);
      const modifiers=withApex(await need(deps.talents,'modifiers')(q,snap,{discipline:'club_mixed',ranked:s.ranked}),snap);
      const rank=rankFor({earnedPoints:snap.earnedPoints,modifiers,rankFloor:snap.rank?.club_mixed?.floor??'rookie',discipline:'club_mixed'});
      check(rank===s.roster.members.find(m=>m.accountId===departed.accountId).rank,'not_eligible',403);
      replacement={accountId:id,roleId,revision:snap.revision,nodes:clone(snap.nodes),modifiers:clone(modifiers),rank,catalogVersion:snap.catalogVersion};
      if(s.ranked)await need(deps.talents,'lockRank')(q,id,'club_mixed',rank);
      await need(deps.instances,'release')(q,departed.accountId,s.id);
      s.members=s.members.filter(m=>m!==departed);
      s.roster.members=s.roster.members.filter(m=>m.accountId!==departed.accountId);s.roster.members.push(replacement);
      if(!s.members.some(m=>m.leftAt))s.replacementUntil=null;
    }
    await need(deps.instances,'claim')(q,id,s.id);
    const member={accountId:id,roleId,ready:!!replacement,joinedAt:now()};
    if(replacement) member.clubAtStart=null; // joining mid-session cannot earn D10 merit
    s.members.push(member);s.revision++;await save(q,s);return publicGroup(s);
  }
  async function action(q,id,{instanceId,actionId,payload={}}) {
    validate({actionId,payload});const s=await load(q,instanceId,id);await eligible(q,id,s.ranked);
    const def=s.catalogSnapshot, me=s.members.find(m=>m.accountId===id);
    check(def?.id===s.definitionId,'service_unavailable',503);
    if(actionId==='assign') {
      check(s.state==='forming'&&s.ownerId===id,'not_eligible',403);
      const member=s.members.find(m=>m.accountId===payload.memberId);check(member && def.roles.includes(payload.optionId));
      check(!s.members.some(m=>m!==member&&m.roleId===payload.optionId),'not_eligible',403);
      const snap=await need(deps.talents,'snapshot')(q,member.accountId);check(snap.nodes.includes(`${payload.optionId}.t3`),'not_eligible',403);
      member.roleId=payload.optionId;member.ready=false;
    } else if(actionId==='ready') {
      check(s.state==='forming'&&me.roleId,'not_eligible',403);me.ready=true;
      if(payload.optionId){check(s.ownerId===id,'not_eligible',403);s.variantChoice=payload.optionId;}
      const targetHumans=s.ranked?4:({full:4,trio:3,small:2}[s.variantChoice]??0);
      if((s.members.length>=2||s.variantChoice==='practice')&&s.members.length>=targetHumans&&s.members.every(m=>m.ready&&m.roleId)) {
        check(!s.ranked||s.members.length===4,'not_eligible',403);
        check(!s.ranked||s.variantChoice!=='practice','not_eligible',403);
        const variant=s.variantChoice??(s.members.length===4?'full':s.members.length===3?'trio':'small');
        check(variant==='practice'&&s.members.length<4||variant==='full'&&s.members.length===4||variant==='trio'&&s.members.length===3||variant==='small'&&s.members.length===2,'not_eligible',403);
        for(const member of s.members) {
          await eligible(q,member.accountId,s.ranked);
          check(await need(deps.policy,'canJoin')(q,member.accountId,s.members.filter(m=>m!==member).map(m=>m.accountId)),'not_eligible',403);
        }
        s.roster=s.members.length===1 ? await singleRoster(q,s.members[0]) : await snapshotRoster(q,{members:s.members,ranked:s.ranked},deps);
        for(const m of s.roster.members) check(m.nodes.includes(`${m.roleId}.t3`),'not_eligible',403);
        s.variant=variant;s.practice=variant==='practice';s.fullRoles=s.members.length===4&&new Set(s.members.map(m=>m.roleId)).size===4;
        // Ordinary small variants share simpler tasks between the existing roles;
        // this never counts as filling an extra role for the four-human bonus.
        s.stepRoles=Object.fromEntries(def.steps.map((step,i)=>[step.id,
          !s.practice&&s.members.length<4?s.members[i%s.members.length].roleId:step.roleId]));
        s.startedAt=now();s.state='active';
        for(const m of s.members) m.clubAtStart=await need(deps.clubs,'membership')(q,m.accountId,s.startedAt);
      }
    } else {
      check(s.state==='active','active_session',409);
      check(!s.replacementUntil,'active_session',409);
      const original=def.steps[s.steps.length];
      const step=original?{...original,originalRoleId:original.roleId,roleId:s.stepRoles?.[original.id]??original.roleId}:null;
      if(actionId==='finish') {
        check(s.steps.length===def.steps.length && now()-s.startedAt>=def.durationMs,'not_eligible',403);
        await complete(q,s);
      } else {
        const npc=s.practice&&!s.members.some(m=>m.roleId===step?.roleId);
        check(step&&step.id===payload.stepId&&(step.roleId===me.roleId||npc&&s.ownerId===id),'not_eligible',403);
        check(actionId===(step.kind==='checkpoint'?'checkpoint':'perform'));
        const position=await need(deps.positions,'accepted')(q,id);
        check(position && now()-position.at>=0 && now()-position.at<=2500,'not_eligible',403);
        if(step.kind==='photo'&&payload.photoId) check(await need(deps.photos,'ownsInGame')(q,id,payload.photoId),'not_eligible',403);
        // Authority checks routes/epochs, recipe, ordered timing, quantities and original media.
        // Evidence is returned only by trusted service; payload cannot supply completion.
        const fact=await need(deps.authority,'step')(q,{instance:clone(s),step:clone(step),accountId:id,npc,payload:clone(payload),position,receivedAt:now()});
        check(fact?.verified===true&&typeof fact.sourceId==='string'&&fact.sourceId.startsWith('talent_group:')&&fact.sourceId.length<=160&&!s.steps.some(v=>v.sourceId===fact.sourceId),'not_eligible',403);
        if(fact.authorityState)s.authorityState=clone(fact.authorityState);
        if(fact.pending===true){s.stepProgress=clone(fact.progress);s.revision++;await save(q,s);return publicGroup(s);}
        check(validStepEvidence(step,fact,position,{npc}),'not_eligible',403);
        if(step.kind==='inventory') {
          check(Array.isArray(fact.items)&&fact.items.length>0,'service_unavailable',503);
          const reservation=await need(deps.inventory,'reserve')(q,id,`${s.id}:${step.id}`,fact.items);
          check(typeof reservation?.reservationId==='string'&&reservation.reservationId.length>0&&reservation.reservationId.length<=160,'service_unavailable',503);
          s.reservations??=[];s.reservations.push({accountId:id,...reservation});
        }
        if(step.kind==='act'&&step.originalRoleId==='craft') {
          for(const r of s.reservations??[])if(!r.consumed) {
            await need(deps.inventory,'consume')(q,r.accountId,r.reservationId,`${s.id}:${step.id}`);
            r.consumed=true;
          }
        }
        s.steps.push({stepId:step.id,accountId:id,sourceId:fact.sourceId,at:now(),...(fact.photoId?{photoId:fact.photoId}:{})});s.stepProgress=null;
      }
    }
    s.revision++;await save(q,s);return publicGroup(s);
  }
  async function singleRoster(q,m) {
    const snap=await need(deps.talents,'snapshot')(q,m.accountId);
    check(snap?.catalogVersion==='talent-1','service_unavailable',503);
    const modifiers=withApex(await need(deps.talents,'modifiers')(q,snap,{discipline:'club_mixed',ranked:false}),snap);
    const rank=rankFor({earnedPoints:snap.earnedPoints,modifiers,discipline:'club_mixed'});
    return {catalogVersion:'talent-1',members:[{...m,nodes:clone(snap.nodes),revision:snap.revision,modifiers:clone(modifiers),rank,catalogVersion:'talent-1'}],rank};
  }
  async function complete(q,s) {
    for(const m of s.members) {
      await eligible(q,m.accountId,s.ranked);
      check(await need(deps.policy,'canJoin')(q,m.accountId,s.members.filter(other=>other!==m).map(other=>other.accountId)),'not_eligible',403);
    }
    // Source authority returns verified active intervals per human, including practice NPC steps.
    const facts=await need(deps.authority,'completion')(q,clone(s));
    check(Array.isArray(facts)&&facts.length===s.members.length,'service_unavailable',503);
    s.state='settling';
    // Persist the exact source intervals before CORE verifies/awards them in q.
    s.authorityCompletions=clone(facts).map(f=>({...f,bonusPct:s.practice?0:groupBonusPct(s.members.map(member=>({accountId:member.accountId,roleId:member.roleId,verified:facts.some(v=>v.accountId===member.accountId&&v.activeSeconds>0),clubId:member.clubAtStart?.id,clubJoinedAt:member.clubAtStart?.joinedAt})),f.accountId,{fullRoles:s.fullRoles,startedAt:s.startedAt})}));await save(q,s);
    for(const r of s.reservations??[])if(!r.consumed) {
      await need(deps.inventory,'consume')(q,r.accountId,r.reservationId,`completion:${s.id}`);r.consumed=true;
    }
    for(const m of [...s.members].sort((a,b)=>a.accountId.localeCompare(b.accountId))) {
      const fact=facts.find(f=>f.accountId===m.accountId);
      check(fact?.evidence?.service==='talent_group'&&fact.evidence.entityId===s.id&&Number.isSafeInteger(fact.fromMs)&&Number.isSafeInteger(fact.toMs)&&Number.isFinite(fact.activeSeconds)&&fact.fromMs>=Math.max(s.startedAt,m.joinedAt)&&fact.toMs<=now()&&fact.toMs>=fact.fromMs&&fact.activeSeconds>0&&fact.activeSeconds<=(fact.toMs-fact.fromMs)/1000,'not_eligible',403);
      const sourceId=`completion:${s.id}:${m.accountId}`;
      await need(deps.talents,'observeGroup')(q,{...fact,sourceId,category:'group',kind:'mission',instanceId:s.id,bonusPct:s.practice?0:groupBonusPct(s.members.map(member=>({accountId:member.accountId,roleId:member.roleId,verified:facts.some(f=>f.accountId===member.accountId&&f.activeSeconds>0),clubId:member.clubAtStart?.id,clubJoinedAt:member.clubAtStart?.joinedAt})),m.accountId,{fullRoles:s.fullRoles,startedAt:s.startedAt})});
      if(!s.practice&&m.clubAtStart) {
        const current=await need(deps.clubs,'membership')(q,m.accountId,now());
        if(current?.id===m.clubAtStart.id&&current.joinedAt===m.clubAtStart.joinedAt)
          await need(deps.clubs,'award')(q,m.accountId,{sourceId,merit:s.fullRoles?12:10,points:s.fullRoles?6:5,instanceId:s.id});
      }
      await need(deps.instances,'release')(q,m.accountId,s.id);
    }
    s.state='completed';s.endedAt=now();
  }
  async function leave(q,id,{instanceId}) {
    const s=await load(q,instanceId,id),m=s.members.find(m=>m.accountId===id);
    if(s.state==='forming') {
      s.members=s.members.filter(x=>x.accountId!==id);await need(deps.instances,'release')(q,id,s.id);
      if(s.ownerId===id){s.state='cancelled';for(const other of s.members)await need(deps.instances,'release')(q,other.accountId,s.id);}
    }
    else {check(!m.leftAt,'active_session',409);m.leftAt=now();s.replacementUntil??=now()+60000;s.fullRoles=false;}
    s.revision++;await save(q,s);return publicGroup(s);
  }
  async function maintenance(q,{instanceId}) {
    const s=clone(await need(deps.instances,'load')(q,instanceId));if(!s||s.state!=='active')return;
    if(now()-s.startedAt>s.catalogSnapshot.durationMs+600000){
      s.state='expired';s.endedAt=now();s.revision++;
      for(const r of s.reservations??[])if(!r.consumed&&!r.released){await need(deps.inventory,'release')(q,r.accountId,r.reservationId,`expire:${s.id}`);r.released=true;}
      for(const m of s.members)await need(deps.instances,'release')(q,m.accountId,s.id);
      await save(q,s);return;
    }
    let changed=false;
    for(const m of s.members.filter(m=>!m.leftAt)) {
      const position=await need(deps.positions,'accepted')(q,m.accountId);
      const policy=await need(deps.policy,'canPlay')(q,m.accountId);
      if(!position||now()-position.at>2500||!policy?.allowed||s.ranked&&!policy.ranked) {
        m.leftAt=now();s.replacementUntil??=now()+60000;s.fullRoles=false;changed=true;
      }
    }
    if(s.replacementUntil&&now()>=s.replacementUntil) {
      changed=true;
      s.practice=true;s.variant='practice';s.ranked=false;s.fullRoles=false;s.replacementUntil=null;
      for(const m of s.members.filter(m=>m.leftAt)) await need(deps.instances,'release')(q,m.accountId,s.id);
      s.members=s.members.filter(m=>!m.leftAt);
      if(s.members.length&&!s.members.some(m=>m.accountId===s.ownerId))s.ownerId=s.members[0].accountId;
      if(!s.members.length){
        s.state='cancelled';
        for(const r of s.reservations??[])if(!r.consumed&&!r.released){await need(deps.inventory,'release')(q,r.accountId,r.reservationId,`cancel:${s.id}`);r.released=true;}
      }
    }
    if(changed){s.revision++;await save(q,s);}
  }
  async function erase(q,id) {
    check(uuid.test(id));
    const affected=await need(deps.instances,'forAccount')(q,id);
    for(const s of affected) {
      for(const r of s.reservations??[])if(!r.consumed&&!r.released)await need(deps.inventory,'release')(q,r.accountId,r.reservationId,`erase:${s.id}`);
      for(const m of s.members)await need(deps.instances,'release')(q,m.accountId,s.id);
    }
    await need(deps.instances,'erase')(q,id);
  }
  const validateCommand=(_q,_id,b)=>{
    check(b && ['group_create','group_join','group_action','group_leave'].includes(b.kind));
    if(b.kind==='group_action')validate(b);
    return true;
  };
  return {validate:validateCommand,create,join,action,leave,maintenance,erase,snapshotRoster:(q,input)=>snapshotRoster(q,input,deps)};
}
