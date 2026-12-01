// Owner: NX92. Read-only evidence for G4; G4/G16 retain transactions and emits.
import fs from 'node:fs';
import {ORDER_TTL_MS} from '../services.js';
import {fromInterim} from '../../../../js/shared/v2/npc80/convert.js';
import {npcStateAt} from '../../../../js/shared/v2/npc_schedule.js';
import {createStreetShelter} from '../../../../js/shared/v2/npc80/shelter.js';
import {gameTime,gameHourFloat} from '../../../../js/shared/v2/clock.js';
import {effects} from '../../../../js/shared/v2/needs.js';
import {freezeData} from '../../../../js/shared/v2/econ.js';

// Match the accepted snapshot lifetime already used by G11 and I1 jobs.
const SESSION_FRESH_MS=2500,RADIUS_M=4;
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
const exact=(v,keys)=>plain(v)&&Reflect.ownKeys(v).length===keys.length&&keys.every(key=>{
 const d=Object.getOwnPropertyDescriptor(v,key);return d?.enumerable===true&&Object.hasOwn(d,'value');
});
const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_.:-]{1,160}$/.test(v);
const slug=v=>typeof v==='string'&&/^[a-z][a-z0-9_]*$/.test(v)&&!['__proto__','prototype','constructor'].includes(v);
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const time=v=>Number.isSafeInteger(v)&&v>=0&&v<8e15;
const nonnegative=v=>Number.isSafeInteger(v)&&v>=0;
const point=v=>v&&[v.x,v.z].every(Number.isFinite)&&(v.y===undefined||Number.isFinite(v.y));
const resolve=v=>typeof v==='function'?v():v;
const instant=v=>v instanceof Date?v.getTime():typeof v==='string'?Date.parse(v):NaN;

// Same record/index conversion and anchor/path sources as api/npc.js. Neither
// names nor legacy aliases are a source of geometry or serving hours.
function loadContent(){
 const read=file=>JSON.parse(fs.readFileSync(new URL('../../../../'+file,import.meta.url),'utf8'));
 const index=read('content/v2/npc_index.json');
 const records=index.rows.map(row=>{
  const r=fromInterim(read(row.interimFile),row);if(r.error)throw Error('npc_content_invalid');return r;
 });
 return {records,anchors:read('content/v2/npc80/anchors.json'),paths:read('content/v2/npc80/paths.json'),
  shelter:createStreetShelter({events:read('content/v2/events.json'),world_v2:read('content/v2/world_v2.json')})};
}

const TASTE_SQL=`SELECT o.id,o.buyer_id,o.seller_id,o.kind,o.status,o.job_id,o.target,
 o.created_at AS started_at,o.expires_at,o.completed_at,l.created_at AS logged_at,
 l.receipt,l.buyer_paid,l.seller_got,l.into_till,l.seconds,l.counted,
 n.account_id AS consumed_by,n.key AS consumption_key,n.intent,n.result,
 o.xmin::text AS order_version,l.xmin::text AS log_version,n.xmin::text AS consumption_version,
 pg_current_xact_id_if_assigned()::xid::text AS reader_version
 FROM v2_service_order o
 JOIN v2_service_log l ON l.order_id=o.id AND l.buyer_id=o.buyer_id
  AND l.seller_id=o.seller_id AND l.kind=o.kind
 JOIN v2_needs_receipts n ON n.account_id=o.buyer_id AND n.key='i1:eat:'||o.id::text
 WHERE o.id=$1::uuid AND o.buyer_id=$2::uuid AND o.kind='eat' AND o.status='done'`;

function consumed(row,food,account,evidenceId,at){
 if(!row||row.id!==evidenceId||row.buyer_id!==account||!uuid(row.seller_id)||row.seller_id===account||
  row.kind!=='eat'||row.status!=='done'||row.job_id!==food.jobId||row.consumed_by!==account||row.consumption_key!=='i1:eat:'+row.id)return null;
 // NXWa's deliver(), log INSERT and done UPDATE all use one G11 transaction.
 // PostgreSQL tuple versions bind those actual writes without a new receipt
 // store. Later changes (even otherwise plausible JSON) invalidate the proof;
 // writes in this reader's uncommitted transaction cannot be evidence either.
 if(!/^[0-9]+$/.test(row.order_version)||Number(row.order_version)<3||row.order_version!==row.log_version||
  row.order_version!==row.consumption_version||row.order_version===row.reader_version)return null;
 const targetKeys=['food_id','lot_id','order_id','shift_id',...(Object.hasOwn(row.target??{},'seam')?['seam']:[])];
 if(!exact(row.target,targetKeys)||row.target.food_id!==food.id||!['lot_id','order_id','shift_id'].every(k=>id(row.target[k]))||
  Object.hasOwn(row.target,'seam')&&row.target.seam!=='g8u1')return null;
 const completed=instant(row.completed_at),started=instant(row.started_at),expires=instant(row.expires_at);
 if(![completed,started,expires].every(time)||started>completed||completed>=expires||instant(row.logged_at)!==completed||
  at<completed||at-completed>ORDER_TTL_MS)return null;
 const payment=row.receipt;
 if(!exact(payment,['orderId','kind','buyerPays','sellerGets','intoTill','buyerEffect','counted','seconds','earnedToday','repEligible','replay'])||
  payment.orderId!==row.id||payment.kind!=='eat'||payment.buyerEffect!==true||payment.replay!==false||
  typeof payment.counted!=='boolean'||typeof payment.repEligible!=='boolean'||!nonnegative(payment.earnedToday)||
  !['buyerPays','sellerGets','intoTill','seconds'].every(k=>nonnegative(payment[k]))||
  payment.buyerPays!==row.buyer_paid||payment.sellerGets!==row.seller_got||payment.intoTill!==row.into_till||
  payment.seconds!==row.seconds||payment.counted!==row.counted||payment.intoTill>payment.sellerGets)return null;
 // The real I1 eat producer consumes kind:'food', including catalogue drinks.
 // tasty and buffUntil are checked as data, never used to authorize learning.
 if(!exact(row.intent,['action','kind','id','tasty'])||row.intent.action!=='consume'||row.intent.kind!=='food'||
  row.intent.id!==food.id||typeof row.intent.tasty!=='boolean')return null;
 const view=row.result;
 if(!exact(view,['bungNo','suc','effects','buffUntil'])||![view.bungNo,view.suc,view.buffUntil].every(Number.isFinite)||
  view.bungNo<0||view.bungNo>100||view.suc<0||view.suc>100||view.buffUntil<0||view.buffUntil>=8e15||
  !exact(view.effects,['moveMul','canRun','heavyTaskMul']))return null;
 const expected=effects({hunger:view.bungNo,energy:view.suc});
 if(!Object.keys(expected).every(k=>view.effects[k]===expected[k]))return null;
 return completed;
}

/** All optional ports are server/test inputs. Construction performs no host or
 * content IO; downstream services are resolved afresh inside each G4 call.
 * HTTP callers only supply food/evidence IDs to the existing G4 authority. */
export function createFoodProofs({app,catalog,npcs,anchors,paths,shelter,now,sessions,raining}={}){
 const get=name=>app?.has(name)?app.get(name):null;
 // Preserve native clock precision when comparing accepted session times;
 // only G4's published proof timestamp is rounded to whole milliseconds.
 const clock=()=>{const at=now?now():app?.nowMs?.();return Number.isFinite(at)&&at>=0&&at<8e15?at:null;};
 const sessionSource=()=>sessions===undefined?get('sessions'):resolve(sessions);
 const sessionOf=(source,account)=>source?.byAccount?.get(account)??source?.get?.(account);
 const fresh=(s,account,at)=>at!==null&&s?.accountId===account&&s.state==='active'&&s.conn?.closed===false&&
  s.v?.pending===false&&point(s.entity)&&(id(s.id)||Number.isSafeInteger(s.id)&&s.id>0)&&
  Number.isFinite(s.lastAcceptT)&&Number.isFinite(s.connectedAt)&&s.lastAcceptT>=s.connectedAt&&
  at>=s.lastAcceptT&&at-s.lastAcceptT<=SESSION_FRESH_MS;
 function sample(tx,account){
  if(!uuid(account)||typeof tx?.q?.one!=='function'||typeof tx.q.query!=='function')return null;
  const source=sessionSource(),s=sessionOf(source,account),at=clock();if(!fresh(s,account,at))return null;
  return {tx,q:tx.q,account,source,s,at:Math.floor(at),observedAt:at,sid:s.id,conn:s.conn,validator:s.v,entity:s.entity,
   accepted:s.lastAcceptT,x:s.entity.x,z:s.entity.z};
 }
 function current(w){
  const at=clock(),s=w.s;
  return at!==null&&at>=w.observedAt&&w.tx.q===w.q&&sessionSource()===w.source&&sessionOf(w.source,w.account)===s&&
   s.id===w.sid&&s.conn===w.conn&&s.v===w.validator&&s.entity===w.entity&&s.lastAcceptT===w.accepted&&
   s.entity.x===w.x&&s.entity.z===w.z&&fresh(s,w.account,at);
 }
 const catalogOf=()=>catalog===undefined?get('shop4Learning')?.catalog:resolve(catalog);
 function foodFor(table,value){
  // I1 supplies G4's already validated catalogue. Use its published ID maps,
  // like the solo proof producer, without adding an incoming G4 rules import.
  if(!plain(table?.byFood)||!plain(table.idMap?.aliasToId)||!plain(table.idMap?.idToAlias))return null;
  const canonical=Object.hasOwn(table.byFood,value)?value:
   Object.hasOwn(table.idMap.aliasToId,value)?table.idMap.aliasToId[value]:null;
  const food=slug(canonical)&&table.byFood[canonical];
  return Object.hasOwn(table.idMap.idToAlias,canonical)&&food?.id===canonical&&food.recipe?.learnEntry===food.soId&&slug(food.teacher)&&
   (food.seller===null||slug(food.seller))?food:null;
 }
 let content;
 function npcContent(){
  if(content)return content;
  const source=npcs===undefined?loadContent():{records:npcs,anchors,paths,shelter};
  if(!Array.isArray(source.records)||!plain(source.anchors)||!plain(source.paths)||
   source.records.some(r=>!slug(r?.id?.slice(4))||!r.id.startsWith('npc.')||!Array.isArray(r.schedule)))return null;
  const copy=freezeData(structuredClone({records:source.records,anchors:source.anchors,paths:source.paths})),byId=new Map(copy.records.map(r=>[r.id,r]));
  if(byId.size!==copy.records.length)return null;
  return content={...copy,byId,shelter:source.shelter};
 }
 async function near(w,npcId){
  const c=npcContent(),record=c?.byId.get('npc.'+npcId);if(!record)return false;
  let wet;
  if(raining)wet=await raining(w.at);
  else{
   const weather=await get('worldclock')?.weather(w.at);
   if(!Number.isFinite(weather?.intensity)||weather.intensity<0||weather.intensity>1)return false;
   wet=weather.intensity>.15;
  }
  if(typeof wet!=='boolean'||!current(w))return false;
  const state=npcStateAt(record,c.anchors,c.paths,{...gameTime(w.at),hourFloat:gameHourFloat(w.at)},{raining:wet,shelter:c.shelter});
  return state.ok!==false&&state.atWork===true&&state.talkable===true&&state.moving===false&&state.offHours===false&&
   [state.x,state.z].every(Number.isFinite)&&Math.hypot(state.x-w.x,state.z-w.z)<=RADIUS_M;
 }
 async function proof(stage,tx,account,input){
  try{
   if(!exact(input,['foodId','evidenceId'])||!slug(input.foodId)||!id(input.evidenceId)||stage==='taste'&&!uuid(input.evidenceId))return null;
   const {foodId,evidenceId}=input,w=sample(tx,account);if(!w)return null;
   const food=foodFor(await catalogOf(),foodId);if(!food||!current(w))return null;
   const npcId=food.seller??food.teacher;
   if(stage==='find')return await near(w,npcId)&&current(w)?Object.freeze({npcId,atMs:w.at,verified:true}):null;
   const row=await w.q.one(TASTE_SQL,[evidenceId,account]);if(!current(w))return null;
   const atMs=consumed(row,food,account,evidenceId,clock());
   return atMs===null?null:Object.freeze({npcId,atMs,verified:true});
  }catch{return null;}
 }
 return Object.freeze({
  find:(tx,account,input)=>proof('find',tx,account,input),
  taste:(tx,account,input)=>proof('taste',tx,account,input),
  async teacherNear(tx,account,teacherId){
   try{
    if(!slug(teacherId))return false;
    const w=sample(tx,account);if(!w)return false;
    const table=await catalogOf();
    if(!current(w)||!Object.values(table?.byFood??{}).some(f=>f.teacher===teacherId&&foodFor(table,f.id)))return false;
    return await near(w,teacherId)&&current(w);
   }catch{return false;}
  },
 });
}
