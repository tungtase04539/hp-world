import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {before,after} from 'node:test';
import {startSharedSession} from './bootstrap.mjs';
import {track,live,signalOwned,pause} from '../nx76/nx76_processes.mjs';

let stopSession,sessionReady,closing=false;
const active=new Set(),callerOut=process.env.NX08_OUT;
function ready(){return sessionReady??=(async()=>{
 stopSession=await startSharedSession();
 // Bootstrap owns the session directory; the caller owns this run's evidence.
 if(callerOut!==undefined)process.env.NX08_OUT=callerOut;
})();}
before(ready,{timeout:90000});
after(async()=>{
 closing=true;const errors=[];
 for(const child of active)child.cancel();
 for(const result of await Promise.allSettled([...active].map(child=>child.done)))if(result.status==='rejected')errors.push(result.reason);
 try{await stopSession?.();}catch(error){errors.push(error);}
 if(errors.length)throw new AggregateError(errors,'NX08 child/session cleanup failed');
},{timeout:25000});

export async function runChild(name,args,{cwd=process.cwd(),timeout=240000,env={},signal}={}){
 await ready();if(closing)throw Error('NX08 session is closing');
 const controller=new AbortController(),cancel=()=>controller.abort();
 signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();
 const handle={cancel};active.add(handle);
 handle.done=execute(name,args,{cwd,timeout,env,signal:controller.signal});
 try{return await handle.done;}finally{active.delete(handle);signal?.removeEventListener('abort',cancel);}
}
async function execute(name,args,{cwd,timeout,env,signal}){
 const childEnv={...process.env,...env};delete childEnv.NODE_TEST_CONTEXT;
 if(args.includes('--test')&&!args.some(arg=>arg.startsWith('--test-reporter')))args=['--test-reporter=tap',...args];
 const out=process.env.NX08_OUT,started=Date.now(),owned=new Map(),errors=[];
 let output='',timedOut=false,cancelled=false,exitInfo,closed=false,stopAt;
 const child=spawn(process.execPath,args,{cwd,env:childEnv,detached:true,stdio:['ignore','pipe','pipe']});
 const sample=()=>{if(child.pid)track(child.pid,owned);};sample();
 child.stdout.on('data',data=>{output+=data;});child.stderr.on('data',data=>{output+=data;});
 child.once('error',error=>errors.push(error));
 child.once('exit',(code,signal)=>{exitInfo={code,signal};});
 child.once('close',(code,signal)=>{exitInfo??={code,signal};closed=true;});
 const stop=()=>{if(stopAt!==undefined)return;stopAt=Date.now();sample();errors.push(...signalOwned(owned,'SIGTERM'));};
 const abort=()=>{cancelled=true;stop();};signal.addEventListener('abort',abort,{once:true});
 if(signal.aborted)abort();
 try{
  for(;;){
   sample();const now=Date.now();
   if(stopAt===undefined&&now-started>=timeout){timedOut=true;stop();}
   if(stopAt!==undefined&&now-stopAt>=3000)errors.push(...signalOwned(owned,'SIGKILL'));
   // close only describes the launcher and its pipes, not detached descendants.
   if(closed&&live(owned).length===0)break;
   if(stopAt!==undefined&&now-stopAt>=9000){errors.push(Error('NX08 child close/descendant cleanup deadline: '+name));break;}
   await pause(20);
  }
 }catch(error){errors.push(error);stop();}
 finally{
  signal.removeEventListener('abort',abort);
  if(live(owned).length){
   stop();for(const deadline=Date.now()+3000;live(owned).length&&Date.now()<deadline;)await pause(20);
   errors.push(...signalOwned(owned,'SIGKILL'));
   for(const deadline=Date.now()+3000;live(owned).length&&Date.now()<deadline;)await pause(20);
  }
  const remaining=live(owned);if(remaining.length)errors.push(Error('NX08 live owned descendants: '+remaining.map(row=>row.pid)));
  if(out)try{
   fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,name+'.tap'),output);
   fs.writeFileSync(path.join(out,name+'.ownership.json'),JSON.stringify({name,command:[process.execPath,...args],started,elapsedMs:Date.now()-started,...exitInfo,timedOut,cancelled,closed,owned:[...owned.values()],live:remaining,errors:errors.map(error=>String(error))},null,2)+'\n');
  }catch(error){errors.push(error);}
 }
 // Every descendant finishes before this check and before the shared after hook.
 if(process.env.NX08_SESSION)try{
  const session=JSON.parse(fs.readFileSync(process.env.NX08_SESSION,'utf8'));
  const response=await fetch(session.cdpURL+'/json/version',{signal:AbortSignal.timeout(5000)});
  if(!response.ok||!(await response.json()).webSocketDebuggerUrl)throw Error('NX08 owner unavailable after '+name);
 }catch(error){errors.push(error);}
 if(errors.length===1)throw errors[0];if(errors.length)throw new AggregateError(errors,'NX08 child and cleanup failed: '+name);
 const count=key=>Number([...output.matchAll(new RegExp('^# '+key+' (\\d+)','gm'))].at(-1)?.[1]??0);
 return {...exitInfo,output,timedOut,aborted:cancelled,tests:count('tests'),pass:count('pass'),fail:count('fail'),skipped:count('skipped'),todoCount:count('todo'),cancelled:count('cancelled')};
}
