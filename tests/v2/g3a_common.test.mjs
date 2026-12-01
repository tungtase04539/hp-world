import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { portRandom, createRecorder, fixedStep, gradeBeat, qualityFromBeats, validatePortEvents } from '../../js/shared/v2/jobs/port/common.js';
import { PORT_DESIGN } from '../../js/shared/v2/jobs/port/design.js';
import { definePlugin, scoreLog } from '../../js/shared/v2/jobs_api.js';
import { loadTables, replayLog, runTask } from './harness.mjs';
const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/g3a_trace.json', import.meta.url), 'utf8'));
const { task, submit } = fixture, tables = loadTables();
const wireBytes = value => new TextEncoder().encode(JSON.stringify(value)).length;
const custom = recorder => ({ ...PORT_DESIGN, tuning: { ...PORT_DESIGN.tuning, recorder: { ...PORT_DESIGN.tuning.recorder, ...recorder } } });
const down = (c, atMs = 200) => ({ kind: 'kd', payload: { c }, atMs });
const tap = atMs => ({ kind: 'tap', payload: { c: 'signal', id: 'next' }, atMs });
function recordTrace() {
  const recorder = createRecorder({ task, submit });
  for (const raw of fixture.raw) assert.equal(recorder.record(raw).ok, true, JSON.stringify(raw));
  assert.equal(recorder.snapshot().held.length, 0); return recorder;
}
const apply = (s, e) => {
  const n = { ...s, keys: { ...s.keys } };
  if (e.kind === 'kd' || e.kind === 'ku') n.keys[e.payload.c] = e.kind === 'kd';
  if (e.kind === 'ax') n.v = e.payload.v;
  if (e.kind === 'pt') { n.x = e.payload.x; n.y = e.payload.y; }
  n.inputCount++; return n;
};
const step = (s, h) => ({ ...s, travel: s.travel + s.v * h, carry: s.carry + (s.keys.lift ? h : 0) });
const initialState = { keys: {}, v: 0, x: 0, y: 0, travel: 0, carry: 0, inputCount: 0 };
function replay(events, fps) {
  const driver = fixedStep({ initialState, step, applyInput: apply }); driver.enqueue(events);
  const frames = fps * 480;
  for (let i = 0; i < frames; i++) driver.advance(1 / fps);
  const result = driver.snapshot(); assert.equal(result.tick, 57600); assert.ok(result.caughtUp); return result;
}

test('G3a all common facades/results frozen; typed seeds deterministic and reject invalid values', () => {
  for (const f of [portRandom, createRecorder, fixedStep, gradeBeat, qualityFromBeats, validatePortEvents]) assert.ok(Object.isFrozen(f));
  for (const seed of [0, -7, 2147483649, '7', 'cảng']) {
    const a = portRandom(seed), b = portRandom(seed); assert.ok(Object.isFrozen(a));
    const vals = Array.from({ length: 128 }, () => a()); assert.deepEqual(vals, Array.from({ length: 128 }, () => b()));
    assert.ok(vals.every(n => n >= 0 && n < 1)); assert.ok(new Set(vals).size > 120);
  }
  assert.notEqual(portRandom(7)(), portRandom('7')());
  for (const seed of ['', NaN, Infinity, 1.2, null, undefined, {}]) assert.throws(() => portRandom(seed), /invalid_seed/);
  const r = createRecorder({ task }); assert.ok(Object.isFrozen(r)); assert.ok(Object.isFrozen(r.snapshot().events));
  assert.throws(() => r.snapshot().events.push(tap(200)), TypeError);
});

test('G3a trusted control schemas include the pointer cue name in bounded unique identifiers', () => {
  for (const c of ['', 'bad name', 'x'.repeat(33), 'lift', 'move_x', 'signal']) {
    const invalid = { ...task, controls: { ...task.controls, pointer: { ...task.controls.pointer, c } } };
    assert.throws(() => createRecorder({ task: invalid }), /invalid_controls/);
    assert.deepEqual(validatePortEvents([], invalid).flags, ['invalid_task']);
  }
  for (const hold of ['', 'not_a_key', 0]) {
    const invalid = { ...task, controls: { ...task.controls, pointer: { ...task.controls.pointer, hold } } };
    assert.throws(() => createRecorder({ task: invalid }), /invalid_pointer/);
  }
  const full = { ...task, controls: { keys: Array.from({ length: 24 }, (_, i) => 'key_' + i), pointer: { c: 'aim', bounds: [-1, -1, 1, 1] } } };
  assert.throws(() => createRecorder({ task: full }), /invalid_controls/);
});

test('G3a legal sequence, raw ranges/finite values, axis quarter steps and fractional-cm pointer precision', () => {
  const r = createRecorder({ task });
  assert.equal(r.record(down('bad')).code, 'invalid_control');
  assert.equal(r.record(down('lift', -1)).code, 'invalid_event');
  assert.equal(r.record({ kind: 'ku', payload: { c: 'lift' }, atMs: 200 }).code, 'not_down');
  assert.ok(r.record(down('lift')).ok); assert.equal(r.record(down('lift', 230)).code, 'already_down');
  const pointer = r.record({ kind: 'pt', payload: { x: 0.39991, y: -0.00017 }, atMs: 240 });
  assert.deepEqual(pointer.event.payload, { x: 0.39991, y: -0.00017 });
  assert.equal(r.record({ kind: 'pt', payload: { x: 0.4, y: 0 }, atMs: 300 }).code, 'sample_interval');
  const axis = r.record({ kind: 'ax', payload: { c: 'move_x', v: 0.63 }, atMs: 410 }); assert.equal(axis.event.payload.v, 0.75);
  assert.equal(r.record({ kind: 'ax', payload: { c: 'move_x', v: 0.64 }, atMs: 700 }).code, 'unchanged');
  for (const v of [NaN, Infinity, 1.1]) assert.equal(r.record({ kind: 'ax', payload: { c: 'move_x', v }, atMs: 800 }).ok, false);
  assert.equal(r.record({ kind: 'pt', payload: { x: NaN, y: 0 }, atMs: 800 }).ok, false);
  assert.equal(r.record({ kind: 'pt', payload: { x: 201, y: 0 }, atMs: 800 }).ok, false);
  assert.equal(r.record({ kind: 'tap', payload: { c: 'signal', id: 'forged' }, atMs: 800 }).code, 'invalid_id');
  assert.equal(r.record({ kind: 'kd', payload: { c: 'fine', complete: true }, atMs: 800 }).ok, false);
  const released = r.releaseAll(411); assert.ok(released.ok);
  assert.deepEqual(released.events.map(e => e.atMs), [411, 412]);
  assert.ok(validatePortEvents(r.snapshot().events, task).valid);
  assert.equal(r.body().bytes, wireBytes(r.body().body));
});

test('G3a replay-derived cues pin matching segment start, pointer cues and ±2ms proof', () => {
  const cueProvider = ({ events }) => [...task.cues, ...events.filter(e => e.kind === 'tap').flatMap(e => [
    { c: 'lift', atMs: e.atMs + 10 }, { c: 'aim', atMs: e.atMs + 20 }, { c: 'move_x', atMs: e.atMs + 30 }
  ])];
  const r = createRecorder({ task, cueProvider });
  r.record(tap(200)); r.record(down('lift', 400));
  r.record({ atMs: 430, kind: 'ax', payload: { c: 'move_x', v: 1 } });
  r.record(tap(600));
  r.record({ atMs: 800, kind: 'pt', payload: { x: 0.3, y: 0.2 } });
  r.record({ atMs: 1000, kind: 'ax', payload: { c: 'move_x', v: -1 } });
  r.releaseAll(1200);
  const events = r.snapshot().events;
  assert.equal(events[1].reactionMs, 400 - 210);
  assert.equal(events[4].reactionMs, 800 - 220);
  assert.equal(events[5].reactionMs, 1000 - 230);
  assert.equal(events[6].reactionMs, events[6].atMs - 210);
  assert.ok(validatePortEvents(events, task, { cueProvider }).valid);
  for (const delta of [-2, 2]) {
    const log = structuredClone(events); log[1].reactionMs += delta; assert.ok(validatePortEvents(log, task, { cueProvider }).valid);
  }
  const forged = structuredClone(events); forged[1].reactionMs += 2.001;
  assert.ok(validatePortEvents(forged, task, { cueProvider }).flags.includes('reaction_forged'));
  assert.ok(Object.isFrozen(events[0].payload));
  assert.equal(validatePortEvents(events, task, { cueProvider, expectedTask: { role: 'phu_a' } }).flags.includes('task_substitution'), true);
});

test('G3a validator rejects original order, nonfinite/forged payloads, duplicate presses, held finish and caps', () => {
  const r = createRecorder({ task }); r.record(down('lift', 200)); r.releaseAll(500);
  const events = structuredClone(r.snapshot().events);
  const reversed = [...events].reverse(); assert.ok(validatePortEvents(reversed, task).flags.includes('event_order'));
  assert.ok(validatePortEvents([events[0]], task).flags.includes('incomplete'));
  assert.ok(validatePortEvents([events[0], { ...events[0], atMs: 201 }, events[1]], task).flags.includes('already_down'));
  for (const value of [NaN, Infinity]) { const bad = structuredClone(events); bad[0].reactionMs = value; assert.ok(!validatePortEvents(bad, task).valid); }
  const bad = structuredClone(events); bad[0].payload.success = true; assert.ok(!validatePortEvents(bad, task).valid);
  const tooMany = Array.from({ length: 2001 }, (_, i) => ({ atMs: 200 + i * 181, reactionMs: 200 + i * 181, kind: 'tap', payload: { c: 'signal', id: 'next' } }));
  assert.ok(validatePortEvents(tooMany, task).flags.includes('event_cap'));
});

test('G3a sampling throttles at index 1800 and axis releases bypass rate guard', () => {
  const r = createRecorder({ task });
  for (let i = 0; i < 1799; i++) assert.ok(r.record(tap(200 + i * 2)).ok);
  assert.ok(r.record({ atMs: 4000, kind: 'ax', payload: { c: 'move_x', v: 1 } }).ok);
  assert.equal(r.snapshot().events.length, 1800);
  assert.equal(r.record({ atMs: 4399, kind: 'ax', payload: { c: 'move_x', v: -1 } }).code, 'sample_interval');
  assert.ok(r.record({ atMs: 4400, kind: 'ax', payload: { c: 'move_x', v: -1 } }).ok);
  assert.ok(r.record({ atMs: 4401, kind: 'ax', payload: { c: 'move_x', v: 0 } }).ok);
  assert.ok(validatePortEvents(r.snapshot().events, task).valid);
});

test('G3a overflow reserves releases for multiple keys AND axis, never submits truncated run at 2000 cap', () => {
  const delivered = [], r = createRecorder({ task, onEvent: e => delivered.push(e) });
  r.record(down('lift', 200)); r.record(down('fine', 201)); r.record(down('brake', 202));
  r.record({ atMs: 203, kind: 'ax', payload: { c: 'move_x', v: 1 } });
  for (let i = 0; i < 1992; i++) assert.ok(r.record(tap(400 + i * 240 + i % 11)).ok);
  assert.equal(r.snapshot().events.length, 1996);
  assert.equal(r.record(tap(479000)).code, 'overflow');
  assert.equal(r.record(tap(479100)).code, 'incomplete');
  assert.equal(r.body().code, 'incomplete');
  const released = r.releaseAll(480000); assert.ok(released.ok); assert.equal(released.events.length, 4);
  const snap = r.snapshot(); assert.equal(snap.events.length, 2000); assert.equal(snap.held.length, 0); assert.equal(snap.incomplete, true);
  assert.equal(delivered.length, 2000); assert.ok(snap.bytes <= 262144); assert.ok(validatePortEvents(snap.events, task).valid);
  assert.equal(r.body().code, 'incomplete'); // wire alone cannot prove a discarded raw event: recorder must fail closed.
});

test('G3a complete UTF-8 submit boundary, reserved release bytes, and immutable real metadata', () => {
  const bare = { atMs: 200, reactionMs: 200, kind: 'tap', payload: { c: 'signal', id: 'next' } };
  const padBytes = 262144 - wireBytes({ note: '', events: [bare] });
  const exact = { note: 'x'.repeat(padBytes - 6) + 'cảng' }; // 6 UTF-8 bytes
  assert.equal(wireBytes({ ...exact, events: [bare] }), 262144);
  const r = createRecorder({ task, submit: exact }); assert.ok(r.record(tap(200)).ok); assert.equal(r.body().bytes, 262144);
  assert.equal(r.record(tap(400)).code, 'overflow'); assert.equal(r.body().code, 'incomplete');
  assert.ok(validatePortEvents([bare], task, { submit: exact }).valid);
  assert.ok(validatePortEvents([bare], task, { submit: { ...exact, note: exact.note + 'x' } }).flags.includes('submit_budget'));
  const reserved = { note: 'x'.repeat(260900) };
  const many = createRecorder({ task, submit: reserved });
  assert.ok(many.record(down('lift', 200)).ok); assert.ok(many.record(down('fine', 201)).ok);
  const before = many.snapshot(); assert.equal(before.reservedBytes, 514);
  let t = 600; while (many.record(tap(t)).ok) t += 251;
  assert.ok(many.snapshot().incomplete); assert.ok(many.releaseAll(480000).ok);
  assert.ok(many.snapshot().bytes <= 262144); assert.equal(many.snapshot().held.length, 0);
  const metadata = { ...submit }, safe = createRecorder({ task, submit: metadata }); metadata.reqId = 'changed';
  assert.equal(safe.body().body.reqId, submit.reqId);
  assert.throws(() => createRecorder({ task, submit: { value: Infinity } }), /invalid_submit/);
  assert.equal(createRecorder({ task, isCaughtUp: () => false }).body().code, 'replay_pending');
});

test('G3a timestamp ceiling reserves monotonically increasing releases before admitting held inputs', () => {
  const ceiling = PORT_DESIGN.tuning.recorder.maxAtMs;
  const r = createRecorder({ task });
  assert.equal(r.record(down('lift', ceiling)).code, 'overflow');
  assert.equal(r.snapshot().held.length, 0);
  const held = createRecorder({ task });
  assert.ok(held.record(down('lift', ceiling - 3)).ok);
  assert.ok(held.record(down('fine', ceiling - 2)).ok);
  assert.equal(held.record(tap(ceiling - 1)).code, 'overflow');
  const releases = held.releaseAll(ceiling - 1); assert.ok(releases.ok);
  assert.deepEqual(releases.events.map(e => e.atMs), [ceiling - 1, ceiling]);
  assert.equal(held.snapshot().held.length, 0); assert.equal(held.body().code, 'incomplete');
});

test('G3a exact per-event 256-byte boundary, 257-byte refusal and strict wire quarter quantization', () => {
  const make = id => ({ atMs: 480000, reactionMs: 480000, kind: 'tap', payload: { c: 'signal', id } });
  let exactId;
  for (let n = 0; n <= 64; n++) for (let m = 0; m + n <= 64; m++) {
    const id = '港'.repeat(n) + 'x'.repeat(m); if (wireBytes(make(id)) === 256) exactId = id;
  }
  assert.ok(exactId);
  const trusted = structuredClone(task); trusted.controls.taps.signal = [exactId, exactId + 'x'];
  const r = createRecorder({ task: trusted }); assert.ok(r.record({ ...make(exactId) }).ok);
  const tooBig = createRecorder({ task: trusted }); assert.equal(tooBig.record(make(exactId + 'x')).code, 'overflow');
  assert.ok(validatePortEvents([make(exactId + 'x')], trusted).flags.includes('event_bytes'));
  const offGrid = [{ atMs: 200, reactionMs: 150, kind: 'ax', payload: { c: 'move_x', v: .2500000001 } }];
  assert.ok(validatePortEvents(offGrid, task).flags.includes('invalid_axis'));
});

test('G3a sustained honest 8-minute raw UI → accepted stream → live/replay equality at 20/30/60fps and G0 harness', () => {
  const live = fixedStep({ initialState, step, applyInput: apply });
  const recorder = createRecorder({ task, submit, onEvent: e => live.enqueue([e]),
    isCaughtUp: () => live.snapshot().caughtUp && live.snapshot().queued === 0 });
  let elapsed = 0;
  for (const raw of fixture.raw) {
    // UI delivers at the next frame. Record before stepping the containing tick.
    const previousTickMs = Math.floor(raw.atMs / (1000 / 120)) * (1000 / 120);
    while (elapsed + 50 < previousTickMs) { live.advance(0.05); elapsed += 50; }
    assert.ok(recorder.record(raw).ok);
  }
  live.drainTo(480000); while (!live.snapshot().caughtUp) live.advance(0);
  const snapshot = recorder.snapshot(); assert.equal(recorder.body().code, 'replay_pending');
  assert.ok(snapshot.events.length < 2000); assert.equal(snapshot.events.at(-1).atMs, 480000); assert.ok(snapshot.bytes <= 262144);
  assert.ok(validatePortEvents(snapshot.events, task, { submit }).valid);
  const twenty = replay(snapshot.events, 20), thirty = replay(snapshot.events, 30), sixty = replay(snapshot.events, 60);
  assert.deepEqual(twenty.state, thirty.state); assert.deepEqual(twenty.state, sixty.state); assert.deepEqual(twenty.state, live.snapshot().state);
  // atMs == duration is the start of the next tick; drain one tick to consume final physical release.
  assert.equal(twenty.queued, 1); live.drainTo(480000 + 1000 / 120); assert.equal(live.snapshot().queued, 0);
  assert.ok(recorder.body().ok); assert.equal(live.snapshot().state.inputCount, snapshot.events.length);
  const plugin = definePlugin({ id: 'boc_xep', group: 'port', roles: ['to_truong'], makeTask: () => task,
    minDurationS: () => 480, score: (events, trusted) => ({ quality: 1, valid: validatePortEvents(events, trusted).valid, flags: [] }) });
  const result = replayLog(tables, plugin, task, snapshot.events); assert.equal(result.valid, true, JSON.stringify(result));
  assert.deepEqual(result, scoreLog(tables.jobs, plugin, snapshot.events, task));
  assert.deepEqual(runTask(tables, plugin, { makeEvents: () => snapshot.events }).score, result);
  for (const alter of ['bot', 'constant']) {
    const bad = structuredClone(snapshot.events);
    if (alter === 'bot') bad[0].reactionMs = 119;
    else bad.forEach((e, i) => { e.atMs = 200 + i * 300; e.reactionMs = e.atMs; });
    assert.equal(replayLog(tables, plugin, task, bad).valid, false);
  }
});

test('G3a fixed-step boundary, clamped accumulator, long-stall drain retains all timed inputs', () => {
  const driver = fixedStep({ initialState: { times: [], n: 0 }, applyInput: (s, e) => ({ ...s, times: [...s.times, e.atMs] }), step: s => ({ ...s, n: s.n + 1 }) });
  driver.enqueue([{ atMs: 0 }, { atMs: 1000 / 120 }, { atMs: 500 }]);
  assert.deepEqual(driver.advance(1 / 120).state.times, [0]);
  assert.deepEqual(driver.advance(1 / 120).state.times, [0, 1000 / 120]);
  const stall = driver.advance(4); assert.equal(stall.substeps, 30); assert.equal(stall.backlogSeconds, 0.25); assert.equal(stall.caughtUp, false);
  while (!driver.snapshot().caughtUp) assert.ok(driver.advance(0).substeps <= 30);
  assert.equal(driver.snapshot().tick, 482); assert.deepEqual(driver.snapshot().state.times, [0, 1000 / 120, 500]);
  const tick = driver.snapshot().tick; for (const bad of [NaN, Infinity, -1]) driver.advance(bad); assert.equal(driver.snapshot().tick, tick);
  assert.throws(() => driver.enqueue([{ atMs: 1 }]), /input_order/);
  const near = fixedStep({ initialState: [], applyInput: (s, e) => [...s, e.atMs], step: s => s });
  near.enqueue([{ atMs: 1000 / 120 - 1e-8 }, { atMs: 1000 / 120 }]);
  assert.deepEqual(near.advance(1 / 120).state, [1000 / 120 - 1e-8]);
  assert.equal(near.advance(1 / 120).state.length, 2);
});

test('G3a D5 exact inclusive grade boundaries and no invented ok/pace band', () => {
  const cases = [
    ['boc_xep', 'place', { offsetCm: 3, yawDeg: 4 }, 'perfect'], ['boc_xep', 'place', { offsetCm: 3.0001, yawDeg: 4 }, 'good'],
    ['boc_xep', 'place', { offsetCm: 8, yawDeg: 10 }, 'good'], ['boc_xep', 'place', { offsetCm: 8.001, yawDeg: 10 }, 'miss'],
    ['boc_xep', 'chock', { errorMs: -150 }, 'perfect'], ['boc_xep', 'chock', { errorMs: 150.001, glowing: true }, 'good'],
    ['lai_cau', 'lock', { offsetCm: 5 }, 'perfect'], ['lai_cau', 'lock', { offsetCm: 12 }, 'good'],
    ['lai_cau', 'place', { offsetCm: 5, yawDeg: 1, speedMs: .25 }, 'perfect'], ['lai_cau', 'place', { offsetCm: 15, yawDeg: 3, speedMs: .5 }, 'good'],
    ['lai_cau', 'place', { offsetCm: 15, yawDeg: 3, speedMs: .5001 }, 'miss'],
    ['hoa_tieu', 'board', { errorMs: -110 }, 'perfect'], ['hoa_tieu', 'board', { errorMs: 225 }, 'good'],
    ['hoa_tieu', 'buoy', { inside: true, clearanceM: 15 }, 'perfect'], ['hoa_tieu', 'buoy', { inside: true, clearanceM: 14.999 }, 'good'],
    ['hoa_tieu', 'berth', { speedMs: .15, yawDeg: 3 }, 'perfect'], ['hoa_tieu', 'berth', { speedMs: .3, yawDeg: 6 }, 'good'],
    ['tho_han', 'strike', { offsetMm: 6 }, 'perfect'], ['tho_han', 'strike', { offsetMm: 6.001 }, 'miss'],
    ['tho_han', 'travel', { offsetMm: 4, speedErrorFraction: .2, heatEnough: true }, 'perfect'], ['tho_han', 'travel', { offsetMm: 4.001 }, 'good'],
    ['tho_han', 'travel', { offsetMm: 8 }, 'good'], ['tho_han', 'travel', { offsetMm: 8.001 }, 'miss'],
    ['xe_tai', 'park', { offsetM: .25, yawDeg: 3 }, 'perfect'], ['xe_tai', 'park', { offsetM: .6, yawDeg: 8 }, 'good'],
    ['xe_tai', 'park', { offsetM: .60001, yawDeg: 8 }, 'miss'], ['tho_phu', 'rhythm', { errorMs: 150 }, 'perfect'],
    ['tho_phu', 'rhythm', { errorMs: 150.001 }, 'miss']
  ];
  for (const [job, beat, metrics, grade] of cases) { const g = gradeBeat(job, beat, metrics); assert.equal(g.grade, grade, JSON.stringify([job, beat, metrics])); assert.ok(Object.isFrozen(g)); }
  assert.equal(gradeBeat('tho_han', 'travel', { offsetMm: Infinity }).code, 'invalid_metrics');
  assert.equal(gradeBeat('boc_xep', 'lift', { elapsedMs: 999999 }).weight, 0);
  assert.equal(gradeBeat('boc_xep', 'place', { offsetCm: 3 + 1e-13, yawDeg: 4 }).grade, 'good');
});

test('G3a weighted formula, ±.03 perfect/average/sloppy, required/duplicate operations and frozen results', () => {
  for (const [grade, target] of [['perfect', 1.25], ['good', 1], ['miss', .8]]) {
    const r = qualityFromBeats([{ id: 'p', beat: 'place', grade }, { id: 'l', beat: 'lock', grade }], { jobId: 'lai_cau', required: ['p', 'l'] });
    assert.ok(r.valid); assert.ok(Math.abs(r.quality - target) <= .03); assert.ok(Object.isFrozen(r.flags));
  }
  const d = structuredClone(PORT_DESIGN); d.tuning.beats.lai_cau.place.weight = 3;
  const mixed = qualityFromBeats([{ id: 'p', beat: 'place', grade: 'perfect', weight: 999 }, { id: 'l', beat: 'lock', grade: 'miss' }], { jobId: 'lai_cau', design: d });
  assert.equal(mixed.quality, (3 * 1.25 + .8) / 4);
  assert.equal(qualityFromBeats([{ id: 'p', beat: 'place', grade: 'miss' }], { jobId: 'lai_cau', required: ['p'] }).valid, true);
  assert.ok(qualityFromBeats([], { jobId: 'lai_cau', required: ['p'] }).flags.includes('incomplete'));
  assert.ok(qualityFromBeats([{ id: 'p', beat: 'place', grade: 'perfect', complete: false }], { jobId: 'lai_cau' }).flags.includes('incomplete'));
  assert.ok(!qualityFromBeats([{ id: 'p', beat: 'place', grade: 'ok' }], { jobId: 'lai_cau' }).valid);
  assert.ok(!qualityFromBeats([{ id: 'p', beat: 'place', grade: 'perfect' }, { id: 'p', beat: 'lock', grade: 'perfect' }], { jobId: 'lai_cau' }).valid);
});
