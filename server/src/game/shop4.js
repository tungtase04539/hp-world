// G8 authority. Accounts are locked in sorted order, then the shop namespace and lot.
// The namespace lock also serializes intersecting cart areas, queues and reclaim.
import fs from 'node:fs';
import {createHash,createHmac,randomUUID} from 'node:crypto';
import {createOwnershipState,queuePosition,passiveCap,recordActivity} from '../../../js/shared/v2/own.js';
import {vnDay,isDayPlayed,gameHourFloat,realMsUntilGameHour} from '../../../js/shared/v2/clock.js';
import {dailyCap,rankOf,freezeData,ledgerLimit} from '../../../js/shared/v2/econ.js';
import {LEGACY_MAPS,validId} from '../../../js/shared/v2/ids.js';
import {triKyEligible} from '../../../js/shared/v2/npc80/tri_ky.js';
import {applyShopIntent,validateShopIntent,shopFingerprint,shopView,shopPlaceView,stockForSale,shopAccount,SHOP_TYPE_META,
 customersPerGameHour,tillStep,counterShift,recordShopSale,JOB_DAILY_CAP_SOURCES,JOB_DAILY_CAP_QUEST_KEY,shopIncomeStep,shopIntervalEnd,counterPositionOk,shopTrafficFactors} from '../../../js/shared/v2/shop_sim.js';
import {ledger} from './quest3_store.js';
import {createPassive} from './passive.js';
import {v2bus} from './v2/bus.js';
import {playerRepFor} from './v2/player_rep.js';
import {repDelta} from '../../../js/shared/v2/rep/player_rep.js';
import {zoneOf} from '../../../js/shared/v2/world/objects.js';
import {eventsHash} from '../../../js/shared/v2/jobs/score_util.js';
export const SHOP_OCCUPANCY_SCHEMA = 'shop-occupancy/1';
export const G8_UNPAID_CUSTOMER_ORDER = 'g8.unpaid-customer-order.v1';
// Transport bounds, independent of ownership limits and economy rules.
const MAX_ROWS=1000,MAX_BYTES=262144;
export const shop4Fail=(code,status=409)=>{throw Object.assign(new Error(code),{status});};
const checked=result=>{if(!result||result.ok===false)shop4Fail(result?.code??'invalid_state');return result;};
const plainJSON=value=>JSON.stringify(value);
const stamp=day=>Date.parse(day+'T00:00:00+07:00');
const rows=async(q,sql,args=[]) => (await q.query(sql,args)).rows;
const device=value=>value?createHash('sha256').update(value).digest('hex'):'';
const shopTable=name=>JSON.parse(fs.readFileSync(new URL(`../../../content/v2/${name}.json`,import.meta.url),'utf8'));
export function loadShop4Tables(){return Object.fromEntries(['economy','shops','fleet','jobs','places'].map(name=>[name,shopTable(name)]));}

const unpaidFail=code=>{throw Object.assign(new Error(code),{code,status:409});};
const unpaidTarget=(target,shift,order)=>target&&Object.keys(target).sort().join(',')==='food_id,lot_id,order_id,seam,shift_id'&&
 target.seam==='g8u1'&&target.lot_id===shift.lot_id&&target.shift_id===shift.shift_id&&target.order_id===order.id&&target.food_id===order.foodId;
const unpaidBinding=row=>({jobId:row.job_id,shopId:row.lot_id,claimSerial:String(row.claim_serial),
 taskHash:createHash('sha256').update(shopFingerprint({task:row.task,startedAt:Number(row.started_at),jobId:row.job_id})).digest('hex'),
 menuHash:createHash('sha256').update(shopFingerprint({shopType:row.data.shopType,price:row.data.price,priceFactor:row.data.priceFactor})).digest('hex')});
const bindingMatches=(order,binding)=>Object.entries(binding).every(([key,value])=>order.quote_details?.[key]===value);
function unpaidWindow(task,events,orderId){
 const cues=task.cues.filter(c=>c.orderId===orderId),log=events.filter(e=>e.payload?.orderId===orderId);
 const fromMs=Math.min(...cues.map(c=>c.visibleAtMs)),toMs=Math.max(...log.map(e=>e.atMs));
 if(!Number.isFinite(fromMs)||!Number.isFinite(toMs)||fromMs<0||toMs<=fromMs||toMs>task.durationS*1000)unpaidFail('invalid_food_proof');
 return {fromMs,toMs,eventsHash:eventsHash(log)};
}
// Earlier windows own their overlap; every attributed millisecond stays inside
// its order's window. The remainder is still ordinary NPC counter time.
function unpaidWindows(task,realOrders){
 const ordered=[...realOrders].sort((a,b)=>a.fromMs-b.fromMs||a.toMs-b.toMs||
  (a.orderId<b.orderId?-1:a.orderId>b.orderId?1:0));
 let end=0,realMs=0;
 const attributed=ordered.map(order=>{
  const workMs=Math.max(0,order.toMs-Math.max(end,order.fromMs));end=Math.max(end,order.toMs);realMs+=workMs;
  return {...order,seconds:workMs/1000};
 });
 const npcSeconds=(task.durationS*1000-realMs)/1000;
 const total=()=>npcSeconds+attributed.reduce((sum,o)=>sum+o.seconds,0);
 // Bound IEEE-754 addition too: 115.15 * 3 + 134.55 exceeds 480 by
 // one rounding unit. Remove only that error, preserving G11's whole seconds.
 for(let overrun=total()-task.durationS;overrun>0;overrun=total()-task.durationS){
  const order=attributed.findLast(o=>o.seconds-Math.floor(o.seconds)>overrun);
  if(!order)unpaidFail('invalid_food_proof');
  order.seconds-=overrun;
 }
 return {version:G8_UNPAID_CUSTOMER_ORDER,realOrders:attributed,npcSeconds};
}

/** Read-only G8 evidence, using G11's q AFTER its sorted account locks. No wage
 * or absence of a wage is evidence of unpaid work: only the private seam is. */
export async function readUnpaidCustomerOrder(q,{sellerId,buyerId,lotId,shiftId,orderId,foodId,serviceOrderId}){
 await q.query('SELECT pg_advisory_xact_lock(223001)');
 const row=await q.one(`SELECT h.*,s.shift_id,s.task,s.started_at,s.last_seen_at,s.afk_ms,s.finished,s.job_id
  FROM v2_shop4_holders h JOIN v2_shop4_shifts s
   ON s.lot_id=h.lot_id AND s.account_id=h.account_id AND s.claim_serial=h.claim_serial
  WHERE h.account_id=$1 AND h.lot_id=$2 AND s.shift_id=$3`,[sellerId,lotId,shiftId]);
 if(!row?.open||row.data?.temporaryClosed)unpaidFail('shop_closed');
 const order=row.task.orders.find(o=>o.id===orderId&&o.foodId===foodId);
 if(!order||row.task.orders.filter(o=>o.id===orderId).length!==1)unpaidFail('unknown_order');
 if(SHOP_TYPE_META[row.data.shopType]?.jobId!==row.job_id||row.task.jobId!==row.job_id||!row.task.foodIds.includes(foodId))unpaidFail('shop_changed');
 const fromMs=Math.min(...row.task.cues.filter(c=>c.orderId===orderId).map(c=>c.visibleAtMs));
 if(!Number.isFinite(fromMs)||fromMs<0||fromMs>=row.task.durationS*1000)unpaidFail('invalid_food_proof');
 const binding=unpaidBinding(row);
 const reused=await q.one("SELECT id FROM v2_service_order WHERE seller_id=$1 AND kind='eat' AND status='done' AND target->>'shift_id'=$2 AND target->>'order_id'=$3",[sellerId,shiftId,orderId]);
 if(reused)unpaidFail('order_already_served');
 if(!serviceOrderId)return {row,binding,fromMs};
 const service=await q.one('SELECT * FROM v2_service_order WHERE id=$1',[serviceOrderId]);
 if(!service||service.seller_id!==sellerId||service.buyer_id!==buyerId||service.kind!=='eat'||
  service.status!=='open'||service.job_id!==row.job_id||!unpaidTarget(service.target,row,order)||!bindingMatches(service,binding))unpaidFail('shop_changed');
 const submittedAt=Number(row.last_seen_at),createdAt=Number(new Date(service.created_at));
 if(createdAt>=Number(row.started_at)+fromMs||Number(new Date(service.expires_at))<=submittedAt)unpaidFail('not_served');
 const seam=await q.one('SELECT intent,result FROM v2_shop4_commands WHERE account_id=$1 AND request_id=$2',[sellerId,'g8u:'+shiftId]);
 if(!row.finished||!seam)unpaidFail('not_served');
 if(shopFingerprint(seam.intent)!==shopFingerprint({kind:'g8u_seam',shiftId})||seam.result?.version!==G8_UNPAID_CUSTOMER_ORDER||
  Object.keys(seam.result).sort().join(',')!=='npcSeconds,realOrders,version'||!Array.isArray(seam.result.realOrders))unpaidFail('invalid_food_proof');
 const submits=await rows(q,"SELECT intent,result FROM v2_shop4_commands WHERE account_id=$1 AND intent->>'kind'='counter_submit' AND intent->>'shiftId'=$2 AND result->>'ok'='true'",[sellerId,shiftId]);
 if(submits.length!==1||!Array.isArray(submits[0].intent.events))unpaidFail('invalid_food_proof');
 const events=submits[0].intent.events,ids=new Set(),serviceIds=new Set();
 for(const real of seam.result.realOrders){
  if(!real||Object.keys(real).sort().join(',')!=='buyerId,eventsHash,foodId,fromMs,orderId,quality,seconds,serviceOrderId,toMs'||
   ids.has(real.orderId)||serviceIds.has(real.serviceOrderId)||!row.task.orders.some(o=>o.id===real.orderId&&o.foodId===real.foodId)||
   !Number.isFinite(real.quality))unpaidFail('invalid_food_proof');
  ids.add(real.orderId);serviceIds.add(real.serviceOrderId);
  const window=unpaidWindow(row.task,events,real.orderId);
  if(Object.entries(window).some(([key,value])=>real[key]!==value))unpaidFail('invalid_food_proof');
 }
 if(shopFingerprint(unpaidWindows(row.task,seam.result.realOrders))!==shopFingerprint(seam.result)||
  submits[0].result.customers!==row.task.orders.length-ids.size)unpaidFail('invalid_food_proof');
 const realOrder=seam.result.realOrders.find(o=>o.orderId===orderId);
 if(!realOrder||realOrder.serviceOrderId!==serviceOrderId||realOrder.buyerId!==buyerId||realOrder.foodId!==foodId)unpaidFail('not_served');
 return {row,binding,fromMs,events,realOrder};
}

export function createShop4({db,position=async()=>null,now=Date.now,tables=loadShop4Tables(),adapter,
 lotDoor=()=>null,frontDoors=()=>[],hotspots=()=>tables.places?.cartHotspots??[],weather=()=> 'clear',demand=()=>1,
 passive:sharedPassive,capSources=[],soState=async()=>null,bus=v2bus,transitGeo,playerRep=playerRepFor(db)}={}){
 const serviceTables=freezeData(structuredClone(tables));
 tables=freezeData({...serviceTables,recipes:serviceTables.recipes??shopTable('recipes'),
  shopJobs:serviceTables.shopJobs??serviceTables.jobs_food?.shopJobs??shopTable('jobs_food').shopJobs});
 let occupancyGeo=transitGeo;
 const occupancyKey=randomUUID();
 const passive=sharedPassive??createPassive({tables,now});
 const ownCap=async(q,id)=>({shopLevel:(await q.one('SELECT level FROM v2_shop4_accounts WHERE account_id=$1',[id]))?.level??1,
  shops:(await rows(q,'SELECT kind,open FROM v2_shop4_holders WHERE account_id=$1',[id])).map(r=>({place:r.kind,open:r.open})),fleet:[]});
 passive.registerCapSource('shop4',ownCap);
 if(!sharedPassive)for(const [index,source]of capSources.entries())passive.registerCapSource('shop4_external_'+index,source);
 async function seed(q){
  for(const lot of tables.shops.lots)await q.query('INSERT INTO v2_shop4_lots(lot_id,kind,zone) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[lot.id,lot.kind,lot.zone]);
 }
 async function read(q,id){
  await seed(q);
  const lots=await rows(q,'SELECT lot_id AS id,kind,zone,claim_serial AS "claimSerial" FROM v2_shop4_lots ORDER BY lot_id');
  const accountRows=await rows(q,`SELECT a.id,a.created_at,COALESCE(w.balance,0) AS wallet,s.level,s.cart_serial,s.data,
   (SELECT device_id FROM refresh_tokens WHERE account_id=a.id AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 1) AS device_id
   FROM accounts a LEFT JOIN v2_shop4_accounts s ON s.account_id=a.id
   LEFT JOIN LATERAL(SELECT balance FROM wallet_ledger WHERE account_id=a.id ORDER BY id DESC LIMIT 1) w ON true
   WHERE a.id=$1 OR a.id IN(SELECT account_id FROM v2_shop4_holders UNION SELECT account_id FROM v2_shop4_queue) ORDER BY a.id`,[id]);
  const accounts={};
  for(const a of accountRows){
   const jobs=await rows(q,'SELECT job_id,level FROM job_levels WHERE account_id=$1',[a.id]);
   let rank='hoc_viec';const order=['hoc_viec','tho','tho_ca','chu'];
   for(const j of jobs){const job=tables.jobs.rows.find(r=>r.id===(LEGACY_MAPS.jobs[j.job_id]??j.job_id));if(!job)continue;const r=rankOf(j.level,{rankCap:job.rankCap});if(order.indexOf(r)>order.indexOf(rank))rank=r;}
   // G0's v2 day row has no live writer on this base. Legacy playtime is already
   // server-authoritative and flushed every 30 s; read both without summing them.
   const days=await rows(q,`SELECT vn_day::text AS day,played_s FROM v2_day WHERE account_id=$1
    UNION ALL SELECT day::text AS day,seconds AS played_s FROM playtime_daily WHERE account_id=$1 ORDER BY day DESC`,[a.id]);
   accounts[a.id]={wallet:a.wallet,rank,deviceId:device(a.device_id),shopLevel:a.level??1,cartSerial:a.cart_serial??0,
    storage:a.data?.storage??[],lastPlayedDay:days.find(d=>isDayPlayed(d.played_s/60))?.day,createdAt:Number(new Date(a.created_at))};
   if(accounts[a.id].lastPlayedDay===undefined)delete accounts[a.id].lastPlayedDay;
  }
  let state=structuredClone(createOwnershipState(tables,{lots,accounts}));
  for(const h of await rows(q,'SELECT *,acquired_day::text AS acquired,last_open_day::text AS last_open FROM v2_shop4_holders ORDER BY lot_id'))Object.assign(state.lots[h.lot_id],h.data,{holder:h.account_id,hold:h.hold,purchasePrice:h.purchase_price,purchaseKey:h.purchase_key,claimSerial:h.claim_serial,acquiredDay:h.acquired,lastOpenDay:h.last_open,open:h.open,till:h.till,mailMarkers:h.data.mailMarkers??[],decor:h.data.decor??[],stock:h.data.stock??[]});
  for(const entry of await rows(q,'SELECT * FROM v2_shop4_queue ORDER BY zone,position'))(state.queues[entry.zone]??=[]).push({accountId:entry.account_id,deviceId:entry.device_id,joinedAt:entry.joined_at});
  for(const o of await rows(q,'SELECT * FROM v2_shop4_offers ORDER BY lot_id'))state.offers[o.lot_id]={lotId:o.lot_id,accountId:o.account_id,zone:o.zone,offeredAt:o.offered_at,expiresAt:o.expires_at};
  state.ledger=(await rows(q,"SELECT account_id,idempotency_key,source,amount FROM wallet_ledger WHERE source IN ('front_buy','cart_buy','front_refund') ORDER BY id")).filter(r=>state.accounts[r.account_id]).map(r=>({key:r.idempotency_key,accountId:r.account_id,kind:r.source,lotId:r.source==='front_refund'?r.idempotency_key.slice('refund:purchase:'.length).replace(/:[0-9]+$/,''):r.idempotency_key.slice('purchase:'.length).replace(/:[0-9]+$/,''),amount:r.amount}));
  state.mail=(await rows(q,'SELECT *,vn_day::text AS day FROM v2_shop4_notices ORDER BY vn_day,lot_id,marker')).map(n=>({accountId:n.account_id,lotId:n.lot_id,day:n.day,marker:n.marker,key:n.notice_key}));
  return state;
 }
 async function save(q,before,after){
  for(const [id,a]of Object.entries(after.accounts)){
   const prev=before.accounts[id];if(prev&&shopFingerprint([a.shopLevel,a.cartSerial,a.storage])===shopFingerprint([prev.shopLevel,prev.cartSerial,prev.storage]))continue;
   await q.query('INSERT INTO v2_shop4_accounts(account_id,level,cart_serial,data) VALUES($1,$2,$3,$4) ON CONFLICT(account_id) DO UPDATE SET level=$2,cart_serial=$3,data=$4',[id,a.shopLevel??1,a.cartSerial??0,{storage:a.storage??[]}]);
  }
  for(const [id,l]of Object.entries(after.lots)){
   const old=before.lots[id];if(shopFingerprint(old)===shopFingerprint(l))continue;
   await q.query('INSERT INTO v2_shop4_lots(lot_id,kind,zone,claim_serial) VALUES($1,$2,$3,$4) ON CONFLICT(lot_id) DO UPDATE SET claim_serial=GREATEST(v2_shop4_lots.claim_serial,$4)',[id,l.kind,l.zone,l.claimSerial??0]);
   if(!l.holder){
    if(old?.holder){
     await q.query('INSERT INTO v2_shop4_storage(account_id,lot_id,claim_serial,decor,stock) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',[old.holder,id,old.claimSerial,plainJSON(old.decor??[]),plainJSON(old.stock??[])]);
     if(old.till)await q.query("UPDATE v2_till SET amount=GREATEST(0,amount-$2) WHERE account_id=$1 AND bucket='shop'",[old.holder,old.till]);
     await q.query('UPDATE v2_shop4_shifts SET finished=true WHERE lot_id=$1 AND NOT finished',[id]);
    }
    await q.query('DELETE FROM v2_shop4_holders WHERE lot_id=$1',[id]);
   }else{
    const {holder,hold,purchasePrice,purchaseKey,acquiredDay,lastOpenDay,open,till,...data}=l;
    if(old?.open&&!l.open)await q.query('UPDATE v2_shop4_shifts SET finished=true WHERE lot_id=$1 AND NOT finished',[id]);
    await q.query(`INSERT INTO v2_shop4_holders(lot_id,kind,account_id,hold,purchase_price,purchase_key,claim_serial,acquired_day,last_open_day,open,till,data)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT(lot_id) DO UPDATE SET account_id=$3,hold=$4,purchase_price=$5,purchase_key=$6,claim_serial=$7,acquired_day=$8,last_open_day=$9,open=$10,till=$11,data=$12`,[id,l.kind,holder,hold,purchasePrice,purchaseKey,l.claimSerial,acquiredDay,lastOpenDay,open,till,plainJSON(data)]);
    for(const [day,cost]of Object.entries(l.feeDays??{}))if((old?.feeDays?.[day]??-1)<cost)await q.query('INSERT INTO v2_shop4_open_days(lot_id,vn_day,claim_serial,cost) VALUES($1,$2,$3,$4) ON CONFLICT(lot_id,vn_day,claim_serial) DO UPDATE SET cost=GREATEST(v2_shop4_open_days.cost,$4)',[id,day,l.claimSerial,cost]);
   }
  }
  if(shopFingerprint(before.queues)!==shopFingerprint(after.queues)){
   await q.query('DELETE FROM v2_shop4_queue');
   for(const [zone,queue]of Object.entries(after.queues))for(const [index,e]of queue.entries())await q.query('INSERT INTO v2_shop4_queue(zone,account_id,device_id,position,joined_at) VALUES($1,$2,$3,$4,$5)',[zone,e.accountId,e.deviceId,index+1,e.joinedAt]);
  }
  if(shopFingerprint(before.offers)!==shopFingerprint(after.offers)){
   await q.query('DELETE FROM v2_shop4_offers');
   for(const o of Object.values(after.offers))await q.query('INSERT INTO v2_shop4_offers VALUES($1,$2,$3,$4,$5)',[o.lotId,o.accountId,o.zone,o.offeredAt,o.expiresAt]);
  }
  for(const n of after.mail.slice(before.mail.length))await q.query('INSERT INTO v2_shop4_notices VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',[n.accountId,n.lotId,n.key,n.day,n.marker]);
 }
 async function pay(q,moves,{defer=false}={}){
  for(const move of moves){
   if(!move.amount)continue;if(Math.abs(move.amount)>ledgerLimit(tables.economy,move.source))shop4Fail('over_limit');
   if(defer&&move.amount>0){
    await q.query('INSERT INTO v2_shop4_settlements(ledger_key,account_id,lot_id,purchase_key,source,amount) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING',[move.key,move.accountId,move.reference?.lotId??move.lotId,move.reference?.purchaseKey??move.purchaseKey,move.source,move.amount]);
   }else await ledger(q,move.accountId,move.key,move.source,move.amount,move.jobId??'none',move.flow??(move.amount>0?'income':'expense'),move.reference??null);
  }
 }
 async function flush(q,id){
  for(const row of await rows(q,'SELECT * FROM v2_shop4_settlements WHERE account_id=$1 AND NOT paid ORDER BY ledger_key FOR UPDATE',[id])){
   const balance=(await q.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id]))?.balance??0;
   if(balance+row.amount>tables.economy.walletCap)continue;
   await ledger(q,id,row.ledger_key,row.source,row.amount,'none',row.source==='front_refund'?'refund':'income',row.source==='front_refund'?{lotId:row.lot_id,purchaseKey:row.purchase_key}:null);
   await q.query('UPDATE v2_shop4_settlements SET paid=true WHERE ledger_key=$1',[row.ledger_key]);
  }
 }
 async function locked(ids,fn){
  const emits=[];
  const result=await db.tx(async q=>{
   for(const id of [...new Set(ids)].sort())if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[id]))shop4Fail('not_eligible',403);
   await q.query('SELECT pg_advisory_xact_lock(223001)');
   return fn(q,emits);
  });
  for(const [kind,payload]of emits)bus.emit(kind,payload);
  return result;
 }
 async function earnedToday(q,id,time){
  const day=vnDay(time);return Number((await q.one(`SELECT COALESCE(sum(amount),0) AS earned FROM wallet_ledger
   WHERE account_id=$1 AND amount>0 AND created_at >= $2 AND created_at < $3
   AND (source=ANY($4::text[]) OR source='quest' AND idempotency_key LIKE $5)`,[id,new Date(stamp(day)),new Date(stamp(day)+86400000),JOB_DAILY_CAP_SOURCES,JOB_DAILY_CAP_QUEST_KEY.replace('<accountId>',id)]))?.earned??0);
 }
 async function counter(q,id,b,s,time,emits){
  if(!adapter)shop4Fail('counter_unavailable',503);
  if(b.kind==='counter_start'){
   const lot=s.lots[b.lotId],p=await position(id,q);if(!lot||lot.holder!==id||!lot.open||!lot.shopType)shop4Fail('not_open');
   if(!counterPositionOk(p,lot,time))shop4Fail('shop_far',403);
   const jobId=SHOP_TYPE_META[lot.shopType]?.jobId,learned=await soState(q,id);
   const foodIds=adapter.menuFor({shopType:lot.shopType,jobId,soState:learned});if(!Array.isArray(foodIds)||!foodIds.length)shop4Fail('not_learned');
   const task=adapter.makeCounterTask({seed:randomUUID(),shopType:lot.shopType,jobId,foodIds,customers:customersPerGameHour(tables,{placeKind:lot.kind,shopType:lot.shopType,gameHour:gameHourFloat(time),weather:weather(time),demand:demand(lot,time),priceFactor:lot.priceFactor,...shopTrafficFactors(lot)})});
   const job=tables.jobs.rows.find(r=>r.id===jobId);
   if(task?.ok===false||task?.jobId!==jobId||task?.rank!=='chu'||task?.mode!=='counter'||!Array.isArray(task.orders)||!Number.isFinite(task.durationS)||task.durationS<job.shiftMinutes[0]*60||task.durationS>job.shiftMinutes[1]*60)shop4Fail('invalid_task');
   const shiftId='shop4_'+randomUUID().replace(/-/g,'');
   if(await q.one('SELECT shift_id FROM v2_shop4_shifts WHERE account_id=$1 AND NOT finished',[id]))shop4Fail('shift_active');
   await q.query('INSERT INTO v2_shop4_shifts(shift_id,account_id,lot_id,claim_serial,job_id,started_at,last_seen_at,task) VALUES($1,$2,$3,$4,$5,$6,$6,$7)',[shiftId,id,lot.id,lot.claimSerial,jobId,time,task]);
   return {ok:true,shiftId,task};
  }
  const shift=await q.one('SELECT * FROM v2_shop4_shifts WHERE shift_id=$1 AND account_id=$2 FOR UPDATE',[b.shiftId,id]);
  if(!shift||shift.finished)shop4Fail('unknown_shift');const lot=s.lots[shift.lot_id];
  if(lot?.holder!==id||lot.claimSerial!==shift.claim_serial||!lot.open||!counterPositionOk(await position(id,q),lot,time))shop4Fail('shop_far',403);
  const afkMs=shift.afk_ms+Math.max(0,time-shift.last_seen_at-30000);
  if(b.kind==='counter_heartbeat'){
   await q.query('UPDATE v2_shop4_shifts SET last_seen_at=$2,afk_ms=$3 WHERE shift_id=$1',[b.shiftId,time,afkMs]);return {ok:true,shiftId:b.shiftId};
  }
  const elapsedS=(time-shift.started_at)/1000;
  if(!b.events.length||b.events.some(e=>!e||!Number.isFinite(e.atMs)||e.atMs<0||e.atMs>elapsedS*1000))shop4Fail('invalid_log');
  const so=await soState(q,id),task=shift.task,cap=dailyCap(tables.economy,Math.max(0,time-s.accounts[id].createdAt));
  const minutes=Number((await q.one(`SELECT COALESCE(sum((task->>'durationS')::numeric),0)/60 AS minutes FROM v2_shop4_shifts WHERE account_id=$1 AND job_id=$2 AND finished AND started_at>=$3`,[id,shift.job_id,stamp(vnDay(time))]))?.minutes??0);
  const serviceOrders=await rows(q,"SELECT * FROM v2_service_order WHERE seller_id=$1 AND kind='eat' AND target->>'lot_id'=$2 AND target->>'shift_id'=$3",[id,lot.id,b.shiftId]);
  const binding=unpaidBinding({...shift,data:lot}),realOrders=[];
  const orderArgs=o=>({orderId:o.id,foodId:o.foodId,jobId:shift.job_id,task,events:b.events,elapsedS,afkMs,soState:so});
  for(const order of task.orders){
   const matches=serviceOrders.filter(o=>unpaidTarget(o.target,shift,order));
   if(!matches.some(o=>o.status==='open')||matches.some(o=>o.status==='done'))continue;
   const fromMs=Math.min(...task.cues.filter(c=>c.orderId===order.id).map(c=>c.visibleAtMs));
   const eligible=matches.filter(o=>o.status==='open'&&Number(new Date(o.expires_at))>time&&o.buyer_id!==id&&o.job_id===shift.job_id&&
    Number(new Date(o.created_at))<Number(shift.started_at)+fromMs&&bindingMatches(o,binding));
   if(eligible.length!==1||!adapter.menuFor({shopType:lot.shopType,jobId:shift.job_id,soState:so}).includes(order.foodId))continue;
   let quality;
   try{quality=adapter.serveCustomer(orderArgs(order));}
   catch(error){shop4Fail(['not_learned','not_served','invalid_log','unknown_order'].includes(error.code)?error.code:'invalid_log');}
   realOrders.push({serviceOrderId:eligible[0].id,buyerId:eligible[0].buyer_id,orderId:order.id,foodId:order.foodId,
    ...unpaidWindow(task,b.events,order.id),quality});
  }
  const seam=unpaidWindows(task,realOrders),realIds=new Set(realOrders.map(o=>o.orderId)),npcOrders=task.orders.filter(o=>!realIds.has(o.id));
  const result=checked(counterShift(tables,adapter,{seconds:seam.npcSeconds,task,events:b.events,elapsedS,afkMs,dailyCap:cap,
   earnedToday:await earnedToday(q,id,time),minutesWorkedToday:minutes,customers:npcOrders.length,
   orders:npcOrders.map(orderArgs)}));
  const sale=task.orders.length?checked(recordShopSale(tables,s,id,lot.id,time)):{state:s,moves:[]};
  const next=structuredClone(sale.state);next.lots[lot.id].reputation=(lot.reputation??0)+result.reputation;
  await pay(q,sale.moves);await save(q,s,next);
  if(result.pay)await ledger(q,id,`shop4_counter:${b.shiftId}`,'shop4_counter',result.pay,shift.job_id,'income');
  await playerRep.record(q,{accountId:id,receiptKey:`shop4_counter:${b.shiftId}`,lotId:lot.id,zone:lot.zone,delta:repDelta(lot,next.lots[lot.id])},emits);
  await q.query('INSERT INTO v2_shop4_commands VALUES($1,$2,$3,$4)',[id,'g8u:'+b.shiftId,{kind:'g8u_seam',shiftId:b.shiftId},seam]);
  await q.query('UPDATE v2_shop4_shifts SET finished=true,afk_ms=$2,last_seen_at=$3 WHERE shift_id=$1',[b.shiftId,afkMs,time]);
  emits.push(['v2.shift.done',{accountId:id,shiftId:b.shiftId,jobId:shift.job_id,quality:result.quality,valid:true,amount:result.pay}]);
  return {ok:true,...result,shiftId:b.shiftId};
 }
 async function command(id,body){
  checked(validateShopIntent(body));
  return locked([id],async(q,emits)=>{
   const prior=await q.one('SELECT intent,result FROM v2_shop4_commands WHERE account_id=$1 AND request_id=$2',[id,body.requestId]);
   if(prior){
    if(shopFingerprint(prior.intent)!==shopFingerprint(body))shop4Fail('idempotency_conflict');
    const view=prior.result?.state;
    if(!view)return prior.result;
    const places=view.places.map(l=>l.ingredients===undefined?shopPlaceView(tables,l):l);
    return {...prior.result,state:{...view,places,helperCandidates:await helperCandidates(q,id)}};
   }
   const time=Math.floor(now());await flush(q,id);let before=await read(q,id);
   before=await accrue(q,id,before,time,emits);
   let result;
   if(body.kind.startsWith('counter_'))result=await counter(q,id,body,before,time,emits);
   else{
    if(body.lotId)await q.query('SELECT pg_advisory_xact_lock(hashtext($1))',['shop4:'+body.lotId]);
    const triKyNpcIds=body.kind==='helper_npcs'?await helperCandidates(q,id):undefined;
    const change=checked(applyShopIntent(tables,before,id,body,{now:time,position:await position(id,q),frontDoors:await frontDoors(q),hotspots:await hotspots(q),...(triKyNpcIds?{triKyNpcIds}:{})}));
    const settling=body.kind==='release';
    if(settling){const lot=before.lots[body.lotId];
     await pay(q,change.moves.map(m=>({...m,lotId:lot.id,purchaseKey:lot.purchaseKey})),{defer:true});
    }else await pay(q,change.moves);
    if(body.kind==='collect')await q.query("UPDATE v2_till SET amount=GREATEST(0,amount-$2) WHERE account_id=$1 AND bucket='shop'",[id,before.lots[body.lotId].till]);
    await save(q,before,change.state);await flush(q,id);
    if(body.kind==='close')await q.query('UPDATE v2_shop4_shifts SET finished=true WHERE account_id=$1 AND lot_id=$2 AND NOT finished',[id,body.lotId]);
    result={ok:true,kind:body.kind,lotId:change.lotId,state:{...shopView(tables,await read(q,id),id,time),helperCandidates:triKyNpcIds??await helperCandidates(q,id)}};
    if(change.lotId&&['claim','offer_accept','release'].includes(body.kind))emits.push(['v2.lot.changed',{lotId:change.lotId,area:change.lotId.split('.')[1].toUpperCase(),occupied:body.kind!=='release'}]);
   }
   await q.query('INSERT INTO v2_shop4_commands VALUES($1,$2,$3,$4)',[id,body.requestId,body,result]);return result;
  });
 }
 async function accrue(q,id,input,time,emits){
  let s=structuredClone(input);
  const fleet=[];for(const source of capSources){const part=await source(q,id,vnDay(time));fleet.push(...(part?.fleet??[]));}
  for(const original of Object.values(input.lots).filter(l=>l.holder===id&&l.open&&l.shopType)){
   const counterActive=!!await q.one('SELECT shift_id FROM v2_shop4_shifts WHERE account_id=$1 AND lot_id=$2 AND claim_serial=$3 AND NOT finished',[id,original.id,original.claimSerial]);
   let cursor=Math.min(time,original.accruedAt??time);
   // G0 closes/reclaims before stale time can become money, even ahead of the timer.
   while(cursor<time){
    const end=shopIntervalEnd(cursor,time),day=vnDay(cursor);
    const budget=await passive.load(q,id,day);
    const used=(await q.one('SELECT amount FROM v2_shop4_passive_days WHERE lot_id=$1 AND vn_day=$2',[original.id,day]))?.amount??0;
    const step=checked(shopIncomeStep(tables,s,id,original.id,{from:cursor,until:end,weather:weather(cursor),demand:demand(s.lots[original.id],cursor),aggregateTill:budget.till.total,earnedPassive:budget.earned,shopEarned:used,fleet,counterActive}));
    await pay(q,step.moves);
    const lot=s.lots[original.id];
    const credit=await passive.credit(q,{accountId:id,vnDay:day,bucket:'shop',source:'shop4_passive',amount:step.amount,key:`shop4_passive:${original.id}:${original.claimSerial}:${cursor}:${end}`});
    if(credit.applied!==step.amount)shop4Fail('passive_room_mismatch');
    await playerRep.record(q,{accountId:id,receiptKey:`shop4_passive:${original.id}:${original.claimSerial}:${cursor}:${end}`,lotId:original.id,zone:lot.zone,delta:repDelta(lot,step.state.lots[original.id])},emits);
    s=structuredClone(step.state);
    if(credit.applied){
     await q.query('INSERT INTO v2_shop4_passive_days VALUES($1,$2,$3) ON CONFLICT(lot_id,vn_day) DO UPDATE SET amount=v2_shop4_passive_days.amount+$3',[original.id,day,credit.applied]);
     emits.push(['v2.till.filled',{accountId:id,shopId:original.id,amount:credit.applied}]);
    }
    cursor=end;if(!s.lots[original.id].open)break;
    if(!stockForSale(tables,s.lots[original.id]))break;
   }
   s.lots[original.id].accruedAt=time;
  }
  await save(q,input,s);return s;
 }
 async function occupancy(area){
  if(typeof area!=='string'||!/^K[1-8]$/.test(area))shop4Fail('area_unavailable');
  occupancyGeo??=JSON.parse(fs.readFileSync(new URL('../../../content/v2/transit_geo.json',import.meta.url),'utf8'));
  // Deliberately outside read()/locked(): those paths seed, settle and accrue.
  const persisted=await rows(db,`SELECT h.lot_id,h.kind,h.open,h.data->'position' AS position,h.data->>'shopType' AS shop_type
   FROM v2_shop4_holders h JOIN v2_shop4_lots l USING(lot_id)`);
  const publicRows=[];
  for(const row of persisted){
   const lotArea=/^lot\.(k[1-8])\./.exec(row.lot_id)?.[1].toUpperCase();
   if(!lotArea)continue;
   let id=row.lot_id,lotId=row.lot_id,rowArea=lotArea,position=null;
   if(row.kind==='cart'){
    const p=row.position;if(!Number.isFinite(p?.x)||!Number.isFinite(p?.z))continue;
    rowArea=zoneOf({transit_geo:occupancyGeo},p.x,p.z);
    if(typeof rowArea!=='string'||!/^K[1-8]$/.test(rowArea))continue;
    id='cart_'+createHmac('sha256',occupancyKey).update(row.lot_id).digest('hex').slice(0,16);
    lotId=null;position={x:p.x,z:p.z};
   }else if(row.kind==='front'||row.kind==='stall'){
    if(rowArea!==area)continue;
    const p=await lotDoor(row.lot_id);
    if(Number.isFinite(p?.x)&&Number.isFinite(p?.z))position={x:p.x,z:p.z};
   }else continue;
   if(rowArea!==area)continue;
   publicRows.push({id,lotId,kind:row.kind,area:rowArea,open:row.open,
    shopType:Object.hasOwn(SHOP_TYPE_META,row.shop_type)?row.shop_type:null,position});
   if(publicRows.length>MAX_ROWS)shop4Fail('occupancy_overflow',503);
  }
  publicRows.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const revision=createHash('sha256').update(shopFingerprint({schema:SHOP_OCCUPANCY_SCHEMA,area,rows:publicRows})).digest('hex');
  const result={ok:true,schema:SHOP_OCCUPANCY_SCHEMA,area,revision,rows:publicRows};
  if(Buffer.byteLength(JSON.stringify(result),'utf8')>MAX_BYTES)shop4Fail('occupancy_overflow',503);
  return result;
 }
 async function helperCandidates(q,id){
  const relationships=await rows(q,'SELECT npc_id,points FROM v2_npc_rel WHERE account_id=$1',[id]);
  return freezeData(relationships.filter(row=>validId('npc',row.npc_id)&&row.npc_id.trim()===row.npc_id&&triKyEligible(row.points)).map(row=>row.npc_id).sort());
 }
 async function state(id){return locked([id],async(q,emits)=>{await flush(q,id);const s=await accrue(q,id,await read(q,id),Math.floor(now()),emits);return {...shopView(tables,s,id,now()),helperCandidates:await helperCandidates(q,id),pending:(await rows(q,'SELECT ledger_key,amount,source FROM v2_shop4_settlements WHERE account_id=$1 AND NOT paid',[id]))};});}
 async function tick(){
  const ids=(await rows(db,'SELECT DISTINCT account_id FROM v2_shop4_holders WHERE open ORDER BY account_id')).map(row=>row.account_id);
  for(const id of ids)await locked([id],async(q,emits)=>{await accrue(q,id,await read(q,id),Math.floor(now()),emits);});
  return {ok:true,accounts:ids.length};
 }
 return Object.freeze({occupancy,state,command,tables:serviceTables,now,db,read,save,pay,flush,locked,passive,earnedToday,lotDoor,accrue,tick});
}
