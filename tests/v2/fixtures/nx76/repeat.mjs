// Fresh, serial Node entries. Never retry, filter a case, or admit a partial batch.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {snapshot,track,live,signalOwned,pause} from './nx76_processes.mjs';
import {entries,tapCheck,nestedCheck} from './nx76_evidence.mjs';
const root=fileURLToPath(new URL('../../../../',import.meta.url));
const schedule=fileURLToPath(new URL('./schedule-register.mjs',import.meta.url));
const competitor=fileURLToPath(new URL('./nx76_competitor.mjs',import.meta.url));
const reaper=fileURLToPath(new URL('./nx76_owned_entry.py',import.meta.url));
function memory(){const result={};for(const key of ['memory.current','memory.peak','memory.events','memory.max'])try{result[key]=fs.readFileSync('/sys/fs/cgroup/'+key,'utf8').trim();}catch{result[key]=null;}return result;}
function start(command,args,env,log){
 const fd=fs.openSync(log,'wx'),child=spawn(command,args,{cwd:root,env,detached:true,stdio:['ignore',fd,fd]});fs.closeSync(fd);
 const state={child,owned:new Map(),closed:false,errors:[],exit:null,signal:null};
 child.once('error',error=>state.errors.push(String(error)));child.once('close',(code,signal)=>{state.closed=true;state.exit=code;state.signal=signal;});
 if(child.pid)track(child.pid,state.owned);return state;
}
async function stop(state){
 if(!state)return [];
 if(state.child.pid)track(state.child.pid,state.owned);
 const errors=signalOwned(state.owned,'SIGTERM');
 for(const end=Date.now()+3000;(!state.closed||live(state.owned).length)&&Date.now()<end;)await pause(20);
 errors.push(...signalOwned(state.owned,'SIGKILL'));
 for(const end=Date.now()+3000;(!state.closed||live(state.owned).length)&&Date.now()<end;)await pause(20);
 if(!state.closed||live(state.owned).length)errors.push(Error('attempt cleanup deadline'));
 return errors.map(String);
}
export async function runAttempt(entry,{mode,run,out,seed=`nx76:76:${String(run).padStart(2,'0')}`,capMs=600000}={}){
 const dir=path.join(out,`${String(run).padStart(2,'0')}-${entry.id}`);fs.mkdirSync(dir,{recursive:false});
 const boundary=path.join(dir,'boundary');fs.mkdirSync(boundary);
 const env={...process.env,NX08_OUT:dir,NX76_OUT:dir,NX76_SEED:seed,NX76_BOUNDARY_DIR:boundary,NX76_SOURCE_LOG:path.join(dir,'sources.jsonl'),G9_PHONE_OUT:path.join(dir,'g9'),G17BF_EVIDENCE:path.join(dir,'cups'),G17B_EVIDENCE:path.join(dir,'cups-actions')};delete env.NODE_TEST_CONTEXT;
 env.NODE_OPTIONS=[process.env.NODE_OPTIONS??'',`--import=${schedule}`].filter(Boolean).join(' ');
 const args=['--import','./tests/net/register.mjs','--test','--test-reporter=tap','--test-concurrency=1',entry.file];
 const started=Date.now(),before=memory(),owner=JSON.parse(fs.readFileSync(env.NX08_SESSION,'utf8')),ownerOwned=new Map();
 let target,peer,timedOut=false,externalSignal,treeRssPeak=0,clientRssPeak=0,currentPeak=0,cleanupErrors=[],uncaught;
 const cancel=signal=>{externalSignal=signal;};const onTerm=()=>cancel('SIGTERM'),onInt=()=>cancel('SIGINT');process.on('SIGTERM',onTerm);process.on('SIGINT',onInt);
 try{
  if(mode==='contended'){const peerEnv={...env};delete peerEnv.NODE_OPTIONS;peer=start(process.execPath,[competitor,boundary],peerEnv,path.join(dir,'competitor.log'));}
  target=start('python3',[reaper,path.join(dir,'reap.json'),process.execPath,...args],env,path.join(dir,'entry.tap'));
  fs.writeFileSync(path.join(dir,'start.json'),JSON.stringify({command:[process.execPath,...args],seed,mode,run,pid:target.child.pid,competitorPid:peer?.child.pid??null,started,base:env.NX76_BASE_SHA??null})+'\n');
  const end=Math.min(started+capMs,Number(env.NX76_JOB_END??Infinity)*1000-30000,Date.parse(owner.startedAt)+140*60000);
  for(;;){
   const rows=snapshot();if(target.child.pid)track(target.child.pid,target.owned,rows);if(peer?.child.pid)track(peer.child.pid,peer.owned,rows);track(owner.ownerPid,ownerOwned,rows);
   const clientIds=new Set([...target.owned.keys(),...(peer?.owned.keys()??[])]),all=new Set([...clientIds,...ownerOwned.keys()]);
   const rss=ids=>[...ids].reduce((n,id)=>n+(rows.get(id)?.rss??0),0);clientRssPeak=Math.max(clientRssPeak,rss(clientIds));treeRssPeak=Math.max(treeRssPeak,rss(all));currentPeak=Math.max(currentPeak,Number(memory()['memory.current']??0));
   if(mode==='isolated'&&fs.existsSync(path.join(boundary,'ready.json'))&&!fs.existsSync(path.join(boundary,'release.json'))){const ready=JSON.parse(fs.readFileSync(path.join(boundary,'ready.json')));fs.writeFileSync(path.join(boundary,'release.json'),JSON.stringify({mode,seed,at:Date.now(),ready})+'\n');}
   if(target.closed&&(!peer||peer.closed))break;
   if(Date.now()>=end||externalSignal){timedOut=Date.now()>=end;cleanupErrors.push(...await stop(target),...await stop(peer));break;}
   await pause(50);
  }
 }catch(error){uncaught=String(error);}
 finally{
  if(target&&(!target.closed||live(target.owned).length)){cleanupErrors.push('target left owned resources',...await stop(target));}
  if(peer&&(!peer.closed||live(peer.owned).length)){cleanupErrors.push('competitor left owned resources',...await stop(peer));}
  process.removeListener('SIGTERM',onTerm);process.removeListener('SIGINT',onInt);
 }
 // Old child.mjs writes fixed names in the owner's directory. Copy immediately.
 const copied=[];
 if(env.NX76_BASE_SHA){for(const name of [...Object.keys(entry.nested??{}),'catalogue-negative-results.json','timeout-consumer.tap']){const src=path.join(path.dirname(env.NX08_SESSION),name);if(fs.existsSync(src)){fs.copyFileSync(src,path.join(dir,name));copied.push(name);}}}
 const output=fs.existsSync(path.join(dir,'entry.tap'))?fs.readFileSync(path.join(dir,'entry.tap'),'utf8'):'';
 const reap=fs.existsSync(path.join(dir,'reap.json'))?JSON.parse(fs.readFileSync(path.join(dir,'reap.json'))):null;
 const tap=tapCheck(output,entry),nested=nestedCheck(dir,entry),ready=fs.existsSync(path.join(boundary,'ready.json'))&&JSON.parse(fs.readFileSync(path.join(boundary,'ready.json'))),ack=fs.existsSync(path.join(boundary,'ack.json')),competitorResult=peer&&fs.existsSync(path.join(boundary,'competitor.json'))?JSON.parse(fs.readFileSync(path.join(boundary,'competitor.json'))):null;
 const row={entry:entry.file,id:entry.id,run,mode,seed,dir,command:[process.execPath,...args],started,elapsedMs:Date.now()-started,exit:target?.exit,signal:target?.signal,timedOut,externalSignal:externalSignal??null,uncaught:uncaught??null,tap,nested,reap,ready,ack,competitor:peer?{pid:peer.child.pid,exit:peer.exit,signal:peer.signal,errors:peer.errors,result:competitorResult}:null,copied,cleanupErrors,owned:[...(target?.owned.values()??[]),...(peer?.owned.values()??[])],live:[...(target?live(target.owned):[]),...(peer?live(peer.owned):[])],clientTreeRssPeakBytes:clientRssPeak,aggregateWithOwnerTreeRssPeakBytes:treeRssPeak,cgroupCurrentSamplePeakBytes:currentPeak,cgroupBefore:before,cgroupAfter:memory(),sampleMs:50};
 row.complete=target?.closed&&row.exit===0&&row.signal===null&&!timedOut&&!externalSignal&&!uncaught&&target.errors.length===0&&reap?.remaining.length===0&&reap.forcedCleanup===false&&tap.complete&&nested.complete&&!!ready&&ack&&cleanupErrors.length===0&&row.live.length===0&&(mode==='isolated'||peer?.exit===0&&peer.signal===null&&peer.errors.length===0&&competitorResult?.complete===true);
 fs.writeFileSync(path.join(dir,'summary.json'),JSON.stringify(row,null,2)+'\n');fs.appendFileSync(path.join(out,'summaries.jsonl'),JSON.stringify(row)+'\n');return row;
}
async function main(){
 const args=process.argv.slice(2),opts={};for(let i=0;i<args.length;i+=2){if(!['--mode','--runs','--out'].includes(args[i])||args[i+1]===undefined)throw Error('usage: repeat.mjs --mode isolated|contended --runs 20 --out <new-dir>');opts[args[i].slice(2)]=args[i+1];}
 if(!['isolated','contended'].includes(opts.mode)||Number(opts.runs)!==20||!opts.out)throw Error('exactly 20 runs per entry required');
 const out=path.resolve(opts.out);fs.mkdirSync(out,{recursive:false});
 const rows=[];let interrupted=false;
 for(let run=1;run<=20&&!interrupted;run++)for(const entry of entries){
  const row=await runAttempt(entry,{mode:opts.mode,run,out});rows.push(row);console.log(JSON.stringify({run,entry:entry.id,complete:row.complete,elapsedMs:row.elapsedMs,exit:row.exit,signal:row.signal}));
  if(row.timedOut||row.externalSignal){interrupted=true;break;}
 }
 const counts=Object.fromEntries(entries.map(entry=>[entry.id,{attempts:rows.filter(row=>row.id===entry.id).length,complete:rows.filter(row=>row.id===entry.id&&row.complete).length}]));
 const complete=rows.length===80&&rows.every(row=>row.complete);fs.writeFileSync(path.join(out,'batch.json'),JSON.stringify({mode:opts.mode,runs:20,expectedAttempts:80,attempts:rows.length,counts,complete},null,2)+'\n');process.exitCode=complete?0:1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)await main();
