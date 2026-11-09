import {localMarksToIds} from '../shared/v2/so16/legacy.js';
import {validateSoEntry} from '../shared/v2/so.js';
import {intent,requestId,unavailable} from './so_http.js';

export const SO_KEY='hp3d.v2.so.v1';
export const IMPORT_KEY='hp3d.v2.so.imported.v1';
const keys=['hp3d.progress.v1','hp3d.life2.solo.v1','hp3d.tour.stamps.solo.v1',SO_KEY];
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
function soloEntries(value,accountId){
 // Read only Sổ's logical document, never a G20 root/wallet document.
 return value?.accounts?.[accountId]??value;
}
function mergeEntry(a,b){
 if(!a)return structuredClone(b);
 if(a.state==='seen_unconfirmed'&&b.state==='confirmed')return structuredClone(b);
 const out=structuredClone(a);
 if(a.page==='am_thuc'&&a.state==='confirmed'){
  // Shared stamps win. An older source can only extend their ordered prefix;
  // a later shared find must never acquire an older taste/cook timestamp.
  const stamps={...a.stamps};let previous=0;
  for(const key of ['tim','nem','hoc']){
   const at=stamps[key]??b.stamps?.[key];
   if(!Number.isSafeInteger(at)||at<previous)break;
   stamps[key]=at;previous=at;
  }
  if(Object.keys(stamps).length)out.stamps=stamps;
 }
 return out;
}
function orderedFood(entry){
 if(entry.page!=='am_thuc')return true;
 const stamps=entry.stamps??{};let missing=false,previous=0;
 if(entry.state==='seen_unconfirmed'&&Object.keys(stamps).length)return false;
 for(const key of ['tim','nem','hoc']){
  const at=stamps[key];if(at===undefined){missing=true;continue;}
  if(missing||!Number.isSafeInteger(at)||at<previous)return false;previous=at;
 }
 return true;
}
export function readSoMarks({storage,store,catalog,accountId='solo'}={}){
 const ids=new Set(),entries={},unmapped=[];
 const add=(key,value)=>{
  let projected=value;
  if(key===SO_KEY){
   projected=soloEntries(value,accountId);
   if(plain(projected?.entries)){
    const clean={};
    for(const [id,e]of Object.entries(projected.entries)){
     if(Object.hasOwn(catalog.byId,id)&&catalog.byId[id].page===e?.page&&id===e?.id&&validateSoEntry(e)===true&&orderedFood(e))clean[id]=e;
     else{
      unmapped.push({source:key,key:id,reason:'invalid_entry_or_food_order'});
      // Known malformed food marks remain seen, never a recipe entitlement.
      if(catalog.byId[id]?.page==='am_thuc')ids.add(id);
     }
    }
    projected={entries:clean};
   }
  }
  if(key==='hp3d.life2.solo.v1'&&plain(value))projected={...(value.stamps===undefined?{}:{stamps:value.stamps}),...(value.items===undefined?{}:{items:value.items})};
  if(key==='hp3d.progress.v1'&&plain(value))projected=Object.fromEntries(['discovered','titles','photoSpots','flowerIdx','flowers'].filter(k=>Object.hasOwn(value,k)).map(k=>[k,value[k]]));
  if(projected===undefined||projected===null)return;
  const mapped=localMarksToIds({[key]:projected},catalog);
  if(mapped?.ok===false){unmapped.push({source:key,key:'malformed'});return;}
  for(const id of mapped.ids)ids.add(id);unmapped.push(...mapped.unmapped);
  if(key===SO_KEY)for(const [id,e]of Object.entries(projected.entries??{})){
   if(Object.hasOwn(catalog.byId,id)&&id===e?.id&&validateSoEntry(e)===true&&orderedFood(e))entries[id]=mergeEntry(entries[id],e);
  }
 };
 // Prefer the supplied SoloStore logical entry, then merge older standalone data.
 try{add(SO_KEY,store?.get(SO_KEY));}catch{unmapped.push({source:SO_KEY,key:'store_unavailable'});}
 for(const key of keys)try{
  const raw=storage?.getItem(key);if(raw!==null&&raw!==undefined)add(key,JSON.parse(raw));
 }catch{unmapped.push({source:key,key:'malformed_or_unavailable'});}
 return {ids:[...ids].sort(),entries,unmapped};
}
async function contentHash(marks,catalog){
 const text=intent({marks:{ids:marks.ids,entries:marks.entries},catalog:catalog.rows.map(r=>[r.id,r.progressKey,r.countsTowardProgress,r.waiting]),places:catalog.places,rules:catalog.pages.layout.rules});
 const digest=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
}
/** Failed/transient/old-account imports leave the source and marker untouched. */
export async function importSoMarks({storage,store,catalog,api,accountId,online,isCurrent=()=>true}={}){
 if(!isCurrent()||!accountId||!api)return unavailable();
 const marks=readSoMarks({storage,store,catalog,accountId:online?'solo':accountId});let hash,marker={accounts:{}};
 try{
  hash=await contentHash(marks,catalog);
  const raw=storage?.getItem(IMPORT_KEY);if(raw){const value=JSON.parse(raw);if(plain(value?.accounts))marker=value;}
 }catch{return {...unavailable(),unmapped:marks.unmapped};}
 if(!isCurrent())return unavailable();
 if(Object.hasOwn(marker.accounts,accountId)&&marker.accounts[accountId]===hash)return {ok:true,skipped:true,unmapped:marks.unmapped};
 let result;
 try{
  // Hashing yields to the host. Re-read the shared logical document directly
  // before the solo backend's synchronous commit, retaining newer shared data.
  const latest=online?marks:readSoMarks({storage,store,catalog,accountId});
  result=online?await api.command({action:'import',requestId:requestId(),ids:marks.ids}):
   await api.importLocal(latest,requestId());
 }catch{return unavailable();}
 if(!result?.ok||!isCurrent())return !isCurrent()?unavailable():result;
 try{
  // Merge latest marker, so another account's concurrent completion is retained.
  const latest=JSON.parse(storage?.getItem(IMPORT_KEY)||'null');
  const accounts=plain(latest?.accounts)?latest.accounts:{};
  storage.setItem(IMPORT_KEY,JSON.stringify({accounts:{...accounts,[accountId]:hash}}));
 }catch{return {...unavailable(),imported:true,unmapped:marks.unmapped};}
 return {...result,unmapped:marks.unmapped};
}
