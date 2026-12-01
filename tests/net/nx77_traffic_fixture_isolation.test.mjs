// NX77 fixture isolation regression. LINUX-ONLY cgroup counters use /sys/fs/cgroup.
// Linux ownership/reaping/RSS use /proc; Darwin uses bounded ps snapshots and
// asserts explicit null cgroup evidence. Both platforms exercise the same gates.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runProcess,checkTap} from './fixtures/nx77/process.mjs';
import caseNames from './fixtures/nx77/cases.json' with {type:'json'};
import {regressionNames} from './fixtures/nx77/case-names.mjs';
const deterministic=new Map();

for(const [entry,count] of [['traffic16_sim',2],['traffic_cd',12]])for(const fault of ['assertion','allocation']){
  test(`NX77 ${entry}: ${fault} cleanup and the next real deterministic scenario`,async t=>{
    let scratch,passed=false;
    // Restoration/cleanup is registered before scratch allocation or any assert.
    t.after(async()=>{if(scratch&&passed&&!process.env.NX77_RETAIN)await rm(scratch,{recursive:true,force:true});});
    scratch=await mkdtemp(join(process.env.NX77_RETAIN||tmpdir(),'nx77-'));
    const state=join(scratch,'state.jsonl');
    const names=entry==='traffic16_sim'?[...caseNames.traffic16_sim,...caseNames.traffic_cd]:caseNames[entry];
    const result=await runProcess({command:[process.execPath,'--import','./tests/net/register.mjs','--import','./tests/net/fixtures/nx77/preload.mjs',
      '--test','--test-reporter=tap','--test-concurrency=1',entry==='traffic16_sim'?'tests/net/fixtures/nx77/scenario.mjs':`tests/net/${entry}.test.mjs`],dir:scratch,capMs:600000,
      caseOrder:names,env:{NX77_TARGET:entry,NX77_FAULT:fault,NX77_STATE_FILE:state}});
    const diagnostic=JSON.stringify(result);
    assert.equal(result.classification,null,diagnostic);
    assert.equal(result.exit,0,diagnostic);assert.equal(result.signal,null,diagnostic);assert.equal(result.timeout,false,diagnostic);
    const rows=(await readFile(state,'utf8')).trim().split('\n').map(s=>JSON.parse(s));
    assert.equal(rows.filter(r=>r.event==='ready').length,1,'exactly one causal competitor');
    assert.deepEqual(result.cleanup.survivors,[]);
    assert.equal(result.cleanup.childExitAwaited,true,diagnostic);assert.equal(result.cleanup.groupExitAwaited,true,diagnostic);
    checkTap(await readFile(join(scratch,'output.tap'),'utf8'),names.length,names,result);
    const cases=rows.filter(r=>r.event==='consumer-cleanup');
    assert.equal(cases.length,names.length);assert.equal(cases[0].fired,true);assert.equal(cases[0].fault,fault);
    const successors=cases.filter(r=>!r.fault);
    assert.ok(successors.length>=count-1,'subsequent real consumers complete their unchanged assertions');
    if(entry==='traffic16_sim')assert.ok(cases.slice(0,2).every(r=>r.fired&&r.fault===fault),'both real network views reach the fault lifecycle');
    const outcomes=successors.map(r=>({name:r.name,outcome:r.outcome}));
    // Self-contained: the cross-fault comparison below only runs when the assertion case ran first,
    // so running one case alone (--test-name-pattern / shuffled order) never gives a false result.
    assert.ok(outcomes.length>0,'successor matrices were recorded');
    if(fault==='assertion')deterministic.set(entry,outcomes);
    else if(deterministic.has(entry))assert.deepEqual(outcomes,deterministic.get(entry),'the next actual fixtures must have identical matrices and populations after either failure');
    assert.ok(cases.every(r=>r.clock===17&&r.sceneChildren.every(n=>n===0)&&r.sharedDisposed===0));
    assert.equal(rows.at(-1).event,'competitor-closed');assert.equal(rows.at(-1).children,0);passed=true;
  });
}

test(regressionNames[0],async t=>{
  const scratch=await mkdtemp(join(process.env.NX77_RETAIN||tmpdir(),'nx188-kill-'));
  let passed=false;
  t.after(async()=>{if(passed&&!process.env.NX77_RETAIN)await rm(scratch,{recursive:true,force:true});});
  const killedDir=join(scratch,'killed'),nextDir=join(scratch,'next');
  await mkdir(killedDir);await mkdir(nextDir);
  const command=[process.execPath,'--import','./tests/net/register.mjs','--import','./tests/net/fixtures/nx77/preload.mjs',
    '--test','--test-reporter=tap','--test-concurrency=1','tests/net/traffic_cd.test.mjs'];
  const killed=await runProcess({command,dir:killedDir,capMs:600000,caseOrder:caseNames.traffic_cd,
    env:{NX77_TARGET:'traffic_cd',NX77_FAULT:'resource_kill',NX77_STATE_FILE:join(killedDir,'state.jsonl')}});
  const diagnostic=JSON.stringify(killed);
  assert.equal(killed.signal,'SIGKILL',diagnostic);
  assert.equal(killed.classification,'resource_kill',diagnostic);
  assert.equal(killed.exit,null,diagnostic);assert.equal(killed.timeout,false,diagnostic);
  assert.ok(killed.failedSubtests.includes(caseNames.traffic_cd[0]),diagnostic);
  assert.equal(killed.seed,'0x5eed1234 (unmodified runtime default)',diagnostic);
  assert.deepEqual(killed.caseOrder,caseNames.traffic_cd,diagnostic);
  const childTap=await readFile(join(killedDir,'output.tap'),'utf8');
  const tap=childTap.trimEnd().split(/\r?\n/).slice(-60);
  assert.deepEqual(killed.tapTail,tap,diagnostic);
  assert.throws(()=>checkTap(childTap,12,caseNames.traffic_cd,killed),error=>{
    const details=JSON.parse(error.message.split('\nNX77 child diagnostics: ').at(-1));
    assert.equal(details.classification,'resource_kill');assert.deepEqual(details.failedSubtests,killed.failedSubtests);
    assert.deepEqual(details.tapTail,tap);assert.equal(details.signal,'SIGKILL');assert.equal(details.exit,null);
    assert.equal(details.processTreeRssPeakBytes,killed.processTreeRssPeakBytes);assert.deepEqual(details.memoryEventsDelta,killed.memoryEventsDelta);
    assert.equal(details.seed,killed.seed);assert.deepEqual(details.caseOrder,caseNames.traffic_cd);
    return true;
  });
  assert.ok(killed.processTreeRssPeakBytes>0,diagnostic);
  assert.ok(Object.hasOwn(killed,'memoryEventsDelta'),diagnostic);
  assert.deepEqual(killed.cleanup.survivors,[],diagnostic);
  assert.equal(killed.cleanup.childExitAwaited,true,diagnostic);
  assert.equal(killed.cleanup.groupExitAwaited,true,diagnostic);
  // Reuse neither allocation nor scratch. The complete real successor runs only
  // after the killed process group has exited, with its own injected clock.
  const next=await runProcess({command,dir:nextDir,capMs:600000,caseOrder:caseNames.traffic_cd,
    env:{NX77_TARGET:'traffic_cd',NX77_FAULT:'',NX77_STATE_FILE:join(nextDir,'state.jsonl')}});
  assert.equal(next.exit,0,JSON.stringify(next));assert.equal(next.classification,null,JSON.stringify(next));
  checkTap(await readFile(join(nextDir,'output.tap'),'utf8'),12,caseNames.traffic_cd,next);
  const rows=(await readFile(join(nextDir,'state.jsonl'),'utf8')).trim().split('\n').map(s=>JSON.parse(s));
  const consumers=rows.filter(r=>r.event==='consumer-cleanup');
  assert.equal(consumers.length,12);
  assert.ok(consumers.every(r=>!r.fault&&r.clock===17&&r.sceneChildren.every(n=>n===0)&&r.sharedDisposed===0));
  const outcomes=consumers.slice(1).map(r=>({name:r.name,outcome:r.outcome}));
  if(deterministic.has('traffic_cd'))assert.deepEqual(outcomes,deterministic.get('traffic_cd'));
  assert.deepEqual(next.cleanup.survivors,[]);assert.equal(next.cleanup.groupExitAwaited,true);
  assert.equal(rows.at(-1).event,'competitor-closed');assert.equal(rows.at(-1).children,0);
  passed=true;
});

test(regressionNames[1],async t=>{
  const scratch=await mkdtemp(join(process.env.NX77_RETAIN||tmpdir(),'nx188-evidence-'));
  let passed=false;
  t.after(async()=>{if(passed&&!process.env.NX77_RETAIN)await rm(scratch,{recursive:true,force:true});});
  const result=await runProcess({command:[process.execPath,'tests/net/fixtures/nx77/process-probe.mjs'],dir:scratch,capMs:600000});
  const diagnostic=JSON.stringify(result);
  assert.equal(result.exit,0,diagnostic);
  assert.equal(result.memoryEvidence,process.platform==='darwin'?'unavailable-on-darwin':'cgroup-v2',diagnostic);
  assert.equal(result.processEvidence,process.platform==='darwin'?'ps -axo pid,ppid,pgid,rss,stat,lstart':'/proc',diagnostic);
  assert.ok(result.cleanup.owned.length>=3,diagnostic);assert.ok(result.processTreeRssPeakBytes>0,diagnostic);
  assert.deepEqual(result.cleanup.survivors,[],diagnostic);
  assert.equal(result.cleanup.childExitAwaited,true,diagnostic);assert.equal(result.cleanup.groupExitAwaited,true,diagnostic);
  if(process.platform==='darwin'){
    const unavailable={'memory.current':null,'memory.peak':null,'memory.events':null};
    assert.deepEqual(result.cgroupBefore,unavailable);assert.deepEqual(result.cgroupAfter,unavailable);
    assert.equal(result.memoryEventsDelta,null);assert.equal(result.sampledContainerPeakBytes,null);
  }
  const {ownedProcessIds}=await import('./fixtures/nx77/process-tree.mjs');
  const record=(pid,ppid,pgid,start)=>({pid,ppid,pgid,start,state:'R',rss:1024});
  const root=record(100,1,100,'root'),stale=record(200,100,100,'old'),escaped=record(500,1,500,'escaped');
  const owned=new Map([root,stale,escaped].map(p=>[p.pid,p]));
  const snapshot=new Map([root,record(200,999,200,'reused'),record(300,200,200,'foreign-child'),
    record(400,100,100,'child'),record(401,400,401,'detached'),escaped,record(501,500,500,'escaped-child')].map(p=>[p.pid,p]));
  assert.deepEqual([...ownedProcessIds(snapshot,owned,100,'root')].sort((a,b)=>a-b),[100,400,401,500,501],
    'a reused historical PID must never claim another owner or its descendants');
  snapshot.set(100,record(100,999,100,'reused-root'));
  assert.deepEqual([...ownedProcessIds(snapshot,owned,100,'root')].sort((a,b)=>a-b),[500,501],
    'a retired root identity cannot reacquire an unrelated process group');
  snapshot.set(100,root);snapshot.set(200,record(200,100,100,'new-owned-child'));
  assert.ok(ownedProcessIds(snapshot,owned,100,'root').has(200),'independently verified parentage admits a new owned identity');
  const assertionDir=join(scratch,'assertion'),timeoutDir=join(scratch,'timeout');
  await mkdir(assertionDir);await mkdir(timeoutDir);
  const names=['NX188 failing child alpha','NX188 failing child beta'];
  const failed=await runProcess({command:[process.execPath,'--test','--test-reporter=tap','tests/net/fixtures/nx77/tap-probe.mjs'],
    dir:assertionDir,capMs:600000,caseOrder:names});
  const failure=JSON.stringify(failed);
  assert.equal(failed.classification,'assertion',failure);assert.equal(failed.exit,1,failure);
  assert.deepEqual(failed.failedSubtests,names,failure);assert.equal(failed.tapTail.length,60,failure);
  const failedTap=await readFile(join(assertionDir,'output.tap'),'utf8');
  assert.deepEqual(failed.tapTail,failedTap.trimEnd().split(/\r?\n/).slice(-60));
  assert.throws(()=>checkTap(failedTap,2,names,failed),error=>{
    assert.ok(names.every(name=>error.message.includes(name)));
    assert.ok(['classification','tapTail','seed','exit','signal','processTreeRssPeakBytes','memoryEventsDelta'].every(key=>error.message.includes(key)));
    return true;
  });
  const timedOut=await runProcess({command:[process.execPath,'tests/net/fixtures/nx77/process-probe.mjs'],dir:timeoutDir,capMs:1000,env:{NX77_PROBE_HOLD:'1'}});
  assert.equal(timedOut.classification,'timeout',JSON.stringify(timedOut));assert.equal(timedOut.timeout,true);
  for(const child of [failed,timedOut]){
    assert.deepEqual(child.cleanup.survivors,[],JSON.stringify(child));assert.equal(child.cleanup.groupExitAwaited,true,JSON.stringify(child));
  }
  // Cgroup deltas are pure evidence: an OOM event must fail even if exit is 0.
  const {failureEvidence}=await import('./fixtures/nx77/process.mjs');
  const oom=failureEvidence({exit:0,cgroupBefore:{'memory.events':'high 3\noom_kill 7'},cgroupAfter:{'memory.events':'high 5\noom_kill 8'}});
  assert.equal(oom.classification,'resource_kill');assert.deepEqual(oom.memoryEventsDelta,{high:2,oom_kill:1});
  const passingTap='TAP version 13\nok 1 - real pass\n1..1\n# tests 1\n# pass 1\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0\n';
  assert.throws(()=>checkTap(passingTap,1,['real pass'],{...result,...oom}),/resource_kill/);
  passed=true;
});
