import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {browserKitHealth,healthEnvironment,formatHealthPhases,XB2C_HEALTH_BUDGET_MS as B} from '../tools/qa/gfx/xb2chfu_health.mjs';
import {KIT_RUNTIME} from '../js/gfx/kits/render_consts.js';

const ENV_BUDGET_MS=5000;
// One launch/close, then T1 and T3: goto + first snapshot + reload +
// second snapshot. Include the ENV probes inside the file cap.
const WORKER_BUDGET_MS=B.launch+B.close+2*(B.goto+B.reload+2*B.snapshot);
assert.ok(ENV_BUDGET_MS+WORKER_BUDGET_MS+60_000<=840_000);

test('health CLI reports explicit ENV skips for missing Chromium or playwright-core',{timeout:ENV_BUDGET_MS},async()=>{
 const tool=fileURLToPath(new URL('../tools/qa/gfx/xb2chfu_health.mjs',import.meta.url));
 for(const missing of ['CHROME_PATH','PW_PATH']){
  const env={...process.env,CHROME_PATH:process.execPath,PW_PATH:process.env.PW_PATH??'/usr/local/lib/node_modules/playwright-core/index.mjs',[missing]:'/missing-xb2chfufu-'+missing};
  const result=JSON.parse(execFileSync(process.execPath,[tool],{env,encoding:'utf8',timeout:ENV_BUDGET_MS/2}));
  assert.equal(result.pass,false);assert.match(result.skip,/^ENV: /);
  assert.deepEqual(result.profiles,[]);
 }
});
test('browser module-worker/cache: same-profile second load hits and never times out', {timeout:WORKER_BUDGET_MS}, async t=>{
 const environment=await healthEnvironment();if(environment.skip){t.skip(environment.skip);return;}
 const owned=!process.env.XB2CHF_HEALTH_OUT;
 const out=process.env.XB2CHF_HEALTH_OUT??await fs.mkdtemp(path.join(os.tmpdir(),'xb2chfu-health-'));
 if(owned)t.after(()=>fs.rm(out,{recursive:true,force:true}));
 const blockMainMs=KIT_RUNTIME.cacheTimeoutMs+250;
 const result=await browserKitHealth({out,blockMainMs,environment,budgetMs:WORKER_BUDGET_MS});
 console.error(formatHealthPhases(result));
 assert.equal(result.pass,true,JSON.stringify(result));
 assert.ok(result.totalMs<=WORKER_BUDGET_MS);
 assert.equal(result.phases.reduce((ms,row)=>ms+row.deadlineMs,0),WORKER_BUDGET_MS);
 assert.ok(result.phases.every(row=>row.ok));
 assert.deepEqual(result.profiles.map(p=>p.profile),['T1','T3']);
 for(const p of result.profiles){
  assert.equal(p.first.code,'xb2ch-1');assert.equal(p.second.code,'xb2ch-1');
  assert.equal(p.first.workerTimeouts+p.second.workerTimeouts,0);
  assert.ok(p.second.cache.hits>0);assert.equal(p.second.cache.errors,0);
  assert.equal(p.packetsExact,true);
  assert.equal(p.first.mainThreadBlockMs,blockMainMs);
  assert.ok(p.first.cacheEvents.some(e=>e.op==='put'&&e.phase==='end'&&e.thread==='worker'));
 }
});
