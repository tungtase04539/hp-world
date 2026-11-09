import {STREET_RULES,STREET_SIGN_SYSTEM} from './street_data.js';
import {poles} from './poles.js';
import {wires,trimWires} from './wires.js';
import {createDressingState} from './context.js';
import {prepareStreetInput} from './input.js';
import {prepareParkedInput,parkedPass} from './parked.js';
import {facadePass} from './facade.js';
import {kerbPass} from './kerb.js';
import {seatingPass} from './seating.js';
import {clutterPass} from './clutter.js';
import {decalsPass,finishStreetDecalPlan} from './decals.js';
import {reservePlacement} from './layout.js';
import {rbData,rbGrid} from '../../rbdata.js';
import {nearPano} from '../../clearance.js';
import {groundHeightNoDeck,lakeSD,isWater} from '../../terrain.js';

export const PASSES=Object.freeze([poles,wires,facadePass,kerbPass,seatingPass,parkedPass,clutterPass,decalsPass]);
export const STREET_PASS_IDS = Object.freeze([1,2,3,4,5,6,7,8]);
if(PASSES.length!==STREET_PASS_IDS.length||PASSES.some((pass,i)=>pass.id!==STREET_PASS_IDS[i]||typeof pass.run!=='function'))throw Error('Street pass registry mismatch');
// A finished low-profile plan omits canonical T3 facade blockers. Keep the
// original proposals with the in-process plan handle for scheduled replans.
// Weak ownership releases them when that plan is no longer retained.
const staticByPlan=new WeakMap();
const canonicalByInput=new WeakMap();
const scheduledFacade=row=>row.item==='flag_holder'||['cart','kiosk'].includes(row.sign?.frame);
function* facadeSteps(state){
 const bays=state.bays,ordered=[...bays].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);let rows=[];
 try{
  // signCandidates still sees the complete canonical input and descriptors on
  // its first call. Only the producer's visited bay loop is sliced.
  for(let i=0;i<ordered.length||i===0;i+=16){state.bays=ordered.slice(i,i+16);rows=facadePass.run(state);yield;}
 }finally{state.bays=bays;}
 return rows;
}
// Pass API: run(state), stable id, no profile decisions during generation.
// state.items/wires contain the full T3 order; trimming happens only after all passes.
export function placeStreet(input,options={}){
 const steps=streetPlanSteps(input,options);let step;
 do{const start=performance.now();step=steps.next();options.onSlice?.({ms:performance.now()-start,done:step.done});}while(!step.done);return step.value;
}
// Identical generator and finalizer in both paths. The browser gives input,
// rendering and readiness callbacks a turn between every planning pass.
export async function placeStreetAsync(input,options={}){
 const pause=options.yieldTask??(()=>new Promise(resolve=>setTimeout(resolve,0)));
 const steps=streetPlanSteps(input,options);let step;
 do{await pause();const start=performance.now();step=steps.next();options.onSlice?.({ms:performance.now()-start,done:step.done});}while(!step.done);return step.value;
}
function* streetPlanSteps(input,{profile='T3',staticPlan=null,cells=null,stateOnly=false,legacyOnly=false,legacyState=null,onPass=null,onLegacy=null}={}){
 if(!STREET_RULES.caps.instances[profile])throw new Error('Unknown profile '+profile);
 // Unadapted legacy callbacks may be a finite replay tape. They belong only
 // to passes 1/2. New producers need their own RB/terrain queries; live callers
 // supply the explicit preparedStreetInput boundary through adaptInput.
 const raw=input.schema||input.preparedStreetInput||!input.spans?input:
  Object.fromEntries(Object.entries(input).filter(([,value])=>typeof value!=='function'));
 const normalized=input.preparedStreetInput??prepareParkedInput(prepareStreetInput(raw));
 const cacheable=Object.isFrozen(normalized)&&Object.isFrozen(normalized.bays);
 let template=cacheable&&canonicalByInput.get(normalized);
 if(!template){template=createDressingState(normalized);if(cacheable)canonicalByInput.set(normalized,template);}
 const state={...template,items:[],wires:[],anchors:[],byLegacy:new Map(),colliders:[],seq:0,
  stats:structuredClone(template.stats),facades:[],signs:[],bikes:[],bikeRows:[],decals:[],seats:[],groups:[],ownership:[],privateOccupancy:new Map(),occupancy:[],
  rejections:[],rejectionCounts:{},passIds:[...template.passIds],passCounts:{...template.passCounts}};
 // Cell jobs keep the full canonical input (choices, adjacent palettes, cart
 // spacing and callback indices). Only ownership is restricted to the window.
 // Callers evaluating a core cell must include its neighbouring cells here.
 if(cells){const owned=new Set(cells);state.bays=state.bays.filter(B=>owned.has(B.cell));state.visitCells=[...owned];}
 // The legacy adapter and its callback defaults are a separate, exact boundary.
 // New ground objects use surfaceY; existing wires retain the dispatch callbacks.
 state.input=input.legacyInput??(input.schema==='hp.street.input/1'?input:{inBuilding:()=>false,onCarriage:()=>false,nearPano:()=>false,clearDisc:()=>true,openReal:()=>false,obstHit:()=>false,groundY:()=>0,featured:()=>false,wideAt:()=>false,crossSection:S=>({fac:S.w/2+S.sw}),...input});
 const run=pass=>{const start=performance.now(),value=pass.run(state);onPass?.({id:pass.id,ms:performance.now()-start});return value;};
 if(legacyState){
  for(const key of ['items','wires','anchors','colliders'])state[key]=[...legacyState[key]];
  state.byLegacy=new Map(legacyState.byLegacy);state.stats=structuredClone(legacyState.stats);state.seq=legacyState.seq;
 }else{yield;run(poles);yield;run(wires);yield;}
 onLegacy?.(state);
 if(legacyOnly)return state;
 const legacyItems=[...state.items],fullLegacyWires=state.wires,legacyWires=trimWires(state.wires,profile),legacyIds=new Set(legacyItems.map(row=>row.id));
 // Passes 3–7 do not read wires. Keep this immutable legacy stream outside
 // their reservation publisher, which otherwise copies every cable on each
 // reservation. Restore before decals/finalization; bytes and seq are intact.
 state.wires=[];
 state.input=normalized;
 let staticRows;const facadeStart=performance.now();
 if(staticPlan){
  // Keep permanent proposals (including low-profile blockers), but ask the
  // actual producer to reevaluate mobile faces and explicit holiday flags.
  // They may have been absent at boot before the real clock/facts existed.
  const saved=staticByPlan.get(staticPlan);
  const fixed=(saved?.rows??[...staticPlan.facades,...staticPlan.items.filter(row=>row.pass===3)])
   .filter(row=>!scheduledFacade(row)).map(row=>{
    const sign=row.sign?{...row.sign,lit:normalized.hour!==null&&(normalized.hour>=18||normalized.hour<6)&&['lightbox','cube','blade'].includes(row.sign.frame)&&STREET_SIGN_SYSTEM.shop_types[row.sign.shopType]?.night!=='none'}:null;
    return sign?{...row,sign}:row;
   });
  // Facade choices can change with a MARKET hour. Freeze the source bays for
  // permanent shop descriptors and refresh only their explicit schedule facts.
  const templates=saved?.bays;
  const facadeBays=templates?state.bays.map(B=>{
    const old=templates.get(B.id);if(!old)return B;
    const C=old.choice,hour=normalized.hour,curve=STREET_RULES.hours[C.hourCurve],choice=Object.freeze({...C,hour,
     hourFactor:hour===null?null:curve?.[Math.floor(hour)]??null,scheduled:hour!==null,events:normalized.events,
     marketMorning:C.overlays.includes('MARKET')&&hour!==null&&hour>=5&&hour<11,
     trashHour:hour!==null&&hour>=18&&hour<21,
     offering:!!normalized.lunar&&[1,15].includes(normalized.lunar.day)&&hour!==null&&hour>=17&&hour<20});
    return Object.freeze({...B,choice,sign:old.sign});
   }):state.bays;
  const probe=createDressingState(normalized);probe.bays=facadeBays;
  probe.choices=Object.freeze({...state.choices,...Object.fromEntries(facadeBays.map(B=>[B.id,B.choice]))});
  probe.signDescriptors=facadeBays.map(B=>B.sign).filter(Boolean);
  const fresh=yield* facadeSteps(probe),rows=[...fixed,...fresh.filter(scheduledFacade)];
  state.stats.facade=probe.stats.facade;
  state.signDescriptors=rows.map(row=>row.sign).filter(Boolean);
  for(const [index,row] of rows.entries()){reservePlacement(state,row);if(index%16===15)yield;}
  const fixedIds=new Set(fixed.map(row=>row.id)),timedIds=new Set(fresh.filter(scheduledFacade).map(row=>row.id));
  state.ownership.push(...(saved?.ownership??staticPlan.ownership).filter(row=>fixedIds.has(row.id)).map(row=>({...row,ready:false})),
   ...probe.ownership.filter(row=>timedIds.has(row.id)).map(row=>({...row,ready:false})));
  staticRows={rows,ownership:[...state.ownership],bays:templates??new Map(state.bays.map(B=>[B.id,B]))};
 }else{
  const bays=new Map(state.bays.map(B=>[B.id,B]));
  staticRows={rows:yield* facadeSteps(state),ownership:[...state.ownership],bays};
 }
 onPass?.({id:3,ms:performance.now()-facadeStart});yield;
 // Kerb/seating enumerate every side, including sides without a bay owner.
 // Restrict that enumeration to sides which can reach the requested cells.
 // Indexed lookup, .some (corner neighbours), .map, callbacks and all bays
 // still see the entire canonical input. Restore the actual array before any
 // other producer or the serializable finalizer can observe the projection.
 if(cells){
  const windows=cells.map(id=>id.split(':').map(Number));
  const visits=normalized.sides.filter(S=>windows.some(([i,j])=>{
   const x=S.ax+S.ux*S.L,z=S.az+S.uz*S.L,pad=S.xs.fac+20;
   return Math.max(S.ax,x)+pad>=i*300&&Math.min(S.ax,x)-pad<=(i+1)*300&&Math.max(S.az,z)+pad>=j*300&&Math.min(S.az,z)-pad<=(j+1)*300;
  }));
  const sides=new Proxy(normalized.sides,{get(target,key,receiver){return key===Symbol.iterator?visits[Symbol.iterator].bind(visits):Reflect.get(target,key,receiver);}});
  state.input={...normalized,sides};
  try{run(kerbPass);yield;run(seatingPass);yield;}finally{state.input=normalized;}
 }else{run(kerbPass);yield;run(seatingPass);yield;}
 for(const pass of [parkedPass,clutterPass]){run(pass);yield;}
 state.wires=fullLegacyWires;run(decalsPass);yield;
 if(stateOnly)return state;
 const result=finishStreetDecalPlan(state,profile);
 // finishDressingPlan owns new sequences and profile trimming. It sorts all
 // collections, so restore the original pass1/2 order AND sequence numbers.
 const items=[...legacyItems,...result.items.filter(row=>!legacyIds.has(row.id))];
 const plan=Object.freeze({...result,items:Object.freeze(items),wires:Object.freeze(legacyWires),
  passIds:STREET_PASS_IDS,passCounts:Object.freeze({...result.passCounts,1:legacyItems.length,2:legacyWires.length}),
  stats:Object.freeze({...result.stats,items:items.length,wires:legacyWires.length,
   collections:Object.freeze({...result.stats.collections,items:items.length,wires:legacyWires.length})})});
 staticByPlan.set(plan,staticRows);return plan;
}

// The worker evaluates the unchanged pure producers. Host-only surface and
// collision queries are filled in bounded batches, then the worker repeats to
// a fixed point. No provisional plan is ever published. This transports exact
// callback answers, including custom world surfaces, without approximating a
// terrain grid or serialising executable closures.
const queryFallback={groundY:0,buildingAt:-1,clearDisc:true,crossSection:{fac:0},nearSides:[],nearDoors:[],nearFrontages:[]};
function queryKey(args){
 const seen=new WeakSet();return JSON.stringify(args,(_key,value)=>{
  if(value&&typeof value==='object'){if(value.id)return {streetRef:value.id};if(seen.has(value))return null;seen.add(value);}return value;
 });
}
function serialInput(input){
 const keys=['schema','version','CELL','sides','frontages','bays','doors','panoSpots','poleI','poleLampI','trafoI','spans','hour','date','weather','events','lunar','treeAnchors','trees','parkedBlockers','parkedEvidenceVersion','completeness'];
 const out=Object.fromEntries(keys.filter(k=>input[k]!==undefined).map(k=>[k,input[k]]));
 const poles=[...(input.poleI??[]),...(input.poleLampI??[]),...(input.trafoI??[])],refs=new Map(poles.map((p,i)=>[p,i]));
 for(const key of ['poleI','poleLampI','trafoI'])if(out[key])out[key]=out[key].map(p=>({...p}));
 if(out.spans)out.spans=out.spans.map(pair=>pair.map(p=>({streetPoleRef:refs.get(p)})));
 return out;
}
function restoreInput(data){
 const poles=[...(data.poleI??[]),...(data.poleLampI??[]),...(data.trafoI??[])];
 for(const p of poles)if(p.streetSideRef!==undefined){p.S=data.sides[p.streetSideRef];delete p.streetSideRef;}
 if(data.spans)data.spans=data.spans.map(pair=>pair.map(p=>p.streetPoleRef===undefined?p:poles[p.streetPoleRef]));
 return data;
}
// Rebuild only the normalizer's own immutable broad-phase lookups. World
// surfaces and user clearance predicates still use exact host callback answers.
function spatialQueries(input){
 const index=(rows,bounds)=>{
  const buckets=new Map();for(const row of rows){const b=bounds(row);
   for(let x=Math.floor(b[0]/48);x<=Math.floor(b[2]/48);x++)for(let z=Math.floor(b[1]/48);z<=Math.floor(b[3]/48);z++){
    const k=x+':'+z,a=buckets.get(k)??[];a.push(row);buckets.set(k,a);
   }
  }
  return (x,z,r)=>{const found=new Set();for(let i=Math.floor((x-r)/48);i<=Math.floor((x+r)/48);i++)for(let j=Math.floor((z-r)/48);j<=Math.floor((z+r)/48);j++)for(const row of buckets.get(i+':'+j)??[])found.add(row);return [...found];};
 };
 const sides=new Map(input.sides.map(S=>[S.id,S]));
 return {
  nearSides:index(input.sides,S=>{const f=S.xs.fac+12,P=[[S.ax-S.nx*2,S.az-S.nz*2],[S.ax+S.ux*S.L-S.nx*2,S.az+S.uz*S.L-S.nz*2],[S.ax+S.nx*f,S.az+S.nz*f],[S.ax+S.ux*S.L+S.nx*f,S.az+S.uz*S.L+S.nz*f]];return [Math.min(...P.map(p=>p[0])),Math.min(...P.map(p=>p[1])),Math.max(...P.map(p=>p[0])),Math.max(...P.map(p=>p[1]))];}),
  nearDoors:index(input.doors,D=>[D.x-D.depth-D.width,D.z-D.depth-D.width,D.x+D.depth+D.width,D.z+D.depth+D.width]),
  nearFrontages:index(input.frontages,F=>[Math.min(F.A[0],F.B[0]),Math.min(F.A[1],F.B[1]),Math.max(F.A[0],F.B[0]),Math.max(F.A[1],F.B[1])]),
  crossSection:S=>sides.get(S.id??`${S.ri}:${S.si}:${S.side}`)?.xs,
 };
}
const listen=(port,fn)=>{if(port.addEventListener){port.addEventListener('message',e=>fn(e.data));port.start?.();}else port.on('message',fn);};
// Mirror makeCircleGrid.hit exactly, including its single-bucket pad semantics.
// The snapshot excludes GS overlays and subsequent legacy placement mutations.
function obstacleQuery({cell,buckets}){
 const map=new Map(buckets),key=(i,j)=>(i+8192)*16384+(j+8192);
 return (x,z,pad=0)=>{
  const a=map.get(key(Math.floor(x/cell),Math.floor(z/cell)));if(!a)return false;
  for(let i=0;i<a.length;i+=3){const r=a[i+2]+pad;if((a[i]-x)**2+(a[i+1]-z)**2<r*r)return true;}
  return false;
 };
}
export function serveStreetPlanner(port){
 let job=null,cache=new Map(),previous=null,queryAck=null,confirmedLegacy=null,legacyMetrics=[];
 const retry=Symbol('query round');let heights=new Map();
 const heightKey=(prefix,args)=>prefix+'|'+Math.floor(args[0]/8)+':'+Math.floor(args[1]/8);
 const send=value=>port.postMessage(value);
 function publishPlan(plan,stream){
  const emit=value=>send({...value,stream});
   // Transferring a full city's immutable JSON in one message can itself block
   // the host. Bound every output message by rows, including the input snapshot.
   const out=Object.fromEntries(Object.entries(plan).filter(([,v])=>!Array.isArray(v)&&(!v||typeof v!=='object')));
   emit({kind:'begin',id:job.id,value:out});
   for(const [key,value]of Object.entries(plan)){
    if(Array.isArray(value)){
     emit({kind:'array',id:job.id,key});for(let i=0;i<value.length;i+=64)emit({kind:'append',id:job.id,key,value:value.slice(i,i+64)});
    }else if(value&&typeof value==='object'){
     emit({kind:'object',id:job.id,key});for(const [name,row]of Object.entries(value)){
      if(Array.isArray(row)){emit({kind:'nestedArray',id:job.id,key,name});for(let i=0;i<row.length;i+=32)emit({kind:'nestedAppend',id:job.id,key,name,value:row.slice(i,i+32)});}
      else emit({kind:'property',id:job.id,key,name,value:row});
     }
    }
   }
   emit({kind:'done',id:job.id});
 }
 async function run(){
  const current=job;
  const pending=new Map();
  const attach=(data,prefix,names)=>Object.freeze({...data,...Object.fromEntries(names.map(name=>[name,(...args)=>{
   const key=prefix+'|'+name+'|'+queryKey(args);
   if(cache.has(key))return cache.get(key);
   if(!pending.has(key))pending.set(key,{key,prefix,name,args});
   if(pending.size>=200000)throw retry;
   return name==='groundY'?(heights.get(heightKey(prefix,args))??2):queryFallback[name]??false;
  }]))});
  try{
   const buildings=job.workerBuildings?{buildingAt:(x,z)=>rbGrid().at(x,z),inBuilding:(x,z)=>rbGrid().at(x,z)>=0}:{};
   const obstacles=job.obstacles.buckets?{obstHit:obstacleQuery(job.obstacles)}:{};
   const open=job.workerOpenTerrain?{openReal:(x,z)=>lakeSD(x,z)<16||isWater(x,z)}:{};
   const featured=job.workerFeaturedEmpty?{featured:()=>false}:{};
   // This opt-in describes adaptInput's built-in, no-road-surface terrain
   // callback. Custom surfaceY callbacks always travel through the host.
   const terrain=job.workerTerrainGround?{groundY:(x,z)=>Math.max(groundHeightNoDeck(x,z),2)+.18,onCarriage:()=>false,clearDisc:(x,z,r=0,panoR=3)=>!nearPano(x,z,panoR+r)}:{};
   const queried=attach(job.input,'input',job.inputQueries),normalized=Object.freeze({...queried,...buildings,...obstacles,...terrain,...open,...featured,...(job.panoInput?{nearPano}:{}),...(job.canonicalSpatial?spatialQueries(job.input):{})}),legacy=Object.freeze({...attach(job.legacy,'legacy',job.legacyQueries),...buildings,...obstacles,...terrain,...open,...featured,...(job.panoLegacy?{nearPano}:{})});
   const metrics=[...legacyMetrics];let plan;
   try{plan=await placeStreetAsync({preparedStreetInput:normalized,legacyInput:legacy},{profile:job.profile,
    staticPlan:job.refresh?previous:null,legacyState:confirmedLegacy,onPass:row=>{metrics.push(row);send({kind:'progress',id:job.id,round:job.round,pass:row});if(pending.size)throw retry;},
    onLegacy:state=>{if(!confirmedLegacy){confirmedLegacy={items:[...state.items],wires:state.wires,anchors:state.anchors,byLegacy:state.byLegacy,colliders:state.colliders,seq:state.seq,stats:structuredClone(state.stats)};legacyMetrics=metrics.filter(r=>r.id<=2);}if(!job.legacySent){job.legacySent=true;publishPlan({items:state.items,wires:trimWires(state.wires,job.profile),colliders:state.colliders,stats:state.stats},'legacy');}},yieldTask:()=>Promise.resolve()});
   }catch(error){if(error!==retry)throw error;}
   if(pending.size){
    send({kind:'progress',id:job.id,round:job.round,queries:pending.size,sample:[...pending.keys()].slice(0,2)});
    if(++job.round>128)throw Error('Street callback fixed point did not converge');
    let batch=[];
    const flush=async()=>{const ack=new Promise(resolve=>{queryAck=resolve;});send({kind:'queryBatch',id:job.id,queries:batch});batch=[];await ack;};
    for(const [key,query]of pending){batch.push(query);pending.delete(key);if(batch.length===64){await flush();if(job!==current)return;}}
    if(batch.length){await flush();if(job!==current)return;}
    send({kind:'queriesEnd',id:job.id,round:job.round});return;
   }
   previous=plan;send({kind:'metrics',id:job.id,passes:metrics,rounds:job.round+1});
   publishPlan(plan,'plan');
   cache.clear();heights.clear();
  }catch(error){send({kind:'error',id:job.id,message:error.message,stack:error.stack});}
 }
 listen(port,message=>{
  if(message.kind==='init'){queryAck?.();queryAck=null;job={...message,round:0,input:{},legacy:{},obstacles:{}};cache=new Map();heights=new Map();confirmedLegacy=null;legacyMetrics=[];}
  else if(message.id===job?.id){
   if(message.kind==='inputArray')job[message.target][message.key]=[];
   else if(message.kind==='inputAppend')job[message.target][message.key].push(...message.value);
   else if(message.kind==='inputProperty')job[message.target][message.key]=message.value;
   else if(message.kind==='inputEnd'){
    if(job.workerBuildings){const dead=rbData().dead;if(dead.length!==job.workerBuildings.length)throw Error('Street worker RB snapshot mismatch');dead.set(job.workerBuildings);}
    restoreInput(job.input);restoreInput(job.legacy);run();
   }
   else if(message.kind==='answer'){cache.set(message.key,message.value);if(message.height)heights.set(message.height,message.value);}
   else if(message.kind==='queryAck'){queryAck?.();queryAck=null;}
   else if(message.kind==='answersEnd')run();
  }
 });
}
export function createStreetPlannerWorker(options={}){
 const worker=options.workerFactory?options.workerFactory():new Worker(new URL('./place.js',import.meta.url),{type:'module'});
 let serial=0,active=null,disposed=false,chain=Promise.resolve();let sliceCount=0,maxSlice=0;
 const pause=options.yieldTask??(()=>new Promise(resolve=>setTimeout(resolve,0)));
 const timed=fn=>{const start=performance.now(),value=fn(),ms=performance.now()-start;sliceCount++;maxSlice=Math.max(maxSlice,ms);options.onSlice?.({ms});
  if(ms>(options.maxSliceMs??300))throw Error('Street planner host slice exceeds 300 ms: '+ms.toFixed(2));return value;};
 const freeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const row of Object.values(value))freeze(row);Object.freeze(value);}return value;};
 const fail=error=>{if(active){active.reject(error);active=null;}};
 if(worker.addEventListener)worker.addEventListener('error',event=>fail(Error(event.message??'Street worker error')));
 else worker.on('error',fail);
 listen(worker,message=>{chain=chain.then(async()=>{
  // A message backlog must not become a single unbounded microtask chain.
  await pause();let segment=performance.now();
  const checkpoint=()=>{timed(()=>{});const ms=performance.now()-segment;sliceCount++;maxSlice=Math.max(maxSlice,ms);
   if(ms>(options.maxSliceMs??300))throw Error('Street planner host slice exceeds 300 ms: '+ms.toFixed(2));};
  const current=active;if(!current||message.id!==current.id)return;
  try{
   if(message.kind==='queryBatch'){
    for(const query of message.queries){
    const value=timed(()=>current.callbacks[query.prefix][query.name](...query.args));
    timed(()=>worker.postMessage({kind:'answer',id:message.id,key:query.key,value,...(query.name==='groundY'?{height:query.prefix+'|'+Math.floor(query.args[0]/8)+':'+Math.floor(query.args[1]/8)}:{})}));
    if(performance.now()-segment>=4){checkpoint();await pause();if(active!==current)return;segment=performance.now();}
    }
    timed(()=>worker.postMessage({kind:'queryAck',id:message.id}));
   }else if(message.kind==='queriesEnd'){
    timed(()=>worker.postMessage({kind:'answersEnd',id:message.id}));
   }else if(message.kind==='progress'){options.onProgress?.(message);
   }else if(message.kind==='metrics'){current.metrics=message;options.onMetrics?.(message);}
   else if(message.kind==='error')throw Error(message.message);
   else timed(()=>{
    const plan=message.stream==='legacy'?(current.legacy??(current.legacy={})):current.plan;
    if(message.kind==='begin')Object.assign(plan,message.value);
    if(message.kind==='array')plan[message.key]=[];
    if(message.kind==='append')plan[message.key].push(...message.value.map(freeze));
    if(message.kind==='object')plan[message.key]={};
    if(message.kind==='nestedArray')plan[message.key][message.name]=[];
    if(message.kind==='nestedAppend')plan[message.key][message.name].push(...message.value.map(freeze));
    if(message.kind==='property')plan[message.key][message.name]=freeze(message.value);
    if(message.kind==='done'){
     // Rows were frozen in bounded messages. Freeze only the shallow containers.
     for(const value of Object.values(plan))if(value&&typeof value==='object'){
      for(const row of Object.values(value))if(Array.isArray(row))Object.freeze(row);Object.freeze(value);
     }
     Object.freeze(plan);if(message.stream==='legacy'){options.onLegacy?.(plan);}else current.complete=true;
    }
   });
   checkpoint();
   if(current.complete){active=null;current.resolve(current.plan);}
  }catch(error){fail(error);}
 });});
 return {plan(input,{profile='T3',refresh=false}={}){
   if(disposed)return Promise.reject(Error('Street worker disposed'));fail(Error('Superseded street planning'));
   return new Promise((resolve,reject)=>{
    const normalized=input.preparedStreetInput,legacy=input.legacyInput??normalized;
    if(!normalized){reject(Error('Street worker requires prepared input'));return;}
    const id=++serial,current={id,resolve,reject,plan:{},queryStart:performance.now(),callbacks:{input:normalized,legacy}};active=current;
    (async()=>{
     const post=message=>timed(()=>worker.postMessage({...message,id}));
     post({kind:'init',profile,refresh,workerBuildings:input.workerBuildings??null,workerTerrainGround:input.workerTerrainGround===true,workerOpenTerrain:input.workerOpenTerrain===true,workerFeaturedEmpty:input.workerFeaturedEmpty===true,panoInput:normalized.nearPano===nearPano,panoLegacy:legacy.nearPano===nearPano,canonicalSpatial:options.canonicalSpatial===true,
      inputQueries:Object.keys(normalized).filter(k=>typeof normalized[k]==='function'),legacyQueries:Object.keys(legacy).filter(k=>typeof legacy[k]==='function')});
     for(const [target,value]of Object.entries({input:normalized,legacy,obstacles:input.workerObstacles??{}}))for(const [key,row]of Object.entries(timed(()=>target==='obstacles'?value:serialInput(value)))){
      if(Array.isArray(row)){
       post({kind:'inputArray',target,key});
       for(let i=0;i<row.length;i+=8){post({kind:'inputAppend',target,key,value:row.slice(i,i+8)});await pause();if(active!==current)return;}
      }else{post({kind:'inputProperty',target,key,value:row});await pause();if(active!==current)return;}
     }
     post({kind:'inputEnd'});
    })().catch(fail);
   });
  },stats:()=>({slices:sliceCount,maxSliceMs:maxSlice}),
  dispose(){if(disposed)return;disposed=true;fail(Error('Street worker disposed'));worker.terminate();}};
}
if(typeof WorkerGlobalScope!=='undefined'&&globalThis instanceof WorkerGlobalScope)serveStreetPlanner(globalThis);
