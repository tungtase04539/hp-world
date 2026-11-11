// Frozen, bounded contention witness; this file also supplies the four workers.
import assert from 'node:assert/strict';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {spawn,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {TARGET_NAME} from './cpu-clock.mjs';

const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
const CHILD_MS=225000,MATRIX_MS=1180000;
const RUNS_BASE=['base-1','base-2','base-3']; // Always run all three; no adaptive retry.
const RUNS_VERIFY=[['slice','none',false],['spin','spin',false],['corrupt','corrupt',false],
  ['empty','empty',false],['whole-file','none',true]];

function cleanEnv() {
  return Object.fromEntries(Object.entries(process.env).filter(([key])=>
    !key.startsWith('NODE_TEST_')&&!key.startsWith('NX107_')&&key!=='NODE_OPTIONS'&&key!=='FORCE_COLOR'));
}
function hashFile(file) {return createHash('sha256').update(readFileSync(file)).digest('hex');}
function bounded(promise,ms,label) {
  let timer;
  return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label+' timeout')),ms);})])
    .finally(()=>clearTimeout(timer));
}
function messages(worker,type) {
  return new Promise((resolve,reject)=>{
    const onMessage=message=>{if(message.type===type){cleanup();resolve(message);}};
    const onError=error=>{cleanup();reject(error);};
    const onExit=code=>{cleanup();reject(new Error('worker exited before '+type+': '+code));};
    function cleanup(){worker.off('message',onMessage);worker.off('error',onError);worker.off('exit',onExit);}
    worker.on('message',onMessage);worker.on('error',onError);worker.on('exit',onExit);
  });
}
function parseTap(tap,whole,expectedNames) {
  assert.match(tap,/^TAP version 13$/m,'child must emit TAP');
  const matches=[...tap.matchAll(/^(not ok|ok) (\d+) - (.+)$/gm)];
  const results=matches.map((m,i)=>({id:Number(m[2]),ok:m[1]==='ok',
    name:m[3].split(/\s+# (?:SKIP|TODO)/)[0],filtered:/# SKIP test name does not match pattern/.test(m[3]),
    skipped:/# (?:SKIP|TODO)/.test(m[3]),block:tap.slice(m.index,matches[i+1]?.index??tap.length)}));
  const number=key=>Number(tap.match(new RegExp('^# '+key+' (\\d+)$','m'))?.[1]??NaN);
  const plan=Number(tap.match(/^1\.\.(\d+)$/m)?.[1]??NaN);
  assert.ok(results.length>0,'absent child results are not evidence');
  assert.equal(plan,results.length,'complete TAP plan');
  assert.equal(number('tests'),results.length,'complete TAP count');
  assert.equal(number('cancelled'),0,'cancelled children are not evidence');
  assert.equal(number('todo'),0,'todo children are not evidence');
  for(let i=0;i<results.length;i++) {
    assert.equal(results[i].id,i+1,'sequential TAP ids');
    assert.ok(expectedNames.includes(results[i].name),'unexpected TAP test: '+results[i].name);
    assert.ok(!results[i].skipped||(!whole&&results[i].filtered),'unintended TAP skip');
  }
  const active=results.filter(r=>!r.skipped),target=active.filter(r=>r.name===TARGET_NAME);
  assert.equal(target.length,1,'exactly one active target test');
  assert.equal(new Set(results.map(r=>r.name)).size,results.length,'duplicate TAP names');
  assert.equal(active.length,whole?expectedNames.length:1,'active TAP workload');
  assert.equal(number('pass'),active.filter(r=>r.ok).length,'TAP pass count');
  assert.equal(number('fail'),active.filter(r=>!r.ok).length,'TAP fail count');
  assert.equal(number('skipped'),results.filter(r=>r.skipped).length,'TAP skip count');
  const jsonLines=prefix=>tap.split('\n').filter(line=>line.startsWith('# '+prefix+' '))
    .map(line=>JSON.parse(line.slice(prefix.length+3)));
  return {results,target:target[0],metrics:jsonLines('J13B_AI_METRICS'),
    raw:jsonLines('NX107_AI_RAW'),clocks:jsonLines('NX107_CPU_CLOCK'),
    spins:jsonLines('NX107_SPIN_EVIDENCE'),counts:{tests:number('tests'),pass:number('pass'),fail:number('fail'),skipped:number('skipped')}};
}
function judge(run,parsed,mode,control,whole) {
  assert.equal(run.timedOut,false,'timeout is not evidence');
  assert.equal(run.signal,null,'signal termination is not evidence');
  assert.ok(run.exitCode===0||run.exitCode===1,'unexpected child exit');
  if(mode==='base') {
    const boundError=/error: ['"]?slice (?:limits missed in 3 runs:|max <=16ms:|p95 <=8ms:)/.test(parsed.target.block);
    const red=run.exitCode===1&&!parsed.target.ok&&boundError
      &&/code: ['"]ERR_ASSERTION['"]/.test(parsed.target.block);
    if(red) {
      assert.ok(parsed.metrics.length>=1&&parsed.metrics.length<=3,'base measured attempts');
      parsed.metrics.forEach(m=>{assert.equal(m.searches.length,20);
        assert.ok(Number.isFinite(m.p95)&&Number.isFinite(m.max)&&(m.p95>8||m.max>16),'base red must miss a real slice bound');});
    }
    return {ok:red,classification:red?'slice-assertion-red':parsed.target.ok?'no-reproduction':'unrelated-failure'};
  }
  if(whole)return {ok:true,classification:run.exitCode===0?'whole-file-wall-green':'whole-file-wall-observation',
    failures:parsed.results.filter(r=>!r.ok).map(r=>r.name)};
  assert.equal(parsed.clocks.length,1,'one capability probe');
  assert.equal(parsed.clocks[0].ok,true,'CPU-clock capability failures are not load/control evidence');
  if(control==='spin') {
    assert.equal(run.exitCode,1);assert.equal(parsed.target.ok,false);
    assert.match(parsed.target.block,/error: ['"]?slice max <=16ms:/);
    assert.match(parsed.target.block,/code: ['"]ERR_ASSERTION['"]/);
    assert.equal(parsed.metrics.length,1,'one fixed measured run');
    assert.ok(parsed.metrics[0].max>=20,'spin must appear inside the pushed slice');
    assert.equal(parsed.spins.length,1);assert.equal(parsed.spins[0].length,1);
    const event=parsed.spins[0][0];assert.equal(event.pumpIndex,1);assert.ok(event.callIndex>=3);
    assert.ok(event.threadCpuMs>=20);assert.equal(event.beforeReturnedReading,true);
    return {ok:true,classification:'in-slice-cpu-spin-red'};
  }
  if(control==='corrupt'||control==='empty') {
    assert.equal(run.exitCode,1);assert.equal(parsed.target.ok,false);
    assert.match(parsed.target.block,control==='corrupt'?/error: ['"]?slice samples must be finite non-negative numbers/:
      /error: ['"]?slice samples must not be empty/);
    assert.match(parsed.target.block,/code: ['"]ERR_ASSERTION['"]/);
    assert.equal(parsed.raw.length,1);assert.equal(parsed.raw[0].searches.length,20);
    return {ok:true,classification:control+'-samples-red'};
  }
  assert.equal(parsed.metrics.length,1,'one fixed measured run');
  if(!parsed.target.ok)return {ok:false,classification:'slice-test-failed'};
  assert.equal(parsed.clocks.length,1);assert.equal(parsed.clocks[0].ok,true,'coarse CPU clock cannot pass');
  assert.equal(parsed.metrics[0].searches.length,20);assert.ok(parsed.metrics[0].p95<=8&&parsed.metrics[0].max<=16);
  assert.equal(run.exitCode,0);
  return {ok:true,classification:'slice-load-green'};
}

async function main() {
  const options={mode:null,workers:4,spinCpuMs:20,out:null,root:ROOT};
  for(let i=2;i<process.argv.length;i+=2) {
    const key=process.argv[i],value=process.argv[i+1];assert.ok(value,'missing option value');
    if(key==='--mode')options.mode=value;
    else if(key==='--workers')options.workers=Number(value);
    else if(key==='--spin-cpu-ms')options.spinCpuMs=Number(value);
    else if(key==='--out')options.out=path.resolve(value);
    else if(key==='--root')options.root=path.resolve(value);
    else throw new Error('unknown option '+key);
  }
  assert.ok(['base','verify'].includes(options.mode));assert.equal(options.workers,4,'frozen load is exactly four workers');
  assert.ok(options.out);assert.ok(options.spinCpuMs>=20&&options.spinCpuMs<=100);
  if(options.mode==='verify')assert.equal(options.root,ROOT,'verify must use the candidate source root');
  mkdirSync(options.out,{recursive:true});
  const summary={schema:'nx107.stress.v2',options,startedUtc:new Date().toISOString(),childDeadlineMs:CHILD_MS,
    matrixDeadlineMs:MATRIX_MS,baseRuns:RUNS_BASE,verifyRuns:RUNS_VERIFY,workers:[],runs:[],errors:[]};
  const save=()=>writeFileSync(path.join(options.out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
  const frozen=JSON.parse(readFileSync(new URL('./frozen.json',import.meta.url),'utf8'));
  summary.frozen=frozen;
  for(const [file,hash] of Object.entries(frozen.files))assert.equal(hashFile(path.join(ROOT,file)),hash,'frozen witness drift: '+file);
  summary.sourceHashes=Object.fromEntries(['tests/j13b_ai.test.mjs','js/act3d/chess-ai.js','js/shared/chess_rules.js',
    'tests/fixtures/j13b_positions.mjs','tests/fixtures/nx107/cpu-clock.mjs'].map(file=>[file,hashFile(path.join(options.root,file))]));
  summary.witnessSha=execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim();
  summary.sourceRoot=options.root;
  const expectedNames=[...readFileSync(path.join(options.root,'tests/j13b_ai.test.mjs'),'utf8').matchAll(/^test\('([^']+)'/gm)].map(m=>m[1]);
  assert.equal(expectedNames.length,11,'unchanged eleven-test file');
  summary.expectedNames=expectedNames;save();
  const flags=new Int32Array(new SharedArrayBuffer(8)),workers=[];
  let activeChild=null,interrupted=false;
  const stopChild=()=>{if(activeChild)try{process.kill(-activeChild.pid,'SIGTERM');}catch{}};
  const interrupt=()=>{interrupted=true;Atomics.store(flags,1,1);Atomics.notify(flags,0);stopChild();};
  process.on('SIGTERM',interrupt);process.on('SIGINT',interrupt);
  const deadline=Date.now()+MATRIX_MS,matrixTimer=setTimeout(interrupt,MATRIX_MS);
  try {
    for(let id=0;id<4;id++) {
      const worker=new Worker(new URL(import.meta.url),{workerData:{flags:flags.buffer,id},execArgv:[],env:cleanEnv()});
      const entry={id,ready:messages(worker,'ready'),exit:new Promise(resolve=>worker.once('exit',code=>resolve(code))),
        worker,error:null,stopped:null};
      worker.on('error',error=>{entry.error=String(error);});
      worker.on('message',message=>{if(message.type==='stopped')entry.stopped=message;});
      workers.push(entry);
    }
    summary.ready=await bounded(Promise.all(workers.map(w=>w.ready)),10000,'workers ready');save();
    const started=workers.map(w=>messages(w.worker,'started'));
    summary.startUtc=new Date().toISOString();Atomics.store(flags,0,1);Atomics.notify(flags,0,4);
    summary.started=await bounded(Promise.all(started),10000,'workers start');save();
    const cases=options.mode==='base'?RUNS_BASE.map(name=>[name,'none',false]):RUNS_VERIFY;
    for(const [name,control,whole] of cases) {
      assert.equal(interrupted,false,'harness interrupted');
      assert.ok(deadline-Date.now()>CHILD_MS+5000,'insufficient remaining matrix budget');
      const loadCase=options.mode==='verify'&&!whole;
      const args=['--import','./tests/net/register.mjs','--test','--test-reporter=tap','--test-concurrency=1',
        ...whole?[]:['--test-name-pattern=20 L3'],
        loadCase?path.join(ROOT,'tests/fixtures/nx107/load-case.mjs'):'tests/j13b_ai.test.mjs'];
      const env={...cleanEnv(),NX107_CONTROL:control,NX107_SPIN_CPU_MS:String(options.spinCpuMs)};
      const run={name,control,whole,argv:[process.execPath,...args],startedUtc:new Date().toISOString(),
        timedOut:false,exitCode:null,signal:null,closed:false,stdoutBytes:0,stderrBytes:0};
      summary.runs.push(run);save();
      let stdout='',stderr='';const start=performance.now();
      const child=spawn(process.execPath,args,{cwd:options.root,env,detached:true,stdio:['ignore','pipe','pipe']});activeChild=child;
      const childDone=new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',(code,signal)=>{
        run.exitCode=code;run.signal=signal;run.closed=true;resolve();});});
      let killTimer;
      const childTimer=setTimeout(()=>{run.timedOut=true;stopChild();
        killTimer=setTimeout(()=>{try{process.kill(-child.pid,'SIGKILL');}catch{}},2000);},CHILD_MS);
      child.stdout.on('data',data=>{stdout+=data;run.stdoutBytes+=data.length;});
      child.stderr.on('data',data=>{stderr+=data;run.stderrBytes+=data.length;});
      try {await bounded(childDone,CHILD_MS+4000,'child close');}
      finally {clearTimeout(childTimer);clearTimeout(killTimer);
        try{process.kill(-child.pid,'SIGTERM');}catch{}activeChild=null;
        run.wallElapsedMs=performance.now()-start;
        writeFileSync(path.join(options.out,name+'.tap'),stdout);writeFileSync(path.join(options.out,name+'.stderr.txt'),stderr);save();}
      try {const parsed=parseTap(stdout,whole,loadCase?[TARGET_NAME]:expectedNames);run.tap=parsed.counts;
        run.tests=parsed.results.map(({block,...rest})=>rest);run.verdict=judge(run,parsed,options.mode,control,whole);}
      catch(error){run.verdict={ok:false,classification:'invalid-or-failed-evidence',error:String(error)};}
      save();console.log(JSON.stringify({name,exitCode:run.exitCode,verdict:run.verdict}));
    }
  } catch(error) {summary.errors.push(String(error));}
  finally {
    stopChild();Atomics.store(flags,1,1);Atomics.store(flags,0,1);Atomics.notify(flags,0,4);
    for(const entry of workers) {
      let exitCode,forced=false;
      try {exitCode=await bounded(entry.exit,5000,'worker exit');}
      catch {forced=true;exitCode=await entry.worker.terminate();}
      summary.workers.push({id:entry.id,exitCode,forced,error:entry.error,stopped:entry.stopped});
    }
    clearTimeout(matrixTimer);process.off('SIGTERM',interrupt);process.off('SIGINT',interrupt);
    summary.finishedUtc=new Date().toISOString();summary.interrupted=interrupted;
    const expectedRuns=options.mode==='base'?3:5;
    if(options.mode==='verify') {
      const green=summary.runs.find(r=>r.name==='slice')?.verdict?.classification==='slice-load-green';
      summary.controlsComparedWithGreen=green;
      if(!green)summary.errors.push('Controls have no green load reference; red capability failures are not controls');
    }
    const runsOk=options.mode==='base'?summary.runs.every(r=>r.verdict?.ok):summary.runs.every(r=>r.verdict?.ok);
    summary.ok=summary.errors.length===0&&!interrupted&&summary.runs.length===expectedRuns&&runsOk&&
      summary.workers.length===4&&summary.workers.every(w=>w.exitCode===0&&!w.forced&&!w.error&&w.stopped);
    save();process.exitCode=summary.ok?0:1;
  }
}

if(!isMainThread) {
  const flags=new Int32Array(workerData.flags);
  parentPort.postMessage({type:'ready',id:workerData.id});
  while(Atomics.load(flags,0)===0&&Atomics.load(flags,1)===0)Atomics.wait(flags,0,0);
  parentPort.postMessage({type:'started',id:workerData.id});
  const wallStart=performance.now(),cpuStart=process.threadCpuUsage();let iterations=0,value=workerData.id+1;
  while(Atomics.load(flags,1)===0) {
    for(let i=0;i<16384;i++)value=(value*1664525+1013904223)>>>0;
    iterations++;
  }
  parentPort.postMessage({type:'stopped',id:workerData.id,iterations,value,
    threadCpu:process.threadCpuUsage(cpuStart),wallElapsedMs:performance.now()-wallStart});
  parentPort.close();
} else main().catch(error=>{console.error(error);process.exitCode=1;});
