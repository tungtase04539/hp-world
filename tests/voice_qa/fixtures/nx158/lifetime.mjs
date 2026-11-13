import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import childProcess,{spawnSync} from 'node:child_process';
import {AsyncLocalStorage} from 'node:async_hooks';
import {syncBuiltinESMExports} from 'node:module';
import {fileURLToPath} from 'node:url';
import {processInfo} from '../../../../tools/qa/proc_tree.mjs';

const registry=new Set(),context=new AsyncLocalStorage();
const rawSpawn=childProcess.spawn;
const worker=fileURLToPath(new URL('./worker.mjs',import.meta.url));
const guard=fileURLToPath(new URL('./node-guard.mjs',import.meta.url));
const calibrationCase='CLI host calibration runs injected fresh variant recognition, saves intended-reason matrix and stays PARTIAL';
let selectedCase,selectedFailure,selectedFinished=false,spawnObserverInstalled=false;
const marker='.nx158-owner';
process.once('exit',()=>{for(const owner of registry)owner.killNow();});

export class FixtureFailure extends Error {
  constructor(code,stage,cause){super(`NX158 ${code} at ${stage}${cause?': '+cause.message:''}`,{cause});this.name='FixtureFailure';this.code=code;this.stage=stage;}
}

// Only exact PIDs announced by an owned child are inspected. No process-table scan.
export async function pidDead(pid){
  try{process.kill(pid,0);}catch(e){if(e.code==='ESRCH')return true;throw e;}
  if(process.platform==='linux'&&fs.existsSync('/proc')){
    try{const stat=await fsp.readFile(`/proc/${pid}/stat`,'utf8');return stat.slice(stat.lastIndexOf(')')+2).startsWith('Z ');}
    // Linux can return either error when the process exits during the read.
    // Recheck the exact PID so a still-live process is never declared reaped.
    catch(e){if(e.code!=='ENOENT'&&e.code!=='ESRCH')throw e;try{process.kill(pid,0);}catch(gone){if(gone.code==='ESRCH')return true;throw gone;}}
  }
  if(process.platform==='darwin'){const s=processInfo(pid)?.state;return s==null||s==='Z';}
  return false;
}

function signalGroup(pid,signal){
  if(!Number.isSafeInteger(pid)||pid<=1)throw Error('Invalid owned PID');
  try{process.kill(-pid,signal);}catch(e){if(e.code!=='ESRCH')throw e;}
}

async function windowsKill(pid){
  await new Promise((resolve,reject)=>{
    const killer=rawSpawn('taskkill',['/pid',String(pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});
    const timer=setTimeout(()=>{killer.kill('SIGKILL');reject(new FixtureFailure('CLEANUP_TIMEOUT','taskkill'));},2000);
    killer.once('error',e=>{clearTimeout(timer);reject(e);});
    // A process that already exited can make taskkill nonzero; reap verification decides.
    killer.once('close',()=>{clearTimeout(timer);resolve();});
  });
}

export class Lifetime {
  constructor({signal,timeoutMs=30000,graceMs=400,reapMs=4000,onEvent=()=>{}}={}){
    this.controller=new AbortController();this.signal=this.controller.signal;
    this.children=new Set();this.roots=new Map();this.timers=new Set();this.observers=new Set();
    this.tasks=new Set();this.disposers=[];this.events=[];this.errors=[];this.graceMs=graceMs;this.reapMs=reapMs;
    this.onEvent=onEvent;this.closed=false;this.closing=null;registry.add(this);
    this.deadline=this.timer(()=>this.abort(new FixtureFailure('DEADLINE','fixture')),timeoutMs);
    if(signal){const abort=()=>this.abort(new FixtureFailure('ABORT','test',signal.reason));signal.addEventListener('abort',abort,{once:true});this.disposers.push(()=>signal.removeEventListener('abort',abort));if(signal.aborted)abort();}
  }
  event(event,data={}){
    const row={event,atMs:performance.now(),ownerPid:process.pid,...data};this.events.push(row);
    try{this.onEvent(row);}catch(error){this.errors.push(error);}
    if(process.env.NX158_TRACE)try{fs.appendFileSync(process.env.NX158_TRACE,JSON.stringify(row)+'\n');}catch(error){this.errors.push(error);}
  }
  timer(fn,ms){const timer=setTimeout(()=>{this.timers.delete(timer);fn();},ms);this.timers.add(timer);return timer;}
  clear(timer){clearTimeout(timer);this.timers.delete(timer);}
  check(stage){if(this.signal.aborted)throw new FixtureFailure(this.signal.reason?.code||'ABORT',stage,this.signal.reason);if(this.closed)throw new FixtureFailure('CLOSED',stage);}
  abort(reason=new FixtureFailure('ABORT','fixture')){
    if(this.signal.aborted)return;this.clear(this.deadline);this.controller.abort(reason);this.event('abort',{code:reason.code,stage:reason.stage});
    if(process.platform!=='win32')for(const record of this.children)if(!record.didClose||!record.eof)record.signal('SIGTERM');
  }
  defer(fn){this.disposers.push(fn);}
  track(promise){this.tasks.add(promise);promise.then(()=>this.tasks.delete(promise),()=>this.tasks.delete(promise));return promise;}
  wait(promise,{stage,timeoutMs=5000,dispose=()=>{}}={}){
    this.check(stage);
    return new Promise((resolve,reject)=>{
      let done=false,timer;
      const finish=(fn,value)=>{if(done)return;done=true;this.clear(timer);this.signal.removeEventListener('abort',abort);try{dispose();}catch(error){this.errors.push(error);if(fn===resolve){fn=reject;value=error;}}fn(value);};
      const abort=()=>finish(reject,new FixtureFailure(this.signal.reason?.code||'ABORT',stage,this.signal.reason));
      timer=this.timer(()=>{const error=new FixtureFailure('TIMEOUT',stage);finish(reject,error);this.abort(error);},timeoutMs);
      this.signal.addEventListener('abort',abort,{once:true});
      Promise.resolve(promise).then(v=>finish(resolve,v),e=>finish(reject,e));
      if(this.signal.aborted)abort();
    });
  }
  gate(stage){
    let release;const promise=new Promise(resolve=>release=resolve);this.defer(release);
    return {release,wait:()=>this.wait(promise,{stage})};
  }
  mutexAttempt(root){
    this.check('mutex:attempt');const target=path.join(root,'qa/generation.lock');
    if(![...this.roots.keys()].some(owned=>target.startsWith(owned+path.sep)))throw new FixtureFailure('OWNERSHIP','mutex:attempt');
    const attempted=this.gate('mutex:contended'),original=fsp.mkdir;
    const observed=async(...args)=>{try{return await original(...args);}catch(error){if(args[0]===target&&error.code==='EEXIST'){this.event('mutex-contended',{stage:'mutex:contended',target});attempted.release();}throw error;}};
    const observer={close:()=>{if(fsp.mkdir===observed)fsp.mkdir=original;this.observers.delete(observer);}};
    fsp.mkdir=observed;this.observers.add(observer);this.defer(observer.close);
    return {wait:attempted.wait,close:observer.close};
  }
  async delay(ms,stage='delay'){
    let timer;await this.wait(new Promise(resolve=>{timer=this.timer(resolve,ms);}),{stage,timeoutMs:ms+5000,dispose:()=>this.clear(timer)});
  }
  tempRoot(prefix='voice-qa-'){
    this.check('root:create');const parent=fs.realpathSync(os.tmpdir()),root=fs.mkdtempSync(path.join(parent,prefix));
    // Registration is synchronous, before any setup can await or throw.
    const stat=fs.lstatSync(root),token=randomUUID();this.roots.set(root,{dev:stat.dev,ino:stat.ino,token});
    try{fs.writeFileSync(path.join(root,marker),token,{flag:'wx'});}catch(e){this.errors.push(e);throw e;}
    this.event('root-created',{root});return root;
  }
  async removeRoots(){
    for(const [root,owned] of this.roots){
      let stat;try{stat=await fsp.lstat(root);}catch(e){if(e.code==='ENOENT'){this.event('root-removed',{root,alreadyAbsent:true});continue;}throw e;}
      if(stat.isSymbolicLink()||!stat.isDirectory()||stat.dev!==owned.dev||stat.ino!==owned.ino||await fsp.readFile(path.join(root,marker),'utf8')!==owned.token)throw new FixtureFailure('OWNERSHIP','root:remove');
      await fsp.rm(root,{recursive:true,force:true});this.event('root-removed',{root});
    }
    this.roots.clear();
  }
  spawn(command,args,{stage='worker',env=process.env,cwd,ipc=false,inheritFds=[]}={}){
    this.check(stage);
    const child=rawSpawn(command,args,{cwd,env,detached:process.platform!=='win32',windowsHide:true,stdio:['ignore','pipe','pipe','pipe',...(ipc?['ipc']:[]),...inheritFds]});
    return this.adopt(child,stage);
  }
  adopt(child,stage){
    const record=new OwnedChild(this,child,stage);this.children.add(record); // Before readiness is awaited.
    this.event('spawn',{stage,pid:child.pid});return record;
  }
  worker(mode='hang',options={}){const env={...(options.env||process.env),NX158_PARENT_PID:String(process.pid)};delete env.NODE_TEST_CONTEXT;return this.spawn(process.execPath,[...(options.nodeArgs||[]),worker,mode,...(options.args||[])],{...options,env,ipc:true});}
  async command(command,args,{stage='command',timeoutMs=10000,...options}={}){
    const record=this.spawn(command,command===process.execPath?['--import',guard,...args]:args,{...options,stage});
    const result=await this.wait(record.exited,{stage:stage+':exit',timeoutMs});
    await this.wait(record.finished,{stage:stage+':eof',timeoutMs});
    if(record.failure||result.code!==0)throw new FixtureFailure('NONZERO',stage,record.failure||Error(`Subprocess exit ${result.code}: ${record.stderr}`));
    return {stdout:Buffer.from(record.stdout),stderr:record.stderr,...result,pid:record.pid};
  }
  killNow(){
    for(const record of this.children)if(!record.reapedConfirmed)for(const pid of record.pids){
      if(process.platform==='win32')try{spawnSync('taskkill',['/pid',String(pid),'/T','/F'],{windowsHide:true,stdio:'ignore',timeout:2000});}catch{}
      else try{signalGroup(pid,'SIGKILL');}catch{}
    }
  }
  async until(predicate,ms,stage){
    const end=performance.now()+ms;
    do{if(await predicate())return;await new Promise(resolve=>this.timer(resolve,20));}while(performance.now()<end);
    throw new FixtureFailure('CLEANUP_TIMEOUT',stage);
  }
  close(){
    if(this.closing)return this.closing;
    this.closing=(async()=>{
      this.abort(new FixtureFailure('ABORT','cleanup'));
      for(const dispose of this.disposers.splice(0).reverse())try{await dispose();}catch(e){this.errors.push(e);}
      const results=await Promise.allSettled([...this.children].map(record=>record.stop()));
      for(const r of results)if(r.status==='rejected')this.errors.push(r.reason);
      let tasksReaped=true;try{await this.until(()=>this.tasks.size===0,this.reapMs,'tasks:reap');}catch(e){tasksReaped=false;this.errors.push(e);}
      for(const timer of this.timers)this.clear(timer);
      for(const observer of [...this.observers])try{observer.close();this.observers.delete(observer);}catch(error){this.errors.push(error);}
      // Never remove a root while an owned process or operation might still write to it.
      const childrenReaped=results.every(r=>r.status==='fulfilled');
      if(childrenReaped&&tasksReaped&&!this.observers.size)try{await this.removeRoots();}catch(e){this.errors.push(e);}
      this.closed=true;this.event('closed',{timers:this.timers.size,observers:this.observers.size,errors:this.errors.map(String)});
      if(childrenReaped&&tasksReaped&&!this.roots.size)registry.delete(this);return this.errors;
    })();return this.closing;
  }
  async run(fn){
    // Test cancellation may invoke after() while the body is still unwinding.
    // Keep that body owned until its final I/O and finally blocks have drained.
    const action=this.track(Promise.resolve().then(()=>fn(this)));
    let result,primary;try{result=await action;if(this.signal.aborted&&this.signal.reason?.stage!=='cleanup')throw this.signal.reason;}catch(e){primary=e;}
    let errors;try{errors=await this.close();}catch(error){this.killNow();errors=[error];}
    if(primary){if(errors.length)primary.cleanupErrors=errors;throw primary;}
    if(errors.length)throw new AggregateError(errors,'NX158 cleanup failed');return result;
  }
}

class OwnedChild {
  constructor(owner,child,stage){
    this.owner=owner;this.child=child;this.pid=child.pid;this.stage=stage;this.pids=new Set(child.pid?[child.pid]:[]);
    this.messages=[];this.listeners=new Set();this.signals=new Set();this.eof=false;this.didExit=false;this.stdout='';this.stderr='';
    this.exited=new Promise(resolve=>{child.once('exit',(code,signal)=>{this.didExit=true;this.result={code,signal};owner.event('exit',{stage,pid:this.pid,code,signal});resolve(this.result);});child.once('error',error=>{this.failure=error;this.didExit=true;this.result={code:-1};resolve(this.result);});});
    this.finished=new Promise(resolve=>child.once('close',()=>{this.didClose=true;resolve();}));
    const held=child.stdio[3]||child.stdout;held.on('end',()=>{this.eof=true;owner.event('eof',{stage,pid:this.pid});});held.on('error',e=>{this.failure=e;});held.resume();
    // Observing a product-owned pipe must not change its encoding or steal bytes.
    for(const [stream,key] of [[child.stdout,'stdout'],[child.stderr,'stderr']]){stream.on('error',e=>{this.failure=e;});stream.on('data',data=>{this[key]=(this[key]+data.toString()).slice(0,1024*1024);if(this.stdout.length+this.stderr.length>=1024*1024){this.failure=new FixtureFailure('OUTPUT_LIMIT',stage);owner.abort(this.failure);}});}
    child.on('message',message=>{
      if(!message||typeof message.type!=='string')return;
      for(const pid of message.pids||[])if(Number.isSafeInteger(pid)&&pid>1&&pid!==process.pid)this.pids.add(pid);else{this.failure=new FixtureFailure('PID',stage);owner.abort(this.failure);return;}
      for(const pid of message.releasedPids||[]){
        if(message.verified!==true||message.eof!==true||pid===this.pid||!this.pids.has(pid)){this.failure=new FixtureFailure('PID_RELEASE',stage);owner.abort(this.failure);return;}
        this.pids.delete(pid);
      }
      this.messages.push(message);owner.event(message.type,{stage,pid:this.pid,...message});for(const listener of this.listeners)listener(message);
    });
    // Release completed group identities promptly, before the OS can reuse a PID.
    owner.track(this.finished.then(()=>this.reaped()).catch(e=>{this.failure=e;}));
  }
  message(type,{timeoutMs=5000,stage=this.stage+':'+type}={}){
    this.owner.check(stage);
    const found=this.messages.find(message=>message.type===type);if(found)return Promise.resolve(found);
    let listener;const promise=new Promise((resolve,reject)=>{
      listener=message=>{if(message.type===type)resolve(message);};this.listeners.add(listener);
      this.exited.then(()=>{if(!this.messages.some(message=>message.type===type))reject(new FixtureFailure('NONZERO',stage,this.failure));});
    });
    const observer={close:()=>this.listeners.delete(listener)};this.owner.observers.add(observer);
    return this.owner.wait(promise,{stage,timeoutMs,dispose:()=>{observer.close();this.owner.observers.delete(observer);}});
  }
  send(message){if(this.child.connected)this.child.send(message,error=>{if(error)this.failure=error;});}
  signal(signal){if(this.reapedConfirmed||this.signals.has(signal))return;this.signals.add(signal);for(const pid of this.pids)try{signalGroup(pid,signal);}catch(e){this.failure=e;}this.owner.event(signal==='SIGKILL'?'kill':'term',{stage:this.stage,pids:[...this.pids]});}
  async reaped(){if(this.reapedConfirmed)return true;this.reapedConfirmed=this.didExit&&this.didClose&&this.eof&&(await Promise.all([...this.pids].map(pidDead))).every(Boolean);return this.reapedConfirmed;}
  stop(){
    if(this.stopping)return this.stopping;
    this.stopping=(async()=>{
      if(!await this.reaped()){
        if(process.platform==='win32')await Promise.all([...this.pids].map(windowsKill));else this.signal('SIGTERM');
        try{await this.owner.until(()=>this.reaped(),this.owner.graceMs,this.stage+':term');}
        catch(e){if(e.code!=='CLEANUP_TIMEOUT')throw e;if(process.platform==='win32')await Promise.all([...this.pids].map(windowsKill));else this.signal('SIGKILL');await this.owner.until(()=>this.reaped(),this.owner.reapMs,this.stage+':reap');}
      }
      if(this.child.connected)this.child.disconnect();for(const stream of new Set([this.child.stdin,this.child.stdout,this.child.stderr,this.child.stdio[3]].filter(Boolean)))stream.destroy();
      this.listeners.clear();this.child.removeAllListeners('message');this.owner.event('reaped',{stage:this.stage,pids:[...this.pids],eof:this.eof});
    })();return this.stopping;
  }
}

// Every fixture executable calls this before starting async setup. Wrappers kill
// their own registered groups on orphaning; leaf workers exit within 250 ms.
export function orphanWatchdog(cleanup=()=>{},parent=process.ppid){
  if(process.platform!=='win32'&&(process.ppid<=1||process.ppid!==parent)){cleanup();process.exit(86);}
  const timer=setInterval(()=>{if(process.ppid!==parent){clearInterval(timer);cleanup();process.exit(86);}},250);timer.unref();
  const stop=()=>clearInterval(timer);process.once('exit',stop);return ()=>{stop();process.removeListener('exit',stop);};
}
export function installNodeGuard(){
  // The direct command is its own detached group. An inherited Node test
  // subprocess is not a group leader, so ESRCH for its own PID is harmless.
  return orphanWatchdog(()=>{if(process.platform!=='win32')try{signalGroup(process.pid,'SIGKILL');}catch{}});
}

export const fixture=()=>{const owner=context.getStore();if(!owner)throw Error('No NX158 fixture lifetime');return owner;};
function observeProductSpawns(){
  if(spawnObserverInstalled)return;spawnObserverInstalled=true;
  childProcess.spawn=(...args)=>{
    const child=rawSpawn(...args),owner=context.getStore();
    if(owner&&child.stdout&&child.stderr){
      const record=owner.adopt(child,'product-subprocess');
      if(process.env.NX158_HOST_CASE&&process.connected&&child.pid){
        process.send({type:'owned-child',pids:[child.pid]},()=>{});
        owner.track(record.finished.then(async()=>{
          if(await record.reaped()&&process.connected)process.send({type:'released-child',releasedPids:[child.pid],verified:true,eof:record.eof},()=>{});
        }).catch(error=>{owner.errors.push(error);}));
      }
    }
    return child;
  };
  syncBuiltinESMExports();
}
export async function runSelectedHostCase(){if(!selectedCase)throw Error('NX158 host case was not registered');await selectedCase;if(selectedFailure)throw selectedFailure;if(!selectedFinished)throw new FixtureFailure('INCOMPLETE','host-case');return process.exitCode||0;}
function profileArgs(){
  const args=[];
  for(let i=0;i<process.execArgv.length;i++){
    const arg=process.execArgv[i];
    if(arg==='--cpu-prof'||arg.startsWith('--import='))args.push(arg);
    else if(arg.startsWith('--cpu-prof-')){args.push(arg);if(!arg.includes('=')&&process.execArgv[i+1])args.push(process.execArgv[++i]);}
    else if(arg==='--import'&&process.execArgv[i+1])args.push(arg,process.execArgv[++i]);
  }
  return args;
}
export function lifetimeTest(nativeTest){
  observeProductSpawns();
  const deadline=Date.now()+750000;
  return (title,fn)=>{
    if(process.env.NX158_HOST_CASE&&process.env.NX158_HOST_CASE!==title)return;
    const result=nativeTest(title,{timeout:Math.max(1,deadline-Date.now())},async t=>{
      const remaining=Math.max(1,deadline-Date.now()),owner=new Lifetime({signal:t.signal,timeoutMs:remaining});
      t.after(async()=>{const errors=await owner.close();if(errors.length)throw new AggregateError(errors,'NX158 cleanup failed');});
      try{return await context.run(owner,()=>owner.run(async()=>{
        if(title!==calibrationCase||process.env.NX158_HOST_CASE)return fn(t);
        // The CPU-heavy original body and all its assertions execute in an owned
        // process. Cancellation can stop it even while synchronous analysis runs.
        const root=owner.tempRoot('voice-qa-case-'),child=owner.worker('host-case',{stage:'fresh-calibration',args:[title],nodeArgs:profileArgs(),env:{...process.env,TMPDIR:root,NX158_HOST_CASE:title}});
        await child.message('ready');const exit=await owner.wait(child.exited,{stage:'fresh-calibration:exit',timeoutMs:remaining});
        await owner.wait(child.finished,{stage:'fresh-calibration:eof'});
        if(child.failure||exit.code!==0)throw new FixtureFailure('NONZERO','fresh-calibration',child.failure||Error(child.stdout+'\n'+child.stderr));
        t.diagnostic('NX158 owned calibration body passed; '+JSON.stringify({pid:child.pid,eof:child.eof}));
      }));}catch(error){if(process.env.NX158_HOST_CASE===title)selectedFailure=error;throw error;}
      finally{if(process.env.NX158_HOST_CASE===title)selectedFinished=true;}
    });
    if(process.env.NX158_HOST_CASE===title)selectedCase=result;return result;
  };
}
