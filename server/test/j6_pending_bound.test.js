import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createServices } from '../src/app.js';
import { createMetrics } from '../src/metrics.js';
import { nullLogger } from '../src/log.js';
import { createSessions, register } from '../src/game/session.js';
import { replayPersistSpool, vnDay } from '../src/game/persist.js';

async function fixture(t, count) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-j6-bound-'));
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  const metrics = createMetrics({ processMetrics: false }), warnings = [];
  t.after(async () => { metrics.stop(); await db.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  await migrate(db);
  const ids = (await db.query("INSERT INTO accounts(kind) SELECT 'guest' FROM generate_series(1,$1) RETURNING id", [count])).rows.map(r => r.id);
  await db.query(`INSERT INTO characters(account_id,nickname,discriminator,display_name)
    SELECT id, 'J6_'||n, (n%10000)::integer, 'J6_'||n FROM unnest($1::uuid[]) WITH ORDINALITY AS v(id,n)`, [ids]);
  let time = Date.parse('2026-10-01T05:00:00Z');
  const file = path.join(dir, 'persist-rows.jsonl');
  const bus = { emit() {}, on() {} }, log = { ...nullLogger, warn: (message, counts) => warnings.push({ message, counts }) };
  const sessions = createSessions({ db, metrics, bus, log, now: () => time, spoolFile: file });
  const players = ids.map(id => { const s = sessions.create(id); s.ready = true; return s; });
  const capture = async (step, day = 0) => {
    time = Date.parse('2026-10-01T05:00:00Z') + day * 86400000;
    sessions.accountPlayTime();
    for (let i = 0; i < players.length; i++) {
      const s = players[i]; s.playAcc += 2; s.idleAcc += 1; s.dirty = true;
      s.entity.x = step; s.entity.z = i;
    }
    return sessions.flush();
  };
  return { db, ids, sessions, metrics, warnings, capture, file, dir, bus, log, now: () => time };
}

function refused(outcome) {
  if (outcome) Object.assign(outcome, { commitSent: false, commitReplied: false });
  throw Object.assign(new Error('fixture connection refused'), { code: 'ECONNREFUSED' });
}
async function assertTotals(f, play, idle, x) {
  const rows = (await f.db.query(`SELECT a.id,a.play_seconds,a.idle_seconds,c.pos_x,c.pos_z
    FROM accounts a JOIN characters c ON c.account_id=a.id`)).rows;
  assert.equal(rows.length, f.ids.length);
  for (const r of rows) {
    assert.equal(Number(r.play_seconds), play);
    assert.equal(Number(r.idle_seconds), idle);
    assert.equal(r.pos_x, x);
    assert.equal(r.pos_z, f.ids.indexOf(r.id));
  }
}

test('1,000 sessions / 2,000 pre-COMMIT failures: at most 4,000 pending rows, exact totals and newest positions', async t => {
  const f = await fixture(t, 1000), tx = f.db.tx;
  f.db.tx = async (fn, outcome) => refused(outcome);
  let high = 0;
  for (let step = 1; step <= 2000; step++) {
    await f.capture(step);
    const rows = f.metrics.get('persist_pending_rows').get();
    high = Math.max(high, rows);
    assert.ok(rows <= 4000, `flush ${step}: ${rows} pending rows exceeds the documented 4000-row bound`);
    assert.ok(f.metrics.get('persist_pending_batches').get() <= 4);
  }
  assert.equal(f.warnings.length, 1, 'one counts-only warning for the outage threshold');
  assert.ok(Object.values(f.warnings[0].counts).every(Number.isInteger));
  assert.doesNotMatch(JSON.stringify(f.warnings), new RegExp(f.ids.join('|')));
  f.db.tx = tx;
  await f.sessions.flush();
  await assertTotals(f, 4000, 2000, 2000);
  assert.deepEqual((await f.db.query('SELECT DISTINCT day,seconds FROM playtime_daily')).rows, [{ day: vnDay(f.now()), seconds: 4000 }]);
  assert.equal(f.metrics.get('persist_pending_rows').get(), 0);
  assert.equal(f.metrics.get('persist_pending_batches').get(), 0);
  await f.sessions.flush();
  await assertTotals(f, 4000, 2000, 2000);
  t.diagnostic(`2000 failed flushes × 1000 sessions; maximum pending rows=${high}; recovered play=4000 idle=2000 per account`);
});

test('lost COMMIT ACK followed by 500 refused flushes resolves the watermark before compaction', async t => {
  const f = await fixture(t, 10), tx = f.db.tx;
  f.db.tx = async (fn, outcome) => {
    await tx(fn, outcome);
    outcome.commitReplied = false; // The server committed; the transport lost its reply.
    throw new Error('fixture lost ACK');
  };
  await f.capture(1);
  assert.equal(f.metrics.get('persist_pending_ambiguous_batches').get(), 1);
  const receipt = await f.db.one('SELECT writer_id,sequence FROM persist_writers');
  assert.equal(Number(receipt.sequence), 1);
  f.db.tx = async (fn, outcome) => refused(outcome);
  for (let i = 2; i <= 501; i++) {
    await f.capture(i);
    assert.equal(f.metrics.get('persist_pending_ambiguous_batches').get(), 1, 'lost-ACK batch must never be merged');
    assert.ok(f.metrics.get('persist_pending_batches').get() <= 8);
  }
  f.db.tx = tx;
  await f.sessions.flush();
  await assertTotals(f, 1002, 501, 501);
  assert.equal(f.metrics.get('persist_pending_ambiguous_batches').get(), 0);
  assert.equal((await f.db.one('SELECT count(*) AS n FROM persist_writers')).n, 1);
});

test('COMMIT dispatched without landing: watermark releases the rolled-back batch to apply exactly once', async t => {
  const f = await fixture(t, 2), tx = f.db.tx;
  f.db.tx = async (fn, outcome) => {
    try {
      // Execute the real writes, then model the server rolling back after a failed COMMIT dispatch.
      await tx(async q => { await fn(q); throw new Error('fixture disconnected before COMMIT landed'); });
    } catch (error) {
      Object.assign(outcome, { commitSent: true, commitReplied: false });
      throw error;
    }
  };
  await f.capture(1);
  assert.equal(f.metrics.get('persist_pending_ambiguous_batches').get(), 1);
  assert.equal((await f.db.one('SELECT count(*) AS n FROM persist_writers')).n, 0);
  assert.equal(Number((await f.db.one('SELECT sum(play_seconds) AS n FROM accounts')).n), 0);
  f.db.tx = tx;
  await f.capture(2);
  await f.sessions.flush();
  await assertTotals(f, 4, 2, 2);
});

test('captures while a transaction is in flight compact only the unsent tail and keep the newest pose', async t => {
  const f = await fixture(t, 10), tx = f.db.tx;
  let release, entered;
  const gate = new Promise(resolve => { release = resolve; });
  const started = new Promise(resolve => { entered = resolve; });
  f.db.tx = (fn, outcome) => tx(async q => {
    const out = await fn(q);
    entered();
    await gate;
    return out;
  }, outcome);
  const first = f.capture(1);
  await started;
  const writes = [];
  try {
    for (let step = 2; step <= 50; step++) {
      writes.push(f.capture(step));
      assert.ok(f.metrics.get('persist_pending_batches').get() <= 8);
    }
  } finally { release(); }
  await first;
  await Promise.all(writes);
  await assertTotals(f, 100, 50, 50);
  assert.equal(f.metrics.get('persist_pending_rows').get(), 0);
});

test('hard overflow spools while running; restart without graceful shutdown replays once', async t => {
  const f = await fixture(t, 400), tx = f.db.tx;
  f.db.tx = async (fn, outcome) => refused(outcome);
  // Different VN days are irreducible rows: compaction must preserve all 26 daily totals.
  for (let day = 0; day < 26; day++) await f.capture(day + 1, day);
  assert.notEqual(f.sessions.stopped, true);
  assert.equal(fs.existsSync(f.file), true, 'overflow must be durable without calling shutdown');
  if (process.platform !== 'win32') assert.equal(fs.statSync(f.file).mode & 0o777, 0o600);
  // Captures after overflow must refresh the spool too, including the latest position/seconds.
  await f.capture(27, 25);
  const saved = fs.readFileSync(f.file);
  const batches = saved.toString().trim().split('\n').map(JSON.parse);
  assert.equal(batches.reduce((n, b) => n + b.rows.reduce((m, r) => m + r.play, 0), 0), 400 * 54);
  f.db.tx = tx;
  const startup = { ...createServices(), db: f.db, metrics: createMetrics({ processMetrics: false }),
    bus: f.bus, log: f.log, nowMs: f.now, config: { dataDir: f.dir, tickHz: 20, snapHz: 10 } };
  t.after(() => startup.metrics.stop());
  // Abandon the old manager exactly as a crashed application would; only the separate DB and spool survive.
  await register(startup);
  await assertTotals(f, 54, 27, 27);
  assert.equal(fs.existsSync(f.file), false);
  assert.equal((await f.db.one('SELECT count(DISTINCT day) AS n FROM playtime_daily')).n, 26);
  fs.writeFileSync(f.file, saved, { mode: 0o600 });
  await replayPersistSpool(f.db, f.file);
  await assertTotals(f, 54, 27, 27);
});
