import {SHOP_TYPE_META} from '../shared/v2/shop_sim.js';

export const SHOP_OCCUPANCY_SCHEMA = 'shop-occupancy/1';
const MAX_ROWS=1000,MAX_BYTES=262144;
const areaOk=value=>typeof value==='string'&&/^K[1-8]$/.test(value);
const exact=(value,keys)=>value!==null&&typeof value==='object'&&
 [Object.prototype,null].includes(Object.getPrototypeOf(value))&&
 Reflect.ownKeys(value).length===keys.length&&keys.every(key=>{
  const property=Object.getOwnPropertyDescriptor(value,key);
  return property?.enumerable&&Object.hasOwn(property,'value');
 });

function publicSnapshot(dto){
 const invalid=()=>{throw Error('invalid_occupancy');};
 if(!exact(dto,['ok','schema','area','revision','rows'])||dto.ok!==true||dto.schema!==SHOP_OCCUPANCY_SCHEMA||
  !areaOk(dto.area)||typeof dto.revision!=='string'||!/^[a-f0-9]{64}$/.test(dto.revision)||
  !Array.isArray(dto.rows)||dto.rows.length>MAX_ROWS||Reflect.ownKeys(dto.rows).length!==dto.rows.length+1)invalid();
 const ids=new Set(),rows=[];
 for(const row of dto.rows){
  if(!exact(row,['id','lotId','kind','area','open','shopType','position'])||
   typeof row.id!=='string'||ids.has(row.id)||row.area!==dto.area||typeof row.open!=='boolean'||
   !(row.shopType===null||typeof row.shopType==='string'&&Object.hasOwn(SHOP_TYPE_META,row.shopType)))invalid();
  ids.add(row.id);
  if(row.kind==='cart'){
   if(!/^cart_[a-f0-9]{16}$/.test(row.id)||row.lotId!==null||row.position===null)invalid();
  }else if(row.kind==='front'||row.kind==='stall'){
   const match=/^lot\.(k[1-8])\./.exec(row.id);
   if(!match||row.lotId!==row.id||match[1].toUpperCase()!==row.area)invalid();
  }else invalid();
  let position=null;
  if(row.position!==null){
   if(!exact(row.position,['x','z'])||!Number.isFinite(row.position.x)||!Number.isFinite(row.position.z))invalid();
   position=Object.freeze({x:row.position.x,z:row.position.z});
  }
  rows.push(Object.freeze({id:row.id,lotId:row.lotId,kind:row.kind,area:row.area,
   open:row.open,shopType:row.shopType,position}));
 }
 const wire=JSON.stringify(dto);
 if(wire.length>MAX_BYTES||new TextEncoder().encode(wire).byteLength>MAX_BYTES)invalid();
 return Object.freeze({ok:true,schema:SHOP_OCCUPANCY_SCHEMA,area:dto.area,revision:dto.revision,rows:Object.freeze(rows)});
}

/** Read-only I1 consumer. current() is the owning I1 session's boolean guard.
 * No cadence or push binding is owned here; callers explicitly refresh/invalidate.
 */
export function createShopOccupancyReader({request,current,signal}={}){
 if(typeof request!=='function'||typeof current!=='function')throw new TypeError('occupancy ports required');
 let state=Object.freeze({data:null,stale:true,error:null,connected:true});
 let disposed=false,generation=0,flight=null,invalidated=false;
 const listeners=new Set(),cancelled=Symbol('cancelled');
 function publish(next){
  if(Object.keys(state).every(key=>state[key]===next[key]))return;
  state=Object.freeze(next);
  const accepted=state;
  for(const fn of [...listeners]){
   if(!disposed&&!active())break;
   if(state!==accepted)break;
   if(listeners.has(fn)){try{fn(accepted);}catch{/* A view cannot break the reader. */}}
  }
 }
 function abortRead(){
  const old=flight;flight=null;invalidated=false;generation++;
  if(old){old.controller.abort();old.cancel();}
 }
 function dispose(){
  if(disposed)return;
  disposed=true;abortRead();signal?.removeEventListener('abort',dispose);
  publish({data:null,stale:true,error:null,connected:false});listeners.clear();
 }
 function active(){
  if(disposed)return false;
  let valid=false;try{valid=current()===true;}catch{/* A lost session fails closed. */}
  if(!valid)dispose();
  return valid&&!disposed;
 }
 function snapshot(){active();return state;}
 const usable=op=>active()&&state.connected&&flight===op&&op.generation===generation&&!op.controller.signal.aborted;
 function refresh(){
  if(!active()||!state.connected)return Promise.resolve(state);
  if(flight)return flight.promise;
  const op={generation,controller:new AbortController(),started:false};flight=op;
  const abort=new Promise(resolve=>{op.cancel=()=>resolve(cancelled);});
  const work=Promise.resolve().then(()=>{
   if(!usable(op))return cancelled;
   op.started=true;
   return request({method:'GET',path:'/v1/shop4/occupancy',signal:op.controller.signal});
  });
  op.promise=Promise.race([work,abort]).then(reply=>{
   if(reply===cancelled||!usable(op))return;
   if(reply?.error==='account_changed'){dispose();return;}
   if(reply?.ok!==true||reply.status!==200||reply.error!=null){
    publish({data:state.data,stale:true,error:typeof reply?.error==='string'?reply.error.slice(0,80):'request_failed',connected:true});return;
   }
   let data;
   try{data=publicSnapshot(reply.data);}catch{
    publish({data:state.data,stale:true,error:'invalid_occupancy',connected:true});return;
   }
   if(!usable(op))return;
   if(state.data&&JSON.stringify(state.data)===JSON.stringify(data))data=state.data;
   publish({data,stale:false,error:null,connected:true});
  },()=>{
   if(usable(op))publish({data:state.data,stale:true,error:'network',connected:true});
  }).then(()=>{
   if(flight===op){
    flight=null;
    const again=invalidated;invalidated=false;
    if(again&&active()&&state.connected)return refresh();
   }
   return state;
  });
  publish({data:state.data,stale:true,error:null,connected:true});
  return op.promise;
 }
 function invalidate(){
  if(!active())return Promise.resolve(state);
  if(flight&&!flight.started)return flight.promise;
  generation++;
  publish({data:state.data,stale:true,error:null,connected:state.connected});
  if(flight){invalidated=true;return flight.promise;}
  return refresh();
 }
 function setConnected(value){
  if(!active()||state.connected===(value===true))return Promise.resolve(state);
  abortRead();
  publish({data:null,stale:true,error:null,connected:value===true});
  return value===true?refresh():Promise.resolve(state);
 }
 function subscribe(fn){
  if(typeof fn!=='function')throw new TypeError('occupancy subscriber required');
  if(!active())return ()=>{};
  listeners.add(fn);let subscribed=true;
  return ()=>{if(subscribed){subscribed=false;listeners.delete(fn);}};
 }
 signal?.addEventListener('abort',dispose,{once:true});
 if(signal?.aborted)dispose();
 return Object.freeze({refresh,invalidate,setConnected,snapshot,subscribe,dispose});
}
