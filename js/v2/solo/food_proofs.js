import {assertSoloStore} from '../../shared/v2/index.js';
import {freezeData,ruleError} from '../../shared/v2/econ.js';
import {gameTime,gameHourFloat} from '../../shared/v2/clock.js';
import {npcStateAt} from '../../shared/v2/npc_schedule.js';
import {effects} from '../../shared/v2/needs.js';
import {validKey} from '../../shared/v2/needs/daily_costs.js';

export const FOOD_PROOFS_VERSION = 1;
const KEY='v2.food.proofs.solo.v1';
// The NPC80 interaction picker uses this same four-metre radius.
const RADIUS_M=4;
const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&[Object.prototype,null].includes(Object.getPrototypeOf(value));
const exact=(value,keys)=>plain(value)&&Reflect.ownKeys(value).length===keys.length&&keys.every(key=>{
 const property=Object.getOwnPropertyDescriptor(value,key);
 return property?.enumerable===true&&Object.hasOwn(property,'value');
});
const id=value=>typeof value==='string'&&/^[a-zA-Z0-9_.:-]{1,160}$/.test(value);
const slug=value=>typeof value==='string'&&/^[a-z][a-z0-9_]*$/.test(value)&&!['__proto__','prototype','constructor'].includes(value);
const time=value=>Number.isSafeInteger(value)&&value>=0&&value<8e15;
const point=value=>exact(value,['x','z'])&&[value.x,value.z].every(Number.isFinite);
const fail=code=>{throw Object.assign(Error(code),{code});};
const sync=value=>{
 if(typeof value?.then==='function'){Promise.resolve(value).catch(()=>{});fail('unavailable');}
 return value;
};
const bytes=value=>JSON.stringify(value);
const put=(object,key,value)=>Object.defineProperty(object,key,{value,writable:true,enumerable:true,configurable:true});
const empty=()=>({version:1,scope:'solo',nextSerial:1,events:{},requests:{},consumptions:{}});

/** Local solo evidence only. All context ports are trusted simulation inputs;
 * action bodies contain IDs, never time, position, NPCs or receipt objects. */
export function createSoloFoodProofs({store,catalog,npcs,anchors,paths,shelter,now,position,raining,signal,isCurrent=()=>true}={}){
 let disposed=false,records;
 const alive=()=>!disposed&&!signal?.aborted&&sync(isCurrent())===true;
 const available=()=>{
  if(!alive()||assertSoloStore(store)!==true||typeof store.status!=='function')return false;
  const status=sync(store.status());
  return status?.persistent===true&&typeof status.key==='string'&&status.key!=='hp3d.v2.so.v1';
 };
 try{
  if(!available()||!plain(catalog?.byFood)||!plain(catalog?.idMap?.aliasToId)||!plain(catalog?.idMap?.idToAlias)||!Array.isArray(npcs)||!plain(anchors)||!plain(paths)||![now,position,raining,isCurrent].every(fn=>typeof fn==='function'))return ruleError('unavailable');
  // Parsed G12 inputs remain a stable authority snapshot for this lifetime.
  catalog=freezeData(structuredClone(catalog));npcs=freezeData(structuredClone(npcs));anchors=freezeData(structuredClone(anchors));paths=freezeData(structuredClone(paths));
  if(npcs.some(record=>!plain(record)||typeof record.id!=='string'||!Array.isArray(record.schedule)))return ruleError('unavailable');
  records=new Map(npcs.map(record=>[record.id,record]));
  if(records.size!==npcs.length)return ruleError('unavailable');
 }catch{return ruleError('unavailable');}
 const clock=()=>{const at=sync(now());if(!time(at))fail('unavailable');return at;};
 const check=q=>{if(q!==store||!available())fail('unavailable');};
 const foodFor=value=>{
  // The validated G4 catalogue owns aliases and job classifications. Do not
  // infer IDs from display names or accept arbitrary consumption aliases.
  const canonical=Object.hasOwn(catalog.byFood,value)?value:catalog.idMap.aliasToId[value];
  const food=slug(canonical)&&catalog.byFood[canonical];
  return food?.id===canonical&&Object.hasOwn(catalog.idMap.idToAlias,canonical)&&food.recipe?.learnEntry===food.soId&&slug(food.teacher)&&(food.seller===null||slug(food.seller))?food:null;
 };
 const kindFor=food=>['tra_da','ca_phe'].includes(food.jobId)?'drink':'food';
 const presence=(npcId,at,wet,pos)=>{
  const record=records.get('npc.'+npcId);
  if(!slug(npcId)||!record||!time(at)||typeof wet!=='boolean'||!point(pos))return false;
  const state=npcStateAt(record,anchors,paths,{...gameTime(at),hourFloat:gameHourFloat(at)},{raining:wet,shelter});
  return state.ok!==false&&state.talkable===true&&state.atWork===true&&state.offHours===false&&state.moving===false&&
    [state.x,state.z].every(Number.isFinite)&&Math.hypot(state.x-pos.x,state.z-pos.z)<=RADIUS_M;
 };
 const sample=()=>{
  const atMs=clock(),p=sync(position()),wet=sync(raining());
  if(!p||![p.x,p.z].every(Number.isFinite)||p.y!==undefined&&!Number.isFinite(p.y)||typeof wet!=='boolean')fail('unavailable');
  return {atMs,position:{x:p.x,z:p.z},raining:wet};
 };
 const load=q=>{
  const data=sync(q.get(KEY))??empty();
  if(!exact(data,['version','scope','nextSerial','events','requests','consumptions'])||data.version!==1||data.scope!=='solo'||!Number.isSafeInteger(data.nextSerial)||data.nextSerial<1||!['events','requests','consumptions'].every(key=>plain(data[key])))fail('unavailable');
  return structuredClone(data);
 };
 const consumption=(q,food,consumptionId)=>{
  if(!validKey(consumptionId))return null;
  const receipt=sync(q.get('v2needs:solo:receipt:'+consumptionId));
  if(!exact(receipt,['intent','result'])||!exact(receipt.intent,['action','kind','id','tasty'])||receipt.intent.action!=='consume'||receipt.intent.kind!==kindFor(food)||receipt.intent.id!==food.id||typeof receipt.intent.tasty!=='boolean')return null;
  const view=receipt.result;
  if(!exact(view,['bungNo','suc','effects','buffUntil'])||![view.bungNo,view.suc,view.buffUntil].every(Number.isFinite)||view.bungNo<0||view.bungNo>100||view.suc<0||view.suc>100||view.buffUntil<0||!exact(view.effects,['moveMul','canRun','heavyTaskMul']))return null;
  const expected=effects({hunger:view.bungNo,energy:view.suc});
  if(!['moveMul','canRun','heavyTaskMul'].every(key=>view.effects[key]===expected[key]))return null;
  // Neither tasty nor buffUntil authorizes learning. This unstamped receipt
  // proves consumption identity; atMs below is a separate observation time.
  return bytes(receipt);
 };
 const eventFor=(q,data,stage,food,evidenceId,at)=>{
  const event=data.events[evidenceId];
  if(!exact(event,['version','scope','evidenceId','requestId','foodId','stage','npcId','atMs','position','raining','consumptionId','consumptionBytes'])||event.version!==1||event.scope!=='solo'||event.evidenceId!==evidenceId||event.foodId!==food.id||event.stage!==stage||!id(event.requestId)||!time(event.atMs)||event.atMs>at||event.npcId!==(food.seller??food.teacher)||!presence(event.npcId,event.atMs,event.raining,event.position))return null;
  const request=data.requests['capture:'+event.requestId];
  if(!exact(request,['intent','evidenceId','eventBytes'])||request.evidenceId!==evidenceId||request.eventBytes!==bytes(event)||!exact(request.intent,stage==='find'?['stage','foodId']:['stage','foodId','consumptionId'])||request.intent.stage!==stage||foodFor(request.intent.foodId)?.id!==food.id)return null;
  if(stage==='taste'){
   if(event.consumptionId!==request.intent.consumptionId||data.consumptions['consume:'+event.consumptionId]!==evidenceId||event.consumptionBytes!==consumption(q,food,event.consumptionId)||event.consumptionBytes===null)return null;
  }else if(event.consumptionId!==null||event.consumptionBytes!==null)return null;
  return event;
 };
 const capture=(stage,body)=>{
  try{
   if(!exact(body,stage==='find'?['requestId','foodId']:['requestId','foodId','consumptionId'])||!id(body.requestId)||!slug(body.foodId)||stage==='taste'&&!validKey(body.consumptionId))fail('invalid_request');
   // Detach caller input before invoking any trusted port.
   const input=structuredClone(body),food=foodFor(input.foodId);
   if(!food)fail('unknown_food');
   if(!available())fail('unavailable');
   const result=sync(store.tx(q=>{
    check(q);
    const data=load(q),at=clock(),requestKey='capture:'+input.requestId;
    const intent={stage,foodId:input.foodId,...(stage==='taste'?{consumptionId:input.consumptionId}:{})};
    const old=data.requests[requestKey];
    if(old){
     if(bytes(old.intent)!==bytes(intent))fail('conflict');
     const event=eventFor(q,data,stage,food,old.evidenceId,at);
     if(!event)fail('invalid_proof');
     check(q);return freezeData({ok:true,evidenceId:event.evidenceId,foodId:food.id,stage,atMs:event.atMs,replayed:true});
    }
    const receiptBytes=stage==='taste'?consumption(q,food,input.consumptionId):null;
    if(stage==='taste'&&receiptBytes===null)fail('invalid_consumption');
    if(stage==='taste'&&Object.hasOwn(data.consumptions,'consume:'+input.consumptionId))fail('conflict');
    const observed=sample();
    if(observed.atMs<at||Object.values(data.events).some(event=>!time(event.atMs)||event.atMs>observed.atMs))fail('unavailable');
    const npcId=food.seller??food.teacher;
    if(!presence(npcId,observed.atMs,observed.raining,observed.position))fail('npc_absent');
    if(data.nextSerial>=Number.MAX_SAFE_INTEGER)fail('unavailable');
    const evidenceId='foodproof:solo:'+data.nextSerial++;
    if(Object.hasOwn(data.events,evidenceId))fail('unavailable');
    const event={version:1,scope:'solo',evidenceId,requestId:input.requestId,foodId:food.id,stage,npcId,...observed,
     consumptionId:stage==='taste'?input.consumptionId:null,consumptionBytes:receiptBytes};
    put(data.events,evidenceId,event);put(data.requests,requestKey,{intent,evidenceId,eventBytes:bytes(event)});
    if(stage==='taste')put(data.consumptions,'consume:'+input.consumptionId,evidenceId);
    check(q);sync(q.set(KEY,data));check(q);
    return freezeData({ok:true,evidenceId,foodId:food.id,stage,atMs:event.atMs,replayed:false});
   }));
   if(!available())fail('unavailable');
   return result;
  }catch(error){return ruleError(['invalid_request','unknown_food','conflict','invalid_proof','invalid_consumption','npc_absent'].includes(error?.code)?error.code:'unavailable');}
 };
 const lookup=(q,account,input,stage)=>{
  try{
   check(q);
   if(account!=='solo'||!exact(input,['foodId','evidenceId'])||!id(input.evidenceId)||!slug(input.foodId))return null;
   const food=foodFor(input.foodId);if(!food)return null;
   const event=eventFor(q,load(q),stage,food,input.evidenceId,clock());
   check(q);return event?freezeData({npcId:event.npcId,atMs:event.atMs,verified:true}):null;
  }catch{return null;}
 };
 return Object.freeze({
  captureFind(body){return capture('find',body);},
  captureTaste(body){return capture('taste',body);},
  find(q,account,input){return lookup(q,account,input,'find');},
  taste(q,account,input){return lookup(q,account,input,'taste');},
  teacherNear(q,account,npcId){
   try{
    check(q);if(account!=='solo'||!slug(npcId))return false;
    const observed=sample(),near=presence(npcId,observed.atMs,observed.raining,observed.position);
    check(q);return near;
   }catch{return false;}
  },
  dispose(){disposed=true;},
 });
}
