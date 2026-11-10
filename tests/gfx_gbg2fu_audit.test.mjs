import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {classifyWindowsChrome,createBrowserAudit} from '../tools/qa/gfx/xb5b_accept.mjs';

const fixtures=['t1/base-r1','t1/base-r2','t1/base-r3','t3/base-r1','t3/base-r2','t3/base-r3'];
const recorded=name=>fs.readFileSync(new URL('../jobs-out/GBG2/aa-native-'+name+'/chrome-processes.jsonl',import.meta.url),'utf8')
 .trim().split('\n').map(JSON.parse);
// The original fixture saved the parsed --type and command availability, not
// full command lines. Reconstruct only that parser input; null stays null.
const cim=rows=>rows.map(row=>({ProcessId:row.pid,ParentProcessId:row.parent,created:row.created,
 CommandLine:row.commandAvailable?'chrome.exe'+(row.type==='browser'?'':' --type='+row.type):null}));

async function replay(name,foreign){
 const frames=recorded(name),root=frames.flatMap(f=>f.observations).find(r=>r.type==='browser');
 const launch={ownerPid:root.parent,after:frames[0].at,before:frames.find(f=>f.observations.length).at},known=new Map();
 let rows=[],unknowns=0;
 const pw={chromium:{launch:async()=>({})}},audit=createBrowserAudit(pw,{readProcesses:()=>classifyWindowsChrome(rows,known,launch)});
 try{
  await pw.chromium.launch();
  for(const frame of frames){
   rows=cim(frame.observations);
   if(frame.observations.some(r=>r.type==='UNKNOWN')){
    unknowns++;
    if(foreign)rows.push({...rows.find(r=>r.CommandLine===null),...foreign});
   }
   const result=classifyWindowsChrome(rows,known,launch);
   if(!foreign&&rows.length){
    assert.deepEqual(result.parents,[root.pid],name+' one owned launch');
    assert.ok(result.observations.every(r=>r.owned&&r.type!=='UNKNOWN'),name+' known ancestry');
   }
   audit.sample();
  }
 }finally{rows=[];}
 return {audit:audit.finish(),unknowns};
}

test('GBG2 recorded CIM fixtures: all six captures have one owned browser and known children',async()=>{
 for(const name of fixtures){
  const {audit,unknowns}=await replay(name);
  assert.equal(audit.status,'PASS',name);assert.equal(audit.observedBrowserProcesses,1);
  assert.equal(audit.maxConcurrent,1);assert.equal(audit.allBrowsersClosed,true);
  if(name.startsWith('t1')||name==='t3/base-r3')assert.ok(unknowns>0,name+' exercises the recorded UNKNOWN');
 }
});

test('recorded capture remains FAIL after a foreign renderer or unknown PID disappears',async()=>{
 for(const CommandLine of ['chrome.exe --type=renderer','chrome.exe --type=gpu-process','chrome.exe --type=utility',null]){
  const {audit}=await replay('t1/base-r1',{ProcessId:900001,ParentProcessId:900000,CommandLine});
  assert.equal(audit.status,'FAIL');assert.equal(audit.allBrowsersClosed,true);
  assert.equal(audit.observedBrowserProcesses,2);assert.equal(audit.maxConcurrent,2);
  assert.equal(audit.foreignProcesses[0].pid,900001);
 }
});

const root={ProcessId:42,ParentProcessId:12,created:'2026-11-10T10:00:00.1234567Z',CommandLine:'chrome.exe --remote-debugging-pipe'};
const child={ProcessId:71,ParentProcessId:42,created:'2026-11-10T10:00:00.1234568Z',CommandLine:'chrome.exe --type=renderer'};
const owner=()=>({ownerPid:12,after:'2026-11-10T10:00:00.123Z',before:'2026-11-10T10:00:01.000Z'});

test('ownership follows multiple generations, command loss and live child cleanup',()=>{
 const known=new Map(),launch=owner(),grandchild={...child,ProcessId:72,ParentProcessId:71,created:'2026-11-10T10:00:00.1234569Z',CommandLine:null};
 assert.deepEqual(classifyWindowsChrome([grandchild,child,root],known,launch).parents,[42]);
 let result=classifyWindowsChrome([{...child,CommandLine:null},grandchild],known,launch);
 assert.deepEqual(result.parents,[42],'children keep an exited root open');
 assert.ok(result.observations.every(r=>r.owned));
 assert.deepEqual(classifyWindowsChrome([],known,launch).parents,[]);
});

test('unproved ancestry, creation order and PID reuse fail closed, including sub-ms order',()=>{
 const sameMillis={...owner(),before:'2026-11-10T10:00:00.123Z'};
 assert.deepEqual(classifyWindowsChrome([root,child],new Map(),sameMillis).parents,[42],
  'Node launch timestamps have millisecond precision; CIM ancestry retains its finer order');
 for(const changes of [
  {ParentProcessId:99},{created:''},{created:'invalid'},
  {created:'2026-11-10T10:00:00.1234566Z'},
  {CommandLine:'chrome.exe --remote-debugging-pipe'},
 ]){
  const result=classifyWindowsChrome([root,{...child,...changes}],new Map(),owner());
  assert.deepEqual(result.foreign.map(r=>r.pid),[71],JSON.stringify(changes));
 }
 for(const changes of [{ParentProcessId:99},{created:'2026-11-10T09:59:59.000Z'},{created:'2026-11-10T10:00:02.000Z'},{CommandLine:null}]){
  const result=classifyWindowsChrome([{...root,...changes},child],new Map(),owner());
  assert.equal(result.foreign.length,2,'root must belong to the bounded launch');
 }
 const known=new Map(),launch=owner();classifyWindowsChrome([root,child],known,launch);
 const reused={...root,created:'2026-11-10T10:00:00.9999999Z'};
 const result=classifyWindowsChrome([reused,{...child,ProcessId:73,created:'2026-11-10T10:00:01.0000000Z'}],known,launch);
 assert.equal(result.foreign.length,2,'same PID cannot inherit old root ownership');
 assert.equal(classifyWindowsChrome([{...child,ProcessId:74,CommandLine:null}],known,launch).foreign.length,1,'new orphan is unproved');
});

test('browser audit binds its actual launch window and retains a same-PID foreign failure',async()=>{
 let rows=[];const known=new Map();
 const pw={chromium:{launch:async()=>{rows=[{...root,ParentProcessId:process.pid,created:new Date().toISOString()}];return {};}}};
 const audit=createBrowserAudit(pw,{readProcesses:launch=>classifyWindowsChrome(rows,known,launch)});
 try{
  await pw.chromium.launch();assert.equal(audit.snapshot().observedBrowserProcesses,1);
  rows=[{...rows[0],created:'2099-01-01T00:00:00.000Z'}];audit.sample();rows=[];
 }finally{
  const result=audit.finish();assert.equal(result.status,'FAIL');
  assert.equal(result.observedBrowserProcesses,1);assert.equal(result.foreignProcesses.length,1);
 }
});
