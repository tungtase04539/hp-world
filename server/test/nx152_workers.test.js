import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import childProcess from 'node:child_process';
import {syncBuiltinESMExports} from 'node:module';
import {fileURLToPath} from 'node:url';
import * as harness from '../bots/v2_scenarios.mjs';

const harnessUrl=new URL('../bots/v2_scenarios.mjs',import.meta.url).href;
const sourceSha='1520'.repeat(10);
const cli=['--smoke','--actors','2','--seconds','1','--out','nx152.jsonl'];
function scratch(t){
  const dir=fs.mkdtempSync(path.join(process.env.OUT??fileURLToPath(new URL('./',import.meta.url)),'nx152-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;
}
async function fixture(t,handle){
  const server=http.createServer(handle);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));});
  return 'http://127.0.0.1:'+server.address().port;
}
const health=(res,value)=>{res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(value));};
async function trackOwned(run,control=()=>{}){
  const fork=childProcess.fork,children=[],exits=[];
  childProcess.fork=(...args)=>{
    const child=fork(...args);children.push(child);control(child);
    exits.push(new Promise(resolve=>child.once('exit',(code,signal)=>resolve({code,signal}))));return child;
  };
  syncBuiltinESMExports();
  let result,failure;
  try{result=await run();}catch(e){failure=e;}
  finally{childProcess.fork=fork;syncBuiltinESMExports();}
  assert.ok(children.every(child=>child.exitCode!==null||child.signalCode!==null),'harness awaits every owned child exit');
  const observed=await Promise.all(exits);
  assert.deepEqual(observed,children.map(()=>({code:0,signal:null})),'no abort, forced termination or leaked child');
  return {result,failure,children:observed};
}

test('NX152 base-red: --net-workers accepts explicit 0/2 and preserves absence',()=>{
  assert.equal(harness.parseV2BotArgs([...cli,'--net-workers','2']).netWorkers,2);
  assert.equal(harness.parseV2BotArgs([...cli,'--net-workers','0']).netWorkers,0);
  assert.equal(harness.parseV2BotArgs(cli).netWorkers,undefined);
  for(const value of ['1','-1','2.5','NaN','Infinity','','02','2.0',' 2','0x2','undefined','null'])
    assert.throws(()=>harness.parseV2BotArgs([...cli,'--net-workers',value]),/argument/,'invalid '+value);
  for(const extra of [['--net-workers'],['--net-workers','--tick-report'],['--net-workers','2','--net-workers','0'],
    ['--net-workers=2'],['--net-workers','2','--unknown','0'],['--transport','uws']])
    assert.throws(()=>harness.parseV2BotArgs([...cli,...extra]),/argument/);
});

test('NX152 API refuses invalid workers and ws conflicts before boot',async t=>{
  const dir=scratch(t),original=childProcess.fork;let forks=0;
  childProcess.fork=(...args)=>{forks++;return original(...args);};syncBuiltinESMExports();
  try{
    const base={mode:'smoke',actors:1,seconds:1,out:path.join(dir,'refused.jsonl')};
    for(const netWorkers of [1,-2,2.5,NaN,Infinity,null,'2',true])
      await assert.rejects(harness.runV2BotHarness({...base,netWorkers}),/argument/);
    await assert.rejects(harness.runV2BotHarness({...base,netWorkers:2,transport:'ws'}),/worker_transport/);
    await assert.rejects(harness.runV2BotHarness({...base,netWorkers:0,transport:'ws'}),/worker_transport/);
    assert.equal(forks,0);assert.deepEqual(fs.readdirSync(dir),[]);
  }finally{childProcess.fork=original;syncBuiltinESMExports();}
});

test('NX152 negative controls: bounded real HTTP probe rejects malformed health and mismatched counts',async t=>{
  assert.equal(harness.V2_WORKER_PROOF_VERSION,'net-worker-proof/1');
  let value={ok:true,workers:2,transport:'uws'},requests=0;
  const url=await fixture(t,(req,res)=>{
    requests++;assert.equal(req.method,'GET');assert.equal(req.url,'/healthz');health(res,value);
  });
  // The positive proof is covered only by the owned real-server runs below.
  for(const bad of [{ok:false,workers:2,transport:'uws'},{ok:'true',workers:2,transport:'uws'},
    {ok:true,workers:0,transport:'uws'},{ok:true,workers:'2',transport:'uws'},
    {ok:true,workers:2,transport:'ws'},{status:'ok',workers:2,transport:'uws'},null,[],{}]){
    value=bad;
    await assert.rejects(harness.probeV2Workers({serverUrl:url,expectedWorkers:2,sourceSha}),/worker_health/);
  }
  value={ok:true,workers:2,transport:'uws'};
  await assert.rejects(harness.probeV2Workers({serverUrl:url,expectedWorkers:0,sourceSha}),/worker_health/);
  const before=requests;
  for(const bad of [undefined,null,152,'A'.repeat(40),'a'.repeat(39),'a'.repeat(41),'g'.repeat(40),sourceSha+' '])
    await assert.rejects(harness.probeV2Workers({serverUrl:url,expectedWorkers:2,sourceSha:bad}),/worker_source/);
  for(const bad of [undefined,1,-1,2.1,'2',NaN])
    await assert.rejects(harness.probeV2Workers({serverUrl:url,expectedWorkers:bad,sourceSha}),/worker_count/);
  assert.equal(requests,before,'invalid source/count never fetches');
});

test('NX152 negative controls: probe refuses external, userinfo, redirects and non-root endpoints',async t=>{
  assert.equal(typeof harness.probeV2Workers,'function');
  const fetch=globalThis.fetch;let fetched=0;
  globalThis.fetch=()=>{fetched++;throw Error('external request forbidden');};
  try{
    for(const serverUrl of ['https://127.0.0.1:1234','http://example.invalid:1234','http://127.0.0.1',
      'http://localhost:1234','http://127.0.0.1:1234@external.invalid','http://u:p@127.0.0.1:1234',
      'http://127.0.0.1:1234/path','http://127.0.0.1:1234/?x=1','http://127.0.0.1:1234/#x',
      'http://127.1:1234','http://2130706433:1234','file:///healthz','not a url'])
      await assert.rejects(harness.probeV2Workers({serverUrl,expectedWorkers:2,sourceSha}),/worker_endpoint/);
    assert.equal(fetched,0);
  }finally{globalThis.fetch=fetch;}
  let followed=0;
  const destination=await fixture(t,(_req,res)=>{followed++;health(res,{ok:true,workers:2,transport:'uws'});});
  const redirect=await fixture(t,(_req,res)=>{res.writeHead(302,{location:destination+'/healthz'});res.end();});
  await assert.rejects(harness.probeV2Workers({serverUrl:redirect,expectedWorkers:2,sourceSha}),/worker_health/);
  assert.equal(followed,0,'redirect never followed, even to loopback');
});

test('NX152 negative controls: HTTP status, malformed JSON, byte limits and slow bodies fail closed',async t=>{
  assert.equal(typeof harness.probeV2Workers,'function');
  let mode='status';
  const url=await fixture(t,(_req,res)=>{
    if(mode==='status'){res.writeHead(503);res.end('{"ok":true,"workers":2,"transport":"uws"}');}
    else if(mode==='json')res.end('{');
    else if(mode==='length'){res.writeHead(200,{'content-length':'1000000'});res.end('x');}
    else if(mode==='bytes'){res.writeHead(200);res.write(' '.repeat(4096));res.end(' '.repeat(4097));}
    else {res.writeHead(200);res.write('{');}
  });
  for(mode of ['status','json','length','bytes','slow']){
    const at=performance.now();
    await assert.rejects(harness.probeV2Workers({serverUrl:url,expectedWorkers:2,sourceSha}),/worker_health/);
    assert.ok(performance.now()-at<7000,'bounded '+mode);
  }
});

// Fixed v1 bytes are independent of the current schema/serializer. CRLF fixtures
// are normalized at the boundary; no repository line-ending policy is changed.
const v1Fixtures=`{"version":1,"kind":"wallet","sequence":1,"runId":"nx152_fixture","seed":152,"baseHash":"1111111111111111111111111111111111111111","sourceHash":"2222222222222222222222222222222222222222222222222222222222222222","configHash":"3333333333333333333333333333333333333333333333333333333333333333","harnessHash":"4444444444444444444444444444444444444444444444444444444444444444","monotonicMs":1,"timeVn":"2026-11-12T00:00:00.000+07:00","actor":"a_111111111111111111111111","cohort":"adult","job":null,"service":null,"action":null,"quality":null,"rank":null,"group":null,"groupSize":null,"u18":false,"durationS":null,"activeS":null,"afkS":null,"gross":0,"net":-70,"passiveCredit":0,"costs":[{"source":"economy_buy","amount":70}],"capApplied":null,"replay":null,"refusal":null,"balanceBefore":1000,"balanceAfter":930,"receipt":"r_11111111111111111111111111111111","source":"economy_buy","bucket":null,"committedAtVn":"2026-11-12T00:00:00.000+07:00","detail":null}
{"version":1,"kind":"passive","sequence":2,"runId":"nx152_fixture","seed":152,"baseHash":"1111111111111111111111111111111111111111","sourceHash":"2222222222222222222222222222222222222222222222222222222222222222","configHash":"3333333333333333333333333333333333333333333333333333333333333333","harnessHash":"4444444444444444444444444444444444444444444444444444444444444444","monotonicMs":2,"timeVn":"2026-11-12T00:00:00.000+07:00","actor":"a_111111111111111111111111","cohort":"adult","job":null,"service":null,"action":null,"quality":null,"rank":null,"group":null,"groupSize":null,"u18":false,"durationS":null,"activeS":null,"afkS":null,"gross":0,"net":0,"passiveCredit":50,"costs":[],"capApplied":{"requested":60,"applied":50,"limit":null,"reduced":true},"replay":null,"refusal":null,"balanceBefore":null,"balanceAfter":null,"receipt":"r_22222222222222222222222222222222","source":"shop4_passive","bucket":"shop","committedAtVn":"2026-11-12T00:00:00.000+07:00","detail":null}
`;
test('NX152 fixed strict financial v1 fixtures serialize/parse byte-for-byte, including CRLF input',()=>{
  for(const fixture of [v1Fixtures,v1Fixtures.replaceAll('\n','\r\n')]){
    const normalized=fixture.replaceAll('\r\n','\n');
    const rows=normalized.trimEnd().split('\n').map(harness.parseV2BotLine);
    assert.equal(rows.map(row=>JSON.stringify(row)+'\n').join(''),v1Fixtures);
    for(const row of rows){
      assert.deepEqual(Object.keys(row),harness.V2_BOT_LOG_SCHEMA.fields);
      assert.throws(()=>harness.parseV2BotLine(JSON.stringify({...row,workerProof:{}})),/schema/);
      assert.throws(()=>harness.parseV2BotLine(JSON.stringify({...row,netWorkers:2})),/schema/);
    }
  }
});

for(const netWorkers of [undefined,0,2])test('NX152 real owned v2 API/IPC: '+(netWorkers===undefined?'absent legacy ws':`uws workers=${netWorkers}`),{timeout:150000},async t=>{
  harness.parseV2BotArgs([...cli,'--net-workers','2']); // base fails before boot
  const dir=scratch(t),out=path.join(dir,'real.jsonl');
  const env={NET_WORKERS:process.env.NET_WORKERS,TRANSPORT:process.env.TRANSPORT};
  process.env.NET_WORKERS='7';process.env.TRANSPORT='ws';
  const fetch=globalThis.fetch;let observed,liveHealth;
  globalThis.fetch=async(url,opts)=>{
    const response=await fetch(url,opts);
    if(String(url).endsWith('/healthz'))observed={url:String(url),health:await response.clone().json()};
    if(!liveHealth)liveHealth=observed?.health??await (await fetch(new URL('/healthz',url))).json();
    return response;
  };
  let tracked;
  try{
    const {testConfig}=await import('./helpers/client.mjs');
    assert.equal(testConfig().net.workers,0);assert.equal(testConfig().transport,'auto');
    assert.equal(testConfig({NET_WORKERS:'2',TRANSPORT:'uws'}).net.workers,2);
    tracked=await trackOwned(()=>harness.runV2BotHarness({mode:'smoke',actors:2,seconds:1,warmupSeconds:0,v2:1,
      seed:152,runId:'nx152_real_'+(netWorkers??'absent'),out,...(netWorkers===undefined?{}:{netWorkers})}));
  }finally{
    globalThis.fetch=fetch;
    for(const [key,value]of Object.entries(env)){if(value===undefined)delete process.env[key];else process.env[key]=value;}
  }
  assert.ifError(tracked.failure);const r=tracked.result;
  assert.equal(r.reconciliation.ok,true);assert.equal(r.actorsConnected,2);assert.ok(r.legacySnapshots>0);assert.ok(r.httpRequests>0);
  assert.equal(r.aborted,false);assert.equal(r.timersAfterStop,0);
  for(const key of ['serverErrors','botErrors','decodeErrors','connectFailures'])assert.equal(r[key],0,key);
  assert.ok(r.features.includes('jobs4'));assert.ok(r.features.includes('services'));
  const rows=fs.readFileSync(out,'utf8').trimEnd().split('\n').map(harness.parseV2BotLine);
  assert.equal(rows.at(-1).detail.reconciliationOk,true);assert.equal(rows.at(-1).detail.aborted,false);
  assert.ok(rows.some(row=>row.kind==='action'&&row.action==='catalog'));
  for(const row of rows)assert.deepEqual(Object.keys(row),harness.V2_BOT_LOG_SCHEMA.fields);
  if(netWorkers===undefined){
    assert.equal(r.workerProof,undefined);assert.equal(observed,undefined);assert.equal(fs.existsSync(out+'.workers.json'),false);
    assert.equal(liveHealth.transport,'ws');assert.equal(liveHealth.workers,0);
    assert.equal(rows[0].kind,'run');
  }else{
    assert.deepEqual(r.workerProof,{schema:'net-worker-proof/1',requestedWorkers:netWorkers,effectiveWorkers:netWorkers,
      transport:'uws',sourceSha:rows[0].baseHash});
    const sidecar=JSON.parse(fs.readFileSync(out+'.workers.json','utf8'));
    assert.deepEqual(Object.keys(sidecar),['runId','out','workerProof','health','boot']);
    assert.deepEqual(sidecar,{runId:'nx152_real_'+netWorkers,out,workerProof:r.workerProof,
      health:{ok:true,workers:netWorkers,transport:'uws'},boot:{game:observed.url.slice(0,-8),sourceSha:rows[0].baseHash}});
    assert.equal(observed.health.ok,true);assert.equal(observed.health.workers,netWorkers);assert.equal(observed.health.transport,'uws');
    assert.equal('status' in sidecar.health,false);assert.match(r.workerProof.sourceSha,/^[a-f0-9]{40}$/);
    const bytes=fs.readFileSync(out+'.workers.json','utf8');
    await assert.rejects(harness.runV2BotHarness({mode:'smoke',actors:1,seconds:1,out,netWorkers}),/output_exists/);
    assert.equal(fs.readFileSync(out+'.workers.json','utf8'),bytes);
  }
  t.diagnostic(JSON.stringify({mode:netWorkers??'absent',snapshots:r.legacySnapshots,http:r.httpRequests,children:tracked.children,workerProof:r.workerProof}));
});

test('NX152 labelled probe-failure control: child exits 0 before capture while parent reports proof error',{timeout:150000},async t=>{
  harness.parseV2BotArgs([...cli,'--net-workers','2']);
  const dir=scratch(t),out=path.join(dir,'failed.jsonl'),fetch=globalThis.fetch;let observed;
  globalThis.fetch=async(url,opts)=>{
    const response=await fetch(url,opts);
    if(!String(url).endsWith('/healthz'))return response;
    observed={url:String(url),value:await response.json()};
    const bad=new Response(JSON.stringify({...observed.value,workers:0,rawSecret:'negative_control'}),{status:200});
    Object.defineProperty(bad,'url',{value:String(url)});return bad;
  };
  let tracked;
  try{tracked=await trackOwned(()=>harness.runV2BotHarness({mode:'smoke',actors:2,seconds:1,out,netWorkers:2,runId:'nx152_probe_fail'}));}
  finally{globalThis.fetch=fetch;}
  assert.match(tracked.failure?.message??'',/worker_health/);assert.equal(tracked.children.length,1);
  assert.equal(observed.value.workers,2,'negative response came from an actual uws+2 child');
  assert.equal(fs.existsSync(out),false,'proof must precede capture');
  const bytes=fs.readFileSync(out+'.workers.json','utf8'),sidecar=JSON.parse(bytes);
  assert.equal(sidecar.workerProof,null);assert.deepEqual(sidecar.health,{ok:true,workers:0,transport:'uws'});
  assert.equal(sidecar.boot.game+'/healthz',observed.url);assert.match(sidecar.boot.sourceSha,/^[a-f0-9]{40}$/);
  assert.equal(sidecar.runId,'nx152_probe_fail');assert.equal(sidecar.out,out);assert.equal(bytes.includes('rawSecret'),false);
  await assert.rejects(harness.runV2BotHarness({mode:'smoke',actors:1,seconds:1,out,netWorkers:2}),/output_exists/);
  await assert.rejects(harness.runV2BotHarness({mode:'smoke',actors:1,seconds:1,out}),/output_exists/);
  assert.equal(fs.readFileSync(out+'.workers.json','utf8'),bytes,'failed-run diagnostics are never replaced');
  t.diagnostic(JSON.stringify({negativeControl:true,error:tracked.failure.message,children:tracked.children}));
});

test('NX152 labelled malformed boot-source control: health cannot replace the owned source identity',{timeout:150000},async t=>{
  harness.parseV2BotArgs([...cli,'--net-workers','2']);
  const dir=scratch(t),out=path.join(dir,'source.jsonl');
  const tracked=await trackOwned(()=>harness.runV2BotHarness({mode:'smoke',actors:1,seconds:1,out,netWorkers:2,runId:'nx152_bad_source'}),child=>{
    child.prependListener('message',message=>{if(message.value?.identity)message.value.identity.baseHash='A'.repeat(40);});
  });
  assert.match(tracked.failure?.message??'',/worker_source/);assert.equal(tracked.children.length,1);
  assert.equal(fs.existsSync(out),false);
  const sidecar=JSON.parse(fs.readFileSync(out+'.workers.json','utf8'));
  assert.equal(sidecar.workerProof,null);assert.equal(sidecar.boot.sourceSha,null);assert.equal(sidecar.health,null);
  t.diagnostic(JSON.stringify({negativeControl:true,error:tracked.failure.message,children:tracked.children}));
});

for(const afterCapture of [false,true])test('NX152 real uws+2 abort cleanup '+(afterCapture?'after capture':'before capture'),{timeout:150000},async t=>{
  harness.parseV2BotArgs([...cli,'--net-workers','2']);
  const dir=scratch(t),out=path.join(dir,'abort.jsonl'),controller=new AbortController();let timer;
  if(!afterCapture)controller.abort();
  const poll=afterCapture?setInterval(()=>{
    if(timer||!fs.existsSync(out))return;timer=setTimeout(()=>controller.abort(),250);
  },20):undefined;
  let tracked;
  try{tracked=await trackOwned(()=>harness.runV2BotHarness({mode:'smoke',actors:2,seconds:30,out,netWorkers:2,runId:'nx152_abort',signal:controller.signal}));}
  finally{clearInterval(poll);clearTimeout(timer);}
  assert.match(tracked.failure?.message??'',/aborted/);assert.equal(tracked.children.length,1);
  assert.equal(fs.existsSync(out),afterCapture);
  if(afterCapture){
    const rows=fs.readFileSync(out,'utf8').trimEnd().split('\n').map(harness.parseV2BotLine);
    assert.equal(rows.at(-1).kind,'stop');assert.equal(rows.at(-1).detail.aborted,true);
    assert.equal(rows.at(-1).detail.reconciliationOk,true);
  }
  const sidecar=JSON.parse(fs.readFileSync(out+'.workers.json','utf8'));
  assert.equal(sidecar.workerProof.effectiveWorkers,2);
  t.diagnostic(JSON.stringify({aborted:true,afterCapture,children:tracked.children}));
});

for(const netWorkers of [0,2])test('NX152 labelled missing-native control: workers='+netWorkers+' fails without a ws fallback',{timeout:150000},async t=>{
  harness.parseV2BotArgs([...cli,'--net-workers','2']);
  const dir=scratch(t),preload=path.join(dir,'native-control.mjs'),out=path.join(dir,'native.jsonl');
  fs.writeFileSync(preload,`import Module from 'node:module';
    const load=Module._load;Module._load=function(name,...args){
      if(name==='uWebSockets.js')throw Error('nx152_negative_native_control');return load.call(this,name,...args);
    };`);
  const script=`import cp from 'node:child_process';import {syncBuiltinESMExports} from 'node:module';
    const exits=[],fork=cp.fork;cp.fork=(...a)=>{const c=fork(...a);c.on('exit',(code,signal)=>exits.push({code,signal}));return c;};syncBuiltinESMExports();
    const m=await import(${JSON.stringify(harnessUrl)});let error=null;
    try{await m.runV2BotHarness({mode:'smoke',actors:1,seconds:1,netWorkers:${netWorkers},out:${JSON.stringify(out)},runId:'nx152_no_native'});}
    catch(e){error=e.message;}console.log(JSON.stringify({error,exits}));`;
  const r=childProcess.spawnSync(process.execPath,['--import',preload,'--input-type=module','-e',script],{encoding:'utf8',timeout:120000});
  assert.equal(r.status,0,r.stderr);assert.equal(r.signal,null);
  const result=JSON.parse(r.stdout.trim());assert.match(result.error??'',/uws_unavailable/);
  assert.deepEqual(result.exits,[{code:0,signal:null}]);assert.equal(fs.existsSync(out),false);
  const sidecar=JSON.parse(fs.readFileSync(out+'.workers.json','utf8'));assert.equal(sidecar.workerProof,null);
  t.diagnostic(JSON.stringify({negativeControl:true,...result}));
});
