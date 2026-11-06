import {assertSoloStore} from '../../shared/v2/index.js';
import {gameTime,gameHourFloat,vnDay} from '../../shared/v2/clock.js';
import {applyRelEvent,relLevel,unlocks} from '../../shared/v2/npc80/rel.js';
import {npcStateAt} from '../../shared/v2/npc_schedule.js';
import {freezeData} from '../../shared/v2/econ.js';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const validCompletion=i=>typeof i.source==='string'&&/^[a-z][a-z0-9_]{0,40}$/.test(i.source)&&typeof i.completionId==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(i.completionId);
const fail=code=>freezeData({ok:false,code});
/** Existing SoloStore only. No separate wallet/storage. Caller supplies position/time. */
export const createNpcSolo=Object.freeze(({store,records,anchors,paths,now,position,weather=()=>false,accountId='solo',completions}={})=>{
 if(assertSoloStore(store)!==true||typeof now!=='function')throw Error('INVALID_SOLO_HOST');
 const byId=new Map(records.map(r=>[r.id,r])),key='npc80:'+accountId;
 const read=tx=>tx.get(key)??{state:{npcs:{},completions:{}},receipts:{},completionReceipts:{}};
 const view=state=>freezeData({ok:true,state,rows:Object.entries(state.npcs).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([npcId,r])=>({npcId,points:r.points,level:relLevel(r.points),unlocks:unlocks(relLevel(r.points))})),giftAvailable:false});
 function command(kind,intent){
  if(!intent||!uuid(intent.requestId)||!byId.has(intent.npcId)&&kind!=='trusted'||kind==='trusted'&&!validCompletion(intent)||kind==='gift'&&(typeof intent.itemId!=='string'||!intent.itemId||intent.itemId.length>100))return fail('BAD_REQUEST');
  if(Object.keys(intent).some(k=>!({talk:['requestId','npcId'],gift:['requestId','npcId','itemId'],trusted:['requestId','source','completionId']}[kind]??[]).includes(k)))return fail('BAD_REQUEST');
  return store.tx(tx=>{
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
    const states=[at,at-2000].map(ms=>npcStateAt(record,anchors,paths,{...gameTime(ms),hourFloat:gameHourFloat(ms)},{raining:weather(ms)===true}));
    if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))result=fail('NO_SESSION');
    else if(!states.some(s=>s.talkable&&Math.hypot(s.x-p.x,s.z-p.z)<=4))result=fail(states.every(s=>s.activity==='sleep')?'NPC_ASLEEP':'NPC_TOO_FAR');
    else event={kind:'talk',npcId:intent.npcId};
   }
   if(event){
    const reduced=applyRelEvent(data.state,{...event,gameDay:t.day,vnDay:vnDay(at)},byId.get(event.npcId));
    if(!['GAINED','DAILY_CAP','GIFT_SLOT_USED'].includes(reduced.reason))result=fail(reduced.reason);
    else {data.state=reduced.state;const points=data.state.npcs[event.npcId].points,level=relLevel(points);result=freezeData({ok:true,npcId:event.npcId,gained:reduced.gained,points,level,unlocks:unlocks(level)});}
   }
   data.receipts[intent.requestId]={fingerprint,result};
   if(kind==='trusted'&&result.ok)data.completionReceipts[intent.source+':'+intent.completionId]=result;
   tx.set(key,data);return result;
  });
 }
 return Object.freeze({store,state:()=>view(read(store).state),talk:intent=>command('talk',intent),gift:intent=>command('gift',intent),trustedCompletion:intent=>command('trusted',intent),npcState:(npcId,at=now(),raining=weather(at)===true)=>npcStateAt(byId.get(npcId),anchors,paths,{...gameTime(at),hourFloat:gameHourFloat(at)},{raining})});
});
