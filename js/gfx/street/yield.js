// QA clocks shadow performance.now on the instance. The native prototype clock
// still measures elapsed work, including when the image clock is held.
const nativeNow=globalThis.performance&&Object.getPrototypeOf(performance)?.now;
export const streetNow=typeof nativeNow==='function'?nativeNow.bind(performance):()=>new Date().getTime();

/** One scheduler per street owner. Cheap checkpoints stay in this task; the
 * slice cap also bounds a task whose virtual clock never advances. */
export function createStreetYield(){
 let start=performance.now(),slices=0,channel=null,closed=false;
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
  // Only observed progress permits a larger batch. Re-evaluate each task so
  // a newly held QA clock retains the 64-slice bound, even after a real one.
  if(slices<(elapsed>0?256:64)&&elapsed<8){slices++;return false;}
  await macrotask();start=performance.now();slices=1;return true;
 },dispose(){
  if(closed)return;closed=true;channel?.port1.close();channel?.port2.close();channel=null;
  for(const job of jobs){if(job.timer!==null)clearTimeout(job.timer);job.finish();}
 }};
}
