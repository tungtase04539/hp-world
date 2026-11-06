import test from 'node:test';
import assert from 'node:assert/strict';
import { makeShipShift } from '../../js/shared/v2/jobs/port/ship_shift.js';
import { createPortTruckState, createPortTruckReplay, applyPortTruckEvent, stepPortTruck, replayPortTruck } from '../../js/shared/v2/jobs/port/truck_physics.js';
import { stepTractorTrailer } from '../../js/shared/v2/jobs/transport/trailer.js';
import { createRecorder } from '../../js/shared/v2/jobs/port/common.js';
import { loadTables } from './harness.mjs';
const tables = loadTables();
const state = makeShipShift(3, { tables, members: [{ accountId: 'driver', role: 'xe_tai', rank: 'tho_ca' }] });
const task = state.task.rounds[0].roleTasks.xe_tai;

test('G3f forward adapter uses actual G5b integration and exact D7 hitch', () => {
  const s = createPortTruckState(task), result = stepPortTruck(s, { drive: .25, steer: .25 }, 1 / 120, task);
  const expected = stepTractorTrailer(s, { speed: task.handling.maxSpeedMs * .25, turn: .25 }, 1 / 120);
  assert.deepEqual(result.tractor, expected.tractor); assert.deepEqual(result.trailer, expected.trailer);
  assert.equal(stepPortTruck(s, { drive: -.25 }, 1 / 120, task).code, 'forward_only');
  for (const dt of [0, -1, NaN, Infinity]) assert.deepEqual(stepPortTruck(s, {}, dt, task), s);
  assert.equal(result.trailer.z - result.tractor.z < 0, true);
});

test('G3f G5b adapter recorded stream is identical at 20/30/60fps, stall retains inputs', () => {
  const rec = createRecorder({ task });
  for (const raw of [{ atMs: 147, kind: 'ax', payload: { c: 'drive', v: .25 } }, { atMs: 1131, kind: 'ax', payload: { c: 'steer', v: .25 } },
    { atMs: 2393, kind: 'ax', payload: { c: 'steer', v: 0 } }, { atMs: 3017, kind: 'ax', payload: { c: 'drive', v: 0 } }]) assert.equal(rec.record(raw).ok, true);
  const events = rec.snapshot().events, states = [];
  for (const fps of [20, 30, 60]) {
    const driver = createPortTruckReplay(task); driver.enqueue(events);
    for (let ms = 1000 / fps; ms < 5000; ms += 1000 / fps) driver.drainTo(ms);
    let s = driver.drainTo(5000); while (!s.caughtUp) s = driver.advance(0); states.push(s.state);
  }
  assert.deepEqual(states[0], states[1]); assert.deepEqual(states[0], states[2]);
  const stalled = createPortTruckReplay(task); let s = stalled.drainTo(5000, events); while (!s.caughtUp) s = stalled.advance(0);
  assert.deepEqual(s.state, states[0]);
  assert.equal(replayPortTruck(events, task).valid, false);
});

test('G3f actual G5b trailer pose grading preserves the inclusive D5 bay offset and yaw limits', () => {
  const bay = task.containerSlots[0];
  for (const [offsetM, yawDeg, grade] of [[.25, 3, 'perfect'], [.250001, 3, 'good'], [.6, 8, 'good'], [.600001, 8, 'miss'], [.25, 3.00001, 'good'], [.6, 8.00001, 'miss']]) {
    const initial = createPortTruckState(task), state = { ...initial, trailer: { ...initial.trailer, x: bay.bay.x + offsetM, z: bay.bay.z, heading: yawDeg * Math.PI / 180 } };
    const parked = applyPortTruckEvent(state, { atMs: 331, kind: 'tap', payload: { c: 'park', id: bay.id } }, task);
    assert.equal(parked.phase, 'waiting'); assert.equal(parked.beats[0].grade, grade, JSON.stringify({ offsetM, yawDeg, beat: parked.beats[0] }));
  }
});

test('G3f full 8-minute honest perfect/average/sloppy driver logs pass private replay AND G0 harness', async () => {
  const fs = await import('node:fs');
  const { replayLog } = await import('./harness.mjs');
  const { shipRolePlugin } = await import('../../js/shared/v2/jobs/port/ship_shift.js');
  const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/g3f_truck.json', import.meta.url)));
  const scenario = makeShipShift(fixture.seed, { ...fixture.ctx, tables }), t = scenario.task.rounds[0].roleTasks.xe_tai;
  for (const f of fixture.fixtures) {
    const recorder = createRecorder({ task: t, submit: { shiftId: scenario.shiftId, round: 1, revision: 1, reqId: 'honest_8m' } });
    for (const raw of f.raw) assert.equal(recorder.record(raw).ok, true);
    const events = recorder.snapshot().events, own = replayPortTruck(events, t), via = replayLog(tables, shipRolePlugin('xe_tai'), t, events);
    assert.equal(own.valid, true, JSON.stringify(own.flags)); assert.equal(via.valid, true, JSON.stringify(via.flags));
    assert.ok(Math.abs(own.quality - f.expected) <= .03); assert.equal(via.quality, own.quality);
    assert.equal(events.at(-1).atMs, 479999); assert.ok(events.length <= 2000); assert.equal(recorder.body().ok, true);
    for (const fps of [20, 30]) assert.deepEqual(replayPortTruck(events, t, { fps }).state, own.state);
    for (const mutant of [events.map(e => ({ ...e, reactionMs: 119 })), events.map(e => ({ ...e, reactionMs: 120 })),
      events.map((e, i) => ({ ...e, atMs: (i + 1) * 1000, reactionMs: (i + 1) * 1000 })), events.slice(0, -1),
      [...events, { ...events.at(-1), atMs: 480001 }], events.map((e, i) => i === 2 ? { ...e, payload: { ...e.payload, success: true } } : e)]) {
      assert.equal(replayLog(tables, shipRolePlugin('xe_tai'), t, mutant).valid, false);
    }
  }
});
