import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import { watchdogOnce, checkHeartbeat, createDedupe } from '../ops/prod/watchdog.mjs';
import { createRunner, atomicJson, stateFile } from '../ops/prod/lib.mjs';
import { readOpsEvents } from '../src/ops-journal.js';
import { setup, NOW, assertNoSentinels } from './fixtures/ops1/helpers.mjs';
const disk=()=>({bavail:50*1024**2,bsize:4096,blocks:100*1024**2});
function healthyStates(c){const iso=new Date(NOW).toISOString();atomicJson(stateFile(c,'backup-status'),{lastSuccessUtc:iso,set:'one',targets:{drive:{sets:[{id:'one',verified:true}]}}});atomicJson(stateFile(c,'restore-drill-status'),{lastSuccessUtc:iso,degraded:false});atomicJson(stateFile(c,'rollback-status'),{exported:true,verdict:'compatible',verifiedUtc:iso,image:'tag',revision:'a'.repeat(40)});atomicJson(c.releaseState,{previousImage:'tag',previousBuild:'a'.repeat(40)});}
function fakeRun({up=false,docker=true,output=[]}={}){return createRunner({print:s=>output.push(s),fake:async(cmd,args,opts)=>{
 if(args[0]==='version'){assert.equal(opts.timeoutMs,10000);if(!docker)throw new Error('no engine');return {stdout:'28'};}
 if(args[0]==='ps')return {stdout:['game','auth-worker','storage-worker','cloudflared'].map(s=>JSON.stringify({Names:`phocang-prod-${s}-1`})).join('\n')};
 if(args[0]==='inspect'){const service=args.at(-1).replace('phocang-prod-','').replace(/-1$/,'');return {stdout:JSON.stringify({State:{Status:up?'running':'exited',Health:{Status:up?'healthy':'unhealthy'}},Config:{Labels:{'com.docker.compose.project':'phocang-prod','com.docker.compose.service':service}},RestartCount:0})};}throw new Error('unexpected');}});}
test('OPS1 watchdog intentionally off has no health findings or network probe',async t=>{
 const x=setup(t);healthyStates(x.c);const r=await watchdogOnce(x.c,{run:fakeRun({output:x.output}),now:NOW,statfs:disk,fetchFn:()=>assert.fail('no HTTP while off')});assert.equal(r.desired,'intentionally_off');assert.deepEqual(readOpsEvents(x.c.journal),[]);assertNoSentinels(assert,x.dir,x.output);
});
test('OPS1 serving outage emits durable down/recovered pairs across instances',async t=>{
 const x=setup(t);healthyStates(x.c);fs.writeFileSync(x.c.serving,'');
 for(const delta of [0,1000])await watchdogOnce(x.c,{run:fakeRun(),now:NOW+delta,statfs:disk,fetchFn:async()=>({ok:false})});
 assert.deepEqual(readOpsEvents(x.c.journal).map(e=>e.kind),['health_down','tunnel_down']);
 await watchdogOnce(x.c,{run:fakeRun({up:true}),now:NOW+2000,statfs:disk,fetchFn:async()=>({ok:true,json:async()=>({ok:true})})});
 const events=readOpsEvents(x.c.journal);assert.deepEqual(events.map(e=>e.kind),['health_down','tunnel_down','health_recovered','tunnel_recovered']);assert.equal(events[2].from,new Date(NOW).toISOString());
});
test('OPS1 dedupe survives new instances, respects cooldown and hourly cap',t=>{
 const x=setup(t);let n=0;const file=stateFile(x.c,'dedupe');for(const delta of [0,500,1500,2500,3500])createDedupe(file,{now:()=>NOW+delta,cooldownMs:1000,hourlyCap:2}).observe('disk',true,()=>n++);assert.equal(n,2);createDedupe(file,{now:()=>NOW+3600000,cooldownMs:1000,hourlyCap:2}).observe('disk',true,()=>n++);assert.equal(n,3);
});
test('OPS1 watchdog Docker failure, 26h backup and 8d drill thresholds remain active while off',async t=>{
 const x=setup(t);healthyStates(x.c);
 atomicJson(stateFile(x.c,'backup-status'),{lastSuccessUtc:new Date(NOW-26*3600000-1).toISOString()});atomicJson(stateFile(x.c,'restore-drill-status'),{lastSuccessUtc:new Date(NOW-8*86400000-1).toISOString()});
 await watchdogOnce(x.c,{run:fakeRun({docker:false}),now:NOW,statfs:disk});const kinds=readOpsEvents(x.c.journal).map(e=>e.kind);assert.ok(kinds.includes('docker_down'));assert.ok(kinds.includes('backup'));assert.ok(kinds.includes('restore_drill'));assert.ok(!kinds.includes('health_down'));
});
test('OPS1 independent heartbeat detects three missed loops without fabricating fresh heartbeat',async t=>{
 const x=setup(t);atomicJson(stateFile(x.c,'watchdog-heartbeat'),{at:new Date(NOW).toISOString()});assert.equal((await checkHeartbeat(x.c,{now:NOW+180000})).stale,false);assert.equal((await checkHeartbeat(x.c,{now:NOW+180001})).stale,true);await checkHeartbeat(x.c,{now:NOW+181000});assert.deepEqual(readOpsEvents(x.c.journal).map(e=>e.kind),['watchdog_stale']);
});

test('OPS1 heartbeat treats corrupt or missing heartbeat as stale',async t=>{
 const x=setup(t);fs.mkdirSync(x.c.stateDir,{recursive:true});fs.writeFileSync(stateFile(x.c,'watchdog-heartbeat'),'{broken');assert.equal((await checkHeartbeat(x.c,{now:NOW})).stale,true);assert.equal(readOpsEvents(x.c.journal)[0].kind,'watchdog_stale');
});
