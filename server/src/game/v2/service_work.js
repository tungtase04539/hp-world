import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {i1Server} from './integration/server.js';
import {ORDER_TTL_MS,PRESENCE_KINDS} from '../services.js';
import {createKeyedLimiter} from '../ratelimit.js';
import {isUuid} from '../../chat/util.js';
import {httpError} from '../../http/router.js';
import {seedLegacyXp,lockAccounts} from '../jobs4/task.js';
import {verifyTask} from '../jobs4/verify.js';
import {jobRankState,shiftWindowOpen,shiftModifiers} from '../../../../js/shared/v2/jobs/rank.js';
import {normalizeLog,logLimits,eventsHash} from '../../../../js/shared/v2/jobs/score_util.js';
import {gameTime,vnDay} from '../../../../js/shared/v2/clock.js';
import {RIDE} from '../../../../js/shared/constants.js';

export const SERVICE_WORK_V1 = 'g11.service-work.v1';
const JOBS=Object.freeze({repair:'sua_xe',photo:'chup_anh',tour:'huong_dan'});
const BODY_LIMIT=256*1024;
const routeLimiters=new WeakMap();
const plain=v=>v!==null&&typeof v==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
const ms=v=>new Date(v).getTime();
const sha=v=>createHash('sha256').update(v).digest('hex');
const fail=(code,status=409)=>{throw httpError(status,code);};
const taskId=v=>typeof v==='string'&&/^j4:[0-9a-f-]{36}$/.test(v)&&isUuid(v.slice(3));
const scalar=v=>typeof v==='number'&&Number.isFinite(v)||typeof v==='string'&&/^[a-z0-9_.:-]{1,64}$/.test(v);
const forbidden=new Set(['__proto__','prototype','constructor','score','quality','seconds','minutes','time','rank',
 'payment','price','wage','xp','seed','events','job_id','buyer_id','seller_id','accepted_at','expires_at','submitted_at',
 'duration','duration_s','active_seconds','verified_minutes','order_id','jobid','buyerid','sellerid',
 'acceptedat','expiresat','submittedat','elapsed','elapsed_s','timestamp','now','version']);
const canonical=v=>JSON.stringify(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)));
function targetBody(v,withTask=false){
 if(!plain(v)||Object.keys(v).length>(withTask?8:7)||Buffer.byteLength(JSON.stringify(v))>256||
  Object.entries(v).some(([k,x])=>!/^[a-z][a-z0-9_]{0,31}$/.test(k)||forbidden.has(k)||k==='task_id'&&!withTask||!scalar(x)))fail('bad_request',400);
 if(withTask&&!taskId(v.task_id))fail('bad_request',400);
 return structuredClone(v);
}
function exact(input,keys){
 if(!plain(input)||Object.keys(input).length!==keys.length||keys.some(k=>!Object.hasOwn(input,k)))fail('bad_request',400);
 if(Buffer.byteLength(JSON.stringify(input))>BODY_LIMIT)fail('bad_request',400);
}
function actor(id){if(!isUuid(id))fail('unauthorized',401);return id.toLowerCase();}

/** Call only after the feature's ctx.enabled===false early return. No host
 * service other than v2services is touched until the deferred link executes. */
export function registerServiceProvider(app,kind,p){
 if(app.has('v2services'))app.get('v2services').registerProvider(kind,p);
 else i1Server(app).link('svc_'+kind,async()=>app.get('v2services').registerProvider(kind,p));
}

/** Online-only G6 evidence reservation. Construction installs nothing. All q
 * ports below use the caller's transaction; only prepare/submit/cancel own tx.
 * makeInnerTask is a trusted server callback returning host.makeOffer's shape. */
export function createServiceWork({app,kind,jobId,reservedJobId,host,tables,makeInnerTask,extraIds=[]}){
 if(!Object.hasOwn(JOBS,kind)||JOBS[kind]!==jobId||reservedJobId!=='svc_'+kind||
  !host?.plugin?.(jobId)||!tables?.economy||!tables?.jobs||!tables?.ranks||
  makeInnerTask!==undefined&&typeof makeInnerTask!=='function'||!Array.isArray(extraIds)||extraIds.length>8||
  new Set(extraIds).size!==extraIds.length||extraIds.some(k=>typeof k!=='string'||!/^photoId$/.test(k)||kind!=='photo'))throw TypeError('service_work_dependencies');
 const extras=Object.freeze([...extraIds]),get=name=>app.has(name)?app.get(name):null;
 const clock=()=>{const at=Math.floor(app.nowMs?.()??Date.now());if(!Number.isSafeInteger(at)||at<0)fail('service_unavailable',503);return at;};
 const session=id=>get('social')?.sessionOf?.(id)??get('sessions')?.byAccount?.get(id)??get('sessions')?.get?.(id);
 const fresh=(s,at)=>s?.state==='active'&&s.entity&&!s.v?.pending&&Number.isFinite(s.lastAcceptT)&&
  at>=s.lastAcceptT&&at-s.lastAcceptT<=2500&&[s.entity.x,s.entity.z].every(Number.isFinite);
 function recheck(warmed){
  const at=clock();
  for(const [id,w]of warmed)if(session(id)!==w.s||w.s.id!==w.sid||!fresh(w.s,at)||
   get('quest3Authority')!==w.authority||get('playtime')!==w.playtime)fail('not_eligible',403);
 }
 async function warm(ids){
  const authority=get('quest3Authority'),playtime=get('playtime');
  if(typeof authority?.context!=='function')fail('service_unavailable',503);
  const warmed=new Map(),initial=new Map(ids.map(id=>[id,{s:session(id),sid:session(id)?.id}]));
  for(const id of [...new Set(ids)].sort()){
   const {s,sid}=initial.get(id),ctx=await authority.context(id),used=await playtime?.usedTodayS?.(id);
   if(!s||session(id)!==s||s.id!==sid||ctx?.canPlay!==true||ctx.dailyLimitReached)fail('not_eligible',403);
   warmed.set(id,{s,sid,ctx,used,authority,playtime});
  }
  return warmed;
 }
 async function context(q,id,warmed,at){
  const row=await q.one('SELECT status,age_band,created_at FROM accounts WHERE id=$1',[id]),w=warmed?.get(id),s=session(id);
  if(row?.status!=='active'||!['16-17','18+'].includes(row.age_band))fail('not_eligible',403);
  if(!fresh(s,at)||w&&(s!==w.s||s.id!==w.sid||get('quest3Authority')!==w.authority||get('playtime')!==w.playtime))fail('not_eligible',403);
  // Legacy authority.context may use global db. Never invoke it from here.
  // G11's q-only ports can still recheck an available transactional authority.
  const authority=w?.authority??get('quest3Authority'),playtime=w?.playtime??get('playtime');
  const transactional=typeof authority?.contextInTx==='function';
  const ctx=transactional?await authority.contextInTx(q,id):w?.ctx;
  if((w||transactional)&&(ctx?.canPlay!==true||ctx.dailyLimitReached||ctx.sessionId!==undefined&&ctx.sessionId!==s.id))fail('not_eligible',403);
  const persisted=Number((await q.one('SELECT seconds FROM playtime_daily WHERE account_id=$1 AND day=$2',[id,vnDay(at)]))?.seconds??0);
  const current=playtime?.usedTodaySInTx?await playtime.usedTodaySInTx(q,id):w?.used;
  const used=Math.max(persisted,Number.isFinite(current)&&current>=0?current:0);
  if(row.age_band==='16-17'&&((w||playtime?.usedTodaySInTx)&&(!Number.isFinite(current)||current<0)||used>=tables.economy.u18.dailyLimitMinutes*60))fail('not_eligible',403);
  if(session(id)!==s||!fresh(s,clock())||w&&(get('quest3Authority')!==w.authority||get('playtime')!==w.playtime))fail('not_eligible',403);
  const idle=s&&Number.isFinite(s.questJobActionAt)&&at>=s.questJobActionAt&&at-s.questJobActionAt<5000?s.questJobIdleMs:
   s&&Number.isFinite(s.lastActiveMs)?at-s.lastActiveMs:ctx?.jobIdleMs;
  return {...ctx,age:row.age_band,accountCreatedAt:ms(row.created_at),playedMinutesToday:used/60,
   jobIdleMs:idle,position:s?.entity?{x:s.entity.x,z:s.entity.z}:ctx?.position};
 }
 function present(sellerId,buyerId,at){
  const a=session(sellerId),b=session(buyerId),channel=s=>Number.isInteger(Number(s?.channel))&&Number(s.channel)>=1?Number(s.channel):1;
  if(!fresh(a,at)||!fresh(b,at)||channel(a)!==channel(b)||Math.hypot(a.entity.x-b.entity.x,a.entity.z-b.entity.z)>RIDE.ASK_R)fail('seller_busy');
 }
 const find=(q,sellerId,id,lock=false)=>q.one(`SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2${lock?' FOR UPDATE':''}`,[sellerId,id]);
 function reservation(row,sellerId,id){
  if(!row||row.account_id!==sellerId||row.task_id!==id||row.job_id!==reservedJobId||row.group_id!==null||
   row.task?.kind!==kind||row.task.version!==SERVICE_WORK_V1||!isUuid(row.task.buyerId)||!plain(row.task.innerTask)||
   row.accepted_at===null||!Number.isFinite(ms(row.accepted_at))||!Number.isFinite(ms(row.expires_at))||
   ms(row.expires_at)<=ms(row.accepted_at)||ms(row.expires_at)>ms(row.accepted_at)+ORDER_TTL_MS||
   Number(row.min_duration_s)!==(ms(row.expires_at)-ms(row.accepted_at))/1000||
   !plain(row.settlement_context?.target)||!Number.isFinite(row.settlement_context.innerMin)||row.settlement_context.innerMin<=0)fail('work_missing',404);
  if(row.task.buyerId===sellerId)fail('work_missing',404);
  return row;
 }
 function live(row,at){if(row.status!=='accepted'||ms(row.expires_at)<=at)fail('not_eligible',403);}
 function matches(row,input){
  if(input.kind!==undefined&&input.kind!==kind||row.task.buyerId!==input.buyerId)fail('work_mismatch');
  const {task_id:ignored,...target}=targetBody(input.target,true);
  if(canonical(target)!==canonical(row.settlement_context.target))fail('work_mismatch');
 }
 async function accounts(q,sellerId,buyerId,warmed,at,lock=true){
  if(lock)await lockAccounts(q,[sellerId,buyerId]);
  const ctx=await context(q,sellerId,warmed,at);await context(q,buyerId,warmed,at);
  // A q-aware authority callback can yield. Check both session identities again
  // after all awaited reads, before task generation or proof persistence.
  if(warmed)recheck(warmed);
  return ctx;
 }
 async function readForQuote(q,input){
  if(!plain(input)||!isUuid(input.sellerId)||!isUuid(input.buyerId))fail('bad_request',400);
  const target=targetBody(input.target,true),row=reservation(await find(q,input.sellerId,target.task_id),input.sellerId,target.task_id),at=clock();
  live(row,at);matches(row,input);if(row.task.boundOrderId!==null)fail('order_bound');
  await accounts(q,input.sellerId,input.buyerId,null,at,false);present(input.sellerId,input.buyerId,at);
  return {taskId:row.task_id,kind,jobId,buyerId:row.task.buyerId,target:structuredClone(row.settlement_context.target),expiresAt:ms(row.expires_at)};
 }
 async function bindOpenOrder(q,{sellerId,taskId:id}){
  sellerId=actor(sellerId);if(!taskId(id))fail('bad_request',400);
  const first=reservation(await find(q,sellerId,id),sellerId,id);
  await lockAccounts(q,[sellerId,first.task.buyerId]);const at=clock();
  await accounts(q,sellerId,first.task.buyerId,null,at,false);
  const row=reservation(await find(q,sellerId,id,true),sellerId,id);live(row,at);present(sellerId,row.task.buyerId,at);
  const orders=(await q.query(`SELECT * FROM v2_service_order WHERE status='open' AND expires_at>$3 AND
   ((seller_id=$1 AND kind=ANY($4::text[])) OR buyer_id=$2) ORDER BY id FOR UPDATE`,
   [sellerId,row.task.buyerId,new Date(at),PRESENCE_KINDS])).rows;
  if(orders.length!==1)fail(orders.length?'order_conflict':'order_missing',orders.length?409:404);
  const order=orders[0];
  if(order.seller_id!==sellerId||order.buyer_id!==row.task.buyerId||order.kind!==kind||order.job_id!==jobId||order.target.task_id!==id)fail('order_mismatch');
  matches(row,{buyerId:order.buyer_id,target:order.target,kind:order.kind});
  if(row.task.boundOrderId!==null&&row.task.boundOrderId!==order.id)fail('order_bound');
  if(ms(order.created_at)<ms(row.accepted_at))fail('order_mismatch');
  if(row.task.boundOrderId===null)await q.query('UPDATE v2_jobs4_task SET task=$3,revision=revision+1 WHERE account_id=$1 AND task_id=$2',
   [sellerId,id,JSON.stringify({...row.task,boundOrderId:order.id})]);
  return {taskId:id,orderId:order.id};
 }
 async function verified(q,input,lock=false){
  const supplied=input?.order;
  if(!plain(supplied)||!isUuid(supplied.id))fail('bad_request',400);
  if(lock){
   const before=await q.one('SELECT buyer_id,seller_id FROM v2_service_order WHERE id=$1',[supplied.id]);
   if(!before)fail('order_missing',404);await lockAccounts(q,[before.buyer_id,before.seller_id]);
  }
  const order=await q.one('SELECT * FROM v2_service_order WHERE id=$1'+(lock?' FOR UPDATE':''),[supplied.id]);
  if(!order)fail('order_missing',404);
  if(order.kind!==kind||order.job_id!==jobId||!taskId(order.target?.task_id))fail('order_mismatch');
  for(const [snake,camel] of [['buyer_id','buyerId'],['seller_id','sellerId']]){
   if(supplied[snake]!==undefined&&supplied[snake]!==order[snake]||supplied[camel]!==undefined&&supplied[camel]!==order[snake])fail('order_mismatch');
  }
  if(supplied.kind!==undefined&&supplied.kind!==kind||supplied.target!==undefined&&canonical(supplied.target)!==canonical(order.target))fail('order_mismatch');
  const row=reservation(await find(q,order.seller_id,order.target.task_id,lock),order.seller_id,order.target.task_id),at=clock();
  if(row.status==='done')fail('work_consumed');
  live(row,at);if(order.status!=='open')fail('order_closed');if(ms(order.expires_at)<=at)fail('expired');
  matches(row,{buyerId:order.buyer_id,target:order.target,kind:order.kind});
  if(row.task.boundOrderId!==order.id)fail('order_unbound');
  await accounts(q,order.seller_id,order.buyer_id,null,at,false);
  const e=row.evaluation,sc=row.settlement_context,r=row.result,submitted=ms(row.submitted_at);
  if(row.submitted_at===null||!Number.isFinite(submitted)||submitted<ms(row.accepted_at)||submitted<ms(order.created_at)||
   submitted>=ms(row.expires_at)||submitted>at||row.valid!==true||e?.valid!==true||!Number.isFinite(e.quality)||e.quality<.8||e.quality>1.25||
   !Number.isFinite(e.verifiedMinutes)||e.verifiedMinutes<0||e.verifiedMinutes*60>(submitted-ms(row.accepted_at))/1000+1e-6||
   Number(row.quality)!==Math.round(e.quality*1000)/1000||!Array.isArray(e.flags)||e.flags.includes('afk')||
   r?.taskId!==row.task_id||r.orderId!==order.id||r.quality!==e.quality||r.verifiedMinutes!==e.verifiedMinutes||r.submittedAt!==submitted||
   typeof sc.eventsJson!=='string'||sha(sc.eventsJson)!==sc.eventsSha256||eventsHash(JSON.parse(sc.eventsJson))!==row.events_hash)fail('work_unverified');
  return {row,order,proof:{taskId:row.task_id,orderId:order.id,quality:e.quality,
   seconds:Math.max(0,Math.min(e.verifiedMinutes*60,(submitted-ms(order.created_at))/1000)),
   afkMs:sc.afkMs,modifiers:structuredClone(row.modifiers),hasVenue:sc.hasVenue===true,extraIds:structuredClone(sc.extraIds)}};
 }
 async function readVerified(q,input){return (await verified(q,input)).proof;}
 async function consume(q,input){
  const {row,order}=await verified(q,input,true);
  const changed=await q.one(`UPDATE v2_jobs4_task SET status='done',finished_at=$3,wage=0,xp=0,job_xp=0,active_seconds=0,revision=revision+1
   WHERE account_id=$1 AND task_id=$2 AND status='accepted' RETURNING task_id`,[row.account_id,row.task_id,new Date(clock())]);
  if(!changed)fail('work_consumed');return {taskId:row.task_id,orderId:order.id,consumed:true};
 }
 async function workSlot(q,id,at){
  // Preserve ca_tau reservations even when due: its producer owns recovery.
  await q.query(`UPDATE v2_jobs4_task SET status='expired',revision=revision+1 WHERE account_id=$1 AND group_id IS NULL
   AND status IN ('offered','accepted') AND expires_at<=$2 AND job_id NOT IN ('ca_tau','tour_photo')
   AND COALESCE(task->>'kind','') NOT IN ('ca_tau_round','tour_photo')`,[id,new Date(at)]);
  if(await q.one("SELECT 1 FROM v2_jobs4_task WHERE account_id=$1 AND status='accepted'",[id])||
   await q.one("SELECT 1 FROM job_contracts WHERE account_id=$1 AND status='accepted' AND expires_at>$2",[id,new Date(at)]))fail('not_eligible',403);
  if(await q.one(`SELECT 1 FROM v2_jobs4_mixed_member m JOIN v2_jobs4_mixed_shift s ON s.id=m.shift_id
   WHERE m.account_id=$1 AND s.status IN ('open','running') AND s.expires_at>$2
   AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(s.state->'members') x WHERE x->>'accountId'=$1::text AND x->>'withdrawn'='true')`,[id,new Date(at)]))fail('not_eligible',403);
  if(await q.one('SELECT 1 FROM game.talent_work_slots WHERE account_id=$1 AND settled_source IS NULL AND to_ms>$2',[id,at]))fail('work_slot_conflict');
 }
 async function prepare(sellerId,input){
  sellerId=actor(sellerId);exact(input,['buyerId','target']);if(!isUuid(input.buyerId))fail('bad_request',400);
  const buyerId=input.buyerId.toLowerCase(),target=targetBody(input.target);
  if(buyerId===sellerId)fail('bad_request',400);
  const warmed=await warm([sellerId,buyerId]);
  try{return await app.db.tx(async q=>{
   await lockAccounts(q,[sellerId,buyerId]);const at=clock(),ctx=await accounts(q,sellerId,buyerId,warmed,at,false);
   present(sellerId,buyerId,at);await workSlot(q,sellerId,at);
   const xp=await seedLegacyXp(q,sellerId,jobId,tables,at),hasVenue=ctx.venues?.includes(jobId)===true;
   const rank=jobRankState(tables,{jobId,xp:Number(xp.xp),hasVenue}).rank,time=gameTime(at),gameHour=time.hour+time.minute/60;
   if(!rank||!shiftWindowOpen(tables,{jobId,rank,gameHour}))fail('not_eligible',403);
   const service=get('jobs4Service');if(!service?.serviceCtx)fail('service_unavailable',503);
   const serviceCtx=await service.serviceCtx(q,sellerId),talent=get('talentV2');
   const trusted={...ctx,...serviceCtx,...(talent?{talent:await talent.params(q,sellerId,{jobId})}:{}),now:at,nowMs:at,gameHour};
   const seed=randomBytes(4).readUInt32LE(0),id='j4:'+randomUUID();
   const offer=makeInnerTask?await makeInnerTask({app,q,kind,jobId,taskId:id,sellerId,buyerId,target:structuredClone(target),seed,rank,ctx:trusted,host,tables,now:at}):host.makeOffer({jobId,seed,rank,ctx:trusted});
   const innerTask=offer?.task,innerMin=offer?.minDurationS;
   if(offer?.ok===false||offer.jobId!==jobId||offer.rank!==rank||offer.seed!==seed||!plain(innerTask)||innerTask.jobId!==jobId||
    !Number.isFinite(innerMin)||innerMin<=0||innerMin>=ORDER_TTL_MS/1000||
    innerMin!==host.plugin(jobId).minDurationS(innerTask))fail('service_unavailable',503);
   recheck(warmed);
   const expires=at+ORDER_TTL_MS,wrapper={kind,version:SERVICE_WORK_V1,buyerId,innerTask,boundOrderId:null};
   const modifiers=shiftModifiers(tables,{jobId,gameHour,weather:trusted.weather,streetEvents:trusted.streetEvents});
   await q.query(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,accepted_at,expires_at,min_duration_s,settlement_context,modifiers,played_minutes_start)
    VALUES($1,$2,$3,$4,$5,$6,'accepted',$7,$8,$9,$10,$11,$12)`,[sellerId,id,reservedJobId,rank,String(seed),JSON.stringify(wrapper),new Date(at),new Date(expires),
    (expires-at)/1000,JSON.stringify({target,innerMin,hasVenue}),JSON.stringify(modifiers),ctx.playedMinutesToday]);
   return {taskId:id,kind,jobId,buyerId,target,task:structuredClone(innerTask),rank,seed,acceptedAt:at,expiresAt:expires,minDurationS:innerMin};
  });}catch(e){if(e.code==='23505')fail('not_eligible',403);throw e;}
 }
 function submission(input){
  exact(input,['taskId','events',...extras]);if(!taskId(input.taskId)||extras.some(k=>!scalar(input[k])||typeof input[k]!=='string'))fail('bad_request',400);
  let normalized;try{normalized=normalizeLog(input.events,logLimits(tables.jobs));}catch{fail('bad_request',400);}
  if(!Array.isArray(normalized))fail('bad_request',400);
  const eventsJson=JSON.stringify(input.events),extra=Object.fromEntries(extras.map(k=>[k,input[k]]));
  return {events:JSON.parse(eventsJson),eventsJson,extra};
 }
 async function lookup(sellerId,id){
  const row=reservation(await find(app.db,sellerId,id),sellerId,id);return row.task.buyerId;
 }
 async function submit(sellerId,input){
  sellerId=actor(sellerId);const {events,eventsJson,extra}=submission(input),id=input.taskId,buyerId=await lookup(sellerId,id),warmed=await warm([sellerId,buyerId]);
  const outcome=await app.db.tx(async q=>{
   await lockAccounts(q,[sellerId,buyerId]);const at=clock(),ctx=await accounts(q,sellerId,buyerId,warmed,at,false),row=reservation(await find(q,sellerId,id,true),sellerId,id);
   if(row.status==='accepted'&&ms(row.expires_at)<=at){await q.query("UPDATE v2_jobs4_task SET status='expired',revision=revision+1 WHERE account_id=$1 AND task_id=$2",[sellerId,id]);return {error:true};}
   live(row,at);const bound=await bindOpenOrder(q,{sellerId,taskId:id});recheck(warmed);
   if(row.submitted_at!==null){
    if(row.settlement_context.eventsJson!==eventsJson||canonical(row.settlement_context.extraIds)!==canonical(extra))fail('idempotency_conflict');
    await readVerified(q,{order:{id:bound.orderId}});return {...row.result,replay:true};
   }
   const proof=verifyTask(host,tables,{...row,job_id:jobId,task:row.task.innerTask,min_duration_s:row.settlement_context.innerMin},events,ctx,at),e=proof.evaluation;
   if(e?.valid!==true||proof.afkMs>=tables.economy.afkMs)fail('invalid_evidence',403);
   const result={taskId:id,kind,orderId:bound.orderId,submitted:true,valid:true,quality:e.quality,verifiedMinutes:e.verifiedMinutes,submittedAt:at,replay:false};
   await q.query(`UPDATE v2_jobs4_task SET evaluation=$3,events_hash=$4,submitted_at=$5,result=$6,quality=$7,valid=true,flags=$8,
    settlement_context=$9,from_ms=$10,to_ms=$11,revision=revision+1 WHERE account_id=$1 AND task_id=$2`,
    [sellerId,id,JSON.stringify(e),proof.eventsHash,new Date(at),JSON.stringify(result),e.quality,JSON.stringify(e.flags),
     JSON.stringify({...row.settlement_context,extraIds:extra,eventsJson,eventsSha256:sha(eventsJson),afkMs:proof.afkMs}),proof.fromMs,proof.toMs]);
   return result;
  });
  if(outcome.error)fail('not_eligible',403);return outcome;
 }
 async function cancel(sellerId,input){
  sellerId=actor(sellerId);exact(input,['taskId']);if(!taskId(input.taskId))fail('bad_request',400);
  const warmed=await warm([sellerId]);
  return app.db.tx(async q=>{
   await lockAccounts(q,[sellerId]);const at=clock();await context(q,sellerId,warmed,at);
   const row=reservation(await find(q,sellerId,input.taskId,true),sellerId,input.taskId);
   if(row.status==='cancelled'||row.status==='expired')return {taskId:row.task_id,status:row.status};
   if(row.status!=='accepted')fail('not_eligible',403);const status=ms(row.expires_at)<=at?'expired':'cancelled';
   await q.query('UPDATE v2_jobs4_task SET status=$3,revision=revision+1 WHERE account_id=$1 AND task_id=$2',[sellerId,row.task_id,status]);
   return {taskId:row.task_id,status};
  });
 }
 return Object.freeze({kind,jobId,reservedJobId,extraIds:extras,readForQuote,bindOpenOrder,readVerified,consume,prepare,submit,cancel});
}

/** The sole route installer; consumers call this after their enabled guard. */
export function registerServiceWorkRoutes(app,work){
 let limiter=routeLimiters.get(app);
 if(!limiter){limiter=createKeyedLimiter({rate:2,burst:15,max:20000});routeLimiters.set(app,limiter);}
 const now=()=>app.nowMs?.()??Date.now();
 async function identity(req){
  const h=req.headers.authorization??'',token=typeof h==='string'&&h.startsWith('Bearer ')?h.slice(7).trim():'';
  const claims=token&&token.length<=4096&&app.has('auth')?await app.get('auth').verifyAccess(token).catch(()=>null):null;
  if(!isUuid(claims?.sub))throw httpError(401,'unauthorized');
  if(!limiter.take(claims.sub,now()))throw httpError(429,'rate_limited');
  const a=await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1',[claims.sub]);
  if(a?.status!=='active'||!['16-17','18+'].includes(a.age_band))throw httpError(403,'not_eligible');
  if(!app.has('quest3Authority'))throw httpError(503,'service_unavailable');
  const ctx=await app.get('quest3Authority').context(claims.sub);
  if(ctx?.canPlay!==true||ctx.dailyLimitReached)throw httpError(403,'not_eligible');return claims.sub;
 }
 app.http.post('/v1/services/'+work.kind+'/work',async req=>{
  try{
   const sellerId=await identity(req),body=req.json;
   if(!plain(body)||!['prepare','submit','cancel'].includes(body.action))fail('bad_request',400);
   const {action,...input}=body;return await work[action](sellerId,input);
  }catch(e){if(e.status)throw httpError(e.status,e.message);if(e.code==='23505')throw httpError(409,'idempotency_conflict');throw httpError(503,'service_unavailable');}
 },{bodyLimit:BODY_LIMIT});
}
