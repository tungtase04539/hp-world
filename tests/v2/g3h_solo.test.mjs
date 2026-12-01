import test from 'node:test';
import assert from 'node:assert/strict';
import { createSoloPortJobs4, createSoloPortTransport } from '../../js/v2/solo/port.js';
import { createSoloJobs4 } from '../../js/v2/solo/jobs4.js';
import { portPlugins, portJobContext } from '../../js/shared/v2/jobs/port/index.js';
import { createRecorder } from '../../js/shared/v2/jobs/port/common.js';
import { planShipSettlement } from '../../js/shared/v2/jobs/port/ship_settle.js';
import { createMemorySoloStore, loadTables, seededRandom } from './harness.mjs';
import { V2_CLOCK_EPOCH_MS, GAME_DAY_S } from '../../js/shared/v2/clock.js';
const tables = loadTables(), epoch = Math.ceil(V2_CLOCK_EPOCH_MS + GAME_DAY_S * 1000 / 3);
function fixture() {
  const store = createMemorySoloStore(); let at = epoch, serial = 0;
  const ctx = { canPlay: true, age: '18+', playedMinutesToday: 0, accountCreatedAt: epoch - 96 * 3600000 };
  const opts = { store, tables, now: () => at, rng: seededRandom(73) };
  let service = createSoloPortJobs4(opts);
  const f = { store, ctx, opts, get service() { return service; }, setNow: n => at = n, now: () => at,
    reload: () => service = createSoloPortJobs4(opts), req: () => 'test-' + ++serial };
  f.create = (role = 'ra_hieu', reqId = f.req()) => service.shipShift.create('solo', { role, reqId }, ctx);
  f.command = (op, state, extra = {}) => service.shipShift[op]('solo', { shiftId: state.shiftId, revision: state.revision, reqId: f.req(), ...extra }, ctx);
  f.read = state => service.shipShift.state('solo', { shiftId: state.shiftId }, ctx).state;
  return f;
}
function playRound(f, state) {
  const original = state, task = state.task, recorder = createRecorder({ task });
  function advance(to) {
    for (let at = f.now() + 20000; at < to; at += 20000) { f.setNow(at); state = f.read(state); }
    f.setNow(to); state = f.read(state);
  }
  for (const op of task.signals) {
    const atMs = op.cueAtMs + 750;
    advance(original.deadlines.roundStartedAtMs + atMs);
    assert.equal(recorder.record({ atMs, kind: 'tap', payload: { c: op.kind, id: op.id } }).ok, true);
    state = f.command('action', state, { round: state.round, action: { kind: 'signal', role: 'ra_hieu', containerId: op.containerId, atMs, signal: op.kind, signalId: op.id } }).state;
  }
  advance(original.deadlines.playUntilMs);
  const body = { shiftId: state.shiftId, round: state.round, revision: state.revision, reqId: f.req(), events: recorder.snapshot().events };
  const response = f.service.shipShift.submit('solo', body, f.ctx);
  return { response, body, original };
}

test('G3h solo six separate rounds use real G3f settlement, G2 wallet/XP and durable exact receipts', () => {
  const f = fixture(), createBody = { role: 'ra_hieu', reqId: 'lost-create' };
  const created = f.service.shipShift.create('solo', createBody, f.ctx);
  assert.equal(f.service.shipShift.create('solo', createBody, f.ctx).replay, true);
  assert.throws(() => f.service.shipShift.create('solo', { ...createBody, role: 'chang_buoc' }, f.ctx), /idempotency_conflict/);
  assert.equal(created.state.members.filter(m => m.npc).length, 3);
  let state = f.command('start', created.state).state, total = 0, xp = 0;
  for (let round = 1; round <= 6; round++) {
    assert.equal(state.round, round);
    const played = playRound(f, state); state = played.response.state;
    const privateShift = f.store.get('v2.jobs4.port.solo').shifts[0];
    const entry = privateShift.plans.at(-1), proof = privateShift.state.roundResults.at(-1).result.roles.ra_hieu;
    assert.equal(entry.round, round); assert.equal(proof.valid, true, JSON.stringify(proof));
    const reservation = f.service.state().tasks.find(t => t.portRound === round);
    const expected = planShipSettlement({ tables, members: [{ accountId: 'solo', role: 'ra_hieu', verified: true, evaluation: proof,
      xp, deviceId: 'solo', afkMs: 0, earnedToday: total, minutesWorkedToday: f.service.state().tasks.filter(t => t.portRound < round).reduce((n,t) => n+t.result.verifiedMinutes,0),
      accountAgeMs: f.now() - f.ctx.accountCreatedAt, playedMinutesToday: 0, isMinor: false, modifiers: reservation.modifiers }] });
    assert.deepEqual(entry.plan, expected);
    assert.ok(reservation.result.money > 0); assert.ok(reservation.result.jobXp > 0);
    assert.equal(expected.members[0].groupRealPlayers, 1); assert.equal(expected.members[0].groupBonus, 0);
    total += expected.money; xp += expected.jobXp;
    const before = f.store.get('v2.jobs4.pendingWallet'); f.reload();
    assert.equal(f.service.shipShift.submit('solo', played.body, f.ctx).replay, true);
    assert.equal(f.store.get('v2.jobs4.pendingWallet'), before);
    assert.equal(f.service.state().pendingWallet, total); assert.equal(f.service.state().jobs.find(j => j.jobId === 'boc_xep').xp, xp);
    assert.equal(f.service.state().tasks.filter(t => t.status === 'accepted').length, round < 6 ? 1 : 0);
  }
  assert.equal(state.status, 'done'); assert.equal(state.task, null); assert.equal(state.roundResults.length, 6);
  assert.equal(f.store.get('v2.jobs4.port.solo').shifts[0].settled.length, 6);
});

test('G3h reserves the real G2 slot, raw ordinary bypass cannot pay, cancellation releases once', () => {
  const f = fixture(), raw = createSoloJobs4({ ...f.opts, plugins: portPlugins });
  const offer = f.service.offers('solo', f.ctx).find(o => o.jobId === 'boc_xep');
  let state = f.command('start', f.create().state).state;
  const reservation = f.service.state().tasks.find(t => t.status === 'accepted');
  assert.equal(reservation.task.kind, 'ca_tau_round');
  assert.throws(() => raw.accept('solo', { taskId: offer.taskId, reqId: 1 }, portJobContext(tables, f.ctx)), /not_eligible/);
  assert.throws(() => raw.finish('solo', { taskId: reservation.taskId, reqId: 2, events: [] }, f.ctx), /not_eligible/);
  assert.throws(() => f.service.finish('solo', { taskId: reservation.taskId, reqId: 2, events: [] }, f.ctx), /not_eligible/);
  const cancel = { shiftId: state.shiftId, revision: state.revision, reqId: 'cancel' };
  state = f.service.shipShift.cancel('solo', cancel, f.ctx).state;
  f.reload(); assert.equal(f.service.shipShift.cancel('solo', cancel, f.ctx).replay, true);
  assert.equal(f.service.state().tasks.find(t => t.taskId === reservation.taskId).revision, 2);
  assert.equal(raw.accept('solo', { taskId: offer.taskId, reqId: 1 }, portJobContext(tables, f.ctx)).accepted, true);
  assert.throws(() => f.create(), /not_eligible/);
});

test('G3h solo role ranks come from G2 XP; wire exact keys/redaction, stale revision and account access', async () => {
  const f = fixture();
  assert.throws(() => f.service.shipShift.create('solo', { role: 'lai_cau', reqId: 'rank' }, { ...f.ctx, rank: 'chu', xp: 999999 }), /forbidden/);
  f.store.set('v2.jobs4.account.solo', { tasks: [], xp: { lai_cau: 800, xe_tai: 3500 }, serial: 0 });
  const created = f.create('lai_cau'); assert.equal(created.state.roundCount, 6);
  assert.throws(() => f.service.shipShift.state('other', { shiftId: created.state.shiftId }, f.ctx), /not_found/);
  assert.throws(() => f.service.shipShift.state('solo', { shiftId: 'wrong-kind' }, f.ctx), /not_found/);
  const state = f.command('start', created.state).state;
  assert.equal(state.task.rank, 'tho'); assert.equal(state.members.length, 4);
  for (const secret of ['receipts', 'logsByRole', 'deviceId', 'seed', 'basis']) assert.equal(Object.hasOwn(state, secret), false);
  assert.equal(Object.hasOwn(state, 'settlement'), false);
  assert.throws(() => f.command('cancel', created.state), /stale_revision/);
  assert.throws(() => f.service.shipShift.create('solo', { role: 'ra_hieu', reqId: 'c', seed: 3 }, f.ctx), /bad_request/);
  const transport = createSoloPortTransport(f.service, { context: () => f.ctx });
  assert.deepEqual(await transport.state({ shiftId: 'missing' }), { error: 'not_found' });
});

test('G3h solo synchronous transaction rolls back state, G2 reservation, receipts, wallet and XP together', () => {
  const f = fixture(), created = f.create();
  const before = { port: f.store.get('v2.jobs4.port.solo'), account: f.store.get('v2.jobs4.account.solo') };
  const store = { get: f.store.get, set: f.store.set, tx: work => f.store.tx(q => {
    const result = work(q); assert.equal(Boolean(result?.then), false); throw Error('disk_failure');
  }) };
  const broken = createSoloPortJobs4({ ...f.opts, store });
  assert.throws(() => broken.shipShift.start('solo', { shiftId: created.state.shiftId, revision: 0, reqId: 'start' }, f.ctx), /disk_failure/);
  assert.deepEqual(f.store.get('v2.jobs4.port.solo'), before.port); assert.deepEqual(f.store.get('v2.jobs4.account.solo'), before.account);
  const state = f.command('start', created.state).state;
  f.setNow(state.deadlines.deadlineMs);
  const beforeFinal = { port: f.store.get('v2.jobs4.port.solo'), account: f.store.get('v2.jobs4.account.solo'), money: f.store.get('v2.jobs4.pendingWallet') };
  assert.throws(() => broken.shipShift.state('solo', { shiftId: state.shiftId }, f.ctx), /disk_failure/);
  assert.deepEqual(f.store.get('v2.jobs4.port.solo'), beforeFinal.port); assert.deepEqual(f.store.get('v2.jobs4.account.solo'), beforeFinal.account); assert.equal(f.store.get('v2.jobs4.pendingWallet'), beforeFinal.money);
});

test('G3h solo late polls preserve takeover and finalization rechecks age, deadlines, input AFK and next-round windows', () => {
  const f = fixture(); let state = f.command('start', f.create().state).state;
  f.setNow(f.now() + 60001); state = f.read(state);
  assert.equal(state.members.find(m => m.accountId === 'solo').npc, true); assert.equal(state.task, null);
  f.setNow(state.deadlines.deadlineMs); state = f.read(state);
  assert.equal(state.status, 'cancelled'); assert.equal(f.service.state().pendingWallet, 0);
  assert.equal(f.service.state().tasks.filter(t => t.status === 'accepted').length, 0);
  const g = fixture(); state = g.command('start', g.create().state).state;
  g.ctx.dailyLimitReached = true;
  assert.throws(() => g.command('submit', state, { round: 1, events: [] }), /not_eligible/);
  g.setNow(state.deadlines.deadlineMs); state = g.read(state);
  assert.equal(state.status, 'cancelled'); assert.equal(g.service.state().pendingWallet, 0);
});
