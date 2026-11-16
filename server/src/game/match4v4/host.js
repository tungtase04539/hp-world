import {Worker} from 'node:worker_threads';
export function createHost({penalty=false,test=false,onBatch,onCrash=()=>{},onReady=()=>{},log=null,timers=null}={}) {
  let worker=null,closed=false,disabled=false,restarts=[],attempt=0,cancelRestart=null,ready=false;
  const queued=[];
  function spawn(){
    if(closed||disabled)return;
    ready=false;
    // The simulation needs no test/browser loaders. Explicitly forwarding the
    // parent's CLI (including native Mac runner flags) is invalid for Workers.
    const w=new Worker(new URL('./worker.js',import.meta.url),{workerData:{penalty,test},execArgv:[]});worker=w;
    let failed=false;
    const fail=e=>{
      if(failed||closed||worker!==w)return;failed=true;ready=false;worker=null;
      log?.error?.('match4v4 worker exited',{error:e?.message||String(e)});onCrash(e);queued.length=0;
      const now=Date.now();restarts=restarts.filter(t=>now-t<60000);restarts.push(now);
      if(restarts.length>5){disabled=true;log?.error?.('match4v4 disabled after repeated worker failures');return;}
      const delay=Math.min(8000,1000*2**attempt++);
      if(timers)cancelRestart=timers.after(delay,spawn);else{const t=setTimeout(spawn,delay);cancelRestart=()=>clearTimeout(t);}
    };
    w.on('message',m=>{
      if(worker!==w||closed)return;
      if(m.type==='ready'){ready=true;onReady(m.modes);for(const e of queued.splice(0))w.postMessage(e);}
      else if(m.type==='batch')onBatch(m.batch);
      else if(m.type==='log')log?.warn?.(m.message,m.fields);
    });
    w.on('error',fail);w.on('exit',code=>fail(new Error('worker exit '+code)));
  }
  spawn();
  return {post(e){if(closed||disabled)return false;if(!ready){if(queued.length<4096)queued.push(e);else return false;}else worker.postMessage(e);return true;},
    live:()=>ready&&!disabled&&!closed,stats:()=>({ready,disabled,restarts:restarts.length}),
    async stop(){closed=true;ready=false;queued.length=0;cancelRestart?.();const w=worker;worker=null;if(w)await w.terminate();}};
}
