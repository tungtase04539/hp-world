import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeShipShift, applyShipShiftAction, scoreShipShift, shipRolePlugin, shipStevedoreReplayTask, gradeShipSignal } from '../../js/shared/v2/jobs/port/ship_shift.js';
import { scoreStevedoreRole, stevedorePlugin } from '../../js/shared/v2/jobs/port/stevedore.js';
import { cranePlugin, scoreCraneRole } from '../../js/shared/v2/jobs/port/crane.js';
import { createCraneCueProvider, replayCraneTrack } from '../../js/shared/v2/jobs/port/crane_physics.js';
import { createRecorder, validatePortEvents } from '../../js/shared/v2/jobs/port/common.js';
import { replayPortTruck } from '../../js/shared/v2/jobs/port/truck_physics.js';
import { PORT_DESIGN } from '../../js/shared/v2/jobs/port/design.js';
import { loadTables, replayLog } from './harness.mjs';
const tables = loadTables(), fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/g3f_truck.json', import.meta.url)));
const started = (seed, ctx) => {
  const state = makeShipShift(seed, { ...ctx, tables });
  return applyShipShiftAction(state, { op: 'start', shiftId: state.shiftId, revision: 0, reqId: 'start' }, { accountId: ctx.members[0].accountId, nowMs: 0 }).state;
};
function record(task, raw) {
  const recorder = createRecorder({ task, ...(task.role === 'lai_cau' ? { cueProvider: createCraneCueProvider(task) } : {}) });
  for (const input of raw) assert.equal(recorder.record(input).ok, true, JSON.stringify(input)); return recorder.snapshot().events;
}
function play(initial, role, milestones, untilMs = 479999) {
  let state = initial, sequence = 0; const accountId = initial.members[0].accountId;
  const timeline = [...milestones.map(m => ({ ...m, role })), ...Array.from({ length: Math.floor(untilMs / 20000) }, (_, i) => ({ atMs: (i + 1) * 20000, poll: true })), { atMs: untilMs, poll: true }].sort((a, b) => a.atMs - b.atMs);
  for (const action of timeline) {
    const command = action.poll ? { op: 'state', shiftId: state.shiftId } : { op: 'action', shiftId: state.shiftId, revision: state.revision, round: state.round, reqId: `play_${++sequence}`, action };
    const response = applyShipShiftAction(state, command, { accountId, nowMs: action.atMs });
    assert.ok(response.state, JSON.stringify({ command, failure: response })); state = response.state;
  }
  return state;
}

test('G3f honest driver log matches a complete synchronized reducer handoff; ±500ms milestone bound is inclusive', () => {
  const initial = started(fixture.seed, fixture.ctx), task = initial.task.rounds[0], events = record(task.roleTasks.xe_tai, fixture.fixtures[0].raw);
  const replay = replayPortTruck(events, task.roleTasks.xe_tai), final = play(initial, 'xe_tai', replay.milestones);
  assert.ok(final.progress.every(c => c.stage === 'truck_left')); assert.equal(final.actions.filter(a => !a.npc).length, 4);
  const scored = scoreShipShift({ task: { ...task, actions: final.actions }, logsByRole: { xe_tai: events }, members: final.members });
  assert.equal(scored.valid, true, JSON.stringify(scored)); assert.equal(scored.roles.xe_tai.valid, true); assert.equal(scored.quality, 1.25);
  assert.equal(scored.roles.lai_cau.valid, false); assert.equal(scored.roles.ra_hieu.valid, false); assert.ok(scored.roles.xe_tai.verifiedMinutes < 8);
  const premature = structuredClone(events), depart = premature.find(e => e.payload.c === 'depart');
  depart.atMs = premature.find(e => e.payload.c === 'park').atMs + 1000; depart.reactionMs = depart.atMs;
  const escaped = scoreShipShift({ task: { ...task, actions: final.actions }, logsByRole: { xe_tai: premature }, members: final.members });
  assert.equal(escaped.roles.xe_tai.valid, false); assert.ok(escaped.roles.xe_tai.flags.includes('premature_depart'));
  for (const [delta, valid] of [[500, true], [500.001, false], [-500, true], [-500.001, false]]) {
    const actions = structuredClone(final.actions), parked = actions.find(a => a.kind === 'truck_parked' && !a.npc); parked.atMs += delta;
    const s = scoreShipShift({ task: { ...task, actions }, logsByRole: { xe_tai: events }, members: final.members });
    assert.equal(s.roles.xe_tai.valid, valid, JSON.stringify({ delta, s }));
  }
  const forged = structuredClone(task); forged.roleTasks.xe_tai.seed++;
  assert.equal(scoreShipShift({ task: forged, logsByRole: { xe_tai: events }, members: final.members }).flags[0], 'task_substitution');
});

test('G3f G3b private role replay and real G0 harness agree on honest perfect/average/sloppy controls', () => {
  const state = started(73, { shiftId: 'roles', standardMinutes: 8, members: [{ accountId: 'signal', role: 'ra_hieu', rank: 'hoc_viec' }] });
  for (const role of ['ra_hieu', 'chang_buoc']) for (const [level, target] of [['perfect', 1.25], ['average', 1], ['sloppy', .8]]) {
    const task = state.task.rounds[0].roleTasks[role], raw = [];
    if (role === 'ra_hieu') task.signals.forEach((op, i) => {
      const right = level === 'perfect' || level === 'average' && i % 2 === 0;
      const c = right ? op.kind : PORT_DESIGN.groupTasks.ca_tau.signals.set.find(k => k !== op.kind);
      raw.push({ atMs: op.cueAtMs + 750, kind: 'tap', payload: { c, id: op.id } });
    });
    else {
      let previous = 0;
      for (const op of task.corners) {
        let atMs = Math.max(op.cueAtMs + 331, previous + 197);
        if (level === 'average') { raw.push({ atMs, kind: 'tap', payload: { c: 'check', id: op.id } }); atMs += 197; }
        if (level === 'sloppy') for (let i = 0; i < 20; i++) { raw.push({ atMs, kind: 'tap', payload: { c: 'cancel', id: op.id } }); atMs += 197 + i % 3; }
        raw.push({ atMs, kind: 'tap', payload: { c: 'corner', id: op.id } }); previous = atMs;
      }
    }
    const events = record(task, raw), own = scoreStevedoreRole(events, shipStevedoreReplayTask(task)), via = replayLog(tables, shipRolePlugin(role), task, events);
    assert.equal(own.valid, true, role + '/' + level + ':' + JSON.stringify(own)); assert.equal(via.valid, true, JSON.stringify(via));
    assert.ok(Math.abs(own.quality - target) <= .03, `${role}/${level}/${own.quality}`); assert.ok(Math.abs(via.quality - own.quality) < 1e-12);
    assert.ok(stevedorePlugin.score(events, task).flags.includes('group_round_task'));
    const mandatory = events.findIndex(e => role === 'ra_hieu' || e.payload.c === 'corner');
    const missingOperation = events.filter((_, i) => i !== mandatory);
    for (const mutant of [missingOperation, [...events, { ...events.at(-1), atMs: events.at(-1).atMs + 211 }], events.map(e => ({ ...e, reactionMs: 119 })),
      events.map(e => ({ ...e, reactionMs: 120 })), events.map((e, i) => ({ ...e, atMs: (i + 1) * 1000, reactionMs: (i + 1) * 1000 }))]) assert.equal(replayLog(tables, shipRolePlugin(role), task, mutant).valid, false);
  }
  assert.ok(cranePlugin.score([], { kind: 'ca_tau_round' }).flags.includes('group_round_task'));
});

test('G3f UNLOAD adapter replays unchanged corner events through real G3b and G0 before crane lock', () => {
  const initial = started(73, { shiftId: 'unload', standardMinutes: 8, members: [{ accountId: 'lasher', role: 'chang_buoc', rank: 'hoc_viec' }] });
  const task = initial.task.rounds[0], roleTask = task.roleTasks.chang_buoc;
  const actions = task.npcScript.filter(a => a.kind === 'corner').map(({ kind, role, containerId, atMs, corner }) => ({ kind, role, containerId, atMs, corner }));
  const raw = actions.map(a => ({ atMs: a.atMs, kind: 'tap', payload: { c: 'corner', id: `${a.containerId}_pin_${a.corner}` } })), events = record(roleTask, raw);
  const final = play(initial, 'chang_buoc', actions);
  assert.ok(final.progress.every(p => p.stage === 'truck_left'));
  for (const c of task.containers) {
    const pin = final.actions.filter(a => a.containerId === c.id && a.kind === 'corner').at(-1), locked = final.actions.find(a => a.containerId === c.id && a.kind === 'crane_locked');
    assert.ok(pin.atMs < locked.atMs);
    assert.ok(pin.atMs < roleTask.craneTrack.milestones.find(op => op.containerId === c.id && op.kind === 'placed').atMs);
  }
  const unchanged = JSON.stringify({ events, track: roleTask.craneTrack });
  const upstream = scoreStevedoreRole(events, shipStevedoreReplayTask(roleTask)); assert.equal(upstream.valid, true, JSON.stringify(upstream));
  assert.equal(replayLog(tables, shipRolePlugin('chang_buoc'), roleTask, events).valid, true);
  const result = scoreShipShift({ task: { ...task, actions: final.actions }, logsByRole: { chang_buoc: events }, members: final.members });
  assert.equal(result.valid, true, JSON.stringify(result)); assert.equal(result.roles.chang_buoc.valid, true); assert.ok(result.roles.chang_buoc.verifiedMinutes > 0);
  assert.equal(JSON.stringify({ events, track: roleTask.craneTrack }), unchanged);
  const early = record(roleTask, raw.map((e, i) => i ? e : { ...e, atMs: roleTask.corners[0].cueAtMs - 131 }));
  assert.equal(replayLog(tables, shipRolePlugin('chang_buoc'), roleTask, early).valid, false);
  for (const key of ['corners', 'cues', 'basis']) {
    const forged = structuredClone(roleTask);
    if (key === 'basis') forged.basis.seed++;
    else forged[key][0].cueAtMs = -1;
    assert.equal(replayLog(tables, shipRolePlugin('chang_buoc'), forged, events).valid, false, key);
  }
});

function combinedShift(level = 'perfect') {
  const craneFixture = JSON.parse(fs.readFileSync(new URL('./fixtures/g3f_crane.json', import.meta.url)));
  const members = [
    { accountId: 'operator', role: 'lai_cau', rank: 'tho' }, { accountId: 'signaller', role: 'ra_hieu', rank: 'hoc_viec' },
    { accountId: 'lasher', role: 'chang_buoc', rank: 'hoc_viec' }, { accountId: 'driver', role: 'xe_tai', rank: 'tho_ca' }
  ];
  let state = started(craneFixture.seed, { shiftId: 'combined_' + level, standardMinutes: 8, roundCount: 1, members });
  const task = state.task.rounds[0], logsByRole = {};
  logsByRole.lai_cau = record(task.roleTasks.lai_cau, craneFixture.fixtures[0].raw);
  const crane = replayCraneTrack(logsByRole.lai_cau, task.roleTasks.lai_cau);
  // A newly authored truck course waits for the real crane, with the same drive spans.
  const truckRaw = fixture.fixtures[0].raw.map(e => {
    const next = structuredClone(e);
    if (e.atMs >= 70013 && e.atMs <= 75675) next.atMs += 20000;
    if (e.atMs >= 360117 && e.atMs <= 363791) next.atMs += 40000;
    if (e.payload.c === 'finish') next.payload.id = task.roleTasks.xe_tai.id;
    return next;
  });
  logsByRole.xe_tai = record(task.roleTasks.xe_tai, truckRaw);
  const truck = replayPortTruck(logsByRole.xe_tai, task.roleTasks.xe_tai);
  logsByRole.chang_buoc = record(task.roleTasks.chang_buoc, task.roleTasks.chang_buoc.corners.map((op, i) => ({
    atMs: (i < 4 ? 10000 : 250000) + (i % 4) * 397 + (i % 4) ** 2,
    kind: 'tap', payload: { c: 'corner', id: op.id }
  })));
  // Observe the hoist/trolley/lowering motions actually replayed from the human log.
  const times = [42000, 60000, 81000, 342000, 360000, 381000];
  logsByRole.ra_hieu = record(task.roleTasks.ra_hieu, task.roleTasks.ra_hieu.signals.map((op, i) => ({
    atMs: times[i], kind: 'tap', payload: { c: level === 'perfect' || level === 'average' && i < 3 ? op.kind : 'dung', id: op.id }
  })));
  const lashing = scoreStevedoreRole(logsByRole.chang_buoc, shipStevedoreReplayTask(task.roleTasks.chang_buoc));
  const signals = scoreStevedoreRole(logsByRole.ra_hieu, task.roleTasks.ra_hieu);
  const actions = [
    ...crane.milestones.filter(m => ['crane_locked', 'crane_lifted', 'crane_placed'].includes(m.kind)).map(({ kind, containerId, atMs }) => ({ kind, containerId, atMs, role: 'lai_cau' })),
    ...truck.milestones.map(({ kind, containerId, atMs }) => ({ kind, containerId, atMs, role: 'xe_tai' })),
    ...lashing.milestones.map(({ containerId, atMs, sequence }) => ({ kind: 'corner', containerId, atMs, corner: sequence, role: 'chang_buoc' })),
    ...signals.milestones.map((m, i) => ({ kind: 'signal', role: 'ra_hieu', containerId: m.containerId, atMs: m.atMs, signalId: m.id, signal: logsByRole.ra_hieu[i].payload.c }))
  ];
  const timeline = [...actions, ...Array.from({ length: 23 }, (_, i) => ({ atMs: (i + 1) * 20000, poll: true }))].sort((a, b) => a.atMs - b.atMs);
  let sequence = 0;
  for (const action of timeline) {
    const callers = action.poll ? members : members.filter(m => m.role === action.role);
    for (const m of callers) {
      const command = action.poll ? { op: 'state', shiftId: state.shiftId } : { op: 'action', shiftId: state.shiftId, round: 1, revision: state.revision, reqId: `combined_${++sequence}`, action };
      const next = applyShipShiftAction(state, command, { accountId: m.accountId, nowMs: action.atMs });
      assert.ok(next.state, JSON.stringify({ command, next })); state = next.state;
    }
  }
  return { state, task, logsByRole, crane, lashing, signals };
}

test('G3f honest four-human UNLOAD logs pass real G3b/G3c/G5b replays, G0 and complete the reducer', () => {
  const f = combinedShift(), before = JSON.stringify(f.logsByRole);
  assert.equal(f.lashing.valid, true); assert.equal(f.signals.valid, true); assert.equal(f.crane.valid, true);
  assert.deepEqual(f.task.roleTasks.chang_buoc.craneTrack, f.task.craneTrack);
  for (const role of Object.keys(f.logsByRole)) {
    const scored = replayLog(tables, shipRolePlugin(role), f.task.roleTasks[role], f.logsByRole[role]);
    assert.equal(scored.valid, true, role + ':' + JSON.stringify(scored));
    const m = f.state.members.find(m => m.role === role);
    const next = applyShipShiftAction(f.state, { op: 'submit', shiftId: f.state.shiftId, revision: f.state.revision, round: 1, reqId: 'submit_' + role, events: f.logsByRole[role] }, { accountId: m.accountId, nowMs: 479999 });
    assert.ok(next.state, JSON.stringify(next)); f.state = next.state;
  }
  assert.ok(f.state.progress.every(c => c.stage === 'truck_left'));
  const done = applyShipShiftAction(f.state, { op: 'finalize', shiftId: f.state.shiftId }, { authority: true, nowMs: 480000 });
  assert.equal(done.state.status, 'done'); assert.equal(done.state.roundResults.length, 1);
  const result = done.state.roundResults[0].result;
  assert.equal(result.valid, true, JSON.stringify(result));
  assert.ok(Object.values(result.roles).every(r => r.valid && r.verifiedMinutes > 0), JSON.stringify(result));
  assert.equal(JSON.stringify(f.logsByRole), before);
  const afterLock = structuredClone(f.state.actions), late = afterLock.find(a => a.kind === 'corner');
  late.atMs = afterLock.find(a => a.kind === 'crane_locked' && a.containerId === late.containerId).atMs + 1;
  const invalid = scoreShipShift({ task: { ...f.task, actions: afterLock }, logsByRole: f.logsByRole, members: f.state.members });
  assert.equal(invalid.valid, false); assert.ok(invalid.flags.includes('invalid_action_chain'));
  if (process.env.G3F_EVIDENCE) fs.writeFileSync(process.env.G3F_EVIDENCE + '/combined-unload.json', JSON.stringify({ actions: f.state.actions, logsByRole: f.logsByRole, result }, null, 2) + '\n');
});

test('G3f combined signaller/crane grading observes past motion: perfect/average/sloppy = 1.25/1.025/.8', () => {
  const rows = [];
  for (const [level, target] of [['perfect', 1.25], ['average', 1.025], ['sloppy', .8]]) {
    const f = combinedShift(level), result = scoreShipShift({ task: { ...f.task, actions: f.state.actions }, logsByRole: f.logsByRole, members: f.state.members });
    assert.equal(result.valid, true, JSON.stringify(result)); assert.ok(Object.values(result.roles).every(r => r.valid), JSON.stringify(result));
    assert.ok(Math.abs(result.roles.ra_hieu.quality - target) < 1e-10, JSON.stringify({ level, result }));
    assert.ok(Math.abs(result.roles.ra_hieu.quality - (level === 'average' ? 1 : target)) <= .03);
    const pairs = f.state.actions.filter(a => a.kind === 'signal').map(a => gradeShipSignal(f.crane.track, a));
    assert.equal(pairs.filter(p => p.correct).length, level === 'perfect' ? 6 : level === 'average' ? 3 : 0);
    assert.ok(pairs.filter(p => p.correct).every(p => p.followed));
    assert.equal(result.roles.lai_cau.quality, 1.25);
    if (level === 'perfect') {
      const ignoredLogs = structuredClone(f.logsByRole);
      // The second lowering signal arrives after touchdown, while the previous
      // 1.5 s still contain descent. No further lowering follows.
      const raw = ignoredLogs.ra_hieu.map((e, i) => ({ atMs: i === 5 ? 386000 : e.atMs, kind: e.kind, payload: e.payload }));
      ignoredLogs.ra_hieu = record(f.task.roleTasks.ra_hieu, raw);
      const actions = structuredClone(f.state.actions), ignored = actions.filter(a => a.kind === 'signal')[5];
      ignored.atMs = 386000;
      actions.sort((a, b) => a.atMs - b.atMs);
      const pair = gradeShipSignal(f.crane.track, ignored);
      assert.equal(pair.correct, true); assert.equal(pair.followed, false);
      const scored = scoreShipShift({ task: { ...f.task, actions }, logsByRole: ignoredLogs, members: f.state.members });
      assert.equal(scored.roles.ra_hieu.valid, true, JSON.stringify(scored)); assert.equal(scored.roles.ra_hieu.quality, 1.25);
      assert.equal(scored.roles.lai_cau.valid, true); assert.ok(scored.roles.lai_cau.quality < result.roles.lai_cau.quality);
      rows.push({ level: 'correct-but-ignored', pair, result: scored });
    }
    rows.push({ level, pairs, result, g3b: f.signals });
  }
  if (process.env.G3F_EVIDENCE) fs.writeFileSync(process.env.G3F_EVIDENCE + '/combined-signals.json', JSON.stringify(rows, null, 2) + '\n');
});

test('G3f full 8-minute G3c role controls calibrate perfect/average/sloppy through actual replay and G0', () => {
  const f = JSON.parse(fs.readFileSync(new URL('./fixtures/g3f_crane.json', import.meta.url))), initial = started(f.seed, f.ctx), task = initial.task.rounds[0];
  for (const fixture of f.fixtures) {
    const events = record(task.roleTasks.lai_cau, fixture.raw), own = scoreCraneRole(events, task.roleTasks.lai_cau), via = replayLog(tables, shipRolePlugin('lai_cau'), task.roleTasks.lai_cau, events);
    assert.equal(own.valid, true, JSON.stringify(own)); assert.equal(via.valid, true, JSON.stringify(via));
    assert.ok(Math.abs(own.quality - fixture.expected) <= .03, fixture.name + ':' + own.quality); assert.equal(via.quality, own.quality);
    assert.equal(events.at(-1).atMs, 479999); assert.ok(events.length <= 2000);
    const replay = replayCraneTrack(events, task.roleTasks.lai_cau, { track: false });
    assert.ok(Number.isFinite(replay.state.peakSway)); assert.ok(replay.state.peakSway < Math.PI / 2);
    if (fixture.name === 'perfect') {
      for (const fps of [20, 30]) assert.deepEqual(replayCraneTrack(events, task.roleTasks.lai_cau, { fps, track: false }).state, replay.state);
      const milestones = replay.milestones.filter(m => ['crane_locked', 'crane_lifted', 'crane_placed'].includes(m.kind)).map(({ kind, containerId, atMs }) => ({ kind, containerId, atMs }));
      const final = play(initial, 'lai_cau', milestones), score = scoreShipShift({ task: { ...task, actions: final.actions }, logsByRole: { lai_cau: events }, members: final.members });
      assert.equal(score.roles.lai_cau.valid, true, JSON.stringify(score));
    }
    for (const number of [NaN, Infinity]) assert.notEqual(replayLog(tables, shipRolePlugin('lai_cau'), task.roleTasks.lai_cau, events.map((e, i) => i ? e : { ...e, atMs: number })).valid, true);
    assert.equal(replayLog(tables, shipRolePlugin('lai_cau'), task.roleTasks.lai_cau, events.filter(e => !(e.kind === 'tap' && e.payload.c === 'lock'))).valid, false);
    assert.ok(cranePlugin.score(events, task.roleTasks.lai_cau).flags.includes('group_round_task'));
  }
});

test('G3f signaller action must match the recorded control; planned anticipation also faces the actual motion window', () => {
  const initial = started(73, { shiftId: 'signals', members: [{ accountId: 'signaller', role: 'ra_hieu', rank: 'hoc_viec' }] });
  const task = initial.task.rounds[0], own = task.roleTasks.ra_hieu;
  const raw = own.signals.map(s => ({ atMs: s.cueAtMs + 750, kind: 'tap', payload: { c: s.kind, id: s.id } })), events = record(own, raw);
  const actions = own.signals.map((s, i) => ({ kind: 'signal', containerId: s.containerId, atMs: raw[i].atMs, signal: s.kind, signalId: s.id }));
  const final = play(initial, 'ra_hieu', actions, 359999), score = scoreShipShift({ task: { ...task, actions: final.actions }, logsByRole: { ra_hieu: events }, members: final.members });
  assert.equal(score.roles.ra_hieu.valid, true, JSON.stringify(score));
  assert.equal(scoreStevedoreRole(events, own).quality, 1.25);
  // The G3b anticipation cue is before movement. The required G3f past-motion
  // comparison grades that actual pair independently; preserve this limitation.
  assert.ok(score.roles.ra_hieu.quality < 1.25);
  const forgedActions = structuredClone(final.actions), first = forgedActions.find(a => !a.npc);
  first.signal = PORT_DESIGN.groupTasks.ca_tau.signals.set.find(s => s !== first.signal);
  const forged = scoreShipShift({ task: { ...task, actions: forgedActions }, logsByRole: { ra_hieu: events }, members: final.members });
  assert.equal(forged.roles.ra_hieu.valid, false); assert.ok(forged.roles.ra_hieu.flags.includes('milestone_mismatch'));
});

test('G3f reserved releases survive the 1800/2000-event cap; complete wire body counts UTF-8 metadata', () => {
  const s = started(73, { shiftId: 'budget', standardMinutes: 8, members: [{ accountId: 'driver', role: 'xe_tai', rank: 'tho_ca' }] }), task = s.task.rounds[0].roleTasks.xe_tai;
  const submit = { shiftId: 'đ'.repeat(160), round: 1, revision: 1234, reqId: 'ộ'.repeat(160) }, recorder = createRecorder({ task, submit });
  let atMs = 200;
  for (let i = 0; i < 1999; i++) {
    const r = recorder.record({ atMs, kind: 'ax', payload: { c: 'steer', v: i % 2 ? -.25 : .25 } }); assert.equal(r.ok, true, i + ':' + r.code); atMs += i >= 1799 ? 401 : 151;
  }
  const overflow = recorder.record({ atMs, kind: 'ax', payload: { c: 'steer', v: -.75 } }); assert.equal(overflow.code, 'overflow');
  const release = recorder.releaseAll(atMs + 1); assert.equal(release.events.length, 1); assert.equal(recorder.snapshot().events.length, 2000); assert.equal(recorder.snapshot().held.length, 0);
  assert.equal(recorder.body().ok, false); assert.equal(recorder.snapshot().incomplete, true);
  const expectedBytes = new TextEncoder().encode(JSON.stringify({ ...submit, events: recorder.snapshot().events })).length;
  assert.equal(recorder.snapshot().bytes, expectedBytes); assert.ok(expectedBytes <= 262144);
  assert.equal(validatePortEvents([...recorder.snapshot().events, recorder.snapshot().events.at(-1)], task).valid, false);
  const huge = { ...submit, shiftId: 'x'.repeat(262144) };
  assert.throws(() => createRecorder({ task, submit: huge }), /submit_budget/);
});

test('G3f enforces the 256KiB complete HTTP body before event validation, at the exact boundary', () => {
  const state = started(73, { shiftId: 'body', members: [{ accountId: 'driver', role: 'xe_tai', rank: 'tho_ca' }] });
  const body = { shiftId: state.shiftId, round: 1, revision: state.revision, reqId: 'ộ'.repeat(160), events: [{ atMs: 200, reactionMs: 200, kind: 'tap', payload: { c: 'park', id: '' } }] };
  const baseBytes = new TextEncoder().encode(JSON.stringify(body)).length;
  body.events[0].payload.id = 'x'.repeat(262144 - baseBytes);
  assert.equal(new TextEncoder().encode(JSON.stringify(body)).length, 262144);
  const exact = applyShipShiftAction(state, { op: 'submit', ...body }, { accountId: 'driver', nowMs: 200 });
  assert.equal(exact.ok, false); assert.notEqual(exact.code, 'payload_too_large');
  body.events[0].payload.id += 'x';
  assert.equal(applyShipShiftAction(state, { op: 'submit', ...body }, { accountId: 'driver', nowMs: 200 }).code, 'payload_too_large');
  assert.equal(state.revision, 1); assert.deepEqual(state.logsByRole, {});
});
