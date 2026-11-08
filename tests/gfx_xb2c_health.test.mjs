import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {browserKitHealth,healthEnvironment} from '../tools/qa/gfx/xb2chfu_health.mjs';

test('browser module-worker/cache: same-profile second load hits and never times out', {timeout:240000}, async t=>{
 const environment=await healthEnvironment();
 if(!environment.available){t.skip(environment.reason);return;}
 const owned=!process.env.XB2CHF_HEALTH_OUT;
 const out=process.env.XB2CHF_HEALTH_OUT??await fs.mkdtemp(path.join(os.tmpdir(),'xb2chfu-health-'));
 if(owned)t.after(()=>fs.rm(out,{recursive:true,force:true}));
 const result=await browserKitHealth({out});
 assert.equal(result.pass,true,JSON.stringify(result));
 assert.deepEqual(result.profiles.map(p=>p.profile),['T1','T3']);
 for(const p of result.profiles){
  assert.equal(p.first.code,'xb2ch-1');assert.equal(p.second.code,'xb2ch-1');
  assert.equal(p.first.workerTimeouts+p.second.workerTimeouts,0);
  assert.ok(p.second.cache.hits>0);assert.equal(p.second.cache.errors,0);
  assert.equal(p.packetsExact,true);
 }
});

test('health environment identifies missing Chromium and playwright-core explicitly', async () => {
 const chrome=await healthEnvironment({chrome:'/missing/xb2chfufu/chromium'});
 assert.equal(chrome.available,false);assert.match(chrome.reason,/^ENV: CPU Chromium unavailable:/);
 const playwright=await healthEnvironment({chrome:process.execPath,playwright:'/missing/xb2chfufu/playwright.mjs'});
 assert.equal(playwright.available,false);assert.match(playwright.reason,/^ENV: playwright-core unavailable:/);
});

test('full game cache: reload after a streamed LOD0 street cell hits on T1 and T3 without timeouts or GL errors', {timeout:3600000}, async t=>{
 const environment=await healthEnvironment();
 if(!environment.available){t.skip(environment.reason);return;}
 const owned=!process.env.XB2CHF_WORLD_HEALTH_OUT;
 const out=process.env.XB2CHF_WORLD_HEALTH_OUT??await fs.mkdtemp(path.join(os.tmpdir(),'xb2chfufu-world-'));
 if(owned)t.after(()=>fs.rm(out,{recursive:true,force:true}));
 const result=await browserKitHealth({out,world:true});
 assert.equal(result.pass,true,JSON.stringify(result));
 assert.deepEqual(result.profiles.map(p=>p.profile),['T1','T3']);
 for(const profile of result.profiles){
  for(const load of [profile.first,profile.second]){
   assert.ok(load.traversal.streamed.length>0,'must publish LOD0 buildings beyond the Start packet');
   assert.equal(load.cache.errors,0);assert.equal(load.workerTimeouts,0);
   assert.deepEqual(load.uploadErrors,[]);
  }
  assert.ok(profile.second.cache.hits>0);
 }
});
