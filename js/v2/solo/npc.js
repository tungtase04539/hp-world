import {assertSoloStore} from '../../shared/v2/index.js';
import {gameTime,gameHourFloat,vnDay} from '../../shared/v2/clock.js';
import {applyRelEvent,relLevel,unlocks} from '../../shared/v2/npc80/rel.js';
import {npcStateAt} from '../../shared/v2/npc_schedule.js';
import {freezeData} from '../../shared/v2/econ.js';
import {createSoloNpcGift} from './npc_gift.js';
import {soloWorldBuyFacts} from './npc_facts_world.js';
import {soloStreetHelpFacts} from './npc_facts_events.js';
import {SOLO_NPC_FACTS_VERSION,SOLO_NPC_FACT_KINDS,applySoloNpcFact} from './npc_completions.js';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const validCompletion=i=>typeof i.source==='string'&&/^[a-z][a-z0-9_]{0,40}$/.test(i.source)&&typeof i.completionId==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(i.completionId);
const fail=code=>freezeData({ok:false,code});
/** Existing SoloStore only. No separate wallet/storage. Caller supplies position/time. */
export const createNpcSolo=Object.freeze(({store,records,anchors,paths,shelter,now,position,weather=()=>false,accountId='solo',completions,registry}={})=>{
 if(assertSoloStore(store)!==true||typeof now!=='function')throw Error('INVALID_SOLO_HOST');
 if(SOLO_NPC_FACTS_VERSION!=='solo-npc-facts/1'||SOLO_NPC_FACT_KINDS.join(',')!=='favour,buy,event')throw Error('NPC_FACT_CONTRACT');
 const byId=new Map(records.map(r=>[r.id,r])),key='npc80:'+accountId;
 let disposed=false;
 const read=tx=>tx.get(key)??{state:{npcs:{},completions:{}},receipts:{},completionReceipts:{}};
 function drain(tx,lease){
  if(!lease)return;
  lease.check();
  const buys=soloWorldBuyFacts(tx,accountId),world=buys.length?tx.get('v2.world.receipts'):null;
  const helps=soloStreetHelpFacts(tx,accountId),archive=helps.length?tx.get('v2.street_help:'+accountId):null;
  lease.check();
  for(const [source,facts,at]of [['world_buy',buys,fact=>world[fact.completionId].at],
   ['street_events',helps,fact=>archive.helps[fact.completionId].completedAt]]){
   for(const fact of facts){
    const record=byId.get(fact.npcId);if(!record)continue;
    lease.check();
    const result=applySoloNpcFact(tx,accountId,fact,{source,record,at:at(fact)});
    if(result.ok!==true)throw Error(result.code??'NPC_FACT_UNAVAILABLE');
    lease.check();
   }
  }
 }
 const gifts=createSoloNpcGift({store,records,anchors,paths,shelter,now,weather,accountId,registry,before:drain});
 const view=state=>freezeData({ok:true,state,rows:Object.entries(state.npcs).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([npcId,r])=>({npcId,points:r.points,level:relLevel(r.points),unlocks:unlocks(relLevel(r.points))})),giftAvailable:gifts.available()});
 const transaction=fn=>{
  if(disposed)return fail('SERVICE_STOPPED');
  const lease=gifts.lease();
  if(!lease&&gifts.requiresLease())return fail('NO_SESSION');
  return lease?gifts.transact(tx=>fn(tx,lease),lease):store.tx(tx=>fn(tx,null));
 };
 const state=()=>{
  if(disposed)return fail('SERVICE_STOPPED');
  const lease=gifts.lease();
  // Legacy standalone hosts have no I1 facts to drain. Retain their original
  // read-only state path, including during another owner's failed transaction.
  if(!lease)return gifts.requiresLease()?fail('NO_SESSION'):view(read(store).state);
  return gifts.transact(tx=>{drain(tx,lease);return view(read(tx).state);},lease);
 };
 function command(kind,intent){
  if(disposed)return fail('SERVICE_STOPPED');
  if(!intent||!uuid(intent.requestId)||!byId.has(intent.npcId)&&kind!=='trusted'||kind==='trusted'&&!validCompletion(intent)||kind==='gift'&&(typeof intent.itemId!=='string'||!intent.itemId||intent.itemId.length>100))return fail('BAD_REQUEST');
  if(Object.keys(intent).some(k=>!({talk:['requestId','npcId'],gift:['requestId','npcId','itemId'],trusted:['requestId','source','completionId']}[kind]??[]).includes(k)))return fail('BAD_REQUEST');
  return transaction((tx,lease)=>{
   drain(tx,lease);
   const data=read(tx),fingerprint=JSON.stringify([kind,intent.npcId??null,intent.itemId??null,intent.source??null,intent.completionId??null]),old=data.receipts[intent.requestId];
   if(old)return old.fingerprint===fingerprint?freezeData(old.result):fail('INTENT_CONFLICT');
   const at=now(),t={...gameTime(at),hourFloat:gameHourFloat(at)};
   let result,event;
   if(kind==='gift')result=fail('GIFT_UNAVAILABLE');
   else if(kind==='trusted'){
    const completionKey=intent.source+':'+intent.completionId;
    if(data.completionReceipts[completionKey])result=data.completionReceipts[completionKey];
    else {
     const fact=completions?.resolve?.(tx,accountId,{source:intent.source,completionId:intent.completionId});
     if(!fact||fact.then||!['buy','favour','event'].includes(fact.kind)||!byId.has(fact.npcId))result=fail('COMPLETION_UNAVAILABLE');
     else event={kind:fact.kind,npcId:fact.npcId,completionId:completionKey};
    }
   }else{
    const record=byId.get(intent.npcId),p=position?.();
    const states=[at,at-2000].map(ms=>npcStateAt(record,anchors,paths,{...gameTime(ms),hourFloat:gameHourFloat(ms)},{raining:weather(ms)===true,shelter}));
    if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))result=fail('NO_SESSION');
    else if(!states.some(s=>s.talkable&&Math.hypot(s.x-p.x,s.z-p.z)<=4))result=fail(states.every(s=>s.activity==='sleep')?'NPC_ASLEEP':'NPC_TOO_FAR');
    else event={kind:'talk',npcId:intent.npcId};
   }
   if(event){
    const reduced=applyRelEvent(data.state,{...event,gameDay:t.day,vnDay:vnDay(at)},byId.get(event.npcId));
    if(!['GAINED','DAILY_CAP','GIFT_SLOT_USED'].includes(reduced.reason))result=fail(reduced.reason);
    else {data.state={...data.state,...reduced.state,npcs:Object.fromEntries(Object.entries(reduced.state.npcs).map(([id,row])=>[id,{...data.state.npcs?.[id],...row}]))};const points=data.state.npcs[event.npcId].points,level=relLevel(points);result=freezeData({ok:true,npcId:event.npcId,gained:reduced.gained,points,level,unlocks:unlocks(level)});}
   }
   data.receipts[intent.requestId]={fingerprint,result};
   if(kind==='trusted'&&result.ok)data.completionReceipts[intent.source+':'+intent.completionId]=result;
   tx.set(key,data);return result;
  });
 }
 return Object.freeze({store,state,talk:intent=>command('talk',intent),gift:gifts.command,trustedCompletion:intent=>command('trusted',intent),npcState:(npcId,at=now(),raining=weather(at)===true)=>npcStateAt(byId.get(npcId),anchors,paths,{...gameTime(at),hourFloat:gameHourFloat(at)},{raining,shelter}),dispose(){if(disposed)return;disposed=true;gifts.dispose();}});
});
