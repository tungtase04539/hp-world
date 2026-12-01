import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {parseV2BotArgs, runV2BotHarness, parseV2BotLine} from '../bots/v2_scenarios.mjs';

test('I1g import performs no IO, registers no timer/subscriber, and does not load v2 producers',()=>{
  const url=new URL('../bots/v2_scenarios.mjs',import.meta.url).href;
  const source=fs.readFileSync(new URL(url),'utf8');
  // Load the exact bytes from memory so the loader's own file read is not
  // mistaken for IO performed by the imported module.
  const memoryUrl='data:text/javascript;base64,'+Buffer.from(source).toString('base64');
  const script=`import fs from 'node:fs';
    const fail=()=>{throw Error('import side effect')};
    for(const key of ['readFileSync','writeFileSync','createWriteStream','mkdirSync'])fs[key]=fail;
    globalThis.setTimeout=fail;globalThis.setInterval=fail;globalThis.fetch=fail;
    const before=process.eventNames().map(String).sort();
    const m=await import(${JSON.stringify(memoryUrl)});
    if(typeof m.createV2BotCapture!=='function'||m.V2_BOT_LOG_SCHEMA.version!==1)throw Error('missing capture contract');
    if(JSON.stringify(before)!==JSON.stringify(process.eventNames().map(String).sort()))throw Error('listener');`;
  const r=spawnSync(process.execPath,['--input-type=module','-e',script],{timeout:15000,encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);
  assert.equal(/^import .*from ['"](?!node:)/m.test(source),false,'only builtins may load at import time');
});

test('I1g exact smoke/soak/CCU CLI and comparison options reject ambiguous/unbounded input',()=>{
  const smoke=parseV2BotArgs(['--smoke','--actors','8','--seconds','120','--out','/tmp/bots.jsonl']);
  assert.equal(smoke.actors,8);assert.equal(smoke.seconds,120);assert.equal(smoke.v2,1);
  assert.equal(parseV2BotArgs(['--soak','--actors','200','--minutes','120','--out','x']).seconds,7200);
  const ccu=parseV2BotArgs(['--ccu','500','--tick-report','--out','x','--server-root','/tmp/pre/server','--v2','0','--seed','7','--run-id','ABBA_A1','--warmup-seconds','30','--minutes','2']);
  assert.equal(ccu.actors,500);assert.equal(ccu.seconds,120);assert.equal(ccu.warmupSeconds,30);assert.equal(ccu.v2,0);
  for(const argv of [[],['--smoke','--soak','--out','x'],['--smoke','--actors','0','--out','x'],['--ccu','500','--out','x'],['--soak','--minutes','NaN','--out','x'],['--smoke','--v2','2','--out','x'],['--smoke','--out','x','--unknown']])assert.throws(()=>parseV2BotArgs(argv),/argument/);
});

test('I1g own ephemeral server discovers all I1 services, authenticates generated actors and flushes before stop',async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'i1g-harness-')),out=path.join(dir,'run.jsonl');
  try{
    const result=await runV2BotHarness({mode:'smoke',actors:2,seconds:2,warmupSeconds:0,v2:1,seed:71,runId:'i1g_boot',out});
    assert.equal(result.reconciliation.ok,true);assert.equal(result.serverErrors,0);
    assert.equal(result.actorsConnected,2);assert.equal(result.timersAfterStop,0);
    assert.ok(result.features.includes('jobs4'));assert.ok(result.features.includes('services'));
    assert.ok(result.httpRequests>0);assert.ok(result.legacySnapshots>0);
    const rows=fs.readFileSync(out,'utf8').trim().split('\n').map(parseV2BotLine);
    assert.equal(rows[0].kind,'run');assert.equal(rows.at(-1).kind,'stop');
    assert.ok(rows.some(r=>r.kind==='action'&&r.action==='catalog'));
    assert.ok(rows.filter(r=>r.kind==='action').every(r=>r.gross===null&&r.net===null));
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('I1g v2=0 loads a target server root without importing any v2 integration/features',async()=>{
  // A loader trap checks the executed off branch, not a string-only assertion.
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'i1g-off-')),loader=path.join(dir,'loader.mjs');
  fs.writeFileSync(loader,`export async function resolve(specifier,context,next){
    if(/game\\/v2\\/(integration|features)\\//.test(specifier))throw Error('forbidden v2 import');
    return next(specifier,context);
  }`);
  const url=new URL('../bots/v2_scenarios.mjs',import.meta.url).href,out=path.join(dir,'off.jsonl');
  const script=`const {runV2BotHarness}=await import(${JSON.stringify(url)});
    const r=await runV2BotHarness({mode:'ccu',actors:1,seconds:1,warmupSeconds:0,tickReport:true,v2:0,seed:3,runId:'off_branch',serverRoot:${JSON.stringify(path.resolve('..'))},out:${JSON.stringify(out)}});
    if(r.timersAfterStop!==0||r.serverErrors!==0||r.actorsConnected!==1)throw Error('off cleanup');`;
  try{
    const r=spawnSync(process.execPath,['--experimental-loader',pathToFileURL(loader).href,'--input-type=module','-e',script],{timeout:90000,encoding:'utf8'});
    assert.equal(r.status,0,r.stderr);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('I1g warmup excludes admission ticks and abort flushes an incomplete run before disposing the server',async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'i1g-abort-')),out=path.join(dir,'abort.jsonl'),controller=new AbortController();
  let timer,observed;
  try{
    // Wait for the real capture file, then allow one measured tick sample.
    // Warmup creates no output file and cannot contribute to that sample.
    const watch=setInterval(()=>{
      if(timer||!fs.existsSync(out))return;
      observed=Date.now();timer=setTimeout(()=>controller.abort(),1500);
    },20);
    const started=Date.now();
    try{
      await assert.rejects(runV2BotHarness({mode:'ccu',actors:1,seconds:30,warmupSeconds:2,v2:0,seed:91,
        runId:'i1g_abort',out,signal:controller.signal}),/aborted/);
    }finally{clearInterval(watch);clearTimeout(timer);}
    const rows=fs.readFileSync(out,'utf8').trim().split('\n').map(parseV2BotLine),ticks=rows.filter(r=>r.kind==='tick');
    assert.ok(observed-started>=2000,'admission and warmup precede the output');
    assert.equal(rows[0].detail.warmupSeconds,2);assert.equal(rows[0].detail.warmupExcluded,true);
    assert.ok(ticks.length>0);assert.ok(ticks.every(r=>r.detail.tick.count===r.detail.tick.samples.length));
    // Producer ring retained the warmup, but exported count starts at begin.
    assert.ok(ticks.reduce((n,r)=>n+r.detail.tick.count,0)<60);
    assert.equal(rows.at(-1).kind,'stop');assert.equal(rows.at(-1).detail.aborted,true);
    assert.equal(rows.at(-1).detail.reconciliationOk,true);assert.equal(rows.at(-1).detail.serverErrors,0);
    assert.ok(rows.at(-1).detail.captureQueries>0);assert.ok(rows.at(-1).detail.writeWaitMs>=0);
    await assert.rejects(runV2BotHarness({mode:'smoke',actors:1,seconds:1,runId:'reuse',out}),/output_exists/);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
