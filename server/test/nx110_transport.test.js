import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {runOwnershipScenario} from '../bots/v2_scen_ownership.mjs';

const moduleUrl=new URL('../bots/v2_scen_ownership.mjs',import.meta.url);
const output=t=>{
  const dir=fs.mkdtempSync(path.join(process.env.OUT??os.tmpdir(),'nx110-transport-'));
  if(!process.env.OUT)t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return path.join(dir,'capture.jsonl');
};
// Deny the optional native package before any controller import. A real ws
// connection must still reach preparation; explicit native runs must fail.
const withoutNative=`
  import assert from 'node:assert/strict';
  import fs from 'node:fs';
  import Module from 'node:module';
  let nativeAttempts=0;
  const load=Module._load;
  Module._load=function(name,...args){
    if(name==='uWebSockets.js'){nativeAttempts++;throw Error('nx110_missing_native_control');}
    return load.call(this,name,...args);
  };
`;
const child=(code,status=0)=>{
  const result=spawnSync(process.execPath,['--input-type=module','-e',withoutNative+code+"\nconsole.log('NX110_TRANSPORT_CONTROL_OK');"],{encoding:'utf8',timeout:120000});
  assert.equal(result.error,undefined);
  assert.equal(result.signal,null);
  assert.equal(result.status,status,result.stderr+'\n'+result.stdout);
  assert.equal(result.stdout.trim(),'NX110_TRANSPORT_CONTROL_OK',result.stderr);
};

test('NX110 transport options reject implicit fallback before side effects',async t=>{
  const out=output(t);
  for(const transport of ['auto','',undefined,null,0,{}]){
    await assert.rejects(runOwnershipScenario({actors:1,gameMinutes:1,seed:110,runId:'nx110_transport_options',out,transport}),/nx110_options/);
    assert.equal(fs.existsSync(out),false);
    assert.equal(fs.existsSync(out+'.summary.json'),false);
  }
});

test('NX110 ownership API prepares a real ws participant with native unavailable',{timeout:150000},t=>{
  const out=output(t);
  child(`
    const {runOwnershipScenario}=await import(${JSON.stringify(moduleUrl.href)});
    const abort=new AbortController();let prepared=false,cleanup;
    await assert.rejects(runOwnershipScenario({actors:1,gameMinutes:1,seed:110,runId:'nx110_ws_control',out:${JSON.stringify(out)},signal:abort.signal,
      onPhase({phase,server,actors,cleanup:stopped}){
        if(phase==='prepared'){
          assert.equal(server.app.ws.kind,'ws');assert.equal(server.app.config.transport,'ws');
          assert.equal(actors.length,1);assert.equal(actors[0].client.ws.readyState,1);
          prepared=true;abort.abort();
        }
        if(phase==='stopped')cleanup=stopped;
      }}),/nx110_aborted/);
    assert.equal(prepared,true);assert.equal(nativeAttempts,0);
    assert.deepEqual(cleanup,{timers:0,sockets:0,clientWaiters:0});
    const summary=JSON.parse(fs.readFileSync(${JSON.stringify(out+'.summary.json')},'utf8'));
    assert.deepEqual(summary.transport,{requested:'ws',actual:'ws'});
    assert.equal(summary.actorsConnected,1);assert.equal(summary.failurePhase,'prepared');
    assert.deepEqual(summary.errors,{server:0,http:0,bot:0,events:[]});
  `);
});

test('NX110 explicit native API fails closed without a ws fallback',t=>{
  const out=output(t);
  child(`
    const {runOwnershipScenario}=await import(${JSON.stringify(moduleUrl.href)});
    await assert.rejects(runOwnershipScenario({actors:1,gameMinutes:1,seed:110,runId:'nx110_uws_control',out:${JSON.stringify(out)},transport:'uws'}),/^Error: nx110_native_unavailable$/);
    assert.equal(nativeAttempts,1);
    const summary=JSON.parse(fs.readFileSync(${JSON.stringify(out+'.summary.json')},'utf8'));
    assert.equal(summary.status,'NO-GO');assert.equal(summary.failurePhase,'boot');
    assert.deepEqual(summary.transport,{requested:'uws',actual:null});
    assert.equal(summary.actorsConnected,0);
    assert.deepEqual(summary.cleanup,{timers:0,sockets:0,clientWaiters:0});
  `);
});

test('NX110 original CLI keeps native admission mandatory',t=>{
  const out=output(t);
  child(`
    process.argv=[process.execPath,${JSON.stringify(fileURLToPath(moduleUrl))},'--actors','1','--game-minutes','1','--seed','110','--run-id','nx110_cli_control','--out',${JSON.stringify(out)}];
    await import(${JSON.stringify(moduleUrl.href)});
    assert.equal(process.exitCode,1);assert.equal(nativeAttempts,1);
    const summary=JSON.parse(fs.readFileSync(${JSON.stringify(out+'.summary.json')},'utf8'));
    assert.equal(summary.status,'NO-GO');assert.equal(summary.failure,'nx110_native_unavailable');
    assert.deepEqual(summary.transport,{requested:'uws',actual:null});
    assert.equal(summary.actorsConnected,0);
  `,1);
});
