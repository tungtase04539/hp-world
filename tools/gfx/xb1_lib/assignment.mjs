// Node-only street sharding; runtime signature.js stays usable in browsers.
import {Worker} from 'node:worker_threads';
import {hash32} from '../../../js/gfx/kits/variant.js';
import {finishAssignment} from '../../../js/gfx/kits/signature.js';
function validAssignmentResult(result,shard){
 if(!Array.isArray(result)||result.length!==shard.length)return false;
 for(let i=0;i<shard.length;i++){
  const row=result[i],b=shard[i].b;
  if(!row||Array.isArray(row)||row.family!==b.type.family||row.kit!==b.type.kit||typeof row.forced!=='boolean'||!Number.isFinite(row.dist))return false;
  if(b.type.kitted){if(!(Number.isSafeInteger(row.k)||row.k==='x')||typeof row.sig!=='string')return false;}
  else if(row.k!==null||row.sig!==null)return false;
 }
 return true;
}

// The optional fourth argument bounds worker execution (default: 120,000 ms).
// timeoutMs must be finite and positive. AbortSignal rejects with signal.reason;
// pre-abort starts no workers, and every later failure awaits owned worker exits.
export async function assignSharded(buildings,kits,threads=2,options={}){
 if(!Number.isSafeInteger(threads)||threads<=0)throw new RangeError('Assignment threads must be a positive safe integer');
 const {timeoutMs=120_000,signal}=options;
 if(!Number.isFinite(timeoutMs)||timeoutMs<=0)throw new RangeError('Assignment timeoutMs must be finite and positive');
 if(signal!=null&&(typeof signal.aborted!=='boolean'||typeof signal.addEventListener!=='function'||typeof signal.removeEventListener!=='function'))throw new TypeError('Assignment signal must be an AbortSignal');
 if(signal?.aborted)throw signal.reason;
 if(!buildings.length)return finishAssignment(buildings,kits,[]);

 // Sparse buckets avoid allocating empty shards, even for large valid counts.
 const buckets=new Map();
 buildings.forEach((b,i)=>{
  const key=hash32(b.streetKey||b.id)%threads;
  if(!buckets.has(key))buckets.set(key,[]);
  buckets.get(key).push({b,i});
 });
 const shards=[...buckets].sort((a,b)=>a[0]-b[0]).map(([,shard])=>shard),owned=[];
 let failed=false,failure,pending=shards.length,timer,resolveAll,rejectAll;
 const completion=new Promise((resolve,reject)=>{resolveAll=resolve;rejectAll=reject;});
 const fail=error=>{if(!failed){failed=true;failure=error;rejectAll(error);}};
 const onAbort=()=>fail(signal.reason);
 const expires=performance.now()+timeoutMs;
 const armDeadline=()=>{
  // Node timers clamp larger delays to 1 ms; chain long finite deadlines.
  timer=setTimeout(()=>{
   if(performance.now()<expires){armDeadline();return;}
   const error=new Error('Assignment workers timed out');error.name='TimeoutError';fail(error);
  },Math.max(1,Math.min(expires-performance.now(),2_147_483_647)));
 };
 try{
  signal?.addEventListener('abort',onAbort,{once:true});
  if(signal?.aborted)onAbort();
  armDeadline();
  for(const shard of shards){
   if(failed)break;
   const w=new Worker(new URL('./assign_worker.mjs',import.meta.url),{workerData:{buildings:shard.map(x=>x.b),kits}});
   const record={w,shard,received:false,result:null,exited:false};
   record.exit=new Promise(resolve=>{record.resolveExit=resolve;});
   record.onMessage=result=>{
    if(failed)return;
    if(record.received){fail(new Error('Duplicate assignment worker result'));return;}
    if(!validAssignmentResult(result,shard)){fail(new Error('Invalid assignment worker result or cardinality'));return;}
    record.received=true;record.result=result;
   };
   record.onError=fail;
   record.onExit=code=>{
    record.exited=true;record.resolveExit();
    if(failed)return;
    if(code!==0){fail(Error('Assignment worker exited '+code));return;}
    if(!record.received){fail(new Error('Assignment worker exited without a result'));return;}
    if(--pending===0)resolveAll();
   };
   owned.push(record);
   w.on('message',record.onMessage);w.on('error',record.onError);w.on('exit',record.onExit);
  }
  await completion;
  if(failed)throw failure;
 }catch(error){
  fail(error);
  // A synchronous constructor failure can precede the await above.
  await completion.catch(()=>{});
  throw failure;
 }finally{
  clearTimeout(timer);signal?.removeEventListener('abort',onAbort);
  try{
   if(failed){
    await Promise.allSettled(owned.filter(r=>!r.exited).map(r=>Promise.resolve().then(()=>r.w.terminate())));
    await Promise.all(owned.map(r=>r.exit));
   }
  }finally{
   for(const r of owned){r.w.removeListener('message',r.onMessage);r.w.removeListener('error',r.onError);r.w.removeListener('exit',r.onExit);}
  }
 }
 const first=new Array(buildings.length);
 for(const r of owned)r.shard.forEach((row,i)=>{first[row.i]=r.result[i];});
 return finishAssignment(buildings,kits,first);
}
