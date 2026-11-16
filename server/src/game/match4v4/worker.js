// worker_threads boundary: no DB, sockets, server app, or credentials.
import {parentPort,workerData} from 'node:worker_threads';
import {randomInt} from 'node:crypto';
import {nowMs} from '../../../../js/shared/clock.js';
import {loadMode} from './modes/index.js';
import {createRuntime} from './runtime.js';
const modes=new Map();
for(const id of [1,2]){const mode=await loadMode(id,{penalty:workerData?.penalty,log:{warn:(message,fields)=>parentPort.postMessage({type:'log',message,fields})}});if(mode)modes.set(id,mode);}
const runtime=createRuntime({modes,seed:randomInt(1,0x7fffffff),refBase:randomInt(1,0x3fffffff)});
let timer,stopping=false,next=nowMs(),busyMs=0;
parentPort.on('message',e=>{
  if(e.type==='stop'){stopping=true;clearTimeout(timer);parentPort.close();return;}
  if(e.type==='crash'&&workerData?.test)throw new Error('injected match worker crash');
  if(e.type==='busy'&&workerData?.test){busyMs=e.ms;return;}
  if(e.type==='testStart'&&!workerData?.test)return;
  runtime.enqueue(e);
});
function loop(){
  if(stopping)return;
  const t0=performance.now(),now=nowMs();
  if(busyMs){const end=performance.now()+busyMs;while(performance.now()<end){}busyMs=0;}
  const batch=runtime.tick(now);batch.loopMs=performance.now()-t0;
  parentPort.postMessage({type:'batch',batch});
  next+=50;if(next<now-100)next=now+50;
  timer=setTimeout(loop,Math.max(0,next-nowMs()));
}
parentPort.postMessage({type:'ready',modes:[...modes.keys()]});loop();
