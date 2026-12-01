import {SERVICE_WORK_V1} from './service_work.js';
import {ORDER_TTL_MS} from '../services.js';
import {serviceTable} from '../../../../js/shared/v2/services.js';
import {guidePlugin} from '../../../../js/shared/v2/jobs/service/guide.js';
import {tourSim} from '../../../../js/shared/v2/jobs/service/tour_sim.js';
import {isUuid} from '../../chat/util.js';
import {httpError} from '../../http/router.js';

// G6g service_tour.js presence; gateway/G11 accepted-state freshness. These
// observations are online authority, never simulated NPC customer evidence.
const RADIUS_M=40,FRESH_MS=2500,OBSERVE_MS=1000,MAX_ORDERS=1000;
const MAX_SAMPLES=Math.ceil(ORDER_TTL_MS/OBSERVE_MS)+2;
const ms=v=>new Date(v).getTime();
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const fail=(code,status=409)=>{throw httpError(status,code);};

/** G11 is the sole money writer. Construction is inert; the owning feature
 * installs observe/dispose through app.timers and app.onStop. No mixed tour
 * create/start/submit/finalize call may pay this reserved guide task. */
export function createTourServiceProvider({app,work,tables}={}){
 if(!app||work?.kind!=='tour'||work.jobId!=='huong_dan'||work.reservedJobId!=='svc_tour'||
  ['readForQuote','bindOpenOrder','readVerified','consume'].some(k=>typeof work[k]!=='function')||
  !tables?.economy?.services)throw TypeError('tour_service_dependencies');
 const bindings=new Map(),orders=new Map();let stopped=false,running;
 const get=name=>app.has(name)?app.get(name):null;
 const now=()=>Math.floor(app.nowMs?.()??Date.now());
 const session=id=>get('sessions')?.byAccount?.get(id)??get('sessions')?.get?.(id)??get('social')?.sessionOf?.(id);
 const fresh=(s,at)=>s?.state==='active'&&s.id!=null&&s.entity&&!s.v?.pending&&
  Number.isFinite(s.lastAcceptT)&&at>=s.lastAcceptT&&at-s.lastAcceptT<=FRESH_MS&&
  [s.entity.x,s.entity.z].every(Number.isFinite);
 const point=s=>({x:s.entity.x,z:s.entity.z,acceptedAt:s.lastAcceptT});
 function capture(sellerId,buyerId,at){
  const seller=session(sellerId),buyer=session(buyerId);
  if(!fresh(seller,at)||!fresh(buyer,at)||seller.channel==null||seller.channel!==buyer.channel||
   distance(seller.entity,buyer.entity)>RADIUS_M)fail('seller_busy');
  return {sellerId,buyerId,seller,buyer,sellerSessionId:seller.id,buyerSessionId:buyer.id,
   channel:seller.channel,anchor:{at,seller:point(seller),buyer:point(buyer)}};
 }
 async function sameDevice(q,buyer,seller){
  // Same SQL as G11, including revoked tokens and unknown device identities.
  // Device subjects remain inside SQL and never enter details or observations.
  return (await q.one(`WITH devices AS (
    SELECT account_id,subject AS device FROM identities WHERE provider='device' AND account_id=ANY($1::uuid[])
    UNION SELECT account_id,device_id AS device FROM refresh_tokens WHERE device_id IS NOT NULL AND account_id=ANY($1::uuid[])
  ) SELECT (NOT EXISTS(SELECT 1 FROM devices WHERE account_id=$2) OR NOT EXISTS(SELECT 1 FROM devices WHERE account_id=$3)
    OR EXISTS(SELECT 1 FROM devices a JOIN devices b ON a.device=b.device WHERE a.account_id=$2 AND b.account_id=$3)) AS same`,[[buyer,seller],buyer,seller])).same;
 }
 function sample(state,at){
  if(state.failed)return;
  const {seller,buyer}=state,previous=state.latest??state.anchor;
  if(stopped||session(state.sellerId)!==seller||session(state.buyerId)!==buyer||
   seller.id!==state.sellerSessionId||buyer.id!==state.buyerSessionId||
   seller.channel!==state.channel||buyer.channel!==state.channel||!fresh(seller,at)||!fresh(buyer,at)||
   at<previous.at||at-previous.at>FRESH_MS||distance(seller.entity,buyer.entity)>RADIUS_M){state.failed=true;return;}
  const current={at,seller:point(seller),buyer:point(buyer)},speed=state.task.tuning.maxSpeedMps;
  for(const who of ['seller','buyer']){
   const a=previous[who],b=current[who],dt=b.acceptedAt-a.acceptedAt;
   if(dt<0||distance(a,b)>speed*dt/1000+1e-6){state.failed=true;return;}
  }
  if(state.finished&&[current.seller,current.buyer].some(p=>distance(p,state.task.stops.at(-1))>state.task.parameters.ring.radiusM)){
   state.failed=true;return;
  }
  state.latest=current;
  // A duplicate timer/verify call can check presence, but cannot manufacture
  // additional time or fill an observation gap with repeated coordinates.
  if(state.samples.length&&at-state.samples.at(-1).at<OBSERVE_MS)return;
  if(state.samples.length>=MAX_SAMPLES){state.failed=true;return;}
  state.samples.push(current);
 }
 async function observeOpen(){
  if(stopped)return;
  const rows=(await app.db.query(`SELECT o.*,t.job_id AS reserved_job,t.task AS work_task,t.accepted_at AS work_accepted_at,t.submitted_at AS work_submitted_at
   FROM v2_service_order o JOIN v2_jobs4_task t ON t.account_id=o.seller_id AND t.task_id=o.target->>'task_id'
   WHERE o.kind='tour' AND o.status='open' AND o.expires_at>$1 AND t.status='accepted'
   ORDER BY o.id LIMIT $2`,[new Date(now()),MAX_ORDERS+1])).rows;
  if(stopped)return;
  const at=now(),live=new Set();
  for(const row of rows.slice(0,MAX_ORDERS)){
   const id=row.id,binding=bindings.get(row.target.task_id),task=row.work_task?.innerTask;
   live.add(id);
   if(!orders.has(id)){
    // An observer/restart cannot invent the session binding captured by the
    // quote in the very same G11 start call. Preview quotes have no samples.
    if(!binding||binding.quotedAt!==ms(row.created_at)||at-ms(row.created_at)>FRESH_MS||
     row.reserved_job!=='svc_tour'||row.job_id!=='huong_dan'||row.work_task?.version!==SERVICE_WORK_V1||
     row.work_task.kind!=='tour'||row.work_task.buyerId!==row.buyer_id||
     binding.sellerId!==row.seller_id||binding.buyerId!==row.buyer_id||
     !Number.isFinite(guidePlugin.minDurationS(task))||guidePlugin.minDurationS(task)<=0)continue;
    orders.set(id,{...binding,orderId:id,createdAt:ms(row.created_at),acceptedAt:ms(row.work_accepted_at),
     task:structuredClone(task),samples:[],failed:false});
   }
   const state=orders.get(id);
   if(state.createdAt!==ms(row.created_at)||state.sellerId!==row.seller_id||state.buyerId!==row.buyer_id||
    JSON.stringify(state.task)!==JSON.stringify(task))state.failed=true;
   if(row.work_submitted_at!==null)state.finished=true;
   sample(state,at);
  }
  for(const [id,state]of orders)if(!live.has(id)){orders.delete(id);bindings.delete(state.taskId);}
  for(const [id,b]of bindings)if(at-b.quotedAt>FRESH_MS&&!rows.some(o=>o.target.task_id===id))bindings.delete(id);
 }
 function observe(){
  if(stopped)return Promise.resolve();
  if(!running)running=observeOpen().catch(e=>{for(const s of orders.values())s.failed=true;bindings.clear();throw e;}).finally(()=>{running=null;});
  return running;
 }
 function followed(order,row){
  const state=orders.get(order.id),at=now();
  if(!state||state.taskId!==row.task_id||state.createdAt!==ms(order.created_at)||
   state.acceptedAt!==ms(row.accepted_at)||state.buyerId!==order.buyer_id||state.sellerId!==order.seller_id||
   JSON.stringify(state.task)!==JSON.stringify(row.task.innerTask))fail('tour_not_followed',403);
  state.finished=true;sample(state,at);
  if(state.failed||!state.samples.length)fail('tour_not_followed',403);
  const task=state.task,events=JSON.parse(row.settlement_context.eventsJson),last=events.at(-1);
  if(guidePlugin.score(events,task)?.valid!==true||tourSim(task,events,last?.atMs)?.ok===false)fail('invalid_evidence',403);
  const start=events[0].atMs+state.acceptedAt,end=last.atMs+state.acceptedAt;
  if(start<state.createdAt||end>ms(row.submitted_at)||
   state.samples[0].at>start+FRESH_MS||state.latest.at<end)fail('tour_not_followed',403);
  const samples=state.samples.filter(s=>s.at>=start-FRESH_MS&&s.at<=end+FRESH_MS);
  const near=(time,p,buyerRadius=task.parameters.ring.radiusM)=>samples.some(s=>Math.abs(s.at-time)<=FRESH_MS&&
   distance(s.seller,p)<=task.parameters.ring.radiusM&&distance(s.buyer,p)<=buyerRadius);
  for(const stop of task.stops){
   const actions=events.filter(e=>e.payload.stop===stop.i),walk=actions.find(e=>e.kind==='walk_start'),
    arrival=actions.find(e=>e.kind==='walk_end'),done=actions.find(e=>e.kind==='stop_done');
   if(!walk||!arrival||!done||done.atMs-arrival.atMs<task.tuning.stopDwellMs)fail('tour_not_followed',403);
   const from=state.acceptedAt+walk.atMs,to=state.acceptedAt+arrival.atMs,until=state.acceptedAt+done.atMs;
   if(!near(from,stop.from)||!near(to,stop,RADIUS_M)||!near(until,stop))fail('tour_not_followed',403);
   for(const s of samples){
    if(s.at<from||s.at>until)continue;
    const d=distance(stop.from,stop),fraction=s.at>=to?1:d?Math.min(1,(s.at-from)/1000*task.tuning.paceMps[walk.payload.pace]/d):1;
    const expected={x:stop.from.x+(stop.x-stop.from.x)*fraction,z:stop.from.z+(stop.z-stop.from.z)*fraction};
    if(distance(s.seller,expected)>task.parameters.ring.radiusM||
     s.at>=until-task.tuning.stopDwellMs&&distance(s.buyer,stop)>task.parameters.ring.radiusM)fail('tour_not_followed',403);
   }
  }
  if(samples.some(s=>s.at>=end&&[s.seller,s.buyer].some(p=>distance(p,task.stops.at(-1))>task.parameters.ring.radiusM)))fail('tour_not_followed',403);
  return state;
 }
 async function verify(q,order){
  if(await sameDevice(q,order.buyer_id,order.seller_id))fail('seller_busy');
  const proof=await work.readVerified(q,{order});
  await work.bindOpenOrder(q,{sellerId:order.seller_id,taskId:order.target.task_id});
  const row=await q.one('SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2',[order.seller_id,order.target.task_id]);
  followed(order,row);return proof;
 }
 return Object.freeze({jobId:()=> 'huong_dan',
  async available(q,{sellerId,target}){
   const id=target?.task_id;
   if(typeof id!=='string')return false;
   const row=await q.one("SELECT task FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2 AND job_id='svc_tour'",[sellerId,id]);
   const buyer=row?.task?.buyerId;
   return isUuid(buyer)&&row.task.kind==='tour'&&row.task.version===SERVICE_WORK_V1&&
    !await sameDevice(q,buyer,sellerId);
  },
  async quote(q,input){
   const reservation=await work.readForQuote(q,input);
   const price=serviceTable(tables.economy).find(r=>r.id==='tour');
   if(price?.buyerMin!==0||price.buyerMax!==0||stopped)fail('service_unavailable',503);
   const open=await q.one("SELECT id FROM v2_service_order WHERE seller_id=$1 AND kind='tour' AND status='open' AND target->>'task_id'=$2",[input.sellerId,reservation.taskId]);
   if(!open){
    for(const [id,b]of bindings)if(now()-b.quotedAt>ORDER_TTL_MS)bindings.delete(id);
    if(!bindings.has(reservation.taskId)&&bindings.size>=MAX_ORDERS)fail('seller_busy');
    bindings.set(reservation.taskId,{...capture(input.sellerId,reservation.buyerId,now()),taskId:reservation.taskId,quotedAt:input.now});
   }
   return {price:price.buyerMin,details:{}};
  },
  verify,
  async deliver(q,order,payment){
   if(payment.buyerPays!==0||payment.counted!==true)fail('seller_busy');
   await verify(q,order);
   await work.consume(q,{order});
   const state=orders.get(order.id);sample(state,now());
   if(state.failed)fail('tour_not_followed',403);
   // Keep RAM proof until the observer sees the committed closed order. A
   // failure in G11's later ledger writes must permit the identical retry.
  },
  observe,
  async dispose(){stopped=true;bindings.clear();orders.clear();await running?.catch(()=>{});},
 });
}
