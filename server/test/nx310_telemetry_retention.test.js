import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { register, BOOT_TELEMETRY } from '../src/api/telemetry.js';
import { createDb } from '../src/db/db.js';

const FIXED_NOW = Date.parse('2026-11-12T10:00:00.000Z');
const DAY_MS = 86_400_000;
const BAD_REQUEST = { status: 400, code: 'bad_request' };

function providedTelemetry(db, nowMs = () => FIXED_NOW, hooks = {}) {
  const services = new Map();
  const log = { info() {}, warn() {} };
  register({
    db,
    nowMs,
    log,
    metrics: { counter: () => ({ inc() {} }) },
    http: { post() {} },
    provide: (name, service) => services.set(name, service),
    ...hooks,
  });
  return services.get('telemetry');
}

test('purge(-1) rejects with 400 bad_request before issuing any SQL', async (t) => {
  const queries = [];
  const telemetry = providedTelemetry({
    async query(sql, params) {
      queries.push({ sql, params });
      return { rowCount: 1 };
    },
  });
  try {
    await assert.rejects(telemetry.purge(-1), { status: 400, code: 'bad_request' },
      'negative retention must reject before SQL');
    assert.deepEqual(queries, [], 'rejected retention must issue zero SQL');
  } finally {
    t.diagnostic('SQL recorder: ' + JSON.stringify(queries));
  }
});

function sqlRecorder() {
  const queries = [];
  return {
    queries,
    async query(sql, params) {
      queries.push({ sql, params });
      return { rowCount: 1 };
    },
  };
}

test('invalid explicit retention rejects without SQL or reading the server clock', async (t) => {
  const invalid = [
    ['negative number', -2], ['negative string', '-1'], ['zero', 0], ['negative zero', -0],
    ['fraction', 1.5], ['NaN', NaN], ['infinity', Infinity], ['negative infinity', -Infinity],
    ['unsafe integer', Number.MAX_SAFE_INTEGER + 1], ['huge number', Number.MAX_VALUE],
    ['numeric string', '180'], ['empty string', ''], ['null', null], ['object', {}],
    ['array', []], ['numeric array', [1]], ['boxed number', new Number(1)],
    ['true', true], ['false', false], ['function', () => 1], ['symbol', Symbol('days')], ['bigint', 1n],
    ['coercible object', { valueOf() { throw new Error('retention must not be coerced'); } }],
  ];
  for (const [label, days] of invalid) await t.test(label, async () => {
    const db = sqlRecorder();
    let clockReads = 0;
    const telemetry = providedTelemetry(db, () => { clockReads++; return FIXED_NOW; });
    await assert.rejects(telemetry.purge(days), BAD_REQUEST);
    assert.deepEqual(db.queries, []);
    assert.equal(clockReads, 0);
  });
});

test('invalid server time rejects with 400 and zero SQL even when subtraction could bring it into range', async (t) => {
  const invalid = [
    ['undefined', undefined], ['null', null], ['NaN', NaN], ['infinity', Infinity],
    ['negative infinity', -Infinity], ['string', String(FIXED_NOW)], ['object', {}],
    ['Date object', new Date(FIXED_NOW)], ['bigint', BigInt(FIXED_NOW)], ['symbol', Symbol('time')],
    ['above Date range', 8_640_000_000_000_000 + DAY_MS],
    ['below Date range', -8_640_000_000_000_001],
  ];
  for (const [label, current] of invalid) await t.test(label, async () => {
    const db = sqlRecorder();
    const telemetry = providedTelemetry(db, () => current);
    await assert.rejects(telemetry.purge(1), BAD_REQUEST);
    assert.deepEqual(db.queries, []);
  });
});

test('unrepresentable arithmetic and SQL date cutoffs reject before any query', async (t) => {
  const cases = [
    ['safe retention whose product overflows Date', FIXED_NOW, Number.MAX_SAFE_INTEGER],
    ['raw cutoff below Date range despite representable VN shift', -8_640_000_000_000_000 + DAY_MS - 1, 1],
    ['VN day before the first SQL date', Date.parse('-004713-11-23T17:00:00.000Z') + DAY_MS - 1, 1],
  ];
  for (const [label, current, days] of cases) await t.test(label, async () => {
    const db = sqlRecorder();
    const telemetry = providedTelemetry(db, () => current);
    await assert.rejects(telemetry.purge(days), BAD_REQUEST);
    assert.deepEqual(db.queries, []);
  });
});

test('positive integer overrides have no extra retention ceiling and read now once', async () => {
  for (const days of [1, 7, 180, 181, 365, 10_000, 700_000, 2_000_000]) {
    const db = sqlRecorder();
    let clockReads = 0;
    const telemetry = providedTelemetry(db, () => { clockReads++; return FIXED_NOW + 0.5; });
    assert.equal(await telemetry.purge(days), 1);
    assert.equal(clockReads, 1);
    assert.equal(db.queries.length, 1);
    assert.equal(db.queries[0].sql, 'DELETE FROM boot_stats WHERE day < $1::date');
  }
});

async function withBootStats(run) {
  const db = await createDb({ driver: 'pglite', pgliteDir: ':memory:' });
  try {
    await db.exec(await readFile(new URL('../src/db/migrations/062_dot2_boot_stats.sql', import.meta.url), 'utf8'));
    return await run(db);
  } finally {
    await db.close();
  }
}

async function seed(db, days) {
  await db.query('DELETE FROM boot_stats');
  for (const [i, day] of days.entries()) {
    await db.query(`INSERT INTO boot_stats (day, tier, gpu_class, first_visit, from_link, bucket, n)
      VALUES ($1::date, $2, 'unknown', false, 'none', $2, $3)`, [day, i % 4, i + 3]);
  }
}

const snapshot = async (db) => (await db.query(`SELECT day::text AS day, tier, gpu_class, first_visit,
  from_link, bucket, n FROM boot_stats ORDER BY day, tier, bucket`)).rows;

test('PGlite: default, explicit undefined and 180 delete only days older than the VN cutoff', { timeout: 60_000 }, async () => {
  await withBootStats(async (db) => {
    const telemetry = providedTelemetry(db);
    const results = [];
    for (const purge of [() => telemetry.purge(), () => telemetry.purge(undefined), () => telemetry.purge(180)]) {
      await seed(db, ['2026-05-15', '2026-05-16', '2026-05-17', '2026-11-12']);
      const before = await snapshot(db);
      assert.equal(await purge(), 1);
      const after = await snapshot(db);
      assert.deepEqual(after, before.slice(1), 'exact cutoff and newer aggregates, including counts, survive');
      results.push(after);
    }
    assert.deepEqual(results[0], results[1]);
    assert.deepEqual(results[0], results[2]);
    assert.equal(BOOT_TELEMETRY.RETENTION_DAYS, 180);
  });
});

test('PGlite: a valid shorter override retains the exact cutoff and newer rows', { timeout: 60_000 }, async () => {
  await withBootStats(async (db) => {
    await seed(db, ['2026-11-04', '2026-11-05', '2026-11-06', '2026-11-12']);
    const before = await snapshot(db);
    assert.equal(await providedTelemetry(db).purge(7), 1);
    assert.deepEqual(await snapshot(db), before.slice(1));
  });
});

test('PGlite: rejected arguments leave every seeded aggregate intact with zero purge SQL', { timeout: 60_000 }, async () => {
  await withBootStats(async (db) => {
    await seed(db, ['2020-01-01', '2026-05-15', '2026-05-16', '2026-11-12']);
    const before = await snapshot(db);
    const queries = [];
    const telemetry = providedTelemetry({
      query: (...args) => { queries.push(args); return db.query(...args); },
    });
    for (const days of [-1, 0, '1', null, 1.5, Number.MAX_SAFE_INTEGER]) {
      await assert.rejects(telemetry.purge(days), BAD_REQUEST);
      assert.deepEqual(queries, []);
      assert.deepEqual(await snapshot(db), before);
    }
  });
});

test('PGlite: injected app.nowMs crosses Vietnam midnight at 17:00:00Z', { timeout: 60_000 }, async () => {
  await withBootStats(async (db) => {
    let current = Date.parse('2026-11-12T16:59:59.999Z');
    const telemetry = providedTelemetry(db, () => current);
    const days = ['2026-05-15', '2026-05-16', '2026-05-17', '2026-05-18'];
    await seed(db, days);
    assert.equal(await telemetry.purge(), 1);
    assert.deepEqual((await snapshot(db)).map(row => row.day), days.slice(1));
    await seed(db, days);
    current = Date.parse('2026-11-12T17:00:00.000Z');
    assert.equal(await telemetry.purge(), 2);
    assert.deepEqual((await snapshot(db)).map(row => row.day), days.slice(2));
  });
});

test('PGlite: representable BC and expanded AD cutoffs keep valid long overrides', { timeout: 60_000 }, async () => {
  await withBootStats(async (db) => {
    for (const [current, today, days] of [
      [FIXED_NOW, '2026-11-12', 2_000_000],
      [Date.parse('+012000-11-12T10:00:00.000Z'), '12000-11-12', 365],
    ]) {
      await db.query('DELETE FROM boot_stats');
      await db.query(`INSERT INTO boot_stats (day, tier, gpu_class, first_visit, from_link, bucket, n)
        SELECT $1::date - $2::int + delta, 1, 'unknown', false, 'none', 1, delta + 4
        FROM generate_series(-1, 1) AS delta`, [today, days]);
      const before = await snapshot(db);
      assert.equal(await providedTelemetry(db, () => current).purge(days), 1);
      assert.deepEqual(await snapshot(db), before.slice(1));
    }
  });
});

test('PGlite: the first SQL date remains a valid exact cutoff', { timeout: 60_000 }, async () => {
  await withBootStats(async (db) => {
    await seed(db, ['4714-11-24 BC', '4714-11-25 BC']);
    const before = await snapshot(db);
    const current = Date.parse('-004713-11-23T17:00:00.000Z') + DAY_MS;
    assert.equal(await providedTelemetry(db, () => current).purge(1), 0);
    assert.deepEqual(await snapshot(db), before);
  });
});

test('managed six-hour timer uses default retention and logs only the fixed validation error', async () => {
  const db = sqlRecorder();
  const starts = [], timers = [], logs = [];
  let current = FIXED_NOW;
  providedTelemetry(db, () => current, {
    bus: { on: (event, callback) => { assert.equal(event, 'start'); starts.push(callback); } },
    timers: { every: (...args) => timers.push(args) },
    log: {
      info: (...args) => logs.push(args),
      warn: (...args) => logs.push(args),
    },
  });
  assert.equal(timers.length, 0, 'timer belongs to the managed lifecycle');
  assert.equal(starts.length, 1);
  starts[0]();
  assert.equal(timers.length, 1);
  const [cadence, name, callback] = timers[0];
  assert.equal(cadence, 6 * 3600_000);
  assert.equal(name, 'boot_stats_purge');
  await callback();
  assert.deepEqual(db.queries, [{ sql: 'DELETE FROM boot_stats WHERE day < $1::date', params: ['2026-05-16'] }]);
  assert.deepEqual(logs, [['boot_stats purge', { deleted: 1 }]]);
  db.queries.length = 0;
  logs.length = 0;
  current = { privateClockData: 'fixture must never reach errors or logs' };
  await callback();
  assert.deepEqual(db.queries, []);
  assert.equal(logs.length, 1);
  assert.equal(logs[0][0], 'boot_stats purge failed');
  const error = logs[0][1].err;
  assert.equal(error.message, 'bad_request');
  assert.equal(error.status, 400);
  assert.equal(error.code, 'bad_request');
  assert.equal(error.extra, undefined);
  assert.doesNotMatch(JSON.stringify(logs), /privateClockData|fixture must never reach/);
});
