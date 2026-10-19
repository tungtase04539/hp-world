// PERSIST-FLUSH-LOSS regression: a failed persist flush must not drop rows.
// Before the fix, _row() cleared dirty / subtracted playAcc and ended.splice(0) removed the final rows of
// ended sessions BEFORE the DB write; on a transient error the catch only logged and returned 0, so the
// last position and the accumulated play time of that batch were lost for good.
// Now a failed write re-queues its rows (merged per account: play summed, newest position kept) and the
// next flush writes them first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSessions } from '../src/game/session.js';
import { createMetrics } from '../src/metrics.js';
import { nullLogger } from '../src/log.js';
import { MODE } from '../../js/shared/constants.js';

// fake db: `failNext` transactions throw (simulating pool exhaustion / restart); successful ones are captured
function fakeDb(failNext = 0) {
  const db = {
    txCalls: 0,
    writes: [],                    // one entry per committed transaction: [{sql, params}]
    async tx(fn) {
      db.txCalls++;
      if (failNext > 0) { failNext--; throw new Error('db temporarily unavailable'); }
      const qs = [];
      await fn({ query: async (sql, params) => { qs.push({ sql, params }); } });
      db.writes.push(qs);
    },
  };
  return db;
}

function boot(db, log = nullLogger) {
  const metrics = createMetrics({ processMetrics: false });
  const bus = { emit() {}, on() {} };
  return createSessions({ log, metrics, bus, db, now: () => 1_000_000 });
}

// what actually reached the DB: positions from the characters UPDATE, play from the playtime_daily INSERT
// (the accounts UPDATE carries the same json, so reading both would double-count)
function writtenRows(db) {
  const out = new Map();
  for (const qs of db.writes) {
    for (const { sql, params } of qs) {
      if (!sql.includes('jsonb_to_recordset')) continue;
      const arr = JSON.parse(params[0]);
      for (const r of arr) {
        const row = out.get(r.id) || { play: 0 };
        if (sql.includes('UPDATE characters c')) {
          row.x = r.x; row.z = r.z; row.y = r.y; row.yaw = r.yaw; row.cell = r.cell;
        } else if (sql.includes('INSERT INTO playtime_daily')) {
          row.play += r.s;
        } else continue;
        out.set(r.id, row);
      }
    }
  }
  return out;
}

function liveSession(mgr, accountId, x, z) {
  const s = mgr.create(accountId);
  mgr.activate(s);                 // ready + state 'active' + in the sweep list
  s.entity.setPose(x, z, 0, 0, 0, MODE.WALK, 0);
  return s;
}

test('a failed flush re-queues the rows of active and ended sessions; the next flush writes them', async () => {
  const db = fakeDb(2);            // first two transactions fail, then the DB is back
  const mgr = boot(db);
  const A = 'acc-active', B = 'acc-ended';
  const a = liveSession(mgr, A, 10, 20);
  a.playAcc = 12.4; a.dirty = true;
  const b = liveSession(mgr, B, 30, 40);
  b.playAcc = 5.6; b.dirty = true;

  mgr.end(b);                      // queues B's final row and flushes it → tx #1 fails
  assert.equal(await mgr.flush(), 0);   // tx #2 fails too, with A's row merged into the same batch
  assert.equal(db.txCalls, 2);
  assert.equal(db.writes.length, 0, 'nothing was committed by the failed flushes');

  assert.equal(await mgr.flush(), 2);   // tx #3 retries both rows first
  assert.equal(db.writes.length, 1);
  const rows = writtenRows(db);
  assert.ok(rows.get(A), 'active account was written after the retry');
  assert.ok(rows.get(A).play >= 12, `play ${rows.get(A).play}`);
  assert.equal(rows.get(A).x, 10); assert.equal(rows.get(A).z, 20);
  assert.ok(rows.get(B), 'ended account final row was written after the retry');
  assert.equal(rows.get(B).play, 5);
  assert.equal(rows.get(B).x, 30); assert.equal(rows.get(B).z, 40);
});

test('after a failed flush, new play and the newest position merge into the retry (no double count)', async () => {
  const db = fakeDb(1);            // only the first transaction fails
  const mgr = boot(db);
  const A = 'acc-retry-newer';
  const s = liveSession(mgr, A, 10, 20);
  s.playAcc = 12.4; s.dirty = true;

  assert.equal(await mgr.flush(), 0);    // 12 s + (10,20) must survive in the retry queue
  assert.ok(Math.abs(s.playAcc - 0.4) < 1e-9);   // the 12 s were taken out of playAcc (old code lost them)
  mgr.sweep(1.6);                        // 2.0 s more while the DB is down
  s.entity.setPose(11, 22, 0, 0, 0, MODE.WALK, 0); s.dirty = true;   // and the player moved

  assert.equal(await mgr.flush(), 1);    // one merged row per account
  assert.equal(db.txCalls, 2);
  const rows = writtenRows(db);
  assert.equal(rows.get(A).play, 14);    // 12 + 2, written exactly once
  assert.equal(rows.get(A).x, 11); assert.equal(rows.get(A).z, 22);   // newest position wins
});

test('when the first flush succeeds the play seconds are written once, not on the next flush', async () => {
  const db = fakeDb();
  const mgr = boot(db);
  const A = 'acc-once';
  const s = liveSession(mgr, A, 10, 20);
  s.playAcc = 12.4; s.dirty = true;

  assert.equal(await mgr.flush(), 1);
  assert.equal(await mgr.flush(), 1);    // nothing left to write: returns the completed chain
  assert.equal(db.txCalls, 1);
  const rows = writtenRows(db);
  assert.equal(rows.get(A).play, 12);
  assert.equal(rows.get(A).x, 10); assert.equal(rows.get(A).z, 20);
});

test('a failure streak logs once; a successful flush ends it', async () => {
  const errors = [];
  const log = { ...nullLogger, error: (msg) => errors.push(msg) };
  const db = fakeDb(3);
  const mgr = boot(db, log);
  const s = liveSession(mgr, 'acc-log', 1, 2);
  s.playAcc = 2.4; s.dirty = true;
  for (let i = 0; i < 3; i++) assert.equal(await mgr.flush(), 0);
  assert.equal(db.txCalls, 3);
  assert.equal(errors.length, 1, `logged ${errors.length} times`);
  assert.equal(await mgr.flush(), 1);    // DB back: the row is retried and written
  assert.equal(writtenRows(db).get('acc-log').play, 2);
});

test('shutdown: the final flush runs once and no write happens after stopped is set', async () => {
  const db = fakeDb();
  const mgr = boot(db);
  const s = liveSession(mgr, 'acc-shutdown', 5, 6);
  s.playAcc = 2.5; s.dirty = true;
  await mgr.flush();
  assert.equal(db.txCalls, 1);
  mgr.stopped = true;                    // sim.js sets this right after awaiting the final flush
  assert.equal(await mgr.flush(), 1);    // returns the completed chain, no new write
  assert.equal(db.txCalls, 1);
});
