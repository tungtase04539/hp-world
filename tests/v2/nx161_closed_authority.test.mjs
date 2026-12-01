import test from 'node:test';
import assert from 'node:assert/strict';
import { createSoloNeeds } from '../../js/v2/solo/needs.js';
import { createLocalSoloStore } from '../../js/v2/solo/store.js';
import { createSoloWallet } from '../../js/v2/solo/wallet.js';
import { advanceNeeds, initialNeeds, needsView, needsQualityMul, costKey } from '../../js/shared/v2/needs/daily_costs.js';
import { vnDay } from '../../js/shared/v2/clock.js';
import { loadTables } from './harness.mjs';

const tables = loadTables(undefined, ['economy', 'needs', 'houses', 'shops', 'fleet', 'foods']);
const epoch = Date.parse('2026-11-12T16:45:00Z'), dayMs = 86400000;
const meal = { kind: 'food', id: 'banh_mi_que', tasty: true, key: 'old:meal' };

function fixture({ viewerId = 'solo', played = 600 } = {}) {
  let at = epoch, failTransaction = false, refuseDebit = 0;
  const values = new Map(), writes = [];
  const io = { get: 0, set: 0, tx: 0 };
  const calls = { context: 0, playtime: 0, balance: 0, debit: 0, holdings: 0, onShort: 0, arguments: 0 };
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem(key, value) { values.set(key, value); writes.push({ key, value }); },
  };
  const local = createLocalSoloStore({ storage });
  // Observe calls and inject a failure inside the real store's rollback boundary.
  const store = {
    get(key) { io.get++; return local.get(key); },
    set(key, value) { io.set++; return local.set(key, value); },
    tx(fn) {
      io.tx++;
      const fail = failTransaction; failTransaction = false;
      return local.tx(() => {
        const result = fn(store);
        if (fail) throw new Error('injected_commit_failure');
        return result;
      });
    },
    status: local.status,
  };
  const wallet = createSoloWallet({ store, tables, now: () => at });
  const countedWallet = {
    balance() { calls.balance++; return wallet.balance(); },
    debit(key, amount) {
      calls.debit++;
      if (refuseDebit && --refuseDebit === 0) return { ok: false };
      return wallet.debit(key, amount);
    },
  };
  function make(id = viewerId) {
    const prefix = `v2needs:${id}:`;
    if (!store.get(prefix + 'state')) store.set(prefix + 'state', {
      ...initialNeeds(tables.needs, at), hunger: 64, energy: 41,
    });
    return createSoloNeeds({ store, wallet: countedWallet, tables, viewerId: id, now: () => at,
      context() { calls.context++; return { online: true, jobIdleMs: 0 }; },
      playtime: played === null ? null : { usedTodayS(id) {
        calls.playtime++; assert.equal(typeof id, 'string'); return played;
      } },
    });
  }
  function source(id, kind) {
    const rows = {
      home: { id: 'apartment', hold: 'rent' },
      place: { id: 'front', hold: 'rent', open: true },
      helper: { count: 1, level: 1, open: true },
      driver: { id: 'car', count: 1, open: true },
    };
    return {
      holdings(q, owner, day) {
        calls.holdings++; assert.strictEqual(q, store); assert.equal(owner, id); assert.equal(day, vnDay(at));
        return [{ ...rows[kind], ref: `${id}:${kind}` }];
      },
      onShort(q, owner, item) {
        calls.onShort++; assert.strictEqual(q, store); assert.equal(owner, id);
        q.set(`v2needs:${id}:fallbacks`, [...(q.get(`v2needs:${id}:fallbacks`) ?? []), item]);
      },
    };
  }
  function snapshot() {
    const raw = storage.getItem(local.status().key), data = JSON.parse(raw).data;
    return {
      raw, bytes: Buffer.byteLength(raw), writes: writes.length, data,
      needs: Object.fromEntries(Object.entries(data).filter(([key]) => key.startsWith('v2needs:'))),
      wallet: data['v2.wallet'], ledger: (data['v2.wallet']?.order ?? []).slice(-1000).reverse()
        .map(key => data['v2.wallet'].receipts[key]),
      receipts: Object.fromEntries(Object.entries(data).filter(([key]) => key.includes(':receipt:'))),
    };
  }
  return { store, wallet, calls, io, writes, make, source, snapshot,
    now: () => at, advance(ms) { at += ms; },
    failNextTransaction() { failTransaction = true; },
    refuseNthDebit(n) { refuseDebit = n; },
  };
}

function unchanged(f, before, label) {
  const after = f.snapshot();
  assert.ok(after.raw === before.raw, `${label}: stale call changed serialized storage bytes`);
  assert.deepEqual(after, before, `${label}: needs, played, days, wallet, ledger, receipts and write count`);
}

function refused(f, callback, before, label) {
  const calls = { ...f.calls }, io = { ...f.io };
  let error;
  try { callback(); } catch (caught) { error = caught; }
  unchanged(f, before, label);
  assert.ok(error instanceof Error, `${label}: closed command must throw`);
  assert.equal(error.message, 'solo_needs_closed', label);
  assert.equal(error.code, 'solo_needs_closed', label);
  assert.deepEqual(f.calls, calls, `${label}: no context, wallet, playtime, source or argument callbacks`);
  assert.deepEqual(f.io, io, `${label}: no store access or transaction`);
}

function staleCommands(f, api) {
  const { consume, sleep, heavyTask, registerSource, runDailyCosts } = api;
  const poison = { get kind() { f.calls.arguments++; throw new Error('closed_argument_read'); } };
  const poisonSource = { get holdings() { f.calls.arguments++; throw new Error('closed_source_read'); } };
  return [
    ['fresh consume', () => consume({ kind: 'drink', id: 'tea', key: 'late:tea' })],
    ['old consume replay', () => consume(meal)],
    ['conflicting consume replay', () => consume({ ...meal, id: 'banh_da_cua' })],
    ['missing consume', () => consume()],
    ['null consume', () => consume(null)],
    ['invalid consume', () => consume({ kind: null, id: null, tasty: 'bad', key: {} })],
    ['consume argument getter', () => consume(poison)],
    ['old sleep replay', () => sleep('old:sleep')],
    ['fresh sleep', () => sleep('late:sleep')],
    ['missing sleep key', () => sleep()],
    ['invalid sleep key', () => sleep({})],
    ['old heavy replay', () => heavyTask(true, 'old:heavy')],
    ['conflicting heavy replay', () => heavyTask(false, 'old:heavy')],
    ['fresh heavy', () => heavyTask(false, 'late:heavy')],
    ['invalid heavy flag and key', () => heavyTask('bad', {})],
    ['missing heavy arguments', () => heavyTask()],
    ['duplicate source', () => registerSource('home', f.source('solo', 'home'))],
    ['fresh source', () => registerSource('helper', f.source('solo', 'helper'))],
    ['invalid source', () => registerSource('bad', null)],
    ['missing source', () => registerSource()],
    ['source argument getter', () => registerSource('place', poisonSource)],
    ['later-day costs', () => runDailyCosts(f.now())],
    ['implicit-clock costs', () => runDailyCosts()],
    ['invalid cost clock', () => runDailyCosts(Number.NaN)],
  ];
}

test('NX161: retained closed callbacks refuse across a VN day without changing any persisted bytes', t => {
  const f = fixture(), solo = f.make();
  for (const kind of ['home', 'place', 'helper', 'driver']) solo.registerSource(kind, f.source('solo', kind));
  solo.consume(meal); solo.sleep('old:sleep'); solo.heavyTask(true, 'old:heavy');
  f.advance(600000);
  const costs = solo.runDailyCosts();
  assert.deepEqual(costs.charge.map(item => item.kind), ['home', 'place']);
  assert.deepEqual(costs.short.map(item => item.kind), ['driver', 'helper']);
  assert.equal(f.wallet.history().length, 2, 'real wallet records both debits');
  assert.equal(f.calls.onShort, 2, 'the source fallback path is live before closure');
  solo.close();
  const before = f.snapshot(), closeDay = vnDay(f.now());
  assert.equal(before.data['v2needs:solo:played'].seconds, 600);
  assert.ok(before.data['v2needs:solo:days'][closeDay]);
  f.advance(dayMs + 600000); assert.notEqual(vnDay(f.now()), closeDay);
  for (const [label, callback] of staleCommands(f, solo)) refused(f, callback, before, label);
  t.diagnostic(JSON.stringify({ case: 'closed_bytes', bytes: before.bytes, writes: before.writes,
    staleCommands: staleCommands(f, solo).length, afterBytes: f.snapshot().bytes, afterWrites: f.snapshot().writes }));
});

test('NX161: close commits one offline document and caches the exact pre-offline view; reads stay pure', t => {
  const f = fixture({ played: null }), solo = f.make();
  solo.consume(meal);
  const prior = f.store.get('v2needs:solo:state');
  f.advance(12345);
  const advanced = advanceNeeds(tables.needs, prior, f.now()), expected = needsView(advanced);
  const writes = f.writes.length, tx = f.io.tx;
  const closed = solo.close();
  assert.deepEqual(closed, expected, 'first close keeps the G10 base return contract');
  assert.equal(f.io.tx - tx, 1, 'exactly one store.tx');
  assert.equal(f.writes.length - writes, 1, 'exactly one storage commit');
  const closeWrites = f.writes.length - writes;
  const saved = f.store.get('v2needs:solo:state');
  assert.deepEqual(saved, { ...advanced, writtenAt: f.now(), mode: 'offline' });
  const committed = JSON.parse(f.writes.at(-1).value).data;
  assert.equal(committed['v2needs:solo:state'].mode, 'offline', 'no intermediate active document');
  assert.equal(committed['v2needs:solo:played'].seconds, 12.345);
  const before = f.snapshot(), calls = { ...f.calls }, io = { ...f.io };
  const buffUntil = saved.refreshedUntil;
  for (const at of [f.now(), buffUntil - 1, buffUntil, buffUntil + dayMs, Number.NaN, -1]) {
    assert.deepEqual(solo.state(at), needsView(saved));
    assert.equal(solo.qualityMul(at), needsQualityMul(tables.needs, saved, at));
    assert.strictEqual(solo.close(at), closed, 'repeat close returns the cached value');
  }
  assert.equal(solo.qualityMul(buffUntil - 1), tables.needs.buff.qualityMul);
  assert.equal(solo.qualityMul(buffUntil), 1, 'pure buff expiry remains time-dependent');
  f.advance(dayMs * 3);
  assert.deepEqual(solo.state(), needsView(saved));
  assert.strictEqual(solo.close(), closed);
  unchanged(f, before, 'closed reads and repeated close');
  assert.deepEqual(f.calls, calls); assert.deepEqual(f.io, io);
  const replacement = f.make();
  assert.deepEqual(replacement.state(), closed, 'the page-closed gap remains frozen');
  t.diagnostic(JSON.stringify({ case: 'atomic_close', writes: closeWrites,
    playedSeconds: committed['v2needs:solo:played'].seconds, buffBefore: tables.needs.buff.qualityMul, buffExpired: 1 }));
});

test('NX161: an active replacement shares the store and viewer while old commands cannot overwrite it', t => {
  const f = fixture({ played: null }), old = f.make();
  const release = old.registerSource('place', f.source('solo', 'place'));
  old.consume(meal); old.sleep('old:sleep'); old.heavyTask(true, 'old:heavy');
  const closed = old.close(), oldState = f.store.get('v2needs:solo:state');
  f.advance(dayMs);
  const current = f.make();
  assert.strictEqual(current.store, old.store);
  assert.deepEqual(current.state(), closed, 'replacement does not drain the closed-page gap');
  const source = f.source('solo', 'place');
  current.registerSource('place', source);
  release(); release();
  assert.throws(() => current.registerSource('place', source), /cost_source_registered/,
    'old unregister cannot remove the replacement registration');
  assert.equal(f.wallet.credit('replacement:fund', 500000).ok, true);
  f.advance(600000);
  const writes = f.writes.length, balance = f.wallet.balance();
  f.store.tx(() => {
    current.heavyTask(true, 'current:heavy');
    current.consume({ kind: 'drink', id: 'tea', key: 'current:tea' });
    current.sleep('current:sleep');
    const costs = current.runDailyCosts();
    assert.equal(costs.charge.find(item => item.kind === 'place').amount, 80000);
  });
  assert.equal(f.writes.length - writes, 1, 'nested synchronous same-store work has one outer commit');
  assert.equal(f.wallet.balance(), balance - 80000);
  assert.ok(f.wallet.receipt(costKey({ kind: 'place', ref: 'solo:place' }, vnDay(f.now()))));
  const before = f.snapshot(), calls = { ...f.calls }, io = { ...f.io };
  assert.notEqual(before.data['v2needs:solo:state'].at, oldState.at);
  for (const [label, callback] of staleCommands(f, old)) refused(f, callback, before, label);
  assert.deepEqual(old.state(), needsView(oldState));
  assert.strictEqual(old.close(), closed);
  assert.equal(old.qualityMul(f.now()), 1);
  release();
  unchanged(f, before, 'old authority after replacement');
  assert.deepEqual(f.calls, calls); assert.deepEqual(f.io, io);
  t.diagnostic(JSON.stringify({ case: 'replacement', balanceBefore: balance, balanceAfter: f.wallet.balance(),
    outerWrites: 1, latestAt: before.data['v2needs:solo:state'].at, oldAt: oldState.at }));
});

test('NX161: separate viewer prefixes remain isolated on one real store and wallet', () => {
  const f = fixture(), a = f.make('a'), b = f.make('b');
  a.consume({ ...meal, key: 'shared:key' }); const aClosed = a.close();
  const aState = f.store.get('v2needs:a:state');
  b.registerSource('place', f.source('b', 'place'));
  f.advance(600000);
  b.consume({ kind: 'drink', id: 'tea', key: 'shared:key' }); b.runDailyCosts();
  assert.deepEqual(f.store.get('v2needs:a:state'), aState);
  assert.equal(f.store.get('v2needs:a:receipt:shared:key').intent.kind, 'food');
  assert.equal(f.store.get('v2needs:b:receipt:shared:key').intent.kind, 'drink');
  assert.equal(f.store.get('v2needs:a:days'), undefined);
  assert.ok(f.store.get('v2needs:b:days')[vnDay(f.now())]);
  const before = f.snapshot();
  refused(f, () => a.consume({ kind: 'drink', id: 'tea', key: 'shared:key' }), before, 'viewer a stale conflict');
  refused(f, () => a.runDailyCosts(), before, 'viewer a stale costs');
  assert.strictEqual(a.close(), aClosed);
  unchanged(f, before, 'closed viewer cannot change active viewer');
});

test('NX161: a thrown close transaction rolls back and leaves the authority open for a complete retry', t => {
  const f = fixture({ played: null }), solo = f.make();
  const prior = f.store.get('v2needs:solo:state'), before = f.snapshot();
  f.advance(60000); f.failNextTransaction();
  assert.throws(() => solo.close(), /injected_commit_failure/);
  unchanged(f, before, 'failed close transaction');
  f.advance(10000);
  const expected = needsView(advanceNeeds(tables.needs, prior, f.now()));
  assert.deepEqual(solo.close(), expected, 'failed close did not cache or advance current');
  assert.equal(f.store.get('v2needs:solo:played').seconds, 70, 'retry meters the entire final active interval once');
  assert.equal(f.store.get('v2needs:solo:state').mode, 'offline');
  assert.equal(f.writes.length - before.writes, 1);
  t.diagnostic(JSON.stringify({ case: 'close_retry', failedWrites: 0, retryWrites: 1, playedSeconds: 70 }));
});

test('NX161: wallet refusal rolls back earlier real debits, ledger and cost days, then retries once', t => {
  const f = fixture(), solo = f.make();
  solo.registerSource('home', f.source('solo', 'home'));
  solo.registerSource('place', f.source('solo', 'place'));
  assert.equal(f.wallet.debit('fixture:seed', 1000).ok, true);
  const before = f.snapshot(), attempts = f.calls.debit;
  f.refuseNthDebit(2);
  assert.throws(() => solo.runDailyCosts(), /solo_debit_failed/);
  assert.equal(f.calls.debit - attempts, 2, 'first debit ran in the real wallet before the second refused');
  unchanged(f, before, 'wallet refusal rolls back the whole daily transaction');
  const result = solo.runDailyCosts();
  assert.equal(f.wallet.balance(), before.wallet.balance - 125000, 'authored apartment rent plus front rent');
  assert.equal(f.wallet.history().length, before.ledger.length + 2);
  assert.equal(f.writes.length, before.writes + 1, 'nested wallet debits commit with days once');
  const day = vnDay(f.now());
  assert.deepEqual(f.store.get('v2needs:solo:days')[day], result);
  for (const item of result.charge) if (item.amount > 0) {
    const receipt = f.wallet.receipt(costKey(item, day));
    assert.equal(receipt.amount, item.amount); assert.equal(receipt.kind, 'solo_debit');
  }
  const after = f.snapshot();
  assert.deepEqual(solo.runDailyCosts(), result); unchanged(f, after, 'cost replay');
  t.diagnostic(JSON.stringify({ case: 'wallet_rollback', failedWrites: 0, retryWrites: 1,
    debitAttemptsBeforeRefusal: 2, balanceBefore: before.wallet.balance, balanceAfter: f.wallet.balance() }));
});
