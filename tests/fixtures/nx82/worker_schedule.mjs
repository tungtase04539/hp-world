// Scheduling/observation only: the real consumer and its result bytes are unchanged.
import fs from 'node:fs';
import path from 'node:path';
import {syncBuiltinESMExports} from 'node:module';
import threads from 'node:worker_threads';

const log=process.env.NX82_EVENTS;
function event(kind,details={}){
 if(log)fs.appendFileSync(log,JSON.stringify({kind,pid:process.pid,tid:threads.threadId,at:performance.now(),memory:process.memoryUsage(),...details})+'\n');
}
setInterval(()=>event('memory'),250).unref();
const makeTemp=fs.mkdtempSync,remove=fs.rmSync;
fs.mkdtempSync=function(...args){const result=makeTemp.apply(this,args);event('temp-created',{path:result});return result;};
fs.rmSync=function(file,...args){const result=remove.call(this,file,...args);event('temp-removed',{path:String(file),exists:fs.existsSync(file)});return result;};
const inputMap=JSON.parse(process.env.NX82_INPUT_MAP||'{}'),read=fs.readFileSync;
fs.readFileSync=function(file,...args){
 const name=file instanceof URL?file.pathname:typeof file==='string'?path.resolve(file):'';
 const mapped=inputMap[name];
 if(mapped){event('private-input',{file:name,mapped});return read.call(this,mapped,...args);}
 return read.call(this,file,...args);
};
const control=threads.workerData?.nx82Control;
if(control){
 const {ordinal,barrier,peerBarrier,mode}=control,word=new Int32Array(barrier),peer=new Int32Array(peerBarrier);
 event('worker-preload',{ordinal,mode});
 if(mode==='no-result'&&ordinal===1)process.exit(0);
 if(mode==='early-error'&&ordinal===2){
  if(Atomics.wait(peer,0,0,10000)==='timed-out')throw Error('NX82 peer did not reach its barrier');
  throw Error('NX82 controlled early worker error');
 }
 if(mode==='early-error'&&ordinal===3){event('peer-parked',{ordinal});Atomics.store(peer,0,1);Atomics.notify(peer,0);Atomics.wait(word,0,0,60000);}
 const post=threads.parentPort.postMessage.bind(threads.parentPort);
 threads.parentPort.postMessage=function(...args){
  const result=post(...args);
  event('result-posted',{ordinal,bytes:JSON.stringify(args[0]).length});
  const wait=Atomics.wait(word,0,0,60000);
  event('barrier-released',{ordinal,wait});
  if(wait==='timed-out')throw Error('NX82 scheduling barrier timed out');
  if(mode==='late-nonzero'&&ordinal===1)process.exit(23);
  return result;
 };
}else if(threads.isMainThread){
 if(process.env.NX82_CHILD_EXIT)process.exit(Number(process.env.NX82_CHILD_EXIT));
 const RealWorker=threads.Worker,active=new Map(),peerBarrier=new SharedArrayBuffer(4);let serial=0;
 threads.Worker=class extends RealWorker{
  constructor(url,options={}){
   const name=String(url),contract=name.endsWith('/gfx_xb5b2_contract.test.mjs'),assignment=name.endsWith('/assign_worker.mjs');
   if(!contract&&!assignment){super(url,options);return;}
   const ordinal=++serial,barrier=new SharedArrayBuffer(4),mode=process.env.NX82_SCHEDULE||'clean';
   if(contract)for(const [prior,v]of active)if(v.result)event('overlap',{ordinal,prior});
   // Explicit consumer argv may intentionally omit this observer preload.
   const execArgv=options.execArgv??['--import','./tests/net/register.mjs'];
   const instrumented=execArgv.some(a=>a.includes('worker_schedule.mjs'))?execArgv:[...execArgv,'--import',import.meta.url];
   super(url,contract?{...options,execArgv:instrumented,workerData:{...options.workerData,nx82Control:{ordinal,barrier,peerBarrier,mode}}}:options);
   const record={result:false};active.set(ordinal,record);
   event('start',{ordinal,workerId:this.threadId,contract,assignment});
   this.on('online',()=>event('online',{ordinal}));
   this.on('message',()=>{
    record.result=true;event('message',{ordinal});
    // Release on the next event-loop turn. A message-only consumer can start
    // the next batch in its promise continuation before this clean exit.
    if(contract)setImmediate(()=>{event('release',{ordinal});Atomics.store(new Int32Array(barrier),0,1);Atomics.notify(new Int32Array(barrier),0);});
   });
   this.on('error',error=>event('error',{ordinal,message:error.message}));
   this.on('exit',code=>{active.delete(ordinal);event('exit',{ordinal,code});});
  }
  terminate(){event('terminate',{workerId:this.threadId});return super.terminate();}
 };
}
syncBuiltinESMExports();
event('preload');
