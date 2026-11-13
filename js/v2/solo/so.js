import {assertSoloStore} from '../../shared/v2/index.js';
import {confirmEntry,importSeen,soProgress,validateSoEntry,FOOD_STAMPS} from '../../shared/v2/so.js';
import {ruleError} from '../../shared/v2/econ.js';
import {scoreMissionShot} from '../../shared/v2/so16/missions.js';
import {soRewards} from '../../shared/v2/so16/rewards.js';
import {resolveSoPlace} from '../../shared/v2/so16/places.js';
import {validateSoRequest,validateSoResponse} from '../../shared/v2/so16/api.js';
import {failure,unavailable,intent} from '../so_http.js';

const KEY='hp3d.v2.so.v1',DB='hp3d-v2-album';
export const SO_FOOD_TX_VERSION = 1;
const standaloneStores=new WeakSet();
const clone=v=>structuredClone(v);
const goodTime=n=>Number.isSafeInteger(n)&&n>=0;
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
const empty=()=>({entries:{},evidence:{fishMaxG:{},missions:{}},toldStories:[],receipts:{},photoClaims:{}});
const own=(o,k)=>Object.hasOwn(o,k);
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const accepted=(kind,data,catalog)=>{
 const valid=validateSoResponse(kind,data,catalog);
 return valid===true?{ok:true,data}:failure(valid.code,503);
};
const persistent=store=>{try{return typeof store?.status!=='function'||store.status().persistent===true;}catch{return false;}};
const sync=value=>{
 if(typeof value?.then==='function'){Promise.resolve(value).catch(()=>{});throw Error('synchronous_transaction_required');}
 return value;
};

/** Durable fallback local to this feature. A refused write throws out the
 * complete synchronous transaction; it never pretends a memory copy was saved. */
export function createStandaloneSoStore({storage}={}){
 let active=null;
 const disk=()=>storage??globalThis.localStorage;
 const read=()=>{const raw=disk().getItem(KEY);return raw===null?undefined:JSON.parse(raw);};
 const store={
  get(key){if(key!==KEY)return undefined;return clone(active?active.value:read());},
  set(key,value){if(key!==KEY)throw Error('invalid_so_key');if(active)active.value=clone(value);else store.tx(tx=>tx.set(key,value));},
  tx(fn){
   if(active){const before=clone(active.value);try{const value=fn(store);if(value?.then)throw Error('synchronous_transaction_required');return value;}catch(error){active.value=before;throw error;}}
   const before=read();active={value:clone(before)};
   try{
    const result=fn(store);if(result?.then)throw Error('synchronous_transaction_required');
    if(intent(before)!==intent(active.value))disk().setItem(KEY,JSON.stringify(active.value));
    return result;
   }finally{active=null;}
  },
  status(){return {persistent:true,key:KEY};},
 };
 standaloneStores.add(store);
 return Object.freeze(store);
}

/** Photos, JPEG bytes and upload/delete receipts share one transaction.
 * The metadata store never preloads JPEGs for list/capacity checks.
 * Native IDB serializes the cap/unique checks across connections and tabs. */
export function createIndexedAlbum({indexedDB}={}){
 let opening,closed=false;const transactions=new Set();
 function open(){
  if(closed)return Promise.reject(Error('idb_closed'));
  if(opening)return opening;
  opening=new Promise((resolve,reject)=>{
   try{
    const request=(indexedDB??globalThis.indexedDB).open(DB,1);
    request.onupgradeneeded=()=>{
     const db=request.result;
     for(const name of ['photos','images','receipts'])if(!db.objectStoreNames.contains(name))db.createObjectStore(name,{keyPath:'key'});
    };
    request.onerror=()=>reject(request.error??Error('idb_unavailable'));
    request.onblocked=()=>reject(Error('idb_blocked'));
    request.onsuccess=()=>{const db=request.result;if(closed){db.close();reject(Error('idb_closed'));return;}db.onversionchange=()=>db.close();resolve(db);};
   }catch(error){reject(error);}
  }).catch(error=>{opening=null;throw error;});
  return opening;
 }
 const key=(account,id)=>account+':'+id;
 async function transaction(mode,{signal,alive=()=>true}={},run){
  if(closed||signal?.aborted||!alive())return unavailable();
  try{
   const db=await open();if(closed||signal?.aborted||!alive())return unavailable();
   return await new Promise(resolve=>{
    let result=unavailable(),settled=false;
    const tx=db.transaction(['photos','images','receipts'],mode);transactions.add(tx);
    const photos=tx.objectStore('photos'),images=tx.objectStore('images'),receipts=tx.objectStore('receipts');
    const finish=r=>{if(settled)return;settled=true;transactions.delete(tx);signal?.removeEventListener('abort',abort);resolve(r);};
    const abort=()=>{try{tx.abort();}catch{finish(unavailable());}};
    signal?.addEventListener('abort',abort,{once:true});
    tx.onabort=()=>finish(unavailable());
    tx.onerror=()=>{}; // onabort is the durable failure boundary
    tx.oncomplete=()=>finish(signal?.aborted||!alive()?unavailable():result);
    const take=(request,fn)=>{
     request.onsuccess=()=>{
      if(signal?.aborted||!alive()){abort();return;}
      try{fn(request.result);}catch{abort();}
     };
    };
    try{run({photos,images,receipts,take,done:r=>result=r,abort});}catch{abort();}
   });
  }catch{return unavailable();}
 }
 return Object.freeze({
  close(){if(closed)return;closed=true;for(const tx of transactions)try{tx.abort();}catch{}transactions.clear();opening?.then(db=>db.close()).catch(()=>{});},
  async list(accountId,options){return transaction('readonly',options,({photos,take,done})=>{
   take(photos.getAll(),rows=>done({ok:true,data:rows.filter(v=>v.accountId===accountId).map(clone)}));
  });},
  async get(accountId,id,options){return transaction('readonly',options,({photos,take,done})=>{
   take(photos.get(key(accountId,id)),row=>done(row?{ok:true,data:clone(row)}:failure('not_found',404)));
  });},
  async image(accountId,id,size,options){return transaction('readonly',options,({images,take,done})=>{
   take(images.get(key(accountId,id)),row=>done(row?{ok:true,data:row[size]}:failure('not_found',404)));
  });},
  async post({accountId,requestId,fingerprint,photoId,capacity,makeRecord,...options}){
   return transaction('readwrite',options,({photos,images,receipts,take,done})=>{
    take(receipts.get(key(accountId,requestId)),receipt=>{
     if(receipt){done(receipt.fingerprint===fingerprint?{ok:true,data:clone(receipt.result)}:failure('idempotency_conflict',409));return;}
     take(photos.getAll(),rows=>{
      if(rows.some(v=>v.key===key(accountId,photoId))){done(failure('idempotency_conflict',409));return;}
      if(rows.filter(v=>v.accountId===accountId).length>=capacity){done(failure('album_full',409));return;}
      const value=makeRecord();
      if(!value.ok){done(value);return;}
      const {image,tile,...metadata}=clone(value.data),record={...metadata,accountId,key:key(accountId,photoId)},result={photo:record.photo};
      photos.put(record);images.put({key:record.key,image,tile});receipts.put({key:key(accountId,requestId),fingerprint,result});
      done({ok:true,data:clone(result)});
     });
    });
   });
  },
  async remove({accountId,photoId,requestId,fingerprint,...options}){
   return transaction('readwrite',options,({photos,images,receipts,take,done})=>{
    take(receipts.get(key(accountId,requestId)),receipt=>{
     if(receipt){done(receipt.fingerprint===fingerprint?{ok:true,data:clone(receipt.result)}:failure('idempotency_conflict',409));return;}
     take(photos.get(key(accountId,photoId)),row=>{
      if(!row){done(failure('not_found',404));return;}
      const result={deleted:photoId};photos.delete(key(accountId,photoId));images.delete(key(accountId,photoId));
      receipts.put({key:key(accountId,requestId),fingerprint,result});done({ok:true,data:result});
     });
    });
   });
  },
 });
}
async function digest(value){
 const bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(intent(value)));
 return [...new Uint8Array(bytes)].map(v=>v.toString(16).padStart(2,'0')).join('');
}

/** No server imports. Context ports are trusted solo simulation inputs, never
 * body fields. Missing position/hour/weather makes dependent actions unavailable.
 * Test/host ports: catalog, position(), hour(), weather(), albumStore, signal,
 * accountId, isCurrent(). All SoloStore transactions remain synchronous. */
export function createSoloSo({store,now=Date.now,catalog,position,hour,weather,albumStore,accountId='solo',isCurrent=()=>true,signal}={}){
 store??=createStandaloneSoStore();
 const ownsAlbum=albumStore===undefined;
 albumStore??=createIndexedAlbum();
 let disposed=false;
 const alive=()=>!disposed&&!signal?.aborted&&isCurrent();
 const usable=()=>alive()&&assertSoloStore(store)===true&&catalog?.rows&&persistent(store);
 const options=()=>({signal,alive});
 const root=tx=>{
  const value=sync(tx.get(KEY))??{version:1,accounts:{}};
  if(!plain(value))throw Error('invalid_so_store');
  if(!plain(value.accounts))value.accounts={};
  if(!own(value.accounts,accountId)){
   value.accounts[accountId]=empty();
   if(accountId==='solo'&&plain(value.entries))value.accounts[accountId].entries=clone(value.entries);
  }
  const state=value.accounts[accountId];
  state.evidence??={fishMaxG:{},missions:{}};state.receipts??={};state.photoClaims??={};state.toldStories??=[];
  return {value,state};
 };
 const projected=state=>({entries:Object.fromEntries(Object.entries(state.entries).filter(([id])=>own(catalog.byId,id)))});
 const dto=state=>{
  const cleaned=importSeen(projected(state),[],now());
  if(cleaned?.ok===false)throw Error(cleaned.code);
  const entries=cleaned.entries,evidence=clone(state.evidence),progress=soProgress({entries},catalog);
  return {entries,progress,rewards:soRewards(progress,{entries,evidence},catalog),toldStories:[...new Set(state.toldStories)].sort(),evidence};
 };
 const replay=receipt=>{
  const result=clone(receipt.result);
  if(result.state?.entries)result.state=dto(result.state);
  else if(result.entries)return dto(result);
  return result;
 };
 const read=()=>root(store).state;
 // G4 owns recipe transitions; these ports only project and persist G16's
 // learning entries under the caller's existing G0 transaction.
 const foodReady=q=>{
  if(q!==store||accountId!=='solo'||standaloneStores.has(store)||!usable()||sync(isCurrent())!==true)return false;
  const status=sync(store.status?.());
  return status?.persistent===true&&typeof status.key==='string'&&status.key!==KEY;
 };
 const learning=state=>{
  const view=importSeen(projected(state),[],now());
  if(view?.ok===false||validateSoResponse('state',dto(state),catalog)!==true)throw Error('invalid_recipe_state');
  for(const e of Object.values(view.entries))if(e.page==='am_thuc'){
   let missing=false,previous=0;
   if(e.state==='seen_unconfirmed'&&Object.keys(e.stamps??{}).length)throw Error('invalid_recipe_state');
   for(const stamp of FOOD_STAMPS){
    const at=e.stamps?.[stamp];
    if(at===undefined){missing=true;continue;}
    if(missing||!goodTime(at)||at<previous)throw Error('invalid_recipe_state');
    previous=at;
   }
  }
  return clone(view);
 };
 const peek=body=>{
  const receipt=read().receipts[body.requestId];
  if(!receipt)return null;
  return receipt.fingerprint===intent(body)?{ok:true,data:replay(receipt)}:failure('idempotency_conflict',409);
 };
 function atomic(body,fn,kind='state'){
  if(!usable())return unavailable();
  try{
   const result=store.tx(tx=>{
    if(!alive()||!persistent(store))throw Error('unavailable');
    const {value,state}=root(tx),fingerprint=body&&intent(body),old=body&&state.receipts[body.requestId];
    if(old)return old.fingerprint===fingerprint?{ok:true,data:replay(old)}:failure('idempotency_conflict',409);
    const change=fn(state);
    if(change?.ok===false)return change;
    const data=kind==='mission'?{state:dto(state),verdict:change.verdict}:dto(state),checked=accepted(kind,data,catalog);
    if(!checked.ok)return checked;
    if(body)state.receipts[body.requestId]={fingerprint,result:clone(data)};
    tx.set(KEY,value);
    return checked;
   });
   return alive()&&persistent(store)?result:unavailable();
  }catch{return unavailable();}
 }
 const validate=(action,body)=>{
  const v=validateSoRequest(action,body,catalog);return v===true?null:failure(v.code);
 };
 function context(shot){
  const r=catalog.pages.layout.rules.api,at=now(),pos=position?.(),h=hour?.(),w=weather?.();
  if(!goodTime(at)||!pos||![pos.x,pos.z,h,w?.precipitation].every(Number.isFinite)||h<0||h>=24||!r.weatherStates.includes(w?.state)||w.precipitation<0||w.precipitation>1)return unavailable();
  if(shot.capturedAtMs<at-r.captureMaxAgeMs||shot.capturedAtMs>at+r.captureFutureMs)return failure('invalid_request');
  if(Math.hypot(shot.camera.x-pos.x,shot.camera.z-pos.z)>r.cameraDistanceM)return failure('position_unavailable',409);
  return {ok:true,data:{hour:h,weather:{state:w.state,precipitation:w.precipitation}}};
 }
 function applyProof(state,id,proof){
  const row=catalog.byId[id];if(!row)return failure('invalid_request');
  if(row.waiting&&proof?.kind!=='legacy'||row.legacySource==='flowers'&&proof?.kind==='find'&&!resolveSoPlace(catalog,id))return failure('not_eligible',403);
  const allowed={landmarks:['proximity','legacy'],cong_trinh:['proximity','legacy'],stories:['story','legacy'],am_thuc:['find','proximity','taste','cook'],ca:['catch','legacy'],dieu:row.kind==='flight_feat'?['flight_feat','legacy']:['model','legacy'],rare:['find','legacy'],photos:['photo','legacy']};
  if(!allowed[row.page]?.includes(proof?.kind)){
   // Preserve G0's specific food proof failure.
   const checked=confirmEntry(projected(state),id,proof);
   return failure(checked?.code??'not_eligible',checked?.code?400:403);
  }
  if(proof.weightG!==undefined&&(row.page!=='ca'||proof.kind!=='catch'||!Number.isSafeInteger(proof.weightG)||proof.weightG<=0))return failure('invalid_request');
  const next=confirmEntry(projected(state),id,proof);if(next?.ok===false)return failure(next.code);
  state.entries={...state.entries,...clone(next.entries)};
  if(proof.weightG!==undefined)state.evidence.fishMaxG[id]=Math.max(state.evidence.fishMaxG[id]??0,proof.weightG);
  return {ok:true};
 }
 const decorate=(record,state)=>{
  const id=record.photo.id,claim=state.photoClaims[id];
  const mission=claim?.verdict?.pass?claim.missionId:Object.keys(state.evidence.missions).find(mid=>state.evidence.missions[mid].photoId===id)??null;
  return {...clone(record.photo),missionId:mission,frameId:mission?'tem':'polaroid'};
 };
 const api={
  mode:'solo',available:true,store,
  persistence:()=>{try{return store.status?.()??{persistent:null,provided:true};}catch{return {persistent:false};}},
  foodAdapter({proofs}={}){
   try{
    if(!foodReady(store)||!['find','taste','teacherNear'].every(name=>typeof proofs?.[name]==='function'))return ruleError('unavailable');
   }catch{return ruleError('unavailable');}
   return Object.freeze({
    read(q){
     try{if(!foodReady(q))return ruleError('unavailable');return learning(root(q).state);}catch{return ruleError('unavailable');}
    },
    write(q,next){
     try{
      if(!foodReady(q))return ruleError('unavailable');
      if(!plain(next)||Reflect.ownKeys(next).length!==1||!own(next,'entries')||!plain(next.entries))return ruleError('invalid_recipe_state');
      const {value,state}=root(q),current=learning(state),clean=importSeen(next,[],now());
      if(clean?.ok===false||intent(clean)!==intent(next))return ruleError('invalid_recipe_state');
      if(Object.keys(current.entries).some(id=>!own(next.entries,id)))return ruleError('invalid_recipe_state');
      let changed=null;
      for(const [id,e] of Object.entries(next.entries)){
       if(validateSoEntry(e)!==true||catalog.byId[id]?.page!==e.page)return ruleError('invalid_recipe_state');
       const old=current.entries[id];
       if(intent(old)===intent(e))continue;
       if(e.page!=='am_thuc'||changed!==null||e.state!=='confirmed')return ruleError('invalid_recipe_state');
       const added=FOOD_STAMPS.filter(stamp=>old?.stamps?.[stamp]===undefined&&e.stamps?.[stamp]!==undefined);
       if(added.length!==1)return ruleError('invalid_recipe_state');
       const index=FOOD_STAMPS.indexOf(added[0]),at=e.stamps[added[0]];
       if(!goodTime(at)||at>now()||FOOD_STAMPS.slice(0,index).some(stamp=>!goodTime(old?.stamps?.[stamp]))||index>0&&at<old.stamps[FOOD_STAMPS[index-1]])return ruleError('invalid_recipe_state');
       const expected=confirmEntry(current,id,{kind:['find','taste','cook'][index],stamp:added[0],atMs:at,serverConfirmed:true});
       if(expected?.ok===false||intent(expected.entries[id])!==intent(e))return ruleError('invalid_recipe_state');
       changed=id;
      }
      if(changed!==null){state.entries[changed]=clone(next.entries[changed]);sync(q.set(KEY,value));}
      if(!foodReady(q))throw Error('unavailable');
      return Object.freeze({ok:true});
     }catch{throw Object.assign(Error('unavailable'),{code:'unavailable'});}
    },
    proofs,
   });
  },
  async state(){
   if(!usable())return unavailable();
   try{return accepted('state',dto(read()),catalog);}catch{return unavailable();}
  },
  async confirm(entryId,proof){
   if(!usable())return unavailable();
   return atomic(null,state=>applyProof(state,entryId,proof));
  },
  async importLocal(marks,requestId){
   const body={action:'import',requestId,ids:marks?.ids},bad=validate('import',body);if(bad)return bad;
   return atomic(body,state=>{
    const next=importSeen(projected(state),body.ids,now());if(next?.ok===false)return failure(next.code);state.entries={...state.entries,...clone(next.entries)};
    for(const id of body.ids){
     const row=catalog.byId[id],old=marks.entries?.[id],place=resolveSoPlace(catalog,id);
     if(old&&old.state==='seen_unconfirmed')continue;
     if(row.waiting||row.legacySource==='flowers'&&!place)continue;
     if(row.page==='am_thuc'){
      if(!old||old.id!==id||validateSoEntry(old)!==true)continue;
      const current=state.entries[id];
      state.entries[id]={...clone(old),...(current?.state==='confirmed'?{confirmedAt:current.confirmedAt}:{}),stamps:{...old.stamps,...current?.stamps}};
      if(Object.keys(state.entries[id].stamps).length===0)delete state.entries[id].stamps;
     }else{
      const r=applyProof(state,id,{kind:'legacy',serverConfirmed:true,atMs:old?.confirmedAt??now()});
      if(!r.ok)return r;
     }
    }
    return {ok:true};
   });
  },
  async command(body){
   if(!usable())return unavailable();
   const bad=validate(body?.action,body);if(bad)return bad;
   try{const replay=peek(body);if(replay)return replay;}catch{return unavailable();}
   if(body.action==='mission'){
    const photo=await albumStore.get(accountId,body.photoId,options());if(!photo.ok)return photo;
    if(!alive())return unavailable();
    return atomic(body,state=>{
     const saved=photo.data,claim=state.photoClaims[body.photoId],claimIntent=intent({missionId:body.missionId,photoId:body.photoId,shot:body.shot});
     if(claim){if(claim.intent!==claimIntent)return failure('idempotency_conflict',409);return {ok:true,verdict:clone(claim.verdict)};}
     if(intent(saved.shot)!==intent(body.shot))return failure('idempotency_conflict',409);
     const r=catalog.pages.layout.rules.api,at=now();
     if(body.shot.capturedAtMs<at-r.captureMaxAgeMs||body.shot.capturedAtMs>at+r.captureFutureMs)return failure('invalid_request');
     const mission=catalog.byId[body.missionId],target=resolveSoPlace(catalog,body.missionId);
     const verdict=scoreMissionShot(mission,saved.shot,{target,hour:saved.photo.hour,precipitation:saved.photo.weather.precipitation,rules:catalog.pages.layout.rules});
     if(verdict.pass){
      const confirmed=applyProof(state,body.missionId,{kind:'photo',serverConfirmed:true,atMs:at});if(!confirmed.ok)return confirmed;
      state.evidence.missions[body.missionId]??={photoId:body.photoId,confirmedAtMs:at,hour:saved.photo.hour,weather:clone(saved.photo.weather)};
     }
     state.photoClaims[body.photoId]={intent:claimIntent,missionId:body.missionId,verdict:clone(verdict)};
     return {ok:true,verdict};
    },'mission');
   }
   return atomic(body,state=>{
    if(body.action==='import'){
     const next=importSeen(projected(state),body.ids,now());if(next?.ok===false)return failure(next.code);state.entries={...state.entries,...clone(next.entries)};return {ok:true};
    }
    const row=catalog.byId[body.entryId];
    if(body.action==='tell'){
     if(state.entries[body.entryId]?.state!=='confirmed')return failure('not_eligible',403);
     state.toldStories=state.toldStories.filter(id=>id!==body.entryId);
     if(body.enabled)state.toldStories.push(body.entryId);return {ok:true};
    }
    const p=resolveSoPlace(catalog,body.entryId),pos=position?.();
    const eligible=p&&!p.waiting&&(row.page==='landmarks'||row.page==='cong_trinh'||p.kind==='flower'||row.page==='photos'&&row.kind!=='mission'&&['checkins','photoSpots'].includes(row.legacySource));
    if(!eligible)return failure('not_eligible',403);
    if(!pos||![pos.x,pos.z].every(Number.isFinite))return failure('position_unavailable',409);
    if(Math.hypot(pos.x-p.x,pos.z-p.z)>p.visitRadiusM)return failure('not_eligible',403);
    const checkin=row.legacySource==='checkins'||row.legacySource==='photoSpots';
    if(checkin&&p.ref==='tam_bac_night'){
     const h=hour?.();if(!Number.isFinite(h))return unavailable();if(h>=6&&h<18)return failure('not_eligible',403);
    }
    return applyProof(state,row.id,{kind:p.kind==='flower'?'find':row.page==='photos'?'photo':'proximity',serverConfirmed:true,atMs:now()});
   });
  },
  async albumPost(body){
   if(!usable())return unavailable();
   const bad=validate('albumPost',body);if(bad)return bad;
   try{
    const fingerprint=await digest({action:'albumPost',...body});if(!alive())return unavailable();
    const result=await albumStore.post({accountId,requestId:body.requestId,photoId:body.photoId,fingerprint,capacity:catalog.pages.layout.rules.api.albumCapacity,...options(),makeRecord(){
     if(!usable())return unavailable();
     const ctx=context(body.shot);if(!ctx.ok)return ctx;
     return {ok:true,data:{photo:{id:body.photoId,capturedAtMs:body.shot.capturedAtMs,...ctx.data,landmarkId:body.shot.landmarkId,missionId:null,frameId:'polaroid'},shot:clone(body.shot),image:body.image,tile:body.tile}};
    }});
    return result.ok?accepted('albumPost',result.data,catalog):result;
   }catch{return unavailable();}
  },
  async albumList(){
   if(!usable())return unavailable();
   const result=await albumStore.list(accountId,options());if(!result.ok)return result;
   try{
    const state=read(),photos=result.data.map(r=>decorate(r,state)).sort((a,b)=>b.capturedAtMs-a.capturedAtMs||a.id.localeCompare(b.id));
    return accepted('albumList',{photos,capacity:catalog.pages.layout.rules.api.albumCapacity},catalog);
   }catch{return unavailable();}
  },
  async albumDelete(id,body){
   if(!usable())return unavailable();
   const bad=validate('albumDelete',body);if(bad)return bad;
   if(!uuid(id))return failure('invalid_request');
   const result=await albumStore.remove({accountId,photoId:id,requestId:body.requestId,fingerprint:intent({action:'albumDelete',photoId:id,...body}),...options()});
   return result.ok?accepted('albumDelete',result.data,catalog):result;
  },
  async albumImage(id,size='image'){
   if(!usable())return unavailable();if(!uuid(id)||!['tile','image'].includes(size))return failure('invalid_request');
   const result=albumStore.image?await albumStore.image(accountId,id,size,options()):await albumStore.get(accountId,id,options());if(!result.ok)return result;
   if(!alive())return unavailable();
   try{const raw=atob(albumStore.image?result.data:result.data[size]),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));return {ok:true,data:new Blob([bytes],{type:'image/jpeg'})};}catch{return unavailable();}
  },
  dispose(){disposed=true;if(ownsAlbum)albumStore.close?.();},
 };
 return Object.freeze(api);
}
