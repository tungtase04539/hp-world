// Pure builders only. Browser module worker and cooperative main-thread fallback
// share buildKitRequest; malformed input is an explicit error, never a box substitute.
import {buildBuildingChunks} from './lod0.js';
import {buildLod1Chunks,mergeLod1Cells} from './lod1.js';
import {buildLod2Chunks} from './lod2.js';
import {assembleBuilding} from './assemble.js';
import {variantOf} from './variant.js';
import {layout} from './grammar.js';
import {fallbackPixels} from './cards.js';
import {KIT_RENDER} from './render_consts.js';
import {openKitCache} from './cache.js';
let inputs=null;
let cache=null,cacheEvents=[];
// Async message handlers can overlap. Serialize cache state/LRU transactions,
// including open/close, without retaining the previous packet in the tail.
let cacheQueue=Promise.resolve();
export function receiveKitCacheMessage(message){
 const result=cacheQueue.then(()=>handleKitCacheMessage(message));
 cacheQueue=result.then(()=>{},()=>{});return result;
}
async function handleKitCacheMessage(message){
 try{
  let value;
  const op=message.op.slice(6);
  if(op==='open'){
   cache?.close();cacheEvents=[];
   cache=await openKitCache(message.signature,globalThis.indexedDB,{profile:message.profile,
    now:()=>performance.timeOrigin-message.timeOrigin+performance.now(),
    observe:row=>cacheEvents.push({...row,thread:'worker'})});
  }else{
   if(!cache||!['get','put','remove','close'].includes(op))throw Error('Invalid kit cache message');
   value=await cache[op](message.key,message.packet);
  }
  return {ok:true,id:message.id,op:message.op,value,cache:{stats:{...cache.stats},events:cacheEvents.splice(0)}};
 }catch(error){return {ok:false,id:message.id,op:message.op,error:String(error.stack||error)};}
}
const receiveMessage=message=>typeof message?.op==='string'&&message.op.startsWith('cache:')?receiveKitCacheMessage(message):receiveKitMessage(message);
export function initKitWorker(data){if(!data?.catalog)throw Error('Kit worker initialization needs catalog');inputs=data;return {ok:true,op:'init'};}
export function kitWorkerInput(building,data=inputs){
 if(building.kitRaw)return building;
 const rec=building.rec??building,raw=data?.raw?.[rec.kit];
 if(!raw){if(building.footprint&&building.eave)return building;throw Error('Unknown worker kit '+rec.kit);}
 const variant=data.variants[rec.kit],params=variantOf(variant,rec.variantSeed,rec.k,rec.ctx),lay=layout(rec,raw,params);
 return {rec,kitRaw:raw,params,lay};
}
// Assemblers accept one closure state. Compose the original shop parts from
// each required state without changing any shell, cap or non-shop decision.
function shopAssembly(input,profile,catalog,hour,states){
 const names=new Set(Object.values(states??{}).map(s=>typeof s==='string'?s:s.state));
 const baseState=names.size===1?[...names][0]:'closed';
 const base=assembleBuilding({...input,profile,catalog,hour,state:baseState||'closed'});
 if(names.size<=1)return base;
 const versions=new Map([[baseState,base]]),choose=part=>{const m=/^shop:(\d+):/.exec(part.key||'');return m?(typeof states[m[1]]==='string'?states[m[1]]:states[m[1]]?.state)??'closed':null;};
 for(const name of names)if(!versions.has(name))versions.set(name,assembleBuilding({...input,profile,catalog,hour,state:name}));
 return {...base,parts:base.parts.filter(p=>choose(p)===null).concat([...versions].flatMap(([name,a])=>a.parts.filter(p=>choose(p)===name))),emit:base.emit.filter(p=>choose(p)===null).concat([...versions].flatMap(([name,a])=>a.emit.filter(p=>choose(p)===name)))};
}
export function* buildKitSteps(message,data=inputs){
 if(!['lod0','lod1','lod2'].includes(message?.op)||!['T3','T2','T2M','T1','T0'].includes(message.profile)||!Array.isArray(message.buildings)||typeof message.cell!=='string')throw Error('Invalid kit worker message');
 const banks=message.kitBanks??KIT_RENDER.cardArrayBanks;
 if(![4,2,1].includes(banks))throw Error('Invalid kit bank limit');
 const lod=Number(message.op.slice(3)),entries=[],catalog=message.catalog??data?.catalog,cards=message.cards??data?.cards;
 if(lod<2&&!catalog)throw Error('Kit worker not initialized');
 const fallback=lod===1&&cards?.published===false?fallbackPixels(cards).addresses:null;
 const cardPlan=fallback?{catalog:cards,layerOf:key=>fallback.get(key)}:cards;
 for(const building of message.buildings){
  const input=lod===2&&building.footprint&&building.eave?building:kitWorkerInput(building,data),rec=input.rec??building,index=rec.index;
  if(rec.dead)throw Error('Dead building sent to kit worker');
  const states=message.states?.[index]??{},state=typeof states==='string'?states:'closed';
  let result;
  if(lod===0||lod===1){const assembly=shopAssembly(input,message.profile,catalog,message.hour??12,typeof states==='object'?states:{0:state});const prepared={...input,assembly,hour:message.hour??12,state,budget:{residency:data?.residency}};
   result=lod===0?buildBuildingChunks(prepared,{profile:message.profile,catalog,budget:prepared.budget}):buildLod1Chunks(prepared,{profile:message.profile,catalog,cards:cardPlan,banks});
  }else result=buildLod2Chunks(input,{profile:message.profile,catalog});
  entries.push({id:rec.id,index,rec:{id:rec.id,index,cx:rec.cx??0,cz:rec.cz??0},chunks:result.chunks,emit:result.emit?.tris?result.emit:null,tris:result.tris,bytes:result.bytes});
  yield {index,phase:'build'};
 }
 const groups=lod>0?mergeLod1Cells(entries,{cellM:KIT_RENDER.cellM,banks}):null;
 return {ok:true,id:message.id,op:message.op,cell:message.cell,profile:message.profile,hour:message.hour,...(banks===4?{}:{kitBanks:banks}),entries,groups,chunks:groups?groups.map(g=>g.chunk):entries.flatMap(e=>[...e.chunks,...(e.emit?[e.emit]:[])])};
}
export function buildKitRequest(message,data=inputs){const iterator=buildKitSteps(message,data);let step;do{step=iterator.next();}while(!step.done);return step.value;}
export function kitTransferables(value){const seen=new Set(),out=new Set();function scan(v){if(!v||typeof v!=='object'||seen.has(v))return;seen.add(v);if(ArrayBuffer.isView(v)){out.add(v.buffer);return;}if(v instanceof ArrayBuffer){out.add(v);return;}for(const x of Object.values(v))scan(x);}scan(value);return [...out];}
export function receiveKitMessage(message){const began=performance.now();try{const result=message?.op==='init'?{...initKitWorker(message.data),id:message.id}:buildKitRequest(message);return {...result,workerBuildMs:performance.now()-began};}catch(error){return {ok:false,id:message?.id,op:message?.op,cell:message?.cell,error:String(error.stack||error)};}}
if(typeof globalThis.WorkerGlobalScope!=='undefined'&&globalThis instanceof globalThis.WorkerGlobalScope){globalThis.onmessage=async event=>{const result=await receiveMessage(event.data);globalThis.postMessage(result,kitTransferables(result));};globalThis.postMessage({ok:true,op:'ready'});}
// Node exercises the exact browser protocol; this branch is never imported by a browser.
if(globalThis.process?.versions?.node){const {parentPort}=await import('node:worker_threads');if(parentPort)parentPort.on('message',async message=>{const result=await receiveMessage(message);parentPort.postMessage(result,kitTransferables(result));});}
