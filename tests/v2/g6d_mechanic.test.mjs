import test from 'node:test';
import assert from 'node:assert/strict';
import { mechanicPlugin as plugin } from '../../js/shared/v2/jobs/service/mechanic.js';
import { SERVICE_DESIGN } from '../../js/shared/v2/jobs/service/design.js';
import { definePlugin } from '../../js/shared/v2/jobs_api.js';
import { loadTables, runTask, replayLog } from './harness.mjs';

const tables = loadTables();
export function mechanicLog(t, mode = 'perfect', torqueError = null) {
  const log = []; let previous = -10000;
  const add = (kind, payload, step, atMs) => {
    const scheduledMs = Math.max(step.scheduledMs, previous + t.retryDelayMs);
    atMs = Math.max(atMs, scheduledMs + t.validation.minReactionMs + 80);
    log.push({ atMs, reactionMs: atMs - scheduledMs, kind, payload }); previous = atMs;
  };
  for (const step of t.steps) {
    const payload = { stepId: step.id, partId: step.partId };
    if (step.action === 'diagnose' && mode !== 'perfect') {
      for (const p of t.parts.filter(p => p !== step.partId).slice(0, mode === 'good' ? 1 : 2)) add('diagnose', { ...payload, partId: p }, step, step.targetAtMs);
    }
    if (step.action === 'torque') {
      add('press', payload, step, step.targetAtMs);
      const press = log.at(-1), error = torqueError ?? (mode === 'perfect' ? 0 : mode === 'good' ? 10 : 25);
      const atMs = press.atMs + (step.arcCenterDeg + error) / t.torque.rotationDeg * t.torque.rotationMs;
      log.push({ atMs, reactionMs: atMs - (press.atMs - press.reactionMs), kind: 'release', payload }); previous = atMs;
    } else add(step.action, payload, step, step.targetAtMs);
  }
  return log;
}

test('G6d mechanic: pure deterministic ranks and ordinary envelopes', () => {
  assert.equal(definePlugin(plugin).id, 'sua_xe');
  for (const [rank, work] of [['hoc_viec','patch_pump'],['tho','engine'],['tho_ca','car_truck'],['chu','car_truck']]) {
    const a = plugin.makeTask('opaque:G6d:repair', rank), b = plugin.makeTask('opaque:G6d:repair', rank);
    assert.deepEqual(a,b); assert.ok(Object.isFrozen(a.steps)); assert.equal(a.work,work);
    assert.equal(a.activeRank, rank === 'chu' ? 'tho_ca' : rank);
    assert.ok(a.durationMs >= 240000 && a.durationMs <= 480000);
    assert.equal(a.steps.at(-1).action,'test_engine');
    assert.equal(a.steps.filter(s=>s.action==='pump').length,rank==='hoc_viec'?1:0);
    const result = runTask(tables,plugin,{seed:'opaque:G6d:repair',rank,makeEvents:t=>mechanicLog(t)});
    assert.equal(result.score.valid,true,JSON.stringify(result.score));
    assert.equal(result.score.quality,1.25);
    assert.deepEqual(result.score,replayLog(tables,plugin,result.task,result.events));
    assert.deepEqual(result.task,a);
  }
  assert.equal(plugin.makeTask(1,'director').ok,false);
  assert.equal(plugin.makeTask(1,'tho',{role:'chao'}).ok,false);
  assert.equal(plugin.score([], {kind:'tour_photo',innerTask:plugin.makeTask(1,'tho')}).valid,false);
  assert.notDeepEqual(plugin.makeTask('opaque:a','tho'),plugin.makeTask('opaque:b','tho'));
});

test('G6d mechanic: first/second/wrong diagnosis and quality targets', () => {
  for (const rank of ['hoc_viec','tho','tho_ca','chu']) {
    const t=plugin.makeTask(8,rank);
    for (const [mode,want,diagnose] of [['perfect',1.25,'perfect'],['good',1,'good'],['sloppy',.8,'miss']]) {
      const log=mechanicLog(t,mode), result=replayLog(tables,plugin,t,log), detail=plugin.score(log,t);
      assert.equal(result.valid,true,JSON.stringify(result)); assert.ok(Math.abs(result.quality-want)<=.03);
      assert.equal(detail.beats.find(b=>b.id==='diagnose').grade,diagnose);
      assert.ok(log.every(e=>Buffer.byteLength(JSON.stringify(e))<=256));
      assert.ok(log.length<=t.logLimits.maxEvents && Buffer.byteLength(JSON.stringify(log))<=t.logLimits.maxBytes);
    }
  }
});

test('G6d mechanic: torque center and inclusive arc edges use paired timestamps', () => {
  const t=plugin.makeTask(91,'tho');
  for(const [error,grade] of [[0,'perfect'],[4.999,'perfect'],[5,'perfect'],[5.001,'good'],[-5.001,'good'],[14.999,'good'],[15,'good'],[15.001,'miss'],[-15,'good'],[-15.001,'miss']]) {
    const log=mechanicLog(t,'perfect',error), result=plugin.score(log,t);
    assert.equal(result.valid,true,JSON.stringify(result));
    assert.equal(result.beats.find(b=>b.id==='torque').grade,grade,'angle '+error);
  }
  const early=structuredClone(t); early.steps.find(s=>s.action==='torque').arcCenterDeg=15;
  const log=mechanicLog(early), release=log.find(e=>e.kind==='release'), press=log.find(e=>e.kind==='press');
  assert.ok(release.atMs-press.atMs<120); assert.equal(replayLog(tables,plugin,early,log).valid,true);
  const changed=structuredClone(SERVICE_DESIGN);
  changed.rows.find(r=>r.id==='sua_xe').beats.find(b=>b.id==='torque').tolerances.perfect.predicates[0].value=12;
  const widened=plugin.makeTask(91,'tho',{design:changed});
  assert.equal(plugin.score(mechanicLog(widened,'perfect',10),widened).beats.find(b=>b.id==='torque').grade,'perfect');
  assert.equal(t.tolerances.torque.perfect.predicates[0].value,5);
});

test('G6d mechanic: known out-of-order part soft-fails and can recover', () => {
  const t=plugin.makeTask(7,'tho'), log=mechanicLog(t), i=log.findIndex(e=>e.kind==='remove');
  const wrong=structuredClone(log[i]); wrong.payload.partId=t.parts.find(p=>p!==wrong.payload.partId);
  wrong.atMs-=500; wrong.reactionMs-=500;
  log.splice(i,0,wrong);
  // Retry cue derives from that verified wrong attempt, not an invented time.
  const retry=log[i+1]; retry.atMs=Math.max(retry.atMs,wrong.atMs+t.retryDelayMs+t.validation.minReactionMs+80);
  retry.reactionMs=retry.atMs-Math.max(t.steps.find(s=>s.id===retry.payload.stepId).scheduledMs,wrong.atMs+t.retryDelayMs);
  const result=plugin.score(log,t);
  assert.equal(result.valid,true,JSON.stringify(result)); assert.equal(result.beats.find(b=>b.id==='order').grade,'soft_fail');
  assert.ok(result.state.completed);
});

test('G6d mechanic: malicious, missing, duplicate and reversed chains fail', () => {
  const t=plugin.makeTask(4,'tho'), good=mechanicLog(t), rejected=log=>assert.notEqual(replayLog(tables,plugin,t,log).valid,true);
  for (const mutate of [l=>l[0].reactionMs=0,l=>l[0].reactionMs+=100,l=>l[0].atMs=Infinity,l=>l[0].payload.partId='alien',l=>l[0].payload.reactionMs=500,l=>l.find(e=>e.kind==='release').payload.holdMs=500,l=>l.find(e=>e.kind==='release').payload.quality=1.25,l=>l.find(e=>e.kind==='release').payload.torque=90,l=>l.find(e=>e.kind==='release').atMs=l.find(e=>e.kind==='press').atMs-1,l=>l.splice(1,0,structuredClone(l[0])),l=>l.splice(2,1),l=>l.pop(),l=>l.push({...l.at(-1),atMs:l.at(-1).atMs+1000}),l=>l.unshift(l.pop())]) { const log=structuredClone(good); mutate(log); rejected(log); }
  for(const mutate of [x=>x.steps[1].scheduledMs=NaN,x=>x.torque.rotationMs=0,x=>x.role='chao',x=>x.durationMs=Infinity,x=>x.steps[1].partId='unknown']) {const bad=structuredClone(t);mutate(bad);assert.equal(plugin.score(good,bad).valid,false);}
  const bot=good.map((e,i)=>({...e,atMs:1000*(i+1),reactionMs:0})); rejected(bot);
  const zero=structuredClone(t); zero.stimulusToleranceMs=1e9;
  const zeroLog=good.map((e,i)=>({...e,atMs:(i+1)*25000,reactionMs:500}));
  assert.ok(replayLog(tables,plugin,zero,zeroLog).flags.includes('zero_jitter'));
  const before=JSON.stringify({t,good}); plugin.score(good,t); assert.equal(JSON.stringify({t,good}),before);
});

test('G6d mechanic: malformed tolerance/limits and repeated completed operations are refused',()=>{
 const t=plugin.makeTask(4,'tho'), good=mechanicLog(t);
 for(const mutate of [x=>x.torque.startDeg=NaN,x=>x.tolerances.torque.perfect.predicates[0].value=Infinity,x=>x.grades.perfect=Infinity,x=>x.grades={},x=>x.logLimits.maxEvents=1.5,x=>x.logLimits.eventBytes=Infinity,x=>x.weights.order=-1,x=>x.minimumDurationMs=-1]) {
  const bad=structuredClone(t);mutate(bad);assert.equal(plugin.score(good,bad).valid,false);
 }
 const log=structuredClone(good), remove=log.findIndex(e=>e.kind==='remove');
 const duplicate={...structuredClone(log[remove]),atMs:log[remove].atMs+400};
 duplicate.payload.stepId=log[remove+1].payload.stepId;
 duplicate.reactionMs=duplicate.atMs-log[remove+1].atMs+700;
 log.splice(remove+1,0,duplicate);
 assert.equal(plugin.score(log,t).valid,false);
 const first=plugin.makeTask(0,'tho'), second=plugin.makeTask('not-zero','tho');assert.notDeepEqual(first,second);
});

test('G6d mechanic: repair event during a non-repair step is not an invalid_chain', () => {
  const t=plugin.makeTask(7,'tho'), log=mechanicLog(t), i=log.findIndex(e=>e.kind==='remove');
  const early=structuredClone(log[i]); early.atMs=log[0].atMs-1; early.reactionMs=log[0].reactionMs;
  log.splice(0,0,early);
  const result=plugin.score(log,t);
  // Timing of the injected event is synthetic, so only the chain verdict is asserted: it must no longer be invalid_chain.
  assert.ok(!result.flags.includes('invalid_chain'),JSON.stringify(result));
});

test('G6d mechanic: repair attempts during diagnose, torque and engine test soft-fail and recover', () => {
  const t = plugin.makeTask(7, 'hoc_viec'), good = mechanicLog(t);
  for (const action of ['diagnose', 'torque', 'test_engine']) {
    const step = t.steps.find(s => s.action === action);
    const index = good.findIndex(e => e.payload.stepId === step.id);
    for (const kind of ['remove', 'patch', 'pump', 'replace', 'assemble']) {
      const log = structuredClone(good), prefix = log.slice(0, index);
      // Use a known, untouched part so duplicate-operation validation cannot
      // hide the out-of-order behavior, including after all repairs are done.
      const partId = t.parts.find(p => !prefix.some(e => e.kind === kind && e.payload.partId === p));
      const atMs = log[index].atMs - 500;
      const cueMs = Math.max(step.scheduledMs, prefix.length ? prefix.at(-1).atMs + t.retryDelayMs : 0);
      const attempt = { atMs, reactionMs: atMs - cueMs, kind, payload: { stepId: step.id, partId } };
      assert.ok(attempt.reactionMs >= t.validation.minReactionMs);
      log.splice(index, 0, attempt);

      const pending = plugin.score(log.slice(0, index + 1), t), label = kind + ' during ' + action;
      assert.ok(pending.state, label + ': ' + JSON.stringify(pending));
      assert.equal(pending.state.currentStepId, step.id, label);
      assert.equal(pending.state.failedOrder, true, label);
      assert.deepEqual(pending.flags, ['missing_completion'], label);

      // Retry reacts to the verified failed attempt. A torque release keeps
      // the same hold duration and refers to that new press cue as well.
      const retryCueMs = Math.max(step.scheduledMs, atMs + t.retryDelayMs);
      log[index + 1].reactionMs = log[index + 1].atMs - retryCueMs;
      if (action === 'torque') log[index + 2].reactionMs = log[index + 2].atMs - retryCueMs;
      const result = plugin.score(log, t);
      assert.equal(result.valid, true, label + ': ' + JSON.stringify(result));
      assert.deepEqual(result.flags, [], label);
      assert.equal(result.state.completed, true, label);
      assert.equal(result.beats.find(b => b.id === 'order').grade, 'soft_fail', label);
      for (const id of ['diagnose', 'torque']) assert.equal(result.beats.find(b => b.id === id).grade, 'perfect', label);
      assert.equal(replayLog(tables, plugin, t, log).valid, true, label);
    }
  }
});
