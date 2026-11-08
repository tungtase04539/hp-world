import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {browserKitHealth,healthEnvironment} from '../tools/qa/gfx/xb2chfu_health.mjs';
import {KIT_RUNTIME} from '../js/gfx/kits/render_consts.js';

test('health CLI reports explicit ENV skips for missing Chromium or playwright-core',async()=>{
 const tool=fileURLToPath(new URL('../tools/qa/gfx/xb2chfu_health.mjs',import.meta.url));
 for(const missing of ['CHROME_PATH','PW_PATH']){
  const env={...process.env,CHROME_PATH:process.execPath,PW_PATH:process.env.PW_PATH??'/usr/local/lib/node_modules/playwright-core/index.mjs',[missing]:'/missing-xb2chfufu-'+missing};
  const result=JSON.parse(execFileSync(process.execPath,[tool],{env,encoding:'utf8'}));
  assert.equal(result.pass,false);assert.match(result.skip,/^ENV: /);
  assert.deepEqual(result.profiles,[]);
 }
});

test('browser module-worker/cache: same-profile second load hits and never times out', {timeout:240000}, async t=>{
 const environment=await healthEnvironment();if(environment.skip){t.skip(environment.skip);return;}
 const owned=!process.env.XB2CHF_HEALTH_OUT;
 const out=process.env.XB2CHF_HEALTH_OUT??await fs.mkdtemp(path.join(os.tmpdir(),'xb2chfu-health-'));
 if(owned)t.after(()=>fs.rm(out,{recursive:true,force:true}));
 const blockMainMs=KIT_RUNTIME.cacheTimeoutMs+250;
 const result=await browserKitHealth({out,blockMainMs});
 assert.equal(result.pass,true,JSON.stringify(result));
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

test('browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts', {timeout:2400000},async t=>{
 const environment=await healthEnvironment();if(environment.skip){t.skip(environment.skip);return;}
 const owned=!process.env.XB2CHF_HEALTH_OUT;
 const out=process.env.XB2CHF_HEALTH_OUT?path.join(process.env.XB2CHF_HEALTH_OUT,'world'):await fs.mkdtemp(path.join(os.tmpdir(),'xb2chfufu-world-'));
 if(owned)t.after(()=>fs.rm(out,{recursive:true,force:true}));
 const result=await browserKitHealth({out,world:true});
 assert.equal(result.pass,true,JSON.stringify(result));
 assert.deepEqual(result.profiles.map(p=>p.profile),['T1','T3']);
 for(const p of result.profiles){
  for(const load of [p.first,p.second]){
   assert.equal(load.titleHidden,true);assert.ok(load.cells.lod0>=1);
   assert.notEqual(load.traversal.cell,load.traversal.bootCell);
   assert.ok(load.loaded.some(c=>c.id==='lod0:'+load.traversal.cell));
   assert.equal(load.workerTimeouts,0);assert.equal(load.cache.errors,0);assert.deepEqual(load.uploadErrors,[]);
   assert.ok(load.cacheEvents.some(e=>e.op==='open'&&e.phase==='end'));
  }
  assert.ok(p.second.cache.hits>0,p.profile+' second load needs persistent hits after streaming');
 }
});
