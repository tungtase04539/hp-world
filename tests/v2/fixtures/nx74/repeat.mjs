import fs from 'node:fs';
import path from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {waitFile} from './nx74_control.mjs';
import {entries,checkRun,checkBatch} from './nx74_evidence.mjs';

const args=process.argv.slice(2),value=name=>args[args.indexOf(name)+1];
const mode=value('--mode'),runs=Number(value('--runs')),out=path.resolve(value('--out')??'');
if(!['isolated','contended'].includes(mode)||!Number.isInteger(runs)||runs<1||!args.includes('--out'))throw Error('usage: --mode isolated|contended --runs 20 --out <new-dir>');
if(fs.existsSync(out))throw Error('nx74_refuse_overwrite:'+out);
fs.mkdirSync(out,{recursive:true});
const here=path.dirname(fileURLToPath(import.meta.url)),supervisor=path.join(here,'nx74_supervise.py');
const controller=new AbortController(),children=new Set(),started=Date.now();
const summary={mode,runs,started,source:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),seeds:{schedule:12080,server:912,population:80,instants:500},attempts:[]};
const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
const stop=()=>{controller.abort(Error('nx74_batch_cancelled'));for(const child of children)child.kill('SIGTERM');};
for(const sig of ['SIGTERM','SIGINT'])process.once(sig,stop);
function launch(dir,cap,command,env){
 const childEnv={...env,NX74_JOB_PID:String(process.pid)};delete childEnv.NODE_TEST_CONTEXT;
 for(const key of Object.keys(childEnv))if(childEnv[key]===undefined)delete childEnv[key];
 const child=spawn('python3',[supervisor,dir,String(cap),...command],{env:childEnv,stdio:['ignore','pipe','pipe']});
 children.add(child);
 const log=fs.createWriteStream(dir+'.supervisor.log');child.stdout.pipe(log,{end:false});child.stderr.pipe(log,{end:false});
 const done=new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',(code,signal)=>{children.delete(child);log.end();resolve({code,signal});});});
 return {child,done};
}
function early(promise){return promise.then(result=>{throw Error('nx74_child_exited_before_readiness:'+JSON.stringify(result));});}
async function ready(file,done,timeout=30000){
 const waiting=new AbortController();
 try{return await Promise.race([waitFile(file,{signal:AbortSignal.any([controller.signal,waiting.signal]),timeout}),...done.map(early)]);}
 finally{waiting.abort(Error('nx74_readiness_observed'));}
}
try {
 for(let run=1;run<=runs;run++)for(const entry of Object.keys(entries)){
  controller.signal.throwIfAborted();
  const name=path.basename(entry,'.test.mjs'),dir=path.join(out,String(run).padStart(2,'0')+'-'+name);fs.mkdirSync(dir);
  const control=path.join(dir,'control');fs.mkdirSync(control);
  const command=[process.execPath,'--import','./tests/net/register.mjs','--test','--test-reporter=tap','--test-concurrency=1',entry];
  const row={run,entry,dir,command,seed:summary.seeds,started:Date.now(),competitors:0,ok:false};
  summary.attempts.push(row);save();
  let target,competitor;
  try {
   target=launch(path.join(dir,'target'),600,command,{...process.env,...(mode==='contended'?{NX74_CONTROL:control}:{NX74_CONTROL:undefined})});
   if(mode==='contended'){
    // Both processes prepare concurrently, then meet at the recorded service
    // boundary. Only the target proceeds; the one competitor retains its real
    // registration resources until the target has exited.
    row.competitors=1;
    competitor=launch(path.join(dir,'competitor'),620,[process.execPath,'--import','./tests/net/register.mjs',path.join(here,'nx74_competitor.mjs'),control],{...process.env,NX74_CONTROL:undefined});
    await ready(path.join(control,'target.ready.json'),[target.done,competitor.done],600000);
    row.boundary=JSON.parse(fs.readFileSync(path.join(control,'target.ready.json'),'utf8'));
    await ready(path.join(control,'competitor.ready.json'),[competitor.done,target.done]);
    row.competitorReady=JSON.parse(fs.readFileSync(path.join(control,'competitor.ready.json'),'utf8'));
    row.proceeded=Date.now();fs.writeFileSync(path.join(control,'target.proceed'),'go\n');
   }
   row.targetClose=await target.done;row.target=checkRun(path.join(dir,'target'),entries[entry]);
  }catch(error){row.error={message:error.message,stack:error.stack};}
  finally {
   if(target&&children.has(target.child))target.child.kill('SIGTERM');
   if(competitor){
    if(row.error&&children.has(competitor.child))competitor.child.kill('SIGTERM');
    fs.writeFileSync(path.join(control,'competitor.release'),'done\n');row.competitorClose=await competitor.done;
    try{row.competitor=checkRun(path.join(dir,'competitor'),undefined,{tap:false});}catch(error){row.cleanupError=error.message;}
    row.overlap=row.target?.started*1000<=row.proceeded&&row.competitorReady?.at<=row.proceeded&&row.competitor?.ended*1000>=row.target?.ended*1000;
   }
   if(target)await target.done;
   row.ended=Date.now();row.ok=!row.error&&!row.cleanupError&&(mode==='isolated'||row.overlap===true);save();
  }
  console.log(JSON.stringify({run,entry,ok:row.ok,ms:row.ended-row.started,error:row.error?.message,cleanupError:row.cleanupError}));
 }
 summary.ended=Date.now();summary.verification=checkBatch(summary,{mode,runs});summary.ok=true;save();
}catch(error){summary.error={message:error.message,stack:error.stack};summary.ok=false;summary.ended=Date.now();save();process.exitCode=1;}
finally {
 stop();await Promise.allSettled([...children].map(child=>new Promise(resolve=>child.once('close',resolve))));
 for(const sig of ['SIGTERM','SIGINT'])process.removeListener(sig,stop);
}
