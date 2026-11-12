import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoloJobs4} from '../../js/v2/solo/jobs4.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {JOB_XP_THRESHOLDS} from '../../js/shared/jobs3.js';
import {definePlugin} from '../../js/shared/v2/jobs_api.js';
import {createJobHost, settle} from '../../js/shared/v2/jobs/host.js';
import {GAME_DAY_S, V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
import {createMemorySoloStore, loadTables, seededRandom} from './harness.mjs';
import {dummyPlugin, goodEvents} from './fixtures/dummy_plugin.mjs';

const tables = loadTables();
const accountKey = 'v2.jobs4.account.solo', pendingKey = 'v2.jobs4.pendingWallet';
const workerXp = JOB_XP_THRESHOLDS[3], foremanXp = JOB_XP_THRESHOLDS[6], ownerXp = JOB_XP_THRESHOLDS[9];
const atHour = hour => Math.ceil(V2_CLOCK_EPOCH_MS + GAME_DAY_S * 1000 * hour / 24);

function fixture({raw = createMemorySoloStore(), jobId = dummyPlugin.id, at = atHour(12), flags = {}} = {}) {
  let draws = 0, transactions = 0, depth = 0;
  const random = seededRandom(266), offerInputs = [], acceptInputs = [], generated = [];
  const control = {offer: (_q, input) => ({policyRank: input.rank, terms: {fee: 17}}), pluginReason: null, invalidRandom: null};
  const store = {...raw, tx(fn) {
    transactions++;
    return raw.tx(q => { depth++; try { return fn(q); } finally { depth--; } });
  }};
  const wallet = createSoloWallet({store, tables, now: () => at});
  assert.equal(wallet.credit('nx266:history', 500, 'job4_wage').ok, true);
  store.set(pendingKey, 73);
  const plugin = definePlugin({...dummyPlugin, id: jobId, acceptPolicy: 'required', makeTask(seed, rank, ctx) {
    assert.equal(depth, 1, 'task generation belongs to the offer transaction');
    generated.push({seed, rank, ctx: structuredClone(ctx)});
    if (control.pluginReason) return {ok: false, code: control.pluginReason};
    return {...dummyPlugin.makeTask(seed, rank, ctx), policyRank: ctx.policyRank, terms: ctx.terms};
  }});
  const policies = {[jobId]: {
    offerContext(q, input) {
      assert.equal(q, raw); assert.equal(depth, 1); assert.ok(Object.isFrozen(input));
      offerInputs.push(input);
      return control.offer(q, input);
    },
    accept(q, input) {
      assert.equal(q, raw); assert.equal(depth, 1); assert.ok(Object.isFrozen(input.task));
      acceptInputs.push(input);
    },
  }};
  const rng = () => { draws++; return control.invalidRandom ?? random(); };
  const build = (registered = true) => createSoloJobs4({store, wallet, tables, plugins: registered ? [plugin] : [],
    policies: registered ? policies : {}, now: () => at, rng, flags});
  let jobs = build();
  const ctx = {canPlay: true, age: '18+', playedMinutesToday: 0, accountCreatedAt: at, venues: [], weather: {rain: false}};
  return {
    store, wallet, plugin, control, ctx, offerInputs, acceptInputs, generated, flags,
    get jobs() { return jobs; }, get draws() { return draws; }, get transactions() { return transactions; },
    offer: () => jobs.offers('solo', ctx).find(row => row.jobId === jobId),
    data: () => store.get(accountKey),
    xp(value) { const data = store.get(accountKey) ?? {tasks: [], xp: {}, serial: 0}; data.xp[jobId] = value; store.set(accountKey, data); },
    advance(ms) { at += ms; }, setHour(hour) { at = atHour(hour); },
    reopen(registered = true) { jobs = build(registered); },
    snapshot: () => structuredClone({account: store.get(accountKey), pending: store.get(pendingKey), wallet: store.get('v2.wallet')}),
  };
}

function retired(f, old) {
  assert.deepEqual(f.data().tasks.find(task => task.taskId === old.taskId), {...old, status: 'expired', revision: old.revision + 1});
}
function agrees(f, offer, rank) {
  const saved = f.data().tasks.find(task => task.taskId === offer.taskId);
  assert.equal(offer.rank, rank); assert.equal(saved.rank, rank); assert.equal(saved.task.rank, rank);
  assert.equal(saved.task.policyRank, rank); assert.equal(saved.task.seed, saved.seed);
  assert.equal(f.generated.at(-1).rank, rank); assert.equal(f.offerInputs.at(-1).rank, rank);
  return saved;
}
function refuseOld(f, old) {
  const before = f.snapshot();
  assert.throws(() => f.jobs.accept('solo', {taskId: old.taskId, reqId: 1}, f.ctx), /not_eligible/);
  assert.deepEqual(f.snapshot(), before);
}

for (const [xp, rank] of [[workerXp, 'tho'], [foremanXp, 'tho_ca']]) {
  test(`NX266 apprentice offer refreshes to earned ${rank} before accept`, () => {
    const f = fixture(), first = f.offer(), old = f.data().tasks[0];
    assert.equal(first.rank, 'hoc_viec'); assert.equal(first.task.rank, 'hoc_viec');
    f.xp(xp);
    const before = f.snapshot(), tx = f.transactions, fresh = f.offer();
    assert.notEqual(fresh.taskId, first.taskId, 'a changed earned rank must replace the unaccepted task identity');
    assert.equal(f.transactions, tx + 1); assert.equal(fresh.available, true);
    assert.equal(f.data().tasks.length, 2); assert.equal(f.data().serial, 2); assert.equal(f.draws, 2);
    const saved = agrees(f, fresh, rank); retired(f, old);
    assert.deepEqual(saved.task.terms, {fee: 17});
    assert.deepEqual(f.snapshot().wallet, before.wallet); assert.equal(f.snapshot().pending, before.pending);
    assert.deepEqual(f.data().xp, before.account.xp);
    const expected = seededRandom(266); expected();
    assert.equal(fresh.seed, Math.floor(expected() * 0x100000000));
    refuseOld(f, old);
    assert.equal(f.jobs.accept('solo', {taskId: fresh.taskId, reqId: 2}, f.ctx).accepted, true);
    assert.equal(f.acceptInputs.length, 1); assert.equal(f.acceptInputs[0].rank, fresh.rank);
    assert.deepEqual(f.acceptInputs[0].task, fresh.task);
  });
}

test('NX266 venue gain and loss at authored level ten each retire one offer', () => {
  const f = fixture(); f.xp(ownerXp);
  const foreman = f.offer(), oldForeman = f.data().tasks[0]; agrees(f, foreman, 'tho_ca');
  f.ctx.venues = [foreman.jobId];
  const owner = f.offer(), oldOwner = f.data().tasks.at(-1);
  assert.notEqual(owner.taskId, foreman.taskId); agrees(f, owner, 'chu'); retired(f, oldForeman);
  f.ctx.venues = [];
  const fresh = f.offer();
  assert.notEqual(fresh.taskId, owner.taskId); agrees(f, fresh, 'tho_ca'); retired(f, oldOwner);
  assert.equal(f.data().tasks.length, 3); assert.equal(f.data().serial, 3); assert.equal(f.draws, 3);
  refuseOld(f, oldForeman); refuseOld(f, oldOwner);
  f.jobs.accept('solo', {taskId: fresh.taskId, reqId: 3}, f.ctx);
  assert.equal(f.acceptInputs[0].rank, 'tho_ca');
});

test('NX266 stable rank and repeated refresh calls keep identity, terms and RNG position', () => {
  const f = fixture(), first = f.offer(), old = f.data().tasks[0];
  f.xp(JOB_XP_THRESHOLDS[2]); f.ctx.venues = [first.jobId];
  for (let i = 0; i < 5; i++) {
    const same = f.offer(); assert.equal(same.taskId, first.taskId); assert.equal(same.level, 3);
    assert.deepEqual(same.task, first.task); assert.equal(same.expiresAt, first.expiresAt);
  }
  assert.deepEqual(f.data().tasks, [old]); assert.equal(f.draws, 1); assert.equal(f.offerInputs.length, 1);
  f.xp(workerXp); const fresh = f.offer(), saved = f.snapshot();
  assert.notEqual(fresh.taskId, first.taskId);
  for (let i = 0; i < 5; i++) assert.deepEqual(f.offer(), fresh);
  assert.deepEqual(f.snapshot(), saved); assert.equal(f.draws, 2); assert.equal(f.generated.length, 2);
});

test('NX266 authored rank cap keeps a venue change from rerolling a stable offer', () => {
  const f = fixture({jobId: 'nghe_si'}); f.xp(ownerXp);
  const first = f.offer(); assert.equal(first.rank, 'tho');
  f.ctx.venues = [first.jobId]; assert.deepEqual(f.offer(), first);
  assert.equal(f.draws, 1); assert.equal(f.generated.length, 1);
});

for (const transition of ['promotion', 'venue_gain', 'venue_loss']) {
  test(`NX266 accepted task keeps original rank and terms through ${transition}`, () => {
    const f = fixture();
    if (transition !== 'promotion') f.xp(ownerXp);
    if (transition === 'venue_loss') f.ctx.venues = [dummyPlugin.id];
    const offer = f.offer(); f.jobs.accept('solo', {taskId: offer.taskId, reqId: 1}, f.ctx);
    const accepted = f.data().tasks[0];
    if (transition === 'promotion') f.xp(workerXp);
    else f.ctx.venues = transition === 'venue_gain' ? [offer.jobId] : [];
    const before = f.snapshot();
    f.control.offer = () => { throw Error('accepted_task_must_not_rerun_policy'); };
    for (let i = 0; i < 3; i++) {
      const same = f.offer(); assert.equal(same.taskId, offer.taskId); assert.equal(same.rank, accepted.rank);
      assert.equal(same.status, 'accepted'); assert.deepEqual(same.task, accepted.task);
    }
    assert.deepEqual(f.snapshot(), before); assert.deepEqual(f.data().tasks[0], accepted);
    assert.equal(f.draws, 1); assert.equal(f.offerInputs.length, 1); assert.equal(f.acceptInputs.length, 1);
    assert.equal(f.jobs.accept('solo', {taskId: offer.taskId, reqId: 2}, f.ctx).accepted, true);
    assert.equal(f.acceptInputs.length, 1);
    assert.equal(f.jobs.state().jobs.find(row => row.jobId === offer.jobId).xp, transition === 'promotion' ? workerXp : ownerXp);
    if (transition === 'promotion') {
      f.advance(240000);
      const events = goodEvents(accepted.task), result = f.jobs.finish('solo', {taskId: offer.taskId, reqId: 3, events}, f.ctx);
      const evaluation = createJobHost({tables, plugins: [f.plugin]}).evaluate({jobId: offer.jobId, task: accepted.task, events, elapsedS: 240});
      const expected = settle(tables, {evaluation, jobId: offer.jobId, rank: accepted.rank, modifiers: accepted.modifiers,
        accountAgeMs: 240000, earnedToday: 500});
      assert.equal(result.money, expected.money); assert.equal(result.jobXp, expected.jobXp);
      assert.equal(f.data().xp[offer.jobId], workerXp + expected.jobXp);
      assert.equal(f.store.get(pendingKey), 73 + expected.money);
    }
  });
}

test('NX266 refresh preserves completed receipt history, pending wages and unrelated XP', () => {
  const f = fixture(), first = f.offer();
  f.jobs.accept('solo', {taskId: first.taskId, reqId: 1}, f.ctx); f.advance(240000);
  f.jobs.finish('solo', {taskId: first.taskId, reqId: 2, events: goodEvents(first.task)}, f.ctx);
  const next = f.offer(), old = f.data().tasks.at(-1), data = f.data();
  data.xp.boc_xep = foremanXp; data.xp[first.jobId] = workerXp; f.store.set(accountKey, data);
  const before = f.snapshot(), history = f.wallet.history(), earned = f.jobs.state().earnedToday;
  const fresh = f.offer(); assert.notEqual(fresh.taskId, next.taskId); retired(f, old);
  assert.deepEqual(f.data().tasks[0], before.account.tasks[0]); assert.deepEqual(f.data().xp, before.account.xp);
  assert.deepEqual(f.wallet.history(), history); assert.deepEqual(f.snapshot().wallet, before.wallet);
  assert.equal(f.store.get(pendingKey), before.pending); assert.equal(f.jobs.state().earnedToday, earned);
});

test('NX266 current shift, sea gate and missing plugin hide and retire obsolete offers', () => {
  for (const reason of ['shift_closed', 'sea_closed', 'plugin_unavailable']) {
    const jobId = reason === 'shift_closed' ? 'boc_xep' : reason === 'sea_closed' ? 'ngu_dan_bien' : dummyPlugin.id;
    const f = fixture({jobId, at: atHour(21.99), flags: {seaOpen: true}});
    if (reason === 'shift_closed') f.xp(workerXp);
    f.offer(); const old = f.data().tasks[0];
    f.xp(reason === 'shift_closed' ? 0 : workerXp);
    if (reason === 'shift_closed') f.setHour(22.01);
    if (reason === 'sea_closed') f.flags.seaOpen = false;
    if (reason === 'plugin_unavailable') f.reopen(false);
    const unavailable = f.offer();
    assert.equal(unavailable.available, false); assert.equal(unavailable.reason, reason);
    assert.equal(unavailable.taskId, undefined); retired(f, old);
    for (let i = 0; i < 3; i++) assert.deepEqual(f.offer(), unavailable);
    assert.equal(f.draws, 1); assert.equal(f.data().serial, 1); refuseOld(f, old);
    if (reason === 'shift_closed') f.setHour(21.99);
    if (reason === 'sea_closed') f.flags.seaOpen = true;
    if (reason === 'plugin_unavailable') f.reopen();
    const fresh = f.offer(); assert.notEqual(fresh.taskId, old.taskId); assert.equal(fresh.available, true);
  }
});

test('NX266 unchanged offers respect a closed authored shift without another RNG draw', () => {
  const f = fixture({jobId: 'boc_xep', at: atHour(21.99)}), first = f.offer();
  f.setHour(22.01); const closed = f.offer();
  assert.equal(closed.available, false); assert.equal(closed.reason, 'shift_closed'); assert.equal(closed.taskId, undefined);
  assert.equal(f.draws, 1); assert.equal(f.data().tasks[0].taskId, first.taskId);
});

test('NX266 normal policy and plugin refusals retire the stale ID and retain existing reasons', () => {
  for (const refusal of ['policy', 'invalid_context', 'plugin']) {
    const f = fixture(); f.offer(); const old = f.data().tasks[0]; f.xp(workerXp);
    if (refusal === 'policy') f.control.offer = () => { throw Object.assign(Error('venue_required'), {status: 403}); };
    if (refusal === 'invalid_context') f.control.offer = () => [];
    if (refusal === 'plugin') f.control.pluginReason = 'plugin_refused';
    const unavailable = f.offer();
    assert.equal(unavailable.available, false);
    assert.equal(unavailable.reason, {policy: 'venue_required', invalid_context: 'offer_context_invalid', plugin: 'plugin_refused'}[refusal]);
    assert.equal(unavailable.taskId, undefined); retired(f, old); refuseOld(f, old);
    assert.equal(f.data().tasks.length, 1); assert.equal(f.data().serial, 1);
    f.control.offer = (_q, input) => ({policyRank: input.rank, terms: {fee: 17}}); f.control.pluginReason = null;
    const fresh = f.offer(); assert.notEqual(fresh.taskId, old.taskId); agrees(f, fresh, 'tho');
  }
});

function savedStorage() {
  const data = new Map(); let writes = 0;
  return {getItem: key => data.get(key) ?? null, setItem(key, value) { writes++; data.set(key, value); },
    get writes() { return writes; }, snapshot: () => JSON.stringify([...data])};
}

test('NX266 throwing or async refresh policy rolls back the entire store and persisted wallet', async () => {
  for (const mode of ['throw', 'async']) for (const persistent of [false, true]) {
    const storage = savedStorage(), raw = persistent ? createLocalSoloStore({storage}) : createMemorySoloStore();
    const f = fixture({raw}); f.offer(); const old = f.data().tasks[0]; f.xp(workerXp);
    const before = f.snapshot(), persisted = storage.snapshot();
    f.control.offer = q => {
      q.set(pendingKey, 999);
      assert.equal(f.wallet.debit('nx266:policy', 20, 'job4_rental').ok, true);
      if (mode === 'throw') throw Error('refresh_abort');
      return Promise.reject(Error('async_refresh_abort'));
    };
    assert.throws(f.offer, mode === 'throw' ? /refresh_abort/ : {message: 'policy_async', status: 500});
    assert.deepEqual(f.snapshot(), before); assert.equal(storage.snapshot(), persisted);
    f.control.offer = (_q, input) => ({policyRank: input.rank, terms: {fee: 17}});
    const fresh = f.offer(); assert.notEqual(fresh.taskId, old.taskId); retired(f, old); agrees(f, fresh, 'tho');
    assert.equal(f.data().serial, 2);
  }
  await new Promise(resolve => setImmediate(resolve));
});

test('NX266 invalid RNG during refresh rolls back retirement and every saved key', () => {
  for (const invalid of [NaN, Infinity, -0.01, 1]) {
    const storage = savedStorage(), f = fixture({raw: createLocalSoloStore({storage})});
    f.offer(); f.xp(workerXp); const before = f.snapshot(), persisted = storage.snapshot();
    f.control.invalidRandom = invalid;
    assert.throws(f.offer, {message: 'invalid_rng', status: 503});
    assert.deepEqual(f.snapshot(), before); assert.equal(storage.snapshot(), persisted);
    assert.equal(f.offerInputs.length, 1); assert.equal(f.generated.length, 1);
  }
});

test('NX266 a later job policy failure rolls back an earlier job refresh in the same transaction', () => {
  const raw = createMemorySoloStore(), f = fixture({raw}), first = f.offer(); f.xp(workerXp);
  const blocker = definePlugin({...dummyPlugin, id: 'tra_da'}), before = f.snapshot();
  const jobs = createSoloJobs4({store: raw, tables, plugins: [dummyPlugin, blocker], now: () => atHour(12), rng: seededRandom(267),
    policies: {tra_da: {offerContext() { throw Error('later_job_abort'); }}}});
  assert.throws(() => jobs.offers('solo', f.ctx), /later_job_abort/);
  assert.deepEqual(f.snapshot(), before); assert.equal(f.data().tasks[0].taskId, first.taskId);
});

test('NX266 refreshed offers and accepted terms survive a fresh persistent store wrapper', () => {
  const storage = savedStorage(), f = fixture({raw: createLocalSoloStore({storage})});
  const first = f.offer(), old = f.data().tasks[0]; f.xp(workerXp);
  const writes = storage.writes, fresh = f.offer();
  assert.notEqual(fresh.taskId, first.taskId); assert.equal(storage.writes, writes + 1); retired(f, old);
  const saved = f.snapshot(), beforeReload = storage.snapshot();
  const g = fixture({raw: createLocalSoloStore({storage})});
  assert.deepEqual(g.offer(), fresh); assert.equal(g.draws, 0); assert.deepEqual(g.snapshot(), saved);
  assert.equal(storage.snapshot(), beforeReload); refuseOld(g, old);
  g.jobs.accept('solo', {taskId: fresh.taskId, reqId: 1}, g.ctx);
  assert.equal(g.acceptInputs[0].rank, fresh.rank); assert.deepEqual(g.acceptInputs[0].task, fresh.task);
  const accepted = g.data().tasks.at(-1), h = fixture({raw: createLocalSoloStore({storage})});
  h.xp(foremanXp); assert.equal(h.offer().taskId, fresh.taskId); assert.equal(h.offer().rank, accepted.rank);
  assert.deepEqual(h.data().tasks.at(-1), accepted); assert.equal(h.draws, 0);
});
