import {randomUUID} from 'node:crypto';
import {roleDefinitions,actionIds} from './definitions.js';
import {validateRolePlan} from './constraints.js';
import {createRoleStore} from './store.js';
import {acceptRoleEvidence,compactRoleEvidence} from './controllers.js';
export {roleDefinitions};
const terminal=new Set(['completed','cancelled','expired']);
const fields=new Set(['stepId','targetId','optionId','memberId','itemId','quantity','photoId']);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function account(id) {if(typeof id!=='string'||!uuid.test(id)) fail();}
function fail(code='bad_payload') { throw Object.assign(new Error(code),{code,retryable:code==='service_unavailable'}); }
function need(obj,key) { if(typeof obj?.[key]!=='function') fail('service_unavailable'); return obj[key].bind(obj); }
function def(id) { const d=roleDefinitions.find(d=>d.id===id); if(!d) fail(); return d; }
export function createRoleModule(deps={}) {
  // All calls run inside CORE's receipt/revision transaction. No in-memory truth.
  const defaultStore=createRoleStore();
  const store=()=>deps.talents?.roles??defaultStore;
  const now=()=>need(deps.clock,'now')();
  const save=(q,s)=>need(store(),'save')(q,s);
  async function eligible(q,id,role,owner=false) {
    const policy=await need(deps.policy,'canPlay')(q,id);
    if(policy?.allowed!==true) fail('not_eligible');
    const snap=await need(deps.talents,'stateInTransaction')(q,id);
    if(snap?.apiVersion!==1||snap.catalogVersion!=='talent-1'||!Array.isArray(snap.nodes)) fail('service_unavailable');
    if(!snap?.nodes?.includes(`${role}.t${owner?5:3}`)) fail('not_eligible');
    return snap;
  }
  async function position(q,id) {
    const p=await need(deps.positions,'accepted')(q,id);
    if(!p || !Number.isFinite(p.at) || now()-p.at>2500 || p.at>now()) fail('not_eligible');
    return p;
  }
  function validate({roleId,actionId,payload={}}) {
    if(roleId!==undefined) def(roleId);
    if(actionId!==undefined && !actionIds.includes(actionId)) fail();
    if(!payload || typeof payload!=='object' || Array.isArray(payload) || Object.keys(payload).some(k=>!fields.has(k))) fail();
    for(const [k,v] of Object.entries(payload)) {
      if(k==='quantity' ? !Number.isInteger(v)||v<1||v>4 : typeof v!=='string'||v.length>160) fail();
    }
    return true;
  }
  async function load(q,id) {
    if(!q) fail('service_unavailable');
    if(typeof id!=='string'||!uuid.test(id)) fail();
    const s=await need(store(),'lock')(q,id);
    if(!s) fail('not_eligible');
    if(terminal.has(s.state)) fail('active_session');
    if(now()>s.rejoinUntil) fail('active_session');
    return s;
  }
  async function create({q,accountId,roleId,config={}}) {
    account(accountId);
    const d=def(roleId);
    if(!q) fail('service_unavailable');
    if(!config || typeof config!=='object' || Array.isArray(config) || Object.keys(config).some(k=>!['pointId','routeId','format'].includes(k)) ||
       Object.values(config).some(v=>typeof v!=='string'||v.length>160) ||
       !['free','practice'].includes(config.format ?? 'free')) fail();
    await eligible(q,accountId,roleId,true);
    const p=await position(q,accountId);
    if(await need(store(),'activeFor')(q,accountId)) fail('active_session');
    // Catalog resolver validates permitted sites, recipes, vehicle entitlements and formats.
    const plan=await need(deps.policy,'rolePlan')(q,accountId,{roleId,config,position:p});
    if(!validateRolePlan(roleId,plan)) fail('not_eligible');
    let route=null;
    if(d.mode) {
      route=await need(deps.routes,'resolve')(q,config.routeId,d.mode);
      if(!route || route.mode!==d.mode || !Array.isArray(route.checkpoints) || !Number.isFinite(route.maxSpeedMps) || route.maxSpeedMps<=0 ||
         route.checkpoints.some(cp=>typeof cp.id!=='string'||![cp.x,cp.z,cp.radiusM].every(Number.isFinite)||cp.radiusM<=0) || route.checkpoints.length<3 ||
         roleId==='river' && (route.checkpoints.length!==3 || route.maxSpeedMps>6) ||
         roleId==='heritage' && (route.checkpoints.length>5 || plan.distanceM<300 || plan.distanceM>1000)) fail('not_eligible');
    }
    const t=now(),id=randomUUID();
    const s={id,roleId,ownerId:accountId,state:'draft',revision:0,catalogVersion:'talent-1',
      config,plan,route,createdAt:t,leaseUntil:t+15000,rejoinUntil:t+60000,
      members:[{accountId,consentedAt:t,ready:false,epoch:p.epoch}],steps:[],memberSteps:{},checkpoints:{},assignments:{},slots:{},reservation:null};
    await need(store(),'insert')(q,s);
    return s;
  }
  async function join({q,accountId,instanceId}) {
    account(accountId);
    const s=await load(q,instanceId);
    const p=await position(q,accountId);
    if(s.members.some(m=>m.accountId===accountId)) {
      // Reconnect retains progress and consent, refreshes the server position epoch.
      s.members.find(m=>m.accountId===accountId).epoch=p.epoch;
      if(accountId===s.ownerId) {s.leaseUntil=now()+15000;s.rejoinUntil=now()+60000;}
    } else {
      if(!['draft','forming'].includes(s.state)||s.members.length>=4) fail('active_session');
      if((await need(deps.policy,'canPlay')(q,accountId))?.allowed!==true) fail('not_eligible');
      if(await need(store(),'activeFor')(q,accountId)) fail('active_session');
      if(await need(deps.policy,'roleConsentAllowed')(q,accountId,s)!==true) fail('not_eligible');
      s.members.push({accountId,consentedAt:now(),ready:false,epoch:p.epoch});
    }
    s.revision++; await save(q,s); return s;
  }
  async function action({q,accountId,instanceId,actionId,payload={}}) {
    account(accountId);
    validate({actionId,payload});
    const s=await load(q,instanceId),d=def(s.roleId);
    if(s.startedAt!==undefined&&d.maxDurationMs&&now()>s.startedAt+d.maxDurationMs) fail('active_session');
    const member=s.members.find(m=>m.accountId===accountId);
    if(!member) fail('not_eligible');
    await eligible(q,s.ownerId,s.roleId,true);
    const p=await position(q,accountId);
    if(p.epoch!==member.epoch) fail('not_eligible');
    const owner=s.ownerId===accountId;
    if(now()>s.leaseUntil && !(owner&&actionId==='ready')) fail('active_session');
    if(['prepare','assign','finish'].includes(actionId)&&!owner) fail('not_eligible');
    if(actionId==='prepare') {
      if(s.state!=='draft') fail('active_session');
      if(s.roleId==='craft') {
        const count=s.plan.activity==='meal'?4:1;
        if(s.plan.items.some(i=>i.qty%count!==0)) fail('bad_payload');
        s.reservations=[];
        for(let n=0;n<count;n++) s.reservations.push({...await need(deps.inventory,'reserve')(q,accountId,
          `role:${s.id}:reserve:${n}`,s.plan.items.map(i=>({...i,qty:i.qty/count}))),consumed:false});
      }
      await need(deps.policy,'prepareRole')(q,s);
      s.state='forming';
    } else if(actionId==='assign') {
      if(s.state!=='forming' || !s.members.some(m=>m.accountId===payload.memberId) ||
         (s.roleId==='drive'?!s.plan.ticketIds.includes(payload.targetId):!d.steps.some(x=>x.id===payload.stepId))) fail();
      await eligible(q,payload.memberId,s.roleId);
      if(s.roleId==='drive'&&Object.entries(s.assignments).some(([ticket,id])=>id===payload.memberId&&ticket!==payload.targetId)) fail('active_session');
      s.assignments[s.roleId==='drive'?payload.targetId:payload.stepId]=payload.memberId;
    } else if(actionId==='ready') {
      if(!['forming','active'].includes(s.state)) fail('active_session');
      member.ready=true;
      if(s.state==='forming' && s.members.every(m=>m.ready)) {
        await need(deps.policy,'activateRole')(q,s);
        s.startedAt=now(); s.state='active';
        for(const m of s.members) {
          if(d.wage && (s.roleId==='drive'?Object.values(s.assignments).includes(m.accountId):m.accountId===s.ownerId))
            s.slots[m.accountId]=await need(deps.workSlots,'reserve')(q,m.accountId,s.id,s.startedAt,s.startedAt+d.durationMs);
          if(s.roleId==='river') await need(deps.seats,'claim')(q,m.accountId,s.id,s.members.indexOf(m),`role:${s.id}:seat:${m.accountId}`);
        }
      }
    } else if(actionId==='checkpoint') {
      if(s.state!=='active'||!s.route) fail('active_session');
      const n=s.checkpoints[accountId]?.length ?? 0,cp=s.route.checkpoints[n];
      if(!cp || cp.id!==payload.targetId || Math.hypot(p.x-cp.x,p.z-cp.z)>cp.radiusM) fail('not_eligible');
      const previous=s.checkpoints[accountId]?.at(-1);
      if(previous && Math.hypot(p.x-previous.x,p.z-previous.z)>s.route.maxSpeedMps*(now()-previous.at)/1000+2) fail('not_eligible');
      // Segment authority rejects off-road shortcuts, land/lake water paths and stale seats.
      if(await need(deps.routes,'verifyRoleSegment')(q,s,accountId,p,previous)!==true) fail('not_eligible');
      (s.checkpoints[accountId]??=[]).push({id:cp.id,x:p.x,z:p.z,at:now()});
    } else if(actionId==='perform') {
      if(s.state!=='active') fail('active_session');
      const progress=s.roleId==='drive'?(s.memberSteps[accountId]??=[]):s.steps;
      const step=d.steps[progress.length];
      if(!step || step.id!==payload.stepId || s.assignments[step.id] && s.assignments[step.id]!==accountId) fail('not_eligible');
      if(s.roleId==='arts' && s.steps.length===d.steps.length-1 &&
         await need(deps.photos,'ownsInGame')(q,accountId,payload.photoId)!==true) fail('not_eligible');
      const evidence=await need(deps.policy,'verifyRoleAction')(q,s,accountId,{actionId,payload,position:p,at:now()});
      if(evidence?.verified!==true || evidence.passed!==true || !acceptRoleEvidence(s,evidence,accountId)) fail('not_eligible');
      if(s.roleId==='craft') {
        const n=s.plan.activity==='meal'?s.steps.length:0,r=s.reservations[n];
        if(r&&!r.consumed) {
          await need(deps.inventory,'consume')(q,s.ownerId,r.reservationId,`role:${s.id}:consume:${n}`);
          r.consumed=true;
        }
      }
      s.steps.push({id:step.id,accountId,evidence:compactRoleEvidence(s,evidence)});
      if(s.roleId==='drive') s.memberSteps[accountId].push(step.id);
    } else if(actionId==='finish') {
      const stepsComplete=s.roleId==='drive'?Object.values(s.assignments).length>0&&Object.values(s.assignments).every(id=>s.memberSteps[id]?.length===d.steps.length):s.steps.length===d.steps.length;
      if(s.state!=='active' || !stepsComplete || now()<s.startedAt+d.minDurationMs) fail('not_eligible');
      if(s.route && s.members.some(m=>(s.checkpoints[m.accountId]?.length??0)!==s.route.checkpoints.length)) fail('not_eligible');
      s.state='settling';
      // No generic amount input: source services alone decide payout, badges and XP.
      for(const m of s.members) {
        const sourceId=`talent_role:${s.id}:${m.accountId}`;
        if(s.slots[m.accountId]) {
          await need(deps.workSlots,'settle')(q,m.accountId,s.slots[m.accountId].slotId,sourceId);
          s.slots[m.accountId].settled=true;
        }
        await need(deps.talents,'completeRole')(q,s,m,{sourceId,practice:s.config.format==='practice',ranked:false});
      }
      await cleanup(q,s); s.state='completed'; s.endedAt=now();
    }
    if(owner) {s.leaseUntil=now()+15000;s.rejoinUntil=now()+60000;}
    s.revision++;await save(q,s);return s;
  }
  async function cleanup(q,s) {
    for(const [n,r] of (s.reservations??[]).entries()) if(!r.consumed)
      await need(deps.inventory,'release')(q,s.ownerId,r.reservationId,`role:${s.id}:release:${n}`);
    if(s.roleId==='river') for(const m of s.members) await need(deps.seats,'release')(q,m.accountId,s.id,`role:${s.id}:release:${m.accountId}`);
    await need(deps.policy,'closeRole')(q,s); // close stall2/orders and boat, preserve stock
    for(const [id,slot] of Object.entries(s.slots)) if(!slot.settled) await need(deps.workSlots,'release')(q,id,slot.slotId,`role:${s.id}:release`);
  }
  async function leave({q,accountId,instanceId}) {
    account(accountId);
    const s=await load(q,instanceId);
    if(!s.members.some(m=>m.accountId===accountId)) fail('not_eligible');
    // Explicit withdrawal cancels an active roster; disconnection is lease/rejoin, not leave.
    await cleanup(q,s);s.state='cancelled';s.endedAt=now();s.revision++;await save(q,s);return s;
  }
  async function maintenance({q,restart=false}) {
    if(!q) fail('service_unavailable');
    for(const row of await need(store(),'live')(q)) {
      const s=await need(store(),'lock')(q,row.id);
      if(terminal.has(s.state)) continue;
      try {await eligible(q,s.ownerId,s.roleId,true);} catch(error) {
        if(error.code!=='not_eligible') throw error;
        await cleanup(q,s);s.state='cancelled';s.endedAt=now();s.revision++;await save(q,s);continue;
      }
      const maxDurationMs=def(s.roleId).maxDurationMs;
      if(restart===true || now()>s.rejoinUntil || s.startedAt!==undefined&&maxDurationMs&&now()>s.startedAt+maxDurationMs) {await cleanup(q,s);s.state='expired';s.endedAt=now();s.revision++;await save(q,s);}
      else if(now()>s.leaseUntil) await need(deps.policy,'suspendRole')(q,s);
    }
  }
  async function erase({q,accountId}) {
    if(!q) fail('service_unavailable');
    account(accountId);
    for(const row of await need(store(),'forAccount')(q,accountId)) {
      const s=await need(store(),'lock')(q,row.id);
      if(s&&!terminal.has(s.state)) {
        await cleanup(q,s);s.state='cancelled';s.endedAt=now();s.revision++;await save(q,s);
      }
    }
    await need(store(),'erase')(q,accountId);
  }
  // Both the explicit envelope and CORE's positional module dispatcher are supported.
  const envelope=(fn)=>(...args)=>args.length===1?fn(args[0]):fn({q:args[0],accountId:args[1],...args[2]});
  return {validate:(...args)=>validate(args.length===1?args[0]:args[2]),
    create:envelope(create),join:envelope(join),action:envelope(action),leave:envelope(leave),
    maintenance:arg=>maintenance(arg?.q?arg:{q:arg}),
    erase:(...args)=>args.length===1?erase(args[0]):erase({q:args[0],accountId:args[1]})};
}
