import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import pg from 'pg';
import * as dbModule from '../src/db/db.js';
import { createMetrics } from '../src/metrics.js';
import { createOperationalCollector } from '../src/operational-alerts.js';
import { ALERT_CATALOG } from '../src/alert-catalog.js';

const gaugeNames = ['db_pool_total', 'db_pool_idle', 'db_pool_waiting', 'db_pool_max'];
const labels = (pool = 'game', mode = 'pg') => `mode="${mode}",pool="${pool}"`;
const fakePool = (total, idle, waiting, max) => ({
  totalCount: total, idleCount: idle, waitingCount: waiting, options: { max },
});
const register = (...args) => {
  assert.equal(typeof dbModule.registerDbPoolMetrics, 'function', 'missing registerDbPoolMetrics export');
  return dbModule.registerDbPoolMetrics(...args);
};
const poolSnapshot = ({ pool = 'game', mode = 'pg', waiting = 3, total = 4, max = 4 } = {}) => ({
  db_pool_waiting: { [labels(pool, mode)]: waiting },
  db_pool_total: { [labels(pool, mode)]: total },
  db_pool_max: { [labels(pool, mode)]: max },
});
const collectorFor = metrics => {
  const sent = [];
  let ready = 0;
  const alerts = { send: async kind => { sent.push(kind); }, ready: async () => { ready++; } };
  const app = {
    db: { one: async () => ({}) }, config: {}, metrics,
    has: () => false, get: name => { assert.equal(name, 'alerts'); return alerts; },
  };
  const collector = createOperationalCollector(app, {
    disk: async () => ({ bavail: 100, bsize: 1024 ** 3, blocks: 200 }),
  });
  return { sent, sample: () => collector.sample(), ready: () => ready };
};

test('NX185: one metrics registry collects both pg pools, live counts, and unregisters stale labels', t => {
  const metrics = createMetrics({ processMetrics: false });
  t.after(() => metrics.stop());
  const gauge = t.mock.method(metrics, 'gauge');
  const game = fakePool(4, 0, 3, 4), background = fakePool(2, 1, 1, 2);
  const removeGame = register(metrics, { pool: game, name: 'game', mode: 'pg', max: game.options.max });
  const removeBackground = register(metrics, { pool: background, name: 'background', mode: 'pg', max: background.options.max });
  assert.equal(gauge.mock.callCount(), 4, 'gauges register once per metrics object');
  const text = metrics.render(), snapshot = metrics.snapshot();
  for (const [pool, values] of [['game', [4, 0, 3, 4]], ['background', [2, 1, 1, 2]]]) {
    gaugeNames.forEach((name, i) => {
      assert.ok(text.includes(`hp_${name}{${labels(pool)}} ${values[i]}\n`), `${name}: ${pool}`);
      assert.equal(snapshot[name][labels(pool)], values[i]);
    });
  }
  game.waitingCount = 0; background.idleCount = 2;
  assert.equal(metrics.snapshot().db_pool_waiting[labels()], 0);
  assert.equal(metrics.snapshot().db_pool_idle[labels('background')], 2);
  removeGame();
  for (const name of gaugeNames) assert.deepEqual(metrics.snapshot()[name], { [labels('background')]: name === 'db_pool_waiting' ? 1 : 2 });
  assert.doesNotMatch(metrics.render(), /pool="game"/);
  removeBackground(); removeBackground();
  for (const name of gaugeNames) assert.deepEqual(metrics.snapshot()[name], {});
  assert.doesNotMatch(metrics.render(), /pool="(?:game|background)"/);
});

test('NX185: pool replacement cleanup preserves the current registration and other metrics objects', t => {
  const first = createMetrics({ processMetrics: false }), second = createMetrics({ processMetrics: false });
  t.after(() => { first.stop(); second.stop(); });
  const old = register(first, { pool: fakePool(4, 0, 1, 4), name: 'game', mode: 'pg', max: 4 });
  const current = register(first, { pool: fakePool(6, 0, 2, 6), name: 'game', mode: 'pg', max: 6 });
  register(second, { pool: fakePool(1, 1, 0, 2), name: 'game', mode: 'pg', max: 2 });
  old();
  assert.equal(first.snapshot().db_pool_max[labels()], 6);
  assert.equal(second.snapshot().db_pool_max[labels()], 2);
  current();
  assert.deepEqual(first.snapshot().db_pool_max, {});
  assert.equal(second.snapshot().db_pool_max[labels()], 2);
});

test('NX185: collector samples the shared pg gauges at saturation and after capacity recovers', async t => {
  const metrics = createMetrics({ processMetrics: false });
  t.after(() => metrics.stop());
  const game = fakePool(4, 0, 3, 4), background = fakePool(1, 1, 0, 2);
  register(metrics, { pool: game, name: 'game', mode: 'pg', max: 4 });
  register(metrics, { pool: background, name: 'background', mode: 'pg', max: 2 });
  const collector = collectorFor(metrics);
  await collector.sample();
  assert.deepEqual(collector.sent, ['db_pool_saturated']);
  collector.sent.length = 0;
  game.waitingCount = 0;
  await collector.sample();
  assert.deepEqual(collector.sent, []);
  game.waitingCount = 3; game.totalCount = 3;
  await collector.sample();
  assert.deepEqual(collector.sent, []);
  background.totalCount = 2; background.idleCount = 0; background.waitingCount = 1;
  await collector.sample();
  assert.deepEqual(collector.sent, ['db_pool_saturated']);
  assert.equal(collector.ready(), 4);
});

test('NX185: collector alerts for any known saturated pg pool, once per sample', async t => {
  for (const pool of ['game', 'background', 'public']) {
    await t.test(pool, async () => {
      const collector = collectorFor({ snapshot: () => poolSnapshot({ pool }) });
      await collector.sample();
      assert.deepEqual(collector.sent, ['db_pool_saturated']);
    });
  }
  const all = {};
  for (const pool of ['game', 'background', 'public']) {
    for (const [name, rows] of Object.entries(poolSnapshot({ pool }))) Object.assign(all[name] ||= {}, rows);
  }
  const collector = collectorFor({ snapshot: () => all });
  await collector.sample();
  assert.deepEqual(collector.sent, ['db_pool_saturated']);
});

test('NX185: malformed pool gauges preserve the existing latency and errors probes', async t => {
  const cases = [
    ['missing gauges', () => ({})],
    ['non-numeric waiting', () => poolSnapshot({ waiting: 'busy' })],
    ['numeric string waiting', () => poolSnapshot({ waiting: '3' })],
    ['NaN waiting', () => poolSnapshot({ waiting: NaN })],
    ['infinite waiting', () => poolSnapshot({ waiting: Infinity })],
    ['null waiting', () => poolSnapshot({ waiting: null })],
    ['negative waiting', () => poolSnapshot({ waiting: -1 })],
    ['no waiting callers', () => poolSnapshot({ waiting: 0 })],
    ['available capacity', () => poolSnapshot({ total: 3 })],
    ['missing total', () => { const m = poolSnapshot(); delete m.db_pool_total; return m; }],
    ['missing max', () => { const m = poolSnapshot(); delete m.db_pool_max; return m; }],
    ['missing matching total row', () => { const m = poolSnapshot(); m.db_pool_total = {}; return m; }],
    ['missing matching max row', () => { const m = poolSnapshot(); m.db_pool_max = {}; return m; }],
    ['non-numeric total', () => poolSnapshot({ total: '4' })],
    ['non-numeric max', () => poolSnapshot({ max: '4' })],
    ['infinite total', () => poolSnapshot({ total: Infinity })],
    ['infinite max', () => poolSnapshot({ max: Infinity })],
    ['zero max', () => poolSnapshot({ max: 0 })],
    ['negative max', () => poolSnapshot({ max: -4 })],
    ['unknown pool', () => poolSnapshot({ pool: 'other' })],
    ['unknown mode', () => poolSnapshot({ mode: 'other' })],
    ['PGlite rows', () => poolSnapshot({ mode: 'pglite' })],
    ['unknown label', () => Object.fromEntries(Object.entries(poolSnapshot()).map(([name, rows]) => [name, { [`${labels()},extra="x"`]: Object.values(rows)[0] }]))],
    ['unlabelled gauges', () => Object.fromEntries(Object.entries(poolSnapshot()).map(([name, rows]) => [name, { _: Object.values(rows)[0] }]))],
    ['scalar gauge', () => { const m = poolSnapshot(); m.db_pool_waiting = 3; return m; }],
    ['null gauge', () => { const m = poolSnapshot(); m.db_pool_waiting = null; return m; }],
    ['array gauge', () => { const m = poolSnapshot(); m.db_pool_waiting = [3]; return m; }],
    ['inherited row', () => { const m = poolSnapshot(); m.db_pool_waiting = Object.create(m.db_pool_waiting); return m; }],
    ['throwing row', () => { const m = poolSnapshot(); Object.defineProperty(m.db_pool_waiting, labels(), { get() { throw new Error('bad pool row'); } }); return m; }],
  ];
  for (const [name, make] of cases) {
    await t.test(name, async () => {
      const snapshot = { ...make(), sim_tick_ms: { p99: 51 }, http_game_errors_total: { _: 10 } };
      const collector = collectorFor({ snapshot: () => snapshot });
      await assert.doesNotReject(collector.sample());
      assert.deepEqual(collector.sent, ['latency', 'errors']);
      assert.equal(collector.ready(), 1);
    });
  }
});

test('NX185: an unrelated malformed row does not hide a saturated pg pool', async () => {
  const snapshot = poolSnapshot({ waiting: 'busy' });
  for (const [name, rows] of Object.entries(poolSnapshot({ pool: 'background', total: 2, max: 2 }))) Object.assign(snapshot[name], rows);
  const collector = collectorFor({ snapshot: () => snapshot });
  await collector.sample();
  assert.deepEqual(collector.sent, ['db_pool_saturated']);
});

test('NX185: a throwing snapshot retains the existing sample rejection and resets busy', async () => {
  const failure = new Error('snapshot failed');
  let broken = true;
  const collector = collectorFor({ snapshot() { if (broken) throw failure; return { eventloop_delay_p99_ms: { _: 51 } }; } });
  await assert.rejects(collector.sample(), error => error === failure);
  broken = false;
  await collector.sample();
  assert.deepEqual(collector.sent, ['latency']);
  assert.equal(collector.ready(), 1);
});

test('NX185: createDb wires main, background and public pg pools without connecting', async t => {
  const metrics = createMetrics({ processMetrics: false }), pools = [];
  class FakePool extends EventEmitter {
    constructor(options) { super(); this.options = options; this.totalCount = options.max; this.idleCount = 0; this.waitingCount = 3; this.ends = 0; pools.push(this); }
    async end() { this.ends++; }
    query() { assert.fail('pg wiring test must never connect'); }
    connect() { assert.fail('pg wiring test must never connect'); }
  }
  const original = pg.Pool;
  pg.Pool = FakePool;
  t.after(() => { pg.Pool = original; metrics.stop(); });
  const game = await dbModule.createDb({ driver: 'pg', schema: 'game', url: 'postgresql://localhost/nx185' }, { metrics });
  const publicDb = await dbModule.createDb({ driver: 'pg', url: 'postgresql://localhost/nx185', poolMax: 7 }, { metrics });
  t.after(async () => {
    if (!pools[0].ends) await game.close();
    if (!pools[2].ends) await publicDb.close();
  });
  assert.equal(pools.length, 3);
  assert.deepEqual(metrics.snapshot().db_pool_max, { [labels()]: 4, [labels('background')]: 2, [labels('public')]: 7 });
  for (const pool of ['game', 'background', 'public']) assert.ok(metrics.render().includes(`hp_db_pool_waiting{${labels(pool)}} 3\n`));
  await game.close();
  for (const name of gaugeNames) assert.deepEqual(metrics.snapshot()[name], { [labels('public')]: name === 'db_pool_idle' ? 0 : name === 'db_pool_waiting' ? 3 : 7 });
  await publicDb.close();
  assert.ok(pools.every(pool => pool.ends === 1));
  for (const name of gaugeNames) assert.deepEqual(metrics.snapshot()[name], {});
  assert.doesNotMatch(metrics.render(), /pool="/);
});

test('NX185: real PGlite reports labelled zeros and removes them on clean close', async t => {
  const metrics = createMetrics({ processMetrics: false });
  t.after(() => metrics.stop());
  const db = await dbModule.createDb({ driver: 'pglite', pgliteDir: ':memory:', schema: 'game' }, { metrics });
  t.after(() => db.close());
  assert.equal((await db.one('SELECT 1 AS ok')).ok, 1);
  for (const name of gaugeNames) {
    assert.ok(metrics.render().includes(`hp_${name}{${labels('game', 'pglite')}} 0\n`), `missing ${name} PGlite gauge`);
    assert.deepEqual(metrics.snapshot()[name], { [labels('game', 'pglite')]: 0 });
  }
  const collector = collectorFor(metrics);
  await collector.sample();
  assert.deepEqual(collector.sent, []);
  await assert.doesNotReject(db.close());
  for (const name of gaugeNames) assert.deepEqual(metrics.snapshot()[name], {});
  assert.doesNotMatch(metrics.render(), /pool="game"/);
});

test('NX185: pool saturation has an authored warning and a query-latency runbook', () => {
  const definition = ALERT_CATALOG.db_pool_saturated;
  assert.ok(definition, 'missing db_pool_saturated catalog entry');
  assert.equal(definition.length, 3);
  assert.equal(definition[0], 'warning');
  assert.match(definition[1], /[À-ỹ]/u);
  for (const metric of ['db_pool_waiting', 'db_pool_total', 'db_query_ms', 'poolMax']) assert.ok(definition[2].includes(metric), metric);
  assert.match(definition[2], /trước khi tăng poolMax/);
});
