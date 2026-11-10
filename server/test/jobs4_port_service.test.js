import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createPortShips, register, finalizeDue } from '../src/game/jobs4/port.js';
import { createJobs4 } from '../src/game/jobs4/index.js';
import { createV2Bus } from '../src/game/v2/bus.js';
import { validateBusEvent } from '../../js/shared/v2/bus_events.js';
import { V2_CLOCK_EPOCH_MS, realMsUntilGameHour } from '../../js/shared/v2/clock.js';
import { loadTables, replayLog } from '../../tests/v2/harness.mjs';
import { stevedorePlugin, scoreStevedoreRole } from '../../js/shared/v2/jobs/port/stevedore.js';
import { shipStevedoreReplayTask, shipRolePlugin, gradeShipSignal } from '../../js/shared/v2/jobs/port/ship_shift.js';
import { cranePlugin } from '../../js/shared/v2/jobs/port/crane.js';
import { createRecorder } from '../../js/shared/v2/jobs/port/common.js';
import { settle } from '../../js/shared/v2/jobs/host.js';
import { jobRankState } from '../../js/shared/v2/jobs/rank.js';
import { jobXp } from '../../js/shared/v2/econ.js';
import { shiftModifiers, shiftWindowOpen } from '../../js/shared/v2/jobs/rank.js';
import { gameTime, vnDay, GAME_DAY_S } from '../../js/shared/v2/clock.js';
import { createRouter } from '../src/http/router.js';
import { register as registerJobs4 } from '../src/api/jobs4.js';
import { replayPortTruck } from '../../js/shared/v2/jobs/port/truck_physics.js';
import { planShipSettlement } from '../../js/shared/v2/jobs/port/ship_settle.js';
import { expireTasks } from '../src/game/jobs4/task.js';
import { createCraneCueProvider, replayCraneTrack } from '../../js/shared/v2/jobs/port/crane_physics.js';

const tables = loadTables(), roles = ['ra_hieu','chang_buoc','lai_cau','xe_tai'];
let db, migration;
before(async () => { db = await createDb({ driver: 'pglite', pgliteDir: 'memory' }); migration = await migrate(db); });
after(async () => { await db?.close(); });

async function fixture(count = 2, extra = {}) {
  // A complete round must stay in the VN day containing its seeded history.
  let at = Math.ceil(V2_CLOCK_EPOCH_MS + realMsUntilGameHour(V2_CLOCK_EPOCH_MS, 8));
  const ids = [], contexts = new Map(), sessions = new Map(), devices = new Map(), played = new Map();
  for (let i = 0; i < count; i++) {
    const id = (await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id", [new Date(at - 7 * 86400000)])).id;
    ids.push(id); contexts.set(id, { canPlay: true, dailyLimitReached: false, age: '18+', jobIdleMs: 0, weather: 'clear' });
    sessions.set(id, { channel: 2, entity: { x: 0, z: 0 } }); devices.set(id, 'device:' + id); played.set(id, 0);
    for (const job of ['lai_cau','xe_tai']) await db.query('INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,$2,$3,6)', [id, job, job === 'lai_cau' ? 800 : 3500]);
  }
  const party = (await db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id', [ids[0]])).id;
  for (const id of ids) await db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)', [id, party]);
  const bus = createV2Bus(), events = []; bus.on('v2.shift.done', p => { assert.equal(validateBusEvent('v2.shift.done', p), true); events.push(p); });
  const options = { db, tables, now: () => at, bus, authority: { context: id => contexts.get(id), sessionOf: id => sessions.get(id), deviceIdOf: id => devices.get(id) }, playtime: { usedTodayS: id => played.get(id) }, ...extra };
  const port = createPortShips(options);
  let state, request = 0;
  const create = async (role = roles[0], reqId = 'create') => { const r = await port.create(ids[0], { role, reqId }); state = r.state; return r; };
  const call = async (op, i = 0, fields = {}, service = port) => {
    const r = await service[op](ids[i], { shiftId: state.shiftId, ...(op === 'state' ? {} : { revision: state.revision, reqId: 'req:' + ++request }), ...fields });
    state = r.state; return r;
  };
  const join = async (i, role = roles[i]) => call('join', i, { role });
  const start = () => call('start');
  const setup = async () => { await create(); for (let i = 1; i < count; i++) await join(i); await start(); return state; };
  return { ids, contexts, sessions, devices, played, options, port, bus, events, party, create, call, join, start, setup, get state() { return state; }, advance: ms => at += ms, now: () => at };
}
const denied = (work, status) => assert.rejects(work, e => e.status === status);

function stevedoreTrace(task, raw) {
  const recorder = createRecorder({ task });
  for (const input of raw) assert.equal(recorder.record(input).ok, true, JSON.stringify(input));
  const events = recorder.snapshot().events, projected = shipStevedoreReplayTask(task);
  assert.notEqual(projected.ok, false, JSON.stringify(projected));
  const replay = scoreStevedoreRole(events, projected), scored = replayLog(tables, shipRolePlugin(task.role), task, events);
  assert.equal(replay.valid, true, JSON.stringify(replay));
  assert.equal(scored.valid, true, JSON.stringify(scored));
  const actions = replay.milestones.map((m, i) => task.role === 'chang_buoc'
    ? { kind: 'corner', role: task.role, containerId: m.containerId, atMs: m.atMs, corner: m.sequence }
    : { kind: 'signal', role: task.role, containerId: m.containerId, atMs: m.atMs, signal: events[i].payload.c, signalId: m.id });
  return { events, actions, replay };
}

// The NPC crane's actual locked/lifted/placed course, rather than G3b's
// predictive trolley/lowering cues. G3fFU grades a signal against past motion.
function npcMotionTrack(roundTask, actions = roundTask.npcScript) {
  return actions.filter(a => ['crane_locked','crane_lifted','crane_placed'].includes(a.kind)).map(a => {
    const scripted = roundTask.npcScript.find(s => s.kind === a.kind && s.containerId === a.containerId);
    const point = roundTask.craneTrack.track.find(p => p.atMs === scripted.atMs);
    assert.ok(point, 'NPC milestone has a physical track point');
    return { ...point, atMs: a.atMs };
  });
}
function signallerTrace(task, track, observedSignals = true) {
  return stevedoreTrace(task, task.signals.map(cue => {
    const atMs = cue.cueAtMs + 750, observed = gradeShipSignal(track, { atMs, signal: cue.kind });
    assert.notEqual(observed.ok, false, JSON.stringify(observed));
    return { atMs, kind: 'tap', payload: { c: observedSignals ? observed.expected : cue.kind, id: cue.id } };
  }));
}

// Real recorder + G3b/G0 replay for either bốc xếp role, followed by the live
// service's actions/submit. Keep every remaining real caller present.
async function stevedoreRound(f, { withdraw = true, submit = true, service = f.port, observedSignals = true } = {}) {
  if (withdraw) { await f.call('leave', 1); await f.call('state'); }
  const task = f.state.task, startAt = f.state.deadlines.roundStartedAtMs;
  const stored = (await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1', [f.state.shiftId])).state;
  const canonicalTask = JSON.parse(stored.port.taskJson), roundTask = canonicalTask.rounds[task.round - 1];
  assert.deepEqual(stored.task, canonicalTask, 'JSONB and taskJson preserve the same task data');
  assert.deepEqual(task, roundTask.roleTasks[task.role], 'public role task preserves projected cues/corners');
  const traces = {
    ra_hieu: signallerTrace(roundTask.roleTasks.ra_hieu, npcMotionTrack(roundTask), observedSignals),
    chang_buoc: stevedoreTrace(roundTask.roleTasks.chang_buoc, roundTask.npcScript.filter(a => a.kind === 'corner')
      .map(a => ({ atMs: a.atMs, kind: 'tap', payload: { c: 'corner', id: `${a.containerId}_pin_${a.corner}` } })))
  };
  const callers = withdraw ? [0] : [0, 1];
  const timeline = callers.flatMap(caller => {
    const role = stored.members.find(m => m.accountId === f.ids[caller]).role;
    return traces[role].actions.map(action => ({ caller, action }));
  }).sort((a, b) => a.action.atMs - b.action.atMs);
  for (const { caller, action } of timeline) {
    const target = startAt + action.atMs;
    while (target - f.now() > 25000) {
      f.advance(25000);
      for (const i of callers) await f.call('state', i, {}, service);
    }
    f.advance(target - f.now());
    await f.call('action', caller, { round: task.round, action }, service);
  }
  // Let the physical NPC handoffs complete before either role submits. Truncating
  // the crane course at the last signal would change its observed motion grade.
  const end = startAt + roundTask.durationMs;
  while (end - f.now() > 25000) {
    f.advance(25000);
    for (const i of callers) await f.call('state', i, {}, service);
  }
  f.advance(end - f.now());
  for (const i of callers) await f.call('state', i, {}, service);
  const events = traces[task.role].events;
  const body = { shiftId: f.state.shiftId, round: task.round, revision: f.state.revision, reqId: 'submit:' + task.round, events };
  if (submit) await service.submit(f.ids[0], body);
  return { task, events, body, startAt, roundTask, traces };
}

test('G3g fresh migration and rerun no-op', async () => {
  assert.ok(migration.applied.includes('238_jobs4_port.sql'));
  assert.deepEqual((await migrate(db)).applied, []);
  const constraints = (await db.query("SELECT confdeltype FROM pg_constraint WHERE conrelid IN ('v2_jobs4_mixed_shift'::regclass,'v2_jobs4_mixed_member'::regclass) AND contype='f'")).rows;
  assert.equal(constraints.length, 3); assert.ok(constraints.every(r => r.confdeltype === 'c'));
});

test('G3g create retry survives a lost response; conflict and stale revisions do not mutate', async () => {
  const f = await fixture(), first = await f.create(), replay = await f.create();
  assert.equal(replay.replay, true); assert.equal(replay.state.shiftId, first.state.shiftId);
  await denied(f.port.create(f.ids[0], { role: 'chang_buoc', reqId: 'create' }), 409);
  const before = await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1', [f.state.shiftId]);
  await denied(f.port.join(f.ids[1], { shiftId: f.state.shiftId, role: roles[1], revision: 999, reqId: 'stale' }), 409);
  assert.deepEqual(await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1', [f.state.shiftId]), before);
});

test('G3g online start requires 2–4 real roles and fills only missing roles with NPCs', async () => {
  for (const count of [1,2,3,4]) {
    const f = await fixture(count); await f.create(); for (let i = 1; i < count; i++) await f.join(i);
    if (count === 1) { await denied(f.start(), 403); continue; }
    await f.start(); assert.equal(f.state.round, 1); assert.equal(f.state.members.filter(m => !m.npc).length, count);
    assert.equal(f.state.members.filter(m => m.npc).length, 4 - count);
    const tasks = (await db.query("SELECT * FROM v2_jobs4_task WHERE account_id=ANY($1::uuid[]) AND status='accepted'", [f.ids])).rows;
    assert.equal(tasks.length, count); assert.ok(tasks.every(t => t.job_id === 'ca_tau' && t.group_id === null && t.task.kind === 'ca_tau_round'));
    assert.ok(tasks.every(t => new Date(t.expires_at).getTime() === f.state.deadlines.deadlineMs + 120000));
  }
});

test('G3g caller-only membership, exact keys, current party leader and presence gates', async () => {
  const f = await fixture(3); await f.create();
  await denied(f.port.join(f.ids[1], { shiftId: f.state.shiftId, role: 'chang_buoc', revision: f.state.revision, reqId: 'forged', accountId: f.ids[2] }), 400);
  f.sessions.get(f.ids[1]).entity.x = 40.001; await denied(f.join(1), 403);
  f.sessions.get(f.ids[1]).entity.x = 40; f.sessions.get(f.ids[1]).channel = 3; await denied(f.join(1), 403);
  f.sessions.get(f.ids[1]).channel = 2; await f.join(1);
  await denied(f.call('start', 1), 403); await denied(f.call('cancel', 1), 403);
  await denied(f.port.state(f.ids[2], { shiftId: f.state.shiftId }), 404);
  await f.start();f.advance(f.state.deadlines.deadlineMs-f.now()+1);
  const before=await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[f.state.shiftId]);
  // An inaccessible overdue call must not settle or disclose anything as a
  // side effect of an outsider's poll, including a former party member.
  await denied(f.port.state(f.ids[2], { shiftId: f.state.shiftId }), 404);
  await db.query('DELETE FROM game.party_member WHERE account_id=$1', [f.ids[1]]);
  await denied(f.port.state(f.ids[1], { shiftId: f.state.shiftId }), 404);
  assert.deepEqual(await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[f.state.shiftId]),before);
  assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=ANY($1::uuid[])',[f.ids])).n,0);
});

test('G3g actual G2 finish and group paths cannot pay or replace ca_tau evidence', async () => {
  const f = await fixture(); await f.setup();
  const task = await db.one('SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND status=\'accepted\'', [f.ids[0]]);
  const jobs = createJobs4({ ...f.options, plugins: [stevedorePlugin, cranePlugin] });
  f.advance(240000);
  await assert.rejects(jobs.finish(f.ids[0], { taskId: task.task_id, reqId: 1, events: [] }), /not_eligible/);
  for (const op of ['join','leave','start']) await assert.rejects(jobs.group[op](f.ids[0], { groupId: f.state.shiftId, ...(op === 'join' ? { role: 'to_truong' } : {}), reqId: 2 }));
  const group = await jobs.group.create(f.ids[0], { jobId: 'boc_xep', role: 'to_truong', reqId: 3 });
  await assert.rejects(jobs.group.start(f.ids[0], { groupId: group.groupId, reqId: 4 }));
  assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1', [f.ids[0]])).n, 0);
  const afterTask = await db.one('SELECT task,group_id,status FROM v2_jobs4_task WHERE task_id=$1', [task.task_id]);
  assert.deepEqual(afterTask, { task: task.task, group_id: null, status: 'accepted' });
});

test('G3g another member polling cannot keep a disconnected caller online or recover their round', async () => {
  const f = await fixture(); await f.setup();
  for (const ms of [30000,30000,1]) { f.advance(ms); await f.call('state'); }
  const second = f.state.members.find(m => m.accountId === f.ids[1]); assert.equal(second.npc, true);
  await f.call('state', 1); assert.equal(f.state.members.find(m => m.accountId === f.ids[1]).npc, true);
  const stored = await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1', [f.state.shiftId]);
  assert.equal(stored.state.members.find(m => m.accountId === f.ids[1]).takenOver, true);
});

test('G3g every port operation and injected finalizeDue leave tour_photo rows byte identical', async () => {
  const f = await fixture(), shiftId = randomUUID();
  await db.query("INSERT INTO v2_jobs4_mixed_shift(id,kind,leader,party_id,seed,status,scenario,state,expires_at) VALUES($1,'tour_photo',$2,$3,'private','running','{}','{\"private\":true}',$4)", [shiftId, f.ids[0], f.party, new Date(f.now() - 1)]);
  await db.query('INSERT INTO v2_jobs4_mixed_member(shift_id,account_id,role) VALUES($1,$2,$3)', [shiftId, f.ids[0], 'guide']);
  const snapshot = async () => ({ shift: await db.one('SELECT * FROM v2_jobs4_mixed_shift WHERE id=$1', [shiftId]), members: (await db.query('SELECT * FROM v2_jobs4_mixed_member WHERE shift_id=$1', [shiftId])).rows });
  const before = await snapshot();
  for (const op of ['state','join','leave','start','action','submit','cancel']) {
    const fields = op === 'join' ? { role: 'ra_hieu' } : op === 'action' ? { round: 1, action: { kind: 'truck_parked', role: 'xe_tai', containerId: 'r1_c1', atMs: 1 } } : op === 'submit' ? { round: 1, events: [] } : {};
    await denied(f.port[op](f.ids[0], { shiftId, ...(op === 'state' ? {} : { revision: 0, reqId: 'tour:' + op }), ...fields }), 404);
  }
  await f.create(); await finalizeDue(f.port, f.now()); assert.deepEqual(await snapshot(), before);
});

test('G3g real log → per-round ledger/XP/event; one remaining real member; restart and new reqId never repay', async () => {
  const f = await fixture(); await f.setup();
  const task = await db.one("SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND status='accepted'", [f.ids[0]]);
  const played = await stevedoreRound(f), receipt = await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1', [f.state.shiftId]);
  const round = receipt.state.port.rounds[0]; assert.equal(round.version, 1); assert.equal(round.results.length, 2);
  const result = round.results.find(r => r.accountId === f.ids[0]), withdrawn = round.results.find(r => r.accountId === f.ids[1]);
  assert.equal(result.valid, true, JSON.stringify(result)); assert.ok(result.money > 0); assert.ok(result.jobXp > 0);
  const pairs = played.traces.ra_hieu.actions.map(action => gradeShipSignal(npcMotionTrack(played.roundTask), action));
  assert.ok(pairs.every(pair => pair.correct));
  assert.equal(round.evaluation.roles.ra_hieu.quality, 1.25, 'observed pair grade is used once');
  assert.equal(result.quality, 1.25);
  assert.ok(played.traces.ra_hieu.replay.quality < 1.25, 'predictive G3b grade must not dilute the observed grade');
  assert.deepEqual(round.evaluation.roles.ra_hieu.flags, []);
  assert.equal(withdrawn.money, 0); assert.equal(withdrawn.jobXp, 0); assert.equal(result.groupRealPlayers, 1);
  assert.equal(f.events.length, 1); assert.equal(f.events[0].shiftId, task.task_id);
  assert.deepEqual(Object.keys(f.events[0]).sort(), ['accountId','amount','jobId','quality','shiftId','valid']);
  const paidTask = await db.one('SELECT * FROM v2_jobs4_task WHERE task_id=$1', [task.task_id]);
  assert.equal(paidTask.status, 'done'); assert.equal(paidTask.job_id, 'boc_xep'); assert.equal(paidTask.group_id, null);
  assert.equal(paidTask.xp, result.jobXp); assert.ok(Number(paidTask.revision) > Number(task.revision));
  assert.equal((await db.one("SELECT xp FROM v2_job_xp WHERE account_id=$1 AND job_id='boc_xep'", [f.ids[0]])).xp, result.jobXp);
  const restarted = createPortShips(f.options), replay = await restarted.submit(f.ids[0], played.body);
  assert.equal(replay.replay, true);
  await denied(restarted.submit(f.ids[0], { ...played.body, reqId: 'different' }), 409);
  await restarted.finalizeDue(f.now() + 720000);
  assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE idempotency_key=$1', ['job4:' + task.task_id])).n, 1);
  assert.equal(f.events.length, 1);

  // A valid, badly signalled round still earns the G0 minimum. Six observed
  // misses average to a value just below .8 in IEEE-754; G2 clamps this boundary.
  const sloppy = await fixture(2, { seedOf: () => 'g3gfu-signal-floor' }); await sloppy.setup();
  await stevedoreRound(sloppy, { observedSignals: false });
  const floorRound = (await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1', [sloppy.state.shiftId])).state.port.rounds[0];
  const proof = floorRound.evaluation.roles.ra_hieu, floorResult = floorRound.results.find(r => r.accountId === sloppy.ids[0]);
  assert.equal(proof.valid, true); assert.deepEqual(proof.flags, []);
  assert.ok(Math.abs(proof.quality - tables.economy.quality.min) < 1e-12);
  assert.equal(floorResult.valid, true, JSON.stringify({ proof, result: floorResult }));
  assert.equal(floorResult.quality, tables.economy.quality.min); assert.ok(floorResult.money > 0); assert.ok(floorResult.jobXp > 0);
  assert.equal(sloppy.events.length, 1);
});

test('G3g authority AFK and u18 limit at start/submit/finalization; u18 boosts only XP', async () => {
  const values = [];
  for (const age of ['18+','16-17']) {
    const f = await fixture(2, { seedOf: () => 'g3gfu-age' }); await db.query('UPDATE accounts SET age_band=$2 WHERE id=$1', [f.ids[0],age]);
    await f.create(); await f.join(1);
    f.contexts.get(f.ids[0]).dailyLimitReached = true; await denied(f.start(), 403);
    f.contexts.get(f.ids[0]).dailyLimitReached = false; await f.start();
    const trace = await stevedoreRound(f, { submit: false });
    f.contexts.get(f.ids[0]).dailyLimitReached = true; await denied(f.port.submit(f.ids[0], trace.body), 403);
    f.contexts.get(f.ids[0]).dailyLimitReached = false; await f.port.submit(f.ids[0], trace.body);
    const receipt = await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1', [f.state.shiftId]);
    values.push(receipt.state.port.rounds[0].results.find(r => r.accountId === f.ids[0]));
  }
  for (const result of values) {
    assert.equal(result.valid, true, JSON.stringify(result));
    assert.ok(result.jobXp > 0);
    const task = await db.one('SELECT modifiers FROM v2_jobs4_task WHERE task_id=$1', [result.taskId]);
    const adult = settle(tables, { evaluation:{valid:true,quality:result.quality,verifiedMinutes:result.verifiedMinutes},rank:'hoc_viec',jobId:'boc_xep',
      groupRealPlayers:1,modifiers:task.modifiers,accountAgeMs:7*86400000,afkMs:result.afkMs,isMinor:false });
    assert.equal(result.money,adult.money);
  }
  assert.equal(values[1].quality, values[0].quality);
  assert.equal(values[1].verifiedMinutes, values[0].verifiedMinutes);
  assert.equal(values[1].money, values[0].money);
  assert.ok(values[1].jobXp > values[0].jobXp);
  assert.equal(values[1].jobXp, Math.floor(jobXp(tables.economy, { minutes: values[1].verifiedMinutes, quality: values[1].quality, u18Minute: 0 })));
  const blocked = await fixture(); await db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1", [blocked.ids[0]]); blocked.played.set(blocked.ids[0], 3600);
  await denied(blocked.create(), 403);
  const afk = await fixture(); await afk.setup(); afk.contexts.get(afk.ids[0]).jobIdleMs = tables.economy.afkMs;
  await stevedoreRound(afk); const zero = (await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1', [afk.state.shiftId])).state.port.rounds[0].results;
  assert.ok(zero.every(r => r.money === 0 && r.jobXp === 0)); assert.equal(afk.events.length, 0);
});

test('G3g real replay uses jobs3 + jobs4 daily income and own G2 completed-job minutes', async () => {
  const f = await fixture(2, { seedOf: () => 'nx84-daily-income' }); await f.setup();
  for (const [source, amount] of [['job_wage', 1750000],['job4_wage',1750000]]) await db.query('INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at) VALUES($1,$2,$3,$4,0,1,$5)', [f.ids[0],source + f.ids[0],source,amount,new Date(f.now())]);
  await db.query("INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,expires_at,min_duration_s,finished_at,active_seconds) VALUES($1,$2,'boc_xep','hoc_viec','1','{}','done',$3,0,$3,9000)", [f.ids[0],'j4:' + randomUUID(),new Date(f.now())]);
  await stevedoreRound(f);
  const result = (await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1', [f.state.shiftId])).state.port.rounds[0].results.find(r => r.accountId === f.ids[0]);
  const task = await db.one('SELECT modifiers FROM v2_jobs4_task WHERE task_id=$1', [result.taskId]);
  const expected = settle(tables, { evaluation:{valid:true,quality:result.quality,verifiedMinutes:result.verifiedMinutes},rank:'hoc_viec',jobId:'boc_xep',
    groupRealPlayers:1,modifiers:task.modifiers,accountAgeMs:7*86400000,afkMs:result.afkMs,earnedToday:3500000,minutesWorkedToday:150 });
  assert.equal(result.valid, true); assert.ok(result.jobXp > 0); assert.equal(result.money, expected.money);
});

test('G3g two service instances race start/submit/finalize; transaction rollback leaves no half-pay', async () => {
  const f = await fixture(); await f.create(); await f.join(1);
  const other = createPortShips(f.options), start = { shiftId: f.state.shiftId, revision: f.state.revision, reqId: 'parallel-start' };
  const replies = await Promise.all([f.port.start(f.ids[0],start),other.start(f.ids[0],start)]);
  assert.equal(replies.filter(r => r.replay).length,1); await f.call('state');
  const trace = await stevedoreRound(f, { submit:false });
  let writes = 0;
  const broken = { ...db,tx:fn=>db.tx(q=>fn({ ...q,query:(sql,args)=>{ if (sql.startsWith('UPDATE v2_job_xp') && ++writes === 2) throw Error('forced_second_xp_failure'); return q.query(sql,args); } })) };
  const failing = createPortShips({ ...f.options,db:broken });
  await assert.rejects(failing.submit(f.ids[0],trace.body), /forced_second_xp_failure/);
  assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=ANY($1::uuid[])', [f.ids])).n,0);
  assert.equal((await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[f.state.shiftId])).state.port.rounds.length,0);
  const results = await Promise.all([f.port.submit(f.ids[0],trace.body),other.submit(f.ids[0],trace.body),other.finalizeDue(f.now())]);
  assert.equal(results.slice(0,2).filter(r=>r.replay).length,1);
  assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=ANY($1::uuid[])',[f.ids])).n,1);
  assert.equal(f.events.length,1);
});

test('G3g submit ordering, forged reaction/role/seed/milestone and action lead are rejected without a state change', async () => {
  const f = await fixture(); await f.setup();
  const snapshot = () => db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[f.state.shiftId]);
  const before = await snapshot();
  const fields = { shiftId:f.state.shiftId,round:1,revision:f.state.revision,reqId:'forged-action',action:{kind:'truck_parked',role:'xe_tai',containerId:'r1_c1',atMs:1} };
  await denied(f.port.action(f.ids[0],fields),400);
  await denied(f.port.action(f.ids[0],{...fields,action:{kind:'signal',role:'ra_hieu',containerId:'r1_c1',atMs:2001,signal:'nang',signalId:'forged'}}),400);
  await denied(f.port.action(f.ids[0],{...fields,seed:1}),400);
  assert.deepEqual(await snapshot(),before);
  const trace = await stevedoreRound(f,{submit:false}), stable = await snapshot();
  await denied(f.port.submit(f.ids[0],{...trace.body,events:[...trace.events].reverse()}),400);
  await denied(f.port.submit(f.ids[0],{...trace.body,events:trace.events.map((e,i)=>i?e:{...e,reactionMs:e.reactionMs+3})}),400);
  for(const value of [NaN,Infinity]) await denied(f.port.submit(f.ids[0],{...trace.body,events:trace.events.map((e,i)=>i?e:{...e,atMs:value})}),400);
  assert.deepEqual(await snapshot(),stable);
  // Milestone intents alone never prove role completion.
  await f.port.submit(f.ids[0],{...trace.body,events:trace.events.slice(1)});
  const receipt = (await snapshot()).state.port.rounds[0];
  assert.ok(receipt.results.every(r=>!r.valid && r.money===0 && r.jobXp===0)); assert.equal(f.events.length,0);
});

test('G3g jobs3/jobs4 live reservations, real legacy seeding and minimum role ranks gate create/join/start', async () => {
  for(const source of ['jobs3','jobs4']) {
    const f = await fixture();
    if(source==='jobs3') await db.query("INSERT INTO job_contracts(account_id,offer_id,job_id,status,route,expires_at) VALUES($1,$2,'shipper','accepted','[]',$3)",[f.ids[0],'j3:'+f.ids[0],new Date(f.now()+60000)]);
    else await db.query("INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,expires_at,min_duration_s) VALUES($1,$2,'boc_xep','hoc_viec','seed','{}','accepted',$3,0)",[f.ids[0],'j4:'+randomUUID(),new Date(f.now()+60000)]);
    await denied(f.create(),403);
  }
  const f = await fixture(); await db.query("DELETE FROM v2_job_xp WHERE account_id=$1 AND job_id='lai_cau'",[f.ids[0]]);
  await denied(f.create('lai_cau'),403);
  const {LEGACY_MAPS}=await import('../../js/shared/v2/ids.js');
  const legacy=Object.entries(LEGACY_MAPS.jobs).find(([,job])=>job==='lai_cau')?.[0];
  // Crane is a new v2 job; the real seed export creates zero, never guesses a
  // legacy mapping. Establish an earned v2 rank before selecting that role.
  assert.equal(legacy,undefined);
  await db.query("INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,'lai_cau',800,4)",[f.ids[0]]);
  await f.create('lai_cau');
  assert.equal((await db.one("SELECT xp,seeded_from_legacy FROM v2_job_xp WHERE account_id=$1 AND job_id='lai_cau'",[f.ids[0]])).seeded_from_legacy,false);
  await db.query("UPDATE v2_job_xp SET xp=800 WHERE account_id=$1 AND job_id='xe_tai'",[f.ids[1]]);
  await denied(f.join(1,'xe_tai'),403);
  assert.equal((await db.one('SELECT count(*)::int n FROM job_levels WHERE account_id=$1',[f.ids[0]])).n,0);
});

test('G3g six separately settled rounds survive restart; next-round storm and G0 game clock are checked again', async () => {
  const f = await fixture(); await f.setup();
  const startBody = (await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[f.state.shiftId])).state.port.requests.find(r=>r.op==='start');
  for(let round=1;round<=6;round++) {
    assert.equal(f.state.round,round);
    const deadline=f.state.deadlines.deadlineMs;
    // Keep only caller zero present. Caller one drops out and gets zero for this round.
    while(deadline-f.now()>30000){f.advance(30000);await f.call('state');}
    f.advance(deadline-f.now());
    await f.call('state');
    let stored=(await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[f.state.shiftId])).state;
    assert.equal(stored.port.rounds.length,round); assert.equal(stored.port.rounds.at(-1).round,round);
    assert.ok(stored.port.rounds.at(-1).results.every(r=>r.money===0&&r.jobXp===0));
    assert.ok(Number.isFinite(stored.port.rounds.at(-1).quality));
    if(round===6) break;
    // Bring the second participant back for the NEXT round only. Night needs tho.
    f.contexts.get(f.ids[0]).weather='storm';
    await f.call('state',1);
    for(const id of f.ids) await db.query("UPDATE v2_job_xp SET xp=800 WHERE account_id=$1 AND job_id='boc_xep'",[id]);
    const restart=createPortShips(f.options);
    await denied(f.call('start',0,{},restart),403);
    assert.equal((await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[f.state.shiftId])).state.port.rounds.length,round);
    f.contexts.get(f.ids[0]).weather='clear';await f.call('start',0,{},restart);
    const expected=gameTime(f.now());assert.equal(f.state.gameHour,expected.hour+expected.minute/60);
  }
  assert.equal(f.state.status,'done');
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_jobs4_task WHERE account_id=ANY($1::uuid[]) AND status=\'done\'',[f.ids])).n,12);
  assert.equal((await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[f.state.shiftId])).state.port.requests.some(r=>r.reqId===startBody.reqId&&r.op==='start'),true);
});

test('G3g eligibility lost AFTER submit, before lazy/explicit finalization cannot earn money or XP', async () => {
  for(const mode of ['authority','u18']) for(const finalizer of ['lazy','explicit']) {
    const f=await fixture(); if(mode==='u18') await db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1",[f.ids[0]]);
    await f.setup();
    // Keep second real role online and nonterminal so the first submit waits.
    const trace=await stevedoreRound(f,{withdraw:false,submit:false});
    const member=(await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[f.state.shiftId])).state.members.find(m=>m.accountId===f.ids[1]);
    assert.equal(member.takenOver,false);
    await f.port.submit(f.ids[0],trace.body);
    let stored=(await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[f.state.shiftId])).state;
    assert.equal(stored.port.rounds.length,0);assert.ok(stored.submitted.includes('ra_hieu'));
    if(mode==='authority') f.contexts.get(f.ids[0]).canPlay=false; else f.played.set(f.ids[0],3600);
    // Keep BOTH real callers online after submission. A zero payout here must
    // come from the late eligibility recheck, not an incidental NPC takeover.
    const deadline=stored.deadlineMs;
    while(deadline-f.now()>25000){f.advance(25000);await f.call('state');await f.call('state',1);}
    f.advance(deadline-f.now());
    // Recheck the submitted recipient through BOTH entry points after restart.
    const restarted=createPortShips(f.options);
    if(finalizer==='explicit')await restarted.finalizeDue(deadline);
    else await f.call('state',1,{},restarted);
    stored=(await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[f.state.shiftId])).state;
    assert.equal(stored.members.find(m=>m.accountId===f.ids[0]).takenOver,false);
    assert.equal(stored.port.rounds[0].evaluation.roles.ra_hieu.valid,true,'honest submitted replay stays valid');
    const result=stored.port.rounds[0].results.find(r=>r.accountId===f.ids[0]);
    assert.equal(result.money,0);assert.equal(result.jobXp,0);assert.ok(result.flags.includes('not_eligible'));
    assert.equal(f.events.length,0);
  }
});

test('G3g actual HTTP router enforces all eight wire shapes, auth, exact queries and 256KiB raw body boundary', async () => {
  const f=await fixture(),http=createRouter(),services={auth:{verifyAccess:async token=>({sub:token})},quest3Authority:f.options.authority,playtime:f.options.playtime,social:{sessionOf:f.options.authority.sessionOf}};
  for(const ctx of f.contexts.values()){ctx.jobsTable=tables.jobs;ctx.weather={kind:'clear'};ctx.gameHour=0;}
  const app={db,http,config:{v2:{enabled:true}},nowMs:f.now,has:name=>name in services,get:name=>services[name],provide:(name,value)=>services[name]=value};
  await register(app,{...f.options,enabled:true});
  await registerJobs4(app,{tables,plugins:[stevedorePlugin,cranePlugin],enabled:true});
  const request=async(path,{method='POST',body={},raw,account=f.ids[0],query=''}={})=>{
    let result;
    const res={sent:false,aborted:false,send(status,headers,text){this.sent=true;result={status,body:text?JSON.parse(text):null};}};
    await http.handle({method,path,query,headers:account?{authorization:'Bearer '+account}:{},body:async()=>raw??Buffer.from(JSON.stringify(body))},res);
    return result;
  };
  assert.equal(http.routes.filter(p=>p.includes('/port/')).length,8);
  for(const op of ['create','join','leave','start','action','submit','cancel']) assert.equal((await request('/v1/jobs4/port/'+op,{account:null})).status,401);
  assert.equal((await request('/v1/jobs4/port/state',{method:'GET',account:null})).status,401);
  assert.equal((await request('/v1/jobs4/port/create',{body:{role:'ra_hieu',reqId:'http-create',seed:1}})).status,400);
  const created=await request('/v1/jobs4/port/create',{body:{role:'ra_hieu',reqId:'http-create'}});assert.equal(created.status,200);
  let state=created.body.state;
  const joined=await request('/v1/jobs4/port/join',{account:f.ids[1],body:{shiftId:state.shiftId,role:'chang_buoc',revision:state.revision,reqId:'http-join'}});assert.equal(joined.status,200);state=joined.body.state;
  assert.deepEqual((await request('/v1/jobs4/port/start',{account:f.ids[1],body:{shiftId:state.shiftId,revision:state.revision,reqId:'not-leader'}})).body,{error:'forbidden'});
  assert.equal((await request('/v1/jobs4/port/state',{method:'GET',query:'shiftId='+state.shiftId+'&seed=1'})).status,400);
  assert.equal((await request('/v1/jobs4/port/state',{method:'GET',query:'shiftId='+state.shiftId+'&shiftId='+state.shiftId})).status,400);
  assert.equal((await request('/v1/jobs4/port/start',{query:'seed=1',body:{shiftId:state.shiftId,revision:state.revision,reqId:'query'}})).status,400);
  const started=await request('/v1/jobs4/port/start',{body:{shiftId:state.shiftId,revision:state.revision,reqId:'http-start'}});assert.equal(started.status,200);state=started.body.state;
  // Each real HTTP entry rejects private client fields before any lazy mutation.
  for(const op of ['join','leave','start','action','submit','cancel']){
    const fields=op==='join'?{role:'lai_cau'}:op==='action'?{round:1,action:{kind:'truck_parked',role:'xe_tai',containerId:'r1_c1',atMs:0}}:op==='submit'?{round:1,events:[]}:{};
    assert.equal((await request('/v1/jobs4/port/'+op,{body:{shiftId:state.shiftId,revision:state.revision,reqId:'unknown:'+op,...fields,accountId:f.ids[0]}})).status,400);
  }
  const tourId=randomUUID();
  await db.query("INSERT INTO v2_jobs4_mixed_shift(id,kind,leader,party_id,seed,status,state,expires_at) VALUES($1,'tour_photo',$2,$3,'tour-private','running','{\"private\":true}',$4)",[tourId,f.ids[0],f.party,new Date(f.now()-1)]);
  await db.query("INSERT INTO v2_jobs4_mixed_member(shift_id,account_id,role) VALUES($1,$2,'guide')",[tourId,f.ids[0]]);
  const tourSnapshot=async()=>({shift:await db.one('SELECT * FROM v2_jobs4_mixed_shift WHERE id=$1',[tourId]),members:(await db.query('SELECT * FROM v2_jobs4_mixed_member WHERE shift_id=$1',[tourId])).rows});
  const tourBefore=await tourSnapshot();
  assert.equal((await request('/v1/jobs4/port/state',{method:'GET',query:'shiftId='+tourId})).status,404);
  for(const op of ['join','leave','start','action','submit','cancel']){
    const fields=op==='join'?{role:'ra_hieu'}:op==='action'?{round:1,action:{kind:'truck_parked',role:'xe_tai',containerId:'r1_c1',atMs:0}}:op==='submit'?{round:1,events:[]}:{};
    assert.equal((await request('/v1/jobs4/port/'+op,{body:{shiftId:tourId,revision:0,reqId:'tour:'+op,...fields}})).status,404);
  }
  assert.equal((await request('/v1/jobs4/port/create',{body:{role:'ra_hieu',reqId:'parallel-create'}})).status,403);
  await services.portShips.finalizeDue(f.now());assert.deepEqual(await tourSnapshot(),tourBefore);
  const task=await db.one("SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND status='accepted'",[f.ids[0]]);
  const before=await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[state.shiftId]);
  const body={shiftId:state.shiftId,round:1,revision:state.revision,reqId:'byte-boundary:điểm',events:[]},json=JSON.stringify(body),bytes=Buffer.byteLength(json);
  assert.ok(bytes>json.length,'multibyte metadata is included in the UTF-8 budget');
  const exact=Buffer.concat([Buffer.from(json),Buffer.alloc(262144-bytes,32)]);
  assert.equal(exact.length,262144);
  const atBoundary=await request('/v1/jobs4/port/submit',{raw:exact});assert.equal(atBoundary.status,200,'raw whitespace counts but a body of exactly the cap reaches the service');
  assert.equal((await request('/v1/jobs4/port/submit',{raw:Buffer.concat([exact,Buffer.from(' ')])})).status,413);
  // The REAL ordinary API sees the accepted reservation, rejects finish and
  // cannot attach it to a same-job group or change its round evidence.
  assert.equal((await request('/v1/jobs4/finish',{body:{taskId:task.task_id,reqId:1,events:[]}})).status,403);
  const offers=await request('/v1/jobs4',{method:'GET'});assert.equal(offers.status,200);
  const ordinary=offers.body.jobs.find(j=>j.jobId==='boc_xep'&&j.available===true);assert.ok(ordinary?.taskId,'real ordinary stevedore offer is available');
  assert.equal((await request('/v1/jobs4/accept',{body:{taskId:ordinary.taskId,reqId:1}})).status,403,'actual G2 accept sees the port reservation');
  for(const op of ['join','leave','start']) assert.equal((await request('/v1/jobs4/group/'+op,{body:{groupId:state.shiftId,reqId:1,...(op==='join'?{role:'to_truong'}:{})}})).status,404);
  const g=await request('/v1/jobs4/group/create',{body:{jobId:'boc_xep',role:'to_truong',reqId:1}});assert.equal(g.status,200);
  assert.equal((await request('/v1/jobs4/group/start',{body:{groupId:g.body.groupId,reqId:2}})).status,403);
  assert.deepEqual((await db.one('SELECT task FROM v2_jobs4_task WHERE task_id=$1',[task.task_id])).task,task.task);
  assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=ANY($1::uuid[])',[f.ids])).n,0);
  const pub=atBoundary.body.state;assert.equal('port' in pub,false);assert.equal('seed' in pub,false);assert.equal('logsByRole' in pub,false);
  assert.equal(before.state.port.requests.some(r=>r.reqId===body.reqId),false);
});

test('G3g duplicate/unknown devices and own mixed ranks use real G0 planner; two boc_xep entries and only truck job XP', async () => {
  // This pure planner fixture checks the storage caller's complete parameter
  // contract; the separate UNLOAD service test covers both real boc_xep payouts.
  const f=await fixture(4),jobs={ra_hieu:'boc_xep',chang_buoc:'boc_xep',lai_cau:'lai_cau',xe_tai:'xe_tai'};
  for(const devices of [['a','b','c','d'],['a','a','b',null],['a',null,null,null]]){
    const members=roles.map((role,i)=>({accountId:f.ids[i],role,deviceId:devices[i],verified:true,evaluation:{valid:true,quality:i%2?1.25:.8,verifiedMinutes:6},
      xp:[0,800,800,3500][i],afkMs:0,earnedToday:0,minutesWorkedToday:0,accountAgeMs:7*86400000,playedMinutesToday:0,isMinor:false}));
    const plan=planShipSettlement({tables,members});assert.equal(plan.valid,true);assert.equal(plan.members.length,4);
    assert.equal(plan.members.filter(m=>m.jobId==='boc_xep'&&m.money>0).length,2);
    assert.equal(plan.members.filter(m=>m.jobId==='xe_tai'&&m.jobXp>0).length,1);
    for(const [i,r]of plan.members.entries()){
      assert.equal(r.jobId,jobs[roles[i]]);assert.equal(r.rank,jobRankState(tables,{jobId:r.jobId,xp:members[i].xp}).rank);
      const count=devices[i]?new Set(devices.filter(Boolean)).size:0;
      const expected=settle(tables,{evaluation:{...members[i].evaluation,quality:plan.quality},jobId:r.jobId,rank:r.rank,groupRealPlayers:count,accountAgeMs:7*86400000});
      assert.equal(r.money,expected.money);assert.equal(r.jobXp,expected.jobXp);
    }
  }
});

test('G3g flag resolution defaults off and explicit false performs zero app/DB/timer calls', async () => {
  const old=process.env.V2_ENABLED;let calls=0;
  const deniedDependency=new Proxy({}, {get(){calls++;throw Error('disabled_dependency');}});
  try{
    process.env.V2_ENABLED='1';await register(deniedDependency,{enabled:false});
    for(const env of [undefined,'0']){
      if(env===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=env;
      const app=new Proxy({config:{}},{get(target,key){if(key==='config')return target[key];calls++;throw Error('unexpected_app');}});
      await register(app);
    }
    process.env.V2_ENABLED='1';await register(new Proxy({config:{v2:{enabled:false}}},{get(target,key){if(key==='config')return target[key];calls++;throw Error('unexpected_app');}}));
    assert.equal(calls,0);
  }finally{if(old===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=old;}
});

test('G3g full 8-minute real G5b truck replay earns ONLY xe_tai XP and never fuel/damage charges', async () => {
  const f=await fixture(2,{standardMinutes:8,seedOf:()=> 'g3g-truck'});
  await f.create('xe_tai');await f.join(1);await f.start();await f.call('leave',1);await f.call('state');
  const task=f.state.task,startAt=f.state.deadlines.roundStartedAtMs;
  const raw=JSON.parse(fs.readFileSync(new URL('../../tests/v2/fixtures/g3f_truck.json',import.meta.url),'utf8')).fixtures[0].raw;
  const recorder=createRecorder({task});
  for(const input of raw){
    const event=structuredClone(input);
    if(event.atMs>=70013&&event.atMs<=75675)event.atMs+=30000;
    if(event.payload.c==='finish')event.payload.id=task.id;
    assert.equal(recorder.record(event).ok,true);
  }
  const events=recorder.snapshot().events,replay=replayPortTruck(events,task);
  assert.equal(replay.valid,true,JSON.stringify(replay.flags));
  for(const milestone of replay.milestones){
    const target=startAt+milestone.atMs;
    while(target-f.now()>25000){f.advance(25000);await f.call('state');}
    f.advance(target-f.now());
    await f.call('action',0,{round:1,action:{...milestone,role:'xe_tai'}});
  }
  const end=startAt+events.at(-1).atMs;
  while(end-f.now()>25000){f.advance(25000);await f.call('state');}
  f.advance(end-f.now());await f.call('state');
  await f.port.submit(f.ids[0],{shiftId:f.state.shiftId,round:1,revision:f.state.revision,reqId:'truck-log',events});
  const state=(await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[f.state.shiftId])).state;
  const result=state.port.rounds[0].results.find(r=>r.accountId===f.ids[0]);
  assert.equal(result.jobId,'xe_tai');assert.equal(result.valid,true,JSON.stringify(result));assert.ok(result.money>0);assert.ok(result.jobXp>0);
  const xp=await db.one("SELECT xp FROM v2_job_xp WHERE account_id=$1 AND job_id='xe_tai'",[f.ids[0]]);assert.equal(xp.xp,3500+result.jobXp);
  assert.equal((await db.one("SELECT count(*)::int n FROM v2_job_xp WHERE account_id=$1 AND job_id='boc_xep'",[f.ids[0]])).n,0);
  assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1 AND amount<0',[f.ids[0]])).n,0);
});

test('G3g G2 expiry races two finalizers; terminal receipt repairs expired/cancelled placeholders once', async () => {
  for(const mode of ['expired','cancelled']){
    const f=await fixture();await f.setup();
    const trace=await stevedoreRound(f,{submit:false});
    const reservation=await db.one("SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND status='accepted'",[f.ids[0]]);
    const expire=()=>db.tx(async q=>{
      await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',[f.ids[0]]);
      if(mode==='expired')await expireTasks(q,f.ids[0],new Date(reservation.expires_at).getTime());
      else await q.query("UPDATE v2_jobs4_task SET status='cancelled',revision=revision+1 WHERE account_id=$1 AND task_id=$2",[f.ids[0],reservation.task_id]);
    });
    // The real G2 expiry export is used. G2 has no accepted-task cancellation
    // endpoint; the cancelled-row branch is an adversarial DB race fixture.
    const other=createPortShips(f.options);
    const races=await Promise.allSettled([expire(),f.port.submit(f.ids[0],trace.body),other.finalizeDue(f.state.deadlines.deadlineMs)]);
    assert.equal(races.filter(r=>r.status==='rejected').length,0,JSON.stringify(races));
    const task=await db.one('SELECT * FROM v2_jobs4_task WHERE task_id=$1',[reservation.task_id]);
    assert.equal(task.status,'done');assert.equal(task.job_id,'boc_xep');assert.ok(task.wage>0);
    const stored=(await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[f.state.shiftId])).state;
    assert.equal(stored.port.rounds.length,1);assert.equal(stored.port.rounds[0].version,1);
    assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE idempotency_key=$1',['job4:'+task.task_id])).n,1);
    f.advance(f.state.deadlines.deadlineMs-f.now());
    assert.equal((await other.submit(f.ids[0],trace.body)).replay,true);
    assert.equal((await db.one("SELECT xp FROM v2_job_xp WHERE account_id=$1 AND job_id='boc_xep'",[f.ids[0]])).xp,task.xp);
  }
});

test('G3g open rejoin, withdrawal and leader cancellation preserve immutable prior receipts', async () => {
  const f=await fixture();await f.create();await f.join(1);await f.call('leave',1);await f.join(1);await f.start();
  await f.call('cancel');
  assert.equal(f.state.status,'cancelled');
  const stored=(await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[f.state.shiftId])).state;
  assert.equal(stored.port.rounds.length,1);assert.ok(stored.port.rounds[0].results.every(r=>r.money===0&&r.jobXp===0));
  const body={shiftId:f.state.shiftId,revision:f.state.revision,reqId:'cancel-again'};
  await denied(f.port.cancel(f.ids[0],body),400);
  assert.deepEqual((await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[f.state.shiftId])).state.port.rounds,stored.port.rounds);
  assert.equal((await db.one("SELECT count(*)::int n FROM v2_jobs4_task WHERE account_id=ANY($1::uuid[]) AND status='done'",[f.ids])).n,2);
});

test('G3g emission rejection or async failure cannot roll back the committed round', async () => {
  let rejected=0;
  const f=await fixture(2,{bus:{emit:async()=>{throw Error('delivery_failed');}},onEmissionError:()=>rejected++});await f.setup();await stevedoreRound(f);
  assert.equal(rejected,1);
  assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1',[f.ids[0]])).n,1);
  assert.equal((await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[f.state.shiftId])).state.port.rounds.length,1);
});

test('G3g live crane uses real G3c replay after jsonb persistence and pays its own rank/job', async () => {
  const f=await fixture(2,{standardMinutes:8,seedOf:()=> 'g3g-crane'});
  await f.create('lai_cau');await f.join(1);await f.start();await f.call('leave',1);await f.call('state');
  const task=f.state.task,startAt=f.state.deadlines.roundStartedAtMs,recorder=createRecorder({task,cueProvider:createCraneCueProvider(task)});
  const raw=JSON.parse(fs.readFileSync(new URL('../../tests/v2/fixtures/g3f_crane.json',import.meta.url),'utf8')).fixtures[0].raw;
  for(const event of raw)assert.equal(recorder.record(event).ok,true);
  const events=recorder.snapshot().events,replay=replayCraneTrack(events,task);
  assert.equal(replay.valid,true,JSON.stringify(replay.flags));
  for(const {kind,containerId,atMs}of replay.milestones.filter(m=>['crane_locked','crane_lifted','crane_placed'].includes(m.kind))){
    const target=startAt+atMs;
    while(target-f.now()>25000){f.advance(25000);await f.call('state');}
    f.advance(target-f.now());await f.call('action',0,{round:1,action:{kind,role:'lai_cau',containerId,atMs}});
  }
  const end=startAt+events.at(-1).atMs;
  while(end-f.now()>25000){f.advance(25000);await f.call('state');}
  f.advance(end-f.now());await f.call('state');
  await f.port.submit(f.ids[0],{shiftId:f.state.shiftId,round:1,revision:f.state.revision,reqId:'crane-log',events});
  const receipt=(await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[f.state.shiftId])).state.port.rounds[0];
  const result=receipt.results.find(r=>r.accountId===f.ids[0]);assert.equal(result.valid,true,JSON.stringify(result));assert.equal(result.jobId,'lai_cau');assert.ok(result.money>0);
  assert.equal((await db.one("SELECT xp FROM v2_job_xp WHERE account_id=$1 AND job_id='lai_cau'",[f.ids[0]])).xp,800+result.jobXp);
  assert.equal((await db.one("SELECT count(*)::int n FROM v2_job_xp WHERE account_id=$1 AND job_id='boc_xep'",[f.ids[0]])).n,0);
});

test('G3g GET progress and settlement lock accounts sorted before shift, then task rows', async () => {
  const traces=[];
  const traced={...db,tx:fn=>db.tx(q=>{
    const trace=[];traces.push(trace);
    return fn({...q,one:(sql,args)=>{trace.push({sql,args});return q.one(sql,args);},query:(sql,args)=>{trace.push({sql,args});return q.query(sql,args);}});
  })};
  const f=await fixture(2,{db:traced});await f.setup();await stevedoreRound(f);
  let settlements=0;
  for(const trace of traces){
    const shift=trace.findIndex(e=>/FROM v2_jobs4_mixed_shift WHERE kind='ca_tau' AND id=\$1 FOR UPDATE/.test(e.sql));
    if(shift<0)continue;
    const locks=trace.slice(0,shift).filter(e=>/FROM accounts .*FOR UPDATE/.test(e.sql)).map(e=>e.args[0]);
    assert.deepEqual(locks,[...f.ids].sort());
    const task=trace.findIndex(e=>/SELECT t\.\* FROM v2_jobs4_task/.test(e.sql)&&e.sql.includes('FOR UPDATE'));
    if(task>=0){assert.ok(task>shift);settlements++;}
    for(const e of trace.filter(e=>/FROM v2_jobs4_mixed_member/.test(e.sql)))assert.ok(e.sql.includes("s.kind='ca_tau'"));
  }
  assert.equal(settlements,1);
});

test('G3g real UNLOAD pins released before pickup pay exactly one boc_xep payout per valid member', async () => {
  for (const withdraw of [true, false]) {
    const f = await fixture(2, { seedOf: () => 'g3gfu-unload' });
    await f.create('chang_buoc'); await f.join(1, 'ra_hieu'); await f.start();
    const trace = await stevedoreRound(f, { withdraw, submit: false });
    assert.deepEqual(trace.task.unloadPins, { version: 1, support: 'source' });
    const projected = shipStevedoreReplayTask(trace.task);
    assert.deepEqual(projected.corners, trace.task.corners);
    assert.deepEqual(projected.cues, trace.task.cues);
    assert.deepEqual(trace.task.craneTrack, trace.roundTask.craneTrack, 'physical milestones stay unchanged');
    for (const containerId of trace.task.containerIds) {
      const pins = trace.traces.chang_buoc.actions.filter(a => a.containerId === containerId);
      const pickup = trace.task.craneTrack.milestones.find(m => m.containerId === containerId && m.kind === 'pickup');
      assert.deepEqual(pins.map(a => a.corner), [1, 2, 3, 4]);
      assert.ok(pins.every(a => a.atMs < pickup.atMs), containerId);
    }
    const unchanged = JSON.stringify(trace.traces), restarted = createPortShips(f.options);
    await restarted.submit(f.ids[0], trace.body);
    let secondBody;
    if (!withdraw) {
      await f.call('state', 1, {}, restarted);
      secondBody = { shiftId: f.state.shiftId, round: 1, revision: f.state.revision, reqId: 'honest-observed-signals', events: trace.traces.ra_hieu.events };
      await restarted.submit(f.ids[1], secondBody);
    }
    const stored = (await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1', [f.state.shiftId])).state;
    const receipt = stored.port.rounds[0], paid = receipt.results.filter(r => r.valid);
    assert.equal(stored.port.rounds.length, 1);
    assert.equal(paid.length, withdraw ? 1 : 2, JSON.stringify(receipt));
    assert.deepEqual(receipt.evaluation.flags, []);
    assert.deepEqual(receipt.evaluation.roles.chang_buoc.flags, []);
    assert.equal(JSON.stringify(trace.traces), unchanged, 'no event or timestamp rewriting');
    for (const result of paid) {
      assert.equal(result.jobId, 'boc_xep'); assert.ok(result.money > 0); assert.ok(result.jobXp > 0);
      assert.deepEqual(result.flags, []);
      const task = await db.one('SELECT * FROM v2_jobs4_task WHERE task_id=$1', [result.taskId]);
      assert.equal(task.status, 'done'); assert.equal(task.job_id, 'boc_xep');
      assert.equal(task.wage, result.money); assert.equal(task.xp, result.jobXp);
      const ledger = (await db.query('SELECT source,amount FROM wallet_ledger WHERE account_id=$1 AND idempotency_key=$2', [result.accountId, 'job4:' + result.taskId])).rows;
      assert.deepEqual(ledger, [{ source: 'job4_wage', amount: result.money }]);
      assert.equal((await db.one("SELECT xp FROM v2_job_xp WHERE account_id=$1 AND job_id='boc_xep'", [result.accountId])).xp, result.jobXp);
      assert.equal(f.events.filter(e => e.shiftId === result.taskId && e.accountId === result.accountId && e.jobId === 'boc_xep').length, 1);
    }
    if (withdraw) {
      const result = receipt.results.find(r => r.accountId === f.ids[1]);
      assert.equal(result.money, 0); assert.equal(result.jobXp, 0);
    }
    assert.equal((await restarted.submit(f.ids[0], trace.body)).replay, true);
    if (secondBody) assert.equal((await restarted.submit(f.ids[1], secondBody)).replay, true);
    await denied(restarted.submit(f.ids[0], { ...trace.body, reqId: 'another-unload-submit' }), 409);
    await restarted.finalizeDue(f.now());
    assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=ANY($1::uuid[])', [f.ids])).n, paid.length);
    assert.equal(f.events.length, paid.length);
    assert.deepEqual((await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1', [f.state.shiftId])).state.port.rounds, stored.port.rounds);
  }
});

test('G3g game schema fresh migration adds server-only RLS and account/member cascade, rerun no-op', async () => {
  const database=await createDb({driver:'pglite',pgliteDir:'memory'});
  try{
    await database.exec('CREATE SCHEMA game; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game; SET search_path=game,pg_catalog,pg_temp;');database.schema='game';
    const first=await migrate(database);assert.ok(first.applied.includes('238_jobs4_port.sql'));assert.deepEqual((await migrate(database)).applied,[]);
    const security=(await database.query("SELECT c.relname,c.relrowsecurity,c.relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='game' AND c.relname IN ('v2_jobs4_mixed_shift','v2_jobs4_mixed_member') ORDER BY c.relname")).rows;
    assert.equal(security.length,2);assert.ok(security.every(r=>r.relrowsecurity&&r.relforcerowsecurity));
    const policies=(await database.query("SELECT policyname,roles FROM pg_policies WHERE schemaname='game' AND tablename IN ('v2_jobs4_mixed_shift','v2_jobs4_mixed_member')")).rows;
    assert.equal(policies.length,2);assert.ok(policies.every(p=>p.policyname==='server_only'&&p.roles.includes('hp_game')));
    const id=(await database.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    const shift=(await database.one("INSERT INTO v2_jobs4_mixed_shift(kind,leader,party_id,seed,expires_at) VALUES('ca_tau',$1,$2,'seed',now()) RETURNING id",[id,randomUUID()])).id;
    await database.query("INSERT INTO v2_jobs4_mixed_member(shift_id,account_id,role) VALUES($1,$2,'ra_hieu')",[shift,id]);
    await database.query('DELETE FROM accounts WHERE id=$1',[id]);
    assert.equal((await database.one('SELECT count(*)::int n FROM v2_jobs4_mixed_shift')).n,0);assert.equal((await database.one('SELECT count(*)::int n FROM v2_jobs4_mixed_member')).n,0);
  }finally{await database.close();}
});

test('G3g two live valid roles get per-member actual device bonus for distinct/duplicate/unknown devices', async () => {
  for(const devices of [['one','two'],['same','same'],['known',null]]){
    const f=await fixture(2,{standardMinutes:8,seedOf:()=> 'g3g-two-roles'});
    f.devices.set(f.ids[0],devices[0]);f.devices.set(f.ids[1],devices[1]);
    await f.create('xe_tai');await f.join(1,'ra_hieu');await f.start();
    const truck=f.state.task,startAt=f.state.deadlines.roundStartedAtMs;
    await f.call('state',1);const signal=f.state.task;
    const stored=(await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[f.state.shiftId])).state;
    const roundTask=JSON.parse(stored.port.taskJson).rounds[0];
    const driverRecorder=createRecorder({task:truck}),signals=signallerTrace(signal,npcMotionTrack(roundTask));
    for(const input of JSON.parse(fs.readFileSync(new URL('../../tests/v2/fixtures/g3f_truck.json',import.meta.url),'utf8')).fixtures[0].raw){
      const event=structuredClone(input);if(event.atMs>=70013&&event.atMs<=75675)event.atMs+=30000;
      if(event.payload.c==='finish')event.payload.id=truck.id;assert.equal(driverRecorder.record(event).ok,true);
    }
    const truckEvents=driverRecorder.snapshot().events,replay=replayPortTruck(truckEvents,truck);assert.equal(replay.valid,true);
    const timeline=[...replay.milestones.map(a=>({...a,role:'xe_tai',caller:0})),...signals.actions.map(a=>({...a,caller:1}))].sort((a,b)=>a.atMs-b.atMs);
    for(const {caller,...action}of timeline){
      const target=startAt+action.atMs;
      while(target-f.now()>25000){f.advance(25000);await f.call('state');await f.call('state',1);}
      f.advance(target-f.now());await f.call('action',caller,{round:1,action});
    }
    const end=startAt+truckEvents.at(-1).atMs;
    while(end-f.now()>25000){f.advance(25000);await f.call('state');await f.call('state',1);}
    f.advance(end-f.now());await f.call('state');await f.call('state',1);
    const craneTrack=npcMotionTrack(roundTask,f.state.milestones);
    const pairs=signals.actions.map(action=>gradeShipSignal(craneTrack,action));
    const observedQuality=pairs.reduce((sum,pair)=>sum+pair.signaller,0)/pairs.length;
    await f.call('submit',0,{round:1,events:truckEvents});await f.call('submit',1,{round:1,events:signals.events});
    const receipt=(await db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1',[f.state.shiftId])).state.port.rounds[0],results=receipt.results;
    assert.equal(receipt.evaluation.roles.ra_hieu.quality,observedQuality,'use actual observed motion once, including truck delays');
    assert.ok(Math.abs(receipt.quality-(receipt.evaluation.roles.xe_tai.quality+observedQuality)/2)<1e-12);
    assert.equal(results.filter(r=>r.valid).length,2,JSON.stringify(results));
    for(const result of results){
      const i=f.ids.indexOf(result.accountId),count=devices[i]?new Set(devices.filter(Boolean)).size:0;
      assert.equal(result.groupRealPlayers,count);assert.equal(result.groupBonus,tables.economy.groupMoney[count]);
      assert.ok(result.money>0);assert.ok(result.jobXp>0);
      const task=await db.one('SELECT modifiers FROM v2_jobs4_task WHERE task_id=$1',[result.taskId]);
      const rank=jobRankState(tables,{jobId:result.jobId,xp:i===0?3500:0}).rank;
      assert.equal(result.money,settle(tables,{evaluation:{valid:true,quality:result.quality,verifiedMinutes:result.verifiedMinutes},rank,jobId:result.jobId,
        modifiers:task.modifiers,groupRealPlayers:count,accountAgeMs:7*86400000,afkMs:result.afkMs}).money);
    }
    assert.equal(f.events.length,2);
  }
});
