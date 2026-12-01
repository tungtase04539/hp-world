import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {checkBatch} from './nx74_evidence.mjs';

const mode=process.argv[2],out=path.resolve(process.argv[3]);
if(mode==='batch'){
 const summary=JSON.parse(fs.readFileSync(path.join(out,'summary.json'),'utf8'));
 console.log(JSON.stringify(checkBatch(summary,{mode:summary.mode,runs:20}))); // Incomplete pilot cannot certify acceptance.
}else if(mode==='ownership'){
 const here=path.dirname(fileURLToPath(import.meta.url));fs.mkdirSync(out,{recursive:true});
 const resultDir=path.join(out,'cancelled');
 // A real detached descendant ignores TERM. The supervisor must discover, KILL
 // and reap it; the expected child cancellation is asserted, not a target failure.
 const code="const {spawn}=require('node:child_process'); const c=spawn(process.execPath,['-e',\"process.on('SIGTERM',()=>{});setInterval(()=>{},1000)\"],{detached:true,stdio:'ignore'}); console.log(c.pid);setInterval(()=>{},1000)";
 const child=spawn('python3',[path.join(here,'nx74_supervise.py'),resultDir,'1',process.execPath,'-e',code],{env:{...process.env,NODE_TEST_CONTEXT:undefined},stdio:'ignore'});
 const exit=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',(code,signal)=>resolve({code,signal}));});
 assert.equal(exit.code,1);assert.equal(exit.signal,null);
 const result=JSON.parse(fs.readFileSync(path.join(resultDir,'result.json'),'utf8'));
 assert.equal(result.reason,'timeout');assert.deepEqual(result.remaining,[]);assert.ok(result.reaped.length>=1);assert.ok(result.owned_groups.length>=2);assert.equal(result.scratch_removed,true);assert.deepEqual(result.scratch_entries_before_remove,[]);
 console.log(JSON.stringify({ownership:'pass',expectedCancellation:result.reason,reaped:result.reaped,groups:result.owned_groups}));
}else throw Error('usage: verify.mjs batch|ownership <out>');
