import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {listProcesses,terminateProcessGroup} from '../../../tools/qa/proc_tree.mjs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {cgroupProcs,fixtureMemory} from '../nx80/memory.mjs';

export const root=fileURLToPath(new URL('../../../',import.meta.url));
export const originals=['tests/gfx_xb1_gate.test.mjs','tests/gfx_xb1_kits.test.mjs','tests/gfx_xb5b2_contract.test.mjs'];
export const regression='tests/nx82_gfx_contract_fixture_lifetime.test.mjs';
export const expected=Object.fromEntries([...originals,regression].map(file=>[file,JSON.parse(fs.readFileSync(new URL('./'+path.basename(file).replace('.test.mjs','.inventory.json'),import.meta.url)))]));
export const command=file=>['--import','./tests/net/register.mjs','--import','./tests/fixtures/nx82/worker_schedule.mjs','--test','--test-concurrency=1','--test-reporter=tap',file];
export function cleanEnv(extra={}){
 const env={...process.env};
 for(const k of Object.keys(env))if(k.startsWith('NODE_TEST_')||k.startsWith('NX82_')||['NODE_OPTIONS','XB1_METRICS'].includes(k))delete env[k];
 return {...env,...extra};
}
export function digest(){
 const files=[...originals,regression,...fs.readdirSync(path.join(root,'tests/fixtures/nx82')).filter(f=>f.endsWith('.mjs')||f.endsWith('.json')).map(f=>'tests/fixtures/nx82/'+f)].sort();
 const hashes=Object.fromEntries(files.map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')]));
 return {files:hashes,sha256:createHash('sha256').update(JSON.stringify(hashes)).digest('hex')};
}
export function inventory(tap){
 const names=[...tap.matchAll(/^# Subtest: (.+)$/gm)].map(m=>m[1]);
 const skips=[...tap.matchAll(/^ok \d+ - (.*?) # SKIP(?: (.*))?$/gm)].map(m=>({name:m[1],reason:m[2]||''}));
 const counts=Object.fromEntries([...tap.matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$/gm)].map(m=>[m[1],Number(m[2])]));
 return {names,skips,counts};
}
const cgroup='/sys/fs/cgroup/';
function readValue(file){try{return fs.readFileSync(file,'utf8').trim();}catch{return null;}}
function processTable(){
 return [...listProcesses().values()].map(({pid,ppid,pgid,state,start,rssKiB})=>
  ({pid,ppid,group:pgid,state,start,rss:rssKiB*1024}));
}
function processes(group){return processTable().filter(p=>p.group===group);}
function ownedTree(groups,tracked=new Map()){
 const table=processTable(),pids=new Set(table.filter(p=>groups.includes(p.group)||tracked.get(p.pid)===p.start).map(p=>p.pid));
 let added=true;
 while(added){added=false;for(const p of table)if(pids.has(p.ppid)&&!pids.has(p.pid)){pids.add(p.pid);added=true;}}
 const members=table.filter(p=>pids.has(p.pid));
 for(const p of members)tracked.set(p.pid,p.start);
 return members;
}
async function stopOwned(child,close){
 const until=performance.now()+6000;
 for(const signal of ['SIGTERM','SIGKILL']){
  if(!processes(child.pid).length)break;
  try{process.kill(-child.pid,signal);}catch(error){if(error.code!=='ESRCH')throw error;}
  const phaseEnd=Math.min(until,performance.now()+2000);
  while(processes(child.pid).length&&performance.now()<phaseEnd)await new Promise(resolve=>setTimeout(resolve,25));
 }
 await close;
 return processes(child.pid);
}
export async function runFile(file,{label=file.replaceAll('/','_'),out,env={},contended=false,deadlineMs=600000}={}){
 assert.ok(deadlineMs<=600000);
 out??=fs.mkdtempSync(path.join(os.tmpdir(),'nx82-evidence-'));
 fs.mkdirSync(out,{recursive:true});
 const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'nx82-owned-')),temp=path.join(scratch,'tmp');fs.mkdirSync(temp);
 const contention=[];let fixture=null,fixtureClose=null,child,childClose,poll,timer,escalation,tapFd,resFd,monitorError;
 try{
 if(contended){
  fixture=spawn(process.execPath,['./tests/fixtures/nx82/contention.mjs'],{cwd:root,env:cleanEnv({TMPDIR:temp}),detached:true,stdio:['ignore','ignore','ignore','ipc']});
  fixtureClose=new Promise(resolve=>fixture.once('close',(code,signal)=>resolve({code,signal})));
  try{await new Promise((resolve,reject)=>{
   const readyDeadline=setTimeout(()=>reject(Error('NX82 contention barrier deadline')),10000);
   fixture.on('message',m=>{contention.push(m);if(m.kind==='ready'){clearTimeout(readyDeadline);resolve();}});
   fixture.once('error',e=>{clearTimeout(readyDeadline);reject(e);});
   fixture.once('exit',()=>{clearTimeout(readyDeadline);reject(Error('NX82 fixture exited before release'));});
  });}catch(error){await stopOwned(fixture,fixtureClose);fs.rmSync(scratch,{recursive:true,force:true});throw error;}
 }
 const events=path.join(out,label+'.events.jsonl'),tapFile=path.join(out,label+'.tap'),resourceFile=path.join(out,label+'.resources.jsonl');
 fs.writeFileSync(events,'');tapFd=fs.openSync(tapFile,'w');resFd=fs.openSync(resourceFile,'w');
 const args=command(file),started=performance.now();
 child=spawn(process.execPath,args,{cwd:root,env:cleanEnv({...env,TMPDIR:temp,NX82_EVENTS:events}),detached:true,stdio:['ignore',tapFd,tapFd]});
 const pids=new Set(),childPids=new Set(),childOwned=new Map(),fixtureOwned=new Map();let cgroupShared=false,cgroupSoleTenantPeak=0,rssPeak=0,cgroupPeak=0,expired=false,forced=false,closed=false,spawnError=null;
 child.on('error',e=>{spawnError=e.message;});
 childClose=new Promise(resolve=>child.once('close',(code,signal)=>{closed=true;resolve({code,signal});}));
 const sample=()=>{
  const childTree=ownedTree([child.pid],childOwned);for(const p of childTree)childPids.add(p.pid);
  const tree=[...childTree,...(fixture?ownedTree([fixture.pid],fixtureOwned):[])];for(const p of tree)pids.add(p.pid);
  const rss=tree.reduce((a,p)=>a+p.rss,0);rssPeak=Math.max(rssPeak,rss);
  const memory=Object.fromEntries(['memory.current','memory.peak','memory.events','memory.max'].map(n=>[n,readValue(cgroup+n)]));
  const cgroupPids=cgroupProcs(),scoped=fixtureMemory(tree,cgroupPids,memory['memory.current']);
  cgroupShared ||= scoped.cgroupShared;
  if(scoped.cgroupSoleTenantCurrent!==null)cgroupSoleTenantPeak=Math.max(cgroupSoleTenantPeak,scoped.cgroupSoleTenantCurrent);
  if(memory['memory.current']!==null)cgroupPeak=Math.max(cgroupPeak,Number(memory['memory.current']));
  fs.writeSync(resFd,JSON.stringify({at:performance.now()-started,tree,rss,memory,cgroupPids,...scoped})+'\n');
 };
 const before=readValue(cgroup+'memory.events');sample();
 poll=setInterval(()=>{
  try{sample();}catch(error){
   spawnError ||= String(error);monitorError ||= error;clearInterval(poll);
   // Closing the child resumes the awaited body, which surfaces this error.
   void terminateProcessGroup(child.pid).catch(e=>{spawnError ||= String(e);});
  }
 },100);
 const kill=signal=>{if(!closed){forced=true;try{process.kill(-child.pid,signal);}catch(e){if(e.code!=='ESRCH')throw e;}}};
 timer=setTimeout(()=>{expired=true;kill('SIGTERM');escalation=setTimeout(()=>kill('SIGKILL'),2000);},deadlineMs);
 let result;
 try{result=await childClose;if(monitorError)throw monitorError;}
 finally{clearTimeout(timer);clearTimeout(escalation);clearInterval(poll);sample();}
 const remaining=()=>processTable().filter(p=>p.group===child.pid||childPids.has(p.pid));
 let survivors=remaining();
 if(survivors.length){
  forced=true;
  try{process.kill(-child.pid,'SIGTERM');}catch(e){if(e.code!=='ESRCH')throw e;}
  for(const p of survivors)if(p.group!==child.pid){try{process.kill(p.pid,'SIGTERM');}catch(e){if(e.code!=='ESRCH')throw e;}}
  const until=performance.now()+2000;
  while(remaining().length&&performance.now()<until)await new Promise(r=>setTimeout(r,25));
  survivors=remaining();
  if(survivors.length){try{process.kill(-child.pid,'SIGKILL');}catch(e){if(e.code!=='ESRCH')throw e;}}
  for(const p of survivors)if(p.group!==child.pid){try{process.kill(p.pid,'SIGKILL');}catch(e){if(e.code!=='ESRCH')throw e;}}
  const end=performance.now()+3000;
  while(remaining().length&&performance.now()<end)await new Promise(r=>setTimeout(r,25));
  survivors=remaining();
 }
 let fixtureResult=null;
 if(fixture){
  fixture.send('release');let fixtureDeadline;
  try{fixtureResult=await Promise.race([fixtureClose,new Promise((_,reject)=>{fixtureDeadline=setTimeout(()=>reject(Error('NX82 contention teardown deadline')),5000);})]);}
  catch(error){await stopOwned(fixture,fixtureClose);fs.rmSync(scratch,{recursive:true,force:true});throw error;}
  finally{clearTimeout(fixtureDeadline);}
  assert.deepEqual(fixtureResult,{code:0,signal:null});assert.ok(contention.some(m=>m.kind==='released'&&m.scratchRemoved));
  assert.deepEqual(processes(fixture.pid),[],'contention descendant remained');
 }
 const temporaryEntries=fs.readdirSync(temp),tap=fs.readFileSync(tapFile,'utf8'),workerEvents=fs.readFileSync(events,'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l));
 fs.rmSync(scratch,{recursive:true,force:true});
 const row={file,label,contended,contention,fixtureResult,command:[process.execPath,...args],digest:digest().sha256,pid:child.pid,pids:[...pids],...result,spawnError,deadlineMs,expired,forced,durationMs:performance.now()-started,scratch,scratchRemoved:!fs.existsSync(scratch),temporaryEntries,survivors,rssPeak,cgroupSamplePeak:cgroupPeak,cgroupShared,cgroupSoleTenantPeak,cgroupEventsBefore:before,cgroupEventsAfter:readValue(cgroup+'memory.events'),telemetry:{processTree:'Linux /proc process groups and recursive descendants; 100 ms samples',cgroup:readValue(cgroup+'memory.current')===null?'unavailable':'cgroup v2; peak is cumulative'},inventory:inventory(tap),tapFile,events,resourceFile};
 fs.writeFileSync(path.join(out,label+'.json'),JSON.stringify(row,null,2)+'\n');
 return {...row,tap,workerEvents};
 }finally{
  clearInterval(poll);clearTimeout(timer);clearTimeout(escalation);
  try{if(child){await terminateProcessGroup(child.pid);await childClose;}}
  finally{
   try{if(fixture){await terminateProcessGroup(fixture.pid);await fixtureClose;}}
   finally{if(tapFd!==undefined)fs.closeSync(tapFd);if(resFd!==undefined)fs.closeSync(resFd);}
  }
 }
}
export function validate(row,wanted=expected[row.file]){
 assert.equal(row.code,0,row.tap);assert.equal(row.signal,null);assert.equal(row.spawnError,null);
 assert.equal(row.expired,false,'child deadline');assert.equal(row.forced,false,'forced teardown');
 assert.deepEqual(row.survivors,[],'owned descendants remain');assert.equal(row.scratchRemoved,true);
 assert.deepEqual(row.temporaryEntries,[],'consumer temporary output was retained');
 assert.ok(row.inventory.names.length>0,'zero TAP inventory');
 assert.equal(row.inventory.counts.tests,row.inventory.names.length,'partial TAP inventory');
 assert.equal(row.inventory.counts.fail,0);assert.equal(row.inventory.counts.cancelled,0);assert.equal(row.inventory.counts.todo,0);
 if(wanted)assert.deepEqual(row.inventory,wanted,'named TAP inventory changed');
 assert.ok(row.rssPeak<=6656*1024*1024,'cgroup memory budget');
 assert.ok(row.cgroupSoleTenantPeak<=6656*1024*1024,'cgroup memory budget');
 if(!row.cgroupShared)assert.ok(row.cgroupSamplePeak<=6656*1024*1024,'cgroup memory budget');
 // Like memory.current, cgroup event counters include unrelated processes.
 // Enforce them only with exclusive membership; owned RSS and lifecycle always apply.
 if(!row.cgroupShared&&row.cgroupEventsBefore!==null&&row.cgroupEventsAfter!==null)assert.equal(row.cgroupEventsAfter,row.cgroupEventsBefore,'cgroup memory events increased');
}
export function reaped(row){
 const starts=row.workerEvents.filter(e=>e.kind==='start'),exits=row.workerEvents.filter(e=>e.kind==='exit');
 assert.deepEqual(starts.map(e=>[e.pid,e.ordinal]).sort(),exits.map(e=>[e.pid,e.ordinal]).sort(),'every owned worker must exit');
 return starts.length;
}
