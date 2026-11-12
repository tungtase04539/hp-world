// QA clocks shadow performance.now on the instance. The native prototype clock
// still measures elapsed work, including when the image clock is held.
const nativeNow=globalThis.performance&&Object.getPrototypeOf(performance)?.now;
export const streetNow=typeof nativeNow==='function'?nativeNow.bind(performance):()=>new Date().getTime();

/** One scheduler per street owner. Input keeps tasks short; an idle page spends
 * more of each turn planning. A held virtual clock still has a slice bound. */
export function createStreetYield(){
 let start=performance.now(),slices=0,channel=null,closed=false;
 let lastInputAt=-Infinity,yieldTasks=0,maxTaskMs=0,idleTasks=0,activeTasks=0,inputPendingYields=0;
 const inputEvents=['pointerdown','pointermove','keydown','wheel','touchstart'],listenerOptions={passive:true,capture:true};
 const onInput=()=>{lastInputAt=streetNow();};
 const inputTarget=typeof globalThis.addEventListener==='function'?globalThis:null;
 for(const type of inputEvents)inputTarget?.addEventListener(type,onInput,listenerOptions);
 const jobs=new Set();
 function macrotask(){
  return new Promise(resolve=>{
   const job={finish(){jobs.delete(job);resolve();},timer:null};jobs.add(job);
   if(typeof MessageChannel==='function'){
    if(!channel){channel=new MessageChannel();channel.port1.onmessage=()=>jobs.values().next().value?.finish();}
    channel.port2.postMessage(0);
   }else job.timer=setTimeout(job.finish,0);
  });
 }
 return {async yieldTask(){
  if(closed)throw Error('Street scheduler disposed');
  const elapsed=performance.now()-start;
  const idle=streetNow()-lastInputAt>=1000,budget=idle?20:8;
  const inputPending=slices>0&&slices%32===0&&globalThis.navigator?.scheduling?.isInputPending?.()===true;
  if(!inputPending&&elapsed<budget&&(elapsed>0||slices<64)){slices++;return false;}
  yieldTasks++;maxTaskMs=Math.max(maxTaskMs,elapsed);
  if(idle)idleTasks++;else activeTasks++;
  if(inputPending)inputPendingYields++;
  await macrotask();start=performance.now();slices=1;return true;
 },stats(){return {yieldTasks,maxTaskMs,idleTasks,activeTasks,inputPendingYields};
 },dispose(){
  if(closed)return;closed=true;channel?.port1.close();channel?.port2.close();channel=null;
  for(const type of inputEvents)inputTarget?.removeEventListener(type,onInput,listenerOptions);
  for(const job of jobs){if(job.timer!==null)clearTimeout(job.timer);job.finish();}
 }};
}
