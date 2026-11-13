import {buildSoCatalog} from '../shared/v2/so16/catalog.js';
import {validateSoRequest,validateSoResponse} from '../shared/v2/so16/api.js';

export const unavailable=()=>({ok:false,error:'unavailable',status:503});
export const failure=(error,status=400)=>({ok:false,error,status});
export function canonical(value){
 if(Array.isArray(value))return value.map(canonical);
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
 return value;
}
export const intent=value=>JSON.stringify(canonical(value));
export const requestId=()=>globalThis.crypto.randomUUID();

// Late port replies retain only this detachable relay, not the completed call.
function observeRequest(result,relay){
 Promise.resolve(result).then(value=>relay.settle?.(value),()=>relay.settle?.(unavailable()));
}

/** Only an authorized host port owns HTTP/authentication. No token storage or
 * credential discovery, and no default fetch to an online endpoint.
 * port.request({method,path,body?,binary,signal,expectedIdentity}) returns the
 * router DTO adapted once to {ok,data}/{ok,error,status}; binary data is Blob.
 */
export function createSoHttp({port,identity,catalog,signal}={}){
 let disposed=false;const controller=new AbortController(),abort=()=>controller.abort();
 if(signal?.aborted)controller.abort();else signal?.addEventListener('abort',abort,{once:true});
 const owner=identity?.();
 const current=()=>!disposed&&!controller.signal.aborted&&owner!=null&&identity?.()===owner;
 async function call(method,path,body,kind,action,binary=false){
  if(!current()||typeof port?.request!=='function')return unavailable();
  if(action){const valid=validateSoRequest(action,body,catalog);if(valid!==true)return failure(valid.code);}
  const relay={settle:null},pending=new Promise(resolve=>{relay.settle=resolve;});
  const onAbort=()=>relay.settle?.(unavailable());
  controller.signal.addEventListener('abort',onAbort,{once:true});
  try{
   if(!current())return unavailable();
   observeRequest(port.request({method,path,...(body===undefined?{}:{body}),binary,signal:controller.signal,expectedIdentity:owner}),relay);
   const result=await pending;
   if(!current())return unavailable();
   if(result?.ok!==true)return failure(typeof result?.error==='string'?result.error:'unavailable',Number.isInteger(result?.status)?result.status:503);
   if(binary){
    if(!(result.data instanceof Blob)&&!(result.data instanceof Uint8Array)&&!(result.data instanceof ArrayBuffer))return unavailable();
    return {ok:true,data:result.data};
   }
   const valid=validateSoResponse(kind,result.data,catalog);
   return valid===true?{ok:true,data:result.data}:failure(valid.code,503);
  }catch{return unavailable();}
  finally{relay.settle=null;controller.signal.removeEventListener('abort',onAbort);}
 }
 const validPhoto=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
 return Object.freeze({
  mode:'online',available:typeof port?.request==='function',
  state:()=>call('GET','/v1/so',undefined,'state'),
  command:body=>{if(!current()||typeof port?.request!=='function')return Promise.resolve(unavailable());const valid=validateSoRequest(body?.action,body,catalog);return valid===true?call('POST','/v1/so',body,body.action==='mission'?'mission':'state',body.action):Promise.resolve(failure(valid.code));},
  albumList:()=>call('GET','/v1/so/album',undefined,'albumList'),
  albumPost:body=>call('POST','/v1/so/album',body,'albumPost','albumPost'),
  albumDelete:(id,body)=>validPhoto(id)?call('DELETE','/v1/so/album/'+id,body,'albumDelete','albumDelete'):Promise.resolve(failure('invalid_request')),
  albumImage:(id,size='image')=>validPhoto(id)&&['tile','image'].includes(size)?call('GET','/v1/so/album/'+id+'?size='+size,undefined,null,null,true):Promise.resolve(failure('invalid_request')),
  dispose(){if(disposed)return;disposed=true;signal?.removeEventListener('abort',abort);controller.abort();},
 });
}

/** Parsed-data composition is exactly CONTRACT r3. G13 prose stays lazy. */
export async function loadSoContent({fetchJson,signal,variant}={}){
 const get=fetchJson??(async path=>{
  const response=await fetch(new URL('../../'+path,import.meta.url),{signal,cache:'no-cache'});
  if(!response.ok)throw Error('content_unavailable');
  return response.json();
 });
 const names=['rows','overlay','missions_src','kites_extra','art','layout','frames','rewards','titles','flowers'];
 const [index,values]=await Promise.all([get('content/v2/so_index.json'),Promise.all(names.map(n=>get('content/v2/so16/'+n+'.json')))]);
 const data=Object.fromEntries(names.map((n,i)=>[n,values[i]])),rows16=structuredClone(data.rows);
 if(data.flowers?.format==='so16.flowers/1')for(const spot of data.flowers.spots??[]){
  if(!/^so\.rare\.flower_[0-9]$/.test(spot.id)||![spot.x,spot.y,spot.z].every(Number.isFinite)||spot.visitRadiusM!==6||!spot.src?.center?.startsWith('measured:'))continue;
  rows16.places[spot.id]={...structuredClone(spot),kind:'flower',ref:spot.id.split('_').at(-1),subjectRadiusM:spot.subjectRadiusM??1,zone:spot.zone??null,waiting:false};
 }
 let inputs={index,rows16,overlay:data.overlay,missions:data.missions_src,kites:data.kites_extra,art:{...data.art,layout:data.layout,frames:data.frames,rewards:data.rewards}};
 if(variant==='doson'){
  const [{applySoDoson},projection]=await Promise.all([import('../shared/v2/so16/doson_variant.js'),get('content/v2/so16/doson_variant.json')]);
  inputs=applySoDoson(inputs,projection);if(inputs?.ok===false)throw Error(inputs.code);
 }
 const catalog=buildSoCatalog(inputs);
 if(catalog?.ok===false)throw Error(catalog.code);
 const labels=Object.fromEntries(catalog.rows.map(row=>[row.id,row.title??data.art.sites?.sites?.[row.art.site]?.name??(row.legacySource==='flowers'?{vi:'Hoa phượng '+(Number(row.legacyId)+1),en:'Flamboyant flower '+(Number(row.legacyId)+1)}:row.legacySource==='titles'?{vi:'Danh hiệu cũ '+row.legacyId.replace('d4_title_',''),en:'Legacy title '+row.legacyId.replace('d4_title_','')}:null)]));
 const books=new Map(),titles=Object.fromEntries((data.titles.rows??[]).map(r=>[r.id,r]));
 return Object.freeze({catalog,titles,labels,async authored(row){
  if(!row?.contentRef)return null;
  const {file,entryId}=row.contentRef;
  if(!/^content\/v2\/so\/[a-z_]+\.json$/.test(file))return null;
  if(!books.has(file))books.set(file,Promise.resolve(get(file)).catch(error=>{books.delete(file);throw error;}));
  return (await books.get(file)).entries?.find(e=>e.id===entryId)??null;
 }});
}
