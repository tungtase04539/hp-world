import test, { before, after, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { bootTestServer, testConfig, getJson } from './helpers/client.mjs';
import { guest, connectPlayer, post, sleep } from './core_util.mjs';
import { FEATURES } from '../src/main.js';
import { whenI1Ready } from '../src/game/v2/integration/server.js';
import { ledger } from '../src/game/quest3_store.js';
import { history } from '../src/game/jobs4/pay.js';
import { loadTables } from '../../tests/v2/harness.mjs';
import { dailyCap, shiftPay } from '../../js/shared/v2/econ.js';
import { V2_CLOCK_EPOCH_MS, realMsUntilGameHour, vnDay } from '../../js/shared/v2/clock.js';
import { createRecorder } from '../../js/shared/v2/jobs/port/common.js';
import { shipStevedoreReplayTask, gradeShipSignal } from '../../js/shared/v2/jobs/port/ship_shift.js';
import { scoreStevedoreRole } from '../../js/shared/v2/jobs/port/stevedore.js';
import { BUS_EVENTS, validateBusEvent } from '../../js/shared/v2/bus_events.js';
import { S2C } from '../../js/shared/protocol.js';

const tables = loadTables(), cap = dailyCap(tables.economy, 0);
const fixtureAt = Math.ceil(V2_CLOCK_EPOCH_MS + realMsUntilGameHour(V2_CLOCK_EPOCH_MS, 8));
const fixtureKey = 'nxzcap:fixture:history';
let server, dir, at = fixtureAt, state, request = 0, originalNow;
const actors = [], players = [], events = [], validators = [];
let oldVapid, off;

async function until(predicate, label) {
  const deadline = performance.now() + 5000;
  while (performance.now() < deadline) {
    if (await predicate()) return;
    await sleep(10);
  }
  assert.fail(label + ' timed out');
}

before(async () => {
  // Fixture declaration (all seeded BEFORE the test body): two real adult
  // guests, fresh account timestamps, boc_xep XP=10500, a two-member party,
  // saved spawns at (0,0), and ONE job_wage history row of cap-10 for actor 0.
  // No task, proof, shift, result, request receipt or payout is fabricated.
  const prefix = process.env.OUT ? process.env.OUT + '/nxzcap-fixture-'
    : fileURLToPath(new URL('../../.nxzcap-fixture-', import.meta.url));
  dir = await fs.mkdtemp(prefix);
  oldVapid = process.env.HP_PLATFORM_VAPID_FILE;
  process.env.HP_PLATFORM_VAPID_FILE = dir + '/test-vapid.json';
  // Date alone supplies deterministic auth/limiter dates. Network timers and
  // performance deadlines stay real. app.nowMs is the declared job/WS clock.
  mock.timers.enable({ apis: ['Date'], now: at });
  const config = { ...testConfig({ TRANSPORT: 'ws', INVITE_REQUIRED: 'false', QUEST3_ENABLED: 'true',
    DATA_DIR: dir, RELOCATE_RADIUS_M: '0' }), v2: { enabled: true } };
  server = await bootTestServer({}, { config, features: FEATURES });
  originalNow = server.app.nowMs;
  server.app.nowMs = () => at;
  await whenI1Ready(server.app);
  for (let i = 0; i < 2; i++) {
    const auth = await guest(server, 'NguoiCa' + i);
    actors.push(auth);
    await server.app.db.query('UPDATE accounts SET created_at=$2 WHERE id=$1',
      [auth.account.id, new Date(at - 3600000)]);
    await server.app.db.query('UPDATE characters SET pos_x=0,pos_z=0,yaw=0 WHERE account_id=$1', [auth.account.id]);
    await server.app.db.query("INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,'boc_xep',10500,10)", [auth.account.id]);
  }
  const party = await server.app.db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id', [actors[0].account.id]);
  for (const auth of actors) await server.app.db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)', [auth.account.id, party.id]);
  await server.app.db.tx(async q => {
    await ledger(q, actors[0].account.id, fixtureKey, 'job_wage', cap - 10, 'boc_xep', 'income');
    // SQL now() is independent of the injected job clock. Only this declared
    // prerequisite row receives the fixture timestamp, before any live action.
    await q.query('UPDATE wallet_ledger SET created_at=$2 WHERE idempotency_key=$1', [fixtureKey, new Date(at)]);
  });
  for (let i = 0; i < actors.length; i++) await connect(i);
  off = server.app.get('v2bus').on('v2.shift.done', payload => {
    validators.push(validateBusEvent('v2.shift.done', payload)); events.push(payload);
  });
}, { timeout: 240000 });

after(async () => {
  off?.();
  for (const p of players) await p?.c.terminate();
  if (server) {
    server.app.nowMs = originalNow;
    await server.app.stop('nxzcap-test');
    assert.equal(server.app.timers.count, 0);
  }
  mock.timers.reset();
  if (oldVapid === undefined) delete process.env.HP_PLATFORM_VAPID_FILE;
  else process.env.HP_PLATFORM_VAPID_FILE = oldVapid;
  if (dir) await fs.rm(dir, { recursive: true, force: true });
});

async function connect(i) {
  const p = await connectPlayer(server, 'NguoiCa' + i, { auth: actors[i] });
  players[i] = p;
  await p.c.op(S2C.SNAPSHOT);
  await acceptedState(i);
}
async function acceptedState(i) {
  const p = players[i], s = server.app.get('sessions').byAccount.get(actors[i].account.id);
  p.c.state({ x: p.welcome.spawn.x, z: p.welcome.spawn.z, clientMs: at & 65535 });
  await until(() => s.lastAcceptT >= at && s.lastAcceptT >= s.connectedAt, 'real WS STATE acceptance');
  assert.equal(s.v.pending, false); assert.equal(s.v.extraFlags, 0);
}
async function advance(target) {
  assert.ok(target >= at);
  at = target; mock.timers.setTime(at);
  for (let i = 0; i < players.length; i++) await acceptedState(i);
}
async function call(op, i = 0, fields = {}) {
  const body = op === 'create' ? fields : { shiftId: state.shiftId, ...(op === 'state' ? {}
    : { revision: state.revision, reqId: 'nxzcap:' + ++request }), ...fields };
  const response = op === 'state'
    ? await getJson(server.game + '/v1/jobs4/port/state?shiftId=' + body.shiftId,
      { headers: { authorization: 'Bearer ' + actors[i].accessToken } })
    : await post(server, '/v1/jobs4/port/' + op, body, { authorization: 'Bearer ' + actors[i].accessToken });
  assert.equal(response.status, 200, op + ': ' + JSON.stringify(response.body));
  state = response.body.state;
  return { body, response: response.body };
}
function trace(task, raw) {
  const recorder = createRecorder({ task });
  for (const input of raw) assert.equal(recorder.record(input).ok, true);
  const log = recorder.snapshot().events;
  const score = scoreStevedoreRole(log, shipStevedoreReplayTask(task));
  assert.equal(score.valid, true, JSON.stringify(score));
  return { log, actions: score.milestones.map((m, i) => task.role === 'chang_buoc'
    ? { kind: 'corner', role: task.role, containerId: m.containerId, atMs: m.atMs, corner: m.sequence }
    : { kind: 'signal', role: task.role, containerId: m.containerId, atMs: m.atMs, signal: log[i].payload.c, signalId: m.id }) };
}
async function receipt(taskId) {
  // Real persisted receipt reader, through the ordinary authenticated HTTP API.
  const r = await getJson(server.game + '/v1/jobs4', { headers: { authorization: 'Bearer ' + actors[0].accessToken } });
  assert.equal(r.status, 200);
  const result = r.body.tasks.find(t => t.taskId === taskId)?.result;
  assert.ok(result, 'ordinary jobs4 state reads the committed port receipt');
  return result;
}

test('NXZCAP normal FEATURES port route: near-cap receipt survives same submit and forced reconnect once',
  { timeout: 290000 }, async t => {
  assert.equal(cap, 1500000);
  assert.deepEqual(await history(server.app.db, actors[0].account.id, 'boc_xep', at),
    { earnedToday: cap - 10, minutesWorkedToday: 0 });
  t.diagnostic('NXZCAP_FIXTURE ' + JSON.stringify({ beforeBody: true, guests: 2, earnedToday: cap - 10,
    source: 'job_wage', seededAt: new Date(fixtureAt).toISOString(), vnDay: vnDay(fixtureAt), xp: 10500 }));
  await call('create', 0, { role: 'ra_hieu', reqId: 'nxzcap:create' });
  await call('join', 1, { role: 'chang_buoc' }); await call('start');
  const shiftId = state.shiftId, start = state.deadlines.roundStartedAtMs;
  const stored = await server.app.db.one('SELECT state FROM v2_jobs4_mixed_shift WHERE id=$1', [shiftId]);
  const crew = stored.state.port.active.members;
  assert.equal(crew.length, 2, 'both real guests started the round');
  assert.ok(crew.every(m => typeof m.deviceKey === 'string' && m.deviceKey.length > 0),
    'NXZDEV supplies trusted device keys for both guests');
  const crewDevices = new Set(crew.map(m => m.deviceKey));
  assert.equal(crewDevices.size, 2, 'the fixture has two distinct trusted devices');
  const round = JSON.parse(stored.state.port.taskJson).rounds[0];
  const track = round.npcScript.filter(a => ['crane_locked','crane_lifted','crane_placed'].includes(a.kind))
    .map(a => ({ ...round.craneTrack.track.find(p => p.atMs === a.atMs), atMs: a.atMs }));
  const signal = trace(round.roleTasks.ra_hieu, round.roleTasks.ra_hieu.signals.map(cue => {
    const atMs = cue.cueAtMs + 750, grade = gradeShipSignal(track, { atMs, signal: cue.kind });
    assert.notEqual(grade.ok, false);
    return { atMs, kind: 'tap', payload: { c: grade.expected, id: cue.id } };
  }));
  const corners = trace(round.roleTasks.chang_buoc, round.npcScript.filter(a => a.kind === 'corner')
    .map(a => ({ atMs: a.atMs, kind: 'tap', payload: { c: 'corner', id: `${a.containerId}_pin_${a.corner}` } })));
  const traces = [signal, corners];
  async function progress(target) {
    while (target - at > 25000) {
      await advance(at + 25000);
      for (let i = 0; i < 2; i++) await call('state', i);
    }
    await advance(target);
  }
  for (const { i, action } of traces.flatMap((trace, i) => trace.actions.map(action => ({ i, action })))
    .sort((a, b) => a.action.atMs - b.action.atMs)) {
    await progress(start + action.atMs);
    await call('action', i, { round: 1, action });
  }
  await progress(start + round.durationMs);
  for (let i = 0; i < 2; i++) await call('state', i);
  const task = await server.app.db.one('SELECT task_id FROM v2_jobs4_mixed_member WHERE shift_id=$1 AND account_id=$2', [shiftId, actors[0].account.id]);
  await call('submit', 0, { round: 1, events: signal.log });
  const submitted = await call('submit', 1, { round: 1, events: corners.log });
  const first = await receipt(task.task_id);
  assert.equal(first.valid, true); assert.ok(first.money > 10); assert.ok(first.jobXp > 0);
  // NXZDEV hydrates both guests' devices. The two-device crew bonus also
  // applies when this shift crosses the SOFT daily cap (CONTRACTS.md:31).
  assert.equal(first.groupRealPlayers, 2);
  const active = stored.state.port.active.members.find(m => m.accountId === actors[0].account.id);
  assert.equal(first.money, shiftPay(tables.economy, { rank: active.rank, seconds: first.verifiedMinutes * 60,
    quality: first.quality, modifiers: active.modifiers, groupRealPlayers: 2,
    earnedToday: cap - 10, minutesWorkedToday: 0, dailyCap: cap, afkMs: first.afkMs }));
  // Run the replay/reconnect proof even on base, before asserting the new flag.
  const duplicate = await call('submit', 1, submitted.body);
  assert.equal(duplicate.response.replay, true);
  assert.deepEqual(await receipt(task.task_id), first);
  const oldConnection = server.app.get('sessions').byAccount.get(actors[1].account.id).conn;
  await players[1].c.terminate(); await connect(1);
  assert.notEqual(server.app.get('sessions').byAccount.get(actors[1].account.id).conn, oldConnection,
    'forced reconnect uses a new real WebSocket connection');
  const retried = await call('submit', 1, submitted.body);
  assert.equal(retried.response.replay, true);
  const final = await receipt(task.task_id);
  assert.deepEqual(final, first, 'money, flags and receipt revision are identical');
  const paid = await server.app.db.one('SELECT flags,result,revision,wage FROM v2_jobs4_task WHERE task_id=$1', [task.task_id]);
  assert.deepEqual(paid.result, first); assert.deepEqual(paid.flags, first.flags);
  assert.equal(Number(paid.revision), first.revision); assert.equal(Number(paid.wage), first.money);
  const rows = (await server.app.db.query('SELECT amount FROM wallet_ledger WHERE idempotency_key=$1', ['job4:' + task.task_id])).rows;
  assert.equal(rows.length, 1); assert.equal(Number(rows[0].amount), first.money);
  assert.equal(events.filter(e => e.shiftId === task.task_id).length, 1);
  assert.ok(validators.length > 0); assert.ok(validators.every(v => v === true));
  assert.deepEqual(Object.keys(events.find(e => e.shiftId === task.task_id)).sort(), Object.keys(BUS_EVENTS['v2.shift.done'].fields).sort());
  assert.equal(Object.hasOwn(first, 'dailyCap'), false, 'committed receipt stores flags, not planner details');
  assert.equal(Object.hasOwn(first, 'dailyRoomBefore'), false);
  t.diagnostic('NXZCAP_ROUTE ' + JSON.stringify({ measured: true, money: first.money, flags: first.flags,
    revision: first.revision, ledgerRows: rows.length, valid: first.valid, groupRealPlayers: first.groupRealPlayers,
    crewDeviceCount: crewDevices.size,
    busValid: validators.every(v => v === true), identicalAfterReplay: true, identicalAfterReconnect: true }));
  assert.deepEqual(first.flags, ['daily_cap_crossed'], 'missing durable daily-cap receipt record');
});
