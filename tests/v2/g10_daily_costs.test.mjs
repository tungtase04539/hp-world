import test from 'node:test';
import assert from 'node:assert/strict';
import { createDailyCosts } from '../../server/src/game/v2/daily_costs.js';
import { createSoloNeeds } from '../../js/v2/solo/needs.js';
import { dailyCostItems, settle, costKey, DAILY_LEDGER_KIND } from '../../js/shared/v2/needs/daily_costs.js';
import { vnDay } from '../../js/shared/v2/clock.js';
import { tables, memoryPersistence, soloWallet } from './fixtures/g10_memory.mjs';
const epoch = Date.parse('2026-11-05T03:00:00Z'), dayMs = 86400000;
const room = { kind: 'home', ref: 'a:room', id: 'room', hold: 'rent' };
const front = { kind: 'place', ref: 'a:front', id: 'front', hold: 'rent', open: true };
const helper = { kind: 'helper', ref: 'a:helper', count: 1, level: 1, open: true };
const driver = { kind: 'driver', ref: 'a:driver', id: 'car', count: 1, open: true };
const items = rows => dailyCostItems(tables, rows, { minutes: 10, playedDays: 3 });

test('G10: 599/600 seconds, once per day across replay, concurrency and restart; no backlog', async () => {
  const p = memoryPersistence(); let at = epoch, played = 599;
  p.db.data.balances.set('a', 1000000);
  const opts = { ...p, storage: p.costStorage, tables, now: () => at, playtime: { usedTodayS: () => played } };
  const make = () => { const c = createDailyCosts(opts); c.registerSource('place', { holdings: async () => [front], onShort: async () => assert.fail('unexpected short') }); return c; };
  let costs = make(); await costs.run('a'); assert.equal(p.db.data.debits.size, 0); assert.equal(p.db.data.days.size, 0);
  played = 600; await Promise.all([costs.run('a'), costs.run('a')]); costs = make(); await costs.run('a');
  assert.equal(p.db.data.debits.size, 1); assert.ok(p.db.data.debits.has(costKey(front, vnDay(at))));
  at += 5 * dayMs; played = 0; await costs.run('a'); assert.equal(p.db.data.days.size, 1);
  played = 600; await costs.run('a'); assert.equal(p.db.data.debits.size, 2); assert.equal(p.db.data.days.size, 2);
});

test('G10: room first three played days free; fees/helpers/drivers only open on the queried day', async () => {
  const p = memoryPersistence(); let at = epoch, opened = false;
  p.db.data.balances.set('a', 1000000);
  const costs = createDailyCosts({ ...p, storage: p.costStorage, tables, now: () => at, playtime: { usedTodayS: () => 600 } });
  for (const row of [room, front, helper, driver]) costs.registerSource(row.kind, { holdings(q, id, day) {
    assert.ok(q.data); assert.equal(id, 'a'); assert.equal(day, vnDay(at)); return [{ ...row, open: opened }];
  }, onShort: () => assert.fail('unexpected short') });
  for (let n = 0; n < 3; n++) { await costs.run('a'); assert.equal(p.db.data.debits.size, 0); at += 2 * dayMs; }
  opened = true; await costs.run('a');
  assert.deepEqual([...p.db.data.debits.values()].map(d => d.amount), [15000, 80000, 30000, 40000]);
  assert.equal(p.db.data.days.size, 4);
});

test('G10: full charges in home/place/staff priority, onShort without partial debit, transactional rollback', async () => {
  const rows = [{ ...room, id: 'apartment' }, front, helper, driver], quoted = items(rows);
  const out = settle([...quoted].reverse(), 100000);
  assert.deepEqual(out.charge.map(i => i.kind), ['home', 'driver']);
  assert.deepEqual(out.short.map(i => i.kind), ['place', 'helper']);
  assert.deepEqual(settle(quoted, 0).charge, []);
  const p = memoryPersistence(); p.db.data.balances.set('a', 100000);
  const opts = { ...p, storage: p.costStorage, tables, now: () => epoch, playtime: { usedTodayS: () => 600 } };
  const costs = createDailyCosts(opts); let reject = true;
  for (const row of rows) costs.registerSource(row.kind, { holdings: () => [row], onShort(q, id, item) {
    q.data.shorts.push(item.kind); if (reject) throw new Error('fallback failed');
  } });
  await assert.rejects(costs.run('a'), /fallback failed/); assert.equal(p.db.data.balances.get('a'), 100000); assert.equal(p.db.data.days.size, 0);
  reject = false; await costs.run('a'); await costs.run('a');
  assert.deepEqual(p.db.data.shorts, ['place', 'helper']);
  assert.equal(p.db.data.balances.get('a'), 25000);
  assert.ok([...p.db.data.debits.values()].every(d => d.balance >= 0));
  assert.ok([...p.db.data.debits.values()].every(d => d.kind === DAILY_LEDGER_KIND));
});

test('G10: server and solo settle identical receipts, shortfalls and played-day counters', async () => {
  const rows = [{ ...room, id: 'apartment' }, front, helper, driver];
  for (const balance of [0, 20000, 100000, 500000]) {
    const p = memoryPersistence(); p.db.data.balances.set('a', balance);
    const { store, wallet } = soloWallet(balance); let at = epoch, played = 599;
    const options = { tables, now: () => at, playtime: { usedTodayS: () => played } };
    const server = createDailyCosts({ ...p, storage: p.costStorage, ...options });
    const solo = createSoloNeeds({ store, wallet, viewerId: 'a', ...options });
    for (const row of rows) {
      server.registerSource(row.kind, { holdings: () => [row], onShort(q, id, item) { q.data.shorts.push(item.kind); } });
      solo.registerSource(row.kind, { holdings: () => [row], onShort(q, id, item) { q.set('shorts', [...(q.get('shorts') ?? []), item.kind]); } });
    }
    assert.deepEqual(solo.runDailyCosts(), await server.run('a'));
    played = 600;
    for (let day = 0; day < 4; day++) {
      assert.deepEqual(solo.runDailyCosts(), await server.run('a'));
      assert.deepEqual(solo.runDailyCosts(), await server.run('a'));
      assert.equal(wallet.balance(), p.db.data.balances.get('a'));
      assert.deepEqual(store.get('shorts') ?? [], p.db.data.shorts);
      at += dayMs;
    }
  }
});

test('G10: table-driven prices, injectable ledger kind, bad sources and no asynchronous solo effects', async () => {
  const changed = structuredClone(tables); changed.shops.places.find(p => p.id === 'front').rentPerOpenDay *= 2;
  assert.equal(dailyCostItems(changed, [front], { minutes: 10, playedDays: 0, ledgerKind: 'fixture_cost' })[0].amount, items([front])[0].amount * 2);
  assert.equal(dailyCostItems(changed, [front], { minutes: 10, playedDays: 0, ledgerKind: 'fixture_cost' })[0].ledgerKind, 'fixture_cost');
  assert.throws(() => items([front, front]), /duplicate_holding/);
  assert.throws(() => settle([{ amount: -1 }], 0), /invalid_cost/);
  const { store, wallet } = soloWallet(100000);
  const solo = createSoloNeeds({ store, wallet, tables, now: () => epoch, playtime: { usedTodayS: () => 600 } });
  solo.registerSource('place', { holdings: () => [front], onShort: () => {} });
  assert.throws(() => solo.registerSource('place', { holdings: () => [], onShort: () => {} }), /registered/);
  assert.throws(() => solo.registerSource('fake', {}), /invalid_cost_source/);
});

test('G10: solo counts only open-page time, at the 600-second boundary and VN midnight', () => {
  let at = Date.parse('2026-11-05T16:55:00Z'); const { store, wallet } = soloWallet(1000000);
  let solo = createSoloNeeds({ store, wallet, tables, now: () => at });
  solo.registerSource('place', { holdings: () => [front], onShort: () => {} });
  at += 600000; solo.state(); assert.equal(wallet.balance(), 1000000, 'five minutes in each VN day');
  at += 300000; solo.state(); assert.equal(wallet.balance(), 920000);
  solo.close(); at += 10 * 3600000;
  solo = createSoloNeeds({ store, wallet, tables, now: () => at }); solo.state(); assert.equal(wallet.balance(), 920000);
});
