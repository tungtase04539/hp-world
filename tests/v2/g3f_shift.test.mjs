import test from 'node:test';
import assert from 'node:assert/strict';
import { makeShipShift, applyShipShiftAction, publicShipState, scoreShipShift, gradeShipSignal, SHIP_ROLES } from '../../js/shared/v2/jobs/port/ship_shift.js';
import { loadTables } from './harness.mjs';
const tables = loadTables();
const ctx = { tables, nowMs: 0, shiftId: 'call_1', members: [{ accountId: 'one', role: 'ra_hieu', rank: 'hoc_viec' }] };
const create = (extra = {}) => makeShipShift(73, { ...ctx, ...extra });
const command = (state, op, extra = {}) => ({ op, shiftId: state.shiftId, revision: state.revision, reqId: `r_${state.revision}_${op}`, ...extra });
const run = (state, op, extra = {}, nowMs = 0, accountId = 'one') => applyShipShiftAction(state, command(state, op, extra), { nowMs, accountId });

test('G3f deterministic immutable six × two versioned rounds, task/rank gating and NPC fill 1–4', () => {
  for (const seed of [73, 'tàu 73']) {
    const a = makeShipShift(seed, ctx), b = makeShipShift(seed, ctx);
    assert.deepEqual(a, b); assert.equal(a.kind, 'ca_tau', JSON.stringify(a)); assert.ok(Object.isFrozen(a.task.rounds[0].roleTasks));
    assert.equal(a.task.roundCount, 6); assert.equal(a.task.totalContainers, 12);
    for (const r of a.task.rounds) { assert.equal(r.durationMs, 360000); assert.equal(r.containers.length, 2); assert.equal(Object.keys(r.roleTasks).length, 4); }
  }
  assert.notDeepEqual(makeShipShift(73, ctx), makeShipShift('73', ctx));
  for (let n = 1; n <= 4; n++) {
    const members = SHIP_ROLES.slice(0, n).map((role, i) => ({ accountId: `p${i}`, role, rank: role === 'xe_tai' ? 'tho_ca' : role === 'lai_cau' ? 'tho' : 'hoc_viec' }));
    const s = create({ members }); const p = publicShipState(s, 'p0');
    assert.equal(p.members.filter(m => !m.npc).length, n); assert.equal(p.members.filter(m => m.npc).length, 4 - n);
  }
  assert.equal(create({ members: [{ accountId: 'one', role: 'xe_tai', rank: 'tho' }] }).code, 'ineligible_role');
  assert.equal(create({ members: [{ accountId: 'one', role: 'lai_cau', rank: 'hoc_viec' }] }).code, 'ineligible_role');
});

test('G3f reducer identity, revision, exact keys, receipt replay before stale/terminal and conflict', () => {
  const s = create(), start = command(s, 'start');
  assert.equal(applyShipShiftAction(s, start, { accountId: 'foreign', nowMs: 0 }).code, 'not_found');
  assert.equal(run(s, 'start', { unknown: true }).code, 'bad_request');
  const a = applyShipShiftAction(s, start, { accountId: 'one', nowMs: 0 }); assert.equal(a.state.status, 'running');
  const again = applyShipShiftAction(a.state, start, { accountId: 'one', nowMs: 0 }); assert.equal(again.replay, true); assert.deepEqual(again.state, a.state);
  assert.equal(applyShipShiftAction(a.state, { ...start, revision: 9 }, { accountId: 'one', nowMs: 0 }).code, 'idempotency_conflict');
  assert.equal(run(a.state, 'cancel', { revision: 0 }).code, 'stale_revision');
  const done = run(a.state, 'cancel').state;
  assert.equal(applyShipShiftAction(done, start, { accountId: 'one', nowMs: 0 }).replay, true);
  assert.equal(done.status, 'cancelled');
  assert.equal(publicShipState(done, 'one').task, null);
});

test('G3f lazy NPCs deterministic across instances, on reads and transitions; no human log fabrication', () => {
  const started = run(create(), 'start').state;
  const read = (s, t) => applyShipShiftAction(s, { op: 'state', shiftId: s.shiftId }, { accountId: 'one', nowMs: t });
  const a = read(started, 59000), b = read(structuredClone(started), 59000);
  assert.deepEqual(a, b); assert.ok(a.state.actions.some(a => a.npc)); assert.deepEqual(a.state.logsByRole, {});
  assert.equal(a.state.progress[0].corner, 4); assert.ok(['crane_lifted', 'crane_placed'].includes(a.state.progress[0].stage));
  let frequentlyRead = started;
  for (const time of [10000, 20000, 30000, 40000, 50000, 59000]) frequentlyRead = read(frequentlyRead, time).state;
  assert.deepEqual(frequentlyRead.actions, a.state.actions); assert.deepEqual(frequentlyRead.progress, a.state.progress);
  assert.equal(publicShipState(a.state, 'foreign').code, 'not_found');
  const p = publicShipState(a.state, 'one');
  assert.equal('receipts' in p, false); assert.equal('seed' in p, false); assert.equal('deviceId' in p.members[0], false); assert.equal('roleTasks' in p, false);
});

test('G3f wrong role/round/container, future action, illegal pins, premature depart and leave', () => {
  const members = [{ accountId: 'one', role: 'xe_tai', rank: 'tho_ca' }, { accountId: 'two', role: 'chang_buoc', rank: 'hoc_viec' }];
  let s = run(create({ members }), 'start').state;
  const action = { kind: 'truck_parked', role: 'xe_tai', containerId: 'r1_c1', atMs: 1000 };
  assert.equal(run(s, 'action', { round: 2, action }, 1000).code, 'wrong_round');
  assert.equal(run(s, 'action', { round: 1, action: { ...action, role: 'lai_cau' } }, 1000).code, 'wrong_role');
  assert.equal(run(s, 'action', { round: 1, action: { ...action, containerId: 'other' } }, 1000).code, 'wrong_container');
  assert.equal(run(s, 'action', { round: 1, action: { ...action, atMs: 3001 } }, 1000).code, 'future_action');
  s = run(s, 'action', { round: 1, action }, 1000).state;
  assert.equal(run(s, 'action', { round: 1, action: { kind: 'truck_left', role: 'xe_tai', containerId: 'r1_c1', atMs: 1100 } }, 1100).code, 'milestone_order');
  const pin = { kind: 'corner', role: 'chang_buoc', containerId: 'r1_c1', atMs: 1200, corner: 2 };
  assert.equal(run(s, 'action', { round: 1, action: pin }, 1200, 'two').code, 'corner_order');
  const leave = run(s, 'leave', {}, 1300); assert.equal(leave.state.members[0].withdrawn, true); assert.deepEqual(leave.state.logsByRole, {});
});

test('G3f six deadlines and event budgets reset; terminal receipts survive later rounds', () => {
  let s = run(create(), 'start').state; const original = command(create(), 'start');
  for (let round = 1; round <= 6; round++) {
    assert.equal(s.round, round); assert.deepEqual(s.logsByRole, {}); assert.equal(s.deadlineMs - s.playUntilMs, 240000);
    const next = applyShipShiftAction(s, { op: 'finalize', shiftId: s.shiftId }, { authority: true, nowMs: s.deadlineMs });
    assert.ok(next.state, JSON.stringify(next)); s = next.state;
    assert.equal(s.roundResults.length, round);
    if (round < 6) { assert.equal(s.actions.length, 0); assert.deepEqual(s.lastAtByRole, {}); }
  }
  assert.equal(s.status, 'done');
  assert.equal(applyShipShiftAction(s, original, { accountId: 'one', nowMs: s.deadlineMs }).replay, true);
  assert.ok(s.roundResults.every(r => Number.isFinite(r.result.quality)));
});

test('G3f signal pair uses inclusive 1500ms lookback and 2000ms follow endpoints', () => {
  const p = (atMs, x, y = 0) => ({ atMs, x, y, z: 0 });
  const track = [p(0, 0), p(1500, 1), p(2000, 1), p(3500, 1), p(4000, 2)];
  const correct = gradeShipSignal(track, { atMs: 2000, signal: 'sang_phai' });
  assert.equal(correct.correct, true); assert.equal(correct.followed, true); assert.equal(correct.crane, 1.25);
  const ignored = gradeShipSignal(track.slice(0, -1).concat(p(4000, 1)), { atMs: 2000, signal: 'sang_phai' });
  assert.equal(ignored.signaller, 1.25); assert.equal(ignored.crane, .8);
  const wrong = gradeShipSignal(track, { atMs: 2000, signal: 'ha' });
  assert.equal(wrong.signaller, .8); assert.equal(wrong.crane, null);
  assert.equal(gradeShipSignal([p(0, 0), p(5000, 0)], { atMs: 2000, signal: 'dung' }).crane, 1.25);
  assert.equal(scoreShipShift({ task: {} }).valid, false);
});

test('G3f a late poll cannot erase the >60s NPC takeover, foreign reads leave presence untouched', () => {
  const s = run(create(), 'start').state;
  const read = { op: 'state', shiftId: s.shiftId };
  assert.equal(applyShipShiftAction(s, read, { accountId: 'foreign', nowMs: 60001 }).code, 'not_found');
  assert.equal(s.members[0].lastSeenMs, 0);
  const taken = applyShipShiftAction(s, read, { accountId: 'one', nowMs: 60001 }).state;
  assert.equal(taken.members[0].takenOver, true); assert.equal(publicShipState(taken, 'one').task, null);
  const polled = applyShipShiftAction(taken, read, { accountId: 'one', nowMs: 61000 }).state;
  assert.equal(polled.members[0].takenOver, true); assert.deepEqual(polled.logsByRole, {});
  let current = polled;
  for (let nowMs = 80000; nowMs <= 360000; nowMs += 20000) current = applyShipShiftAction(current, read, { accountId: 'one', nowMs }).state;
  assert.equal(current.round, 2); assert.equal(current.members[0].takenOver, true);
  assert.equal(publicShipState(current, 'one').task, null);
});
