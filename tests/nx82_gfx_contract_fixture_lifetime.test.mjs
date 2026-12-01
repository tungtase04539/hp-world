import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {expected,originals,root,runFile,validate,reaped} from './fixtures/nx82/consumer_runner.mjs';

// Fixture đọc /proc + cgroup và diệt theo nhóm tiến trình: chỉ chạy được trên Linux (hộp/CI), Windows bỏ qua.
const linuxTest=(name,fn)=>test(name,{skip:process.platform!=="linux"&&"NX82 fixture chỉ chạy trên Linux (/proc, cgroup, nhóm tiến trình)"},fn);
const out=process.env.NX82_OUT||fs.mkdtempSync(path.join(os.tmpdir(),'nx82-logs-'));
const contended=process.env.NX82_MODE==='contended';
const owned=!process.env.NX82_OUT;
process.on('exit',()=>{if(owned)fs.rmSync(out,{recursive:true,force:true});});

linuxTest('NX82 existing consumers reap workers and temporary outputs before reuse',async()=>{
 for(const file of originals){
  const row=await runFile(file,{out,label:'original-'+path.basename(file),contended,env:{NX82_SCHEDULE:'clean'}});
  validate(row);
  assert.equal(typeof row.cgroupShared,'boolean');
  assert.ok(row.rssPeak>0,'owned process RSS was sampled');
  assert.throws(()=>validate({...row,rssPeak:6656*1024*1024+1}),/cgroup memory budget/,'a real tree overbudget sample still fails when the cgroup is shared');
  assert.equal(reaped(row),file===originals[0]?2:file===originals[2]?21:0);
  assert.deepEqual(row.workerEvents.filter(e=>e.kind==='overlap'),[],'consumer reused a fixture before the previous worker exited');
 }
});

for(const mode of ['early-error','no-result','late-nonzero'])linuxTest('NX82 existing worker consumer rejects '+mode,async()=>{
  const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'nx82-worker-input-'));
  const original=path.join(root,'content/gfx/street_kit.json'),copy=path.join(scratch,'contract.json'),env={NX82_SCHEDULE:mode};
  if(mode==='late-nonzero'){
   const value=JSON.parse(fs.readFileSync(original));value.nx82Invalid=true;fs.writeFileSync(copy,JSON.stringify(value)+'\n');
   env.NX82_INPUT_MAP=JSON.stringify({[original]:copy});
  }
  let row;
  try{row=await runFile(originals[2],{out,label:'negative-'+mode,deadlineMs:90000,env});}
  finally{fs.rmSync(scratch,{recursive:true,force:true});}
  assert.equal(fs.existsSync(scratch),false);
  assert.throws(()=>validate(row));
  assert.equal(row.code,1,row.tap);assert.equal(row.signal,null);assert.equal(row.expired,false);assert.equal(row.forced,false);
  assert.match(row.tap,/not ok \d+ - canonical cell shuffle and real worker_threads 1\/2\/4 produce identical finished plans/);
  assert.ok(reaped(row)>0);assert.deepEqual(row.temporaryEntries,[]);assert.deepEqual(row.survivors,[]);
  assert.deepEqual(row.inventory.names,expected[originals[2]].names);assert.equal(row.inventory.counts.tests,22);
  assert.equal(row.inventory.counts.fail,mode==='late-nonzero'?2:1);assert.equal(row.inventory.counts.cancelled,0);assert.equal(row.inventory.counts.todo,0);
  if(mode==='early-error'){
   const parked=row.workerEvents.find(e=>e.kind==='peer-parked');assert.ok(parked,'peer cancellation was exercised');
   const start=row.workerEvents.find(e=>e.kind==='start'&&e.ordinal===parked.ordinal);
   assert.ok(row.workerEvents.some(e=>e.kind==='terminate'&&e.workerId===start.workerId),'parked peer was terminated and awaited');
   assert.ok(!row.workerEvents.some(e=>e.kind==='barrier-released'&&e.wait==='timed-out'),'barrier timeout is a failure');
  }
  if(mode==='late-nonzero'){
   assert.ok(row.workerEvents.some(e=>e.kind==='message')&&row.workerEvents.some(e=>e.kind==='exit'&&e.code===23));
   const failed=[...row.tap.matchAll(/^not ok \d+ - (.+)$/gm)].map(m=>m[1]);
   assert.ok(failed.includes('live RB/core-plan road, immutable source pins and no invented upper slots'),row.tap);
   assert.match(row.tap,/code: 'ERR_ASSERTION'/);
   assert.ok(row.workerEvents.some(e=>e.kind==='private-input'&&e.file===original));
  }
});

linuxTest('NX82 original kit assertions reject a private malformed schema',async()=>{
 const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'nx82-inputs-'));
 try{
  for(const [file,rel,mutate,name]of [
   [originals[1],'content/gfx/kits/variant/tube_old.json',v=>{v.schema='nx82.invalid';},'XB1 index hashes, schema and unmapped bounds']
  ]){
   const original=path.join(root,rel),copy=path.join(scratch,path.basename(rel)),value=JSON.parse(fs.readFileSync(original));mutate(value);fs.writeFileSync(copy,JSON.stringify(value)+'\n');
   const row=await runFile(file,{out,label:'negative-'+path.basename(file),env:{NX82_INPUT_MAP:JSON.stringify({[original]:copy})}});
   assert.throws(()=>validate(row));assert.equal(row.code,1,row.tap);assert.equal(row.expired,false);assert.equal(row.forced,false);reaped(row);
   const failed=[...row.tap.matchAll(/^not ok \d+ - (.+)$/gm)].map(m=>m[1]);assert.ok(failed.includes(name),row.tap);
   assert.match(row.tap,/code: 'ERR_ASSERTION'/);assert.deepEqual(row.inventory.names,expected[file].names);
   assert.equal(row.inventory.counts.tests,17);assert.equal(row.inventory.counts.cancelled,0);assert.equal(row.inventory.counts.todo,0);
   assert.ok(row.workerEvents.some(e=>e.kind==='private-input'&&e.file===original));
   assert.deepEqual(row.temporaryEntries,[]);assert.deepEqual(row.survivors,[]);
  }
 }finally{fs.rmSync(scratch,{recursive:true,force:true});}
 assert.equal(fs.existsSync(scratch),false);
});

linuxTest('NX82 parent rejects early child exit and incomplete named TAP even with exit zero',async()=>{
 for(const code of [0,17]){
  const row=await runFile(originals[2],{out,label:'early-child-'+code,env:{NX82_CHILD_EXIT:String(code)}});
  assert.throws(()=>validate(row));assert.equal(row.expired,false);assert.equal(row.forced,false);
  assert.ok(row.inventory.names.length<22);assert.deepEqual(row.survivors,[]);assert.equal(row.scratchRemoved,true);
 }
});
