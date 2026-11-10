import fs from 'node:fs';
import {loadTables,seededRandom} from '../../harness.mjs';
import {createLocalSoloStore} from '../../../../js/v2/solo/store.js';
import {createSoloJobs4} from '../../../../js/v2/solo/jobs4.js';
import {createSoloSo,createStandaloneSoStore} from '../../../../js/v2/solo/so.js';
import {servicePlugins} from '../../../../js/shared/v2/jobs/service/index.js';
import {fishingCue} from '../../../../js/shared/v2/jobs/service/fishing.js';
import {definePlugin} from '../../../../js/shared/v2/jobs_api.js';
import {buildSoCatalog} from '../../../../js/shared/v2/so16/catalog.js';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../../../../js/shared/v2/clock.js';

export const root=new URL('../../../../',import.meta.url);
export const tables=loadTables(root);
const read=p=>JSON.parse(fs.readFileSync(new URL(p,root),'utf8'));
const art=n=>read('content/v2/so16/'+n+'.json');
export const catalog=buildSoCatalog({index:read('content/v2/so_index.json'),rows16:art('rows'),overlay:art('overlay'),missions:art('missions_src'),kites:art('kites_extra'),art:{...art('art'),layout:art('layout'),frames:art('frames'),rewards:art('rewards')}});
export const atHour=h=>Math.ceil(V2_CLOCK_EPOCH_MS+h/24*GAME_DAY_S*1000);
export const context=()=>({canPlay:true,age:'18+',accountCreatedAt:atHour(10)-96*3600000,
 position:{x:-441.9,z:-58.8},weather:{state:'clear',wind:.7},playedMinutesToday:0});
export const disk=()=>{
 const data=new Map();let fail=false,writes=0;
 return {data,get writes(){return writes;},get fail(){return fail;},set fail(value){fail=value;},
  getItem:key=>data.get(key)??null,setItem(key,value){writes++;if(fail)throw new DOMException('blocked','QuotaExceededError');data.set(key,value);}};
};
export function serviceLog(task){
 const events=[];
 const add=(kind,payload,atMs,scheduledMs)=>events.push({kind,payload,atMs,reactionMs:atMs-scheduledMs});
 if(task.jobId==='ngu_dan_song'){
  const fish=(kind,payload,atMs)=>{
   const event={kind,payload:{...payload,role:task.role},atMs,reactionMs:0};
   event.reactionMs=atMs-fishingCue(task,event,events);events.push(event);
  };
  if(task.mode==='night_net')fish('read_water',{roundId:'night'},task.waterCue.targetAtMs);
  for(const row of task.rounds){
   const payload={roundId:row.id};fish('read_water',payload,row.read.targetAtMs);
   if(row.gear==='rod'){fish('rod_cast',payload,row.cast.targetAtMs);fish('hook',payload,row.bite.targetAtMs);}
   else{fish('press',payload,row.hold.targetAtMs);const release=row.hold.targetAtMs+.78*task.net.chargeMs;fish('release',payload,release);fish('spread',payload,release+task.net.flightMs);}
   fish('retrieve',payload,row.retrieve.targetAtMs);
  }
  for(const beat of task.pulls.filter(b=>b.role===task.role))fish('pull',{beatId:beat.id,lane:beat.lane},beat.targetAtMs);
  if(task.mode==='night_net')fish('retrieve_net',{},task.retrieval.targetAtMs);
  fish('complete',{},task.completion.targetAtMs);
 }else if(task.jobId==='nghe_si'){
  for(const beat of task.stimuli)add('tap',{beatId:beat.id,lane:beat.lane},beat.targetAtMs,beat.scheduledMs);
  add('complete',{},task.completion.targetAtMs,task.completion.scheduledMs);
 }else if(task.jobId==='sua_xe'){
  let previous=-10000;
  for(const step of task.steps){
   const payload={stepId:step.id,partId:step.partId},cue=Math.max(step.scheduledMs,previous+task.retryDelayMs);
   const at=Math.max(step.targetAtMs,cue+task.validation.minReactionMs+80);
   add(step.action==='torque'?'press':step.action,payload,at,cue);previous=at;
   if(step.action==='torque'){previous=at+step.arcCenterDeg/task.torque.rotationDeg*task.torque.rotationMs;add('release',payload,previous,cue);}
  }
 }else throw Error('unsupported_private_fixture');
 return events;
}
// A separate G2 group on the same engine; its scorer is deliberately small.
export const otherPlugin=definePlugin({id:'boc_xep',group:'port',roles:['boc_xep'],
 makeTask:seed=>({seed,kind:'nx02_other'}),minDurationS:()=>1,
 score:()=>({valid:true,quality:1,flags:[]})});
export function fixture({storage=disk(),store,account='solo',hour=10,seed=13,onEvent,plugins=[...servicePlugins,otherPlugin]}={}){
 let at=atHour(hour),rngCalls=0;const events=[],random=seededRandom(seed);
 store??=createLocalSoloStore({storage});
 const now=()=>at,ctx=context();
 const jobs=createSoloJobs4({store,tables,plugins,now,rng:()=>{rngCalls++;return random();},
  policies:Object.fromEntries(servicePlugins.filter(p=>plugins.includes(p)).map(p=>[p.id,{offerContext:(_q,offer)=>({now:offer.at,soUnlocked:[]})}])),
  onEvent:(kind,payload)=>{events.push({kind,payload});onEvent?.(kind,payload);}});
 return {storage,store,jobs,account,now,ctx,events,get rngCalls(){return rngCalls;},
  setAt:value=>at=value,advance:value=>at+=value,
  offer(jobId='ngu_dan_song',who=account){const offer=jobs.offers(who,ctx).find(t=>t.jobId===jobId);if(!offer?.available)throw Error('fixture_offer:'+offer?.reason);return offer;},
  finish(offer,who=account,extra={}){
   jobs.accept(who,{taskId:offer.taskId,reqId:1},ctx);
   const log=offer.jobId==='boc_xep'?[{kind:'lift',atMs:200,reactionMs:200},{kind:'drop',atMs:1501,reactionMs:301}]:serviceLog(offer.task);
   at+=log.at(-1).atMs;
   const body={taskId:offer.taskId,reqId:2,events:log};
   return {offer,body,result:jobs.finish(who,body,{...ctx,...extra})};
  }};
}
export function realSo(store,now,accountId='solo'){
 return createSoloSo({store,now,catalog,accountId,albumStore:{close(){}}});
}
export const standalone=(storage=disk())=>({storage,store:createStandaloneSoStore({storage})});
export const catchKey='v2.service.fishRecords';
export const soKey='hp3d.v2.so.v1';
export const turn=()=>new Promise(resolve=>setImmediate(resolve));
export const gate=()=>{let release;const promise=new Promise(resolve=>release=resolve);return {promise,release};};
export function withoutAcks(value){
 const clone=structuredClone(value);
 for(const account of Object.values(clone?.[catchKey]?.accounts??{}))delete account.soAcks;
 return clone;
}
