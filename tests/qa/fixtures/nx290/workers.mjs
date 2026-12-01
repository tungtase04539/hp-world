import threads,{MessageChannel} from 'node:worker_threads';

export const events=[],records=[],active=new Set();
let modes=[],onStart;
const waiters=new Set();
export function event(kind,details={}){
 events.push({index:events.length,kind,...details});
 for(const check of [...waiters])check();
}
export function configure(next=[],hook){modes=[...next];onStart=hook;}
export function waitFor(kind,count=1){
 return new Promise(resolve=>{
  const check=()=>{const rows=events.filter(e=>e.kind===kind);if(rows.length>=count){waiters.delete(check);resolve(rows);}};
  waiters.add(check);check();
 });
}
export function release(record,command='run'){record.port.postMessage(command);}
export function listenerLeaks(){
 return records.flatMap(r=>['message','error','exit'].flatMap(name=>
  r.worker.listeners(name).filter(fn=>!r.baseline[name].includes(fn)&&fn!==r.observers[name]).map(()=>({id:r.id,name}))));
}

class ObservedWorker extends threads.Worker{
 constructor(url,options){
  const mode=modes.shift()||'real',id=records.length+1;
  event('construct',{id,mode});
  if(mode==='constructor-error')throw Error('NX290 controlled constructor error');
  const channel=mode==='real'?null:new MessageChannel();
  super(mode==='real'?url:new URL('./control_worker.mjs',import.meta.url),channel?{
   ...options,workerData:{...options.workerData,nx290Mode:mode,nx290Port:channel.port2},transferList:[channel.port2],
  }:options);
  const baseline=Object.fromEntries(['message','error','exit'].map(name=>[name,this.listeners(name)]));
  const record={id,mode,worker:this,port:channel?.port1,baseline,observers:{}};
  records.push(record);active.add(record);
  event('start',{id,mode,rows:options.workerData.buildings.length,url:String(url)});
  for(const name of ['message','error','exit']){
   const observer=value=>{
    if(name==='exit'){active.delete(record);record.port?.close();}
    event(name,{id,...(name==='exit'?{code:value}:name==='error'?{message:value.message}:{rows:Array.isArray(value)?value.length:null})});
   };
   record.observers[name]=observer;this.on(name,observer);
  }
  record.port?.on('message',kind=>event(kind,{id}));
  onStart?.(record);
 }
 terminate(){
  const record=records.find(r=>r.worker===this);event('terminate',{id:record.id});
  // An event-loop barrier proves callers await the returned termination promise,
  // even when the underlying exit event has already been delivered.
  return super.terminate().then(code=>new Promise(resolve=>setImmediate(()=>{
   event('terminated',{id:record.id,code});resolve(code);
  })));
 }
}
export let Worker=ObservedWorker;
export async function cleanup(){await Promise.all([...active].map(r=>r.worker.terminate()));}
