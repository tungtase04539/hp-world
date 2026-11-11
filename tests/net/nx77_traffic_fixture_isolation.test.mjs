// NX77 fixture isolation regression. LINUX-ONLY: process ownership/reaping and memory
// evidence (fixtures/nx77/process.mjs) read /proc and /sys/fs/cgroup, so it gives no signal
// on Windows/macOS; the box and the VPS CI are the machines that exercise it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runProcess,checkTap} from './fixtures/nx77/process.mjs';
import caseNames from './fixtures/nx77/cases.json' with {type:'json'};
const deterministic=new Map();

for(const [entry,count] of [['traffic16_sim',2],['traffic_cd',12]])for(const fault of ['assertion','allocation']){
  test(`NX77 ${entry}: ${fault} cleanup and the next real deterministic scenario`,async t=>{
    let scratch,passed=false;
    // Restoration/cleanup is registered before scratch allocation or any assert.
    t.after(async()=>{if(scratch&&passed&&!process.env.NX77_RETAIN)await rm(scratch,{recursive:true,force:true});});
    scratch=await mkdtemp(join(process.env.NX77_RETAIN||tmpdir(),'nx77-'));
    const state=join(scratch,'state.jsonl');
    const result=await runProcess({command:[process.execPath,'--import','./tests/net/register.mjs','--import','./tests/net/fixtures/nx77/preload.mjs',
      '--test','--test-reporter=tap','--test-concurrency=1',entry==='traffic16_sim'?'tests/net/fixtures/nx77/scenario.mjs':`tests/net/${entry}.test.mjs`],dir:scratch,capMs:600000,
      env:{NX77_TARGET:entry,NX77_FAULT:fault,NX77_STATE_FILE:state}});
    const rows=(await readFile(state,'utf8')).trim().split('\n').map(s=>JSON.parse(s));
    assert.equal(rows.filter(r=>r.event==='ready').length,1,'exactly one causal competitor');
    assert.equal(result.exit,0,JSON.stringify(result));assert.equal(result.signal,null);assert.equal(result.timeout,false);
    assert.deepEqual(result.cleanup.survivors,[]);
    const names=entry==='traffic16_sim'?[...caseNames.traffic16_sim,...caseNames.traffic_cd]:caseNames[entry];
    checkTap(await readFile(join(scratch,'output.tap'),'utf8'),names.length,names);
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
