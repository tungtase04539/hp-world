import {spawn,spawnSync} from 'node:child_process';
import {readFileSync,existsSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {childSlot,registerChild,combineErrors} from './scope.mjs';

const watchdog=new URL('./watchdog.mjs',import.meta.url).href;
const trace=new URL('./io-trace.mjs',import.meta.url).href;
export const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export function dead(pid){
  try{process.kill(pid,0);}catch(e){if(e.code==='ESRCH')return true;throw e;}
  // Only inspect the exact owned PID. A Linux zombie cannot write or hold a pipe.
  if(process.platform==='linux'&&existsSync('/proc')){
    try{return /^\d+ \(.*\) Z /.test(readFileSync('/proc/'+pid+'/stat','utf8'));}
    catch(e){if(e.code==='ENOENT')return true;throw e;}
  }
  return false;
}
export async function waitUntil(check,end,message){
  while(!check()){
    if(performance.now()>=end)throw Error(message);
    await pause(Math.min(10,Math.max(1,end-performance.now())));
  }
}
function groupSignal(pid,signal){
  if(!pid)return;
  try{process.kill(-pid,signal);}catch(e){if(e.code!=='ESRCH')throw e;}
}
function windowsKill(pid,timeout){
  return new Promise((resolve,reject)=>{
    const killer=spawn('taskkill',['/pid',String(pid),'/T','/F'],{stdio:'ignore',windowsHide:true});
    let failed;
    const timer=setTimeout(()=>{failed=Error('taskkill deadline exceeded');killer.kill('SIGKILL');},timeout);
    killer.once('error',e=>{failed=e;});
    killer.once('close',code=>{clearTimeout(timer);if(failed)reject(failed);else resolve(code);});
  });
}

export function runChild(args,{cwd,timeout=180_000,signal,scope}={}){
  const controller=new AbortController(),signals=[signal,scope?.signal].filter(Boolean);
  const listeners=signals.map(source=>{
    const listener=()=>controller.abort(source.reason||Error('child cancelled'));
    if(source.aborted)listener();else source.addEventListener('abort',listener,{once:true});
    return ()=>source.removeEventListener('abort',listener);
  });
  let proc,closed=false,stdoutEOF=false,stdout='',stderr='',metadata='',timer,release,unregister;
  let cleanupFailure,termination,spawnFailure,cancelled;
  const ownedPids=new Set(),events=[];
  const record=event=>{events.push(event);scope?.record(event);};
  let closeResolve;
  const close=new Promise(resolve=>{closeResolve=resolve;});
  let reapReject;
  const reapFailed=new Promise((_,reject)=>{reapReject=reject;});
  reapFailed.catch(()=>{});
  const failed=e=>{cleanupFailure=e;reapReject(e);};
  const end=()=>Math.min(performance.now()+3000,scope?.deadline.end??Infinity);
  const killSync=()=>{
    if(!proc?.pid)return;
    if(process.platform==='win32')spawnSync('taskkill',['/pid',String(proc.pid),'/T','/F'],{stdio:'ignore',windowsHide:true,timeout:1000});
    else groupSignal(proc.pid,'SIGKILL');
  };
  function terminate(){
    if(termination)return termination;
    termination=(async()=>{
      if(!proc?.pid)return;
      const cutoff=end();
      if(process.platform==='win32')await windowsKill(proc.pid,Math.max(1,Math.min(1000,cutoff-performance.now())));
      else{
        groupSignal(proc.pid,'SIGTERM');
        // Always escalate the owned group, even if its direct child already exited.
        // A descendant can have inherited stdout and ignored SIGTERM.
        await pause(Math.min(100,Math.max(0,cutoff-performance.now())));
        groupSignal(proc.pid,'SIGKILL');
      }
      await waitUntil(()=>closed&&stdoutEOF&&[...ownedPids].every(dead),cutoff,'owned child reap deadline exceeded (EOF/PID)');
      record({type:'reaped',pid:proc.pid,pids:[...ownedPids],eof:true});
    })();
    termination.catch(()=>{});return termination;
  }
  const resource={killSync,async reap(){await done; if(cleanupFailure)throw cleanupFailure;},
    get pid(){return proc?.pid;},get eof(){return stdoutEOF;},get pids(){return [...ownedPids];},
    get stdout(){return stdout;},get stderr(){return stderr;},events};
  // Registration is synchronous, before slots, spawn/readiness or any await.
  try{scope?.child(resource);}catch(e){listeners.forEach(off=>off());return Promise.reject(e);}
  unregister=registerChild(resource);
  const onAbort=()=>{
    cancelled=controller.signal.reason;
    if(proc)terminate().catch(failed);
  };
  controller.signal.addEventListener('abort',onAbort,{once:true});
  let resolveDone;
  const done=new Promise(resolve=>{resolveDone=resolve;});
  const result=(async()=>{
    let primary;
    try{
      release=await childSlot(controller.signal);
      if(controller.signal.aborted)throw controller.signal.reason;
      const env={...process.env,NX159_PARENT_PID:String(process.pid),NX159_OWN_GROUP:'1',NX159_RECORD_FD:'3'};
      delete env.NODE_TEST_CONTEXT;
      const imports=['--import',watchdog,...(scope?.traceIO?['--import',trace]:[])];
      proc=spawn(process.execPath,[...imports,...args],{cwd,env,stdio:['ignore','pipe','pipe','pipe'],detached:process.platform!=='win32',windowsHide:true});
      if(proc.pid){ownedPids.add(proc.pid);record({type:'spawn',pid:proc.pid,args});}
      proc.stdout.on('data',b=>{stdout+=b;});proc.stderr.on('data',b=>{stderr+=b;});
      proc.stdout.once('end',()=>{stdoutEOF=true;});
      proc.stdio[3].on('data',b=>{
        metadata+=b;
        for(let at;(at=metadata.indexOf('\n'))>=0;){
          const line=metadata.slice(0,at);metadata=metadata.slice(at+1);
          try{const event=JSON.parse(line);if(event.type==='descendant')ownedPids.add(event.descendant);record(event);}
          catch(e){spawnFailure=e;controller.abort(e);}
        }
      });
      proc.once('error',e=>{spawnFailure=e;});
      proc.once('exit',()=>{terminate().catch(failed);});
      proc.once('close',(code,signal)=>{closed=true;closeResolve({code,signal});});
      timer=setTimeout(()=>controller.abort(Error('child deadline exceeded: '+args[0])),
        Math.max(1,Math.min(timeout,(scope?.deadline.workEnd??Infinity)-performance.now())));
      const values=await Promise.race([close,reapFailed]);
      await terminate();
      if(spawnFailure)throw spawnFailure;
      if(cancelled||controller.signal.aborted)throw cancelled||controller.signal.reason;
      return {...values,stdout,stderr};
    }catch(e){primary=e;throw e;}
    finally{
      clearTimeout(timer);controller.signal.removeEventListener('abort',onAbort);listeners.forEach(off=>off());
      try{if(proc?.pid)await terminate();}catch(e){cleanupFailure=e;}
      // Retain a failed reap in the exit registry; do not release a writer's slot.
      if(!cleanupFailure){unregister();release?.();}
      resolveDone();
      if(cleanupFailure)throw combineErrors(primary,[cleanupFailure]);
    }
  })();
  // A scope can clean an intentionally unawaited operation after assertion failure.
  result.catch(()=>{});
  Object.defineProperty(result,'lifetime',{value:resource});
  return result;
}
