// Best-effort persistent cache. No browser access until openKitCache is called.
import { KIT_RUNTIME } from './render_consts.js';
export const KIT_CACHE_DB = 'hp3d-kitcache';
export const KIT_CACHE_VERSION = 2;
const bytesOf=value=>{const seen=new Set();function scan(v){if(!v||typeof v!=='object'||seen.has(v))return 0;seen.add(v);if(ArrayBuffer.isView(v))return v.byteLength;if(v instanceof ArrayBuffer)return v.byteLength;return Object.values(v).reduce((n,x)=>n+scan(x),0);}return scan(value);};
export function kitCacheKey({plan,kits,materials,cards,code,profile,lod,cell,hour=null}={}){
 return JSON.stringify([plan,kits,materials,cards,code,profile,lod,cell,lod<2?hour:null]);
}
function bounded(action,ms){return new Promise((resolve,reject)=>{let timer;try{timer=setTimeout(()=>reject(Error('kit cache timeout')),ms);Promise.resolve(action()).then(resolve,reject).finally(()=>clearTimeout(timer));}catch(e){clearTimeout(timer);reject(e);}});}
function request(req){return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||Error('kit cache request'));req.onblocked=()=>reject(Error('kit cache blocked'));});}
export async function openKitCache(signature,indexedDB=globalThis.indexedDB,{profile='T1',capBytes=KIT_RUNTIME.cacheMiB[profile]*1048576,timeoutMs=KIT_RUNTIME.cacheTimeoutMs,now=()=>performance.now(),observe}={}){
 const stats={hits:0,misses:0,bytes:0,errors:0},rows=new Map();let db,disabled=false,closed=false,touchClock=0,activeTransaction;
 let queue=Promise.resolve();
 const enqueue=fn=>{const result=queue.then(fn);queue=result.then(()=>{},()=>{});return result;};
 const unavailable=()=>disabled||closed;
 const touch=()=>touchClock=Math.max(Date.now(),touchClock+1);
 const failure=e=>{if(disabled)return;stats.errors++;stats.error=String(e?.message||e);disabled=true;rows.clear();stats.bytes=0;try{activeTransaction?.abort();}catch{}try{db?.close();}catch{}};
 const timed=async(op,fn)=>{
  const start=now();observe?.({op,phase:'start',at:start});
  try{const value=await bounded(fn,timeoutMs),at=now();observe?.({op,phase:'end',at,start,ms:at-start});return value;}
  catch(error){const at=now();observe?.({op,phase:'error',at,start,ms:at-start,error:String(error?.message||error)});throw error;}
 };
 const call=async(op,fn)=>{if(unavailable())throw Error(stats.error||'kit cache unavailable');return timed(op,fn);};
 function transaction(names,mode,run){return new Promise((resolve,reject)=>{let tx,value;
  const finish=(fn,result)=>{if(activeTransaction===tx)activeTransaction=null;fn(result);};
  try{tx=db.transaction(names,mode);activeTransaction=tx;
   tx.oncomplete=()=>finish(resolve,value);tx.onerror=()=>finish(reject,tx.error||Error('kit cache transaction'));tx.onabort=()=>finish(reject,tx.error||Error('kit cache abort'));
   value=run(...names.map(name=>tx.objectStore(name)));value?.catch?.(reject);
  }catch(e){try{tx?.abort();}catch{}finish(reject,e);}
 });}
 const erase=key=>transaction(['geometry','meta'],'readwrite',(store,meta)=>{store.delete(key);meta.delete(key);});
 // Key cursors never clone packets. Sweep unindexed leftovers in the same
 // transaction as the next admission, including entries never read by get().
 const pruneOrphans=(store,key)=>new Promise((resolve,reject)=>{
  const cursor=store.openKeyCursor();cursor.onerror=()=>reject(cursor.error);cursor.onsuccess=()=>{try{
   const c=cursor.result;if(!c){resolve();return;}
   if(c.key!==key&&!rows.has(c.key))store.delete(c.key);c.continue();
  }catch(error){reject(error);}};
 });
 try{
  if(!indexedDB)throw Error('IndexedDB unavailable');
  db=await timed('open',()=>{const req=indexedDB.open(KIT_CACHE_DB,KIT_CACHE_VERSION);req.onupgradeneeded=event=>{try{
   // The cache is disposable: discard v1 packets once, without reading them.
   for(const name of ['geometry','meta']){
    if(event?.oldVersion===1&&req.result.objectStoreNames.contains(name))req.result.deleteObjectStore(name);
    if(!req.result.objectStoreNames.contains(name))req.result.createObjectStore(name);
   }
  }catch(e){failure(e);}};return new Promise((resolve,reject)=>{
   req.onsuccess=()=>{if(disabled){req.result.close();return;}resolve(req.result);};
   req.onerror=()=>reject(req.error||Error('kit cache open'));
   req.onblocked=()=>reject(Error('kit cache blocked'));
  });});
  db.onversionchange=()=>{failure(Error('kit cache version changed'));};
  const index=new Map();let indexBytes=0,indexClock=0;
  await call('index',()=>transaction(['meta'],'readonly',store=>new Promise((resolve,reject)=>{
   if(!store.openCursor){resolve();return;}
   const cursor=store.openCursor();cursor.onerror=()=>reject(cursor.error);cursor.onsuccess=()=>{try{
   if(disabled)return;
   const c=cursor.result;if(!c){resolve();return;}
   const row=c.value;
   if(!row||!Number.isSafeInteger(row.bytes)||row.bytes<0||!Number.isFinite(row.used)||typeof row.signature!=='string')throw Error('Invalid kit cache metadata');
   index.set(c.key,{bytes:row.bytes,used:row.used,signature:row.signature});indexBytes+=row.bytes;indexClock=Math.max(indexClock,row.used);c.continue();
  }catch(error){reject(error);}};})));
  if(!unavailable()){for(const [key,row]of index)rows.set(key,row);stats.bytes=indexBytes;touchClock=indexClock;}
 }catch(e){failure(e);}
 return {stats,
  async get(key){return enqueue(async()=>{if(unavailable()){stats.misses++;return null;}try{const row=rows.get(key),stored=await call('get',()=>row?.signature===signature?transaction(['geometry'],'readonly',store=>request(store.get(key))):null);if(unavailable()){stats.misses++;return null;}if(!row||row.signature!==signature||!stored){
   if(row?.signature===signature&&!stored){await call('remove',()=>erase(key));if(!unavailable()){stats.bytes-=row.bytes;rows.delete(key);}}
   stats.misses++;observe?.({op:'get',phase:'miss',at:now(),key,signature,storedSignature:row?.signature??null});return null;
  }const used=touch();
   // Persist the touch before returning, so the next session evicts the true LRU.
   await call('touch',()=>transaction(['meta'],'readwrite',meta=>meta.put({...row,used},key)));
   if(unavailable()){stats.misses++;return null;}stats.hits++;rows.set(key,{bytes:row.bytes,used,signature});return stored.packet;}catch(e){if(!closed)failure(e);stats.misses++;return null;}});},
  async put(key,packet){return enqueue(async()=>{if(unavailable())return false;const bytes=bytesOf(packet);if(bytes>capBytes)return false;try{const used=touch(),old=rows.get(key)?.bytes||0,remove=[];let total=stats.bytes-old+bytes;for(const [id,row]of [...rows].sort((a,b)=>a[1].used-b[1].used)){if(total<=capBytes)break;if(id===key)continue;remove.push(id);total-=row.bytes;}
    await call('put',()=>transaction(['geometry','meta'],'readwrite',(store,meta)=>{
     for(const id of remove){store.delete(id);meta.delete(id);}store.put({packet},key);meta.put({signature,bytes,used},key);return pruneOrphans(store,key);
    }));
    if(unavailable())return false;
    const evicted=remove.map(id=>({key:id,bytes:rows.get(id)?.bytes}));
    for(const id of remove)rows.delete(id);rows.set(key,{bytes,used,signature});stats.bytes=total;
    observe?.({op:'put',phase:'stored',at:now(),key,bytes,capBytes,evicted});return true;
   }catch(e){if(!closed)failure(e);return false;}});},
  async remove(key){return enqueue(async()=>{if(unavailable())return false;try{await call('remove',()=>erase(key));if(unavailable())return false;stats.bytes-=rows.get(key)?.bytes||0;rows.delete(key);return true;}catch(e){if(!closed)failure(e);return false;}});},
  close(){if(closed)return;closed=true;if(!disabled)try{db?.close();}catch{}}
 };
}

// Keep IDB requests and their unchanged deadlines on the geometry worker's
// event loop. A world render must not race an already completed IDB callback.
export async function openWorkerKitCache(send,signature,{profile='T1',observe,timeOrigin=performance.timeOrigin}={}){
 const stats={hits:0,misses:0,bytes:0,errors:0};let disabled=false;
 const call=async(op,args={})=>{
  try{
   const reply=await send({op:'cache:'+op,...args});
   Object.assign(stats,reply.cache.stats);
   for(const event of reply.cache.events)observe?.(event);
   return reply.value;
  }catch(error){disabled=true;stats.errors++;if(op==='get')stats.misses++;stats.error=String(error?.message||error);return op==='get'?null:false;}
 };
 await call('open',{signature,profile,timeOrigin});
 return {stats,
  async get(key){if(disabled){stats.misses++;return null;}return call('get',{key});},
  async put(key,packet){return disabled?false:call('put',{key,packet});},
  async remove(key){return disabled?false:call('remove',{key});},
  close(){if(!disabled){disabled=true;return call('close');}}
 };
}
