import {spawn,execFile} from 'node:child_process';
import {createWriteStream,openSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {once} from 'node:events';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {promisify} from 'node:util';
import {ownedProcessIds} from './process-tree.mjs';

const exec=promisify(execFile),darwin=process.platform==='darwin';
const cgroup=()=>Object.fromEntries(['memory.current','memory.peak','memory.events'].map(key=>{
  if(darwin)return [key,null];
  try{return [key,readFileSync('/sys/fs/cgroup/'+key,'utf8').trim()];}catch{return [key,null];}
}));
async function processes(){
  const rows=new Map();
  if(darwin){
    const {stdout}=await exec('/bin/ps',['-axo','pid,ppid,pgid,rss,stat,lstart'],{
      encoding:'utf8',timeout:2000,maxBuffer:8*1024*1024,env:{...process.env,LC_ALL:'C'},
    });
    for(const line of stdout.trim().split('\n').slice(1)){
      const m=/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(.+)$/.exec(line);
      if(m)rows.set(+m[1],{pid:+m[1],ppid:+m[2],pgid:+m[3],start:m[6].trim(),state:m[5][0],rss:+m[4]*1024});
    }
    return rows;
  }
  for(const name of readdirSync('/proc'))if(/^\d+$/.test(name))try{
    const stat=readFileSync(`/proc/${name}/stat`,'utf8'),f=stat.slice(stat.lastIndexOf(')')+2).split(' ');
    const rss=/^VmRSS:\s+(\d+)/m.exec(readFileSync(`/proc/${name}/status`,'utf8'));
    rows.set(+name,{pid:+name,ppid:+f[1],pgid:+f[2],start:f[19],state:f[0],rss:rss?+rss[1]*1024:0});
  }catch{/* A process exited between the two reads. */}
  return rows;
}
function alive(record,ps){
  if(darwin){const p=ps.get(record.pid);return p?.start===record.start&&p.state!=='Z';}
  try{const s=readFileSync(`/proc/${record.pid}/stat`,'utf8'),f=s.slice(s.lastIndexOf(')')+2).split(' ');return f[19]===record.start&&f[0]!=='Z';}catch{return false;}
}
function signalOwned(child,owned,ps,signal,exited){
  // A live identity must still belong to this group before a negative-PID kill.
  if(child.pid&&(!exited||[...owned.values()].some(p=>p.pgid===child.pid&&alive(p,ps))))
    try{process.kill(-child.pid,signal);}catch(error){if(error.code!=='ESRCH')throw error;}
  for(const record of owned.values())if(alive(record,ps))try{process.kill(record.pid,signal);}catch(error){if(error.code!=='ESRCH')throw error;}
}

export function failureEvidence({tap='',exit=null,signal=null,timeout=false,error=null,cgroupBefore={},cgroupAfter={},caseOrder=[],activeSubtest=null}={}){
  const events=text=>text==null?null:Object.fromEntries(text.split('\n').map(line=>line.trim().split(/\s+/)).filter(([key,value])=>key&&/^\d+$/.test(value)).map(([key,value])=>[key,+value]));
  const before=events(cgroupBefore['memory.events']),after=events(cgroupAfter['memory.events']);
  const memoryEventsDelta=before&&after?Object.fromEntries(Object.entries(after).map(([key,value])=>[key,value-(before[key]||0)])):null;
  const failedSubtests=[...tap.matchAll(/^\s*not ok \d+ - (.+)$/gm)].map(m=>m[1]);
  if(!failedSubtests.length&&activeSubtest)failedSubtests.push(activeSubtest);
  const tapSignals=[...new Set([...tap.matchAll(/\bsignal:\s*['"]?(SIG[A-Z0-9]+)/g)].map(m=>m[1]))];
  const classification=timeout?'timeout':signal==='SIGKILL'||tapSignals.includes('SIGKILL')||(memoryEventsDelta?.oom_kill||0)>0?'resource_kill':
    exit!==0||signal||error||failedSubtests.length?'assertion':null;
  return {classification,failedSubtests,tapSignals,tapTail:tap.trimEnd().split(/\r?\n/).slice(-60),caseOrder,memoryEventsDelta};
}

export function checkTap(tap,expected,names,context={}){
  try{
    if(Object.hasOwn(context,'classification'))assert.equal(context.classification,null,'a resource kill or timeout cannot pass');
    assert.match(tap,/^TAP version 13$/m);
    const fields={};for(const m of tap.matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$/gm))fields[m[1]]=+m[2];
    assert.deepEqual(fields,{tests:expected,pass:expected,fail:0,cancelled:0,skipped:0,todo:0});
    assert.doesNotMatch(tap,/^\s*not ok\b|^\s*ok\b[^\n]*#\s*(?:SKIP|TODO)\b/im,'no masked nested failure');
    const actual=[...tap.matchAll(/^ok \d+ - (.+)$/gm)].map(m=>m[1]);
    assert.equal(actual.length,expected);assert.match(tap,new RegExp(`^1\\.\\.${expected}$`,'m'));
    if(names)assert.deepEqual(actual,names);
    return {counts:fields,names:actual};
  }catch(error){
    const details={...context,...failureEvidence({tap,exit:context.exit??0,...context}),seed:context.seed||'0x5eed1234 (unmodified runtime default)'};
    if(!details.failedSubtests.length)details.failedSubtests=context.failedSubtests||[];
    details.classification=context.classification||details.classification||'assertion';
    error.message+='\nNX77 child diagnostics: '+JSON.stringify(details);
    throw error;
  }
}

export async function runProcess({command,dir,capMs,env={},caseOrder=[]}){
  const started=Date.now(),deadline=Math.min(started+capMs,+(process.env.NX77_JOB_END||Infinity)*1000-30000);
  assert.ok(deadline>started,'absolute job deadline exhausted');
  const childEnv={...process.env,...env,FORCE_COLOR:'0'};delete childEnv.NODE_TEST_CONTEXT;
  const before=cgroup(),owned=new Map(),samples=[],observers=new Set();
  // Fail before spawning if scratch cannot be opened; an output setup error
  // must never leave an unmonitored process group behind.
  const output=createWriteStream(join(dir,'output.tap'),{fd:openSync(join(dir,'output.tap'),'wx')});
  const child=spawn(command[0],command.slice(1),{env:childEnv,detached:true,stdio:['ignore','pipe','pipe']});
  let exited=false,closed=false,code,signal,error=null,ps=new Map(),evidenceError=null,rootStart;
  const notify=()=>{for(const observer of observers)observer();};
  const exit=new Promise(resolve=>{
    child.once('exit',(c,s)=>{exited=true;code=c;signal=s;resolve();notify();});
    child.once('error',e=>{error=String(e);exited=true;resolve();notify();});
  });
  child.once('close',()=>{closed=true;notify();});
  child.stdout.pipe(output,{end:false});child.stderr.pipe(output,{end:false});
  let peak=0,containerPeak=darwin?null:0,timedOut=false,cancelled=null,stopping,pending;
  const live=()=>[...owned.values()].filter(p=>alive(p,ps));
  const sample=()=>pending||=(async()=>{
    ps=await processes();
    if(rootStart===undefined&&!exited)rootStart=ps.get(child.pid)?.start;
    const ids=ownedProcessIds(ps,owned,child.pid,rootStart);
    let rss=0;for(const id of ids){const p=ps.get(id);owned.set(id,p);rss+=p.rss;}
    const cg=cgroup(),current=darwin?null:+(cg['memory.current']||0);peak=Math.max(peak,rss);if(!darwin)containerPeak=Math.max(containerPeak,current);
    samples.push({at:Date.now(),rss,container:current,pids:[...ids].filter(id=>ps.has(id))});
  })().catch(e=>{evidenceError||=String(e);}).finally(()=>{pending=null;notify();});
  const waitFor=(condition,ms,message)=>new Promise((resolve,reject)=>{
    const finish=error=>{clearTimeout(bound);observers.delete(check);error?reject(error):resolve();};
    const check=()=>{if(condition())finish();};
    const bound=setTimeout(()=>finish(Error(message)),ms);
    observers.add(check);check();
  });
  const stop=()=>stopping||=(async()=>{
    await sample();signalOwned(child,owned,ps,'SIGTERM',exited);
    const force=setTimeout(()=>{signalOwned(child,owned,ps,'SIGKILL',exited);void sample();},2000);
    try{
      // A runner's close/exit is not evidence that all its descendants exited.
      // Keep sampling the private group, including reparented descendants.
      await waitFor(()=>exited&&closed&&live().length===0,9000,'owned process group did not exit within cleanup bound');
    }finally{clearTimeout(force);}
  })();
  const stopSafely=()=>{void stop().catch(e=>{error||=String(e);signalOwned(child,owned,ps,'SIGKILL',exited);});};
  const onTerm=()=>{cancelled='SIGTERM';stopSafely();},onInt=()=>{cancelled='SIGINT';stopSafely();};
  process.on('SIGTERM',onTerm);process.on('SIGINT',onInt);
  const interval=setInterval(()=>{void sample();},100);
  const timer=setTimeout(()=>{timedOut=true;stopSafely();},deadline-started);timer.unref();
  try{
    await sample();await exit;await sample();
    if(live().length||!closed||stopping)await stop();
  }catch(e){error||=String(e);signalOwned(child,owned,ps,'SIGKILL',exited);}
  finally{
    clearInterval(interval);clearTimeout(timer);await sample();
    output.end();await once(output,'finish');
    process.off('SIGTERM',onTerm);process.off('SIGINT',onInt);
  }
  const survivors=live().map(p=>p.pid),after=cgroup();
  let activeSubtest=null;
  if(env.NX77_STATE_FILE)try{
    const rows=readFileSync(env.NX77_STATE_FILE,'utf8').trim().split('\n').map(s=>JSON.parse(s));
    activeSubtest=rows.findLast(r=>r.event==='fault-fired'||r.event==='consumer-start')?.name;
  }catch{/* A failure before the consumer starts has only TAP/exit evidence. */}
  error||=evidenceError;
  const diagnostics=failureEvidence({tap:readFileSync(join(dir,'output.tap'),'utf8'),exit:code??null,signal:signal??null,timeout:timedOut,error,
    cgroupBefore:before,cgroupAfter:after,caseOrder,activeSubtest:code!==0||signal?activeSubtest:null});
  const result={command,seed:'0x5eed1234 (unmodified runtime default)',started,ended:Date.now(),ms:Date.now()-started,
    exit:code??null,signal:signal??null,error:error??null,timeout:timedOut,cancelled,
    ...diagnostics,processTreeRssPeakBytes:peak,sampledContainerPeakBytes:containerPeak,cgroupBefore:before,cgroupAfter:after,
    processEvidence:darwin?'ps -axo pid,ppid,pgid,rss,stat,lstart':'/proc',memoryEvidence:darwin?'unavailable-on-darwin':'cgroup-v2',
    cleanup:{owned:[...owned.values()].map(({rss,...p})=>p),survivors,childExitAwaited:exited&&!error,childCloseAwaited:closed&&!error,
      groupExitAwaited:exited&&closed&&!survivors.length&&!evidenceError,scratchOwner:process.pid}};
  writeFileSync(join(dir,'summary.json'),JSON.stringify(result,null,2)+'\n');
  writeFileSync(join(dir,'memory.jsonl'),samples.map(s=>JSON.stringify(s)).join('\n')+'\n');
  return result;
}
