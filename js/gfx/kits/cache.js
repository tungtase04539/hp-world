// Best-effort persistent cache. No browser access until openKitCache is called.
import { KIT_RUNTIME } from './render_consts.js';
export const KIT_CACHE_DB = 'hp3d-kitcache';
export const KIT_CACHE_VERSION = 1;
const bytesOf=value=>{const seen=new Set();function scan(v){if(!v||typeof v!=='object'||seen.has(v))return 0;seen.add(v);if(ArrayBuffer.isView(v))return v.byteLength;if(v instanceof ArrayBuffer)return v.byteLength;return Object.values(v).reduce((n,x)=>n+scan(x),0);}return scan(value);};
export function kitCacheKey({plan,kits,materials,cards,code,profile,lod,cell,hour=null}={}){
 return JSON.stringify([plan,kits,materials,cards,code,profile,lod,cell,lod<2?hour:null]);
}
function bounded(action,ms){return new Promise((resolve,reject)=>{let timer;try{timer=setTimeout(()=>reject(Error('kit cache timeout')),ms);Promise.resolve(action()).then(resolve,reject).finally(()=>clearTimeout(timer));}catch(e){clearTimeout(timer);reject(e);}});}
function request(req){return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||Error('kit cache request'));req.onblocked=()=>reject(Error('kit cache blocked'));});}
export async function openKitCache(signature,indexedDB=globalThis.indexedDB,{profile='T1',capBytes=KIT_RUNTIME.cacheMiB[profile]*1048576,timeoutMs=KIT_RUNTIME.cacheTimeoutMs,clock=()=>performance.now(),diagnostics=false}={}){
 const stats={hits:0,misses:0,bytes:0,errors:0},rows=new Map();let db,disabled=false,touchClock=0;
 const touch=()=>touchClock=Math.max(Date.now(),touchClock+1);
 const failure=e=>{stats.errors++;stats.error=String(e?.message||e);if(!disabled)console.warn('[gfx/kits] cache disabled: '+stats.error);disabled=true;try{db?.close();}catch{}};
 // Sample only while an operation owns a deadline. A blocked main thread also
 // delays IDB success callbacks; keep that gap beside the operation's clock.
 const timed=async(op,action)=>{
  if(!diagnostics)return bounded(action,timeoutMs);
  const row={op,start:clock(),end:null,elapsedMs:null,maxGapMs:0,status:'running'};
  stats.trace??=[];stats.trace.push(row);if(stats.trace.length>128)stats.trace.shift();
  let previous=row.start;
  const gap=()=>{const now=clock();row.maxGapMs=Math.max(row.maxGapMs,now-previous);previous=now;};
  const monitor=setInterval(gap,50);
  try{const value=await bounded(action,timeoutMs);row.status='ok';return value;}
  catch(error){row.status=String(error?.message||error);if(row.status==='kit cache timeout')stats.lastTimeout=row;throw error;}
  finally{gap();clearInterval(monitor);row.end=clock();row.elapsedMs=row.end-row.start;stats.longestGapMs=Math.max(stats.longestGapMs||0,row.maxGapMs);}
 };
 const call=async(op,fn)=>{if(disabled)throw Error(stats.error||'kit cache unavailable');return timed(op,fn);};
 function transaction(mode,run){return new Promise((resolve,reject)=>{let tx;try{tx=db.transaction('geometry',mode);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error||Error('kit cache transaction'));tx.onabort=()=>reject(tx.error||Error('kit cache abort'));run(tx.objectStore('geometry'));}catch(e){reject(e);}});}
 try{
  if(!indexedDB)throw Error('IndexedDB unavailable');
  db=await timed('open',()=>{const req=indexedDB.open(KIT_CACHE_DB,KIT_CACHE_VERSION);req.onupgradeneeded=()=>{try{if(!req.result.objectStoreNames.contains('geometry'))req.result.createObjectStore('geometry');}catch(e){failure(e);}};return new Promise((resolve,reject)=>{
   req.onsuccess=()=>{if(disabled){req.result.close();return;}resolve(req.result);};
   req.onerror=()=>reject(req.error||Error('kit cache open'));
   req.onblocked=()=>reject(Error('kit cache blocked'));
  });});
  db.onversionchange=()=>{failure(Error('kit cache version changed'));};
  await call('scan',()=>new Promise((resolve,reject)=>{const tx=db.transaction('geometry','readonly'),store=tx.objectStore('geometry');if(!store.openCursor){resolve();return;}const cursor=store.openCursor();cursor.onerror=()=>reject(cursor.error);cursor.onsuccess=()=>{const c=cursor.result;if(!c){resolve();return;}rows.set(c.key,{bytes:c.value.bytes,used:c.value.used,signature:c.value.signature});stats.bytes+=c.value.bytes||0;touchClock=Math.max(touchClock,c.value.used||0);c.continue();};}));
 }catch(e){failure(e);}
 return {stats,
  async get(key){if(disabled){stats.misses++;return null;}try{const row=await call('get',()=>request(db.transaction('geometry','readonly').objectStore('geometry').get(key)));if(!row||row.signature!==signature){stats.misses++;return null;}const used=touch();
   // Persist the touch before returning, so the next session evicts the true LRU.
   await call('touch',()=>transaction('readwrite',store=>store.put({...row,used},key)));
   stats.hits++;rows.set(key,{bytes:row.bytes,used,signature});return row.packet;}catch(e){failure(e);stats.misses++;return null;}},
  async put(key,packet){if(disabled)return false;const bytes=bytesOf(packet);if(bytes>capBytes)return false;try{const used=touch(),old=rows.get(key)?.bytes||0,remove=[];let total=stats.bytes-old+bytes;for(const [id,row]of [...rows].sort((a,b)=>a[1].used-b[1].used)){if(total<=capBytes)break;if(id===key)continue;remove.push(id);total-=row.bytes;}
    await call('put',()=>transaction('readwrite',store=>{for(const id of remove)store.delete(id);store.put({signature,packet,bytes,used},key);}));for(const id of remove)rows.delete(id);rows.set(key,{bytes,used,signature});stats.bytes=total;return true;
   }catch(e){failure(e);return false;}},
  async remove(key){if(disabled)return false;try{await call('remove',()=>transaction('readwrite',store=>store.delete(key)));stats.bytes-=rows.get(key)?.bytes||0;rows.delete(key);return true;}catch(e){failure(e);return false;}},
  close(){try{db?.close();}catch{}}
 };
}
