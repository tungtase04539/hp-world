import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { drainAuthDeletions } from '../src/api/auth_deletions.js';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';

const destination = 'https://example.invalid';
const credential = 'fixture';
const accountId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const config = fetcher => ({ url: destination, key: credential, fetcher });

function fakeBatch(id = accountId) {
  const calls = { select: 0, ack: 0, retry: 0 };
  let pending = true;
  const db = {
    async query(sql) {
      if (sql.startsWith('SELECT')) {
        calls.select++;
        return { rows: pending ? [{ account_id: id }] : [] };
      }
      if (sql.startsWith('DELETE')) { calls.ack++; pending = false; }
      else if (sql.startsWith('UPDATE')) calls.retry++;
      else assert.fail('unexpected fixture SQL');
      return { rows: [], rowCount: 1 };
    },
    tx() { assert.fail('the worker must not hold a transaction over fetch'); },
  };
  return { db, calls };
}

test('NX304 DELETE explicitly refuses redirects before acknowledging a row', async () => {
  const { db, calls } = fakeBatch();
  let request;
  const result = await drainAuthDeletions(db, config(async (url, options) => {
    request = { url, options };
    return { ok: true };
  }));
  assert.equal(request.options.redirect, 'error');
  assert.equal(request.options.method, 'DELETE');
  assert.equal(request.url, destination + '/auth/v1/admin/users/' + accountId);
  assert.deepEqual(request.options.headers, { apikey: credential, Authorization: 'Bearer ' + credential });
  assert.ok(request.options.signal instanceof AbortSignal);
  assert.deepEqual(result, { done: 1, failed: 0 });
  assert.deepEqual(calls, { select: 1, ack: 1, retry: 0 });
});

test('NX304 overlapping drains share one remote attempt and one acknowledgement', async () => {
  const { db, calls } = fakeBatch();
  const entered = Promise.withResolvers(), release = Promise.withResolvers();
  let attempts = 0;
  const options = config(async () => {
    attempts++;
    entered.resolve();
    await release.promise;
    return { ok: true };
  });
  const first = drainAuthDeletions(db, options);
  let second;
  try {
    await entered.promise;
    second = drainAuthDeletions(db, options);
    await nextTurn();
  } finally {
    release.resolve();
    await Promise.allSettled([first, second]);
  }
  assert.deepEqual(await Promise.all([first, second]), [{ done: 1, failed: 0 }, { done: 1, failed: 0 }]);
  assert.equal(attempts, 1);
  assert.deepEqual(calls, { select: 1, ack: 1, retry: 0 });
});

test('NX304 snapshots the origin before SELECT and coalesces normalized destinations', async () => {
  const batch = fakeBatch('fixture/account?query=value#fragment');
  const selected = Promise.withResolvers(), release = Promise.withResolvers();
  const query = batch.db.query;
  batch.db.query = async (...args) => {
    if (args[0].startsWith('SELECT')) {
      selected.resolve();
      await release.promise;
    }
    return query(...args);
  };
  const mutableUrl = new URL('https://EXAMPLE.invalid:443/ignored/path');
  const requests = [];
  const options = { url: mutableUrl, key: credential, fetcher: async (url, request) => {
    requests.push({ url, request });
    return { ok: true };
  } };
  const first = drainAuthDeletions(batch.db, options);
  let second;
  try {
    await selected.promise;
    mutableUrl.hostname = 'changed.invalid';
    options.key = 'changed-fixture';
    second = drainAuthDeletions(batch.db, {
      url: destination + '/', key: credential,
      fetcher: () => assert.fail('an overlapping fetcher must not start another batch'),
    });
  } finally {
    release.resolve();
    await Promise.allSettled([first, second]);
  }
  assert.deepEqual(await Promise.all([first, second]), [{ done: 1, failed: 0 }, { done: 1, failed: 0 }]);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, destination + '/auth/v1/admin/users/fixture%2Faccount%3Fquery%3Dvalue%23fragment');
  assert.deepEqual(requests[0].request.headers, { apikey: credential, Authorization: 'Bearer ' + credential });
  assert.deepEqual(batch.calls, { select: 1, ack: 1, retry: 0 });
  assert.deepEqual(await drainAuthDeletions(batch.db, config(() => assert.fail('the batch is empty'))), { done: 0, failed: 0 });
  assert.equal(batch.calls.select, 2, 'a settled batch releases the entry');
});

test('NX304 installs exclusion before a synchronously reentrant SELECT', async () => {
  const { db, calls } = fakeBatch();
  const query = db.query;
  let nested, entered = false, attempts = 0;
  const options = config(async () => { attempts++; return { ok: true }; });
  db.query = (...args) => {
    if (args[0].startsWith('SELECT') && !entered) {
      entered = true;
      nested = drainAuthDeletions(db, options);
    }
    return query(...args);
  };
  assert.deepEqual(await drainAuthDeletions(db, options), { done: 1, failed: 0 });
  assert.deepEqual(await nested, { done: 1, failed: 0 });
  assert.equal(attempts, 1);
  assert.deepEqual(calls, { select: 1, ack: 1, retry: 0 });
});

test('NX304 rejects overlapping destination or credential changes before more I/O', async () => {
  const { db, calls } = fakeBatch();
  const entered = Promise.withResolvers(), release = Promise.withResolvers();
  let attempts = 0, unexpected = 0;
  const first = drainAuthDeletions(db, config(async () => {
    attempts++;
    entered.resolve();
    await release.promise;
    return { ok: true };
  }));
  try {
    await entered.promise;
    for (const override of [
      { url: 'https://other.invalid' }, { url: 'https://example.invalid:444' },
      { key: 'other-fixture' }, { url: 'http://example.invalid' },
    ]) {
      await assert.rejects(drainAuthDeletions(db, {
        ...config(() => { unexpected++; return { ok: true }; }), ...override,
      }), { message: 'Invalid Auth deletion configuration' });
    }
    assert.deepEqual(calls, { select: 1, ack: 0, retry: 0 });
  } finally {
    release.resolve();
    await Promise.allSettled([first]);
  }
  assert.deepEqual(await first, { done: 1, failed: 0 });
  assert.equal(attempts, 1);
  assert.equal(unexpected, 0);
});

test('NX304 different DB objects drain independently while requests are gated', async () => {
  const left = fakeBatch(), right = fakeBatch();
  const release = Promise.withResolvers();
  let attempts = 0;
  const options = config(async () => {
    attempts++;
    await release.promise;
    return { status: 204, ok: true };
  });
  const pending = [drainAuthDeletions(left.db, options), drainAuthDeletions(right.db, options)];
  let blockedAttempts;
  try {
    await nextTurn();
    blockedAttempts = attempts;
    assert.equal(left.calls.ack + right.calls.ack, 0);
  } finally {
    release.resolve();
    await Promise.allSettled(pending);
  }
  assert.equal(blockedAttempts, 2);
  assert.deepEqual(await Promise.all(pending), [{ done: 1, failed: 0 }, { done: 1, failed: 0 }]);
  for (const batch of [left, right]) assert.deepEqual(batch.calls, { select: 1, ack: 1, retry: 0 });
});

test('NX304 invalid configuration is generic and refuses all DB/network work', async () => {
  const { db, calls } = fakeBatch();
  let attempts = 0;
  const fetcher = async () => { attempts++; return { ok: true }; };
  for (const url of [
    undefined, null, '', {}, 'invalid', 'http://example.invalid', 'ftp://example.invalid',
    'file:///fixture', 'javascript:void(0)', 'https://user:password@example.invalid',
    'https://@example.invalid', 'https:@example.invalid', 'https:///@example.invalid',
    'https://example.invalid?query=fixture',
    'https://example.invalid#fragment', 'https://example.invalid?', 'https://example.invalid#',
  ]) {
    await assert.rejects(drainAuthDeletions(db, { url, key: credential, fetcher }),
      { message: 'Invalid Auth deletion configuration' });
  }
  for (const key of [undefined, null, '', ' \t ', 0, {}, 'fixture\nvalue', 'fixture\u0000value']) {
    await assert.rejects(drainAuthDeletions(db, { url: destination, key, fetcher }),
      { message: 'Invalid Auth deletion configuration' });
  }
  assert.deepEqual(calls, { select: 0, ack: 0, retry: 0 });
  assert.equal(attempts, 0);
});

test('NX304 a local abort uses the existing 15 second signal and permits re-entry', async t => {
  const { db, calls } = fakeBatch();
  const controller = new AbortController(), timeouts = [];
  t.mock.method(AbortSignal, 'timeout', ms => { timeouts.push(ms); return controller.signal; });
  let attempts = 0;
  const result = await drainAuthDeletions(db, config(async (_url, options) => {
    attempts++;
    assert.equal(options.signal, controller.signal);
    const aborted = new Promise((_resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true });
    });
    controller.abort(new DOMException('local fixture abort', 'AbortError'));
    return aborted;
  }));
  assert.deepEqual(result, { done: 0, failed: 1 });
  assert.deepEqual(calls, { select: 1, ack: 0, retry: 1 });
  assert.equal(attempts, 1);
  assert.deepEqual(await drainAuthDeletions(db, {
    url: 'https://retry.invalid', key: 'retry-fixture', fetcher: async () => ({ status: 404, ok: false }),
  }), { done: 1, failed: 0 });
  assert.deepEqual(timeouts, [15000, 15000]);
  assert.deepEqual(calls, { select: 2, ack: 1, retry: 1 });
});

test('NX304 cancels real response streams and keeps cleanup errors opaque', async t => {
  for (const status of [200, 404, 307]) {
    const { db, calls } = fakeBatch();
    let cancellations = 0;
    const response = new Response(new ReadableStream({ cancel() { cancellations++; } }), { status });
    const acknowledged = status !== 307;
    assert.deepEqual(await drainAuthDeletions(db, config(async () => response)),
      { done: Number(acknowledged), failed: Number(!acknowledged) });
    assert.equal(cancellations, 1);
    assert.equal(calls.ack, Number(acknowledged));
  }
  const logs = [];
  for (const method of ['log', 'warn', 'error', 'info']) t.mock.method(console, method, (...args) => logs.push(args));
  for (const status of [200, 302]) {
    const { db, calls } = fakeBatch();
    let cancellations = 0, reads = 0;
    const response = {
      status, ok: status === 200,
      body: { cancel() { cancellations++; throw Error('opaque fixture response'); } },
      text() { reads++; assert.fail('response text must never be read'); },
      json() { reads++; assert.fail('response JSON must never be read'); },
    };
    assert.deepEqual(await drainAuthDeletions(db, config(async () => response)),
      { done: Number(status === 200), failed: Number(status !== 200) });
    assert.equal(cancellations, 1);
    assert.equal(reads, 0);
    assert.equal(calls.retry, Number(status !== 200));
  }
  for (const body of [undefined, null, {}]) {
    const { db } = fakeBatch();
    assert.deepEqual(await drainAuthDeletions(db, config(async () => ({ ok: true, body }))), { done: 1, failed: 0 });
  }
  assert.deepEqual(logs, []);
});

const rowId = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');

test('NX304 real PGlite rows preserve acknowledgements, due limits and retry arithmetic', { timeout: 120000 }, async t => {
  const db = await createDb({ driver: 'pglite' });
  try {
    await migrate(db);
    const reset = async () => db.query('TRUNCATE auth_deletions');
    const insert = async (id = accountId, attempts = 0) => db.query(
      "INSERT INTO auth_deletions(account_id,attempts,next_attempt) VALUES($1,$2,now()-interval '1 second')", [id, attempts]);
    const rows = async () => (await db.query('SELECT * FROM auth_deletions ORDER BY account_id')).rows;

    for (const status of [200, 204, 404, 301, 302, 307, 308]) {
      await t.test('HTTP ' + status + ' persists the correct row outcome', async () => {
        await reset(); await insert();
        const before = (await db.one('SELECT now() AS t')).t.getTime();
        let attempts = 0, cancellations = 0;
        const acknowledged = status === 200 || status === 204 || status === 404;
        assert.deepEqual(await drainAuthDeletions(db, config(async (_url, options) => {
          attempts++;
          assert.equal(options.redirect, 'error');
          return { status, ok: status < 300, body: { async cancel() { cancellations++; } },
            text() { assert.fail('response text must never be read'); } };
        })), { done: Number(acknowledged), failed: Number(!acknowledged) });
        const after = (await db.one('SELECT now() AS t')).t.getTime();
        const stored = await rows();
        assert.equal(stored.length, Number(!acknowledged));
        if (!acknowledged) {
          assert.equal(stored[0].attempts, 1);
          assert.ok(stored[0].next_attempt.getTime() >= before + 60000);
          assert.ok(stored[0].next_attempt.getTime() <= after + 60000);
          assert.deepEqual(await drainAuthDeletions(db, config(() => assert.fail('retry is not due'))), { done: 0, failed: 0 });
        }
        assert.equal(attempts, 1);
        assert.equal(cancellations, 1);
      });
    }

    await t.test('selects only the earliest 100 due rows and leaves future work intact', async () => {
      await reset();
      await db.query("INSERT INTO auth_deletions(account_id,next_attempt) SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid, now()-n*interval '1 second' FROM generate_series(1,102) AS n");
      await db.query("INSERT INTO auth_deletions(account_id,next_attempt) VALUES($1,now()+interval '1 day')", [rowId(103)]);
      const requested = [];
      const options = config(async url => { requested.push(url.split('/').at(-1)); return { ok: true }; });
      assert.deepEqual(await drainAuthDeletions(db, options), { done: 100, failed: 0 });
      assert.deepEqual(requested, Array.from({ length: 100 }, (_, i) => rowId(102 - i)));
      assert.deepEqual((await rows()).map(r => r.account_id), [rowId(1), rowId(2), rowId(103)]);
      assert.deepEqual(await drainAuthDeletions(db, options), { done: 2, failed: 0 });
      assert.deepEqual(await drainAuthDeletions(db, options), { done: 0, failed: 0 });
      assert.equal(requested.length, 102);
      assert.equal((await rows())[0].attempts, 0);
    });

    await t.test('network failures increment once, continue the batch, and persist 1 to 60 minute backoff', async () => {
      await reset();
      const prior = [0, 1, 2, 5, 6, 7, 40], minutes = [1, 2, 4, 32, 60, 60, 60];
      for (const [i, attempts] of prior.entries()) await insert(rowId(i + 1), attempts);
      const before = (await db.one('SELECT now() AS t')).t.getTime();
      let attempts = 0;
      assert.deepEqual(await drainAuthDeletions(db, config(async () => {
        attempts++; throw new DOMException('local fixture abort', 'AbortError');
      })), { done: 0, failed: prior.length });
      const after = (await db.one('SELECT now() AS t')).t.getTime();
      const stored = await rows();
      assert.equal(stored.length, prior.length);
      for (const [i, row] of stored.entries()) {
        assert.equal(row.attempts, prior[i] + 1);
        assert.ok(row.next_attempt.getTime() >= before + minutes[i] * 60000);
        assert.ok(row.next_attempt.getTime() <= after + minutes[i] * 60000);
      }
      assert.equal(attempts, prior.length);
      assert.deepEqual(await drainAuthDeletions(db, config(() => assert.fail('persisted retries are not due'))), { done: 0, failed: 0 });
      await db.query("UPDATE auth_deletions SET next_attempt=now()-interval '1 second'");
      assert.deepEqual(await drainAuthDeletions(db, config(async () => ({ status: 404, ok: false }))), { done: prior.length, failed: 0 });
      assert.deepEqual(await rows(), []);
    });

    await t.test('overlapping network failures persist only one attempt and one retry', async () => {
      await reset(); await insert();
      const entered = Promise.withResolvers(), release = Promise.withResolvers();
      let attempts = 0;
      const options = config(async () => {
        attempts++;
        entered.resolve();
        await release.promise;
        throw Error('opaque fixture fetch failure');
      });
      const first = drainAuthDeletions(db, options);
      let second;
      try {
        await entered.promise;
        second = drainAuthDeletions(db, options);
        await nextTurn();
      } finally {
        release.resolve();
        await Promise.allSettled([first, second]);
      }
      assert.deepEqual(await Promise.all([first, second]), [{ done: 0, failed: 1 }, { done: 0, failed: 1 }]);
      assert.equal(attempts, 1);
      const [stored] = await rows();
      assert.equal(stored.account_id, accountId);
      assert.equal(stored.attempts, 1);
      assert.ok(stored.next_attempt > (await db.one('SELECT now() AS t')).t);
    });

    await t.test('an acknowledgement failure never reports done and keeps a durable retry', async () => {
      await reset(); await insert();
      let acknowledgements = 0, retries = 0, attempts = 0;
      const wrapped = { query(sql, params) {
        if (sql.startsWith('DELETE') && ++acknowledgements === 1) throw Error('fixture ack unavailable');
        if (sql.startsWith('UPDATE')) retries++;
        return db.query(sql, params);
      }, tx() { assert.fail('no network transaction'); } };
      const options = config(async () => { attempts++; return { status: 204, ok: true }; });
      assert.deepEqual(await drainAuthDeletions(wrapped, options), { done: 0, failed: 1 });
      const [stored] = await rows();
      assert.equal(stored.account_id, accountId);
      assert.equal(stored.attempts, 1);
      assert.ok(stored.next_attempt > (await db.one('SELECT now() AS t')).t);
      assert.deepEqual(await drainAuthDeletions(wrapped, options), { done: 0, failed: 0 });
      await db.query("UPDATE auth_deletions SET next_attempt=now()-interval '1 second'");
      assert.deepEqual(await drainAuthDeletions(wrapped, config(async () => {
        attempts++; return { status: 404, ok: false };
      })), { done: 1, failed: 0 });
      assert.equal(acknowledgements, 2);
      assert.equal(retries, 1);
      assert.equal(attempts, 2);
      assert.deepEqual(await rows(), []);
    });

    for (const fault of ['SELECT', 'UPDATE']) {
      await t.test(fault + ' rejection releases coalesced callers and allows a new configuration', async () => {
        await reset(); await insert();
        const original = await rows();
        let fail = true, faultCalls = 0, attempts = 0;
        const error = Error('fixture ' + fault + ' unavailable');
        const wrapped = { query(sql, params) {
          if (sql.startsWith(fault)) {
            faultCalls++;
            if (fail) { fail = false; throw error; }
          }
          return db.query(sql, params);
        } };
        const options = config(async () => { attempts++; throw Error('opaque fixture fetch failure'); });
        const settled = await Promise.allSettled([drainAuthDeletions(wrapped, options), drainAuthDeletions(wrapped, options)]);
        for (const result of settled) {
          assert.equal(result.status, 'rejected');
          assert.equal(result.reason, error);
        }
        assert.equal(faultCalls, 1);
        assert.equal(attempts, Number(fault === 'UPDATE'));
        assert.deepEqual(await rows(), original);
        assert.deepEqual(await drainAuthDeletions(wrapped, {
          url: 'https://retry.invalid', key: 'retry-fixture', fetcher: async () => ({ status: 404, ok: false }),
        }), { done: 1, failed: 0 });
        assert.deepEqual(await rows(), []);
      });
    }
  } finally {
    await db.close();
  }
});
