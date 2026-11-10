import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyWindowsChrome} from '../tools/qa/gfx/xb5b_accept.mjs';
import {publishLatest} from '../tools/qa/gfx/chrome_cdp.mjs';

test('Chrome process telemetry proves a live child type and preserves creation identity',()=>{
 const birth='2026-11-10T12:00:00.1234567Z',at=Date.parse(birth)+5;
 const main={ProcessId:42,ParentProcessId:1,created:birth,CommandLine:'chrome --headless'},child={ProcessId:71,ParentProcessId:42,created:birth,CommandLine:null};
 for(const type of ['renderer','GPU','utility','audio.mojom.AudioService','network.mojom.NetworkService']){
  const known=new Map(),proofs=new Map([[71,{at,type,created:birth}]]);
  assert.deepEqual(classifyWindowsChrome([main,child],known,proofs).parents,[42]);
  assert.deepEqual(classifyWindowsChrome([main,child],known).parents,[42],'exact proven identity remains cached');
  assert.deepEqual(classifyWindowsChrome([main,{...child,created:'2026-11-10T12:00:00.1400000Z'}],known,proofs).parents,[42,71],'PID reused after proof stays UNKNOWN');
 }
 for(const proof of [{at:Date.parse(birth),type:'renderer',created:birth},{at:at-100,type:'utility',created:birth},{at,type:'browser',created:birth},{at,type:'unknown',created:birth},{at,type:'utility'},{at,type:'utility',created:'2026-11-10T12:00:00.1234568Z'}]){
  assert.deepEqual(classifyWindowsChrome([main,child],new Map(),new Map([[71,proof]])).parents,[42,71]);
 }
 assert.deepEqual(classifyWindowsChrome([main,{...child,CommandLine:'chrome --headless'}],new Map(),new Map([[71,{at,type:'renderer',created:birth}]])).parents,[42,71],'actual browser command line takes precedence');
});

test('a future CDP child cannot erase an earlier CIM browser that reused the same PID',()=>{
 const created='2026-11-10T12:00:00.1000000Z',childBirth='2026-11-10T12:00:00.2000000Z';
 const browser={ProcessId:71,ParentProcessId:1,created,CommandLine:null};
 const proof={at:Date.parse(childBirth)+5,type:'utility',created:childBirth};
 assert.deepEqual(classifyWindowsChrome([browser],new Map(),new Map([[71,proof]])).parents,[71]);
 assert.deepEqual(classifyWindowsChrome([{...browser,created:childBirth}],new Map(),new Map([[71,proof]])).parents,[],'a child born during a blocking CIM request is accepted with the same exact birth');
});

test('atomic proof publication retries transient rename contention without rewriting or removing evidence',async()=>{
 for(const code of ['EPERM','EACCES','EBUSY']){
  const writes=[],renames=[],delays=[],value=[[71,{type:'utility',created:'2026-11-10T12:00:00.2000000Z',at:200}]];
  await publishLatest('proof.latest.json',value,{write:(...args)=>writes.push(args),rename:(...args)=>{renames.push(args);if(renames.length<3)throw Object.assign(Error('busy'),{code});},pause:async ms=>{delays.push(ms);}});
  assert.deepEqual(writes,[['proof.latest.json.tmp',JSON.stringify(value)]]);
  assert.deepEqual(renames,Array.from({length:3},()=>['proof.latest.json.tmp','proof.latest.json']));
  assert.deepEqual(delays,[25,25]);
 }
});

test('proof publication stays failed for persistent contention or other filesystem errors',async()=>{
 for(const code of ['EPERM','EIO']){
  let attempts=0;const delays=[],error=Object.assign(Error('publication failed'),{code});
  await assert.rejects(publishLatest('proof.latest.json',[],{write(){},rename(){attempts++;throw error;},pause:async ms=>{delays.push(ms);}}),actual=>actual===error);
  assert.equal(attempts,code==='EPERM'?21:1);assert.equal(delays.length,code==='EPERM'?20:0);assert.ok(delays.every(ms=>ms===25));
 }
 let renamed=false;const error=Object.assign(Error('write failed'),{code:'EPERM'});
 await assert.rejects(publishLatest('proof.latest.json',[],{write(){throw error;},rename(){renamed=true;}}),actual=>actual===error);
 assert.equal(renamed,false);
});
