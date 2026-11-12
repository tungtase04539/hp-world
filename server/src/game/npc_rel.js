import {createHash} from 'node:crypto';
import {isUuid} from '../chat/util.js';
import {gameTime,gameHourFloat,vnDay} from '../../../js/shared/v2/clock.js';
import {npcStateAt} from '../../../js/shared/v2/npc_schedule.js';
import {applyRelEvent,relLevel,unlocks} from '../../../js/shared/v2/npc80/rel.js';
import {freezeData} from '../../../js/shared/v2/econ.js';
import {createNpcGift} from './v2/npc_gift.js';
const fail=code=>freezeData({ok:false,code});
const validCompletion=i=>typeof i.source==='string'&&/^[a-z][a-z0-9_]{0,40}$/.test(i.source)&&typeof i.completionId==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(i.completionId);
const intentHash=(kind,i)=>createHash('sha256').update(JSON.stringify([kind,i.npcId??null,i.itemId??null,i.source??null,i.completionId??null])).digest('hex');
/**
 * All writes: db.tx -> account row lock -> receipt -> reducer -> state + receipt.
 * authority(id) supplies active sessionId/canPlay/age/position. weather(ms) is
 * injected shared rain. completions.resolve(q,accountId,{source,completionId})
 * must read durable trusted attribution, returning {kind:buy|favour|event,npcId}.
 * No HTTP handler exposes trustedCompletion. No current bus kind proves it.
 */
export const createNpcRel=Object.freeze(({db,records,anchors,paths,shelter,now=Date.now,authority,weather=()=>false,bus,completions}={})=>{
 const byId=new Map(records.map(r=>[r.id,r]));let stopped=false;
 const npcState=(npcId,at=now(),raining=weather(at)===true)=>npcStateAt(byId.get(npcId),anchors,paths,{...gameTime(at),hourFloat:gameHourFloat(at)},{raining,shelter});
 const load=async(q,id)=>{
  const rows=(await q.query('SELECT npc_id,points,flags FROM v2_npc_rel WHERE account_id=$1 ORDER BY npc_id',[id])).rows,state={npcs:{},completions:{}};
  for(const row of rows){const h=row.flags.g12??{};state.npcs[row.npc_id]={points:row.points,talkDays:h.talkDays??{},purchaseDays:h.purchaseDays??{},giftDays:h.giftDays??{}};Object.assign(state.completions,h.completions??{});}
  return state;
 };
 const gifts=createNpcGift({db,records,anchors,now,authority,weather,bus,load,npcState});
 const state=async id=>{
  if(stopped)return fail('SERVICE_STOPPED');if(!isUuid(id))return fail('BAD_REQUEST');
  const value=await load(db,id);return freezeData({ok:true,state:value,rows:Object.entries(value.npcs).map(([npcId,r])=>({npcId,points:r.points,level:relLevel(r.points),unlocks:unlocks(relLevel(r.points))})),giftAvailable:await gifts.available()});
 };
 async function command(kind,id,intent){
  if(stopped)return fail('SERVICE_STOPPED');
  if(kind==='gift')return gifts.command(id,intent);
  const allowed={talk:['npcId','requestId'],trusted:['source','completionId','requestId']}[kind];
  if(!isUuid(id)||!intent||Array.isArray(intent)||!isUuid(intent.requestId)||Object.keys(intent).some(k=>!allowed.includes(k))||kind!=='trusted'&&!byId.has(intent.npcId)||kind==='trusted'&&!validCompletion(intent))return fail('BAD_REQUEST');
  const fingerprint=intentHash(kind,intent),completionKey=kind==='trusted'?intent.source+':'+intent.completionId:null;
  const committed=await db.tx(async q=>{
   const account=await q.one('SELECT id,status FROM accounts WHERE id=$1 FOR UPDATE',[id]);
   if(!account||account.status!=='active')return {result:fail('NOT_ELIGIBLE')};
   const old=await q.one('SELECT fingerprint,result FROM v2_npc_rel_receipts WHERE account_id=$1 AND request_id=$2',[id,intent.requestId]);
   if(old)return {result:old.fingerprint===fingerprint?old.result:fail('INTENT_CONFLICT')};
   let result,event;
   if(completionKey){
    const prior=await q.one('SELECT fingerprint,result FROM v2_npc_rel_receipts WHERE account_id=$1 AND completion_key=$2',[id,completionKey]);
    if(prior)result=prior.fingerprint===fingerprint?prior.result:fail('INTENT_CONFLICT');
   }
   const at=now(),day=gameTime(at).day;
   if(!Number.isSafeInteger(day))return {result:fail('INVALID_TIME')};
   if(!result&&kind==='talk'){
    const ctx=await authority?.(id,{q});
    if(!ctx?.sessionId||ctx.canPlay!==true||ctx.dailyLimitReached||!['16-17','18+'].includes(ctx.age)||!Number.isFinite(ctx.position?.x)||!Number.isFinite(ctx.position?.z))result=fail('NO_SESSION');
    else {
     const states=[npcState(intent.npcId,at),npcState(intent.npcId,at-2000)];
     // The active wet state's shelter target is an extra latency candidate only
     // while its corresponding policy is active; dry clients cannot target it.
     for(const ms of [at,at-2000]){
      const s=npcState(intent.npcId,ms),b=byId.get(intent.npcId).schedule[s.blockIndex];
      if(s.wet&&s.talkable&&!s.moving&&['shelter','indoors'].includes(b?.rain)){
       const p=anchors.points[anchors.npcs[intent.npcId].blocks[s.blockIndex].wet];
       if(p)states.push({...s,x:p.x,z:p.z});
      }
     }
     if(!states.some(s=>s.talkable&&Math.hypot(s.x-ctx.position.x,s.z-ctx.position.z)<=4))result=fail(states.every(s=>s.activity==='sleep')?'NPC_ASLEEP':'NPC_TOO_FAR');
     else event={kind:'talk',npcId:intent.npcId};
    }
   }
   if(!result&&kind==='trusted'){
    const fact=await completions?.resolve?.(q,id,{source:intent.source,completionId:intent.completionId});
    if(!fact||!['buy','favour','event'].includes(fact.kind)||!byId.has(fact.npcId))result=fail('COMPLETION_UNAVAILABLE');
    else event={kind:fact.kind,npcId:fact.npcId,completionId:completionKey};
   }
   let emit;
   if(event){
    const current=await load(q,id),reduced=applyRelEvent(current,{...event,gameDay:day,vnDay:vnDay(at)},byId.get(event.npcId));
    if(!['GAINED','DAILY_CAP','GIFT_SLOT_USED'].includes(reduced.reason))result=fail(reduced.reason);
    else {
     const r=reduced.state.npcs[event.npcId],level=relLevel(r.points),u=unlocks(level),h={...r,completions:Object.fromEntries(Object.entries(reduced.state.completions).filter(([,v])=>v.endsWith(':'+event.npcId)))};delete h.points;
     const keys=o=>Object.keys(o).sort((a,b)=>Number(a)-Number(b));
     const talkDay=keys(r.talkDays).at(-1),buyDay=keys(r.purchaseDays).at(-1),giftDay=Object.keys(r.giftDays).sort().at(-1);
     await q.query(`INSERT INTO v2_npc_rel(account_id,npc_id,points,talk_game_day,buy_game_day,buy_count,gift_vn_day,flags,updated_at)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(account_id,npc_id) DO UPDATE SET
      points=EXCLUDED.points,talk_game_day=EXCLUDED.talk_game_day,buy_game_day=EXCLUDED.buy_game_day,buy_count=EXCLUDED.buy_count,gift_vn_day=EXCLUDED.gift_vn_day,flags=EXCLUDED.flags,updated_at=EXCLUDED.updated_at`,
      [id,event.npcId,r.points,talkDay??null,buyDay??null,buyDay===undefined?0:r.purchaseDays[buyDay],giftDay??null,{g12:h,unlocks:u},new Date(at)]);
     result={ok:true,npcId:event.npcId,gained:reduced.gained,points:r.points,level,unlocks:u};
     if(reduced.gained>0)emit={accountId:id,npcId:event.npcId,gained:reduced.gained,points:r.points,level};
    }
   }
   // A replay under a NEW request ID need not create a second completion key.
   const priorCompletion=completionKey&&await q.one('SELECT 1 FROM v2_npc_rel_receipts WHERE account_id=$1 AND completion_key=$2',[id,completionKey]);
   await q.query('INSERT INTO v2_npc_rel_receipts(account_id,request_id,fingerprint,completion_key,result) VALUES($1,$2,$3,$4,$5)',[id,intent.requestId,fingerprint,priorCompletion||result.ok!==true?null:completionKey,result]);
   return {result,emit};
  });
  // The transaction promise resolves only after COMMIT. Replays never emit.
  if(committed.emit&&!stopped){try{bus?.emit('v2.relationship.gain',committed.emit);}catch{}}
  return freezeData(committed.result);
 }
 return Object.freeze({state,talk:(id,intent)=>command('talk',id,intent),gift:(id,intent)=>command('gift',id,intent),trustedCompletion:(id,intent)=>command('trusted',id,intent),npcState,stop(){stopped=true;gifts.stop();}});
});
