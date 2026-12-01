// Shared tour task/replay boundary plus the synchronous G6/G20 store adapter.
import {assertSoloStore} from '../../shared/v2/index.js';
import {soloJobHistory} from './jobs4.js';
import {freezeData} from '../../shared/v2/econ.js';
import {gameTime, vnDay} from '../../shared/v2/clock.js';
import {isMinor} from '../../shared/safety.js';
import {createJobHost} from '../../shared/v2/jobs/host.js';
import {jobRankState, shiftWindowOpen, shiftModifiers} from '../../shared/v2/jobs/rank.js';
import {normalizeLog, logLimits, idleGapMs, eventsHash} from '../../shared/v2/jobs/score_util.js';
import {planMixedSettlement} from '../../shared/v2/jobs/port/ship_settle.js';
import {guidePlugin} from '../../shared/v2/jobs/service/guide.js';
import {photoPlugin} from '../../shared/v2/jobs/service/photo.js';
import {tourSim} from '../../shared/v2/jobs/service/tour_sim.js';
import {validateBusEvent} from '../../shared/v2/bus_events.js';

export const TOUR_ROLE_JOBS = freezeData({huong_dan:'huong_dan',tho_anh:'chup_anh'});
export const TOUR_LIMITS = freezeData({bodyBytes:256*1024,smallBytes:2048,receipts:4096,lobbyMs:10*60000,disconnectMs:60000});
const clone = value => structuredClone(value);
const fail = (code,status=400) => {throw Object.assign(new Error(code),{status});};
const exact = (value,keys) => value && typeof value==='object' && !Array.isArray(value) &&
  [Object.prototype,null].includes(Object.getPrototypeOf(value)) && Object.keys(value).length===keys.length && keys.every(k=>Object.hasOwn(value,k));
const opaque = s => typeof s==='string' && s.length>0 && s.length<=160 && !/[\u0000-\u001f\u007f]/.test(s);
const shiftId = s => typeof s==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
const taskId = s => typeof s==='string' && /^j4:[0-9a-f-]{36}$/.test(s);

export function tourCanonical(value,depth=0) {
  if(depth>32)fail('bad_request');
  if(value===null || ['string','boolean'].includes(typeof value))return JSON.stringify(value);
  if(typeof value==='number' && Number.isFinite(value))return JSON.stringify(value);
  if(Array.isArray(value))return '['+Array.from(value,v=>tourCanonical(v,depth+1)).join(',')+']';
  if(!value || typeof value!=='object' || ![Object.prototype,null].includes(Object.getPrototypeOf(value)))fail('bad_request');
  return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+tourCanonical(value[k],depth+1)).join(',')+'}';
}
export function tourValidate(op,body,tables) {
  const keys=op==='create'?['role','reqId']:op==='state'?['shiftId']:
    ['shiftId','reqId','revision',...(op==='join'?['role']:op==='submit'?['taskId','events']:[])];
  if(!exact(body,keys))fail('bad_request');
  const canonical=tourCanonical(body), bytes=new TextEncoder().encode(JSON.stringify(body)).length;
  if(bytes>(op==='submit'?TOUR_LIMITS.bodyBytes:TOUR_LIMITS.smallBytes) || new TextEncoder().encode(canonical).length>TOUR_LIMITS.bodyBytes)fail('payload_too_large',413);
  if(op!=='create' && !shiftId(body.shiftId) || op!=='state' && !opaque(body.reqId) ||
      !['create','state'].includes(op) && (!Number.isSafeInteger(body.revision)||body.revision<0) ||
      op==='submit' && !taskId(body.taskId))fail('bad_request');
  if(['create','join'].includes(op)) {
    if(body.role==='xe_om')fail('npc_only',403);
    if(!Object.hasOwn(TOUR_ROLE_JOBS,body.role))fail('bad_request');
  }
  if(op==='submit') {
    if(!Array.isArray(body.events) || body.events.some((e,i)=>!exact(e,['atMs','reactionMs','kind','payload']) ||
        !Number.isFinite(e.atMs) || e.atMs<0 || i>0 && e.atMs<=body.events[i-1].atMs))fail('bad_request');
    const normalized=normalizeLog(body.events,logLimits(tables.jobs));
    if(!Array.isArray(normalized) || tourCanonical(normalized)!==tourCanonical(body.events))fail('bad_request');
  }
}

// These are explicitly NPC actions from the stored G6c schedule. They are never
// submitted, credited or substituted for a real member's own evidence.
function npcGuideActions(task) {
  const events=[],add=(kind,payload,atMs,scheduledMs)=>events.push({atMs,reactionMs:atMs-scheduledMs,kind,payload});
  for(const s of task.stops) {
    const p={stop:s.i,role:task.role};
    add('walk_start',{...p,stimulusId:s.walk.id,pace:'normal'},s.walk.startAtMs,s.walk.scheduledMs);
    add('walk_end',{...p,stimulusId:s.walk.id},s.walk.endAtMs,s.walk.startAtMs);
    add('gather',{...p,stimulusId:s.gather.id},s.gather.targetAtMs,s.gather.scheduledMs);
    if(s.story)add('story',{...p,stimulusId:s.story.id,id:(s.story.cards.find(c=>c.taggedStop)??s.story.cards[0]).id},s.story.targetAtMs,s.story.scheduledMs);
    if(s.question)add('answer',{...p,stimulusId:s.question.id,id:s.question.correctId},s.question.targetAtMs,s.question.scheduledMs);
    if(s.tasting)add('taste',{...p,stimulusId:s.tasting.id,id:s.tasting.cards[0].id},s.tasting.targetAtMs,s.tasting.scheduledMs);
    add('stop_done',{...p,stimulusId:s.done.id},s.done.targetAtMs,s.done.scheduledMs);
  }
  return events;
}
export function tourTasks({tables,seed,guideRank,photoRank,ctx={},at,guideNpc=false}) {
  const time=gameTime(at),gameHour=time.hour+time.minute/60;
  const guide=guidePlugin.makeTask(seed,guideRank,{...ctx,role:'huong_dan',gameHour,nowMs:at});
  if(guide?.ok===false)fail(guide.code,403);
  const npcActions=npcGuideActions(guide);
  const photo=photoPlugin.makeTask(seed,photoRank,{...ctx,role:'tho_anh',gameHour,nowMs:at,tour:{task:guide,actions:guideNpc?npcActions:[]}});
  if(photo?.ok===false)fail(photo.code,403);
  const inner=clone(photo);inner.brief.description={vi:'Cả đoàn trong khung',en:'The whole tour group in frame'};
  const host=createJobHost({tables,plugins:[guidePlugin,photoPlugin]});
  for(const [jobId,task] of [['huong_dan',guide],['chup_anh',inner]]) {
    const plugin=host.plugin(jobId),maximum=tables.jobs.rows.find(j=>j.id===jobId)?.shiftMinutes?.[1]*60000;
    if(!Number.isFinite(task.maxDurationMs)||task.maxDurationMs>maximum||plugin.minDurationS(task)*1000>task.maxDurationMs)fail('invalid_task_duration',503);
  }
  if(tourSim(guide,[],0)?.ok===false)fail('invalid_tour_context',503);
  return freezeData({version:1,guide,photo:inner,npcGuideActions:npcActions,guideNpc,gameHour,
    maxDurationMs:Math.max(guide.maxDurationMs,inner.maxDurationMs)});
}

// Evaluate only stored tasks and stored logs. The photo context receives the
// actual guide evidence at settlement; tourSim and G16 geometry remain G6c's.
export function tourEvaluations(tables,scenario,active,stored,at) {
  const host=createJobHost({tables,plugins:[guidePlugin,photoPlugin]}),out={};
  const guide=stored.find(m=>m.role==='huong_dan');
  const guideActions=scenario.guideNpc?scenario.npcGuideActions:guide?.log??[];
  for(const m of active.members) {
    const row=stored.find(r=>r.accountId===m.accountId),toMs=Math.min(at,row?.submittedAt??at);
    const elapsedS=Math.max(0,(toMs-active.fromMs)/1000),events=row?.log??[];
    const inner=m.role==='huong_dan'?scenario.guide:{...clone(scenario.photo),tour:{...clone(scenario.photo.tour),actions:clone(guideActions)}};
    const afkMs=idleGapMs(events,elapsedS);
    const evaluation=row?.submittedAt!==null && row?.submittedAt!==undefined?
      host.evaluate({jobId:TOUR_ROLE_JOBS[m.role],task:inner,events,elapsedS,afkMs}):
      {valid:false,quality:0,flags:['missing_submission'],verifiedMinutes:0};
    out[m.role]={...clone(evaluation),fromMs:active.fromMs,toMs,afkMs,eventsHash:eventsHash(events)};
  }
  return freezeData(out);
}

export function tourView({id,leader,status,revision,state,scenario},accountId) {
  const member=state.members.find(m=>m.accountId===accountId),own=state.active?.members.find(m=>m.accountId===accountId);
  let task=own?(own.role==='huong_dan'?scenario.guide:scenario.photo):null;
  if(task&&own.role==='tho_anh'&&state.guideActions)task={...clone(task),tour:{...clone(task.tour),actions:clone(state.guideActions)}};
  return freezeData({shiftId:id,kind:'tour_photo',version:1,status,revision:Number(revision),leaderId:leader,
    roles:['huong_dan','tho_anh','xe_om'].map(role=>{const m=state.members.find(m=>m.role===role && !m.withdrawn);
      return {role,accountId:m?.accountId??null,npc:!m||m.disconnected===true};}),
    ownRole:member?.role??own?.role??null,taskId:own?.taskId??null,task:task?clone(task):null,
    startedAtMs:state.active?.fromMs??null,deadlineMs:state.active?.deadlineMs??state.openUntilMs,
    quality:state.receipt?.quality??null,result:clone(state.receipt?.results.find(r=>r.accountId===accountId)??null)});
}

const accountKey = account => {
  if(typeof account!=='string'||!/^[A-Za-z0-9_:-]{1,128}$/.test(account))fail('bad_request');
  return 'v2.jobs4.account.'+account;
};
const tourKey = account => {accountKey(account);return 'v2.service.tourPhoto.'+account;};
const eligible = (tables,ctx) => ctx?.canPlay===true && ctx.dailyLimitReached!==true && ctx.age!=='u12' &&
  (!isMinor(ctx.age)||Number.isFinite(ctx.playedMinutesToday)&&ctx.playedMinutesToday>=0&&ctx.playedMinutesToday<tables.economy.u18.dailyLimitMinutes);
const rankFor = (tables,data,role,ctx) => jobRankState(tables,{jobId:TOUR_ROLE_JOBS[role],xp:data.xp[TOUR_ROLE_JOBS[role]]??0,hasVenue:ctx.venues?.includes(TOUR_ROLE_JOBS[role])===true});
const windowOpen = (tables,role,rank,at) => {const time=gameTime(at);return shiftWindowOpen(tables,{jobId:TOUR_ROLE_JOBS[role],rank,gameHour:time.hour+time.minute/60});};

export function createSoloTourPhoto({store,tables,now,rng,onEvent,soUnlocked=[]}={}) {
  if(assertSoloStore(store)!==true||typeof now!=='function'||typeof rng!=='function')throw TypeError('tour_solo_dependencies');
  const clock=()=>{const at=Math.floor(now());if(!Number.isSafeInteger(at)||at<0)fail('service_unavailable',503);return at;};
  const dataOf=(q,id)=>q.get(accountKey(id))??{tasks:[],xp:{},serial:0};
  const load=(q,id)=>q.get(tourKey(id))??{version:1,serial:0,shifts:[]};
  const reply=(s,id,replay=false)=>freezeData({state:tourView({id:s.id,leader:id,status:s.status,revision:s.revision,state:s.state,scenario:s.scenario},id),replay});
  function busy(data,ctx,at) {
    if(ctx.legacyJobAccepted===true||data.tasks.some(t=>t.status==='accepted'&&t.expiresAt>at))fail('not_eligible',403);
  }
  function remember(s,op,body) {
    if(s.state.requests.length>=TOUR_LIMITS.receipts)fail('receipt_limit',409);
    s.state.requests.push({version:1,op,reqId:body.reqId,body:tourCanonical(body)});
  }
  function receipt(s,op,body) {
    const old=s.state.requests.find(r=>r.op===op&&r.reqId===body.reqId);
    if(old&&old.body!==tourCanonical(body))fail('idempotency_conflict',409);return !!old;
  }
  function settle(q,id,data,s,ctx,at,cancelled=false) {
    if(s.state.receipt||!s.state.active)return [];
    const member=s.state.members[0],row=s.state.submission,active=s.state.active;
    if(!cancelled&&!row&&!member.withdrawn&&at<active.deadlineMs)return [];
    const evaluations=tourEvaluations(tables,s.scenario,active,row?[row]:[],at),proof=evaluations[member.role];
    const ok=eligible(tables,ctx),afkMs=Math.max(proof.afkMs,Number.isFinite(ctx.jobIdleMs)&&ctx.jobIdleMs>=0?ctx.jobIdleMs:0);
    const jobId=TOUR_ROLE_JOBS[member.role],old=rankFor(tables,data,member.role,ctx),done=data.tasks.filter(t=>t.status==='done'&&vnDay(t.finishedAt)===vnDay(at));
    const created=new Date(ctx.accountCreatedAt??at).getTime();
    const inputs=[{accountId:id,role:member.role,npc:false,withdrawn:cancelled||member.withdrawn,verified:ok,evaluation:{...proof,valid:proof.valid&&ok},
      xp:old.xp,hasVenue:ctx.venues?.includes(jobId)===true,deviceId:null,afkMs,earnedToday:soloJobHistory({store:q,account:id,at,tasks:data.tasks}).earnedToday,
      minutesWorkedToday:done.filter(t=>t.jobId===jobId).reduce((n,t)=>n+(t.result?.verifiedMinutes??0),0),
      accountAgeMs:Number.isFinite(created)?Math.max(0,at-created):0,playedMinutesToday:active.members[0].playedMinutesStart,isMinor:isMinor(ctx.age),modifiers:active.members[0].modifiers}];
    const npcRole=member.role==='huong_dan'?'tho_anh':'huong_dan';
    inputs.push({accountId:null,role:npcRole,npc:true,withdrawn:true,verified:false,evaluation:{valid:false,quality:0,flags:['npc'],verifiedMinutes:0},
      xp:0,hasVenue:false,deviceId:null,afkMs:0,earnedToday:0,minutesWorkedToday:0,accountAgeMs:0,playedMinutesToday:0,isMinor:false,modifiers:[]});
    const plan=planMixedSettlement({tables,roleJobs:TOUR_ROLE_JOBS,members:inputs});
    if(plan.ok===false)fail('tour_planner_contract',503);
    const reward=plan.members.find(m=>m.accountId===id),slot=data.tasks.find(t=>t.taskId===active.members[0].taskId);
    if(!slot)fail('tour_reservation_missing',503);
    const xp=old.xp+reward.jobXp,result={version:1,accountId:id,taskId:slot.taskId,jobId,rank:reward.rank,finished:true,valid:reward.valid,
      quality:reward.valid?reward.quality:0,flags:[...new Set([...proof.flags,...reward.flags,...(!ok?['not_eligible']:[])])],
      money:reward.money,jobXp:reward.jobXp,verifiedMinutes:reward.verifiedMinutes,groupRealPlayers:reward.groupRealPlayers,groupBonus:reward.groupBonus,
      talentXpMul:reward.talentXpMul,u18Active:reward.u18Active,level:jobRankState(tables,{jobId,xp}).level,revision:slot.revision+1,replay:false};
    const pending=q.get('v2.jobs4.pendingWallet')??0;
    if(!Number.isSafeInteger(pending)||pending<0||pending+reward.money>tables.economy.walletCap)fail('wallet_full',409);
    q.set('v2.jobs4.pendingWallet',pending+reward.money);data.xp[jobId]=xp;
    Object.assign(slot,{jobId,status:'done',revision:slot.revision+1,finishedAt:at,activeSeconds:reward.verifiedMinutes*60,eventsHash:proof.eventsHash,result});
    const npcReward=plan.members.find(m=>m.accountId===null),npcResult={version:1,accountId:null,taskId:null,jobId:npcReward.jobId,role:npcReward.role,finished:true,valid:false,quality:0,flags:[...npcReward.flags],money:0,jobXp:0,replay:false};
    s.state.receipt={version:1,finishedAtMs:at,quality:plan.quality,evaluations,inputs,results:[result,npcResult]};
    s.status=cancelled?'cancelled':'done';return [result];
  }
  function emit(results) {
    for(const r of results)if(r.valid){const payload={accountId:r.accountId,shiftId:r.taskId,jobId:r.jobId,quality:r.quality,valid:true,amount:r.money};
      if(validateBusEvent('v2.shift.done',payload)!==true)throw Error('tour_bus_contract');
      try{const work=onEvent?.('v2.shift.done',payload);if(work?.catch)void work.catch(()=>{});}catch{}}
  }
  function create(id,body,ctx={}) {
    tourValidate('create',body,tables);const at=clock();accountKey(id);
    return store.tx(q=>{
      const state=load(q,id),data=dataOf(q,id),old=state.shifts.find(s=>s.state.create.reqId===body.reqId);
      if(old){if(old.state.create.body!==tourCanonical(body))fail('idempotency_conflict',409);return reply(old,id,true);}
      if(!eligible(tables,ctx))fail('not_eligible',403);busy(data,ctx,at);
      if(state.shifts.some(s=>['open','running'].includes(s.status)))fail('tour_active',409);
      if(state.shifts.length>=TOUR_LIMITS.receipts)fail('receipt_limit',409);
      const rank=rankFor(tables,data,body.role,ctx);if(!windowOpen(tables,body.role,rank.rank,at))fail('not_eligible',403);
      const r=rng();if(!Number.isFinite(r)||r<0||r>=1)fail('invalid_rng',503);
      const seed=Math.floor(r*0x100000000),serial=++state.serial;
      const idPart=serial.toString(16).padStart(12,'0'),uid=seed.toString(16).padStart(8,'0')+'-0000-4000-8000-'+idPart;
      const s={id:uid,seed,status:'open',revision:0,scenario:{},state:{version:1,members:[{accountId:id,role:body.role,withdrawn:false,disconnected:false,lastSeenMs:at}],
        active:null,receipt:null,submission:null,create:{reqId:body.reqId,body:tourCanonical(body)},requests:[],openUntilMs:at+TOUR_LIMITS.lobbyMs,lastNowMs:at}};
      state.shifts.push(s);q.set(tourKey(id),state);return reply(s,id);
    });
  }
  function transition(id,op,body,ctx={}) {
    tourValidate(op,body,tables);const at=clock();accountKey(id);
    const outcome=store.tx(q=>{
      const state=load(q,id),data=dataOf(q,id),s=state.shifts.find(s=>s.id===body.shiftId);
      if(!s)fail('not_found',404);
      const member=s.state.members[0],own=s.state.active?.members[0];
      if(op==='submit'&&body.taskId!==own?.taskId)fail('not_found',404);
      if(op==='join')fail('npc_only',403);
      const replay=op!=='state'&&receipt(s,op,body);
      if(replay||s.state.receipt||s.status==='cancelled')return {response:reply(s,id,op!=='state'),completed:[]};
      if(at<s.state.lastNowMs)fail('service_unavailable',503);
      if(op!=='state'&&body.revision!==s.revision)fail('stale_revision',409);
      let completed=[];
      if(s.status==='open'&&at>=s.state.openUntilMs)s.status='cancelled';
      if(op==='start') {
        if(s.status!=='open'||!eligible(tables,ctx))fail('not_eligible',403);busy(data,ctx,at);
        const rank=rankFor(tables,data,member.role,ctx);if(!windowOpen(tables,member.role,rank.rank,at))fail('not_eligible',403);
        const ids=typeof soUnlocked==='function'?soUnlocked(id):soUnlocked;
        s.scenario=clone(tourTasks({tables,seed:s.seed,guideRank:member.role==='huong_dan'?rank.rank:'hoc_viec',photoRank:member.role==='tho_anh'?rank.rank:'tho',ctx:{...ctx,soUnlocked:ids},at,guideNpc:member.role!=='huong_dan'}));
        const task=member.role==='huong_dan'?s.scenario.guide:s.scenario.photo,jobId=TOUR_ROLE_JOBS[member.role],time=gameTime(at);
        const serial=(++data.serial).toString(16).padStart(12,'0'),publicId='j4:'+s.seed.toString(16).padStart(8,'0')+'-0000-4000-8000-'+serial;
        const deadlineMs=at+s.scenario.maxDurationMs,expiresAt=deadlineMs+1;
        for(const t of data.tasks)if(['offered','accepted'].includes(t.status)&&t.expiresAt<=at){t.status='expired';t.revision++;}
        const modifiers=shiftModifiers(tables,{jobId,gameHour:time.hour+time.minute/60,weather:ctx.weather});
        data.tasks.push({taskId:publicId,jobId:'tour_photo',rank:rank.rank,role:member.role,groupId:null,seed:s.seed,
          task:{kind:'tour_photo',shiftId:s.id,innerTask:clone(task)},status:'accepted',revision:1,acceptedAt:at,expiresAt,minDurationS:(expiresAt-at)/1000,modifiers});
        s.state.active={version:1,fromMs:at,deadlineMs,members:[{accountId:id,role:member.role,taskId:publicId,rank:rank.rank,playedMinutesStart:ctx.playedMinutesToday??0,modifiers}]};s.status='running';
      }else if(op==='submit'&&s.status==='running'&&at<s.state.active.deadlineMs) {
        if(!eligible(tables,ctx))fail('not_eligible',403);
        if(member.withdrawn)fail('forbidden',403);
        const task=member.role==='huong_dan'?s.scenario.guide:s.scenario.photo,plugin=member.role==='huong_dan'?guidePlugin:photoPlugin;
        if(at-ownStart(s)<plugin.minDurationS(task)*1000)fail('not_eligible',403);
        if(s.state.submission){if(tourCanonical(s.state.submission.log)!==tourCanonical(body.events))fail('idempotency_conflict',409);return {response:reply(s,id,true),completed:[]};}
        s.state.submission={accountId:id,role:member.role,log:clone(body.events),submittedAt:at};
      }else if(op==='leave')member.withdrawn=true;
      if(op==='cancel'&&s.status==='open')s.status='cancelled';
      if(s.status==='running')completed=settle(q,id,data,s,ctx,at,op==='cancel');
      if(op!=='state')remember(s,op,body);
      s.revision++;s.state.lastNowMs=at;member.lastSeenMs=at;
      q.set(accountKey(id),data);q.set(tourKey(id),state);return {response:reply(s,id),completed};
    });
    emit(outcome.completed);return outcome.response;
  }
  return Object.freeze({store,create,...Object.fromEntries(['join','leave','start','submit','cancel','state'].map(op=>[op,(id,body,ctx)=>transition(id,op,body,ctx)]))});
}
const ownStart = s => s.state.active.fromMs;
