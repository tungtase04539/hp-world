// Own the actual Windows Python process, not an MSYS wrapper PID.
import {spawn} from 'node:child_process';
import {mkdirSync,openSync,closeSync} from 'node:fs';
import {acquireGpu} from './gpulock.mjs';
// Reserve whichever hardware slot becomes free first; run only one Chrome batch.
const slots=['igpu','dgpu'].includes(process.env.HPW_GPU)?[process.env.HPW_GPU]:['igpu','dgpu'];
let reservation;
const winner=await Promise.race(slots.map(async slot=>{
  const release=await acquireGpu('LD-HOME complete QA',undefined,slot);
  if(reservation){release();return new Promise(()=>{});}
  reservation={slot,release};return reservation;
}));
process.env.HPW_GPU=winner.slot;
process.env[winner.slot==='dgpu'?'HPWORLD_GPU_LOCK_DGPU':'HPWORLD_GPU_LOCK']=String(process.pid);
const out='phaseD/ld/home_review';mkdirSync(out,{recursive:true});
const httpLog=openSync(`${out}/http.log`,'w');
const server=spawn('python',['tools/qa/home_server.py','10010'],{windowsHide:true,stdio:['ignore',httpLog,httpLog]});
let running=null,serverEnded=false;
server.once('exit',(code,signal)=>{serverEnded=true;if(running)console.error('QA static server exited while a check was running',code,signal);});
function run(args,log){return new Promise((resolve,reject)=>{
  const fd=openSync(`${out}/${log}`,'w');running=spawn(process.execPath,args,{windowsHide:true,stdio:['ignore',fd,fd]});
  running.once('error',reject);running.once('exit',code=>{running=null;closeSync(fd);code===0?resolve():reject(Error(`${args[0]} exited ${code}; see ${out}/${log}`));});
});}
const stop=()=>{running?.kill();server.kill();};
process.once('SIGINT',()=>{stop();process.exitCode=130;});process.once('SIGTERM',()=>{stop();process.exitCode=130;});
let failure;
try{
  for(let i=0;i<50;i++){
    if(serverEnded)throw Error('QA static server did not start');
    try{const r=await fetch('http://127.0.0.1:10010/home-review.html');if(r.ok)break;}catch{}
    if(i===49)throw Error('QA static server timeout');await new Promise(r=>setTimeout(r,200));
  }
  await run(['tools/qa/home_review.mjs'],'e2e.log');
  if(process.env.HPW_HOME_CHECK!=='flows') {
    await run(['tools/diag.mjs','--port','10010','--quality','lite'],'diag-lite.log');
    await run(['tools/diag.mjs','--port','10010','--quality','full'],'diag-full.log');
  }
}catch(e){failure=e;console.error(e);}finally{stop();closeSync(httpLog);winner.release();}
// End the unused slot's pending lock wait too.
process.exit(failure?1:0);
