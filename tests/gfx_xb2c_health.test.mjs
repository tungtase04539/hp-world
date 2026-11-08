import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {browserKitHealth} from '../tools/qa/gfx/xb2chfu_health.mjs';

test('browser module-worker/cache: same-profile second load hits and never times out', {timeout:240000}, async t=>{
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
