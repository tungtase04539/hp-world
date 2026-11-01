import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { createDb, runTx } from '../src/db/db.js';

// Run the real createDb().tx() path outside node --test: the runner's uncaught-exception handler must not
// hide a checked-out pg Client emitting error. Only pg's transport is replaced; no PostgreSQL is needed.
for (const mode of ['hang', 'reject', 'between-queries', 'rollback']) {
  test(`checked-out client ${mode}: plain node exits 0, rejects and destroys the connection`, () => {
    const child = spawnSync(process.execPath, ['--input-type=module', '-e', `
      import assert from 'node:assert/strict';
      import { EventEmitter } from 'node:events';
      import { registerHooks } from 'node:module';
      const mode = ${JSON.stringify(mode)};
      const broken = new Error('Connection terminated unexpectedly');
      const statement = new Error('statement failed');
      const client = new EventEmitter(), calls = [], released = [], logs = [], uncaught = [];
      const timer = setTimeout(() => { console.error('transaction hung'); process.exit(2); }, 2000);
      client.query = async sql => {
        calls.push(sql);
        if (sql === 'BEGIN' || sql === 'COMMIT') return { rows: [], rowCount: 0 };
        if (sql === 'ROLLBACK') { if (mode === 'rollback') throw broken; return { rows: [] }; }
        if (mode === 'rollback') throw statement;
        if (mode === 'between-queries') return { rows: [] };
        setImmediate(() => { client.emit('error', broken); client.emit('error', broken); });
        if (mode === 'reject') return new Promise((_, reject) => setImmediate(() => reject(broken)));
        return new Promise(() => {});
      };
      client.release = error => released.push(error);
      class Pool extends EventEmitter { async connect() { return client; } async end() {} }
      globalThis.fakePg = { Pool, Client: class {}, types: { setTypeParser() {} } };
      registerHooks({
        resolve(specifier, context, next) { return specifier === 'pg' ? { url: 'fixture:pg', shortCircuit: true } : next(specifier, context); },
        load(url, context, next) { return url === 'fixture:pg' ? { format: 'module', source: 'export default globalThis.fakePg', shortCircuit: true } : next(url, context); },
      });
      const { createDb } = await import(${JSON.stringify(new URL('../src/db/db.js', import.meta.url).href)});
      const db = await createDb({ driver: 'pg', url: 'postgres://localhost/fixture' }, { log: { error: (...args) => logs.push(args) } });
      // The hanging-query case intentionally has no uncaughtException listener (old code exits 1).
      if (mode !== 'hang') process.on('uncaughtException', e => uncaught.push(e));
      await assert.rejects(db.tx(async q => {
        await q.query('SELECT fixture');
        if (mode === 'between-queries') { client.emit('error', broken); return 42; }
      }), e => e === (mode === 'rollback' ? statement : broken));
      await new Promise(resolve => setImmediate(resolve));
      assert.deepEqual(uncaught, []);
      assert.deepEqual(released, [broken]);
      assert.equal(client.listenerCount('error'), 0);
      assert.equal(calls.includes('COMMIT'), false);
      assert.equal(logs.length, mode === 'rollback' ? 0 : 1);
      assert.ok(logs.every(entry => JSON.stringify(entry) === JSON.stringify(['pg transaction client error', { failures: 1 }])));
      await db.close(); clearTimeout(timer);
      console.log('client guard verified');
    `], { encoding: 'utf8', timeout: 5000 });
    assert.equal(child.status, 0, `${child.stdout}\n${child.stderr}`);
    assert.match(child.stdout, /client guard verified/);
  });
}

test('pg outcome distinguishes connect/statement failures, COMMIT replies and connection events without ACKs', async () => {
  for (const failure of ['connect', 'BEGIN', 'statement', 'callback', 'deferred', 'COMMIT-reply', 'COMMIT-network', 'COMMIT-event', 'COMMIT-fatal', 'COMMIT-error-event', null]) {
    const outcome = { commitSent: true, commitReplied: true }; // Reused caller state must be reset even on connect failure.
    const error = new Error('fixture transaction failure'), client = new EventEmitter(), released = [];
    if (failure === 'COMMIT-reply') Object.assign(error, { code: '40001', severity: 'ERROR' });
    if (failure === 'COMMIT-fatal') Object.assign(error, { code: '57P01', severity: 'FATAL' });
    if (failure === 'COMMIT-error-event') Object.assign(error, { code: '40001', severity: 'ERROR' });
    client.query = async sql => {
      if (failure === sql || (sql === 'COMMIT' && ['COMMIT-reply', 'COMMIT-network'].includes(failure))) throw error;
      if (sql === 'COMMIT' && ['COMMIT-event', 'COMMIT-fatal', 'COMMIT-error-event'].includes(failure)) client.emit('error', error);
      return { rows: [], rowCount: 0 };
    };
    client.release = e => released.push(e);
    const pool = { async connect() { if (failure === 'connect') throw error; return client; } };
    const task = runTx(pool, async q => {
      await q.query('statement');
      if (failure === 'callback') throw error;
      q.beforeCommit(() => { if (failure === 'deferred') throw error; });
      return 7;
    }, { outcome });
    if (failure) await assert.rejects(task, e => e === error); else assert.equal(await task, 7);
    assert.deepEqual(outcome, {
      commitSent: failure === null || failure.startsWith('COMMIT'),
      commitReplied: failure === null || failure === 'COMMIT-reply',
    }, String(failure));
    assert.equal(client.listenerCount('error'), 0);
    if (['COMMIT-event', 'COMMIT-fatal', 'COMMIT-error-event'].includes(failure)) assert.deepEqual(released, [error]);
  }
});

test('PGlite outcome is definite before COMMIT and records the actual deferred-constraint COMMIT reply', async t => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close());
  await db.exec('CREATE TABLE j6_commit_probe (n integer UNIQUE DEFERRABLE INITIALLY DEFERRED)');
  const outcome = {};
  await assert.rejects(db.tx(async q => { await q.query('SELECT missing_fixture_column'); }, outcome));
  assert.deepEqual(outcome, { commitSent: false, commitReplied: false });
  await assert.rejects(db.tx(() => { throw new Error('fixture before COMMIT'); }, outcome), /fixture before COMMIT/);
  assert.deepEqual(outcome, { commitSent: false, commitReplied: false });
  await assert.rejects(db.tx(q => q.query('INSERT INTO j6_commit_probe VALUES(1),(1)'), outcome), e => e.code === '23505');
  assert.deepEqual(outcome, { commitSent: true, commitReplied: true });
  assert.equal((await db.one('SELECT count(*) AS n FROM j6_commit_probe')).n, 0);
  await db.tx(q => q.query('INSERT INTO j6_commit_probe VALUES(2)'), outcome);
  assert.deepEqual(outcome, { commitSent: true, commitReplied: true });
});
