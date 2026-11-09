import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {before,after} from 'node:test';
import {startSharedSession} from './bootstrap.mjs';

let stopSession;
before(async()=>{stopSession=await startSharedSession();},{timeout:90000});
after(async()=>{await stopSession?.();},{timeout:25000});

export async function runChild(name,args,{cwd=process.cwd(),timeout=240000,env={}}={}){
 const childEnv={...process.env,...env};delete childEnv.NODE_TEST_CONTEXT;
 if(args.includes('--test')&&!args.some(arg=>arg.startsWith('--test-reporter')))args=['--test-reporter=tap',...args];
 const child=spawn(process.execPath,args,{cwd,env:childEnv,detached:true,stdio:['ignore','pipe','pipe']});
 let output='',timedOut=false;child.stdout.on('data',data=>{output+=data;});child.stderr.on('data',data=>{output+=data;});
 let killTimer;const timer=setTimeout(()=>{timedOut=true;try{process.kill(-child.pid,'SIGTERM');}catch{}killTimer=setTimeout(()=>{try{process.kill(-child.pid,'SIGKILL');}catch{}},3000);},timeout);
 let code,signal;try{({code,signal}=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('close',(code,signal)=>resolve({code,signal}));}));}finally{clearTimeout(timer);clearTimeout(killTimer);}
 const out=process.env.NX08_OUT;if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,name+'.tap'),output);}
 if(process.env.NX08_SESSION){const session=JSON.parse(fs.readFileSync(process.env.NX08_SESSION,'utf8'));const health=await fetch(session.cdpURL+'/json/version',{signal:AbortSignal.timeout(5000)}).then(r=>r.json());if(!health.webSocketDebuggerUrl)throw Error('NX08 owner unavailable after '+name);}
 const count=key=>Number(output.match(new RegExp('^# '+key+' (\\d+)','m'))?.[1]??0);
 return {code,signal,output,timedOut,tests:count('tests'),pass:count('pass'),fail:count('fail'),skipped:count('skipped'),cancelled:count('cancelled')};
}
