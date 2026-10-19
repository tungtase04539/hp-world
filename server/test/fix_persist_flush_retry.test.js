// PERSIST-FLUSH-LOSS (G3): a failed persistence flush must not lose rows. Rows of the failed batch (active sessions'
// play time + dirty position, ended sessions' final rows) are written by the next flush; play seconds are never
// double counted; one batch never carries two rows for the same account (Postgres refuses
// "ON CONFLICT DO UPDATE command cannot affect row a second time" for playtime_daily).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMetrics } from '../src/metrics.js';
import { createSessions } from '../src/game/session.js';
import { nullLogger } from '../src/log.js';
import { MODE } from '../../js/shared/constants.js';

// fake db for persist.flushRows: db.tx(fn) with q.query(sql, params); commits only when the whole tx succeeds
function fakeDb() {
  const db = {
    down: false, failures: 0, txs: [],
    async tx(fn) {
      if (db.down) { db.failures++; throw Object.assign(new Error('connection terminated'), { code: '57P01' }); }
      const stmts = [];
      const q = {
        async query(sql, params = []) {
          const s = String(sql);
          if (/UPDATE\s+characters/i.test(s)) {
            const v = JSON.parse(params[0]);
            const ids = v.map((r) => r.id);
            if (new Set(ids).size !== ids.length) throw new Error('characters batch has two rows for one account');
            stmts.push({ kind: 'pos', rows: v });
          } else if (/INSERT\s+INTO\s+playtime_daily/i.test(s)) {
            const v = JSON.parse(params[0]);
            const ids = v.map((r) => r.id);
            if (new Set(ids).size !== ids.length) throw Object.assign(new Error('ON CONFLICT DO UPDATE command cannot affect row a second time'), { code: '21000' });
            stmts.push({ kind: 'daily', rows: v });
          } else if (/UPDATE\s+accounts/i.test(s)) {
            stmts.push({ kind: 'acc', rows: JSON.parse(params[0]) });
          }
          return { rows: [], rowCount: 0 };
        },
        one: async () => null,
      };
      const out = await fn(q);
      db.txs.push(stmts);
      return out;
    },
    async query() { return { rows: [] }; },
    async one() { return null; },
  };
  return db;
}
const play = (db, id) => db.txs.flat().filter((st) => st.kind === 'acc').flatMap((st) => st.rows).filter((r) => r.id === id).reduce((a, r) => a + r.s, 0);
const daily = (db, id) => db.txs.flat().filter((st) => st.kind === 'daily').flatMap((st) => st.rows).filter((r) => r.id === id).reduce((a, r) => a + r.s, 0);
const lastPos = (db, id) => {
  let p = null;
  for (const st of db.txs.flat()) if (st.kind === 'pos') for (const r of st.rows) if (r.id === id) p = r;
  return p;
};
const conn = () => ({ closed: false, data: {}, send() { return 1; }, close() { this.closed = true; }, cork(fn) { fn(); }, bufferedAmount() { return 0; } });

function setup() {
  const metrics = createMetrics({ processMetrics: false });
  const bus = { emit() {}, on() {} };
  const db = fakeDb();
  const mgr = createSessions({ log: nullLogger, metrics, bus, db });
  const join = (id, x, z) => {
    const s = mgr.create(id);
    s.entity.setPose(x, z, 2, 0, 0, MODE.WALK, 0);
    s.conn = conn();
    mgr.activate(s);
    return s;
  };
  const settle = async () => { for (let i = 0; i < 5; i++) { await mgr.flushing; await new Promise((r) => setImmediate(r)); } };
  return { mgr, db, join, settle };
}

test('flush failure: active play + dirty position and ended final rows are written by the next flush', async () => {
  const { mgr, db, join, settle } = setup();
  const A = join('acc-A', 10, 20);
  const B = join('acc-B', 30, 40);
  mgr.sweep(12.4);
  A.dirty = true;
  db.down = true;
  mgr.end(B, 'leave');                 // B's final row: flush fails
  mgr.flush();                         // periodic flush: A's row fails
  await settle();
  assert.ok(db.failures >= 1, 'the fake db refused the writes');
  assert.equal(db.txs.length, 0);
  db.down = false;
  mgr.flush();
  await settle();
  assert.ok(play(db, 'acc-A') >= 12, `A play written ${play(db, 'acc-A')}`);
  assert.ok(daily(db, 'acc-A') >= 12, `A playtime_daily written ${daily(db, 'acc-A')}`);
  const pa = lastPos(db, 'acc-A');
  assert.ok(pa && pa.x === 10 && pa.z === 20, `A position ${JSON.stringify(pa)}`);
  assert.ok(play(db, 'acc-B') >= 12, `B play written ${play(db, 'acc-B')}`);
  const pb = lastPos(db, 'acc-B');
  assert.ok(pb && pb.x === 30 && pb.z === 40, `B final position ${JSON.stringify(pb)}`);
  // nothing is written twice
  mgr.flush();
  await settle();
  assert.equal(play(db, 'acc-A'), 12);
  assert.equal(play(db, 'acc-B'), 12);
});

test('no double counting: two successful flushes write exactly the accumulated play', async () => {
  const { mgr, db, join, settle } = setup();
  const A = join('acc-A', 10, 20);
  mgr.sweep(12.4);
  A.dirty = true;
  mgr.flush();
  await settle();
  mgr.sweep(7.9);
  mgr.flush();
  await settle();
  assert.equal(play(db, 'acc-A'), 20);           // floor(12.4 + 7.9)
  assert.equal(daily(db, 'acc-A'), 20);
  assert.deepEqual([lastPos(db, 'acc-A').x, lastPos(db, 'acc-A').z], [10, 20]);
});

test('retry merges by account: failed rows + a newer session of the same account → one row, play summed, newest position', async () => {
  const { mgr, db, join, settle } = setup();
  const A = join('acc-A', 10, 20);
  mgr.sweep(12.4);
  A.dirty = true;
  db.down = true;
  mgr.flush();                         // fails: play 12 + position (10,20)
  await settle();
  mgr.end(A, 'leave');                 // final row fails too
  await settle();
  const A2 = join('acc-A', 50, 60);    // the player comes back
  mgr.sweep(5.2);
  A2.dirty = true;
  db.down = false;
  mgr.flush();
  await settle();
  assert.equal(play(db, 'acc-A'), 17, 'play 12 (lost batch) + 5 (new session), each second once');
  assert.equal(daily(db, 'acc-A'), 17);
  const p = lastPos(db, 'acc-A');
  assert.deepEqual([p.x, p.z], [50, 60], 'the newest position wins');
});

test('a failure while another flush is already queued does not overwrite a newer position with a stale one', async () => {
  const { mgr, db, join, settle } = setup();
  const A = join('acc-A', 10, 20);
  mgr.sweep(3.2);
  A.dirty = true;
  db.down = true;
  mgr.flush();                         // batch 1 (10,20) will fail
  A.entity.setPose(70, 80, 2, 0, 0, MODE.WALK, 0);
  A.dirty = true;
  mgr.sweep(2.0);
  const p2 = mgr.flush();              // batch 2 (70,80) queued behind batch 1
  // batch 1 fails, then the db is back before batch 2 runs
  await Promise.resolve();
  db.down = false;
  await p2;
  await settle();
  mgr.flush();
  await settle();
  const p = lastPos(db, 'acc-A');
  assert.deepEqual([p.x, p.z], [70, 80], 'latest position kept');
  assert.equal(play(db, 'acc-A'), 5);
});

test('after shutdown (stopped) nothing more is written', async () => {
  const { mgr, db, join, settle } = setup();
  const A = join('acc-A', 10, 20);
  mgr.sweep(4.5);
  A.dirty = true;
  await mgr.flush();
  mgr.stopped = true;
  mgr.sweep(9);
  A.dirty = true;
  mgr.flush();
  await settle();
  assert.equal(db.txs.length, 1);
  assert.equal(play(db, 'acc-A'), 4);
});
