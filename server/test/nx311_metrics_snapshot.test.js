import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createDb, runTx } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { quest3DailyMetrics, quest3MetricsHistory, purgeQuest3Metrics, register } from '../src/api/quest3_metrics.js';

const day = '2026-10-21';
const deferred = () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
};

function aggregateKind(sql) {
  if (/FROM economy_daily/.test(sql)) return 'economy';
  if (/GROUP BY step,finished/.test(sql)) return 'tutorial';
  if (/generate_series\(0,13\)/.test(sql)) return 'skips';
  if (/AS entered/.test(sql)) return 'timing';
  if (/AS contracts FROM job_contracts/.test(sql)) return 'jobs';
  if (/\) first_job/.test(sql)) return 'firstJobs';
  if (/AS stamps FROM passport_stamps/.test(sql)) return 'stamps';
  if (/complete_passports/.test(sql)) return 'passports';
  throw new Error('unexpected aggregate SQL');
}

function aggregateRows(kind, { version, clock }) {
  switch (kind) {
    case 'economy': return [
      { job_id: 'shipper', flow: 'expense', source: 'job_cost', transactions: version, total_amount: String(version * 10) },
      { job_id: 'shipper', flow: 'income', source: 'job_gross', transactions: version, total_amount: String(version * 100) },
    ];
    // The model's clock crosses a history transition independently of its data version.
    // Both historical SQL reads must see the same now()/cutoff and therefore the same step.
    case 'tutorial': return [{ step: clock === 1 ? 3 : 4, finished: false, players: version, stuck: clock === 1 ? 0 : version }];
    case 'skips': return [{ step: clock === 1 ? 3 : 4, players: version }];
    case 'timing': return [{ entered: version, completed: version, in_window: version, legacy_unknown: version }];
    case 'jobs': return [{ job_id: 'shipper', status: 'done', contracts: version }];
    case 'firstJobs': return [{ job_id: 'shipper', players: version }];
    case 'stamps': return [{ landmark_id: 'station', stamps: version }];
    case 'passports': return [{ complete: version }];
    default: throw new Error('unexpected aggregate kind');
  }
}

// A deterministic transaction/snapshot model, not a live PostgreSQL concurrency test.
// Pool reads capture the committed state individually. A configured transaction owns
// one view and one SQL clock, even while the test publishes a concurrent commit.
function snapshotModel({ pauseAt = 1, failKind } = {}) {
  const reached = deferred(), resume = deferred();
  const reads = [], transactions = [];
  let committed = { version: 1, clock: 1 }, readCount = 0;
  async function query(context, sql, params) {
    const ordinal = ++readCount;
    if (ordinal > pauseAt) await resume.promise;
    const view = { ...(context?.view ?? committed) };
    const kind = aggregateKind(sql);
    reads.push({ kind, day: params?.[0], ...view, owned: !!context });
    if (ordinal === pauseAt) {
      reached.resolve();
      await resume.promise;
    }
    if (kind === failKind) throw new Error('injected aggregate failure');
    const rows = aggregateRows(kind, view);
    return { rows, rowCount: rows.length };
  }
  const db = {
    query: (sql, params) => query(null, sql, params),
    one: async (sql, params) => (await query(null, sql, params)).rows[0],
    async tx(fn) {
      const context = { view: { ...committed }, configured: false, statements: [], outcome: 'active' };
      transactions.push(context);
      const read = (sql, params) => {
        assert.equal(context.configured, true, 'configure the snapshot before reading');
        context.statements.push(sql);
        return query(context, sql, params);
      };
      try {
        const result = await fn({
          async exec(sql) {
            assert.equal(context.statements.length, 0, 'SET TRANSACTION must be first');
            assert.match(sql, /^SET TRANSACTION ISOLATION LEVEL REPEATABLE READ,? READ ONLY;?$/i);
            context.statements.push(sql);
            context.configured = true;
          },
          query: read,
          one: async (sql, params) => (await read(sql, params)).rows[0],
        });
        context.outcome = 'committed';
        return result;
      } catch (error) {
        context.outcome = 'rolled back';
        throw error;
      }
    },
  };
  return {
    db, reads, transactions, reached: reached.promise,
    publish: view => { committed = view; },
    release: () => resume.resolve(),
  };
}

async function switchDuringRead(model, read, next = { version: 2, clock: 2 }) {
  const pending = read(model.db);
  try {
    await Promise.race([model.reached, pending.then(() => { throw new Error('read completed before the barrier'); })]);
    model.publish(next);
    model.release();
    return await pending;
  } finally {
    model.release();
    await pending.catch(() => {});
  }
}

function assertOneVersion(result) {
  const observed = {
    economy: result.economy.map(row => row.transactions),
    grossWages: result.grossWages / 100,
    sinks: result.sinks / 10,
    tutorial: result.tutorial.enrolled,
    skips: result.tutorial.skippedSteps[0].players,
    timing: [result.tutorial.enteredToday, result.tutorial.completedToday,
      result.tutorial.completedIn20To30Minutes, result.tutorial.legacyUnknownEntry],
    jobs: result.jobs[0].contracts,
    firstJobs: result.firstJobs[0].players,
    stamps: result.stamps[0].stamps,
    passports: result.completePassports,
  };
  assert.deepEqual(observed, {
    economy: [1, 1], grossWages: 1, sinks: 1, tutorial: 1, skips: 1,
    timing: [1, 1, 1, 1], jobs: 1, firstJobs: 1, stamps: 1, passports: 1,
  }, 'all eight observed aggregates must belong to the original committed version');
}

test('NX311 daily output stays coherent across a concurrent commit between pool reads', { timeout: 5000 }, async () => {
  const model = snapshotModel();
  const result = await switchDuringRead(model, db => quest3DailyMetrics(db, day));
  assertOneVersion(result);
  assert.equal(model.reads.length, 8);
  assert.equal(model.transactions.length, 1);
  assert.equal(model.transactions[0].outcome, 'committed');
  assert.ok(model.reads.every(row => row.owned));
});

for (const pauseAt of [1, 8]) {
  test(`NX311 whole history keeps one version when a commit follows aggregate ${pauseAt}`, { timeout: 5000 }, async () => {
    const model = snapshotModel({ pauseAt });
    const history = await switchDuringRead(model, db => quest3MetricsHistory(db, day, 3));
    assert.deepEqual(history.map(row => row.day), ['2026-10-19', '2026-10-20', day]);
    for (const result of history) assertOneVersion(result);
    assert.equal(model.reads.length, 24);
    assert.equal(model.transactions.length, 1, 'all days must share one transaction');
    assert.ok(model.reads.every(row => row.owned));
  });
}

test('NX311 SQL now keeps historical steps and skips at one cutoff while the clock advances', { timeout: 5000 }, async () => {
  const model = snapshotModel({ pauseAt: 2 });
  const result = await switchDuringRead(model, db => quest3DailyMetrics(db, day), { version: 1, clock: 2 });
  assert.equal(result.tutorial.steps[0].step, 3);
  assert.deepEqual(result.tutorial.skippedSteps, [{ step: 3, players: 1 }],
    'observed history and skip state must use the same transaction-time cutoff');
  assert.equal(result.tutorial.steps[0].stuck, 0);
});

// This pg-shaped client is a controlled adapter through the real runTx API.
// It checks protocol/ownership and error cleanup, not live PostgreSQL concurrency.
function controlledPg({ failAt, failSet = false } = {}) {
  const events = [], failure = new Error('controlled aggregate failure');
  let reads = 0, checkouts = 0;
  const client = new EventEmitter();
  client.query = async (sql, params) => {
    events.push({ sql, params });
    if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rows: [], rowCount: 0 };
    if (/^SET TRANSACTION/.test(sql)) {
      if (failSet) throw failure;
      return { rows: [], rowCount: 0 };
    }
    if (++reads === failAt) throw failure;
    const rows = aggregateRows(aggregateKind(sql), { version: 1, clock: 1 });
    return { rows, rowCount: rows.length };
  };
  client.release = error => { events.push({ sql: 'RELEASE', error }); };
  const pool = { async connect() { checkouts++; return client; } };
  const escaped = () => { throw new Error('aggregate escaped its owned client'); };
  return {
    db: { tx: fn => runTx(pool, fn), query: escaped, one: escaped, exec: escaped },
    client, events, failure, checkouts: () => checkouts,
  };
}

function assertProtocol(adapter, expectedReads, terminal = 'COMMIT') {
  const sql = adapter.events.map(event => event.sql);
  assert.equal(adapter.checkouts(), 1);
  assert.equal(sql[0], 'BEGIN');
  assert.match(sql[1], /^SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY$/);
  assert.equal(sql.slice(2, -2).length, expectedReads);
  for (const statement of sql.slice(2, -2)) assert.match(statement, /^(SELECT|WITH)\b/);
  assert.deepEqual(sql.slice(-2), [terminal, 'RELEASE']);
  assert.equal(sql.filter(statement => statement === terminal).length, 1);
  assert.equal(adapter.client.listenerCount('error'), 0, 'transaction listener is released');
  assert.equal(adapter.events.at(-1).error, undefined, 'healthy client is returned to the pool');
}

for (const days of [1, 3]) {
  test(`NX311 controlled pg adapter: ${days === 1 ? 'daily' : 'history'} begins, configures, reads and commits`, async () => {
    const adapter = controlledPg();
    const result = days === 1 ? [await quest3DailyMetrics(adapter.db, day)] : await quest3MetricsHistory(adapter.db, day, days);
    for (const row of result) assertOneVersion(row);
    assertProtocol(adapter, 8 * days);
  });
}

for (const [label, days, failAt] of [['daily', 1, 5], ['later history day', 3, 12]]) {
  test(`NX311 controlled pg adapter: ${label} query failure rolls back the whole result`, async () => {
    const adapter = controlledPg({ failAt });
    const read = days === 1 ? quest3DailyMetrics(adapter.db, day) : quest3MetricsHistory(adapter.db, day, days);
    await assert.rejects(read, error => error === adapter.failure);
    assertProtocol(adapter, days === 1 ? 8 : 16, 'ROLLBACK');
    assert.ok(!adapter.events.some(event => event.sql === 'COMMIT'), 'no successful or partial dashboard is committed');
  });
}

test('NX311 controlled pg adapter: rejected isolation setup rolls back before any aggregate', async () => {
  const adapter = controlledPg({ failSet: true });
  await assert.rejects(quest3DailyMetrics(adapter.db, day), error => error === adapter.failure);
  assertProtocol(adapter, 0, 'ROLLBACK');
});

test('NX311 invalid day and range inputs do zero SQL and acquire zero transactions', async () => {
  const adapter = controlledPg();
  const badRequest = { status: 400, code: 'bad_request' };
  for (const invalid of [undefined, null, '', 20261021, '2026-02-29', '2026-02-31', '2026-13-01',
    '2026-10-00', '2026-1-01', '2026-10-21T00:00:00Z', "2026-01-01' OR true"]) {
    await assert.rejects(quest3DailyMetrics(adapter.db, invalid), badRequest);
    await assert.rejects(quest3MetricsHistory(adapter.db, invalid, 2), badRequest);
  }
  for (const days of [0, -1, 32, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '2', null]) {
    await assert.rejects(quest3MetricsHistory(adapter.db, day, days), badRequest);
  }
  assert.equal(adapter.checkouts(), 0);
  assert.deepEqual(adapter.events, []);
});

test('NX311 valid leap day, default seven days and maximum 31 days retain chronological bounds', async () => {
  const leap = controlledPg();
  assert.equal((await quest3DailyMetrics(leap.db, '2024-02-29')).day, '2024-02-29');
  assertProtocol(leap, 8);
  const defaults = controlledPg();
  const week = await quest3MetricsHistory(defaults.db, day);
  assert.equal(week.length, 7);
  assert.equal(week[0].day, '2026-10-15');
  assert.equal(week.at(-1).day, day);
  assertProtocol(defaults, 56);
  const maximum = controlledPg();
  const month = await quest3MetricsHistory(maximum.db, day, 31);
  assert.equal(month.length, 31);
  assert.equal(month[0].day, '2026-09-21');
  assert.equal(month.at(-1).day, day);
  assert.deepEqual(month.map(row => row.day), month.map(row => row.day).sort());
  assertProtocol(maximum, 248);
});

const landmarks = ['station', 'opera', 'quanhoa', 'lechan', 'lake', 'market', 'cathedral',
  'postoffice', 'museum', 'bridge', 'port', 'dennghe', 'dinhhk', 'chuahang'];

async function seedMetrics(db) {
  const accounts = [];
  const onboarding = [
    { start: '2026-10-20T16:50:00Z', end: '2026-10-20T17:15:00Z', skipped: 0,
      history: [['2026-10-20T16:50:00Z', 0, 0, false], ['2026-10-20T16:55:00Z', 1, 0, false], ['2026-10-20T17:15:00Z', null, 0, true]] },
    { start: '2026-10-21T00:00:00Z', end: '2026-10-21T00:25:00Z', skipped: 8,
      history: [['2026-10-21T00:00:00Z', 0, 8, false], ['2026-10-21T00:25:00Z', null, 8, true]] },
    { start: '2026-10-19T16:59:00Z', end: null, skipped: 8196,
      history: [['2026-10-19T16:59:00Z', 5, 8196, false], ['2026-10-20T17:00:00Z', 6, 8196, false]] },
    { start: null, end: null, skipped: 0, history: [['2026-10-20T17:00:00Z', 8, 0, false]] },
    ...[['01:00:00', '01:20:00'], ['02:00:00', '02:30:00'], ['03:00:00', '03:19:59'], ['04:00:00', '04:30:01']].map(([start, end]) => ({
      start: `2026-10-21T${start}Z`, end: `2026-10-21T${end}Z`, skipped: 0,
      history: [[`2026-10-21T${start}Z`, 0, 0, false], [`2026-10-21T${end}Z`, null, 0, true]],
    })),
  ];
  for (const row of onboarding) {
    const { id } = await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id');
    accounts.push(id);
    const history = row.history.map(([at, step, skipped, finished]) => ({ at, step, skipped, finished }));
    await db.query(`INSERT INTO onboarding(account_id,step,skipped,finished,started_at,completed_at,history)
      VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)`,
    [id, history.at(-1).step, row.skipped, !!row.end, row.start, row.end, JSON.stringify(history)]);
  }
  await db.exec(`INSERT INTO economy_daily(day,job_id,flow,source,transactions,total_amount) VALUES
    ('2026-10-20','guide','income','job_gross',2,400),
    ('2026-10-20','shipper','expense','job_cost',3,30),
    ('2026-10-20','shipper','income','job_gross',4,600),
    ('2026-10-20','shipper','income','bonus',1,7),
    ('2026-10-20','starter','grant','starter',1,5),
    ('2026-10-21','shipper','expense','job_cost',1,11),
    ('2026-10-21','shipper','income','job_gross',2,700),
    ('2026-10-21','taxi','expense','fuel',2,23),
    ('2026-10-21','taxi','income','job_gross',1,300),
    ('2026-10-21','taxi','refund','job_cost',1,3),
    ('2026-04-26','none','grant','retention',1,1),
    ('2026-04-27','none','grant','retention',1,1)`);
  const jobs = [
    [0, 'guide', 'done', '2026-10-19T10:00Z', '2026-10-20T16:59Z'],
    [0, 'shipper', 'done', '2026-10-20T16:40Z', '2026-10-20T17:00Z'],
    [1, 'shipper', 'accepted', '2026-10-20T16:59Z', null],
    [1, 'taxi', 'done', '2026-10-21T05:00Z', '2026-10-21T05:10Z'],
    [2, 'taxi', 'cancelled', '2026-10-20T17:00Z', null],
    [3, 'guide', 'offered', null, null],
    [4, 'guide', 'done', '2026-10-21T02:00Z', '2026-10-21T02:10Z'],
    [4, 'shipper', 'done', '2026-10-21T02:00Z', '2026-10-21T02:10Z'],
  ];
  for (const [index, [account, job, status, accepted, finished]] of jobs.entries()) {
    await db.query(`INSERT INTO job_contracts(id,account_id,offer_id,job_id,status,accepted_at,finished_at,expires_at)
      VALUES($1,$2,$3,$4,$5,$6,$7,'2026-10-22T00:00Z')`,
    [`00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`, accounts[account], `snapshot-${index}`, job, status, accepted, finished]);
  }
  for (const landmark of landmarks) {
    await db.query('INSERT INTO passport_stamps(account_id,landmark_id,stamped_at) VALUES($1,$2,$3)',
      [accounts[0], landmark, landmark === 'station' ? '2026-10-20T17:00Z' : '2026-10-20T16:59Z']);
  }
  for (const [account, landmark, at] of [[1, 'station', '2026-10-20T16:59Z'], [1, 'opera', '2026-10-21T00:00Z'], [2, 'station', '2026-10-21T00:00Z']]) {
    await db.query('INSERT INTO passport_stamps(account_id,landmark_id,stamped_at) VALUES($1,$2,$3)', [accounts[account], landmark, at]);
  }
  return accounts;
}

function expectedMetrics(day) {
  const previous = day === '2026-10-20';
  const economy = (previous ? [
    ['guide', 'income', 'job_gross', 2, 400], ['shipper', 'expense', 'job_cost', 3, 30],
    ['shipper', 'income', 'bonus', 1, 7], ['shipper', 'income', 'job_gross', 4, 600], ['starter', 'grant', 'starter', 1, 5],
  ] : [
    ['shipper', 'expense', 'job_cost', 1, 11], ['shipper', 'income', 'job_gross', 2, 700],
    ['taxi', 'expense', 'fuel', 2, 23], ['taxi', 'income', 'job_gross', 1, 300], ['taxi', 'refund', 'job_cost', 1, 3],
  ]).map(([job_id, flow, source, transactions, total_amount]) => ({ job_id, flow, source, transactions, total_amount }));
  return {
    day, timezone: 'Asia/Ho_Chi_Minh',
    tutorial: {
      scope: 'as_of_day_end', enrolled: previous ? 2 : 8,
      steps: previous ? [{ step: 1, finished: false, players: 1, stuck: 0 }, { step: 5, finished: false, players: 1, stuck: 1 }] : [
        { step: 6, finished: false, players: 1, stuck: 1 }, { step: 8, finished: false, players: 1, stuck: 1 },
        { step: null, finished: true, players: 6, stuck: 0 },
      ],
      skippedSteps: (previous ? [2, 13] : [2, 3, 13]).map(step => ({ step, players: 1 })),
      stuckDefinition: 'unfinished_without_transition_24h_as_of_day_end',
      enteredToday: previous ? 1 : 5, completedToday: previous ? 0 : 6, completedIn20To30Minutes: previous ? 0 : 3,
      durationDefinition: 'server_elapsed_20_to_30_minutes_without_skips_including_disconnects',
      legacyUnknownEntry: 1, unavailable: [],
    },
    jobs: previous ? [{ job_id: 'guide', status: 'done', contracts: 1 }, { job_id: 'shipper', status: 'accepted', contracts: 1 }] : [
      { job_id: 'guide', status: 'done', contracts: 1 }, { job_id: 'shipper', status: 'done', contracts: 2 },
      { job_id: 'taxi', status: 'cancelled', contracts: 1 }, { job_id: 'taxi', status: 'done', contracts: 1 },
    ],
    firstJobs: previous ? [{ job_id: 'shipper', players: 1 }] : [{ job_id: 'guide', players: 1 }, { job_id: 'taxi', players: 1 }],
    economy, grossWages: 1000, sinks: previous ? 30 : 34,
    stamps: previous ? [...landmarks].sort().map(landmark_id => ({ landmark_id, stamps: 1 })) : [
      { landmark_id: 'opera', stamps: 1 }, { landmark_id: 'station', stamps: 2 },
    ],
    completePassports: 1,
  };
}

async function databaseImage(db) {
  const { rows: tables } = await db.query(`SELECT table_name FROM information_schema.tables
    WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name`);
  const image = [];
  for (const { table_name: name } of tables) {
    assert.match(name, /^[a-z0-9_]+$/);
    image.push([name, (await db.one(`SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),'[]'::jsonb) AS rows FROM "${name}" t`)).rows]);
  }
  return image;
}

function observePglite(db, { failAt } = {}) {
  const transactions = [];
  let active = false, reads = 0;
  const escaped = () => { throw new Error('PGlite read escaped the transaction client'); };
  return {
    transactions,
    db: {
      query: escaped, one: escaped, exec: escaped,
      async tx(fn) {
        assert.equal(active, false, 'history must not nest PGlite transactions');
        active = true;
        const record = { statements: [], probes: [], outcome: 'active' };
        transactions.push(record);
        try {
          const result = await db.tx(async q => {
            const observe = method => async (sql, params) => {
              record.statements.push(sql);
              if (method !== 'exec' && ++reads === failAt) return q.one('SELECT 1/0');
              const value = await q[method](sql, params);
              if (!failAt) record.probes.push(await q.one(`SELECT current_setting('transaction_isolation') AS isolation,
                current_setting('transaction_read_only') AS read_only,now() AS at`));
              return value;
            };
            return fn({ exec: observe('exec'), query: observe('query'), one: observe('one') });
          });
          record.outcome = 'committed';
          return result;
        } catch (error) {
          record.outcome = 'rolled back';
          throw error;
        } finally { active = false; }
      },
    },
  };
}

test('NX311 real migrated PGlite preserves complete daily/history JSON, service, route and every table', { timeout: 120000 }, async () => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  try {
    const migration = await migrate(db);
    assert.ok(migration.current >= 74);
    const accounts = await seedMetrics(db);
    const before = await databaseImage(db);
    const observed = observePglite(db);
    const previous = expectedMetrics('2026-10-20'), latest = expectedMetrics(day);
    assert.deepEqual(await quest3DailyMetrics(observed.db, '2026-10-20'), previous);
    assert.deepEqual(await quest3DailyMetrics(observed.db, day), latest);
    const history = await quest3MetricsHistory(observed.db, day, 2);
    assert.deepEqual(history, [previous, latest]);
    for (const account of accounts) assert.equal(JSON.stringify(history).includes(account), false);

    let service, route, startup, timer;
    register({ db: observed.db, nowMs: () => Date.UTC(2026, 9, 21, 12),
      provide(name, value) { assert.equal(name, 'quest3Metrics'); service = value; },
      admin: { get(path, handler, options) { route = { path, handler, options }; } },
      bus: { on(name, handler) { assert.equal(name, 'start'); startup = handler; } },
      timers: { every(ms, name, handler) { timer = { ms, name, handler }; } },
    });
    assert.equal(route.path, '/admin/api/quest3/metrics');
    assert.deepEqual(route.options, { auth: 'admin' });
    startup();
    assert.equal(timer.ms, 21600000);
    assert.equal(timer.name, 'quest3_metrics_purge');
    assert.equal(typeof timer.handler, 'function');
    assert.deepEqual(await service.read({ day: '2026-10-20' }), previous);
    assert.deepEqual(await service.read({}), latest, 'default day is still the Vietnam day');
    assert.deepEqual(await service.read({ day, days: '2' }), { history: [previous, latest] });
    assert.deepEqual(await route.handler({ queryObj: { day, days: '2' } }), { history: [previous, latest] });
    const count = observed.transactions.length;
    await assert.rejects(service.read({ day: '2026-02-31' }), { status: 400 });
    await assert.rejects(route.handler({ queryObj: { day, days: '32' } }), { status: 400 });
    assert.equal(observed.transactions.length, count);

    assert.deepEqual(observed.transactions.map(tx => tx.statements.length), [9, 9, 17, 9, 9, 17, 17]);
    for (const tx of observed.transactions) {
      assert.equal(tx.outcome, 'committed');
      assert.equal(tx.statements[0], 'SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
      for (const sql of tx.statements.slice(1)) assert.match(sql, /^(SELECT|WITH)\b/);
      assert.equal(tx.probes.length, tx.statements.length);
      for (const probe of tx.probes) {
        assert.equal(probe.isolation, 'repeatable read');
        assert.equal(probe.read_only, 'on');
        assert.equal(probe.at.getTime(), tx.probes[0].at.getTime(), 'real SQL now() is fixed within the transaction');
      }
    }
    assert.deepEqual(await databaseImage(db), before, 'every migrated public table is unchanged after all dashboard reads');

    const broken = observePglite(db, { failAt: 12 });
    await assert.rejects(quest3MetricsHistory(broken.db, day, 3), { code: '22012' });
    assert.equal(broken.transactions.length, 1);
    assert.equal(broken.transactions[0].outcome, 'rolled back');
    assert.deepEqual(await db.one('SELECT 1 AS alive'), { alive: 1 }, 'PGlite remains usable after a later-day SQL failure');
    assert.deepEqual(await databaseImage(db), before);

    assert.equal(await purgeQuest3Metrics(db, Date.UTC(2026, 9, 24)), 1);
    assert.deepEqual((await db.query("SELECT day FROM economy_daily WHERE source='retention' ORDER BY day")).rows,
      [{ day: '2026-04-27' }], 'purge still retains the exact 180-day boundary');
  } finally { await db.close(); }
});
