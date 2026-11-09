import {getV2Enabled,init} from './registry.js';
import {loadSoContent,createSoHttp,requestId,unavailable} from './so_http.js';
import {createSoloSo,createStandaloneSoStore} from './solo/so.js';
import {importSoMarks} from './so_import.js';
import {makeSoThumbnails} from './so_thumb.js';
import {createSoOverlay} from './so_overlay.js';
import {resolveSoPlace} from '../shared/v2/so16/places.js';

const games=new WeakMap(),bindings=new WeakMap();
const methods=['state','command','albumList','albumPost','albumDelete','albumImage','confirm','importLocal'];
const off=Object.freeze({enabled:false,ready:Promise.resolve(),subscribe:()=>()=>{},dispose(){},whenIdle:()=>Promise.resolve()});
const frozen=value=>{
 if(value&&typeof value==='object'){for(const child of Object.values(value))frozen(child);Object.freeze(value);}return value;
};
function identity(game,options){
 if(options.identity)return options.identity();
 return game.net?.online?game.net.economyAccountId?.()??game.net.hudIdentity?.().playerId??null:'solo';
}
const flag=game=>game.v2?.getV2Enabled?.()??getV2Enabled();
function bind(registry,service){
 let binding=bindings.get(registry);
 if(!binding){
  binding={service:null};
  const facade=Object.fromEntries(methods.map(name=>[name,async(...args)=>{
   const active=binding.service;
   if(!active?.current()||typeof active.backend?.[name]!=='function')return unavailable();
   try{const result=await active.backend[name](...args);return binding.service===active&&active.current()?result:unavailable();}catch{return unavailable();}
  }]));
  if(registry.registerSolo('so',facade)!==true)throw Error('so_facade_unavailable');
  bindings.set(registry,binding);
 }
 binding.service=service;return binding;
}

/** Game/account service, independent of the phone view lifetime. I1 can call at
 * boot and supply game.soOptions.{http,identity,store,signal,hanging}.
 * The current legacy boot first reaches this on Sổ/Album mount. */
export function startSo(ctx){
 const game=ctx?.game??ctx;
 if(!game||typeof game!=='object')return off;
 if(!flag(game)){games.get(game)?.dispose();return off;}
 const options=game.soOptions??{},owner=identity(game,options),online=!!game.net?.online;
 const accountId=String(owner??'solo'),key=(online?'online:':'solo:')+accountId,existing=games.get(game);
 if(existing&&!existing.disposed&&existing.identityKey===key)return existing;
 existing?.dispose();
 const registry=options.registry??init(game),events=options.eventTarget??globalThis.window;
 const controller=new AbortController(),listeners=new Set(),pending=new Set(),shots=new Set();
 const now=options.now??Date.now;
 let interval,overlay,binding,storage,importing,selected=null,status='loading',lastError=null,state=null,content,backend,disposed=false,foodLearning=null;
 const metrics={shots:0,saved:0,claims:0,visits:0};
 const current=()=>!disposed&&!controller.signal.aborted&&flag(game)&&identity(game,options)===owner&&!!game.net?.online===online;
 const emit=()=>{for(const fn of [...listeners])try{fn(service);}catch{}};
 const setStatus=(value,error=null)=>{if(!current())return;status=value;lastError=error;emit();};
 const setState=result=>{
  if(current()&&result?.ok){state=result.data?.state??result.data;emit();}
  return result;
 };
 const track=promise=>{
  pending.add(promise);promise.finally(()=>pending.delete(promise)).catch(()=>{});
  return promise;
 };
 const service={
  enabled:true,identityKey:key,online,metrics,current,
  get disposed(){return disposed;},get backend(){return backend;},get content(){return content;},
  get state(){return current()?state:null;},get status(){return current()?status:'unavailable';},
  get error(){return current()?lastError:'unavailable';},get missionId(){return selected;},
  get api(){return backend;},get signal(){return controller.signal;},
  get foodLearning(){return current()?foodLearning:null;},
  // Trusted jobs host binds only after ready/import; Sổ boot never awaits jobs.
  bindFoodLearning(learning){
   if(!current()||online||!learning?.enabled)return ()=>{};
   if(foodLearning&&foodLearning!==learning)foodLearning.dispose();
   foodLearning=learning;emit();
   return ()=>{if(foodLearning===learning){foodLearning=null;emit();}};
  },
  subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);},
  selectMission(id){if(!current()||!content?.catalog.byId[id]||content.catalog.byId[id].kind!=='mission')return false;selected=id;overlay?.update();emit();return true;},
  clearMission(){if(!current())return;selected=null;overlay?.update();emit();},
  async refresh(){
   await service.ready;if(!current()||!backend)return unavailable();
   const result=await backend.state();if(!current())return unavailable();setState(result);
   setStatus(result.ok?'ready':'unavailable',result.ok?null:result.error);
   if(result.ok)await runImport();return current()?result:unavailable();
  },
  async command(body){
   if(!current()||!backend?.command)return unavailable();
   const result=await backend.command(body);return current()?setState(result):unavailable();
  },
  async whenIdle(){await service.ready;while(pending.size)await Promise.allSettled([...pending]);},
  dispose(){
   if(disposed)return;disposed=true;controller.abort();
   if(interval!==undefined)(options.clearInterval??globalThis.clearInterval)(interval);
   events?.removeEventListener?.('hp-photo-shot',onShot);
   events?.removeEventListener?.('pagehide',teardown);
   events?.removeEventListener?.('hp-game-teardown',teardown);
   options.signal?.removeEventListener('abort',teardown);
   foodLearning?.dispose();foodLearning=null;overlay?.dispose();backend?.dispose?.();
   if(binding?.service===service)binding.service=null;
   state=null;status='unavailable';lastError='unavailable';emit();listeners.clear();
  },
 };
 function teardown(){service.dispose();}
 async function runImport(){
  if(!current()||options.import===false||!backend||!online&&typeof backend.importLocal!=='function')return;
  if(importing)return importing;
  importing=(async()=>{
   const imported=await importSoMarks({storage,store:options.store,catalog:content.catalog,api:backend,accountId,online,isCurrent:current});
   if(!current())return;
   service.importResult=imported;
   if(imported?.ok&&!imported.skipped)setState(imported);else emit();
   return imported;
  })();
  try{return await importing;}finally{importing=null;}
 }
 function onShot(event){
  if(!current())return;
  const detail=event.detail;if(!detail?.blob||typeof detail.photoId!=='string'||shots.has(detail.photoId))return;
  shots.add(detail.photoId);metrics.shots++;
  // Both choice and exact G0 metadata are frozen before the first await.
  const missionId=selected;
  let shot;
  try{shot=frozen(structuredClone(Object.fromEntries(['capturedAtMs','width','height','position','camera','landmarkId','tags'].map(k=>[k,detail[k]]))));}
  catch{setStatus('unavailable','invalid_request');return;}
  const photoId=detail.photoId,blob=detail.blob;
  let persisted=false;
  track((async()=>{
   await service.ready;if(!current()||!backend)return;
   if(backend.available===false){setStatus('unavailable','unavailable');return;}
   setStatus('encoding');
   const thumbnails=await (options.thumbnail??makeSoThumbnails)(blob,{rules:content.catalog.pages.layout.rules,isCurrent:current});
   if(!current())return;
   if(!thumbnails?.ok){setStatus('unavailable',thumbnails?.error??'unavailable');return;}
   setStatus('saving');
   const saved=await backend.albumPost({requestId:photoId,photoId,shot,...thumbnails.data});
   if(!current())return;
   if(!saved.ok){setStatus(saved.error==='album_full'?'full':'unavailable',saved.error);return;}
   persisted=true;metrics.saved++;setStatus('saved');
   if(!missionId)return;
   setStatus('scoring');
   const result=await backend.command({action:'mission',requestId:requestId(),missionId,photoId,shot});
   if(!current())return;
   metrics.claims++;
   if(!result.ok){overlay?.result({ok:false,error:result.error});setStatus('saved_ungraded',result.error);return;}
   setState(result);setStatus(result.data.verdict.pass?'pass':'fail');overlay?.result(result);
  })().catch(()=>{if(current()){if(persisted)overlay?.result({ok:false,error:'unavailable'});setStatus(persisted?'saved_ungraded':'unavailable','unavailable');}}));
 }
 async function proximity(){
  if(!current()||!content||!backend?.command||backend.available===false)return;
  const pos=(options.position??(()=>game.pState?.pos))();if(!pos||![pos.x,pos.z].every(Number.isFinite))return;
  for(const row of content.catalog.rows){
   if(state?.entries?.[row.id]?.state==='confirmed'||row.kind==='mission')continue;
   const place=resolveSoPlace(content.catalog,row.id);
   if(!place||place.waiting||!(['landmarks','cong_trinh'].includes(row.page)||place.kind==='flower'||row.page==='photos'&&['checkins','photoSpots'].includes(row.legacySource)))continue;
   if(Math.hypot(pos.x-place.x,pos.z-place.z)>place.visitRadiusM)continue;
   metrics.visits++;const result=await backend.command({action:'visit',requestId:requestId(),entryId:row.id});
   if(current()&&result.ok)setState(result);return;
  }
 }
 let checking=false;
 const tick=()=>{
  if(disposed)return;
  if(!current()){service.dispose();if(flag(game))startSo(game);return;}
  overlay?.update();
  if(!checking){checking=true;track(proximity().finally(()=>checking=false));}
 };
 games.set(game,service);
 try{binding=bind(registry,service);}catch{lastError='unavailable';}
 events?.addEventListener?.('hp-photo-shot',onShot);
 events?.addEventListener?.('pagehide',teardown);
 events?.addEventListener?.('hp-game-teardown',teardown);
 options.signal?.addEventListener('abort',teardown,{once:true});
 interval=(options.setInterval??globalThis.setInterval)(tick,500);
 service.ready=(async()=>{
  try{
   content=options.content??(options.catalog?{catalog:options.catalog,titles:{},authored:async()=>null}:await (options.loadContent??loadSoContent)({signal:controller.signal}));
   if(!current())return;
   try{storage=options.storage??globalThis.localStorage;}catch{}
   backend=options.backend??(online?
    createSoHttp({port:options.http,identity:()=>identity(game,options),catalog:content.catalog,signal:controller.signal}):
    createSoloSo({store:options.store??createStandaloneSoStore({storage}),now,catalog:content.catalog,position:options.position??(()=>game.pState?.pos),hour:options.hour??(()=>game.dayNight?.hours),weather:options.weather??(()=>{const w=game.weather?.current;return w?{state:w.state,precipitation:w.precipitation}:null;}),albumStore:options.albumStore,accountId,signal:controller.signal,isCurrent:current}));
   if(!current()){backend.dispose?.();return;}
   if(options.overlay!==false)overlay=createSoOverlay({game,service,content,now});
   const initial=await backend.state();if(!current())return;setState(initial);
   setStatus(initial.ok?'ready':'unavailable',initial.ok?null:initial.error);
   await runImport();if(!current())return;
   overlay?.update();
  }catch{if(current())setStatus('unavailable','unavailable');}
 })();
 if(options.signal?.aborted)service.dispose();
 return service;
}
