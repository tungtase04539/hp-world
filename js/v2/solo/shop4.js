// G8 SoloStore adapter. G20 supplies the one wallet/store (including its memory fallback).
import {assertSoloStore} from '../../shared/v2/index.js';
import {createOwnershipState,passiveCap} from '../../shared/v2/own.js';
import {vnDay,gameHourFloat} from '../../shared/v2/clock.js';
import {freezeData,ruleError,dailyCap} from '../../shared/v2/econ.js';
import {applyShopIntent,validateShopIntent,shopFingerprint,shopView,shopPlaceView,stockForSale,shopAccount,shopIncomeStep,shopIntervalEnd,
 SHOP_TYPE_META,counterShift,recordShopSale,counterPositionOk,shopTrafficFactors,customersPerGameHour} from '../../shared/v2/shop_sim.js';
import {soloJobHistory} from './jobs4.js';
import {createSoloPassive,PASSIVE_STORE_KEY} from './passive.js';
import {repDelta} from '../../shared/v2/rep/player_rep.js';
import {createSoloPlayerRep} from './player_rep.js';
import {triKyEligible} from '../../shared/v2/npc80/tri_ky.js';
import {validId} from '../../shared/v2/ids.js';
import RECIPES from '../../../content/v2/recipes.json' with {type:'json'};
export const SHOP4_STORE_KEY='shop4.state';
export function createSoloShop4({store,wallet,tables,now=Date.now,npcAccountId='solo',position=()=>null,frontDoors=()=>[],hotspots=()=>tables.places?.cartHotspots??[],
 adapter,soState=()=>null,weather=()=> 'clear',demand=()=>1,passive:sharedPassive,capSources=[],registry}={}){
 if(assertSoloStore(store)!==true||!wallet?.balance||!wallet?.credit||!wallet?.debit)throw TypeError('invalid_solo_shop4');
 tables=freezeData(structuredClone({...tables,recipes:tables.recipes??RECIPES}));
 const playerRep=createSoloPlayerRep({store});
 const abort=result=>{throw Object.assign(Error(result.code),{result});};
 const check=result=>{if(result?.then)throw TypeError('synchronous_transaction_required');if(result?.ok===false)abort(result);return result;};
 const tx=fn=>{try{return store.tx(fn);}catch(error){if(error.result)return error.result;throw error;}};
 const helperCandidates=()=>freezeData(Object.entries(store.get('npc80:'+npcAccountId)?.state?.npcs??{})
  .filter(([id,row])=>validId('npc',id)&&id.trim()===id&&triKyEligible(row?.points)).map(([id])=>id).sort());
 // The device owns the lot and pays for its slots. Each NPC profile owns its
 // named assignments for this particular lease. Old solo assignments stay on the lot.
 const contractKey=lot=>'shop4.helpers.'+lot.id;
 const contracts=lot=>{
  const record=store.get(contractKey(lot));
  return record && record.claimSerial===(lot.claimSerial??0) ? record.profiles : {};
 };
 function profileView(state){
  if(npcAccountId==='solo')return state;
  return {...state,places:state.places.map(lot=>{
   const profiles=contracts(lot);
   return {...lot,helperNpcIds:Object.hasOwn(profiles,npcAccountId)?profiles[npcAccountId]:[]};
  })};
 }
 function read(at){
  const value=store.get(SHOP4_STORE_KEY)??createOwnershipState(tables,{solo:true,lots:tables.shops.lots,
   accounts:{solo:{wallet:wallet.balance(),deviceId:'solo',rank:'hoc_viec',shopLevel:1,cartSerial:0,storage:[],createdAt:at}}});
  const s=structuredClone(value);
  // Append catalog additions without replacing saved ownership or runtime/retired lots.
  const missing=tables.shops.lots.filter(lot=>!Object.hasOwn(s.lots,lot.id));
  if(missing.length)Object.assign(s.lots,check(createOwnershipState(tables,{solo:true,lots:missing})).lots);
  s.accounts.solo.wallet=wallet.balance();return s;
 }
 const passive=sharedPassive??createSoloPassive({store,tables,now,wallet:{balance:wallet.balance,credit:(amount,key)=>wallet.credit(key,amount,'till_collect')}});
 passive.registerCapSource('shop4',()=>shopAccount(read(now()),'solo'));
 if(!sharedPassive)for(const [i,source]of capSources.entries())passive.registerCapSource('shop4_external_'+i,source);
 function pay(moves){for(const m of moves){const result=m.amount<0?wallet.debit(m.key,-m.amount,m.source):m.amount>0?wallet.credit(m.key,m.amount,m.source,m.reference?{ref:m.reference.purchaseKey}:{}):null;if(result)check(result);}}
 function advance(input,time){
  let s=input;
  for(const original of Object.values(input.lots).filter(l=>l.holder==='solo'&&l.open&&l.shopType)){
   const counterActive=Object.values(store.get('shop4.shifts')??{}).some(shift=>!shift.finished&&shift.lotId===original.id&&shift.claimSerial===original.claimSerial);
   let cursor=Math.min(time,original.accruedAt??time);
   while(cursor<time){
    const end=shopIntervalEnd(cursor,time),day=vnDay(cursor),budget=passive.load({vnDay:day});
    const key=`shop4.passive.${original.id}.${day}`,used=store.get(key)??0;
    const fleet=capSources.flatMap(source=>{const part=source(store,'solo',day);if(part?.then)throw TypeError('synchronous_cap_source_required');return part?.fleet??[];});
    const step=check(shopIncomeStep(tables,s,'solo',original.id,{from:cursor,until:end,weather:weather(cursor),demand:demand(s.lots[original.id],cursor),aggregateTill:budget.till.total,earnedPassive:budget.earned,shopEarned:used,fleet,counterActive}));
    pay(step.moves);
    const credit=passive.credit({accountId:'solo',vnDay:day,bucket:'shop',source:'shop4_passive',amount:step.amount,key:`shop4_passive:${original.id}:${original.claimSerial}:${cursor}:${end}`});
    if(credit.applied!==step.amount)abort(ruleError('passive_room_mismatch'));
    playerRep.record({receiptKey:`shop4_passive:${original.id}:${original.claimSerial}:${cursor}:${end}`,lotId:original.id,zone:s.lots[original.id].zone,delta:repDelta(s.lots[original.id],step.state.lots[original.id])});
    store.set(key,used+step.amount);s=structuredClone(step.state);cursor=end;if(!s.lots[original.id].open||!stockForSale(tables,s.lots[original.id]))break;
   }
   s.lots[original.id].accruedAt=time;
  }
  s.accounts.solo.wallet=wallet.balance();return s;
 }
 const state=()=>tx(()=>{
  const s=advance(read(now()),Math.floor(now()));store.set(SHOP4_STORE_KEY,s);return freezeData({...profileView(shopView(tables,s,'solo',now())),helperCandidates:helperCandidates()});
 });
 function counter(body,s,time){
  if(!adapter)abort(ruleError('counter_unavailable'));
  const shifts=store.get('shop4.shifts')??{};
  if(body.kind==='counter_start'){
   const lot=s.lots[body.lotId];if(lot?.holder!=='solo'||!lot.open||!lot.shopType)abort(ruleError('not_open'));
   if(!counterPositionOk(position(),lot,time))abort(ruleError('shop_far'));
   if(Object.values(shifts).some(r=>!r.finished))abort(ruleError('shift_active'));
   const jobId=SHOP_TYPE_META[lot.shopType].jobId,foodIds=check(adapter.menuFor({shopType:lot.shopType,jobId,soState:soState()}));
   if(!foodIds?.length)abort(ruleError('not_learned'));
   const serial=(store.get('shop4.shiftSerial')??0)+1,shiftId='solo_'+serial;
   const task=check(adapter.makeCounterTask({seed:serial,shopType:lot.shopType,jobId,foodIds,customers:customersPerGameHour(tables,{placeKind:lot.kind,shopType:lot.shopType,gameHour:gameHourFloat(time),weather:weather(time),demand:demand(lot,time),priceFactor:lot.priceFactor,...shopTrafficFactors(lot)})}));
   const job=tables.jobs.rows.find(r=>r.id===jobId);
   if(task?.mode!=='counter'||task?.rank!=='chu'||task?.jobId!==jobId||!Array.isArray(task.orders)||!Number.isFinite(task.durationS)||task.durationS<job.shiftMinutes[0]*60||task.durationS>job.shiftMinutes[1]*60)abort(ruleError('invalid_task'));
   shifts[shiftId]={lotId:lot.id,claimSerial:lot.claimSerial,task,startedAt:time,lastSeenAt:time,afkMs:0,finished:false};
   store.set('shop4.shiftSerial',serial);store.set('shop4.shifts',shifts);return {ok:true,shiftId,task};
  }
  const shift=shifts[body.shiftId];if(!shift||shift.finished)abort(ruleError('unknown_shift'));
  const lot=s.lots[shift.lotId];if(lot?.holder!=='solo'||!lot.open||lot.claimSerial!==shift.claimSerial)abort(ruleError('not_owned'));
  if(!counterPositionOk(position(),lot,time))abort(ruleError('shop_far'));
  shift.afkMs+=Math.max(0,time-shift.lastSeenAt-30000);shift.lastSeenAt=time;
  if(body.kind==='counter_heartbeat'){store.set('shop4.shifts',shifts);return {ok:true,shiftId:body.shiftId};}
  const elapsedS=(time-shift.startedAt)/1000;
  if(!body.events.length||body.events.some(e=>!Number.isFinite(e?.atMs)||e.atMs<0||e.atMs>elapsedS*1000))abort(ruleError('invalid_log'));
  const earned=soloJobHistory({store,wallet,at:time}).earnedToday;
  const minutes=Object.values(shifts).filter(r=>r.finished&&r.task.jobId===shift.task.jobId&&vnDay(r.startedAt)===vnDay(time)).reduce((n,r)=>n+r.task.durationS/60,0);
  const result=check(counterShift(tables,adapter,{task:shift.task,events:body.events,elapsedS,afkMs:shift.afkMs,seconds:shift.task.durationS,
   dailyCap:dailyCap(tables.economy,Math.max(0,time-s.accounts.solo.createdAt)),earnedToday:earned,minutesWorkedToday:minutes,customers:shift.task.orders.length,
   orders:shift.task.orders.map(o=>({orderId:o.id,foodId:o.foodId,jobId:shift.task.jobId,task:shift.task,events:body.events,elapsedS,afkMs:shift.afkMs,soState:soState()}))}));
  const sale=shift.task.orders.length?check(recordShopSale(tables,s,'solo',lot.id,time)):{state:s,moves:[]};
  const next=structuredClone(sale.state);next.lots[lot.id].reputation=(lot.reputation??0)+result.reputation;
  pay(sale.moves);if(result.pay)check(wallet.credit(`shop4_counter:${body.shiftId}`,result.pay,'shop4_counter'));
  playerRep.record({receiptKey:`shop4_counter:${body.shiftId}`,lotId:lot.id,zone:lot.zone,delta:repDelta(lot,next.lots[lot.id])});
  shift.finished=true;store.set('shop4.shifts',shifts);store.set(SHOP4_STORE_KEY,next);return {...result,shiftId:body.shiftId};
 }
 function command(body){return tx(()=>{
  check(validateShopIntent(body));
  const receiptKey='shop4.receipt.'+body.requestId,prior=store.get(receiptKey);
  if(prior){
   if(shopFingerprint(prior.intent)!==shopFingerprint(body)||body.kind==='helper_npcs'&&(prior.npcAccountId??'solo')!==npcAccountId)abort(ruleError('idempotency_conflict'));
   const view=prior.result?.state;
   if(!view)return freezeData(prior.result);
   const visible=body.kind==='helper_npcs'?view:profileView(view);
   const places=visible.places.map(lot=>lot.ingredients===undefined?shopPlaceView(tables,lot):lot);
   return freezeData({...prior.result,state:{...visible,places,helperCandidates:helperCandidates()}});
  }
  const time=Math.floor(now()),before=advance(read(time),time);let result;
  if(body.kind.startsWith('counter_')){store.set(SHOP4_STORE_KEY,before);result=counter(body,before,time);}
  else{
   const triKyNpcIds=body.kind==='helper_npcs'?helperCandidates():undefined;
   const change=check(applyShopIntent(tables,before,'solo',body,{now:time,position:position(),frontDoors:frontDoors(),hotspots:hotspots(),...(triKyNpcIds?{triKyNpcIds}:{})}));
   pay(change.moves);const next=structuredClone(change.state);next.accounts.solo.wallet=wallet.balance();
   const lot=next.lots[body.lotId];
   if(body.kind==='helper_npcs'&&npcAccountId!=='solo'){
    store.set(contractKey(lot),{claimSerial:lot.claimSerial??0,profiles:{...contracts(lot),[npcAccountId]:lot.helperNpcIds}});
    lot.helperNpcIds=before.lots[lot.id].helperNpcIds??[];
   }else if(body.kind==='helpers'){
    const profiles=Object.entries(contracts(lot));
    if(profiles.length)store.set(contractKey(lot),{claimSerial:lot.claimSerial??0,
     profiles:Object.fromEntries(profiles.map(([id,npcs])=>[id,npcs.slice(0,lot.helpers)]))});
   }
   store.set(SHOP4_STORE_KEY,next);
   if(body.kind==='close'){
    const shifts=store.get('shop4.shifts')??{};for(const shift of Object.values(shifts))if(shift.lotId===body.lotId)shift.finished=true;store.set('shop4.shifts',shifts);
   }
   if(body.kind==='collect'||body.kind==='release'){
    const amount=before.lots[body.lotId]?.till??0,budget=store.get(PASSIVE_STORE_KEY);if(budget&&amount){budget.till.shop=Math.max(0,budget.till.shop-amount);store.set(PASSIVE_STORE_KEY,budget);}
   }
   result={ok:true,kind:body.kind,lotId:change.lotId,state:{...shopView(tables,next,'solo',time),helperCandidates:triKyNpcIds??helperCandidates()}};
  }
  const visible=result.state?{...result,state:profileView(result.state)}:result;
  // Keep the signer's assignments on a contract. Shared purchases can be replayed by any profile.
  store.set(receiptKey,body.kind==='helper_npcs'?{intent:body,result:visible,npcAccountId}:{intent:body,result});
  return freezeData(visible);
 });}
 const adapterObject=Object.freeze({store,npcAccountId,state,command,transact:command,passive});
 if(registry)check(registry.registerSolo('shop4',adapterObject));
 return adapterObject;
}
