import {spawn} from 'node:child_process';
import {createWriteStream,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {once} from 'node:events';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const cgroup=()=>Object.fromEntries(['memory.current','memory.peak','memory.events'].map(key=>{
  try{return [key,readFileSync('/sys/fs/cgroup/'+key,'utf8').trim()];}catch{return [key,null];}
}));
function processes(){
  const rows=new Map();
  for(const name of readdirSync('/proc'))if(/^\d+$/.test(name))try{
    const stat=readFileSync(`/proc/${name}/stat`,'utf8'),f=stat.slice(stat.lastIndexOf(')')+2).split(' ');
    const rss=/^VmRSS:\s+(\d+)/m.exec(readFileSync(`/proc/${name}/status`,'utf8'));
    rows.set(+name,{pid:+name,ppid:+f[1],pgid:+f[2],start:f[19],state:f[0],rss:rss?+rss[1]*1024:0});
  }catch{/* A process exited between the two reads. */}
  return rows;
}
function alive(record){
  try{const s=readFileSync(`/proc/${record.pid}/stat`,'utf8'),f=s.slice(s.lastIndexOf(')')+2).split(' ');return f[19]===record.start&&f[0]!=='Z';}catch{return false;}
}
function signalOwned(child,owned,signal){
  try{process.kill(-child.pid,signal);}catch(error){if(error.code!=='ESRCH')throw error;}
  for(const record of owned.values())if(alive(record))try{process.kill(record.pid,signal);}catch(error){if(error.code!=='ESRCH')throw error;}
}

export function checkTap(tap,expected,names){
  assert.match(tap,/^TAP version 13$/m);
  const fields={};for(const m of tap.matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$/gm))fields[m[1]]=+m[2];
  assert.deepEqual(fields,{tests:expected,pass:expected,fail:0,cancelled:0,skipped:0,todo:0});
  assert.doesNotMatch(tap,/^\s*not ok\b|^\s*ok\b[^\n]*#\s*(?:SKIP|TODO)\b/im,'no masked nested failure');
  const actual=[...tap.matchAll(/^ok \d+ - (.+)$/gm)].map(m=>m[1]);
  assert.equal(actual.length,expected);assert.match(tap,new RegExp(`^1\\.\\.${expected}$`,'m'));
  if(names)assert.deepEqual(actual,names);
  return {counts:fields,names:actual};
}

export async function runProcess({command,dir,capMs,env={}}){
  const started=Date.now(),deadline=Math.min(started+capMs,+(process.env.NX77_JOB_END||Infinity)*1000-30000);
  assert.ok(deadline>started,'absolute job deadline exhausted');
  const childEnv={...process.env,...env,FORCE_COLOR:'0'};delete childEnv.NODE_TEST_CONTEXT;
  const before=cgroup(),owned=new Map(),samples=[];
  const output=createWriteStream(join(dir,'output.tap'),{flags:'wx'});
  const child=spawn(command[0],command.slice(1),{env:childEnv,detached:true,stdio:['ignore','pipe','pipe']});
  const closed=once(child,'close');child.stdout.pipe(output,{end:false});child.stderr.pipe(output,{end:false});
  let peak=0,containerPeak=0,timedOut=false,cancelled=null,stopping;
  const sample=()=>{
    const ps=processes(),ids=new Set([child.pid,...owned.keys()]);let changed=true;
    while(changed){const n=ids.size;for(const p of ps.values())if(ids.has(p.ppid)||p.pgid===child.pid)ids.add(p.pid);changed=ids.size!==n;}
    let rss=0;for(const id of ids){const p=ps.get(id);if(p&&(!owned.has(id)||owned.get(id).start===p.start)){owned.set(id,p);rss+=p.rss;}}
    const cg=cgroup(),current=+(cg['memory.current']||0);peak=Math.max(peak,rss);containerPeak=Math.max(containerPeak,current);
    samples.push({at:Date.now(),rss,container:current,pids:[...ids].filter(id=>ps.has(id))});
  };
  const stop=()=>stopping||=(async()=>{
    sample();signalOwned(child,owned,'SIGTERM');
    await Promise.race([closed,delay(2000)]);
    if([...owned.values()].some(alive))signalOwned(child,owned,'SIGKILL');
    await Promise.race([closed,delay(7000).then(()=>{throw Error('owned child did not close within cleanup bound');})]);
  })();
  const onTerm=()=>{cancelled='SIGTERM';void stop();},onInt=()=>{cancelled='SIGINT';void stop();};
  process.on('SIGTERM',onTerm);process.on('SIGINT',onInt);
  sample();const interval=setInterval(sample,100);
  const timer=setTimeout(()=>{timedOut=true;void stop();},deadline-started);timer.unref();
  let code,signal,error;
  try{[code,signal]=await closed;}catch(e){error=String(e);}
  finally{
    clearInterval(interval);clearTimeout(timer);sample();
    if([...owned.values()].some(alive))await stop();
    output.end();await once(output,'finish');
    process.off('SIGTERM',onTerm);process.off('SIGINT',onInt);
  }
  const survivors=[...owned.values()].filter(alive).map(p=>p.pid);
  const result={command,seed:'0x5eed1234 (unmodified runtime default)',started,ended:Date.now(),ms:Date.now()-started,
    exit:code??null,signal:signal??null,error:error??null,timeout:timedOut,cancelled,
    processTreeRssPeakBytes:peak,sampledContainerPeakBytes:containerPeak,cgroupBefore:before,cgroupAfter:cgroup(),
    cleanup:{owned:[...owned.values()].map(({rss,...p})=>p),survivors,childCloseAwaited:!error,scratchOwner:process.pid}};
  writeFileSync(join(dir,'summary.json'),JSON.stringify(result,null,2)+'\n');
  writeFileSync(join(dir,'memory.jsonl'),samples.map(s=>JSON.stringify(s)).join('\n')+'\n');
  return result;
}
