import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stevedorePlugin, makeRoleTask, makeStevedoreRoleTask, scoreStevedoreRole, stevedorePlacement,
  replayStevedore, createStevedoreReplay, createStevedoreCueProvider } from '../../js/shared/v2/jobs/port/stevedore.js';
import { createRecorder, validatePortEvents } from '../../js/shared/v2/jobs/port/common.js';
import { loadTables, replayLog, runTask } from './harness.mjs';

const tables = loadTables();
const fixtures = () => JSON.parse(fs.readFileSync(new URL('./fixtures/g3b_traces.json', import.meta.url)));
const context = { jobsTable: tables.jobs };

test('G3b seeded manifests, active ranks, ordinary roles, weather and immutable contracts', () => {
  for (const seed of [7, '7', 'warehouse']) for (const rank of ['hoc_viec', 'tho', 'tho_ca', 'chu']) {
    for (const role of stevedorePlugin.roles) {
      const task = stevedorePlugin.makeTask(seed, rank, { ...context, role, weather: { rain: 1 }, gameHour: 21 });
      assert.equal(task.jobId, 'boc_xep'); assert.equal(task.role, role);
      assert.deepEqual(task, makeRoleTask(seed, role, { ...context, rank, weather: { rain: 1 }, gameHour: 21 }));
      assert.ok(Object.isFrozen(task.pieces[0])); assert.equal(task.route, 'warehouse');
      assert.ok(stevedorePlugin.minDurationS(task) >= task.durationMs / 1000 * .6);
      assert.ok(task.pieces.length >= 6 && task.pieces.length <= 12);
      if (rank === 'hoc_viec') assert.ok(task.pieces.every(p => p.kg <= 25 && p.layer <= 2));
      else assert.deepEqual([...new Set(task.pieces.map(p => p.slot.y))].sort(), [0, 1.6, 3.2]);
    }
  }
  assert.notDeepEqual(stevedorePlugin.makeTask(7, 'hoc_viec', context), stevedorePlugin.makeTask('7', 'hoc_viec', context));
  assert.equal(stevedorePlugin.makeTask(1, 'fake', context).ok, false);
  for (const rank of ['hoc_viec', 'tho', 'tho_ca', 'chu']) for (let seed = 0; seed < 100; seed++) {
    const task = stevedorePlugin.makeTask(seed, rank, { ...context, standardMinutes: 4 });
    assert.equal(task.kind, 'port_task', `${rank}:${seed}:${task.code}`);
    assert.ok(task.minimumS <= task.durationMs / 1000);
  }
});

test('G3b honest perfect/average/sloppy full traces use real G0 replay and runTask', () => {
  for (const f of fixtures().ordinary) {
    const task = stevedorePlugin.makeTask(f.seed, f.rank, { ...context, ...f.ctx });
    const own = stevedorePlugin.score(f.events, task), actual = replayLog(tables, stevedorePlugin, task, f.events);
    assert.equal(own.valid, true, f.name + JSON.stringify(own.flags));
    assert.equal(actual.valid, true, f.name + JSON.stringify(actual.flags));
    assert.ok(Math.abs(actual.quality - f.expected) <= .03, f.name + ':' + actual.quality);
    assert.deepEqual(runTask(tables, stevedorePlugin, { seed: f.seed, rank: f.rank, ctx: { ...context, ...f.ctx }, makeEvents: () => f.events }).score, actual);
    assert.ok(f.events.length <= 2000); assert.ok(Buffer.byteLength(JSON.stringify({ shiftId: 'g3b', taskId: task.id, revision: 1, reqId: 'honest', events: f.events })) <= 262144);
  }
});

test('G3b same recorded placement and balance timeline at 20/30/60 fps, including stalls', () => {
  for (const f of fixtures().ordinary.filter(f => f.parity)) {
    const task = stevedorePlugin.makeTask(f.seed, f.rank, { ...context, ...f.ctx });
    const states = [20, 30, 60].map(fps => replayStevedore(f.events, task, { fps }));
    assert.deepEqual(states[0], states[1]); assert.deepEqual(states[1], states[2]);
    const sim = createStevedoreReplay(task); sim.enqueue(f.events);
    let snap = sim.drainTo(states[0].atMs); while (!snap.caughtUp) snap = sim.advance(0);
    assert.equal(snap.queued, 0); assert.deepEqual(snap.state, states[0].state);
  }
});

test('G3b refuses bot/forged evidence, task/rank/role substitutions, order and nonexistent loads', () => {
  const f = fixtures().ordinary[0], task = stevedorePlugin.makeTask(f.seed, f.rank, { ...context, ...f.ctx });
  for (const [name, events] of [
    ['reaction', f.events.map(e => ({ ...e, reactionMs: 119 }))],
    ['constant', f.events.map((e, i) => ({ ...e, atMs: (i + 1) * 200, reactionMs: (i + 1) * 200 }))],
    ['missing', f.events.filter(e => e.payload.c !== 'chock')],
    ['duplicate', [...f.events, { ...f.events.at(-1), atMs: f.events.at(-1).atMs + 130 }]],
    ['unknown', [{ atMs: 150, reactionMs: 150, kind: 'tap', payload: { c: 'chock', id: 'nonexistent' } }]],
    ['coords', [{ atMs: 200, reactionMs: 200, kind: 'pt', payload: { x: 1e9, y: 0 } }]],
    ['order', [f.events[1], f.events[0], ...f.events.slice(2)]],
    ['completion', [{ atMs: task.durationMs, reactionMs: task.durationMs, kind: 'tap', payload: { c: 'finish', id: task.id, success: true } }]]
  ]) assert.notEqual(replayLog(tables, stevedorePlugin, task, events).valid, true, name);
  for (const patch of [{ rank: 'tho' }, { role: 'phu_a' }, { seed: 'different' }, { pieces: task.pieces.slice(1) }]) {
    assert.equal(stevedorePlugin.score(f.events, { ...task, ...patch }).valid, false);
  }
  assert.ok(stevedorePlugin.score([], { kind: 'ca_tau_round' }).flags.includes('group_round_task'));
  const early = [{ atMs: 200, reactionMs: 200, kind: 'tap', payload: { c: 'finish', id: task.id } }];
  assert.equal(stevedorePlugin.score(early, task).valid, false);
});

test('G3b safe drop/retry, no repair payment, support and helper identity boundaries', () => {
  const f = fixtures().ordinary.find(f => f.drop);
  const task = stevedorePlugin.makeTask(f.seed, f.rank, { ...context, ...f.ctx });
  const r = replayStevedore(f.events, task);
  assert.equal(r.state.finished, true); assert.ok(r.state.drops > 0);
  assert.equal(stevedorePlugin.score(f.events, task).valid, true);
  assert.ok(stevedorePlugin.score(f.events, task).quality < 1.25);
  assert.doesNotMatch(JSON.stringify(r.state), /repair|money|wallet|pay/);
  for (const helpers of [[{ slot: 'A', kind: 'remote', id: 'unknown' }], [{ slot: 'A', kind: 'npc', id: 'npc_a' }, { slot: 'B', kind: 'npc', id: 'npc_a' }]]) {
    assert.equal(stevedorePlugin.makeTask(7, 'tho_ca', { ...context, helpers }).ok, false);
  }
  const foreman = fixtures().ordinary.find(f => f.rank === 'tho_ca');
  const ft = stevedorePlugin.makeTask(foreman.seed, foreman.rank, { ...context, ...foreman.ctx });
  const state = replayStevedore(foreman.events, ft).state;
  assert.equal(state.assistance.length, 2); assert.ok(state.assistance.every(a => a.source === 'npc' && !a.events));
  assert.ok(state.pieces.some(p => p.owner === 'self' && p.status === 'done'));
});

test('G3b ca_tau signal and four-corner adapters bind container, sequence and role; use private G0 harness plugin', () => {
  for (const f of fixtures().roles) {
    const task = makeStevedoreRoleTask(f.seed, f.role, f.ctx);
    const plugin = { ...stevedorePlugin, makeTask: () => task, score: scoreStevedoreRole, minDurationS: t => t.minimumS };
    const r = replayLog(tables, plugin, task, f.events);
    assert.equal(r.valid, true, f.name + ':' + JSON.stringify(r));
    assert.ok(Math.abs(r.quality - f.expected) <= .03, f.name + ':' + r.quality);
    assert.equal(scoreStevedoreRole(f.events, { ...task, role: f.role === 'ra_hieu' ? 'chang_buoc' : 'ra_hieu' }).valid, false);
    assert.equal(stevedorePlugin.score(f.events, task).valid, false);
    assert.equal(scoreStevedoreRole([...f.events, { ...f.events.at(-1), atMs: f.events.at(-1).atMs + 125 }], task).valid, false);
  }
});

test('G3b cue proof, full submit budget, event release reservation and eight-minute recorder controls', () => {
  const task = stevedorePlugin.makeTask('eight-minutes', 'hoc_viec', { ...context, standardMinutes: 8 });
  const recorder = createRecorder({ task, cueProvider: createStevedoreCueProvider(task), submit: { shiftId: 'g3b', taskId: task.id, round: 1, revision: 1, reqId: 'eight' } });
  for (let atMs = 200; atMs < 480000; atMs += 650) {
    assert.ok(recorder.record({ atMs, kind: 'ax', payload: { c: 'balance', v: .25 } }).ok);
    assert.ok(recorder.record({ atMs: atMs + 173, kind: 'ax', payload: { c: 'balance', v: 0 } }).ok);
  }
  assert.ok(recorder.body().ok); assert.ok(recorder.snapshot().events.length < 2000);
  assert.equal(validatePortEvents(recorder.snapshot().events, task, { cueProvider: createStevedoreCueProvider(task) }).valid, true);
});

test('G3b exact D5 placement, support coverage, interpenetration, airborne stacks and nonexistent loads', () => {
  const task = stevedorePlugin.makeTask(7, 'hoc_viec', context), sim = createStevedoreReplay(task), s = sim.snapshot().state, p = s.pieces[0];
  const at = { ...p.slot };
  assert.equal(stevedorePlacement(s, task, p, at, 0).ok, true);
  assert.equal(stevedorePlacement(s, task, p, { ...at, y: at.y + .001 }, 0).code, 'floating_stack');
  assert.equal(stevedorePlacement(s, task, p, { ...at, x: at.x + p.dims[0] }, 0).code, 'unsupported_stack');
  const occupied = { ...s, pieces: s.pieces.map((q, i) => i === 1 ? { ...q, status: 'done', position: at, placedYawDeg: 0 } : q) };
  assert.equal(stevedorePlacement(occupied, task, p, at, 0).code, 'interpenetration');
  const top = s.pieces.find(q => q.layer === 2);
  assert.equal(stevedorePlacement(s, task, top, top.slot, 0).code, 'unsupported_stack');
  const forklift = stevedorePlugin.makeTask(7, 'tho', context), fsim = createStevedoreReplay(forklift).snapshot().state;
  const f = fsim.pieces[0]; assert.equal(stevedorePlacement(fsim, forklift, { ...f, kg: 1501 }, f.slot, 0).code, 'overweight');
});

test('G3b 1800/2000 event throttle, full UTF-8 submit boundary and reserved final release on the real task', () => {
  const task = stevedorePlugin.makeTask('bounded', 'hoc_viec', context);
  const recorder = createRecorder({ task }); let at = 200;
  for (let i = 0; i < 1999; i++) {
    const r = recorder.record({ atMs: at, kind: 'ax', payload: { c: 'balance', v: i % 2 ? -.25 : .25 } });
    assert.equal(r.ok, true, i + ':' + JSON.stringify(r)); at += i >= 1799 ? 410 : 160;
  }
  assert.equal(recorder.record({ atMs: at, kind: 'ax', payload: { c: 'balance', v: -.25 } }).code, 'overflow');
  assert.ok(recorder.releaseAll(at + 1).ok); assert.equal(recorder.snapshot().events.length, 2000);
  assert.equal(recorder.snapshot().held.length, 0); assert.equal(recorder.body().code, 'incomplete');
  const metadata = { shiftId: 'g3b', taskId: task.id, round: 1, revision: 1, reqId: 'byte-boundary', note: 'ộ'.repeat(87000) };
  const full = createRecorder({ task, submit: metadata });
  assert.ok(full.record({ atMs: 200, kind: 'kd', payload: { c: 'lift' } }).ok);
  assert.ok(full.releaseAll(400).ok);
  const body = full.body(); assert.ok(body.ok); assert.equal(body.bytes, Buffer.byteLength(JSON.stringify(body.body)));
  assert.ok(body.bytes <= 262144); assert.throws(() => createRecorder({ task, submit: { note: 'ộ'.repeat(88000) } }), /submit_budget/);
});

test('G3b private roles reject bots, cue forgery, missing/duplicate pins, wrong container/order and early submit', () => {
  for (const f of fixtures().roles) {
    const task = makeStevedoreRoleTask(f.seed, f.role, f.ctx), plugin = { ...stevedorePlugin, score: scoreStevedoreRole, minDurationS: t => t.minimumS };
    for (const log of [f.events.slice(0, -1), [...f.events].reverse(),
      f.events.map(e => ({ ...e, reactionMs: 119 })),
      f.events.map(e => ({ ...e, reactionMs: e.reactionMs + 3 })),
      f.events.map((e, i) => ({ ...e, atMs: (i + 1) * 200, reactionMs: (i + 1) * 200 }))]) {
      assert.notEqual(replayLog(tables, plugin, task, log).valid, true, f.name);
    }
    const wrong = structuredClone(f.events); wrong[0].payload.id = 'other_container_pin_1';
    assert.equal(scoreStevedoreRole(wrong, task).valid, false);
    assert.equal(scoreStevedoreRole(f.events, { ...task, containerIds: ['other', 'box_b'] }).valid, false);
  }
});
