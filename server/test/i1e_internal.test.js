import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import {connectPlayer} from './core_util.mjs';
import {startI1Internal,createI1InternalConfig} from '../scripts/i1_internal.mjs';
import {I1_FEATURES} from '../src/game/v2/integration/server.js';
const envHash=()=>createHash('sha256').update(JSON.stringify(Object.entries(process.env).sort())).digest('hex');

test('I1e launcher config ignores ambient credentials/DB and explicit off overrides both flags',async()=>{
  const before=envHash();
  const on=await createI1InternalConfig({v2:1}),off=await createI1InternalConfig({v2:0});
  for(const config of [on,off]){
    assert.equal(config.db.driver,'pglite');assert.equal(config.db.pgliteDir,'memory');assert.equal(config.db.url,'');
    assert.equal(config.game.host,'127.0.0.1');assert.equal(config.admin.host,'127.0.0.1');
    assert.equal(config.db.migrate,true);
  }
  assert.equal(on.v2.enabled,true);assert.equal(off.v2.enabled,false);
  assert.notEqual(on.secrets.adminToken,off.secrets.adminToken);
  assert.equal(envHash(),before);
});

test('I1e real child waits for discovered features, generates memory-only auth and stops its ports',async t=>{
  const envPath=new URL('../.env',import.meta.url),before=fs.existsSync(envPath)?fs.readFileSync(envPath):null;
  const env=envHash(),run=await startI1Internal({v2:1});t.after(()=>run.close());
  assert.notEqual(run.pid,process.pid);assert.equal(run.info.v2,true);assert.equal(run.info.envV2,'1');
  assert.ok(run.info.linked);
  assert.ok(I1_FEATURES.every(feature=>run.info.features.some(actual=>actual.name===feature.name)));
  assert.equal(run.info.g21Runs,0,'ordinary launch must not apply G21');
  assert.ok(run.info.features.every(row=>row.missing.length===0));
  const auth=await run.credentials();assert.ok(auth.accessToken);assert.ok(auth.account.id);
  const player=await connectPlayer(run.info,'KhachNoiBo',{auth});t.after(()=>player.c.terminate());
  const health=await fetch(run.info.game+'/healthz');assert.equal(health.status,200);
  const reply=await fetch(run.info.game+'/v1/fleet',{headers:{authorization:'Bearer '+auth.accessToken}});
  assert.equal(reply.status,200);
  assert.equal(envHash(),env);assert.equal(JSON.stringify(run.info).includes(auth.accessToken),false);
  assert.deepEqual(fs.existsSync(envPath)?fs.readFileSync(envPath):null,before);
  await player.c.terminate();const stopped=await run.close();assert.equal(stopped.timers,0);
  await assert.rejects(fetch(run.info.game+'/healthz'));
});

test('I1e off child has no v2 feature routes and parent environment remains untouched',async t=>{
  const run=await startI1Internal({v2:0});t.after(()=>run.close());
  assert.equal(run.info.v2,false);assert.equal(run.info.envV2,'0');assert.deepEqual(run.info.features,[]);
  assert.equal((await fetch(run.info.game+'/v1/fleet')).status,404);
  assert.equal((await run.close()).timers,0);
});

test('I1e invalid launch options are rejected before a child starts',async()=>{
  await assert.rejects(startI1Internal({v2:2}),/options/);
  await assert.rejects(startI1Internal({v2:1,dbUrl:'postgres://example.invalid/db'}),/options/);
});

test('I1e missing required source aborts the real child and returns without a listener',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'i1e-missing-source-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const script=path.join(dir,'i1_internal.mjs');fs.copyFileSync(new URL('../scripts/i1_internal.mjs',import.meta.url),script);
  // The copied launcher has no ../src/config.js. Its child must report the
  // real import failure and be reaped, rather than claim ready or wait forever.
  const result=await promisify(execFile)(process.execPath,[script],{timeout:15000}).then(()=>null,error=>error);
  assert.equal(result.code,1);assert.equal(result.killed,false);
  assert.match(result.stderr,/Cannot find module.*config\.js/);assert.equal(result.stdout,'');
});
