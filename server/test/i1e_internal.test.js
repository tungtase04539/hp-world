import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';

async function implementation(){
  try{return await import('../scripts/i1_internal.mjs');}
  catch(error){assert.fail('I1e launcher implementation required ('+error.code+')');}
}
test('I1e config uses ephemeral PGlite, process-local flags and no env file',async()=>{
  const {createI1InternalConfig}=await implementation();const before={...process.env};
  const on=createI1InternalConfig();assert.equal(on.v2.enabled,true);assert.equal(on.db.driver,'pglite');assert.equal(on.db.pgliteDir,'memory');
  assert.equal(on.game.host,'127.0.0.1');assert.equal(on.admin.host,'127.0.0.1');assert.equal(on.transport,'ws');
  assert.equal(createI1InternalConfig({v2:false}).v2.enabled,false);
  assert.notEqual(on.secrets.jwtPrivateKey,createI1InternalConfig().secrets.jwtPrivateKey);assert.deepEqual({...process.env},before);
  assert.throws(()=>createI1InternalConfig({v2:'0'}),/v2/);
  assert.throws(()=>createI1InternalConfig({fixtureDir:'/some/live/database'}),/generated_fixture/);
  assert.throws(()=>createI1InternalConfig({dataDir:'/some/live/data'}),/generated_data/);
  assert.ok(on.dataDir.startsWith(os.tmpdir()+path.sep+'i1e-unused-'));
});

test('I1e rejected options and startup timeout leave no generated fixture or child',{timeout:30000},async()=>{
  const {startI1Internal,runI1FixtureCutover}=await implementation();
  await assert.rejects(runI1FixtureCutover({kind:'legacy',out:'/unused',dir:'/some/live/database'}),/options/);
  await assert.rejects(startI1Internal({v2:'1'}),/options/);
  await assert.rejects(startI1Internal({fixture:'legacy',fixtureOut:'/unused',v2:false}),/fixture_options/);
  const cancelled=new AbortController();cancelled.abort();
  await assert.rejects(startI1Internal({signal:cancelled.signal}),/aborted/);
  const children=fs.readFileSync('/proc/self/task/'+process.pid+'/children','utf8').trim();
  await assert.rejects(startI1Internal({timeoutMs:1}),/ready_timeout/);
  assert.equal(fs.readFileSync('/proc/self/task/'+process.pid+'/children','utf8').trim(),children);
});

test('I1e literal CLI --v2=0 overrides inherited V2_ENABLED and keeps credentials off stdout',{timeout:30000},async()=>{
  await implementation();
  const child=spawn(process.execPath,['scripts/i1_internal.mjs','--v2=0'],{cwd:new URL('../',import.meta.url),env:{...process.env,V2_ENABLED:'1'},stdio:['ignore','pipe','pipe']});
  let stdout='',stderr='';child.stdout.on('data',b=>{stdout+=b;});child.stderr.on('data',b=>{stderr+=b;});
  const exited=new Promise(resolve=>child.once('close',(code,signal)=>resolve({code,signal}))),timer=setTimeout(()=>child.kill('SIGKILL'),20000);
  try{
    const result=await Promise.race([new Promise((resolve,reject)=>child.stdout.on('data',()=>{if(stdout.includes('\n')){try{resolve(JSON.parse(stdout.trim()));}catch(error){reject(error);}}})),exited.then(()=>assert.fail('CLI exited before ready: '+stderr))]);
    assert.equal(result.enabled,false);assert.equal(result.ready,false);assert.deepEqual(result.features,[]);
    assert.doesNotMatch(stdout,/accessToken|refreshToken|privateKey|session/);child.kill('SIGTERM');await exited;assert.throws(()=>process.kill(result.pid,0),/ESRCH/);
  }finally{clearTimeout(timer);if(child.exitCode===null)child.kill('SIGKILL');await exited;}
});

for(const v2 of [false,true])test('I1e real local child startup '+(v2?'awaits all discovered I1 features':'explicit off overrides process v2 flag'),{timeout:240000},async t=>{
  const {startI1Internal}=await implementation();const envFile=new URL('../.env',import.meta.url),before=fs.existsSync(envFile)?fs.readFileSync(envFile):null;
  const prior=process.env.V2_ENABLED;process.env.V2_ENABLED='1';t.after(()=>{if(prior===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=prior;});
  const server=await startI1Internal({v2,timeoutMs:180000});t.after(()=>server.close());
  assert.equal(server.enabled,v2);assert.equal(server.ready,v2);assert.notEqual(server.pid,process.pid);
  assert.equal((await fetch(server.game+'/healthz')).status,200);
  assert.ok(server.session.accessToken);assert.ok(server.session.refreshToken);
  if(v2){assert.ok(server.features.length>=20);assert.ok(server.features.every(f=>f.missing.length===0));}
  else assert.deepEqual(server.features,[]);
  await server.close();await server.close();assert.throws(()=>process.kill(server.pid,0),/ESRCH/);
  assert.deepEqual(fs.existsSync(envFile)?fs.readFileSync(envFile):null,before);
});

for(const kind of ['fresh','legacy'])test('I1e G21 '+kind+' disposable dry/apply/zero/repeat and actual discovered boot',{timeout:480000},async t=>{
  const {startI1Internal}=await implementation();const out=fs.mkdtempSync(path.join(os.tmpdir(),'i1e-g21-test-'));t.after(()=>fs.rmSync(out,{recursive:true,force:true}));
  const s=await startI1Internal({fixture:kind,fixtureOut:out,timeoutMs:420000});t.after(()=>s.close());
  const r=JSON.parse(fs.readFileSync(path.join(out,kind+'.json'),'utf8'));
  assert.equal(r.second.dataRows,0);assert.equal(r.repeat.dataRows,0);assert.equal(r.repeat.receiptsWritten,0);
  assert.deepEqual(r.applied.counts,r.plan.counts);assert.deepEqual(r.plan.verify.changed,[]);assert.deepEqual(r.applied.verify.changed,[]);
  assert.deepEqual(r.second.verify.changed,[]);assert.equal(s.ready,true);assert.ok(s.features.every(f=>f.missing.length===0));
});
