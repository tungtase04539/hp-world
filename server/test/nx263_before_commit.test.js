import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createDb, runTx } from '../src/db/db.js';

const insert = 'INSERT INTO nx263_audit (step, position) VALUES ($1, $2) RETURNING step, position';
const insertSecond = "INSERT INTO nx263_audit (step, position) VALUES ('second', 3)";
const selectRows = 'SELECT step, position FROM nx263_audit ORDER BY position';
const invalidSql = 'SELECT nx263_missing_column';
const beforeCommit = { commitSent: false, commitReplied: false };
const committed = { commitSent: true, commitReplied: true };

async function pgliteFixture(t) {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close());
  await db.exec('CREATE TABLE nx263_audit (step text PRIMARY KEY, position integer UNIQUE)');
  return db;
}

// Exercise the exported runTx itself; only the pg transport is fake. This does
// not stand in for native PostgreSQL integration or emulate its SQL engine.
function pgFixture({ commitError } = {}) {
  const client = new EventEmitter(), calls = [], released = [];
  client.query = async (sql, params) => {
    calls.push(sql);
    if (sql === invalidSql) throw Object.assign(new Error('missing fixture column'), { code: '42703', severity: 'ERROR' });
    if (sql === 'COMMIT' && commitError) {
      const error = commitError;
      commitError = undefined;
      throw error;
    }
    return { rows: sql === insert ? [{ step: params[0], position: params[1] }] : [], rowCount: 1 };
  };
  client.release = error => released.push(error);
  const pool = { async connect() { return client; } };
  return { tx: (fn, outcome) => runTx(pool, fn, { outcome }), client, calls, released };
}

test('NX263 PGlite beforeCommit contract: body result and audit insert follow successful setup', async t => {
  const db = await pgliteFixture(t);
  assert.deepEqual((await db.query(selectRows)).rows, []);
  t.diagnostic('NX263 minimal in-memory table setup succeeded before the contract assertion');
  const trace = [], outcome = { ...committed }, result = { value: 263 };
  const actual = await db.tx(async q => {
    assert.equal(typeof q.beforeCommit, 'function', 'NX263 beforeCommit contract: PGlite handle must expose beforeCommit');
    assert.deepEqual(outcome, beforeCommit);
    trace.push('body');
    q.beforeCommit(async () => {
      assert.deepEqual(trace, ['body', 'body:return']);
      assert.deepEqual(outcome, beforeCommit);
      assert.equal((await q.one('SELECT count(*) AS n FROM nx263_audit')).n, 0);
      await q.query(insert, ['audit', 1]);
      trace.push('deferred');
    });
    trace.push('body:return');
    return result;
  }, outcome);
  assert.strictEqual(actual, result);
  assert.deepEqual(trace, ['body', 'body:return', 'deferred']);
  assert.deepEqual((await db.query(selectRows)).rows, [{ step: 'audit', position: 1 }]);
  assert.deepEqual(outcome, committed);
});

for (const driver of ['pglite', 'pg']) {
  test(`NX263 ${driver}: async deferred queries, appended callbacks and result wait for ordered work`, async t => {
    const db = driver === 'pglite' ? await pgliteFixture(t) : pgFixture();
    const trace = [], outcome = { ...committed }, result = { driver };
    const entered = Promise.withResolvers(), resume = Promise.withResolvers();
    const task = db.tx(async q => {
      assert.equal(typeof q.beforeCommit, 'function');
      assert.equal(({ ...q }).beforeCommit, q.beforeCommit, 'spread wrappers retain the public method');
      assert.deepEqual(outcome, beforeCommit);
      trace.push('body');
      await q.query(insert, ['body', 1]);
      q.beforeCommit(async () => {
        assert.deepEqual(outcome, beforeCommit);
        trace.push('first:start');
        entered.resolve();
        await resume.promise;
        assert.deepEqual(await q.one(insert, ['first', 2]), { step: 'first', position: 2 });
        q.beforeCommit(async () => {
          assert.deepEqual(outcome, beforeCommit);
          trace.push('added');
          await q.query(insert, ['added', 4]);
        });
        trace.push('first:end');
      });
      q.beforeCommit(async () => {
        assert.deepEqual(outcome, beforeCommit);
        trace.push('second');
        await q.exec(insertSecond);
      });
      trace.push('body:return');
      return result;
    }, outcome).then(value => { trace.push('resolved'); return value; });
    try {
      // A rejected body must surface here too, rather than leave the gate waiting.
      await Promise.race([entered.promise, task]);
      assert.deepEqual(trace, ['body', 'body:return', 'first:start']);
      assert.deepEqual(outcome, beforeCommit, 'COMMIT cannot be sent while deferred work is pending');
      resume.resolve();
      assert.strictEqual(await task, result);
    } finally {
      resume.resolve();
      await task.catch(() => {});
    }
    assert.deepEqual(trace, ['body', 'body:return', 'first:start', 'first:end', 'second', 'added', 'resolved']);
    assert.deepEqual(outcome, committed);
    if (driver === 'pglite') {
      assert.deepEqual((await db.query(selectRows)).rows, [
        { step: 'body', position: 1 }, { step: 'first', position: 2 },
        { step: 'second', position: 3 }, { step: 'added', position: 4 },
      ]);
    } else {
      assert.deepEqual(db.calls, ['BEGIN', insert, insert, insertSecond, insert, 'COMMIT']);
      assert.deepEqual(db.released, [undefined]);
      assert.equal(db.client.listenerCount('error'), 0);
    }
  });

  for (const failure of ['body throw', 'body SQL failure', 'deferred throw', 'deferred SQL failure']) {
    test(`NX263 ${driver}: ${failure} rolls back before COMMIT and immediately recovers`, async t => {
      const db = driver === 'pglite' ? await pgliteFixture(t) : pgFixture();
      const outcome = { ...committed }, trace = [], error = new Error(`NX263 ${failure}`);
      await assert.rejects(db.tx(async q => {
        assert.deepEqual(outcome, beforeCommit);
        trace.push('body');
        await q.query(insert, ['body', 1]);
        q.beforeCommit(async () => {
          assert.deepEqual(outcome, beforeCommit);
          trace.push('deferred');
          await q.query(insert, ['deferred', 2]);
          if (failure === 'deferred SQL failure') await q.query(invalidSql);
          if (failure === 'deferred throw') throw error;
        });
        q.beforeCommit(() => { trace.push('must not run'); });
        if (failure === 'body SQL failure') await q.query(invalidSql);
        if (failure === 'body throw') throw error;
      }, outcome), caught => failure.endsWith('SQL failure')
        ? caught.code === '42703' && caught.severity === 'ERROR'
        : caught === error);
      assert.deepEqual(outcome, beforeCommit);
      assert.deepEqual(trace, failure.startsWith('body') ? ['body'] : ['body', 'deferred']);
      if (driver === 'pglite') {
        assert.deepEqual((await db.query(selectRows)).rows, [], 'no body or deferred rows survive rollback');
      } else {
        assert.deepEqual(db.calls, [
          'BEGIN', insert, ...(failure.startsWith('deferred') ? [insert] : []),
          ...(failure.endsWith('SQL failure') ? [invalidSql] : []), 'ROLLBACK',
        ]);
        assert.deepEqual(db.released, [undefined]);
        assert.equal(db.client.listenerCount('error'), 0);
      }
      assert.equal(await db.tx(async q => {
        assert.deepEqual(outcome, beforeCommit);
        await q.query(insert, ['recovery', 3]);
        q.beforeCommit(async () => {
          assert.deepEqual(outcome, beforeCommit);
          await q.query(insert, ['recovery deferred', 4]);
        });
        return 'recovered';
      }, outcome), 'recovered');
      assert.deepEqual(outcome, committed);
      if (driver === 'pglite') {
        assert.deepEqual((await db.query(selectRows)).rows, [
          { step: 'recovery', position: 3 }, { step: 'recovery deferred', position: 4 },
        ]);
      } else {
        assert.deepEqual(db.calls.slice(-4), ['BEGIN', insert, insert, 'COMMIT']);
        assert.deepEqual(db.released, [undefined, undefined]);
        assert.equal(db.client.listenerCount('error'), 0);
      }
    });
  }
}

test('NX263 PGlite: deferred constraint rejection at implicit COMMIT records a genuine reply', async t => {
  const db = await pgliteFixture(t), outcome = { ...committed }, trace = [];
  await db.exec('CREATE TABLE nx263_commit_probe (n integer UNIQUE DEFERRABLE INITIALLY DEFERRED)');
  await assert.rejects(db.tx(async q => {
    await q.query('INSERT INTO nx263_commit_probe VALUES (1)');
    q.beforeCommit(async () => {
      assert.deepEqual(outcome, beforeCommit);
      await q.query('INSERT INTO nx263_commit_probe VALUES (1)');
      trace.push('deferred completed');
    });
  }, outcome), error => error.code === '23505' && error.severity === 'ERROR');
  assert.deepEqual(trace, ['deferred completed']);
  assert.deepEqual(outcome, committed);
  assert.equal((await db.one('SELECT count(*) AS n FROM nx263_commit_probe')).n, 0);
  await db.tx(async q => {
    await q.query('INSERT INTO nx263_commit_probe VALUES (2)');
    q.beforeCommit(() => q.query('INSERT INTO nx263_commit_probe VALUES (3)'));
  }, outcome);
  assert.deepEqual(outcome, committed);
  assert.deepEqual((await db.query('SELECT n FROM nx263_commit_probe ORDER BY n')).rows, [{ n: 2 }, { n: 3 }]);
});

test('NX263 pg: a SQLSTATE error reply to COMMIT follows deferred work and preserves release/recovery', async () => {
  const error = Object.assign(new Error('fixture COMMIT rejection'), { code: '23505', severity: 'ERROR' });
  const db = pgFixture({ commitError: error }), outcome = { ...committed }, trace = [];
  await assert.rejects(db.tx(async q => {
    await q.query(insert, ['body', 1]);
    q.beforeCommit(async () => {
      assert.deepEqual(outcome, beforeCommit);
      await q.query(insert, ['deferred', 2]);
      trace.push('deferred completed');
    });
  }, outcome), caught => caught === error);
  assert.deepEqual(trace, ['deferred completed']);
  assert.deepEqual(outcome, committed);
  assert.deepEqual(db.calls, ['BEGIN', insert, insert, 'COMMIT', 'ROLLBACK']);
  assert.deepEqual(db.released, [undefined]);
  assert.equal(db.client.listenerCount('error'), 0);
  assert.equal(await db.tx(() => 263, outcome), 263);
  assert.deepEqual(outcome, committed);
  assert.deepEqual(db.calls.slice(-2), ['BEGIN', 'COMMIT']);
  assert.deepEqual(db.released, [undefined, undefined]);
  assert.equal(db.client.listenerCount('error'), 0);
});
