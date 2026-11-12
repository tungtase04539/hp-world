import {Worker} from 'node:worker_threads';

// The optional runtime seams let regressions observe real workers and timers.
// Each invocation owns its listeners, deadline and worker until exit is joined.
export async function runPlacementWorker(workerURL,{
 signal,timeoutMs=60000,createWorker=url=>new Worker(url),
 timers={setTimeout,clearTimeout},
}={}){
 if(!Number.isFinite(timeoutMs)||timeoutMs<=0||timeoutMs>2147483647)throw new RangeError('Invalid placement worker deadline');
 const abortError=()=>Object.assign(new Error('Placement worker aborted',{cause:signal.reason}),{name:'AbortError'});
 if(signal?.aborted)throw abortError();
 let worker,deadline,exited=false,result,resultCount=0,failure;
 let finish,join;
 const outcome=new Promise(resolve=>{finish=resolve;});
 const exit=new Promise(resolve=>{join=resolve;});
 const fail=error=>{if(!failure){failure=error;finish();}};
 const onMessage=value=>{
  if(++resultCount===1)result=value;
  else fail(new Error('Placement worker sent duplicate results'));
 };
 const onError=error=>fail(error);
 const onMessageError=error=>fail(error);
 const onExit=code=>{
  exited=true;join();
  if(code!==0)fail(new Error('Placement worker exited with code '+code));
  else if(resultCount!==1)fail(new Error('Placement worker exited without a result'));
  else finish();
 };
 const onAbort=()=>fail(abortError());
 try{
  worker=createWorker(workerURL);
  worker.on('exit',onExit);
  worker.on('message',onMessage);
  worker.on('error',onError);
  worker.on('messageerror',onMessageError);
  signal?.addEventListener('abort',onAbort,{once:true});
  deadline=timers.setTimeout(()=>fail(new Error('Placement worker deadline exceeded')),timeoutMs);
  // Also cover an abort during worker construction or listener installation.
  if(signal?.aborted)onAbort();
  await outcome;
  if(failure)throw failure;
  return result;
 }finally{
  try{
   if(worker){
    if(!exited)await worker.terminate();
    await exit;
   }
  }finally{
   if(deadline!==undefined)timers.clearTimeout(deadline);
   signal?.removeEventListener('abort',onAbort);
   worker?.off('message',onMessage);
   worker?.off('error',onError);
   worker?.off('messageerror',onMessageError);
   worker?.off('exit',onExit);
  }
 }
}
