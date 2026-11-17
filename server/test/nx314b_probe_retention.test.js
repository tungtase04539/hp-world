import test from 'node:test';
import assert from 'node:assert/strict';
import { register, PROBE } from '../src/api/netprobe.js';
import { createDb } from '../src/db/db.js';
import { nullLogger } from '../src/log.js';

const DELETE_SQL = 'DELETE FROM netprobe_results WHERE created_at < now() - make_interval(days => $1)';
const TYPE_MESSAGE = 'Retention days must be a number';
const RANGE_MESSAGE = 'Retention days must be an integer between 0 and 2147483647';

// Capture register(app)'s real service. Count every DB entry, including reads and transactions.
// Transport and scheduler registration are inert: this harness opens no ports or real timers.
function captureService(backend) {
  const calls = [], services = new Map(), starts = [], timers = [];
  const db = {};
  for (const method of ['query', 'one', 'tx', 'exec', 'ping']) {
    db[method] = async (...args) => {
      const call = { method, args };
      calls.push(call);
      assert.equal(typeof backend[method], 'function', 'unexpected DB method');
      const result = await backend[method](...args);
      if (method === 'query') call.rowCount = result.rowCount;
      return result;
    };
  }
  const app = {
    db, log: nullLogger, config: { adminDenyCidrs: [], adminAllowCidrs: [] },
    metrics: { counter: () => ({ inc() {} }), gauge() {} },
    admin: { use() {} }, http: { post() {} }, ws: { guard() {}, route() {} },
    nowMs: () => 1000,
    provide(name, service) { services.set(name, service); },
    bus: { on(event, fn) { assert.equal(event, 'start'); starts.push(fn); } },
    timers: { every(ms, name, fn) { timers.push({ ms, name, fn }); } },
  };
  register(app);
  const service = services.get('netprobe');
  assert.equal(typeof service?.purge, 'function', 'real netprobe service was provided');
  assert.deepEqual(calls, [], 'registration does not access the DB');
  return { service, calls, starts, timers };
}

async function memoryDb() {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  try {
    await db.exec('CREATE TABLE netprobe_results (id integer PRIMARY KEY, created_at timestamptz NOT NULL)');
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}

async function seedRejectionRows(db) {
  await db.exec('TRUNCATE netprobe_results');
  await db.query(`INSERT INTO netprobe_results VALUES
    (1, now() - interval '91 days'),
    (2, now() - interval '1 hour'),
    (3, now() + interval '2 days')`);
  return snapshot(db);
}

async function snapshot(db) {
  return (await db.query('SELECT id, created_at FROM netprobe_results ORDER BY id')).rows;
}

function retentionError(ErrorClass, message) {
  return error => {
    assert.equal(Object.getPrototypeOf(error), ErrorClass.prototype, 'exact error class');
    assert.equal(error.message, message, 'stable generic message without the supplied input');
    assert.equal('cause' in error, false, 'no nested cause');
    return true;
  };
}

function throwingCoercions(value, fail) {
  return Object.defineProperties(value, {
    [Symbol.toPrimitive]: { value: fail },
    valueOf: { value: fail },
    toString: { value: fail },
  });
}

test('NX314b BASE-red: purge(-1) rejects before any DB entry and preserves seeded rows', async t => {
  const db = await memoryDb();
  try {
    const before = await seedRejectionRows(db);
    const { service, calls } = captureService(db);
    try {
      await assert.rejects(service.purge(-1));
    } finally {
      t.diagnostic(JSON.stringify({ control: 'purge(-1)', before, calls, after: await snapshot(db) }));
    }
    assert.deepEqual(calls, [], 'zero DB entries, including zero DELETEs');
    assert.deepEqual(await snapshot(db), before, 'all seeded rows are preserved');
  } finally { await db.close(); }
});

test('NX314b invalid retention: correct errors, zero DB entries, unchanged rows, no coercion', async t => {
  const db = await memoryDb();
  try {
    const numericCases = [
      ['negative integer', -1], ['negative fraction', -0.5], ['negative tiny fraction', -Number.MIN_VALUE],
      ['NaN', NaN], ['positive infinity', Infinity], ['negative infinity', -Infinity],
      ['positive fraction', 0.5], ['fraction above one', 1.5], ['positive tiny fraction', Number.MIN_VALUE],
      ['int4 overflow', 2147483648], ['fraction above int4 maximum', 2147483647.5],
      ['negative int4 overflow', -2147483649], ['maximum safe integer', Number.MAX_SAFE_INTEGER],
      ['maximum finite number', Number.MAX_VALUE],
    ];
    const typeCases = [
      ['null', () => null], ['empty string', () => ''], ['zero string', () => '0'],
      ['numeric string', () => '90'], ['untrusted string', () => 'nx314b untrusted retention'],
      ['true', () => true], ['false', () => false], ['bigint', () => 1n],
      ['symbol', () => Symbol('nx314b untrusted retention')], ['function', () => () => 0],
      ['empty array', () => []], ['numeric array', () => [1]], ['plain object', () => ({})],
      ['null-prototype object', () => Object.create(null)], ['boxed number', () => new Number(1)],
      ['array with throwing coercion hooks', fail => throwingCoercions([1], fail)],
      ['object with throwing coercion hooks', fail => throwingCoercions({}, fail)],
      ['boxed number with throwing coercion hooks', fail => throwingCoercions(new Number(1), fail)],
    ];
    const cases = [
      ...numericCases.map(([name, value]) => ({ name, make: () => value, ErrorClass: RangeError, message: RANGE_MESSAGE })),
      ...typeCases.map(([name, make]) => ({ name, make, ErrorClass: TypeError, message: TYPE_MESSAGE })),
    ];
    for (const { name, make, ErrorClass, message } of cases) {
      await t.test(name, async () => {
        const before = await seedRejectionRows(db);
        const { service, calls } = captureService(db);
        let coercions = 0;
        const input = make(() => { coercions++; throw new Error('coercion must not run'); });
        await assert.rejects(service.purge(input), retentionError(ErrorClass, message));
        assert.deepEqual(calls, [], 'zero query/one/tx/exec/ping entries and zero DELETEs');
        assert.deepEqual(await snapshot(db), before, 'rejection preserves every seeded row');
        assert.equal(coercions, 0, 'no conversion or error-message interpolation');
      });
    }
  } finally { await db.close(); }
});

async function seedCutoffRows(q, days) {
  await q.exec('TRUNCATE netprobe_results');
  // In the caller's transaction, now() is fixed for both seeding and the real DELETE.
  await q.query(`INSERT INTO netprobe_results
    SELECT id, now() - make_interval(days => $1) + make_interval(secs => delta)
    FROM (VALUES (1, -86400), (2, -1), (3, 0), (4, 1), (5, 86400)) AS seed(id, delta)`, [days]);
  assert.equal((await snapshot(q)).length, 5);
}

function assertDeleteCalls(calls, days, rowCounts) {
  assert.deepEqual(calls.map(({ method, args }) => ({ method, args })),
    rowCounts.map(() => ({ method: 'query', args: [DELETE_SQL, [days]] })),
    'unchanged parameterized SQL and original numeric argument');
  assert.deepEqual(calls.map(call => call.rowCount), rowCounts);
}

test('NX314b valid retention: real PGlite rows on both sides of each cutoff', async t => {
  const db = await memoryDb();
  try {
    assert.equal(PROBE.RETENTION_DAYS, 90, 'default retention contract');
    const cases = [
      { name: 'explicit zero', args: [0], days: 0 },
      { name: 'negative zero', args: [-0], days: -0 },
      { name: 'one day', args: [1], days: 1 },
      { name: 'omitted defaults to 90', args: [], days: 90 },
      { name: 'explicit undefined defaults to 90', args: [undefined], days: 90 },
      { name: 'explicit default 90', args: [90], days: 90 },
    ];
    for (const { name, args, days } of cases) {
      await t.test(name, async () => {
        await db.tx(async q => {
          await seedCutoffRows(q, days);
          const { service, calls } = captureService(q);
          assert.equal(await service.purge(...args), 2, 'return DELETE rowCount');
          assert.deepEqual((await snapshot(q)).map(row => row.id), [3, 4, 5],
            'delete strictly older rows; preserve the exact cutoff and newer rows');
          assert.equal(await service.purge(...args), 0, 'empty deletion returns rowCount zero');
          assert.deepEqual((await snapshot(q)).map(row => row.id), [3, 4, 5]);
          assertDeleteCalls(calls, days, [2, 0]);
          assert.ok(Object.is(calls[0].args[1][0], days), 'preserve the sign of zero in the query argument');
        });
      });
    }
    await t.test('six-hour timer uses default 90 with the same cutoff', async () => {
      await db.tx(async q => {
        await seedCutoffRows(q, 90);
        const h = captureService(q);
        assert.equal(h.starts.length, 1);
        assert.equal(h.timers.length, 0, 'no purge before start');
        h.starts[0]();
        assert.equal(h.timers.length, 1);
        const timer = h.timers[0];
        assert.equal(timer.ms, 6 * 3600_000);
        assert.equal(timer.name, 'netprobe_purge');
        assert.deepEqual(h.calls, [], 'start only schedules the purge');
        await timer.fn();
        assertDeleteCalls(h.calls, 90, [2]);
        assert.deepEqual((await snapshot(q)).map(row => row.id), [3, 4, 5]);
      });
    });
  } finally { await db.close(); }
});

test('NX314b maximum int4 is passed unchanged and returns rowCount without date construction', async () => {
  const { service, calls } = captureService({ query: async () => ({ rows: [], rowCount: 7 }) });
  assert.equal(await service.purge(2147483647), 7);
  assertDeleteCalls(calls, 2147483647, [7]);
});

test('NX314b summary and recent retain their independent valid-input coercion and results', async () => {
  const rows = [{ id: 7 }];
  const { service, calls } = captureService({ query: async () => ({ rows, rowCount: rows.length }) });
  assert.strictEqual(await service.summary({ days: '2.8' }), rows);
  assert.strictEqual(await service.summary({ days: 0 }), rows);
  assert.strictEqual(await service.recent('2.8'), rows);
  assert.strictEqual(await service.recent(0), rows);
  assert.deepEqual(calls.map(call => call.method), ['query', 'query', 'query', 'query']);
  assert.deepEqual(calls.map(call => call.args[1]), [[2], [14], [2], [50]]);
  assert.ok(calls.every(call => !/\bDELETE\b/.test(call.args[0])));
});
