// Dormant G6g authority. I1 owns registration; G0/G2/G3f own every reward rule.
import fs from 'node:fs';
import {createHash, randomBytes, randomUUID} from 'node:crypto';
import {TOUR_ROLE_JOBS, TOUR_LIMITS, tourCanonical, tourValidate, tourTasks, tourEvaluations, tourView} from '../../../../js/v2/solo/service_tour.js';
import {jobRankState, shiftModifiers, shiftWindowOpen} from '../../../../js/shared/v2/jobs/rank.js';
import {gameTime, vnDay} from '../../../../js/shared/v2/clock.js';
import {isMinor} from '../../../../js/shared/safety.js';
import {guidePlugin} from '../../../../js/shared/v2/jobs/service/guide.js';
import {photoPlugin} from '../../../../js/shared/v2/jobs/service/photo.js';
import {idleGapMs} from '../../../../js/shared/v2/jobs/score_util.js';
import {planMixedSettlement} from '../../../../js/shared/v2/jobs/port/ship_settle.js';
import {validateBusEvent} from '../../../../js/shared/v2/bus_events.js';
import {seedLegacyXpSql} from './index.js';
import {history} from './pay.js';
import {ledger} from '../quest3_store.js';
import {parseBool} from '../v2/registry.js';
import {v2bus} from '../v2/bus.js';
import {httpError} from '../../http/router.js';
import {isUuid} from '../../chat/util.js';
import {createKeyedLimiter} from '../ratelimit.js';

const VERSION=1, KIND='tour_photo', clone=value=>structuredClone(value);
const fail=(code,status=400)=>{throw Object.assign(new Error(code),{status});};
const hash=value=>createHash('sha256').update(tourCanonical(value)).digest('hex');
const sorted=ids=>[...new Set(ids)].sort();
const roster=rows=>rows.map(m=>[m.account_id,m.role,m.task_id]);
const account=id=>{if(!isUuid(id))fail('unauthorized',401);return id;};
const hour=at=>{const time=gameTime(at);return time.hour+time.minute/60;};
const taskFor=(scenario,role)=>role==='huong_dan'?scenario.guide:scenario.photo;
const pluginFor=role=>role==='huong_dan'?guidePlugin:photoPlugin;
const memberOf=(state,id)=>state.members.find(m=>m.accountId===id);

export function createTourPhoto({db,tables,authority={},playtime={},bus=v2bus,now=Date.now,
  seedOf=()=>randomBytes(24).toString('hex'),serviceCtx=()=>({soUnlocked:[]}),eventModifiers=()=>[],onEmissionError}={}) {
  if(!db?.tx||!db?.one||!db?.query||!tables?.economy||!tables?.jobs?.rows||!tables?.ranks?.rows||typeof now!=='function'||
    typeof seedOf!=='function'||typeof serviceCtx!=='function'||typeof eventModifiers!=='function')throw TypeError('tour_dependencies');
  const clock=()=>{const at=Math.floor(now());if(!Number.isSafeInteger(at)||at<0)fail('service_unavailable',503);return at;};
  const shiftOf=(q,id,lock=false)=>q.one(`SELECT * FROM v2_jobs4_mixed_shift WHERE kind='tour_photo' AND id=$1${lock?' FOR UPDATE':''}`,[id]);
  const membersOf=async(q,id)=>(await q.query(`SELECT m.* FROM v2_jobs4_mixed_member m JOIN v2_jobs4_mixed_shift s ON s.id=m.shift_id
    WHERE s.kind='tour_photo' AND s.id=$1 ORDER BY m.account_id`,[id])).rows;
  const partyMember=(q,id,party)=>q.one('SELECT 1 FROM game.party_member WHERE account_id=$1 AND party_id=$2',[id,party]);
  const partyLeader=async(q,row,id)=>id===row.leader&&!!await q.one(`SELECT 1 FROM game.party p JOIN game.party_member m ON p.id=m.party_id
    WHERE p.id=$1 AND p.leader_id=$2 AND m.account_id=$2`,[row.party_id,id]);
  const present=(leader,id)=>{
    const a=authority.sessionOf?.(leader),b=authority.sessionOf?.(id);
    return !!a?.entity&&!!b?.entity&&a.channel!=null&&a.channel===b.channel&&
      [a.entity.x,a.entity.z,b.entity.x,b.entity.z].every(Number.isFinite)&&Math.hypot(a.entity.x-b.entity.x,a.entity.z-b.entity.z)<=40;
  };
  const deviceOf=async id=>{
    const value=await authority.deviceIdOf?.(id);
    return typeof value==='string'&&value.length>0&&value.length<=256?createHash('sha256').update(value).digest('hex'):null;
  };
  async function warm(ids){
    if(typeof authority.context!=='function')fail('service_unavailable',503);
    for(const id of ids){await authority.context(id);await playtime.usedTodayS?.(id);}
  }
  async function lockAccounts(q,ids){
    const rows=new Map();
    for(const id of sorted(ids))rows.set(id,await q.one('SELECT id,status,age_band,created_at FROM accounts WHERE id=$1 FOR UPDATE',[id]));
    return rows;
  }
  async function context(q,id,accounts,at){
    const row=accounts.get(id),ctx=await(authority.contextInTx?authority.contextInTx(q,id):authority.context(id,{q,now:at}));
    const seconds=await(playtime.usedTodaySInTx?playtime.usedTodaySInTx(q,id):playtime.usedTodayS?.(id,{q,now:at}));
    const persisted=await q.one('SELECT seconds FROM playtime_daily WHERE account_id=$1 AND day=$2',[id,vnDay(at)]);
    const known=Number.isFinite(seconds)&&seconds>=0,played=Math.max(known?seconds:0,Number(persisted?.seconds??0)),age=row?.age_band;
    return {...(ctx??{}),age,playedMinutesToday:played/60,accountAgeMs:row?Math.max(0,at-new Date(row.created_at).getTime()):0,
      eligible:row?.status==='active'&&age!=='u12'&&ctx?.canPlay===true&&ctx.dailyLimitReached!==true&&
        (!isMinor(age)||known&&played<tables.economy.u18.dailyLimitMinutes*60)};
  }
  const requireEligible=ctx=>{if(ctx.eligible!==true)fail('not_eligible',403);};
  async function rankFor(q,id,role,ctx,at){
    const jobId=TOUR_ROLE_JOBS[role],old=await seedLegacyXpSql(q,id,jobId,tables,at);
    const xp=Number(old.xp),hasVenue=ctx.venues?.includes(jobId)===true;
    const rank=jobRankState(tables,{jobId,xp,hasVenue}).rank;
    if(!rank||!shiftWindowOpen(tables,{jobId,rank,gameHour:hour(at)}))fail('not_eligible',403);
    return {xp,rank,hasVenue};
  }
  async function workSlot(q,id,at,ignore=null){
    if(await q.one("SELECT 1 FROM v2_jobs4_task WHERE account_id=$1 AND status='accepted' AND (expires_at>$2 OR job_id='ca_tau' OR task->>'kind'='ca_tau_round')",[id,new Date(at)])||
      await q.one("SELECT 1 FROM job_contracts WHERE account_id=$1 AND status='accepted' AND expires_at>$2",[id,new Date(at)]))fail('not_eligible',403);
    if(await q.one(`SELECT 1 FROM v2_jobs4_mixed_member m JOIN v2_jobs4_mixed_shift s ON s.id=m.shift_id
      WHERE s.kind='tour_photo' AND m.account_id=$1 AND s.status IN ('open','running') AND s.expires_at>$2 AND ($3::uuid IS NULL OR s.id<>$3)
      AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(s.state->'members') x WHERE x->>'accountId'=$1::text AND x->>'withdrawn'='true')`,
      [id,new Date(at),ignore]))fail('not_eligible',403);
  }
  const view=(row,state,id)=>tourView({id:row.id,leader:row.leader,status:row.status,revision:row.revision,state,scenario:row.scenario},id);
  const reply=(row,state,id,replay=false)=>({state:view(row,state,id),replay});
  function receipt(state,id,op,body){
    const saved=state.requests.find(r=>r.accountId===id&&r.op===op&&r.reqId===body.reqId);
    if(saved&&saved.hash!==hash({kind:KIND,accountId:id,op,body}))fail('idempotency_conflict',409);
    return saved;
  }
  function remember(state,id,op,body){
    if(state.requests.length>=TOUR_LIMITS.receipts)fail('receipt_limit',409);
    state.requests.push({version:VERSION,accountId:id,op,reqId:body.reqId,hash:hash({kind:KIND,accountId:id,op,body})});
  }
  async function save(q,row,state,status,at,scenario=row.scenario){
    state.lastNowMs=at;
    const next=await q.one(`UPDATE v2_jobs4_mixed_shift SET state=$2,status=$3,revision=revision+1,expires_at=$4,scenario=$5,round=$6
      WHERE kind='tour_photo' AND id=$1 RETURNING *`,[row.id,JSON.stringify(state),status,new Date(state.active?.deadlineMs??state.openUntilMs),JSON.stringify(scenario),state.active?1:0]);
    return next;
  }
  function recover(row,state,members,at){
    if(row.status==='open'&&at>=state.openUntilMs)return 'cancelled';
    if(row.status!=='running')return row.status;
    for(const m of state.members){
      if(!state.active.members.some(a=>a.accountId===m.accountId))continue;
      if(!members.some(r=>r.account_id===m.accountId)||!present(row.leader,m.accountId)||at-m.lastSeenMs>TOUR_LIMITS.disconnectMs)m.disconnected=true;
    }
    return row.status;
  }
  async function begin(q,row,state,members,accounts,at){
    if(row.status!=='open'||at>=state.openUntilMs)fail('not_eligible',403);
    const real=members.filter(m=>!memberOf(state,m.account_id)?.withdrawn);
    if(real.length<1||real.length>2||!real.some(m=>m.account_id===row.leader&&m.role==='huong_dan'))fail('not_eligible',403);
    const prepared=[],contexts=new Map();
    for(const m of real){
      if(!Object.hasOwn(TOUR_ROLE_JOBS,m.role)||!await partyMember(q,m.account_id,row.party_id)||!present(row.leader,m.account_id))fail('not_eligible',403);
      const ctx=await context(q,m.account_id,accounts,at);requireEligible(ctx);contexts.set(m.account_id,ctx);
      await workSlot(q,m.account_id,at,row.id);const r=await rankFor(q,m.account_id,m.role,ctx,at),jobId=TOUR_ROLE_JOBS[m.role];
      const extra=await eventModifiers({accountId:m.account_id,jobId,now:at,q});
      const modifiers=[...shiftModifiers(tables,{jobId,gameHour:hour(at),weather:ctx.weather}),...extra];
      if(!modifiers.every(n=>Number.isFinite(n)&&n>=0))fail('service_unavailable',503);
      prepared.push({accountId:m.account_id,role:m.role,...r,deviceKey:await deviceOf(m.account_id),playedMinutesStart:ctx.playedMinutesToday,modifiers});
    }
    const leader=prepared.find(m=>m.role==='huong_dan'),photo=prepared.find(m=>m.role==='tho_anh');
    const extra=await serviceCtx(q,row.leader);
    const scenario=tourTasks({tables,seed:row.seed,guideRank:leader.rank,photoRank:photo?.rank??'tho',at,
      ctx:{...contexts.get(row.leader),soUnlocked:extra?.soUnlocked??[],prose:extra?.prose},guideNpc:false});
    const deadlineMs=at+scenario.maxDurationMs;
    const active={version:VERSION,fromMs:at,deadlineMs,members:[]};
    for(const m of prepared){
      // Reservation minimum equals expiry: ordinary G2 cannot release this
      // accepted slot by finishing it before its authority-owned expiration.
      await q.query(`UPDATE v2_jobs4_task SET status='expired',revision=revision+1 WHERE account_id=$1 AND status IN ('offered','accepted') AND expires_at<=$2
        AND job_id<>'ca_tau' AND COALESCE(task->>'kind','')<>'ca_tau_round'`,[m.accountId,new Date(at)]);
      const taskId='j4:'+randomUUID(),expires=deadlineMs+120*1000;
      await q.query(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,role,seed,task,status,accepted_at,expires_at,min_duration_s,played_minutes_start,modifiers)
        VALUES($1,$2,'tour_photo',$3,$4,$5,$6,'accepted',$7,$8,$9,$10,$11)`,
        [m.accountId,taskId,m.rank,m.role,row.seed,JSON.stringify({kind:KIND,shiftId:row.id,innerTask:taskFor(scenario,m.role)}),new Date(at),new Date(expires),(expires-at)/1000,m.playedMinutesStart,JSON.stringify(m.modifiers)]);
      await q.query(`UPDATE v2_jobs4_mixed_member m SET task_id=$3,round=1,device_key=$4,log='[]',submitted_at=NULL,result=NULL
        WHERE shift_id=$1 AND account_id=$2 AND EXISTS(SELECT 1 FROM v2_jobs4_mixed_shift s WHERE s.id=m.shift_id AND s.kind='tour_photo')`,[row.id,m.accountId,taskId,m.deviceKey]);
      active.members.push({...m,taskId});
      const actor=memberOf(state,m.accountId);actor.lastSeenMs=at;actor.disconnected=false;
    }
    state.active=active;return clone(scenario);
  }
  async function finalize(q,row,state,members,accounts,at,cancelled=false){
    if(state.receipt||!state.active)return [];
    const active=state.active;
    const terminal=cancelled||at>=active.deadlineMs||active.members.every(a=>{
      const m=members.find(m=>m.account_id===a.accountId),actor=memberOf(state,a.accountId);
      return !m||actor?.withdrawn||actor?.disconnected||m.submitted_at;
    });
    if(!terminal)return [];
    const stored=active.members.map(a=>{const m=members.find(m=>m.account_id===a.accountId);return {accountId:a.accountId,role:a.role,log:m?.log??[],submittedAt:m?.submitted_at?new Date(m.submitted_at).getTime():null};});
    const evaluations=tourEvaluations(tables,row.scenario,active,stored,at);
    state.terminal??={version:VERSION,finishedAtMs:at,evaluations:clone(evaluations),logsHash:hash(stored),scenarioHash:hash(row.scenario),cancelled};
    // Persist and re-read the immutable mixed terminal proof under account and
    // shift locks. Placeholder status/result is deliberately not a pay marker.
    await q.query("UPDATE v2_jobs4_mixed_shift SET state=$2 WHERE kind='tour_photo' AND id=$1",[row.id,JSON.stringify(state)]);
    const persisted=await shiftOf(q,row.id);
    if(persisted.state.receipt){state.receipt=clone(persisted.state.receipt);return [];}
    const terminalProof=persisted.state.terminal,inputs=[],proofs=new Map(),tasks=new Map();
    for(const a of [...active.members].sort((a,b)=>a.accountId.localeCompare(b.accountId))){
      const task=await q.one(`SELECT t.* FROM v2_jobs4_task t WHERE account_id=$1 AND task_id=$2 AND
        EXISTS(SELECT 1 FROM v2_jobs4_mixed_shift s WHERE s.id=$3 AND s.kind='tour_photo') FOR UPDATE`,[a.accountId,a.taskId,row.id]);
      if(!task&&accounts.get(a.accountId)||task&&(task.task?.kind!==KIND||task.task.shiftId!==row.id))fail('tour_reservation_missing',503);
      tasks.set(a.accountId,task);
    }
    for(const a of active.members){
      const m=members.find(m=>m.account_id===a.accountId),actor=memberOf(state,a.accountId),jobId=TOUR_ROLE_JOBS[a.role];
      const ctx=await context(q,a.accountId,accounts,at),old=accounts.get(a.accountId)?await seedLegacyXpSql(q,a.accountId,jobId,tables,at):{xp:0},proof=terminalProof.evaluations[a.role];
      const inParty=!!await partyMember(q,a.accountId,row.party_id),eligible=ctx.eligible&&inParty;
      const afkMs=Math.max(proof.afkMs,Number.isFinite(ctx.jobIdleMs)&&ctx.jobIdleMs>=0?ctx.jobIdleMs:0);
      const unavailable=!m||!accounts.get(a.accountId)||!inParty||actor?.disconnected||actor?.withdrawn||cancelled;
      const evaluation={valid:proof.valid&&eligible&&!unavailable,quality:proof.quality,verifiedMinutes:proof.verifiedMinutes,flags:proof.flags};
      const h=await history(q,a.accountId,jobId,at);
      inputs.push({accountId:a.accountId,role:a.role,npc:false,withdrawn:!!unavailable,verified:eligible,evaluation,xp:Number(old.xp),
        hasVenue:ctx.venues?.includes(jobId)===true,deviceId:a.deviceKey,afkMs,...h,accountAgeMs:ctx.accountAgeMs,
        playedMinutesToday:vnDay(active.fromMs)===vnDay(at)?a.playedMinutesStart:ctx.playedMinutesToday,isMinor:isMinor(ctx.age),modifiers:a.modifiers});
      proofs.set(a.accountId,{...proof,afkMs,oldXp:Number(old.xp),flags:[...proof.flags,...(!eligible?['not_eligible']:[]),...(!m?['missing_member']:[]),
        ...(!accounts.get(a.accountId)?['missing_account']:[]),...(actor?.disconnected?['disconnected']:[]),...(cancelled?['cancelled']:[])]});
    }
    for(const role of Object.keys(TOUR_ROLE_JOBS)) if(!inputs.some(m=>m.role===role)) inputs.push({accountId:null,role,npc:true,withdrawn:true,verified:false,
      evaluation:{valid:false,quality:0,flags:['npc'],verifiedMinutes:0},xp:0,hasVenue:false,deviceId:null,afkMs:0,earnedToday:0,
      minutesWorkedToday:0,accountAgeMs:0,playedMinutesToday:0,isMinor:false,modifiers:[]});
    const plan=planMixedSettlement({roleJobs:TOUR_ROLE_JOBS,members:inputs,tables});
    if(plan.ok===false||!Number.isFinite(plan.quality))fail('tour_planner_contract',503);
    const results=[];
    for(const reward of plan.members){
      if(!reward.accountId){results.push({version:VERSION,accountId:null,taskId:null,jobId:reward.jobId,role:reward.role,rank:reward.rank,finished:true,valid:false,
        quality:0,flags:[...reward.flags],money:0,jobXp:0,verifiedMinutes:0,groupRealPlayers:0,groupBonus:0,talentXpMul:1,u18Active:false,replay:false});continue;}
      const a=active.members.find(a=>a.accountId===reward.accountId),proof=proofs.get(a.accountId),task=tasks.get(a.accountId),xp=proof.oldXp+reward.jobXp;
      const rank=jobRankState(tables,{jobId:reward.jobId,xp,hasVenue:a.hasVenue});
      if(reward.money>0)await ledger(q,a.accountId,'job4:'+a.taskId,'job4_wage',reward.money,reward.jobId,'income');
      if(accounts.get(a.accountId))await q.query('UPDATE v2_job_xp SET xp=$3,level=$4,updated_at=$5 WHERE account_id=$1 AND job_id=$2',[a.accountId,reward.jobId,xp,rank.level,new Date(at)]);
      const result={version:VERSION,accountId:a.accountId,taskId:a.taskId,jobId:reward.jobId,rank:reward.rank,finished:true,valid:reward.valid,
        quality:reward.valid?reward.quality:0,flags:[...new Set([...proof.flags,...reward.flags])],money:reward.money,jobXp:reward.jobXp,
        verifiedMinutes:reward.verifiedMinutes,groupRealPlayers:reward.groupRealPlayers,groupBonus:reward.groupBonus,level:rank.level,
        talentXpMul:reward.talentXpMul,u18Active:reward.u18Active,revision:Number(task?.revision??0)+1,fromMs:proof.fromMs,toMs:proof.toMs,
        afkMs:proof.afkMs,eventsHash:proof.eventsHash,replay:false};
      if(task)await q.query(`UPDATE v2_jobs4_task t SET job_id=$3,status='done',quality=$4,valid=$5,flags=$6,wage=$7,xp=$8,finished_at=$9,revision=revision+1,
        result=$10,events_hash=$11,from_ms=$12,to_ms=$13,active_seconds=$14,job_xp=$8,talent_xp_mul=$15,u18_active=$16,evaluation=$17,submitted_at=$18
        WHERE account_id=$1 AND task_id=$2 AND EXISTS(SELECT 1 FROM v2_jobs4_mixed_shift s WHERE s.id=$19 AND s.kind='tour_photo')`,
        [a.accountId,a.taskId,reward.jobId,result.quality,result.valid,JSON.stringify(result.flags),result.money,result.jobXp,new Date(at),JSON.stringify(result),
          proof.eventsHash,proof.fromMs,proof.toMs,result.verifiedMinutes*60,result.talentXpMul,result.u18Active,JSON.stringify(terminalProof.evaluations[a.role]),
          members.find(m=>m.account_id===a.accountId)?.submitted_at??null,row.id]);
      await q.query(`UPDATE v2_jobs4_mixed_member m SET result=$3 WHERE shift_id=$1 AND account_id=$2 AND
        EXISTS(SELECT 1 FROM v2_jobs4_mixed_shift s WHERE s.id=m.shift_id AND s.kind='tour_photo')`,[row.id,a.accountId,JSON.stringify(result)]);
      results.push(result);
    }
    state.receipt={version:VERSION,finishedAtMs:terminalProof.finishedAtMs,quality:plan.quality,valid:plan.valid,
      evaluations:clone(terminalProof.evaluations),inputs,results,logsHash:terminalProof.logsHash,scenarioHash:terminalProof.scenarioHash};
    return results;
  }
  async function emit(results){
    for(const r of results){
      // Match G2 pay.js: invalid evaluations have quality zero and emit nothing.
      if(!r.valid)continue;
      const payload={accountId:r.accountId,shiftId:r.taskId,jobId:r.jobId,quality:r.quality,valid:true,amount:r.money};
      try{if(validateBusEvent('v2.shift.done',payload)!==true)throw Error('tour_bus_contract');await bus?.emit('v2.shift.done',payload);}
      catch(error){try{onEmissionError?.(error);}catch{}}
    }
  }
  async function create(id,body){
    account(id);tourValidate('create',body,tables);await warm([id]);const at=clock();
    return db.tx(async q=>{
      const accounts=await lockAccounts(q,[id]);
      const party=await q.one('SELECT p.id FROM game.party p JOIN game.party_member m ON p.id=m.party_id WHERE p.leader_id=$1 AND m.account_id=$1',[id]);
      if(!party||body.role!=='huong_dan')fail('forbidden',403);
      const old=await q.one("SELECT * FROM v2_jobs4_mixed_shift WHERE kind='tour_photo' AND leader=$1 AND state#>>'{create,reqId}'=$2",[id,body.reqId]);
      if(old){if(old.party_id!==party.id)fail('not_found',404);if(old.state.create.hash!==hash(body))fail('idempotency_conflict',409);return reply(old,old.state,id,true);}
      const ctx=await context(q,id,accounts,at);requireEligible(ctx);if(!present(id,id))fail('not_eligible',403);
      await workSlot(q,id,at);await rankFor(q,id,'huong_dan',ctx,at);
      const seed=await seedOf();if(typeof seed!=='string'&&typeof seed!=='number'||String(seed).length<1||String(seed).length>160)fail('invalid_seed',503);
      const shiftId=randomUUID(),state={version:VERSION,members:[{accountId:id,role:'huong_dan',withdrawn:false,disconnected:false,lastSeenMs:at}],
        active:null,terminal:null,receipt:null,requests:[],create:{version:VERSION,reqId:body.reqId,hash:hash(body)},openUntilMs:at+TOUR_LIMITS.lobbyMs,lastNowMs:at};
      const row=await q.one(`INSERT INTO v2_jobs4_mixed_shift(id,kind,leader,party_id,seed,state,expires_at)
        VALUES($1,'tour_photo',$2,$3,$4,$5,$6) RETURNING *`,[shiftId,id,party.id,String(seed),JSON.stringify(state),new Date(state.openUntilMs)]);
      await q.query(`INSERT INTO v2_jobs4_mixed_member(shift_id,account_id,role,device_key)
        SELECT $1,$2,'huong_dan',$3 WHERE EXISTS(SELECT 1 FROM v2_jobs4_mixed_shift s WHERE s.id=$1 AND s.kind='tour_photo')`,[shiftId,id,await deviceOf(id)]);
      return reply(row,state,id);
    });
  }
  async function transition(id,op,body){
    account(id);tourValidate(op,body,tables);
    for(let attempt=0;attempt<4;attempt++){
      const before=await shiftOf(db,body.shiftId);if(!before)fail('not_found',404);
      const snapshot=await membersOf(db,before.id),prior=before.state.members?.find(m=>m.accountId===id);
      if((op!=='join'&&!prior)||!await partyMember(db,id,before.party_id))fail('not_found',404);
      const ids=sorted([before.leader,id,...snapshot.map(m=>m.account_id),...(before.state.active?.members??[]).map(m=>m.accountId)]);
      await warm(ids);const at=clock();
      try{
        const outcome=await db.tx(async q=>{
          const accounts=await lockAccounts(q,ids),row=await shiftOf(q,before.id,true);
          if(!row)fail('not_found',404);
          const members=await membersOf(q,row.id);
          if(tourCanonical(roster(members))!==tourCanonical(roster(snapshot))||row.state.membershipRevision!==before.state.membershipRevision||
            (row.state.active?.members??[]).some(m=>!ids.includes(m.accountId)))throw Object.assign(Error('membership_changed'),{retryTour:true});
          const state=clone(row.state),member=memberOf(state,id);
          if((op!=='join'&&!member)||!await partyMember(q,id,row.party_id))fail('not_found',404);
          if(accounts.get(id)?.status!=='active')fail('unauthorized',401);
          if(['start','cancel'].includes(op)&&!await partyLeader(q,row,id))fail('forbidden',403);
          if(op==='submit'&&!state.active?.members.some(m=>m.accountId===id&&m.taskId===body.taskId))fail('not_found',404);
          if(op!=='state'&&receipt(state,id,op,body))return {response:reply(row,state,id,true),completed:[]};
          if(state.receipt||row.status==='cancelled')return {response:reply(row,state,id,op!=='state'),completed:[]};
          if(op!=='state'&&body.revision!==Number(row.revision))fail('stale_revision',409);
          if(at<state.lastNowMs)fail('service_unavailable',503);
          let status=row.status,scenario=row.scenario,completed=[];
          if(op==='join'){
            if(row.status!=='open'||at>=state.openUntilMs)fail('not_eligible',403);
            if(body.role!=='tho_anh'||members.some(m=>m.role===body.role&&m.account_id!==id))fail('role_taken',409);
            const ctx=await context(q,id,accounts,at);requireEligible(ctx);if(!present(row.leader,id))fail('not_eligible',403);
            if(member&&!member.withdrawn){if(member.role!==body.role)fail('role_taken',409);return {response:reply(row,state,id,true),completed:[]};}
            await workSlot(q,id,at,row.id);await rankFor(q,id,body.role,ctx,at);
            if(member){member.withdrawn=false;member.disconnected=false;member.lastSeenMs=at;}
            else{
              await q.query(`INSERT INTO v2_jobs4_mixed_member(shift_id,account_id,role,device_key)
                SELECT $1,$2,$3,$4 WHERE EXISTS(SELECT 1 FROM v2_jobs4_mixed_shift s WHERE s.id=$1 AND s.kind='tour_photo')`,[row.id,id,body.role,await deviceOf(id)]);
              state.members.push({accountId:id,role:body.role,withdrawn:false,disconnected:false,lastSeenMs:at});
            }
            state.membershipRevision=(state.membershipRevision??0)+1;
          }else if(op==='start'){
            scenario=await begin(q,row,state,members,accounts,at);status='running';
          }else{
            // Authorization and command checks above precede all lazy mutation.
            status=recover(row,state,members,at);
            const due=state.active&&at>=state.active.deadlineMs;
            if(op==='submit'&&!due){
              const actor=memberOf(state,id),m=members.find(m=>m.account_id===id),active=state.active.members.find(m=>m.accountId===id);
              if(!m||actor.withdrawn||actor.disconnected)fail('forbidden',403);
              const ctx=await context(q,id,accounts,at);requireEligible(ctx);
              if(status!=='running')fail('not_eligible',403);
              if(m.submitted_at){if(tourCanonical(m.log)!==tourCanonical(body.events))fail('idempotency_conflict',409);return {response:reply(row,state,id,true),completed:[]};}
              const inner=taskFor(scenario,active.role);
              if((at-state.active.fromMs)/1000<pluginFor(active.role).minDurationS(inner))fail('not_eligible',403);
              await q.query(`UPDATE v2_jobs4_mixed_member m SET log=$3,submitted_at=$4 WHERE shift_id=$1 AND account_id=$2 AND task_id=$5
                AND EXISTS(SELECT 1 FROM v2_jobs4_mixed_shift s WHERE s.id=m.shift_id AND s.kind='tour_photo')`,[row.id,id,JSON.stringify(body.events),new Date(at),body.taskId]);
              // Share only committed geometry actions with the photographer;
              // quiz/story answers and the issued task remain private/immutable.
              if(active.role==='huong_dan')state.guideActions=clone(body.events.filter(e=>['walk_start','walk_end','gather'].includes(e.kind)));
            }else if(op==='leave'&&!due){
              member.withdrawn=true;state.membershipRevision=(state.membershipRevision??0)+1;
              if(id===row.leader)status='cancelled';
            }else if(op==='cancel'&&!due)status='cancelled';
            if(state.active){
              const refreshed=await membersOf(q,row.id);
              completed=await finalize(q,{...row,scenario},state,refreshed,accounts,at,status==='cancelled');
              if(state.receipt&&status!=='cancelled')status='done';
            }
          }
          if(op!=='state')remember(state,id,op,body);
          // Refresh only this authenticated caller, after disconnect detection.
          const actor=memberOf(state,id);if(actor)actor.lastSeenMs=at;
          const next=await save(q,row,state,status,at,scenario);
          return {response:reply(next,state,id),completed};
        });
        await emit(outcome.completed);return outcome.response;
      }catch(error){if(error.retryTour&&attempt<3)continue;if(error.retryTour)fail('stale_revision',409);throw error;}
    }
  }
  async function finalizeDue(at=clock()) {
    if(!Number.isSafeInteger(at)||at<0)fail('service_unavailable',503);
    const rows=(await db.query("SELECT id FROM v2_jobs4_mixed_shift WHERE kind='tour_photo' AND status IN ('open','running') AND expires_at<=$1 ORDER BY expires_at,id LIMIT 100",[new Date(at)])).rows;
    const results=[];
    for(const item of rows){
      for(let attempt=0;attempt<4;attempt++){
        const before=await shiftOf(db,item.id);if(!before)break;
        const snapshot=await membersOf(db,item.id),ids=sorted([before.leader,...snapshot.map(m=>m.account_id),
          ...(before.state.active?.members??[]).map(m=>m.accountId)]);
        await warm(ids);
        try{
          const outcome=await db.tx(async q=>{
            const accounts=await lockAccounts(q,ids),row=await shiftOf(q,item.id,true);
            if(!row)return null;
            const state=clone(row.state),members=await membersOf(q,row.id);
            if(tourCanonical(roster(members))!==tourCanonical(roster(snapshot))||state.membershipRevision!==before.state.membershipRevision||
              (state.active?.members??[]).some(m=>!ids.includes(m.accountId)))throw Object.assign(Error('membership_changed'),{retryTour:true});
            if(state.receipt)return {shiftId:row.id,replay:true,completed:[]};
            if(!['open','running'].includes(row.status)||new Date(row.expires_at).getTime()>at)return null;
            if(at<state.lastNowMs)fail('service_unavailable',503);
            const status=recover(row,state,members,at);
            const completed=state.active?await finalize(q,row,state,members,accounts,at):[];
            const next=await save(q,row,state,state.receipt?'done':status,at,row.scenario);
            return {shiftId:next.id,finalized:completed.filter(r=>r.accountId).length,completed};
          });
          if(outcome){await emit(outcome.completed);const {completed,...result}=outcome;results.push(result);}
          break;
        }catch(error){if(error.retryTour&&attempt<3)continue;if(error.retryTour)fail('stale_revision',409);throw error;}
      }
    }
    return results;
  }
  return Object.freeze({create,finalizeDue,...Object.fromEntries(['join','leave','start','submit','cancel','state'].map(op=>[op,(id,body)=>transition(id,op,body)]))});
}

export async function register(app,opts={}){
  if(opts.enabled===false)return;
  if((opts.enabled??app.config?.v2?.enabled??parseBool(process.env.V2_ENABLED))!==true)return;
  const tourReadLimiter = createKeyedLimiter({ rate: 8, burst: 40 }); // LIMITS.platformRead
  const tourWriteLimiter = createKeyedLimiter({ rate: 2, burst: 12 }); // LIMITS.platformWrite
  const get=name=>app.has(name)?app.get(name):null;
  const tables=opts.tables??Object.fromEntries(['economy','ranks','jobs'].map(name=>[name,JSON.parse(fs.readFileSync(new URL(`../../../../content/v2/${name}.json`,import.meta.url),'utf8'))]));
  const tour=createTourPhoto({...opts,db:opts.db??app.db,tables,now:opts.now??(()=>app.nowMs?.()??Date.now()),bus:opts.bus??v2bus,
    serviceCtx:opts.serviceCtx??((q,id)=>get('jobs4Service')?.serviceCtx(q,id)??{soUnlocked:[]}),
    authority:opts.authority??{context:(id,options)=>get('quest3Authority')?.context(id,options),sessionOf:id=>get('social')?.sessionOf(id),deviceIdOf:id=>opts.deviceIdOf?.(id)},
    playtime:opts.playtime??{usedTodayS:(id,options)=>get('playtime')?.usedTodayS(id,options)}});
  let stopped=false;app.provide('tourPhoto',tour);app.onStop(()=>{stopped=true;});
  async function identity(req){
    if(stopped)throw httpError(503,'service_unavailable');
    const header=req.headers?.authorization??'',token=header.startsWith('Bearer ')?header.slice(7).trim():'';
    const auth=get('auth');if(!token||token.length>4096||!auth)throw httpError(401,'unauthorized');
    const claims=await Promise.resolve().then(()=>auth.verifyAccess(token)).catch(()=>null);if(!isUuid(claims?.sub))throw httpError(401,'unauthorized');
    const row=await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1',[claims.sub]);
    if(row?.status!=='active')throw httpError(401,'unauthorized');if(row.age_band==='u12')throw httpError(403,'not_eligible');
    const ctx=await(opts.authority??get('quest3Authority'))?.context(claims.sub);
    if(!ctx)throw httpError(503,'service_unavailable');if(ctx.canPlay!==true||ctx.dailyLimitReached===true)throw httpError(403,'not_eligible');
    const seconds=await(opts.playtime??get('playtime'))?.usedTodayS(claims.sub);
    if(isMinor(row.age_band)&&(!Number.isFinite(seconds)||seconds<0||seconds/60>=tables.economy.u18.dailyLimitMinutes))throw httpError(403,'not_eligible');
    return claims.sub;
  }
  async function safe(work){try{return await work();}catch(error){throw httpError(error.status??503,error.status?error.message:'service_unavailable');}}
  app.http.get('/v1/jobs4/service/tour/state',req=>safe(async()=>{
    const id=await identity(req),query=req.queryObj??{};
    if(!tourReadLimiter.take(id))throw httpError(429,'rate_limited');
    if(Buffer.byteLength(req.query??'')>TOUR_LIMITS.smallBytes||req.query!=null&&[...new URLSearchParams(req.query).keys()].length!==Object.keys(query).length)fail('bad_request');
    return tour.state(id,query);
  }));
  for(const op of ['create','join','leave','start','submit','cancel'])app.http.post('/v1/jobs4/service/tour/'+op,req=>safe(async()=>{
    const id=await identity(req);
    if(!tourWriteLimiter.take(id))throw httpError(429,'rate_limited');
    if(req.query)fail('bad_request');return tour[op](id,req.json);
  }),{bodyLimit:op==='submit'?TOUR_LIMITS.bodyBytes:TOUR_LIMITS.smallBytes});
  return tour;
}
