// Native, offline timing harness shared by trace.mjs and stress.mjs.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn, execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath, pathToFileURL} from 'node:url';

export const burnerPath=fileURLToPath(import.meta.url);
export function options(defaults, argv=process.argv.slice(2)) {
  const out={...defaults};
  for(let i=0;i<argv.length;i+=2) {
    const key=argv[i]?.replace(/^--/,'');
    if(!argv[i]?.startsWith('--') || !(key in defaults) || argv[i+1]===undefined) throw Error('Unknown/missing option '+argv[i]);
    out[key]=typeof defaults[key]==='number'?Number(argv[i+1]):argv[i+1];
    if(typeof defaults[key]==='number' && (!Number.isFinite(out[key]) || out[key]<0)) throw Error('Invalid '+key);
  }
  for(const key of ['runs','burners']) if(key in out && !Number.isInteger(out[key])) throw Error('Integer required: '+key);
  if('runs' in out && out.runs<1) throw Error('runs must be positive');
  return out;
}
export function json(file, value) {fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');}
export function read(file) {try{return fs.readFileSync(file,'utf8').trim();}catch{return null;}}
export function sha(file) {return createHash('sha256').update(fs.readFileSync(file)).digest('hex');}
export function cgroup() {
  const statAt=['/sys/fs/cgroup/cpu.stat','/sys/fs/cgroup/cpu/cpu.stat','/sys/fs/cgroup/cpu,cpuacct/cpu.stat'].find(p=>read(p)!==null);
  if(!statAt) return {version:null,cpuMax:null,stat:null,reason:'No readable cgroup CPU counters'};
  const version=statAt==='/sys/fs/cgroup/cpu.stat'?2:1, dir=path.dirname(statAt);
  const cpuMax=version===2?read(path.join(dir,'cpu.max')):
    [read(path.join(dir,'cpu.cfs_quota_us')),read(path.join(dir,'cpu.cfs_period_us'))].every(v=>v!==null)?
      read(path.join(dir,'cpu.cfs_quota_us'))+' '+read(path.join(dir,'cpu.cfs_period_us')):null;
  const stat=Object.fromEntries(read(statAt).split('\n').map(line=>{const [k,v]=line.trim().split(/\s+/);return [k,Number(v)];}));
  if(version===1 && Number.isFinite(stat.throttled_time)) stat.throttled_usec=stat.throttled_time/1000;
  return {version,path:dir,cpuMax,stat,reason:cpuMax===null?'CPU quota unavailable':null};
}
export function delta(before, after) {
  if(!before || !after) return null;
  return Object.fromEntries(Object.keys(after).filter(k=>Number.isFinite(before[k])&&Number.isFinite(after[k])).map(k=>[k,after[k]-before[k]]));
}
export function memory() {
  return {rss:process.memoryUsage().rss,peakRss:process.resourceUsage().maxRSS*1024,
    cgroupCurrent:read('/sys/fs/cgroup/memory.current'),cgroupPeak:read('/sys/fs/cgroup/memory.peak'),cgroupMax:read('/sys/fs/cgroup/memory.max')};
}
export function identity(root, file) {
  root=fs.realpathSync(root);
  const names=[...new Set(['js/act3d/chess-ai.js','js/shared/chess_rules.js','tests/fixtures/j13b_positions.mjs',file])];
  const hashes=Object.fromEntries(names.map(name=>[name,sha(path.join(root,name))]));
  let head=null,gitReason=null;
  try{head=execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();}
  catch{gitReason='Read-only archive has no Git metadata';}
  return {root,head,gitReason,hashes,rootHash:createHash('sha256').update(JSON.stringify(hashes)).digest('hex'),
    harnessHashes:Object.fromEntries(['burner.mjs','trace.mjs','stress.mjs'].map(name=>[name,sha(path.join(path.dirname(burnerPath),name))])),
    command:[process.execPath,...process.execArgv,...process.argv.slice(1)],runtime:process.versions,platform:process.platform,arch:process.arch,
    kernel:os.release(),nproc:Number(execFileSync('nproc',{encoding:'utf8'}).trim()),availableParallelism:os.availableParallelism(),
    cgroup:cgroup(),memory:memory(),utc:new Date().toISOString()};
}
export const alive=pid=>{try{process.kill(pid,0);return true;}catch(error){if(error.code==='ESRCH')return false;throw error;}};
function cpuMs(pid) {
  const value=read('/proc/'+pid+'/schedstat');
  return value===null?null:Number(value.split(/\s+/)[0])/1e6;
}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export function signalState() {
  const state={signal:null};
  state.handlers=Object.fromEntries(['SIGTERM','SIGINT'].map(signal=>[signal,()=>{state.signal??=signal;}]));
  for(const [signal,fn] of Object.entries(state.handlers)) process.on(signal,fn);
  state.close=()=>{for(const [signal,fn] of Object.entries(state.handlers))process.off(signal,fn);};
  return state;
}
export async function terminate(child, graceMs=5000) {
  if(child.exitCode!==null || child.signalCode!==null) return {pid:child.pid,escalated:false};
  child.kill('SIGTERM');
  const until=performance.now()+graceMs;
  while(child.exitCode===null && child.signalCode===null && performance.now()<until) await delay(20);
  const escalated=child.exitCode===null && child.signalCode===null;
  if(escalated) child.kill('SIGKILL');
  const killUntil=performance.now()+5000;
  while(child.exitCode===null && child.signalCode===null && performance.now()<killUntil) await delay(20);
  return {pid:child.pid,escalated,exit:child.exitCode,signal:child.signalCode};
}
export class Burners {
  constructor(count) {this.count=count;this.children=[];this.initial=null;}
  async start(state) {
    for(let i=0;i<this.count;i++) {
      if(state.signal) throw Error('Interrupted before burner start: '+state.signal);
      const child=spawn(process.execPath,[burnerPath,'--worker'],{stdio:['ignore','pipe','pipe']});
      this.children.push(child);
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('Burner readiness timeout')),10000);
        child.once('error',error=>{clearTimeout(timer);reject(error);});
        child.once('exit',(code,signal)=>{clearTimeout(timer);reject(Error('Burner exited before readiness '+code+'/'+signal));});
        child.stdout.once('data',data=>{clearTimeout(timer);try{const row=JSON.parse(String(data));if(row.pid!==child.pid)throw Error('PID mismatch');resolve();}catch(error){reject(error);}});
        child.stderr.resume();
      });
    }
    if(this.children.some(child=>!alive(child.pid))) throw Error('Burner missing after startup');
    this.initial=this.sample();
    return this.initial;
  }
  sample() {return {wall:performance.now(),pids:this.children.map(c=>({pid:c.pid,alive:alive(c.pid),cpuMs:cpuMs(c.pid)}))};}
  share(before, after) {
    const wallMs=after.wall-before.wall;
    return {wallMs,pids:after.pids.map((p,i)=>{const b=before.pids[i],used=p.cpuMs!==null&&b?.cpuMs!==null?p.cpuMs-b.cpuMs:null;
      return {...p,cpuAdvanceMs:used,percentOfOneCore:used===null?null:100*used/wallMs,reason:used===null?'/proc PID schedstat unavailable':null};})};
  }
  async stop() {
    const last=this.sample(), exits=[];
    for(const child of this.children) if(child.exitCode===null&&child.signalCode===null)child.kill('SIGTERM');
    for(const child of this.children)exits.push(await terminate(child));
    const pids=this.children.map(child=>({pid:child.pid,alive:alive(child.pid)}));
    return {exits,pids,allGone:pids.every(p=>!p.alive),escalated:exits.some(e=>e.escalated),share:this.initial?this.share(this.initial,last):null};
  }
}
export async function runChild(command, {root,tapFile,stderrFile,timeoutMs,deadline,state}) {
  const before=performance.now(), stdout=fs.openSync(tapFile,'w'), stderr=fs.openSync(stderrFile,'w');
  let child,stopReason=null,termination=null,spawnError=null;
  try {
    child=spawn(command[0],command.slice(1),{cwd:root,stdio:['ignore',stdout,stderr]});
    child.once('error',error=>{spawnError=String(error);});
    while(child.exitCode===null && child.signalCode===null && !spawnError) {
      if(state.signal) stopReason=state.signal;
      else if(performance.now()>=deadline) stopReason='block-timeout';
      else if(performance.now()-before>=timeoutMs) stopReason='run-timeout';
      if(stopReason){termination=await terminate(child);break;}
      await delay(100);
    }
    const tap=fs.readFileSync(tapFile,'utf8'), failures=[...tap.matchAll(/^not ok \d+ - (.+)$/gm)].map(m=>m[1]);
    const plan=/^1\.\.(\d+)$/m.exec(tap);
    return {command,cwd:root,pid:child.pid,exit:child.exitCode,signal:child.signalCode,spawnError,stopReason,termination,
      durationMs:performance.now()-before,failures,tapFile,stderrFile,planned:plan?Number(plan[1]):null,
      complete:!spawnError&&!stopReason&&child.signalCode===null&&!!plan,pidGone:child.pid?!alive(child.pid):true};
  } finally {
    if(child && child.exitCode===null && child.signalCode===null && !spawnError) await terminate(child);
    fs.closeSync(stdout);fs.closeSync(stderr);
  }
}
if(process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) {
  if(process.argv.length!==3 || process.argv[2]!=='--worker') throw Error('Usage: node burner.mjs --worker');
  process.stdout.write(JSON.stringify({pid:process.pid})+'\n');
  let accumulator=1;
  for(;;) {for(let i=0;i<1000000;i++){accumulator^=accumulator<<13;accumulator^=accumulator>>>17;accumulator^=accumulator<<5;}globalThis.e9Burner=accumulator;}
}
