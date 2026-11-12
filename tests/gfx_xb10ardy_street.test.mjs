import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import * as golden from '../tools/qa/gfx/golden.mjs';
import * as probe from '../tools/qa/gfx/xb10_probe.mjs';
import * as perf from '../tools/qa/gfx/xb10_perf_golden.mjs';
import {install} from '../js/gfx/golden_hook.js';
import {emit} from '../js/gamehooks.js';
import {programJournal} from '../js/gfx/warmup.js';
import {probeChecks} from './fixtures/gbfxa/probe_checks.mjs';
import {streetPlanIdentity} from '../tools/gfx/street_bake.mjs';
import {streetPlanKey,streetPlanFacts} from '../js/gfx/street_qa/plans.js';
const root=fileURLToPath(new URL('../',import.meta.url)),out=process.env.OUT||path.join(os.tmpdir(),'gfx-xb10ardy');
const source=f=>fs.readFileSync(path.join(root,f),'utf8');
const required=(object,key)=>{assert.equal(typeof object[key],'function',key+' implements the street contract');return object[key];};
const plain=x=>JSON.parse(JSON.stringify(x));

test('GBRc CLI: golden accepts and propagates street flags through --plan',()=>{
  const p=JSON.parse(execFileSync(process.execPath,['tools/qa/gfx/golden.mjs','--plan','--flags','gfx2=1','--street-ready-ms','300000','--street-plans','fixture-plans'],{cwd:root,encoding:'utf8',timeout:30000,stdio:['ignore','pipe','pipe']}));
  assert.equal(p.streetReadyMs,300000);assert.equal(p.streetPlans,path.resolve('fixture-plans'));assert.equal(new URL(p.url).searchParams.get('streetplans'),'/__street_plans__');
});
test('GBRc CLI: finite integer, missing, duplicate and injection bounds in every parser',()=>{
  const parse=required(golden,'parseStreetArgs');
  assert.deepEqual(parse([]),{streetReadyMs:0,streetPlans:null});
  assert.equal(parse(['--street-ready-ms','900000']).streetReadyMs,900000);
  for(const v of ['-1','1.2','NaN','Infinity','1e3','','9007199254740992'])assert.throws(()=>parse(['--street-ready-ms',v]),/street-ready-ms/);
  for(const argv of [['--street-ready-ms'],['--street-ready-ms','--plan'],['--street-ready-ms','0','--street-ready-ms','1'],['--street-plans'],['--street-plans','a','--street-plans','b'],['--street-plans','a'],['--street-plans','a','--street-ready-ms','300001']])assert.throws(()=>parse(argv),/street/);
  assert.equal(parse(['--street-plans','a','--street-ready-ms','300000']).streetReadyMs,300000);
  assert.equal(golden.parseArgs([]).streetReadyMs,0);
  assert.equal(golden.parseArgs(['--street-ready-ms','17']).streetReadyMs,17);
  assert.throws(()=>golden.parseArgs(['--street-ready-ms','1','--street-ready-ms','2']),/Duplicate/);
  const pp=required(probe,'parseProbeArgs');assert.equal(pp(['--street-ready-ms','31']).streetReadyMs,31);
  assert.throws(()=>pp(['--street-ready-ms','2','--street-ready-ms','3']),/Duplicate/);
  for(const mode of ['parity','combined','counts,combined'])assert.throws(()=>probe.probePlan({mode,streetPlans:'a',streetReadyMs:1}),/counts/i);
  assert.equal(probe.probePlan({streetReadyMs:19}).streetReadyMs,19);
  assert.equal(probe.probePlan({streetPlans:'a',streetReadyMs:1}).streetPlans,path.resolve('a'));
});
function browserFixture({source='live',missing=false,failure=false}={}){
  let time=500,observed=false;const order=[],listeners=new Set(),renderer={info:{programs:[],render:{frame:0}}};
  const journal=programJournal(renderer,{now:()=>time});journal.mark('warm-done');
  const h={renderer,hooks:{on(name,fn){assert.equal(name,'rendered');listeners.add(fn);return()=>listeners.delete(fn);}},gfx:{warmup:{journal}}};
  if(!missing)h.gfx.street={stats:()=>({frame:{ready:true,planning:false,needsInitialPlan:false,planSource:source,passCounts:{1:1,2:1,3:1,4:1,5:1,6:1,7:1,8:1}}}),async whenSettled({timeoutMs}){order.push(['settle',timeoutMs,observed]);if(failure)throw Error('fixture street timeout');time+=7;return {ready:true,source};}};
  const context=vm.createContext({__hp:h,window:null,performance:{now:()=>-999},__goldenClock:{nativeNow:()=>time},setTimeout,clearTimeout,Error,Promise});context.window=context;
  const page={evaluate:async(fn,arg)=>{context.__arg=arg;return vm.runInContext('('+fn.toString()+')(__arg)',context);}};
  async function frames(n=1,{create=false}={}){for(let i=0;i<n;i++){await new Promise(r=>setImmediate(r));time+=16;observed=true;renderer.info.render.frame++;order.push('rendered');if(create&&i===0)renderer.info.programs.push({id:7,cacheKey:'activation'});for(const f of [...listeners])f();}}
  return {h,page,frames,order,journal,renderer,context,dispose:()=>journal.dispose()};
}
test('GBRc wait: observed facts precede settlement; native navigation/elapsed metadata and injected source agree',async()=>{
  const wait=required(golden,'waitForStreet'),f=browserFixture({source:'injected'});
  try{const pending=wait(f.page,{timeoutMs:300000,injected:true});await f.frames();const r=plain(await pending);assert.equal(r.status,'PASS');assert.equal(r.source,'injected');assert.equal(r.stats.planSource,'injected');assert.ok(r.fromNavMs>=500);assert.ok(r.ms>=7);assert.deepEqual(f.order.find(Array.isArray),['settle',300000,true]);}finally{f.dispose();}
});
test('GBRc wait: flag-off/no street N/A; enabled missing API, rejection and source mismatch FAILED',async()=>{
  const wait=required(golden,'waitForStreet');
  for(const options of [{timeoutMs:0},{timeoutMs:99,enabled:false}]){const f=browserFixture({missing:true});try{assert.equal((await wait(f.page,options)).status,'N/A');}finally{f.dispose();}}
  for(const setup of [{missing:true},{failure:true},{}]){const f=browserFixture(setup);try{const p=wait(f.page,{timeoutMs:17,injected:true});await f.frames();const r=await p;assert.equal(r.status,'FAILED');assert.ok(r.error);}finally{f.dispose();}}
});
test('GBRc drive: settlement -> three rendered frames -> activation creates -> one ready mark -> drive -> ready events',async()=>{
  const prepare=required(golden,'prepareStreetDrive'),f=browserFixture();
  try{const original=f.journal.mark;f.journal.mark=label=>{f.order.push('mark:'+label);original(label);};
    const p=prepare(f.page,{timeoutMs:300000});await f.frames();await f.frames(3,{create:true});const ready=await p;
    assert.equal(ready.streetReady.status,'PASS');assert.equal(ready.streetActivationCreates.length,1);assert.equal(ready.activationFrames,3);assert.ok(f.order.indexOf('mark:ready')>f.order.indexOf(f.order.find(Array.isArray)));
    f.order.push('drive');let checks=await probeChecks({page:f.page,profile:'T1'});assert.equal(checks.checks.length,1);assert.equal(checks.checks[0].pass,true);
    f.renderer.info.programs.push({id:8,cacheKey:'late'});checks=await probeChecks({page:f.page,profile:'T1'});assert.equal(checks.checks[0].pass,false);assert.equal(checks.checks[0].evidence.events[0].phase,'create');
    await assert.rejects(()=>prepare(f.page,{timeoutMs:0}),/already|once/i);
  }finally{f.dispose();}
});
test('GBRc journal: missing ready mark fails; raw releases and warm-done survive without a sliding window',async()=>{
  const f=browserFixture();try{let r=await probeChecks({page:f.page,profile:'T1'});assert.equal(r.checks[0].pass,false);assert.match(r.checks[0].evidence.error,/mark/i);
    f.journal.mark('ready');f.renderer.info.programs.push({id:1,cacheKey:'late'});f.renderer.info.programs.pop();r=await probeChecks({page:f.page,profile:'T1'});assert.deepEqual(Array.from(r.checks[0].evidence.events,e=>e.phase),['create','release']);assert.ok(Array.isArray(r.checks[0].evidence.warmDone));
    assert.doesNotMatch(source('tests/fixtures/gbfxa/probe_checks.mjs'),/62000|sinceMs/);
  }finally{f.dispose();}
});
function hookFixture(stats){const original=()=>{},camera={clone(){return this;},copy(){}},h={camera,player:{group:{visible:true}},camOcclusion(){return true;},dayNight:{t:.2},world:{trees:{getDate:()=>({month:10,day:4}),setDate(){}}},weather:{update:original,force(){},rendered:{state:'clear'}},setTime(){},renderer:{info:{render:{calls:1,triangles:1},memory:{geometries:1,textures:1}}},gfx:{street:{stats:()=>({frame:stats}),whenSettled:()=>new Promise(resolve=>{const off=()=>{if(stats.ready&&!stats.planning&&!stats.needsInitialPlan&&!stats.pendingActivation&&!stats.coalescing){stop();resolve({ready:true,source:stats.planSource});}};const stop=h.hooks?.on?.('rendered',off)??(()=>{});h.__settle=off;off();})}}};return h;}
test('GBRc golden queue: street needs ready, plan, activation and coalescing clear; failures retained',async()=>{
  const location=globalThis.location;globalThis.location={hostname:'localhost',search:''};
  const stats={ready:false,planning:true,needsInitialPlan:true,planSource:'live'},h=hookFixture(stats),a=install(h,{assetController:{assetsBusy:()=>false}});
  try{assert.equal(a.state().queues.street,true);let finished=false;const p=a.settle({timeoutMs:90000,streetTimeoutMs:300000,pause:false}).then(r=>{finished=true;return r;});await new Promise(r=>setImmediate(r));for(let i=0;i<9;i++)emit('rendered');await Promise.resolve();assert.equal(finished,false);
    Object.assign(stats,{ready:true,planning:false,needsInitialPlan:false,pendingActivation:true});for(let i=0;i<9;i++)emit('rendered');await Promise.resolve();assert.equal(finished,false);
    stats.pendingActivation=false;stats.coalescing=true;assert.equal(a.state().queues.street,true);stats.coalescing=false;
    h.__settle?.();await new Promise(r=>setImmediate(r));for(let i=0;i<9;i++)emit('rendered');const r=await p;assert.equal(r.settled,true);assert.equal(r.streetReady.source,'live');assert.equal(r.streetReady.status,'PASS');
  }finally{a.release();globalThis.location=location;}
});
test('GBRc golden deadlines: independent 90s queues and 900/600s street; explicit 300s override',async()=>{
  const location=globalThis.location,st=globalThis.setTimeout,ct=globalThis.clearTimeout;globalThis.location={hostname:'localhost',search:''};
  const scheduled=new Map();let seq=0;globalThis.setTimeout=(fn,ms)=>{scheduled.set(++seq,{fn,ms});return seq;};globalThis.clearTimeout=id=>scheduled.delete(id);
  const a=install(hookFixture({ready:false,planning:true}),{assetController:{assetsBusy:()=>false}});
  try{for(const expected of [900000,600000,300000]){const p=a.settle(expected===300000?{streetTimeoutMs:expected,pause:false}:{pause:false});await Promise.resolve();await Promise.resolve();const timers=[...scheduled.values()];assert.ok(timers.some(t=>t.ms===90000));assert.ok(timers.some(t=>t.ms===expected));timers.find(t=>t.ms===90000).fn();await Promise.resolve();let done=false;p.then(()=>done=true);await Promise.resolve();assert.equal(done,false);timers.find(t=>t.ms===expected).fn();const r=await p;assert.equal(r.settled,false);assert.equal(r.streetReady.status,'FAILED');assert.match(r.streetReady.error,/timeout/i);}}
  finally{a.release();globalThis.location=location;globalThis.setTimeout=st;globalThis.clearTimeout=ct;}
});
function planFixture(profile='T1'){fs.mkdirSync(out,{recursive:true});const dir=fs.mkdtempSync(path.join(out,'owned-plan-')),facts={hour:10,weather:{state:'clear',wet:0},date:{month:10,day:4},events:null,lunar:null},gz=gzipSync(JSON.stringify({fixture:true})),key=streetPlanKey(profile,facts,null),rel=`${profile}/${key}.plan.json.gz`;fs.mkdirSync(path.join(dir,profile));fs.writeFileSync(path.join(dir,rel),gz);
  const manifest={schema:'hp-street-plans/1',complete:true,profiles:[profile],...streetPlanIdentity(root),entries:[{profile,key,facts,origin:null,K:streetPlanFacts(facts),path:rel,planSha256:perf.sha256(JSON.stringify({fixture:true})),gzSha256:perf.sha256(gz),bytes:gz.length}],total:1};fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify(manifest));return {dir,manifest,rel,save:()=>fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify(manifest))};}
test('GBRc plans: strict manifest/source/profile/missing-entry/gzip failures, confined GET/HEAD server',async()=>{
  const load=required(golden,'loadStreetPlans'),f=planFixture();let server;
  try{const p=await load(f.dir,root,['T1'],perf.treeIdentity(root));assert.equal(p.manifestSha256,perf.sha256(fs.readFileSync(path.join(f.dir,'manifest.json'))));
    server=await golden.startServer(root,0,{streetPlans:p});const port=server.server.address().port;
    for(const method of ['GET','HEAD']){const r=await fetch(`http://127.0.0.1:${port}/__street_plans__/manifest.json`,{method});assert.equal(r.status,200);if(method==='HEAD')assert.equal((await r.text()).length,0);}
    assert.equal((await fetch(`http://127.0.0.1:${port}/__street_plans__/manifest.json`,{method:'POST'})).status,405);
    assert.equal((await fetch(`http://127.0.0.1:${port}/__street_plans__/%252e%252e/CLAUDE.md`)).status>=400,true);
    fs.symlinkSync(path.join(root,'CLAUDE.md'),path.join(f.dir,'escape'));assert.equal((await fetch(`http://127.0.0.1:${port}/__street_plans__/escape`)).status>=400,true);
    await assert.rejects(()=>load(f.dir,root,['T3']),/profile|entry/i);
    f.manifest.sourceHashes['js/main.js']='0'.repeat(64);f.save();await assert.rejects(()=>load(f.dir,root,['T1']),/source/i);
    f.manifest.sourceHashes=streetPlanIdentity(root).sourceHashes;f.manifest.entries=[];f.manifest.total=0;f.save();await assert.rejects(()=>load(f.dir,root,['T1']),/profile|entry|missing/i);
    f.manifest.entries=[p.manifest.entries[0]];f.manifest.total=1;f.save();fs.writeFileSync(path.join(f.dir,f.rel),'corrupt');await assert.rejects(()=>load(f.dir,root,['T1']),/gzip|hash/i);
  }finally{if(server)await server.close();fs.rmSync(f.dir,{recursive:true,force:true});}
});
test('GBRc orchestration contract: each boot/cell/view, drive ready order, retained failures, legacy perf schema and hook isolation',()=>{
  const p=source('tools/qa/gfx/xb10_probe.mjs'),f=source('tools/qa/gfx/xb10_perf_golden.mjs'),g=source('tools/qa/gfx/golden.mjs'),h=source('js/gfx/golden_hook.js');
  for(const s of [p,f,g]){assert.match(s,/street-ready-ms/);assert.match(s,/street-plans/);assert.match(s,/streetReady/);assert.match(s,/loadStreetPlans\(/);}
  assert.match(p,/await applyGoldenCell[\s\S]*?streetReady[\s\S]*?waitForTimeout\(1800\)/);assert.match(f,/await applyGoldenCell[\s\S]*?streetReady[\s\S]*?waitForTimeout\(1800\)/);
  assert.match(p,/prepareStreetDrive/);assert.match(p,/streetActivationCreates/);assert.match(p,/status:'FAILED'/);assert.match(f,/status:'FAILED'/);
  assert.doesNotMatch(f,/golden_hook|virtualClockInit/);assert.match(f,/schema:5/);assert.match(f,/abba\(pairs\)/);assert.match(f,/await g.close\(\)/);
  assert.match(g,/streetTimeoutMs/);assert.match(h,/street\s*:/);assert.doesNotMatch(h,/fetch\s*\(/);assert.match(source('tests/fixtures/gbfxa/probe_checks.mjs'),/\.events\(['"]ready['"]\)/);
  // A4 checks byte identity; the portable regression guards the public delegate.
  assert.match(source('tools/qa/gfx/perf_gate.mjs'),/if\(process\.argv\[process\.argv\.indexOf\('--views'\)\+1\]==='golden'\)await runGoldenPerf\(\)/);
});

// Owned browser/launcher modules execute the actual CLI callbacks and retain a trace.
function cliFixture(){
  fs.mkdirSync(out,{recursive:true});const dir=fs.mkdtempSync(path.join(out,'owned-cli-')),trace=path.join(dir,'trace.jsonl');
  let launch=source('tests/fixtures/gfx_xb10a/mock_launch.mjs');
  launch=launch.replace("await import('../../../js/gfx/budget.js')","await import("+JSON.stringify(new URL('../js/gfx/budget.js',import.meta.url).href)+")");
  launch=launch.replace('const wet={value:0};',`const q=new URLSearchParams(options.extra||'');
    h.gfx.street=q.get('gfx2')&&q.get('gfx2')!=='0'?{
      stats:()=>({frame:{ready:true,planning:false,needsInitialPlan:false,planSource:q.has('streetplans')?'injected':'live'}}),
      async whenSettled({timeoutMs}){trace('street-wait',{timeoutMs,time:h.dayNight.t,weather:h.weather.rendered.state,date:h.world.trees.getDate()});h.__streetCalls=(h.__streetCalls??0)+1;if(process.env.GBRC_STREET_FAIL_AT===String(h.__streetCalls))throw Error('QA plan missing owned fact entry');if(process.env.GBRC_STREET_REJECT==='1')throw Error('owned settlement failure');return {ready:true,source:q.has('streetplans')?'injected':'live'};}
    }:null;
    const wet={value:0};`);
  launch=launch.replace("if(event==='rendered')queueMicrotask(()=>{for(let i=0;i<65;i++)fn();});","if(event==='rendered')queueMicrotask(()=>{for(let i=0;i<65;i++){trace('observed-facts',{time:h.dayNight.t,weather:h.weather.rendered.state,date:h.world.trees.getDate()});fn();}});");
  launch=launch.replace("waitForTimeout:async()=>{}","waitForTimeout:async ms=>trace('settle-delay',ms)");
  launch=launch.replace("?{assetsBusy:()=>false}:{}","?{assetsBusy:()=>false}:{closeActivity(){},closePhone(){},closeDialogue(){}}");
  launch=launch.replace('sandbox.window=sandbox;',`if(process.env.GBRC_COMBINED_FIXTURE==='1'){
    h.vehicles=[{land:true,pos:{x:0,z:0}}];h.pState={pos:new Vector3(),mounted:false};h.mount=()=>{h.pState.mounted=true;};
  }if(process.env.GBRC_GOLDEN_FIXTURE==='1'){
    let shots=0,settledCalls=0;h.pick=()=>({dist:process.env.GBRC_BLOCK_RANDOM==='1'&&h.__applied==='R1'&&h.__randomApplies===1?2:20});
    h.golden={load(data){this.data=data;},async apply(id,cond,cam){h.__applied=id;if(id==='R1')h.__randomApplies=(h.__randomApplies??0)+1;trace('golden-apply',{id,cond,cam});const c=this.data.scenes.find(s=>s.id===id).conditions[cond],[hour,minute]=c.hour.split(':').map(Number),[,m,d]=c.date.split('-').map(Number);h.setTime((hour*60+minute)/1440);h.world.trees.setDate(m,d);h.weather.force(c.weather,true);},
      async settle(options={}){trace('golden-settle',options);const timeoutMs=options.streetTimeoutMs??(shots++===0?900000:600000),r=await h.gfx.street?.whenSettled({timeoutMs});const failed=process.env.GBRC_GOLDEN_FAIL==='1'||process.env.GBRC_GOLDEN_FAIL_AT===String(++settledCalls);return {settled:!failed,streetReady:{status:failed?'FAILED':'PASS',...(failed?{error:'owned street timeout'}:{}),source:r?.source??null,stats:h.gfx.street?.stats().frame??null,ms:7,fromNavMs:10000}};},
      state:()=>({queues:{},applied:{camera:{}}}),pause(){},aim(){},wetness(){}};
    sandbox.__goldenClock={nativeNow:()=>10000,beginShot(){},resume(){},seed(){},visual(){},step:async()=>{}};
  }sandbox.window=sandbox;`);

  launch=launch.replace("return {pg,errors:[],hpReadyMs:1,close:async()=>trace('close',null)};",`if(process.env.GBRC_COMBINED_FIXTURE==='1'){
    let wall=100000;Date.now=()=>wall;
    const {programJournal}=await import(${JSON.stringify(new URL('../js/gfx/warmup.js',import.meta.url).href)});
    const journal=programJournal(h.renderer);h.gfx.warmup={journal};const mark=journal.mark,events=journal.events;
    journal.mark=label=>{trace('journal-mark',label);mark(label);};journal.events=from=>{trace('journal-events',from??null);return events(from);};journal.mark('warm-done');
    pg.waitForTimeout=async ms=>{wall+=ms;sandbox.__xb10DriveFrames=(sandbox.__xb10DriveFrames??0)+1;trace('drive-delay',ms);};
    pg.keyboard={down:async key=>trace('drive-key-down',key),up:async key=>trace('drive-key-up',key)};
  }return {pg,errors:[],hpReadyMs:1,close:async()=>trace('close',null)};`);
  fs.writeFileSync(path.join(dir,'launch.mjs'),launch);
  fs.writeFileSync(path.join(dir,'loader.mjs'),`export async function resolve(s,c,next){if(s.endsWith('/launch.mjs'))return {url:new URL('./launch.mjs',import.meta.url).href,shortCircuit:true};return next(s,c);}`);
  fs.writeFileSync(path.join(dir,'browser.mjs'),`import fs from 'node:fs';import {deflateSync} from 'node:zlib';import {openGame} from './launch.mjs';
function png(){const raw=Buffer.from([0,...Array.from({length:48},(_,i)=>[i*5,255-i*5,i%2?255:0,255]).flat()]);const crc=b=>{let c=0xffffffff;for(const n of b){c^=n;for(let k=0;k<8;k++)c=c>>>1^(c&1?0xedb88320:0);}return(c^0xffffffff)>>>0;};const chunk=(name,b)=>{const t=Buffer.from(name),n=Buffer.alloc(4),c=Buffer.alloc(4);n.writeUInt32BE(b.length);c.writeUInt32BE(crc(Buffer.concat([t,b])));return Buffer.concat([n,t,b,c]);};const h=Buffer.alloc(13);h.writeUInt32BE(48);h.writeUInt32BE(1,4);h[8]=8;h[9]=6;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',h),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);}
export const chromium={async launch(){return {version:()=> 'owned functional fixture',async close(){},async newContext(){let game;const page={on(){},setDefaultTimeout(){},async goto(url){game=await openGame({extra:new URL(url).search});},evaluate:(f,a)=>game.pg.evaluate(f,a),waitForFunction:async()=>{},addStyleTag:async()=>({evaluate:async()=>{}}),waitForTimeout:async n=>game.pg.waitForTimeout(n),context:()=>({addInitScript:async()=>{}}),locator:()=>({boundingBox:async()=>({x:0,y:0,width:48,height:1})}),screenshot:async({path:p})=>{const b=png();if(p)fs.writeFileSync(p,b);return b;},viewportSize:()=>({width:640,height:360}),setViewportSize:async()=>{},keyboard:{down:async k=>game.pg.keyboard.down(k),up:async k=>game.pg.keyboard.up(k)}};return {addInitScript:async()=>{},newPage:async()=>page,close:async()=>game?.close()};}};}};`);
  function cli(tool,args=[],reject=false,extraEnv={}){if(fs.existsSync(trace))fs.unlinkSync(trace);const destination=path.join(dir,'run-'+Math.random().toString(16).slice(2));
    const result=execResult(tool,args,destination,{...process.env,XB10_TRACE:trace,PW_PATH:pathToFileURL(path.join(dir,'browser.mjs')).href,GBRC_STREET_REJECT:reject?'1':'0',GBRC_GOLDEN_FIXTURE:tool==='tools/qa/gfx/golden.mjs'?'1':'0',GBRC_COMBINED_FIXTURE:args.includes('combined')?'1':'0',...extraEnv},path.join(dir,'loader.mjs'));
    return {...result,destination,events:fs.existsSync(trace)?fs.readFileSync(trace,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[]};
  }
  return {dir,cli,clean:()=>fs.rmSync(dir,{recursive:true,force:true})};
}
function execResult(tool,args,destination,env,loader){try{return {status:0,stdout:execFileSync(process.execPath,['--import',path.join(root,'tests/net/register.mjs'),'--loader',loader,path.join(root,tool),...args,'--out',destination],{cwd:root,env,encoding:'utf8',timeout:30000,stdio:['ignore','pipe','pipe']})};}catch(e){return {status:e.status,stderr:String(e.stderr),stdout:String(e.stdout)};}}
test('GBRc actual probe CLI: boot and EVERY count cell propagate bound after updated facts; off rows N/A',()=>{
  required(golden,'parseStreetArgs');const f=cliFixture();try{const r=f.cli('tools/qa/gfx/xb10_probe.mjs',['--mode','counts','--profiles','T1','--cells','all','--limit','4','--smoke','--street-ready-ms','1234']);assert.equal(r.status,0,r.stderr||r.stdout);
    const s=JSON.parse(fs.readFileSync(path.join(r.destination,'summary.json'))),waits=r.events.filter(e=>e.kind==='street-wait');assert.equal(waits.length,5);assert.ok(waits.every(e=>e.value.timeoutMs===1234));
    assert.equal(s.sessions.length,2);assert.equal(s.sessions[0].streetReady.status,'N/A');assert.equal(s.sessions[1].streetReady.status,'PASS');
    const records=s.counts.records.filter(r=>!r.baselineOnly);assert.equal(records.length,4);assert.ok(records.every(r=>r.streetReady.source==='live'&&r.streetReady.fromNavMs>=0));
    assert.ok(s.counts.records.filter(r=>r.baselineOnly).every(r=>r.streetReady.status==='N/A'));
    for(const wait of waits){const i=r.events.indexOf(wait);assert.equal(r.events[i-1].kind,'observed-facts');assert.deepEqual(r.events[i-1].value,{time:wait.value.time,weather:wait.value.weather,date:wait.value.date});}
    assert.ok(waits.some(w=>w.value.time!==waits[1].value.time));
  }finally{f.clean();}
});
test('GBRc actual perf CLI: boot and every ABBA cell propagate bound before 1800ms and 60-frame windows',()=>{
  required(golden,'parseStreetArgs');const f=cliFixture();try{const r=f.cli('tools/qa/gfx/perf_gate.mjs',['--views','golden','--software','--pairs','1','--tier','1','--profile','T1','--limit','2','--flags-a','gfx2=0','--flags-b','gfx2=1','--street-ready-ms','5678']);assert.equal(r.status,0,r.stderr||r.stdout);
    const s=JSON.parse(fs.readFileSync(path.join(r.destination,'windows.json'))),waits=r.events.filter(e=>e.kind==='street-wait');assert.equal(waits.length,5);assert.ok(waits.every(e=>e.value.timeoutMs===5678));assert.equal(s.sessions[0].streetReady.status,'N/A');assert.equal(s.sessions[1].streetReady.status,'PASS');assert.equal(s.records.length,8);assert.equal(s.order.map(x=>x.side).join(''),'ABBA');
    for(const record of s.records)assert.equal(record.streetReady.status,record.side==='A'?'N/A':'PASS');
    for(const wait of waits){const i=r.events.indexOf(wait);assert.equal(r.events[i-1].kind,'observed-facts');}
    assert.equal(r.events.filter(e=>e.kind==='settle-delay'&&e.value===1800).length,8);
    const header=fs.readFileSync(path.join(r.destination,'perf.csv'),'utf8').split('\n')[0];assert.equal(header.split(',').length,38);assert.ok(!header.includes('street'));
  }finally{f.clean();}
});
test('GBRc actual CLIs: boot rejection retained as FAILED cell; invalid perf flag rejected before launch',()=>{
  required(golden,'parseStreetArgs');const f=cliFixture();try{for(const [tool,args]of [['tools/qa/gfx/xb10_probe.mjs',['--mode','counts','--profiles','T1','--limit','1','--smoke']],['tools/qa/gfx/perf_gate.mjs',['--views','golden','--software','--pairs','1','--tier','1','--profile','T1','--limit','1','--flags-a','gfx2=0','--flags-b','gfx2=1']]]){
      const r=f.cli(tool,[...args,'--street-ready-ms','1234'],true);assert.equal(r.status,1,r.stderr||r.stdout);const file=tool.includes('probe')?'counts/comparison.json':'windows.json',s=JSON.parse(fs.readFileSync(path.join(r.destination,file)));const row=s.records.find(r=>r.status==='FAILED');assert.ok(row);assert.equal(row.streetReady.status,'FAILED');assert.match(row.streetReady.error,/owned settlement failure/);
    }
    for(const args of [['--street-ready-ms'],['--street-ready-ms','Infinity'],['--street-ready-ms','1','--street-ready-ms','2'],['--street-plans','a','--street-ready-ms','0']]){const r=f.cli('tools/qa/gfx/perf_gate.mjs',['--views','golden',...args]);assert.equal(r.status,1);assert.equal(r.events.length,0);assert.match(r.stderr,/street/);}
  }finally{f.clean();}
});
test('GBRc golden runtime propagation: CLI bound reaches hook for warmup/images/retries/clips/ablations; injected source enforced',async()=>{
  const settle=required(golden,'settleGoldenShot'),seen=[];
  const page={evaluate:async(fn,arg)=>{seen.push(arg);const s={status:'PASS',source:'injected',stats:{frame:{planSource:'injected'}}};return {settled:true,streetReady:s};}};
  for(const n of [0,900000,600000,300000]){const o=golden.parseArgs(n?['--street-ready-ms',String(n)]:[]);const r=await settle(page,{streetReadyMs:o.streetReadyMs,injected:n===300000});assert.equal(r.status,'PASS');assert.equal(seen.at(-1).streetTimeoutMs,n||undefined);}
  const bad=await settle({evaluate:async()=>({settled:true,streetReady:{source:'live',stats:{frame:{planSource:'live'}}}})},{streetReadyMs:300000,injected:true});assert.equal(bad.status,'FAILED');assert.equal(bad.streetReady.status,'FAILED');
  const s=source('tools/qa/gfx/golden.mjs');assert.equal((s.match(/await settleGoldenShot\(page,/g)||[]).length,6);
});
test('GBRc bounded frame/settlement waits: never-settling runtime yields retained metadata and removes observer',async()=>{
  const wait=required(golden,'waitForStreet'),f=browserFixture();f.h.gfx.street.whenSettled=()=>new Promise(()=>{});
  try{const p=wait(f.page,{timeoutMs:20});await f.frames();const r=await p;assert.equal(r.status,'FAILED');assert.match(r.error,/timeout/);assert.ok(r.ms>=16);}
  finally{f.dispose();}
});
test('GBRc actual golden CLI: bound reaches boot, warmup, every image, clips and both sides of ablations',()=>{
  required(golden,'parseStreetArgs');const f=cliFixture();try{const r=f.cli('tools/qa/gfx/golden.mjs',['--env','box','--tree',root,'--render','pc','--label','new','--flags','gfx2=1','--scenes','C3,C5,C7','--conds','main,variant','--cams','walk','--clips','C4:main:high','--ablations','--street-ready-ms','4321']);if(r.status)fs.writeFileSync(path.join(out,'golden-fixture-debug.json'),fs.readFileSync(path.join(r.destination,'new-pc/manifest.json')));assert.equal(r.status,0,r.stdout+r.stderr);
    const s=JSON.parse(fs.readFileSync(path.join(r.destination,'new-pc/manifest.json'))),waits=r.events.filter(e=>e.kind==='street-wait'),settles=r.events.filter(e=>e.kind==='golden-settle');assert.equal(s.streetReady.source,'live');assert.equal(s.bootWarmup.streetReady.source,'live');assert.equal(s.images.length,6);assert.ok(s.images.every(r=>r.streetReady.source==='live'));assert.equal(s.clips[0].streetReady.source,'live');assert.equal(settles.length,18);assert.ok(settles.every(e=>e.value.streetTimeoutMs===4321));assert.equal(waits.length,19);
    for(const p of s.ablations.probes.filter(p=>p.action))assert.ok(p.controlSettle.streetReady&&p.streetReady);
    const firstApply=r.events.findIndex(e=>e.kind==='golden-apply'),bootWait=r.events.findIndex(e=>e.kind==='street-wait');assert.ok(bootWait>=0&&bootWait<firstApply);
  }finally{f.clean();}
});
test('GBRc actual combined CLI: positive/zero flags mark ready once immediately before the 60s drive and check the mark',()=>{
  required(golden,'parseStreetArgs');const f=cliFixture();try{for(const n of [0,1234]){const r=f.cli('tools/qa/gfx/xb10_probe.mjs',['--mode','combined','--profiles','T1','--checks','tests/fixtures/gbfxa/probe_checks.mjs','--street-ready-ms',String(n)]);assert.equal(r.status,1,r.stdout+r.stderr);
      const s=JSON.parse(fs.readFileSync(path.join(r.destination,'summary.json'))),events=r.events;assert.equal(s.combined.pass,false);assert.equal(s.combined.result.checks[0].pass,true);assert.equal(s.combined.validation.issues.length,4);assert.equal(s.combined.drive.error,undefined);assert.equal(s.combined.drive.elapsedMs,60000);assert.equal(s.combined.drive.frames,60);assert.ok(n?s.combined.activationFrames>=3:s.combined.activationFrames===0);
      assert.equal(events.filter(e=>e.kind==='journal-mark'&&e.value==='ready').length,1);const mark=events.findIndex(e=>e.kind==='journal-mark'&&e.value==='ready'),drive=events.findIndex(e=>e.kind==='drive-key-down'),checks=events.findIndex(e=>e.kind==='journal-events'&&e.value==='ready');assert.ok(mark>=0&&drive>mark&&checks>drive);
      const waits=events.filter(e=>e.kind==='street-wait');assert.equal(waits.length,n?2:0);if(n){assert.ok(events.indexOf(waits.at(-1))<mark);assert.ok(events.slice(events.indexOf(waits.at(-1)),mark).filter(e=>e.kind==='observed-facts').length>=3);}
    }}finally{f.clean();}
});
test('GBRc injected actual CLIs: enabled URLs only, source equality and boot settlement before first fact change',()=>{
  required(golden,'parseStreetArgs');const f=cliFixture(),t1=planFixture(),t3=planFixture('T3');try{
    for(const [tool,args,p]of [
      ['tools/qa/gfx/xb10_probe.mjs',['--mode','counts','--profiles','T1','--limit','1','--smoke'],t1],
      ['tools/qa/gfx/perf_gate.mjs',['--views','golden','--software','--pairs','1','--profile','T1','--tier','1','--limit','1','--flags-a','gfx2=0','--flags-b','gfx2=1'],t1],
      ['tools/qa/gfx/golden.mjs',['--env','box','--tree',root,'--render','pc','--label','new','--flags','gfx2=1','--scenes','C1','--conds','main','--cams','walk'],t3]
    ]){const r=f.cli(tool,[...args,'--street-plans',p.dir,'--street-ready-ms','300000']);assert.equal(r.status,0,r.stdout+r.stderr);
      const launches=r.events.filter(e=>e.kind==='launch');for(const e of launches){const q=new URLSearchParams(e.value.extra);assert.equal(q.has('streetplans'),q.get('gfx2')==='1');if(q.has('streetplans'))assert.equal(q.get('streetplans'),'/__street_plans__');}
      const boot=r.events.findIndex(e=>e.kind==='street-wait'),fact=r.events.findIndex((e,i)=>i>boot&&(e.kind==='time'||e.kind==='golden-apply'));assert.ok(boot>=0&&fact>boot);
      const waits=r.events.filter(e=>e.kind==='street-wait');assert.ok(waits.every(e=>e.value.timeoutMs===300000));
      const metadata=JSON.parse(fs.readFileSync(path.join(r.destination,tool.includes('probe')?'summary.json':tool.includes('perf_gate')?'windows.json':'new-pc/manifest.json')));
      const ready=tool.includes('probe')?metadata.sessions.find(s=>s.flags==='gfx2=1').streetReady:tool.includes('perf_gate')?metadata.sessions.find(s=>s.side==='B').streetReady:metadata.streetReady;
      assert.equal(ready.source,'injected');assert.equal(ready.source,ready.stats.planSource);
    }
  }finally{f.clean();fs.rmSync(t1.dir,{recursive:true,force:true});fs.rmSync(t3.dir,{recursive:true,force:true});}
});
test('GBRc missing injected fact entry: post-boot count/perf failures retain the cell and never use a live fallback',()=>{
  required(golden,'parseStreetArgs');const f=cliFixture(),p=planFixture();try{for(const [tool,args]of [
    ['tools/qa/gfx/xb10_probe.mjs',['--mode','counts','--profiles','T1','--limit','1','--smoke']],
    ['tools/qa/gfx/perf_gate.mjs',['--views','golden','--software','--pairs','1','--profile','T1','--tier','1','--limit','1','--flags-a','gfx2=0','--flags-b','gfx2=1']]
  ]){const r=f.cli(tool,[...args,'--street-plans',p.dir,'--street-ready-ms','300000'],false,{GBRC_STREET_FAIL_AT:'2'});assert.equal(r.status,1,r.stdout+r.stderr);
    const s=JSON.parse(fs.readFileSync(path.join(r.destination,tool.includes('probe')?'counts/comparison.json':'windows.json'))),row=s.records.find(r=>r.status==='FAILED');assert.equal(row.cell,'C1_main_walk');assert.equal(row.streetReady.source,'injected');assert.match(row.streetReady.error,/QA plan missing/);
    assert.equal(r.events.filter(e=>e.kind==='street-wait').length,2);
  }}finally{f.clean();fs.rmSync(p.dir,{recursive:true,force:true});}
});
test('GBRc golden FAILED cells survive warmup, image, clip, ablation and blocked-view retry deadlines',async()=>{
  required(golden,'parseStreetArgs');const f=cliFixture();try{for(const [phase,extra,at]of [['warmup',[],1],['image',[],2],['clip',['--clips','C1:main:walk'],3],['ablation',['--ablations'],3]]){
      const r=f.cli('tools/qa/gfx/golden.mjs',['--env','box','--tree',root,'--render','pc','--label','new','--flags','gfx2=1','--scenes',phase==='ablation'?'C3':'C1','--conds','main','--cams','walk','--street-ready-ms','300000',...extra],false,{GBRC_GOLDEN_FAIL_AT:String(at)});assert.equal(r.status,1,r.stdout+r.stderr);
      const s=JSON.parse(fs.readFileSync(path.join(r.destination,'new-pc/manifest.json'))),cell=phase==='warmup'?s.bootWarmup:phase==='image'?s.images[0]:phase==='clip'?s.clips[0]:s.ablations.probes[0];assert.equal(cell.status,'FAILED');const ready=cell.streetReady??cell.controlSettle?.streetReady;assert.equal(ready.status,'FAILED');assert.match(ready.error,/street timeout/);assert.ok(s.failures.length);
    }
    const {sampleViews,retryCameras}=await import('../tools/qa/gfx/random_views.mjs'),views=sampleViews({seed:20261105,count:24});views.views=views.views.slice(0,1);views.views[0].id='R1';assert.ok(retryCameras(views.views[0]).length);const file=path.join(f.dir,'views.json');fs.writeFileSync(file,JSON.stringify(views));
    const r=f.cli('tools/qa/gfx/golden.mjs',['--env','box','--tree',root,'--render','pc','--label','new','--flags','gfx2=1','--scenes','C1','--conds','main','--cams','walk','--views',file,'--street-ready-ms','300000'],false,{GBRC_GOLDEN_FAIL_AT:'4',GBRC_BLOCK_RANDOM:'1'});assert.equal(r.status,1,r.stdout+r.stderr);
    const s=JSON.parse(fs.readFileSync(path.join(r.destination,'new-pc/manifest.json'))),retry=s.images.find(x=>x.scene==='R1');assert.equal(retry.status,'FAILED');assert.equal(retry.rejectedViews.length,1);assert.equal(retry.streetReady.status,'FAILED');assert.match(retry.streetReady.error,/street timeout/);
  }finally{f.clean();}
});
test('GBRc independent deadlines preserve the 90s failure for other queues while street is still pending',async()=>{
  const location=globalThis.location,st=globalThis.setTimeout,ct=globalThis.clearTimeout;globalThis.location={hostname:'localhost',search:''};
  const timers=new Map();let seq=0;globalThis.setTimeout=(fn,ms)=>{timers.set(++seq,{fn,ms});return seq;};globalThis.clearTimeout=id=>timers.delete(id);
  const h=hookFixture({ready:false,planning:true}),a=install(h,{assetController:{assetsBusy:()=>false}});h.world.lmProc={pending:1};
  try{const p=a.settle({streetTimeoutMs:900000,pause:false});await Promise.resolve();await Promise.resolve();assert.ok([...timers.values()].some(x=>x.ms===900000));[...timers.values()].find(x=>x.ms===90000).fn();const r=await p;assert.equal(r.settled,false);assert.equal(r.queues.landmarks,1);assert.equal(r.streetReady.status,'FAILED');assert.match(r.streetReady.error,/Other golden queues/);assert.equal(timers.size,0);}
  finally{a.release();globalThis.location=location;globalThis.setTimeout=st;globalThis.clearTimeout=ct;}
});
test('GBRc combined boot failure retains FAILED readiness and an unstarted drive without a ready mark',()=>{
  required(golden,'parseStreetArgs');const f=cliFixture();try{const r=f.cli('tools/qa/gfx/xb10_probe.mjs',['--mode','combined','--profiles','T1','--street-ready-ms','1234'],true);assert.equal(r.status,1,r.stdout+r.stderr);const s=JSON.parse(fs.readFileSync(path.join(r.destination,'summary.json')));assert.equal(s.combined.status,'FAILED');assert.equal(s.combined.streetReady.status,'FAILED');assert.match(s.combined.streetReady.error,/owned settlement failure/);assert.equal(s.combined.drive.startedAt,null);assert.equal(s.combined.drive.frames,0);assert.equal(s.combined.drive.elapsedMs,0);assert.ok(!r.events.some(e=>e.kind==='drive-key-down'||e.kind==='journal-mark'&&e.value==='ready'));}finally{f.clean();}
});
test('GBRc activation-frame timeout retains creates and warm-done evidence without marking ready',async()=>{
  const prepare=required(golden,'prepareStreetDrive'),f=browserFixture();
  const timers=new Map();let seq=0;f.context.setTimeout=(fn,ms)=>{timers.set(++seq,{fn,ms});return seq;};f.context.clearTimeout=id=>timers.delete(id);
  try{const p=prepare(f.page,{timeoutMs:300000});await f.frames();await f.frames(1,{create:true});assert.equal(timers.size,1);const timer=[...timers.values()][0];assert.equal(timer.ms,300000);timer.fn();const r=await p;assert.equal(r.streetReady.status,'FAILED');assert.match(r.activationError,/rendered-frame timeout/);assert.equal(r.streetActivationCreates.length,1);assert.equal(r.activationFrames,1);assert.throws(()=>f.journal.events('ready'),/Unknown.*mark/);const checked=await probeChecks({page:f.page,profile:'T1'});assert.equal(checked.checks[0].pass,false);assert.equal(checked.checks[0].evidence.warmDone.length,1);assert.equal(checked.checks[0].evidence.warmDone[0].phase,'create');}
  finally{f.dispose();}
});
