// Import is inert: data, worker, storage and renderer resources are all gated.
import {parseGfx2} from '../flags.js';
import {KIT_RENDER,KIT_RUNTIME} from './render_consts.js';
let session=null,preparation=null,decisionMade=false;
const profiles=['T3','T2','T2M','T1','T0'];
const idOf=p=>typeof p==='string'?p:p?.id;
const hp=()=>globalThis.window?.__hp;
const clock=()=>performance.now();
const percentile=a=>{if(!a.length)return 0;const sorted=a.slice().sort((x,y)=>x-y);return sorted[Math.floor((sorted.length-1)*.95)];};
function sample(a,x){a.push(x);if(a.length>KIT_RUNTIME.sampleCount)a.shift();}
async function sha(value){const bytes=typeof value==='string'?new TextEncoder().encode(value):value;return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');}
// NQLOW1: bind the catalogue to plan data, independent of release JS formatting.
export function canonicalKitPlan(plan){return JSON.stringify(plan,(_key,value)=>value&&typeof value==='object'&&!Array.isArray(value)?Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]])):value);}
export function kitsOn(search=globalThis.location?.search??''){try{return parseGfx2(search).has('kits');}catch{return false;}}
function off(reason,details={}){const prior=session;prior?.undoSignFace?.();if(prior?.on){clearTimeout(prior.readyTimer);prior.worker?.terminate();prior.resolveReady?.({on:false,source:reason});}session={on:false,source:reason,profile:null,...details};console.info('[gfx/kits] OFF: '+reason);return false;}
function settleReady(){
 const s=session;if(!s?.on||s.readinessSettled)return;
 s.readinessSettled=true;clearTimeout(s.readyTimer);s.resolveReady(kitsState());
}
function fault(error){
 const s=session;if(!s?.on)return;
 s.error=String(error?.stack||error);s.undoSignFace?.();settleReady();
 if(!s.loggedError){s.loggedError=true;console.error('[gfx/kits] runtime error (session remains ON)',error);}
}
function expose(){const s=session,h=hp();if(s?.qa&&h?.gfx&&!Object.hasOwn(h.gfx,'kits'))Object.defineProperty(h.gfx,'kits',{configurable:true,enumerable:true,get:kitsState});}
export async function prepareKits(ctx={}){
 if(preparation)return preparation;if(decisionMade)return !!session?.on;decisionMade=true;
 if(!kitsOn(ctx.search??globalThis.location?.search??''))return off('flag');
 preparation=(async()=>{try{
  const files=[],fetched=new Map(),fetcher=ctx.fetch??globalThis.fetch;
  const read=async(path,json=true)=>{if(fetched.has(path))return fetched.get(path);const response=await fetcher(new URL('../../../'+path,import.meta.url));if(!response.ok)throw Error(path+': HTTP '+response.status);const text=await response.text(),hash=await sha(text);files.push({path,bytes:new TextEncoder().encode(text).byteLength,sha256:hash});const item={value:json?JSON.parse(text):text,sha:hash};fetched.set(path,item);return item;};
  const [planModule,cardModule,planAPI,variant,grammar,workerAPI,idle,cache,THREE,warm,shared,emit,facade,shop,budget,device,wet,gate,batch,RB,caps,fadeGLSL]=await Promise.all([
   import('./plan_core_data.js'),import('./cards_data.js'),import('./plan.js'),import('./variant.js'),import('./grammar.js'),import('./worker.js'),import('../../lm/idle_build.js'),import('./cache.js'),import('../../../lib/three.module.js'),import('../warmup.js'),import('../materials/shared.js'),import('../materials/kit_emit.js'),import('../materials/facade_card.js'),import('./shopfront.js'),import('../budget.js'),import('../../device.js'),import('../../weather.js'),import('../../qagate.js'),import('./batch.js'),import('../../buildings_real.js'),import('../caps.js'),import('./fade.js')]);
  caps.trackSamplerShaders();
  const plan=ctx.plan??planModule.default,cards=ctx.cards??cardModule.default;
  const [index,materials,residency,shopIndex,rules,planSource,cardSource]=await Promise.all([read('content/gfx/kits/index.json'),read('content/gfx/materials.json'),read('content/gfx/material_residency.json'),read('content/gfx/shopfront/index.json'),read('content/gfx/type_rules.json'),read('js/gfx/kits/plan_core_data.js',false),read('js/gfx/kits/cards_data.js',false)]);
  const rbSha=ctx.rbSha??await sha(RB.RB_B64);
  if(plan.sources.rb!==rbSha||plan.sources.kits!==index.sha||plan.sources.type_rules!==rules.sha||cards.sources.kitFiles.rb!==rbSha||cards.sources.planData!==await sha(canonicalKitPlan(plan))||cards.sources.kits!==index.sha||cards.sources.materials!==materials.sha)throw Error('plan/catalogue source SHA mismatch');
  if(plan.count!==(ctx.D?.nB??(ctx.headless?plan.count:undefined)))throw Error('plan/RB count mismatch');
  const raw={},variants={};
  await Promise.all(index.value.kits.map(async row=>{const path='content/gfx/kits/'+row.family+'.json',kit=await read(path),vpath='content/gfx/kits/variant/'+row.family+'.json',v=await read(vpath);if(kit.sha!==row.sha256||v.sha!==plan.sources.variantFiles[row.family+'.json'])throw Error('kit SHA mismatch: '+row.family);raw[row.family]=kit.value;variants[row.family]=v.value;}));
  const paints=await read('content/gfx/kits/variant/paints.json');if(paints.sha!==plan.sources.variantFiles['paints.json'])throw Error('paint SHA mismatch');
  await Promise.all(shopIndex.value.files.map(async row=>{const item=await read('content/gfx/shopfront/'+row.path);if(item.sha!==row.sha256)throw Error('shopfront SHA mismatch: '+row.path);}));
  const table=planAPI.loadPlanTable(plan),s={on:true,source:'url',profile:null,profileSource:null,D:ctx.D,ctx,files,THREE,warm,shared,emit,facade,fadeGLSL,shop,budget,device,wet,batch,caps,kitBanks:KIT_RENDER.cardArrayBanks,variant,grammar,planAPI,table,cards,raw,variants,materials:materials.value,residency:residency.value,qa:gate.qaAllowed(),workerAPI,idle,cacheAPI:cache,records:new Map(),selected:new Set(),runnable:new Set(),fallback:new Map(),programDiagnostics:new Map(),warmErrors:[],legacyBuffers:new WeakMap(),cells:new Map(),loaded:new Map(),requested:new Set(),queue:[],working:false,uploading:false,uploads:[],slice:[],ticks:[],fades:new Set(),interest:new Set(),center:[0,0],lastScan:-Infinity,lastTick:null,hourUniform:{value:12},lastHour:null,geoBytes:0,multiDraw:false,shadowOn:false,ready:false,error:null,worker:null,workerWait:new Map(),workerSerial:0,signature:{plan:planSource.sha,kits:index.sha,materials:materials.sha,cards:cardSource.sha,code:KIT_RUNTIME.codeVersion},inputs:{raw,variants,catalog:materials.value,residency:residency.value,cards},root:new THREE.Group()};
  s.root.name='gfx_kit_root';s.root.matrixAutoUpdate=false;s.root.userData={gfx2:true,gfxSys:'buildings',noMerge:true};
  s.scheduler=idle.createIdleScheduler({now:clock,requestIdle:null,budget:KIT_RUNTIME.sliceBudgetMs,onSlice:x=>sample(s.slice,x.duration)});
  s.bootReady=new Promise(resolve=>{s.resolveReady=resolve;});
  s.sentinel=new THREE.MeshBasicMaterial();s.sentinel.name='gfx_kit_bootstrap';
  session=s;
  // The factory is deliberately synchronous, as required by X0d. ready() below
  // is the explicit async barrier needed by main.js after await _gfx.warm().
  warm.registerWarm({id:'gfx2:xb2c:bootstrap',factory(){activateKits().catch(fault);return s.sentinel;},targets:['scene']});
  if(ctx.headless){s.headless=true;return true;}
  try{if(typeof Worker==='function'){s.worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module',name:'gfx-kit-cells'});s.workerReady=new Promise(resolve=>{s.resolveWorkerReady=resolve;});s.worker.onmessage=e=>{if(e.data.op==='ready'){s.resolveWorkerReady();return;}const pending=s.workerWait.get(e.data.id);if(pending){clearTimeout(pending.timer);s.workerWait.delete(e.data.id);e.data.ok?pending.resolve(e.data):pending.reject(Error(e.data.error));}};s.worker.onerror=()=>workerFallback(Error('module worker startup failed'));await Promise.race([s.workerReady,new Promise((_,reject)=>{const timer=setTimeout(()=>reject(Error('module worker startup timeout')),KIT_RUNTIME.workerTimeoutMs);s.workerReady.finally(()=>clearTimeout(timer));})]);await workerRequest({op:'init',data:s.inputs});}}catch(error){workerFallback(error);}
  return true;
 }catch(error){return off(String(error.message||error));}})();return preparation;
}
// Selection is separate from replacement. The first citygen pass retains the
// legacy vertices; only a verified, published layout may suppress them.
export function kitsSkip(building,buffers){
 const s=session;if(!s?.on)return false;
 const b=Number.isInteger(building)?building:building?.index;
 const eligible=Number.isInteger(b)&&!s.D.dead[b]&&!!s.table.kitAt(b);
 if(buffers)for(const buffer of Object.values(buffers))if(buffer)buffer.kitBuilding=eligible?b+1:0;
 if(!eligible)return false;s.selected.add(b);
 return s.runnable?.has(b)===true&&!s.fallback?.has(b);
}
export function kitsLegacyVertex(buffer){
 const s=session;if(!s?.on)return;
 let values=s.legacyBuffers.get(buffer);
 if(!values||values.length<=buffer.n){const next=new Float32Array(Math.max(buffer.cap,buffer.n*2+1));if(values)next.set(values);values=next;s.legacyBuffers.set(buffer,values);}
 values[buffer.n]=buffer.kitBuilding||0;
}
export function kitsLegacyGeometry(buffer,g){
 const s=session,values=s?.legacyBuffers?.get(buffer);if(!values)return;
 g.setAttribute('kitLegacy',new s.THREE.BufferAttribute(values.slice(0,buffer.n),1));
}
function workerFallback(error){const s=session;if(!s)return;s.worker?.terminate();s.worker=null;s.workerFallback=String(error.message||error);console.warn('[gfx/kits] worker fallback: '+s.workerFallback);for(const p of s.workerWait.values()){clearTimeout(p.timer);p.reject(error);}s.workerWait.clear();}
function workerRequest(message){
 const s=session;if(!s.worker)return Promise.reject(Error('worker unavailable'));
 const id=++s.workerSerial,began=clock(),stats=s.workerStats??={requests:0,timeouts:0};stats.requests++;
 const request=stats.last={id,op:message.op,cell:message.cell??null,buildings:message.buildings?.length??0};
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{stats.timeouts++;stats.lastTimeout={...request,elapsedMs:clock()-began};workerFallback(Error('kit worker timeout'));},KIT_RUNTIME.workerTimeoutMs);
  s.workerWait.set(id,{resolve:packet=>{stats.lastRoundTripMs=clock()-began;stats.lastBuildMs=packet.workerBuildMs??null;resolve(packet);},reject,timer});
  try{s.worker.postMessage({...message,id});}catch(error){workerFallback(error);}
 });
}
async function buildRequest(request){const s=session;if(s.worker){try{return await workerRequest(request);}catch(error){workerFallback(error);}}const generator=s.workerAPI.buildKitSteps(request,s.inputs);return s.scheduler.run(generator);}
function entryInput(e){return {rec:e.rec};}
function readHour(){const h=hp()?.dayNight?.hours;return Number.isFinite(h)?((h%24)+24)%24:12;}
export function kitShopState(id,slot,hour,plugin){
 const random=purpose=>{let h=2166136261;for(const c of id+':shop:'+slot+':'+purpose){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0)/4294967296;};
 const jitter=random('hours')-.5,h=((hour-jitter)%24+24)%24,hours=plugin.hours||[];
 const open=hours.some(([a,b])=>a<b?h>=a&&h<b:h>=a||h<b);
 const preOpening=!open&&hours.some(([a])=>{const until=(a-h+24)%24;return until>0&&until<=KIT_RUNTIME.preOpenHours;});
 const partial=random('lunch')<.08&&(preOpening||open&&hour>=12&&hour<13.5);
 return {state:partial?'shutterHalf':open?'open':'closed',open,preOpening,jitter};
}
function shopStates(e,hour){const s=session;if(!e.lay){e.params=s.variant.variantOf(s.variants[e.rec.kit],e.rec.variantSeed,e.rec.k,e.rec.ctx);e.lay=s.grammar.layout(e.rec,s.raw[e.rec.kit],e.params);}const out={},family=s.shop.slotFamily(e.rec.kit),previous=[];if(!family)return out;for(const slot of s.shop.shopfrontSlots(e.rec,e.lay)){const chosen=s.shop.chooseFront(e.rec.id,slot.index,family,previous);previous.push(chosen);out[slot.index]={...kitShopState(e.rec.id,slot.index,hour,s.shop.shopfrontData.plugins[chosen.plugin]),plugin:chosen.plugin};}return out;}
async function activateKits(){const s=session;if(!s?.on)return null;if(s.activation)return s.activation;s.activation=(async()=>{
 const h=hp(),p=idOf(h?.gfx?.profile);h?.world?.lmProc?.releaseIdle?.();s.profile=profiles.includes(p)?p:s.budget.provisionalProfileFromTier(s.device.TIER);s.profileSource=p?'X0d':'provisionalProfileFromTier';if(!p)console.warn('[gfx/kits] X0d profile unavailable; provisional profile '+s.profile);if(!h?.renderer)throw Error('kit activation requires renderer');s.multiDraw=s.batch.multiDrawSupported(h.renderer);expose();if(Number.isFinite(h.pState?.pos?.x)&&Number.isFinite(h.pState?.pos?.z))s.center=[h.pState.pos.x,h.pState.pos.z];
 s.samplerCaps=s.caps.readSamplerCaps(h.renderer.getContext());
 const params=new URLSearchParams(s.ctx.search??globalThis.location?.search??''),flags=parseGfx2(params.toString()).set,shadowInfo=h.gfx?.shadow?.info?.(),patches={flags,atlas:(shadowInfo?.cache??shadowInfo)?.atlas!=null};
 if(s.qa){h.gfx??={};h.gfx.samplerCaps=s.samplerCaps;}
 s.kitBanks=s.caps.pickKitBanks(s.samplerCaps,s.profile,patches);
 const override=Number(params.get('qaKitBanks'));
 if(s.qa&&params.get('qa')==='1'&&[4,2,1].includes(override))s.kitBanks=override;
 const need=s.caps.samplerNeed('card',s.profile,{banks:s.kitBanks||1,patches});
 if(!s.kitBanks||need.fragment>s.samplerCaps.frag-2||need.vertex>s.samplerCaps.vert||need.combined>s.samplerCaps.combined){off('sampler-cap:'+need.fragment+'/'+s.samplerCaps.frag);expose();return null;}
 // The reduced-bank street geometry has not established visual equivalence.
 // Retain the complete legacy buildings only for this admitted bank count;
 // preserve the selected profile and diagnostic caps for QA evidence.
 if(s.kitBanks===2||(s.kitBanks===1&&(s.profile==='T1'||s.profile==='T2M'))){off('two-bank-legacy',{profile:s.profile,profileSource:s.profileSource,kitBanks:s.kitBanks,samplerCaps:s.samplerCaps,legacyBuildings:true,ready:true});expose();return null;}
 if(s.kitBanks!==4){s.signature={...s.signature,code:s.signature.code+':banks'+s.kitBanks,kitBanks:s.kitBanks};}
 s.radius=s.budget.budgetFor(s.profile).kitLodRadiusM;s.shadowOn=s.shadowOn&&KIT_RENDER.shadow[s.profile].live>0;
 const T=s.THREE,width=KIT_RUNTIME.fadeWidth,height=Math.ceil(Math.max(KIT_RUNTIME.fadeMinTexels,s.D.nB+1)/width);s.fadeBytes=new Uint8Array(width*height).fill(170);s.fadeBytes[0]=0;s.fade=new T.DataTexture(s.fadeBytes,width,height,T.RedFormat,T.UnsignedByteType);s.fade.minFilter=s.fade.magFilter=T.NearestFilter;s.fade.generateMipmaps=false;s.fade.needsUpdate=true;
 s.library=await s.shared.sharedMaterialLibrary({renderer:h.renderer,profile:s.profile,catalog:s.materials,residency:s.residency,wetUniform:s.wet.WEATHER_WET_U,registerWarm:s.warm.registerWarm});
 s.programsWithoutChunk=s.library.programKeys();const uniforms={kitFade:{value:s.fade},kitFadeWidth:{value:width}};
 const {KIT_FADE_VERTEX_GLSL,KIT_FADE_FRAGMENT_GLSL}=s.fadeGLSL;
 // Reserved fade index 0 accepts all generic attribute defaults [0,4), including
 // landmark Mesh/InstancedMesh/BatchedMesh geometry without the kit attribute.
 s.library.registerChunk('vertex_pars',{id:'xb2c.fade.vertex',code:'attribute float kitBld;\nflat varying vec2 vKitFade;\n'+KIT_FADE_VERTEX_GLSL,uniforms});
 s.library.registerChunk('vertex_end',{id:'xb2c.fade.vertexEnd',code:'vKitFade=kitFadeAt(kitBld);'});
 s.library.registerChunk('frag_pars',{id:'xb2c.fade.fragment',code:'flat varying vec2 vKitFade;\n'+KIT_FADE_FRAGMENT_GLSL});
 s.library.registerChunk('light_end',{id:'xb2c.fade.discard',code:'if(!kitFadeKeep(vKitFade,gl_FragCoord.xy))discard;'});
 s.programsWithChunk=s.library.programKeys();s.emitMaterial=s.emit.createKitEmitMaterial({profile:s.profile,hourUniform:s.hourUniform,fadeTexture:s.fade});s.lod2Material=s.facade.createLod2Material({profile:s.profile,banks:s.kitBanks,hourUniform:s.hourUniform,wetUniform:s.wet.WEATHER_WET_U,fadeTexture:s.fade});s.depth=s.facade.createKitLodDepthMaterial({profile:s.profile,fadeTexture:s.fade});
 packedMaterial(s.emitMaterial,'emit');packedMaterial(s.lod2Material,'lod2');
 for(const kind of ['emit','card','lod2'])s[kind+'Depth']=packedMaterial(s.facade.createKitLodDepthMaterial({profile:s.profile,fadeTexture:s.fade}),kind);
 const cardAPI=await import('./cards.js');s.cardRuntime=cardAPI.loadCardCatalog({catalog:s.cards,profile:s.profile,textures:{createDataArrayTexture:(d,w,h,l)=>new T.DataArrayTexture(d,w,h,l)}});s.cardArrays=await s.cardRuntime.arrays;
 s.coverageBytes=new Uint8Array(width*height);s.coverage=new T.DataTexture(s.coverageBytes,width,height,T.RedFormat,T.UnsignedByteType);
 s.coverage.minFilter=s.coverage.magFilter=T.NearestFilter;s.coverage.generateMipmaps=false;s.coverage.needsUpdate=true;
 installLegacyMaterial(h.world?.fabric?.material);
 s.hourUniform.value=readHour();installContextRecovery(h.renderer);
 await s.scheduler.run((function*(){for(const index of s.selected){if(s.D.dead[index])continue;const rec=s.planAPI.recordFromPlan(s.table,s.D,index);if(!rec.kit)continue;let ground=Infinity;for(const [x,z]of rec.footprint)ground=Math.min(ground,s.ctx.groundHeightNoDeck?.(x,z)??0);rec.groundHeight=ground>(s.ctx.LAND_H??2)-1.2?ground:s.ctx.LAND_H??2;
  // Phase-1 refreshPartyEdges demotes newly exposed party walls. Preserve the
  // plan's original front roles, and remove only covers whose live RB edge fell.
  const start=s.D.vStart[index];for(let e=0;e<rec.edgeRoles.length;e++)if(rec.edgeRoles[e]==='party'&&s.D.edge[start+e]!==3){rec.edgeRoles[e]=['side','front','back','party'][s.D.edge[start+e]];delete rec.partyEaves[e];}
  const key=Math.floor(rec.cx/KIT_RENDER.cellM)+','+Math.floor(rec.cz/KIT_RENDER.cellM),entry={index,rec,key,level:2,desired:2,target:2,last:null,available:new Set(),slots:null};s.records.set(index,entry);if(!s.cells.has(key))s.cells.set(key,[]);s.cells.get(key).push(entry);yield 'kit record';
 }})());
 // The spawn cell is needed by Start; background residency must not hold the barrier.
 s.bootCell=Math.floor(s.center[0]/KIT_RENDER.cellM)+','+Math.floor(s.center[1]/KIT_RENDER.cellM);
 if(!s.cells.has(s.bootCell))s.bootCell=[...s.cells].sort((a,b)=>cellDistance(a[1],s.center)-cellDistance(b[1],s.center))[0]?.[0];
 // Every selected building gets its distant shell; nearest cells publish first.
 for(const [key,list]of [...s.cells].sort((a,b)=>cellDistance(a[1],s.center)-cellDistance(b[1],s.center)))enqueue('lod2',key,list);
 const spawnEntries=(s.cells.get(s.bootCell)||[]).slice().sort((a,b)=>
  Math.hypot(a.rec.cx-s.center[0],a.rec.cz-s.center[1])-Math.hypot(b.rec.cx-s.center[0],b.rec.cz-s.center[1]));
 enqueue(s.profile==='T0'?'lod1':'lod0',s.bootCell,s.profile==='T0'?spawnEntries:spawnEntries.slice(0,KIT_RUNTIME.initialBuildings));
 // Preparation may overlap the core warm-up, but renderer compiles and cell
 // publication are joined only by kitsReady, after main's await _gfx.warm.
 s.awaitingWarm=true;installSignAlignment();s.initialized=true;rescan(...s.center);expose();
 // Core/world warm-up can occupy the main thread longer than the IDB/worker
 // deadlines. Start their timed work after that barrier, not underneath it.
 return s.library;
 })().catch(error=>{fault(error);return null;});return s.activation;}
async function finishWarmup(){
 const s=session;await warmKitVariants();s.variantsWarm=true;
 const signature=JSON.stringify({...s.signature,profile:s.profile}),options={profile:s.profile,now:clock,
  observe:s.qa?row=>{s.cacheEvents??=[];if(s.cacheEvents.length<2000)s.cacheEvents.push(row);}:undefined};
 s.cache=s.worker?await s.cacheAPI.openWorkerKitCache(workerRequest,signature,options):await s.cacheAPI.openKitCache(signature,globalThis.indexedDB,options);
 s.awaitingWarm=false;
 if(s.loaded.has((s.profile==='T0'?'lod1:':'lod0:')+s.bootCell)){s.ready=true;settleReady();}
 drain();
}
function cellDistance(list,[x,z]){const e=list[0].rec;return Math.hypot(e.cx-x,e.cz-z);}
function jobPriority(job,center){
 const s=session,detailCell=s.ready?Math.floor(center[0]/KIT_RENDER.cellM)+','+Math.floor(center[1]/KIT_RENDER.cellM):s.bootCell;
 return job.cell===detailCell&&job.op===(s.profile==='T0'?'lod1':'lod0')?0:
  job.op==='lod2'?(cellDistance(job.entries,center)<=s.radius[1]+KIT_RENDER.cellM?1:4):job.op==='lod1'?2:3;
}
function enqueue(op,key,entries,replace=false){
 const s=session,id=op+':'+key;if(!entries.length||s.requested.has(id))return;
 if(!replace&&s.loaded.has(id)){
  if(op!=='lod0')return;
  const loaded=new Set(s.loaded.get(id).indices);entries=entries.filter(e=>!loaded.has(e.index));
  if(!entries.length)return;replace=true;
 }
 const job={op,cell:key,entries,replace};job.priority=jobPriority(job,s.center);
 s.requested.add(id);s.queue.push(job);
 s.queue.sort((a,b)=>a.priority-b.priority||cellDistance(a.entries,s.center)-cellDistance(b.entries,s.center));
}
function cacheKey(job,states){const s=session;return s.cacheAPI.kitCacheKey({...s.signature,profile:s.profile,lod:Number(job.op.slice(3)),cell:job.cell+':'+job.entries.map(e=>e.index).join(','),hour:job.op!=='lod2'?JSON.stringify(states):null});}
function validCachedPacket(packet,job){
 try{
 if(!packet||(packet.kitBanks??4)!==(session.kitBanks??4)||packet.ok!==true||packet.op!==job.op||packet.cell!==job.cell||packet.profile!==session.profile||!Array.isArray(packet.entries)||packet.entries.length!==job.entries.length||!Array.isArray(packet.chunks))return false;
 const chunks=new Set(packet.chunks);
 for(let i=0;i<packet.entries.length;i++){
  const e=packet.entries[i],expected=job.entries[i];
  if(!e||e.index!==expected.index||e.id!==expected.rec.id||!Array.isArray(e.chunks))return false;
  for(const c of e.chunks)chunks.add(c);if(e.emit)chunks.add(e.emit);
 }
 const published=job.op==='lod0'?packet.entries.flatMap(e=>[...e.chunks,...(e.emit?[e.emit]:[])]):packet.groups?.map(g=>g?.chunk);
 if(!Array.isArray(published)||published.length!==packet.chunks.length||published.some((c,i)=>c!==packet.chunks[i]))return false;
 const sizes={normals:3,uvs:2,colors:3,gfxMat:1,gfxTint:3,gfxAux:4,kitBld:1,cardLayer:1,cardUV:2,cardRect:4,cardMetric:4,kitWin:1,kitWinFB:2,kitNight:4,kitGlow:4,kitFX:4};
 for(const c of chunks){
  if(!c||!(c.positions instanceof Float32Array)||c.positions.length%3||!(c.index instanceof Uint16Array||c.index instanceof Uint32Array)||c.index.length%3||c.tris!==c.index.length/3||!Number.isSafeInteger(c.bytes)||c.bytes<0||!Array.isArray(c.uids)||typeof c.poolKey!=='string'||!['opaque','cut','decal','mask','emit','card','lod2'].includes(c.kind))return false;
  const n=c.positions.length/3;
  if(!c.positions.every(Number.isFinite)||!c.index.every(i=>i<n))return false;
  for(const [key,size]of Object.entries(sizes)){
   const a=c[key];if(a===undefined)continue;
   // Optional identity feeds follow the builder ABI (some temple window IDs
   // contain NaN). Validate their layout without changing authored semantics.
   if(!ArrayBuffer.isView(a)||typeof a.every!=='function'||a.length&&typeof a[0]!=='number'||a.length!==n*size&&!(!a.length&&key.startsWith('card')))return false;
  }
  if(!['normals','uvs','colors','gfxMat','gfxTint','gfxAux','kitBld'].every(key=>c[key]))return false;
  if(!['emit','card','lod2'].includes(c.kind)){
   if(!c.gfxMat.every(i=>i<c.uids.length)||!Array.isArray(c.paramGroups)||c.tris>0&&!c.paramGroups.length)return false;
   if(!c.paramGroups.every(g=>g&&c.uids.includes(g.uid)&&Array.isArray(g.vertices)&&Array.isArray(g.triangles)&&g.vertices.every(v=>Number.isInteger(v)&&v>=0&&v<n)&&g.triangles.every(t=>Number.isInteger(t)&&t>=0&&t<c.tris)))return false;
  }
  if(c.kind==='card'&&(!Array.isArray(c.cardSets)||!Array.isArray(c.cardFaces)))return false;
 }
 return true;
 }catch{return false;}
}
function prepareJob(job){
 const s=session;if(job.prepared)return job.prepared;
 job.prepared=(async()=>{
  if(job.op!=='lod2')for(const e of job.entries)e.slots=shopStates(e,s.hourUniform.value);
  const states=Object.fromEntries(job.entries.map(e=>[e.index,e.slots])),key=cacheKey(job,states);
  let packet=await s.cache.get(key);
  if(packet&&!validCachedPacket(packet,job)){
   s.cacheCorrupt=(s.cacheCorrupt||0)+1;await s.cache.remove(key);packet=null;
   console.warn('[gfx/kits] invalid cached packet; rebuilding '+job.op+':'+job.cell);
  }
  if(!packet){const began=clock();packet=await buildRequest({op:job.op,cell:job.cell,profile:s.profile,...(s.kitBanks===4?{}:{kitBanks:s.kitBanks}),
   buildings:job.entries.map(entryInput),hour:s.hourUniform.value,states});s.buildMs=(s.buildMs||0)+clock()-began;
   await s.cache.put(key,packet);
  }else s.cacheBuildHits=(s.cacheBuildHits||0)+1;
  return packet;
 })();
 // A speculative build may reject before drain joins it. Drain still receives
 // the rejection and records the fault instead of producing an unhandled one.
 job.prepared.catch(()=>{});return job.prepared;
}
async function drain(){const s=session;if(!s?.initialized||s.awaitingWarm||s.warming||s.contextLost||s.contextRestoring||s.working||!s.queue.length)return;s.working=true;const job=s.queue.shift(),id=job.op+':'+job.cell;try{
 let packet=await prepareJob(job);
 if(job.replace&&s.loaded.has(id)&&job.op==='lod0'){const old=s.loaded.get(id).packet,changed=new Set(packet.entries.map(e=>e.index));const entries=[...old.entries.filter(e=>!changed.has(e.index)),...packet.entries];packet={...packet,entries,chunks:entries.flatMap(e=>[...e.chunks,...(e.emit?[e.emit]:[])])};}
 await publish(packet,id);s.requested.delete(id);rescan(...s.center);if(!s.ready&&s.variantsWarm&&s.loaded.has((s.profile==='T0'?'lod1:':'lod0:')+s.bootCell)){s.ready=true;settleReady();}
 }catch(error){s.requested.delete(id);fault(error);}finally{s.working=false;setTimeout(()=>drain(),0);}}
// Packed float32 feeds preserve uint24 window identities without lossy bit
// packing. Builders/cache packets retain their public ABI; only GPU feeds change.
function packGeometry(g,kind){
 if(g.userData.kitLayout===kind||g.hasAttribute('kitIdentity'))return g;
 const T=session.THREE,n=g.getAttribute('position').count;
 const get=(name,i,j=0)=>g.getAttribute(name)?.getComponent(i,j)??0;
 const pack=(name,fields)=>{const data=new Float32Array(n*4);for(let i=0;i<n;i++)fields.forEach(([key,j=0],k)=>data[i*4+k]=get(key,i,j));g.setAttribute(name,new T.BufferAttribute(data,4));};
 if(kind==='emit'||kind==='card'||kind==='lod2'){
  pack('kitIdentity',[['kitBld'],['kitWin'],['kitWinFB',0],['kitWinFB',1]]);
  for(const name of ['kitBld','kitWin','kitWinFB','gfxLayer','gfxAux'])g.deleteAttribute(name);
  if(kind==='card'){
   pack('kitCard',[['cardLayer'],['cardUV',0],['cardUV',1]]);
   for(const name of ['cardLayer','cardUV','cardRect','kitFX'])g.deleteAttribute(name);
  }else{
   for(const name of ['cardLayer','cardUV','cardRect'])g.deleteAttribute(name);
   if(kind==='emit')g.deleteAttribute('cardMetric');else g.deleteAttribute('kitFX');
  }
 }else for(const name of ['kitWin','kitWinFB','kitNight','kitGlow','kitFX','cardLayer','cardUV','cardRect','cardMetric'])g.deleteAttribute(name);
 g.userData.kitLayout=kind;
 return g;
}
function packedMaterial(material,kind){
 if(material.userData.kitPacked===kind)return material;
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey.bind(material);
 material.customProgramCacheKey=()=>key()+':xb2cff:packed:'+kind;
 material.userData.kitPacked=kind;
 material.onBeforeCompile=function(shader,...args){
  compile.call(this,shader,...args);
  let source=shader.vertexShader;
  const aliases={kitBld:'kitIdentity.x',kitWin:'kitIdentity.y',kitWinFB:'kitIdentity.zw'};
  if(kind==='card')Object.assign(aliases,{cardLayer:'kitCard.x',cardUV:'kitCard.yz',cardRect:'vec4(0.0)'});
  if(kind==='lod2')Object.assign(aliases,{cardLayer:'0.0',cardUV:'uv',cardRect:'vec4('+KIT_RENDER.cardWindowRect.join(',')+')'});
  for(const [name,value]of Object.entries(aliases)){
   source=source.replace(new RegExp('attribute\\s+(?:float|vec[234])\\s+'+name+'\\s*;','g'),'');
   source=source.replace(new RegExp('\\b'+name+'\\b','g'),'('+value+')');
  }
  shader.vertexShader='attribute vec4 kitIdentity;\n'+(kind==='card'?'attribute vec4 kitCard;\n':'')+source;
 };
 return material;
}
function geometry(chunk){
 const T=session.THREE,g=new T.BufferGeometry();
 const names={positions:['position',3],normals:['normal',3],uvs:['uv',2],colors:['color',3],gfxTint:['gfxTint',3],gfxAux:['gfxAux',4],kitBld:['kitBld',1],cardLayer:['cardLayer',1],cardUV:['cardUV',2],cardRect:['cardRect',4],cardMetric:['cardMetric',4],kitWin:['kitWin',1],kitWinFB:['kitWinFB',2],kitNight:['kitNight',4],kitGlow:['kitGlow',4],kitFX:['kitFX',4]};
 for(const [key,[name,size]]of Object.entries(names))if(chunk[key])g.setAttribute(name,new T.BufferAttribute(chunk[key],size,key==='colors'||key==='normals'&&chunk[key] instanceof Int8Array));
 g.setIndex(new T.BufferAttribute(chunk.index,1));g.computeBoundingBox();g.computeBoundingSphere();
 return packGeometry(g,chunk.kind);
}
function kitBatchLibrary(kind){
 const s=session;
 // Apply after XB3's feeds, on source, merged and BatchedMesh geometries alike.
 return Object.assign(Object.create(s.library),{prepare(target){
  if(kind!=='emit')s.library.prepare(target);
  packGeometry(target.geometry??target,kind);return target;
 }});
}
function installLegacyMaterial(material){
 const s=session;if(!material)return;
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey.bind(material);
 material.customProgramCacheKey=()=>key()+':xb2cff:verified-legacy';
 material.onBeforeCompile=function(shader,...args){
  compile.call(this,shader,...args);
  shader.uniforms.kitCoverage={value:s.coverage};shader.uniforms.kitCoverageWidth={value:s.coverage.image.width};
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float kitLegacy;flat varying float vKitLegacy;');
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvKitLegacy=kitLegacy;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D kitCoverage;uniform float kitCoverageWidth;flat varying float vKitLegacy;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
   int kitLegacyId=int(vKitLegacy+.5),kitWidth=int(kitCoverageWidth+.5);
   if(kitLegacyId>0&&texelFetch(kitCoverage,ivec2(kitLegacyId%kitWidth,kitLegacyId/kitWidth),0).r>.5)discard;`);
 };
 material.needsUpdate=true;
}
function completeStreetFront(front,ground,height){
 const top=ground+height,cuts=[ground,top],edges=[];
 for(const triangle of front.triangles)for(const [,y]of triangle)if(y>ground&&y<top)cuts.push(y);
 for(const triangle of front.triangles)for(let i=0;i<3;i++){const a=triangle[i],b=triangle[(i+1)%3],dy=b[1]-a[1];if(Math.abs(dy)<1e-10)continue;const slope=(b[0]-a[0])/dy;edges.push({slope,intercept:a[0]-slope*a[1],lo:Math.max(ground,Math.min(a[1],b[1])),hi:Math.min(top,Math.max(a[1],b[1]))});}
 // Interval ordering can change inside a vertex-height band. Split at those
 // crossings too; endpoint-only samples can miss a diamond-shaped hole.
 for(let i=0;i<edges.length;i++)for(let j=0;j<i;j++){const a=edges[i],b=edges[j],d=a.slope-b.slope;if(Math.abs(d)<1e-10)continue;const y=(b.intercept-a.intercept)/d;if(y>Math.max(a.lo,b.lo)+1e-6&&y<Math.min(a.hi,b.hi)-1e-6)cuts.push(y);}
 cuts.sort((a,b)=>a-b);
 // Between consecutive vertex heights every triangle intersection is linear.
 // Check both sides of each band, so one surviving bay cannot hide a gap.
 for(let i=1;i<cuts.length;i++){
  const lo=cuts[i-1],hi=cuts[i];if(hi-lo<1e-5)continue;
   for(const y of [lo+(hi-lo)*1e-4,(lo+hi)/2,hi-(hi-lo)*1e-4]){
   const spans=[];
   for(const triangle of front.triangles){const xs=[];for(let edge=0;edge<3;edge++){const a=triangle[edge],b=triangle[(edge+1)%3];if(a[1]<=y&&y<b[1]||b[1]<=y&&y<a[1])xs.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));}if(xs.length>=2)spans.push([Math.min(...xs),Math.max(...xs)]);}
   spans.sort((a,b)=>a[0]-b[0]);let end=0;
   for(const [a,b]of spans){if(b<=end)continue;if(a>end+.02)return false;end=Math.max(end,b);}
   if(end<front.width-.02)return false;
  }
 }
 return true;
}
function replacementIssue(e,lod){
 const s=session;
 // A keyed cell and loaded registry identify geometry-owning callers. LOD-only
 // callers can still exercise transitions without supplying a packed cell.
 if(!s.loaded||e.key===undefined)return null;
 const cell=s.loaded.get('lod'+lod+':'+e.key);
 if(!cell)return 'kit mesh not published';
 if(!Array.isArray(cell.packet?.entries))return 'kit packet not published';
 if(!cell.replacementChecks){
  const packet=cell.packet,checks=new Map(packet.entries.map(row=>[row.index,null])),tops=new Map(packet.entries.map(row=>[row.index,-Infinity])),fronts=new Map();
  for(const row of packet.entries){const rec=s.records.get(row.index)?.rec,p=rec?.footprint;if(!p?.length)continue;const a=p[rec.frontEdge??0],b=p[((rec.frontEdge??0)+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);if(length<=0)continue;const area=p.reduce((sum,v,i)=>sum+v[0]*p[(i+1)%p.length][1]-p[(i+1)%p.length][0]*v[1],0),sign=area>0?1:-1;fronts.set(row.index,{normal:[sign*dz/length,-sign*dx/length],axis:[dx/length,dz/length],origin:a,width:length,triangles:[],top:-Infinity,bottom:Infinity});}
  const chunks=lod===0?packet.entries.flatMap(row=>[...row.chunks,...(row.emit?[row.emit]:[])]):packet.groups?.map(row=>row.chunk)??[];
  // Walk a packed cell once, rather than scanning all its neighbours' vertices
  // again for every building and every street rescan.
  for(const chunk of chunks){
   if(!chunk.tris||!chunk.index?.length)continue;
   let issue=null;
   if(chunk.kind==='card')for(const set of chunk.cardSets??[]){const bank=s.cardArrays?.[set];if(!bank?.albedoA||!bank?.nrao)issue='kit card bank not published: '+set;}
   const positions=chunk.positions,normals=chunk.normals,ids=chunk.kitBld;
   for(const vertex of new Set(chunk.index)){
    const i=vertex*3;if(!positions||i+2>=positions.length)continue;
    const index=ids?Math.floor(ids[i/3]/4)-1:null;if(!tops.has(index))continue;
    if(issue)checks.set(index,issue);
    // Roof faces retain mode 2 even on vertical gables. A floating roof and
    // its fascia must not certify the height of the missing street facade.
    if(chunk.kitSurface==='roof'||chunk.kind==='emit'||chunk.gfxAux?.[i/3*4+1]===2||normals&&Math.abs(normals[i+1])>.5)continue;
    tops.set(index,Math.max(tops.get(index),positions[i+1]));
    const front=fronts.get(index);if(front&&normals&&normals[i]*front.normal[0]+normals[i+2]*front.normal[1]>.9){front.top=Math.max(front.top,positions[i+1]);front.bottom=Math.min(front.bottom,positions[i+1]);}
   }
   // Published opening emit planes fill real LOD0 wall cutouts. They count
   // for coverage, while the height check above still excludes emit/roofs.
   for(let i=0;i<chunk.index.length;i+=3){const vertex=chunk.index[i],v=vertex*3,index=ids?Math.floor(ids[vertex]/4)-1:null,front=fronts.get(index);if(!front||!normals||chunk.kitSurface==='roof'||chunk.gfxAux?.[vertex*4+1]===2||normals[v]*front.normal[0]+normals[v+2]*front.normal[1]<=.9)continue;front.triangles.push(Array.from(chunk.index.subarray(i,i+3),j=>[(positions[j*3]-front.origin[0])*front.axis[0]+(positions[j*3+2]-front.origin[1])*front.axis[1],positions[j*3+1]]));}
  }
  for(const [index,top]of tops){const entry=s.records.get(index),rec=entry?.rec,height=rec?.height??entry?.lay?.eave,ground=rec?.groundHeight??0,front=fronts.get(index);if(!checks.get(index)&&Number.isFinite(height)){if(top<ground+height-.02)checks.set(index,'kit facade lower than legacy shell');else if(front&&(front.top<ground+height-.02||front.bottom>ground+.02||!completeStreetFront(front,ground,height)))checks.set(index,'kit street facade incomplete');}}
  cell.replacementChecks=checks;
 }
 return cell.replacementChecks.get(e.index)??(cell.replacementChecks.has(e.index)?null:'kit building not published');
}
function setReplacement(index,enabled,reason){
 const s=session;if(!s.runnable)s.runnable=new Set();if(!s.fallback)s.fallback=new Map();
 if(enabled&&s.loaded){const entry=s.records.get(index),issue=entry?replacementIssue(entry,Math.round(entry.level)):'kit building not published';if(issue){enabled=false;reason=issue;if(entry)entry.initial=false;}}
 if(enabled){s.runnable.add(index);s.fallback.delete(index);}else{s.runnable.delete(index);if(reason)s.fallback.set(index,reason);}
 if(s.coverageBytes){const i=index+1,value=enabled?255:0;if(s.coverageBytes[i]!==value){s.coverageBytes[i]=value;s.coverage.addUpdateRange(i,1);s.coverage.needsUpdate=true;}}
 s.alignSigns?.(index);
}
function tag(mesh,lod,cell){const s=session;mesh.name=`gfx_kit_${lod}_${cell.replace(',','_')}_${s.meshSerial=(s.meshSerial||0)+1}`;mesh.userData={...mesh.userData,gfx2:true,gfxSys:'buildings',kitLod:lod,kitCell:cell,noMerge:true};mesh.matrixAutoUpdate=false;mesh.castShadow=s.shadowOn&&lod<2;mesh.receiveShadow=true;mesh.customDepthMaterial=lod===0&&mesh.material.userData.kitEmit?s.emitDepth:lod===1&&mesh.material.userData.kitPacked==='card'?s.cardDepth:lod===2?s.lod2Depth:s.depth;}
function cardAdapter(chunk,mesh){const T=session.THREE,all=chunk.index,hidden=new Set();let dirty=true;return {mesh,setVisible(index,visible){const wasVisible=!hidden.has(index);if(visible)hidden.delete(index);else hidden.add(index);if(wasVisible!==visible)dirty=true;},flush(){if(!dirty)return;dirty=false;const selected=[];for(let i=0;i<all.length;i+=3){const index=Math.floor(chunk.kitBld[all[i]]/4)-1;if(!hidden.has(index))selected.push(all[i],all[i+1],all[i+2]);}mesh.geometry.setIndex(new T.BufferAttribute(new all.constructor(selected),1));mesh.visible=selected.length>0;},dispose(){mesh.geometry.dispose();}};}
async function publish(packet,id){const s=session,T=s.THREE,lod=Number(packet.op.slice(3)),group=new T.Group(),adapters=[],leases=[],owned=[];group.name='gfx_kit_cell_'+id.replaceAll(':','_').replace(',','_');group.matrixAutoUpdate=false;group.userData={gfx2:true,gfxSys:'buildings',noMerge:true};
 try{
 const uidList=lod===0?[...new Set(packet.entries.flatMap(e=>e.chunks.flatMap(c=>c.uids)))]:[...new Set((packet.groups||[]).filter(g=>!['card','lod2'].includes(g.chunk.kind)).flatMap(g=>g.chunk.uids))];const lease=uidList.length?await s.library.acquire(uidList):null;if(lease)leases.push(lease);while(s.library.tick(1)){await s.scheduler.run((function*(){yield 'kit texture upload';})());}
 const iterator=(function*(){
  if(lod===0){const groups=new Map();for(const entry of packet.entries)for(const chunk of [...entry.chunks,...(entry.emit?[entry.emit]:[])]){if(!chunk.tris)continue;const k=chunk.poolKey+'/'+chunk.kind;if(!groups.has(k))groups.set(k,[]);groups.get(k).push({entry,chunk});}
   for(const parts of groups.values()){const first=parts[0].chunk,capacity={vertices:parts.reduce((n,p)=>n+p.chunk.positions.length/3,0),indices:parts.reduce((n,p)=>n+p.chunk.index.length,0),buildings:parts.reduce((n,p)=>n+(p.chunk.kind==='emit'?1:(p.chunk.paramGroups?.length||1)),0)};const batch=s.batch.createKitCellBatch({THREE:T,library:kitBatchLibrary(first.kind),profile:s.profile,cell:{tx:Number(packet.cell.split(',')[0]),tz:Number(packet.cell.split(',')[1])},poolKey:first.poolKey,kind:first.kind,capacity,multiDraw:s.multiDraw,renderer:hp().renderer,emitMaterial:s.emitMaterial});tag(batch.mesh,lod,packet.cell);group.add(batch.mesh);adapters.push({mesh:batch.mesh,setVisible:(index,v)=>{const e=s.records.get(index);if(e&&batch.has(e.rec.id))batch.setVisible(e.rec.id,v);},flush:batch.flush,dispose:batch.dispose});
    for(const {entry,chunk}of parts){batch.add(entry.id,chunk,lease);yield 'kit batch add';}batch.flush();yield 'kit batch flush';}
  }else for(const g of packet.groups||[]){const chunk=g.chunk;if(!chunk.tris)continue;let mesh,adapter;if(['card','lod2'].includes(chunk.kind)){const material=chunk.kind==='lod2'?s.lod2Material:s.facade.createFacadeCardMaterial({profile:s.profile,banks:s.kitBanks,cards:{banks:chunk.cardSets.map(id=>s.cardArrays[id])},faces:chunk.cardFaces,hourUniform:s.hourUniform,wetUniform:s.wet.WEATHER_WET_U,fadeTexture:s.fade});if(chunk.kind==='card')owned.push(material);packedMaterial(material,chunk.kind);mesh=new T.Mesh(geometry(chunk),material);adapter=cardAdapter(chunk,mesh);}else{const geo=s.batch.chunkGeometry(T,chunk,lease);kitBatchLibrary(chunk.kind).prepare(geo);mesh=new T.Mesh(geo,s.library.material(chunk.poolKey,chunk.kind));adapter=cardAdapter(chunk,mesh);}tag(mesh,lod,packet.cell);adapters.push(adapter);group.add(mesh);yield 'kit card mesh';}
 })();await s.scheduler.run(iterator);
  const runnable=await compileKitGroup(group);
  if(!runnable){for(const entry of packet.entries)setReplacement(entry.index,false,'kit program LINK_STATUS=false');throw Error('kit program is not runnable');}
  const old=s.loaded.get(id);s.root.add(group);group.updateMatrixWorld(true);const item={group,adapters,leases,owned,packet,lod,indices:packet.entries.map(e=>e.index),bytes:packet.chunks.reduce((n,c)=>n+c.bytes,0)};s.loaded.set(id,item);s.geoBytes+=item.bytes;if(old)disposeCell(old);for(const index of item.indices){const entry=s.records.get(index);entry.available.add(lod);startFade(entry);}syncVisibility(item);for(const index of item.indices)setReplacement(index,s.records.get(index).initial===true);s.publicationGeneration=(s.publicationGeneration??0)+1;
 }catch(error){for(const a of adapters)a.dispose();for(const m of owned)m.dispose();for(const l of leases)s.library.release(l);throw error;}}
function disposeCell(cell){const s=session;s.root.remove(cell.group);for(const a of cell.adapters)a.dispose();for(const material of cell.owned)material.dispose();for(const l of cell.leases)s.library.release(l);s.geoBytes-=cell.bytes;}
function writeFade(e){const s=session,value=Math.round(e.level*85),i=e.index+1;if(s.fadeBytes[i]!==value){s.fadeBytes[i]=value;s.fade.addUpdateRange(i,1);s.fade.needsUpdate=true;}}
export function kitLodTarget(distance,current,radii,profile='T3'){const h=KIT_RUNTIME.hysteresis,[r0,r1]=radii;if(profile!=='T0'&&(current===0?distance<=r0*(1+h):distance<r0*(1-h)))return 0;if(current<=1?distance<=r1*(1+h):distance<r1*(1-h))return 1;return 2;}
export function kitFadeStep(level,target,elapsed){const step=Math.max(0,elapsed)/KIT_RUNTIME.fadeMs;return target>level?Math.min(target,level+step):Math.max(target,level-step);}
function cellRange(key,px,pz){
 const size=KIT_RENDER.cellM,[tx,tz]=key.split(',').map(Number);
 return Math.hypot(Math.max(tx*size-px,0,px-(tx+1)*size),Math.max(tz*size-pz,0,pz-(tz+1)*size));
}
function dropResident(id,cell){
 const s=session;disposeCell(cell);s.loaded.delete(id);s.evicted=(s.evicted||0)+1;s.publicationGeneration=(s.publicationGeneration??0)+1;
 for(const index of cell.indices){const e=s.records.get(index);e.available.delete(cell.lod);
  if(!e.available.size){setReplacement(index,false);e.initial=false;e.level=e.target=2;s.fades.delete(index);writeFade(e);}
 }
}
function rescan(px,pz){
 const s=session;if(!s?.initialized)return;
 const margin=KIT_RENDER.cellM,r1=s.radius[1],far=(s.ctx.BUILD_RADIUS??1600)+margin,interest=new Set();
 for(const [key,list]of s.cells){
  const distance=cellRange(key,px,pz);
  if(distance<=far)enqueue('lod2',key,list);
  if(distance>r1+margin)continue;
  interest.add(key);
  for(const e of list){
   e.desired=kitLodTarget(Math.hypot(e.rec.cx-px,e.rec.cz-pz),e.desired,s.radius,s.profile);
   if(e.desired<2)enqueue('lod1',key,list);
   if(s.profile!=='T0'&&Math.hypot(e.rec.cx-px,e.rec.cz-pz)<=s.radius[0]+margin)enqueue('lod0',key,list);
   startFade(e);
  }
 }
 for(const key of s.interest)if(!interest.has(key))for(const e of s.cells.get(key)||[]){e.desired=2;startFade(e);}
 s.interest=interest;
 // Cancel queued work that can no longer become visible. The in-flight job is
 // disposed on the next scan if the viewer leaves before its publication.
 s.queue=s.queue.filter(job=>{
  const keep=job.op==='lod2'?cellRange(job.cell,px,pz)<=far:interest.has(job.cell);
  if(!keep)s.requested.delete(job.op+':'+job.cell);return keep;
 });
 // Priorities belong to the current viewer, not the position at enqueue time.
 // Keep Start's boot barrier; after Start, serve the viewer's detail first.
 for(const job of s.queue)job.priority=jobPriority(job,[px,pz]);
 s.queue.sort((a,b)=>a.priority-b.priority||cellDistance(a.entries,[px,pz])-cellDistance(b.entries,[px,pz]));
 for(const [id,cell]of s.loaded){
  const key=cell.packet.cell,away=cellRange(key,px,pz)>far;
  const faded=cell.lod<2&&!interest.has(key)&&cell.indices.every(i=>s.records.get(i).level===2);
  if(away||faded){dropResident(id,cell);continue;}
  syncVisibility(cell);
 }
}
function startFade(e){
 const s=session;
 // A previously published distant shell also needs this check after the
 // viewer approaches it. Keep the legacy shopfront until suitable detail
 // arrives; a linked coarse program alone does not establish coverage.
 let initial,issue;for(const lod of e.available)if(lod<=e.desired&&(initial===undefined||lod>initial)){const invalid=replacementIssue(e,lod);if(invalid){issue=invalid;continue;}initial=lod;}
 if(initial===undefined){
  if(e.initial||issue){e.initial=false;e.target=e.level;s.fades.delete(e.index);setReplacement(e.index,false,issue);}
  return;
 }
 // A packet may provide LOD0 before LOD1. Do not strand a coarse replacement
 // waiting for that intermediate packet when suitable detail already exists.
 if(!e.initial||e.level>e.desired&&(!e.available.has(Math.ceil(e.level)-1)||replacementIssue(e,Math.ceil(e.level)-1))){
  e.initial=true;e.level=e.target=initial;writeFade(e);setReplacement(e.index,true);
 }
 const step=Math.sign(e.desired-e.level),adjacent=step>0?Math.floor(e.level)+1:Math.ceil(e.level)-1;
 if(step&&e.available.has(adjacent)&&!replacementIssue(e,adjacent)){e.target=adjacent;s.fades.add(e.index);}else if(step){e.level=e.target=initial;writeFade(e);s.fades.delete(e.index);}else{e.target=e.level;s.fades.delete(e.index);}
}
function visibleAt(e,lod){return e.initial&&(e.available.has(lod)&&Math.abs(e.level-lod)<1||e.target===lod&&Math.abs(e.target-e.level)<1);}
function syncVisibility(cell){const s=session,seen=cell.visibility??(cell.visibility=new Map());for(const index of cell.indices){const e=s.records.get(index),visible=visibleAt(e,cell.lod);if(seen.get(index)===visible)continue;seen.set(index,visible);for(const a of cell.adapters)a.setVisible(index,visible);}for(const a of cell.adapters)a.flush();}
// Match the visible board's normal to a real footprint edge; the plan's primary
// shopfront may be on a different edge of a corner building.
function signPlacement(anchor,rec){
 const nx=Math.sin(anchor[3]),nz=Math.cos(anchor[3]),P=rec.footprint;
 const area=P.reduce((sum,a,i)=>sum+a[0]*P[(i+1)%P.length][1]-P[(i+1)%P.length][0]*a[1],0);
 let best=null;
 for(let i=0;i<P.length;i++){
  const a=P[i],b=P[(i+1)%P.length],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
  if(L<.001)continue;
  const out=area>0?[dz/L,-dx/L]:[-dz/L,dx/L];
  if(out[0]*nx+out[1]*nz<.9)continue;
  const along=((anchor[0]-a[0])*dx+(anchor[2]-a[1])*dz)/L;
  const offset=(anchor[0]-a[0])*out[0]+(anchor[2]-a[1])*out[1];
  const score=Math.abs(offset)+Math.max(0,-along,along-L)*2;
  if(!best||score<best.score)best={score,edge:i,offset,out};
 }
 if(!best)return null;
 const shift=KIT_RUNTIME.signAttachM-best.offset;
 return {...best,x:anchor[0]+best.out[0]*shift,z:anchor[2]+best.out[1]*shift};
}
function installSignAlignment(){
 const s=session,h=hp(),atlas=h.world?.shopSignAtlas,anchors=h.world?.signAnchor?.at;
 if(!s?.on||s.error)return;
 if(!atlas?.mesh||!anchors)return;
 // T1's streamed sign faces lose some diffuse light against the kit facade.
 // Lift only their night emission, retaining the atlas mask/colour and all
 // D3-K lamp gains. OFF never installs this hook; T3 keeps its original face.
 const material=atlas.mesh.material;
 if(s.profile==='T1'&&!material.userData.kitSignFaceGain){
  material.userData.kitSignFaceGain=1.2;
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey;
  material.customProgramCacheKey=function(){return key.call(this)+':xb2chfu:t1-sign-face';};
  material.onBeforeCompile=function(shader,...args){
   compile.call(this,shader,...args);
   shader.uniforms.uSignGlow={value:shader.uniforms.uSignGlow.value*material.userData.kitSignFaceGain};
  };
  material.needsUpdate=true;
  s.undoSignFace=()=>{
   material.onBeforeCompile=compile;material.customProgramCacheKey=key;
   delete material.userData.kitSignFaceGain;material.needsUpdate=true;
   s.undoSignFace=null;
  };
 }
 s.signPlacements=new Map();
 for(const [index,sign]of atlas.signs.entries()){
  const anchor=anchors[sign.id],entry=anchor&&s.records.get(anchor[5]);
  const placement=entry&&signPlacement(anchor,entry.rec);
  if(placement)s.signPlacements.set(index,{...placement,building:entry.index,original:[sign.x,sign.z],sign:sign.id});
 }
 const previous=h.scene.onBeforeRender;
 s.alignSigns=function(building){
  const array=atlas.mesh.instanceMatrix.array;let changed=false;
  for(let cell=0;cell<atlas.mesh.count;cell++){
   const p=s.signPlacements.get(atlas.lru.owner[cell]);if(!p)continue;
   if(building!==undefined&&p.building!==building)continue;
   const active=s.runnable.has(p.building)&&!s.fallback.has(p.building);
   const x=active?p.x:p.original[0],z=active?p.z:p.original[1],offset=cell*16;
   if(array[offset+12]!==Math.fround(x)||array[offset+14]!==Math.fround(z)){
    array[offset+12]=x;array[offset+14]=z;changed=true;
   }
  }
  if(changed)atlas.mesh.instanceMatrix.needsUpdate=true;
 };
 h.scene.onBeforeRender=function(...args){previous?.apply(this,args);s.alignSigns();};
 s.alignSigns();
}
function installContextRecovery(renderer){
 const s=session,canvas=renderer.domElement;
 if(!canvas?.addEventListener)return;
 canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();s.contextLost=true;s.contextRestoring=false;s.contextRestoredMs=null;for(const index of s.runnable??[])setReplacement(index,false);
 });
 canvas.addEventListener('webglcontextrestored',async()=>{
  const began=clock();s.contextLost=false;s.contextRestores=(s.contextRestores||0)+1;
  s.contextRestoring=true;
  try{
   const textures=new Set([s.fade,s.coverage].filter(Boolean));
   for(const cell of s.loaded.values())cell.group.traverse(mesh=>{
    if(!mesh.isMesh)return;
    for(const a of Object.values(mesh.geometry.attributes))a.needsUpdate=true;
    if(mesh.geometry.index)mesh.geometry.index.needsUpdate=true;
    if(mesh.instanceMatrix)mesh.instanceMatrix.needsUpdate=true;
    for(const name of ['_matricesTexture','_indirectTexture','_colorsTexture'])if(mesh[name])textures.add(mesh[name]);
    for(const material of [mesh.material,mesh.customDepthMaterial].flat().filter(Boolean)){
     for(const uniform of Object.values(material.userData.gfx?.uniforms??material.userData.uniforms??{})){
      if(uniform.value?.isTexture)textures.add(uniform.value);
     }
    }
   });
   for(const texture of textures){texture.needsUpdate=true;renderer.initTexture(texture);}
   s.root.updateMatrixWorld(true);
   // A restored context invalidates the old program handles. Keep coverage at
   // zero until each retained cell has compiled and passed the real LINK_STATUS
   // check; a context restore must never recreate the same legacy holes.
   const checks=[];
   for(const cell of s.loaded.values()){
    try{checks.push([cell,await compileKitGroup(cell.group)]);}
    catch(error){checks.push([cell,false]);}
   }
   const invalid=new Set(checks.filter(([,ok])=>!ok).flatMap(([cell])=>cell.indices??[]));
   for(const [cell,ok]of checks){
    cell.group.visible=ok;
    for(const index of cell.indices??[]){
     const entry=s.records.get(index),publishable=entry?.initial===true;
     setReplacement(index,!invalid.has(index)&&publishable,invalid.has(index)?'context restore program LINK_STATUS=false':undefined);
    }
   }
   s.contextRestoring=false;
   // Measure completion at the next actual world render, after retained geometry
   // and programs are valid again. Scheduling an upload is not a completed frame.
   const scene=hp().scene,after=scene.onAfterRender;
   scene.onAfterRender=function(...args){
    after?.apply(this,args);scene.onAfterRender=after;
    s.contextRestoredMs=clock()-began;s.contextGeometry=s.loaded.size;
   };
   renderer.shadowMap.needsUpdate=true;drain();
  }catch(error){fault(error);}
  finally{s.contextRestoring=false;}
 });
}
// Retain representatives for the session: disposing the last material owner
// after warm-up would discard programs needed by later streamed cells.
async function warmStep(step,action,timeoutMs=KIT_RUNTIME.warmStepTimeoutMs){
 const s=session;s.warmStep=step;
 let timer;
 try{return await Promise.race([Promise.resolve().then(action),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(step+' warm timeout')),timeoutMs);})]);}catch(error){
  s.warmErrors??=[];s.warmErrors.push({step,error:String(error?.message||error)});
  console.warn('[gfx/kits] optional warm '+step+': '+String(error?.message||error));return null;
 }finally{clearTimeout(timer);}
}
async function warmHorizon(h,camera){
 const s=session,horizon=h.horizonCity;
 if(!horizon)return;
 await horizon.start();
 // start() is idempotent and can return while its first worker is still busy.
 // Wait for the terrain AND the requested silhouette, rather than that call.
 while(horizon.stats().enabled){
  const stats=horizon.stats();
  if(stats.state==='error')throw Error('horizon: '+stats.errors.join('; '));
  if(horizon.ready){
   horizon.update(camera,h.dayNight?.night??0,.5);
   if(!horizon.stats().pending){s.horizonWarm=horizon.stats();return;}
  }
  await new Promise(resolve=>setTimeout(resolve,10));
 }
 s.horizonWarm=horizon.stats();
}
function warmWorldDepth(h,camera){
 const r=h.renderer,objects=new Map(),shadows=[];
 const show=o=>{if(!o||objects.has(o))return;objects.set(o,[o.visible,o.frustumCulled]);o.visible=true;o.frustumCulled=false;};
 h.scene.traverse(o=>{
  if(o.isMesh)for(let parent=o;parent;parent=parent.parent)show(parent);
  if(o.castShadow&&o.shadow?.camera){const shadow=o.shadow,c=shadow.camera;shadows.push([shadow,c.clone(),shadow.matrix.clone(),shadow.needsUpdate,shadow.autoUpdate]);shadow.needsUpdate=true;
   if(c.isOrthographicCamera){c.left=c.bottom=-6000;c.right=c.top=6000;c.far=Math.max(c.far,16000);c.updateProjectionMatrix();}}
 });
 try{h.scene.updateMatrixWorld(true);r.shadowMap.needsUpdate=true;r.render(h.scene,camera);}
 finally{
  for(const [o,[visible,culled]]of objects){o.visible=visible;o.frustumCulled=culled;}
  for(const [s,c,matrix,needsUpdate,autoUpdate]of shadows){s.camera.copy(c);s.matrix.copy(matrix);s.needsUpdate=needsUpdate;s.autoUpdate=autoUpdate;}
  // The warm draw used expanded shadow bounds. Refresh the restored bounds on
  // the next visible render, including when automatic updates are disabled.
  r.shadowMap.needsUpdate=true;
 }
}
function programRunnable(material,renderer){
 const collection=renderer.properties?.get(material)?.programs;
 const programs=collection?.values?[...collection.values()]:Object.values(collection??{});
 if(!programs.length)return false;
 let ok=true;
 const gl=renderer.getContext();
 for(const program of programs){
  // getAttributes triggers Three's deferred onFirstUse diagnostics.
  let samplers;
  try{samplers=session.caps?.programSamplerStages(gl,program)??{vertex:null,fragment:null,combined:null};}
  catch(error){samplers={vertex:null,fragment:null,combined:null,error:String(error.message??error)};}
  const attributes=program.getAttributes();
  const locations=Object.values(attributes??{}).reduce((n,a)=>n+(a.locationSize??1),0);
  const linked=gl.getProgramParameter(program.program,gl.LINK_STATUS);
  const runnable=linked===true&&locations<=16&&program.diagnostics?.runnable!==false;
  if(!program.diagnostics)program.diagnostics={runnable,programLog:gl.getProgramInfoLog(program.program)||''};
  session.programDiagnostics.set(program.cacheKey,{name:program.name,runnable,locations,samplers});
  ok&&=runnable;
 }
 return ok;
}
async function compileKitGroup(group){
 const s=session,h=hp(),r=h.renderer,camera=h._aerialCam||h.camera;
 const scene=new s.THREE.Scene();scene.fog=h.scene.fog;
 scene.environment=h.scene.environment;scene.environmentIntensity=h.scene.environmentIntensity;
 const parent=group.parent;scene.add(group);group.updateMatrixWorld(true);
 const target=r.getRenderTarget();r.setRenderTarget(h.post?.scenePass?.sceneRT??null);
 try{
  await r.compileAsync(scene,camera,h.scene);
  let ok=true;group.traverse(o=>{if(o.isMesh)for(const m of [o.material].flat())ok=programRunnable(m,r)&&ok;});
  return ok;
 }finally{scene.remove(group);parent?.add(group);r.setRenderTarget(target);}
}
async function warmKitVariants(){
 const s=session,h=hp(),T=s.THREE,r=h.renderer,camera=h._aerialCam||h.camera;
 s.warming=true;
 const target=r.getRenderTarget(),sceneRT=h.post?.scenePass?.sceneRT??null;
 const warmScene=new T.Scene();warmScene.fog=h.scene.fog;warmScene.environment=h.scene.environment;
 warmScene.environmentIntensity=h.scene.environmentIntensity;
 h.scene.traverse(o=>{if(o.isLight){const light=o.clone();light.position.copy(o.getWorldPosition(new T.Vector3()));warmScene.add(light);}});
 const group=new T.Group();group.name='gfx_kit_warm';s.warmGroup=group;
 try{
  const [, , , ,actorRows]=await Promise.all([
   warmStep('landmarks',()=>h.world?.lmProc?.done),
   warmStep('player',()=>h.player?.ready),
   warmStep('assets',async()=>{
   const assets=await import('../../assets.js');assets.updateAssets(1/30,h.pState.pos);
   const began=clock();while(assets.assetsBusy()&&clock()-began<10000){assets.pumpAssetUploads(8);await new Promise(resolve=>setTimeout(resolve,0));}
   }),
   warmStep('horizon',()=>warmHorizon(h,camera),KIT_RUNTIME.workerTimeoutMs),
   warmStep('npc4',()=>h.npc4?.warmupVariants({frame:()=>new Promise(resolve=>setTimeout(resolve,0))}))
  ]);
  const actors=actorRows??[];
  for(const actor of actors){actor.traverse(o=>{o.visible=true;o.frustumCulled=false;});group.add(actor);}s.warmActors=actors.length;
  // The world disables automatic shadow updates. These cloned lights have no
  // shadow textures yet, so force allocation before any warm draw samples them.
  s.warmStep='shared library';r.setRenderTarget(sceneRT);r.shadowMap.needsUpdate=true;
  await s.library.warm(r,camera,{scene:warmScene,renderTarget:sceneRT});
  const pool=s.library.info().pools.find(p=>p.allocated&&/^(albedo|albedoA):/.test(p.key));
  if(!pool)throw Error('Kit warm-up has no albedo pool');
  const card=packedMaterial(s.facade.createFacadeCardMaterial({profile:s.profile,banks:s.kitBanks,hourUniform:s.hourUniform,
   wetUniform:s.wet.WEATHER_WET_U,fadeTexture:s.fade}),'card');
  const layouts=[['opaque',s.library.material(pool.key,'opaque'),'Mesh'],
   ['emit',s.emitMaterial,'BatchedMesh'],['card',card,'Mesh'],['lod2',s.lod2Material,'Mesh']];
  if(s.multiDraw)layouts.push(['opaque',s.library.material(pool.key,'opaque'),'BatchedMesh']);
  if(!['T1','T0'].includes(s.profile))for(const v of s.multiDraw?['Mesh','BatchedMesh']:['Mesh'])layouts.push(['cut',s.library.material(pool.key,'cut'),v]);
  for(const [kind,material,variant]of layouts){
   const g=new T.BoxGeometry(.1,.1,.1),n=g.attributes.position.count;
   const sizes={color:3,gfxTint:3,gfxAux:4,kitBld:1,kitWin:1,kitWinFB:2,kitNight:4,kitGlow:4,kitFX:4,
    cardLayer:1,cardUV:2,cardRect:4,cardMetric:4};
   for(const [name,size]of Object.entries(sizes))g.setAttribute(name,new T.Float32BufferAttribute(new Float32Array(n*size),size));
   packGeometry(g,kind);if(!['emit','card','lod2'].includes(kind))s.library.prepare(g);
   let object;
   if(variant==='BatchedMesh'){
    object=new T.BatchedMesh(1,n,g.index.count,material);object.addInstance(object.addGeometry(g));object.perObjectFrustumCulled=false;
    if(material.userData.gfx)s.library.batchParams(object);
   }else object=new T.Mesh(g,material);
   object.frustumCulled=false;object.castShadow=s.shadowOn&&kind!=='lod2';object.receiveShadow=true;
   object.customDepthMaterial=s[kind+'Depth']??s.depth;object.name='gfx_kit_warm_'+kind+'_'+variant;group.add(object);
   s.warm.registerWarm({id:'xb2cff:'+material.customProgramCacheKey()+':'+variant,object,material,targets:['scene'],profiles:[s.profile]});
  }
  warmScene.add(group);group.updateMatrixWorld(true);
  s.warmStep='kit layouts';await r.compileAsync(warmScene,camera);r.shadowMap.needsUpdate=true;r.render(warmScene,camera);
  s.warmStep='world';await r.compileAsync(h.scene,camera);warmWorldDepth(h,camera);s.warmVariants=layouts.length;s.variantsWarm=true;s.warmStep='done';
 }finally{s.warming=false;warmScene.remove(group);r.setRenderTarget(target);}
}
export function kitsAttach(scene,{shadowOn=false}={}){const s=session;if(!s?.on||s.attached)return;s.attached=true;s.shadowOn=shadowOn;scene.add(s.root);s.root.traverse(o=>{if(o.isMesh)o.castShadow=shadowOn&&s.profile&&KIT_RENDER.shadow[s.profile]?.live>0&&o.userData.kitLod<2;});s.root.updateMatrixWorld(true);
 // Begin once X0d has installed its profile, before the legacy world warm-up.
 const begin=()=>{if(!hp()?.gfx?.profile){s.activationTimer=setTimeout(begin,25);return;}activateKits().catch(fault);};
 s.activationTimer=setTimeout(begin,0);
}
export function kitsTick(px,pz,now){const s=session;if(!s?.on)return;expose();if(!s.initialized||s.contextLost||s.contextRestoring)return;const begin=clock(),elapsed=s.lastTick===null?0:Math.max(0,now-s.lastTick);s.lastTick=now;s.center[0]=px;s.center[1]=pz;s.hourUniform.value=readHour();
 if(now-s.lastScan>=KIT_RUNTIME.tickRescanMs){s.lastScan=now;rescan(px,pz);drain();}
 if(Math.floor(s.hourUniform.value*60)!==s.lastHour){s.lastHour=Math.floor(s.hourUniform.value*60);for(const key of s.interest){const changed=[];for(const e of s.cells.get(key)){if(!e.available.has(0)&&!e.available.has(1))continue;const next=shopStates(e,s.hourUniform.value);if(JSON.stringify(next)!==JSON.stringify(e.slots)){e.slots=next;changed.push(e);}}if(changed.length)for(const lod of [0,1])if(changed.some(e=>e.available.has(lod)))enqueue('lod'+lod,key,lod===1?s.cells.get(key):changed.filter(e=>e.available.has(0)),true);}}
 const changedCells=new Set();for(const index of s.fades){const e=s.records.get(index),old=e.level;e.level=kitFadeStep(e.level,e.target,elapsed);writeFade(e);if(e.level===e.target){s.fades.delete(index);startFade(e);changedCells.add(e.key);}else if(Math.floor(old)!==Math.floor(e.level)||Math.ceil(old)!==Math.ceil(e.level))changedCells.add(e.key);}
 for(const key of changedCells)for(const lod of [0,1,2]){const cell=s.loaded.get('lod'+lod+':'+key);if(cell)syncVisibility(cell);}sample(s.ticks,clock()-begin);
}
export function kitsLibrary(){const s=session;return s?.on?(s.activation??activateKits()).then(()=>s.library):Promise.resolve(null);}
export function kitsReady(){
 const s=session;if(!s?.on)return Promise.resolve(false);
 if(!s.warmBarrier)s.warmBarrier=(s.activation??activateKits()).then(()=>{if(s.initialized)return finishWarmup();}).catch(fault);
 return s.bootReady;
}
export function kitsState(){const s=session;if(!s?.on)return {on:false,profile:s?.profile??null,source:s?.source??'default',kitBanks:s?.kitBanks??null,samplerCaps:s?.samplerCaps??null,legacyBuildings:s?.legacyBuildings===true,ready:s?.ready===true,multiDraw:false,cells:{lod0:0,lod1:0,lod2:0},buildings:{lod0:0,lod1:0,lod2:0,fading:0},queue:0,sliceMsP95:0,tickMsP95:0,cache:{hits:0,misses:0,bytes:0},geoMiB:0,cardMiB:0,programs:0};const cells={lod0:0,lod1:0,lod2:0},buildings={lod0:0,lod1:0,lod2:0,fading:s.fades.size};for(const c of s.loaded.values())cells['lod'+c.lod]++;for(const e of s.records.values())if(e.initial)buildings['lod'+Math.round(e.level)]++;return {on:true,publicationGeneration:s.publicationGeneration??0,profile:s.profile,profileSource:s.profileSource,source:s.source,kitBanks:s.kitBanks,samplerCaps:s.samplerCaps,multiDraw:s.multiDraw,cells,buildings,queue:s.requested.size,sliceMsP95:percentile(s.slice),tickMsP95:percentile(s.ticks),cache:s.cache?.stats??{hits:0,misses:0,bytes:0},geoMiB:s.geoBytes/1048576,cardMiB:s.cardRuntime?.stats().MiB??0,programs:hp()?.renderer?.info?.programs?.length??0,libraryMiB:s.library?.stats().MiB??0,selected:s.selected.size,ready:s.ready,error:s.error??null,workerFallback:s.workerFallback??null,worker:s.workerStats??{requests:0,timeouts:0},buildMs:s.buildMs??0,files:s.files,programsWithoutChunk:s.programsWithoutChunk?.length,programsWithChunk:s.programsWithChunk?.length,records:s.records.size,warmVariants:s.warmVariants??0,warmStep:s.warmStep??null,horizonWarm:s.horizonWarm??null,warmErrors:s.warmErrors??[],fallback:{buildings:s.fallback?.size??0,rows:[...(s.fallback??[])].map(([index,reason])=>({index,reason}))},runnable:s.runnable?.size??0,programDiagnostics:[...(s.programDiagnostics?.values()??[])],bootCell:s.bootCell??null,evicted:s.evicted??0,contextLost:!!s.contextLost,contextRestoring:!!s.contextRestoring,contextRestores:s.contextRestores??0,contextRestoredMs:s.contextRestoredMs??null,contextGeometry:s.contextGeometry??0};}
