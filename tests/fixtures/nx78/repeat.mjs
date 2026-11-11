// Fresh Node test processes, one complete entry at a time. No implicit retry.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {cases, checkTap, checkFixture, hash} from './evidence.mjs';

const root = fileURLToPath(new URL('../../../',import.meta.url));
const args = process.argv.slice(2), options = {};
for (let i=0;i<args.length;i+=2) {
  assert.ok(['--mode','--runs','--out'].includes(args[i]),`unknown argument ${args[i]}`);
  assert.ok(args[i+1],`missing value for ${args[i]}`);
  assert.equal(options[args[i]],undefined,`duplicate ${args[i]}`);
  options[args[i]] = args[i+1];
}
assert.ok(['isolated','contended'].includes(options['--mode']));
assert.equal(Number(options['--runs']),20,'NX78 complete batches require exactly twenty runs per entry');
assert.ok(options['--out']);
const mode = options['--mode'], out = path.resolve(options['--out']);
fs.mkdirSync(out,{recursive:true});
assert.equal(fs.readdirSync(out).length,0,'attempt destinations must be new');
const started = Date.now();
const jobEnd = Number(process.env.NX78_JOB_END || Math.floor(started/1000)+1800)*1000;
const deadline = Math.min(jobEnd-30000,started+1800000);
const entries = Object.keys(cases.entries);
const artifact = path.join(root,'content/cityx/traffic.json.gz'), gzipBefore = hash(artifact);
const cgroupDir = '/sys/fs/cgroup';
const cgroup = () => Object.fromEntries(['current','peak','events','max'].map(key=>{
  try { return [key,fs.readFileSync(`${cgroupDir}/memory.${key}`,'utf8').trim()]; }
  catch (error) { return [key,{unavailable:error.code}]; }
}));
const write = (file,data) => fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');
const active = new Map();
let cancellation = null;

function snapshot() {
  const rows=[];
  for (const pid of fs.readdirSync('/proc').filter(p=>/^\d+$/.test(p))) {
    try {
      const stat = fs.readFileSync(`/proc/${pid}/stat`,'utf8').replace(/^.*\) /,'').split(' ');
      const status = fs.readFileSync(`/proc/${pid}/status`,'utf8');
      rows.push({pid:Number(pid),ppid:Number(stat[1]),pgid:Number(stat[2]),
        start:stat[19],rssKiB:Number(status.match(/^VmRSS:\s+(\d+)/m)?.[1]||0),state:stat[0]});
    } catch (error) { if (!['ENOENT','ESRCH'].includes(error.code)) throw error; }
  }
  return rows;
}
function ownedRows(pid,owned) {
  const rows=snapshot();
  let changed=true;
  while (changed) {
    changed=false;
    for (const row of rows) if (!owned.has(row.pid) && (row.pgid===pid || owned.has(row.ppid))) {
      owned.set(row.pid,row.start); changed=true;
    }
  }
  return rows.filter(row=>owned.get(row.pid)===row.start);
}
function signalOwned(pid,owned,signal) {
  try { process.kill(-pid,signal); }
  catch (error) { if (error.code!=='ESRCH') throw error; }
  for (const row of ownedRows(pid,owned)) {
    try { process.kill(row.pid,signal); }
    catch (error) { if (error.code!=='ESRCH') throw error; }
  }
}
for (const signal of ['SIGTERM','SIGINT']) process.on(signal,()=>{
  cancellation=signal;
  for (const [pid,{owned}] of active) signalOwned(pid,owned,'SIGTERM');
});
const delay = ms => new Promise(resolve=>setTimeout(resolve,ms));

async function attempt(entry,index) {
  const tag = entry.includes('isolation')?'regression':'original';
  const dir = path.join(out,`${String(index).padStart(2,'0')}-${tag}`);
  fs.mkdirSync(dir);
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(),'nx78-run-'));
  const command = [process.execPath,'--import','./tests/net/register.mjs'];
  if (mode==='contended') command.push('--import','./tests/fixtures/nx78/contended.mjs');
  command.push('--test','--test-reporter=tap','--test-concurrency=1',entry);
  const env = {...process.env,TMPDIR:scratch,TMP:scratch,TEMP:scratch,
    NX78_STATE:path.join(dir,'fixture-state.json'),NX78_COMPETITOR_STATE:path.join(dir,'competitor-state.json')};
  delete env.NODE_TEST_CONTEXT;
  const log = fs.openSync(path.join(dir,'complete.tap'),'wx');
  const t0=Date.now();
  const row = {mode,index,entry,seed:cases.seed,schedule:cases.schedule,command,cwd:root,
    startedUtc:new Date(t0).toISOString(),scratch,capMs:Math.min(180000,deadline-t0),
    cgroupBefore:cgroup(),samples:[],treeRssPeakKiB:0,aggregateProcessTreePeakKiB:0,containerCurrentPeakBytes:0,
    timedOut:false,cancelled:null,errors:[]};
  write(path.join(dir,'started.json'),row);
  let child, owned=new Map(), result, sampleError;
  try {
    assert.ok(row.capMs>0,'absolute deadline reached before attempt');
    child=spawn(command[0],command.slice(1),{cwd:root,env,detached:true,stdio:['ignore',log,log]});
    row.pid=child.pid; row.pgid=child.pid;
    const done=new Promise(resolve=>{
      child.once('error',error=>resolve({code:null,signal:null,error:error.message}));
      child.once('close',(code,signal)=>resolve({code,signal}));
    });
    active.set(child.pid,{owned});
    const sample=()=>{
      try {
        const members=ownedRows(child.pid,owned);
        const rss=members.reduce((sum,p)=>sum+p.rssKiB,0),cg=cgroup();
        const runnerRss=Number(fs.readFileSync('/proc/self/status','utf8').match(/^VmRSS:\s+(\d+)/m)?.[1]||0);
        row.treeRssPeakKiB=Math.max(row.treeRssPeakKiB,rss);
        row.aggregateProcessTreePeakKiB=Math.max(row.aggregateProcessTreePeakKiB,rss+runnerRss);
        if (typeof cg.current==='string') row.containerCurrentPeakBytes=Math.max(row.containerCurrentPeakBytes,Number(cg.current));
        row.samples.push({ms:Date.now()-t0,rssKiB:rss,runnerRssKiB:runnerRss,aggregateRssKiB:rss+runnerRss,containerCurrent:cg.current,members:members.map(p=>({pid:p.pid,pgid:p.pgid,rssKiB:p.rssKiB,state:p.state}))});
      } catch (error) { sampleError=error; }
    };
    sample();
    const monitor=setInterval(sample,100);
    const stop=setTimeout(()=>{
      row.timedOut=true; signalOwned(child.pid,owned,'SIGTERM');
    },row.capMs);
    const kill=setTimeout(()=>signalOwned(child.pid,owned,'SIGKILL'),row.capMs+5000);
    // Cancellation must escalate even when a child ignores TERM.
    const cancel=setInterval(()=>{
      if (!cancellation) return;
      row.cancelled ??= {signal:cancellation,at:Date.now()};
      if (Date.now()-row.cancelled.at>=5000) signalOwned(child.pid,owned,'SIGKILL');
    },100);
    result=await done;
    clearInterval(monitor); clearInterval(cancel); clearTimeout(stop); clearTimeout(kill);
    sample();
    row.exit=result.code; row.signal=result.signal; row.spawnError=result.error??null;
    if (sampleError) row.errors.push(`monitor: ${sampleError.stack}`);
    // Reap the recorded group and any detached descendants before deleting scratch.
    let remaining=ownedRows(child.pid,owned);
    row.remainingAtClose=remaining;
    if (remaining.length) {
      signalOwned(child.pid,owned,'SIGTERM');
      const termEnd=Date.now()+5000;
      while (remaining.length&&Date.now()<termEnd) { await delay(50); remaining=ownedRows(child.pid,owned); }
      if (remaining.length) signalOwned(child.pid,owned,'SIGKILL');
      const killEnd=Date.now()+4000;
      while (remaining.length&&Date.now()<killEnd) { await delay(50); remaining=ownedRows(child.pid,owned); }
    }
    row.remainingAfterCleanup=remaining;
    row.ownedPids=[...owned].map(([pid,start])=>({pid,start}));
    assert.equal(remaining.length,0,'owned processes remain after cleanup');
    assert.equal(row.timedOut,false); assert.equal(row.cancelled,null);
    assert.equal(result.error,undefined,'spawn initialization');
    assert.equal(result.signal,null,'consumer signal'); assert.equal(result.code,0,'consumer exit');
    row.tap=checkTap(fs.readFileSync(path.join(dir,'complete.tap'),'utf8'),entry);
    if (tag==='regression') row.fixture=checkFixture(env.NX78_STATE,{regression:true});
    if (mode==='contended') row.competitor=checkFixture(env.NX78_COMPETITOR_STATE,{contended:true});
    assert.equal(hash(artifact),gzipBefore,'checked-in gzip bytes changed');
    row.scratchEntriesBeforeRemoval=fs.readdirSync(scratch);
    assert.deepEqual(row.scratchEntriesBeforeRemoval,[],'fixture scratch leaked');
  } catch (error) { row.errors.push(error.stack??String(error)); }
  finally {
    if (child) active.delete(child.pid);
    fs.closeSync(log);
    if (row.remainingAfterCleanup?.length===0) {
      fs.rmSync(scratch,{recursive:true}); row.scratchRemoved=!fs.existsSync(scratch);
    } else { row.scratchRemoved=false; row.errors.push('scratch retained: process ownership was not cleared'); }
    row.seconds=(Date.now()-t0)/1000; row.cgroupAfter=cgroup();
    row.ok=row.errors.length===0&&row.scratchRemoved;
    write(path.join(dir,'summary.json'),row);
    fs.appendFileSync(path.join(out,'summary.jsonl'),JSON.stringify({...row,samples:undefined})+'\n');
  }
  console.log(`${mode} ${index}/20 ${tag} exit=${row.exit} signal=${row.signal} tests=${row.tap?.count??'incomplete'} seconds=${row.seconds.toFixed(3)} rssKiB=${row.treeRssPeakKiB} cleanup=${row.scratchRemoved} ok=${row.ok}`);
  return row;
}

const initial = {mode,runs:20,entries,seed:cases.seed,schedule:cases.schedule,
  startedUtc:new Date(started).toISOString(),deadlineUtc:new Date(deadline).toISOString(),
  processTreeSamplingMs:100,rssMethod:'sum VmRSS for owned process group and observed descendants; sampled, not exact instantaneous peak',
  containerMemory:'cgroup memory.current sampled; memory.peak is lifetime high-water and never reset',cgroupBefore:cgroup(),gzipBefore};
write(path.join(out,'batch-start.json'),initial);
const rows=[];
try {
  outer: for (let i=1;i<=20;i++) for (const entry of entries) {
    const row=await attempt(entry,i); rows.push(row);
    if (!row.ok||cancellation||Date.now()>deadline) break outer;
  }
} catch (error) { initial.fatal=error.stack??String(error); }
finally {
  for (const [pid,{owned}] of active) signalOwned(pid,owned,'SIGKILL');
  const summary={...initial,completedUtc:new Date().toISOString(),seconds:(Date.now()-started)/1000,
    attempts:rows.length,expectedAttempts:40,counts:Object.fromEntries(entries.map(entry=>[entry,rows.filter(row=>row.entry===entry&&row.ok).length])),
    failed:rows.filter(row=>!row.ok).map(row=>({entry:row.entry,index:row.index,errors:row.errors})),
    cgroupAfter:cgroup(),gzipAfter:hash(artifact),
    ok:!initial.fatal&&!cancellation&&rows.length===40&&rows.every(row=>row.ok)&&hash(artifact)===gzipBefore};
  write(path.join(out,'batch.json'),summary);
  if (!summary.ok) process.exitCode=1;
}
