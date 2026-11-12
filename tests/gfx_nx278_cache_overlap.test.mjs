import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { openKitCache, openWorkerKitCache, kitCacheKey } from '../js/gfx/kits/cache.js';

const checkpoint = () => new Promise(resolve => setImmediate(resolve));
const packet = (bytes, value = bytes) => ({ data: new Uint8Array(bytes).fill(value) });

// Requests stage changes; only an explicit transaction completion publishes them.
// Held completions can be delivered in reverse order without using wall time.
function controllableIDB() {
  const stored = new Map(), held = [], waiters = [], transactions = [];
  const stores = new Map([['geometry', stored], ['meta', new Map()]]);
  let hold = () => false, opens = 0, closes = 0, serial = 0;
  const notify = () => {
    for (const waiter of [...waiters]) if (held.length >= waiter.count) {
      waiters.splice(waiters.indexOf(waiter), 1); waiter.resolve();
    }
  };
  function transaction(connection, mode) {
    if (connection.closed) throw Error('fixture connection closed');
    const changes = [], tx = { id: ++serial, mode, pending: 0, done: false, ready: false, keys: [],
      abort() { finish(Error('fixture abort')); },
      objectStore(name) {
        if (!stores.has(name)) throw Error('fixture missing store');
        const rows = stores.get(name);
        const request = work => {
          const req = {}; tx.pending++;
          queueMicrotask(() => {
            if (tx.done) return;
            try { req.result = work(); req.onsuccess?.(); }
            catch (error) { req.error = error; req.onerror?.(); finish(error); }
            finally { tx.pending--; schedule(); }
          });
          return req;
        };
        return {
          get: key => request(() => structuredClone(rows.get(key))),
          put: (value, key) => {
            const copy = structuredClone(value); if (name === 'geometry') tx.keys.push(['put', key]);
            return request(() => { changes.push(() => rows.set(key, copy)); return key; });
          },
          delete: key => { if (name === 'geometry') tx.keys.push(['delete', key]); return request(() => changes.push(() => rows.delete(key))); },
          openCursor(keysOnly = false) {
            const req = {}, entries = keysOnly ? [...rows.keys()].map(key => [key]) : structuredClone([...rows]); let index = 0;
            tx.pending++;
            const next = () => queueMicrotask(() => {
              if (tx.done) return;
              if (index < entries.length) {
                const [key, value] = entries[index++];
                req.result = { key, ...(keysOnly ? {} : { value }), continue: next }; req.onsuccess?.();
              } else {
                req.result = null; req.onsuccess?.(); tx.pending--; schedule();
              }
            });
            next(); return req;
          },
          openKeyCursor() { return this.openCursor(true); },
        };
      },
    };
    function finish(error) {
      if (tx.done) return;
      tx.done = true;
      const index = held.indexOf(tx); if (index >= 0) held.splice(index, 1);
      if (error) { tx.error = error; tx.onabort?.(); }
      else { for (const change of changes) change(); tx.oncomplete?.(); }
    }
    function schedule() {
      if (tx.pending || tx.done || tx.ready) return;
      tx.ready = true;
      queueMicrotask(() => {
        if (tx.done) return;
        if (hold(tx)) { held.push(tx); notify(); }
        else finish();
      });
    }
    tx.finish = finish; transactions.push(tx);
    queueMicrotask(schedule);
    return tx;
  }
  return {
    transactions, held,
    get opens() { return opens; }, get closes() { return closes; },
    hold(mode) { hold = tx => tx.mode === mode; },
    whenHeld(count = 1) { return held.length >= count ? Promise.resolve() : new Promise(resolve => waiters.push({ count, resolve })); },
    completeNewest(error) { assert.ok(held.length, 'a controllable transaction is ready'); held.at(-1).finish(error); },
    releaseAll() { hold = () => false; for (const tx of [...held].reverse()) tx.finish(); },
    seed(key, row) { stored.set(key, structuredClone(row)); stores.get('meta').set(key, { bytes: row.bytes, used: row.used, signature: row.signature }); },
    rows() { return structuredClone([...stored].map(([key, row]) => [key, stores.get('meta').has(key) ? { ...row, ...stores.get('meta').get(key) } : row])); },
    open() {
      opens++; const req = {};
      queueMicrotask(() => {
        const connection = { closed: false, objectStoreNames: { contains: name => stores.has(name) },
          close() { closes++; connection.closed = true; },
          transaction(names, mode) { for (const name of Array.isArray(names) ? names : [names]) if (!stores.has(name)) throw Error('fixture missing store'); return transaction(connection, mode); },
        };
        req.result = connection; req.onsuccess?.();
      });
      return req;
    },
  };
}

// These packets have distinct views; sum their actual stored bytes independently
// of row.bytes and the cache's reported counter.
function persisted(db) {
  const rows = db.rows();
  const sum = value => {
    if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer) return value.byteLength;
    return value && typeof value === 'object' ? Object.values(value).reduce((n, v) => n + sum(v), 0) : 0;
  };
  const bytes = rows.reduce((n, [, row]) => n + sum(row.packet), 0);
  assert.equal(rows.reduce((n, [, row]) => n + row.bytes, 0), bytes, 'stored metadata equals packet bytes');
  return { rows, bytes, keys: rows.map(([key]) => key).sort() };
}

async function reopen(db, cache, expectedKeys, bytes, capBytes = 8, signature = 'nx278') {
  cache.close();
  const next = await openKitCache(signature, db, { capBytes });
  try {
    const disk = persisted(db);
    assert.equal(next.stats.bytes, disk.bytes, 'reopened index equals independently summed persistent bytes');
    assert.ok(disk.bytes <= capBytes, `persisted bytes ${disk.bytes} exceed cap ${capBytes}`);
    assert.deepEqual(disk.keys, expectedKeys);
    assert.equal(disk.bytes, bytes);
    return disk;
  } finally { next.close(); }
}

test('NX278 overlapping direct six-byte puts retain only the second admitted key after reopen', async () => {
  const db = controllableIDB(), cache = await openKitCache('nx278', db, { capBytes: 8 });
  assert.deepEqual(await Promise.all([cache.put('a', packet(6, 1)), cache.put('b', packet(6, 2))]), [true, true]);
  const reported = cache.stats.bytes;
  const disk = await reopen(db, cache, ['b'], 6);
  assert.equal(reported, disk.bytes, 'live counter equals persistent bytes');
  assert.deepEqual(disk.rows[0][1].packet, packet(6, 2));
});

test('NX278 fixture can commit the second transaction before the first', async () => {
  const db = controllableIDB(), opened = db.open();
  await new Promise(resolve => { opened.onsuccess = resolve; });
  db.hold('readwrite');
  const first = opened.result.transaction('geometry', 'readwrite');
  const second = opened.result.transaction('geometry', 'readwrite');
  first.objectStore('geometry').put('first', 'key'); second.objectStore('geometry').put('second', 'key');
  await db.whenHeld(2);
  db.completeNewest(); assert.deepEqual(db.rows(), [['key', 'second']]);
  db.completeNewest(); assert.deepEqual(db.rows(), [['key', 'first']]);
  opened.result.close();
});

test('NX278 reversed completion scheduling cannot reorder direct write admission', async t => {
  const db = controllableIDB(), cache = await openKitCache('nx278', db, { capBytes: 8 });
  t.after(() => { db.releaseAll(); cache.close(); });
  db.hold('readwrite');
  const writes = Promise.all([cache.put('a', packet(6)), cache.put('b', packet(6))]);
  await db.whenHeld(); await checkpoint();
  assert.equal(db.held.length, 1, 'later metadata work waits for the owning commit');
  assert.equal(cache.stats.bytes, 0); assert.equal(db.rows().length, 0);
  db.completeNewest(); await db.whenHeld();
  assert.equal(cache.stats.bytes, 6);
  assert.deepEqual(db.held[0].keys, [['delete', 'a'], ['put', 'b']]);
  db.completeNewest(); assert.deepEqual(await writes, [true, true]);
  await reopen(db, cache, ['b'], 6);
});

test('NX278 get-touch, put and remove share one committed LRU order', async t => {
  let clock = 100; const events = [], db = controllableIDB();
  const cache = await openKitCache('nx278', db, { capBytes: 8, now: () => ++clock, observe: e => events.push(e) });
  t.after(() => { db.releaseAll(); cache.close(); });
  await cache.put('a', packet(4, 1)); await cache.put('b', packet(4, 2)); events.length = 0;
  const used = db.rows().find(([key]) => key === 'a')[1].used;
  db.hold('readwrite');
  const operations = Promise.all([cache.get('a'), cache.put('c', packet(4, 3)), cache.remove('a')]);
  await db.whenHeld(); await checkpoint();
  assert.equal(db.held.length, 1, 'put/remove cannot overtake an uncommitted touch');
  assert.equal(cache.stats.hits, 0);
  assert.equal(db.rows().find(([key]) => key === 'a')[1].used, used);
  db.completeNewest(); await db.whenHeld();
  assert.equal(cache.stats.hits, 1);
  assert.deepEqual(db.held[0].keys, [['delete', 'b'], ['put', 'c']]);
  assert.ok(db.rows().find(([key]) => key === 'a')[1].used > used);
  db.completeNewest(); await db.whenHeld();
  assert.equal(cache.stats.bytes, 8, 'remove has not committed yet');
  db.completeNewest();
  assert.deepEqual(await operations, [packet(4, 1), true, true]);
  assert.deepEqual(events.filter(e => e.phase === 'start').map(e => e.op), ['get', 'touch', 'put', 'remove']);
  for (const op of ['get', 'touch', 'put', 'remove']) {
    const start = events.find(e => e.op === op && e.phase === 'start');
    const end = events.find(e => e.op === op && e.phase === 'end');
    assert.equal(end.start, start.at); assert.equal(end.ms, end.at - start.at);
  }
  await reopen(db, cache, ['c'], 4);
});

test('NX278 same-key replacements account for the most recently committed size', async () => {
  const db = controllableIDB(), cache = await openKitCache('nx278', db, { capBytes: 8 });
  await cache.put('a', packet(4)); await cache.put('b', packet(4));
  assert.deepEqual(await Promise.all([
    cache.put('a', packet(6, 6)), cache.put('a', packet(2, 2)), cache.put('c', packet(6, 3)),
  ]), [true, true, true]);
  assert.equal(cache.stats.bytes, 8);
  const disk = await reopen(db, cache, ['a', 'c'], 8);
  assert.deepEqual(disk.rows.find(([key]) => key === 'a')[1].packet, packet(2, 2));
});

test('NX278 initial index waits for its transaction commit and fails soft on abort', async t => {
  for (const abort of [false, true]) {
    const db = controllableIDB(); db.seed('seed', { signature: 'nx278', packet: packet(4), bytes: 4, used: 1 });
    db.hold('readonly'); t.after(() => db.releaseAll());
    let resolved = false;
    const opening = openKitCache('nx278', db, { capBytes: 8 }).then(cache => { resolved = true; return cache; });
    await db.whenHeld(); await checkpoint();
    assert.equal(resolved, false, 'cursor success is not a committed index');
    db.completeNewest(abort ? Error('fixture index abort') : undefined);
    const cache = await opening;
    assert.equal(cache.stats.bytes, abort ? 0 : 4);
    assert.equal(cache.stats.errors, abort ? 1 : 0);
    cache.close();
  }
});

test('NX278 close is terminal, synchronous and idempotent', async () => {
  const db = controllableIDB(), cache = await openKitCache('nx278', db, { capBytes: 8 });
  await cache.put('a', packet(4));
  const count = db.transactions.length;
  assert.equal(cache.close(), undefined); assert.equal(cache.close(), undefined);
  assert.deepEqual(await Promise.all([cache.get('a'), cache.put('b', packet(4)), cache.remove('a')]), [null, false, false]);
  assert.equal(db.transactions.length, count); assert.equal(db.opens, 1); assert.equal(db.closes, 1);
  assert.equal(cache.stats.errors, 0); assert.equal(cache.stats.misses, 1);
});

test('NX278 close fences an in-flight write and all queued metadata publication', async t => {
  const events = [], db = controllableIDB(), cache = await openKitCache('nx278', db, { capBytes: 8, observe: e => events.push(e) });
  t.after(() => { db.releaseAll(); cache.close(); });
  db.hold('readwrite');
  const running = cache.put('a', packet(6));
  await db.whenHeld();
  const queued = Promise.all([cache.get('a'), cache.put('b', packet(6)), cache.remove('a')]);
  cache.close(); cache.close();
  const before = cache.stats.bytes;
  db.completeNewest();
  assert.equal(await running, false);
  assert.deepEqual(await queued, [null, false, false]);
  assert.equal(cache.stats.bytes, before); assert.equal(cache.stats.errors, 0);
  assert.equal(events.filter(e => e.phase === 'stored').length, 0);
  assert.equal(db.closes, 1);
  await reopen(db, cache, ['a'], 6);
});

test('NX278 close during a read does not start a touch or publish a hit', async t => {
  const db = controllableIDB(), cache = await openKitCache('nx278', db, { capBytes: 8 });
  t.after(() => { db.releaseAll(); cache.close(); });
  await cache.put('a', packet(4)); db.hold('readonly');
  const reading = cache.get('a'); await db.whenHeld();
  const count = db.transactions.length; cache.close(); db.completeNewest();
  assert.equal(await reading, null);
  assert.equal(db.transactions.length, count); assert.equal(cache.stats.hits, 0);
  assert.equal(cache.stats.errors, 0); assert.equal(cache.stats.bytes, 4);
  db.releaseAll();
  await reopen(db, cache, ['a'], 4);
});

test('NX278 aborted write does not publish or strand later fail-soft admissions', async t => {
  const db = controllableIDB(), cache = await openKitCache('nx278', db, { capBytes: 8 });
  t.after(() => { db.releaseAll(); cache.close(); });
  db.hold('readwrite');
  const first = cache.put('a', packet(6)); await db.whenHeld();
  const later = Promise.all([cache.put('b', packet(6)), cache.get('a'), cache.remove('a')]);
  db.completeNewest(Error('QuotaExceededError'));
  assert.equal(await first, false); assert.deepEqual(await later, [false, null, false]);
  assert.equal(cache.stats.errors, 1); assert.match(cache.stats.error, /QuotaExceededError/);
  assert.equal(cache.stats.bytes, 0); assert.equal(persisted(db).bytes, 0);
  db.releaseAll();
  await reopen(db, cache, [], 0);
});

test('NX278 rejected packet inspection and oversized admission leave the queue usable', async () => {
  const db = controllableIDB(), cache = await openKitCache('nx278', db, { capBytes: 8 });
  const invalid = { get data() { throw Error('fixture packet inspection'); } };
  const rejected = assert.rejects(cache.put('invalid', invalid), /fixture packet inspection/);
  const large = cache.put('large', packet(9)), accepted = cache.put('a', packet(6));
  await rejected; assert.equal(await large, false); assert.equal(await accepted, true);
  assert.equal(cache.stats.errors, 0);
  await reopen(db, cache, ['a'], 6);
});

test('NX278 each admitted phase keeps its own deadline and observations', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const events = [], db = controllableIDB(), cache = await openKitCache('nx278', db, { capBytes: 8, timeoutMs: 10, observe: e => events.push(e) });
  t.after(() => { db.releaseAll(); cache.close(); });
  await cache.put('a', packet(4)); events.length = 0;
  db.hold('readonly');
  const reading = cache.get('a'), writing = cache.put('b', packet(4));
  await db.whenHeld(); await checkpoint();
  assert.deepEqual(events.filter(e => e.phase === 'start').map(e => e.op), ['get']);
  t.mock.timers.tick(9);
  db.hold('readwrite'); db.completeNewest(); await db.whenHeld();
  t.mock.timers.tick(9); db.completeNewest(); await db.whenHeld();
  assert.deepEqual(await reading, packet(4));
  t.mock.timers.tick(9); db.completeNewest(); assert.equal(await writing, true);
  assert.equal(cache.stats.errors, 0);
  assert.deepEqual(events.filter(e => e.phase === 'start').map(e => e.op), ['get', 'touch', 'put']);
  db.releaseAll(); await reopen(db, cache, ['a', 'b'], 8);
});

test('NX278 timeout aborts pending persistence and drains later admissions', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const events = [], db = controllableIDB(), cache = await openKitCache('nx278', db, { capBytes: 8, timeoutMs: 10, observe: e => events.push(e) });
  t.after(() => { db.releaseAll(); cache.close(); });
  db.hold('readwrite');
  const first = cache.put('a', packet(6)); await db.whenHeld();
  const second = cache.put('b', packet(6));
  t.mock.timers.tick(10); await checkpoint();
  assert.deepEqual(await Promise.all([first, second]), [false, false]);
  assert.equal(cache.stats.errors, 1); assert.match(cache.stats.error, /kit cache timeout/);
  assert.equal(events.filter(e => e.op === 'put' && e.phase === 'start').length, 1);
  assert.equal(events.filter(e => e.op === 'put' && e.phase === 'error' && e.error === 'kit cache timeout').length, 1);
  db.releaseAll(); await checkpoint();
  assert.equal(persisted(db).bytes, 0, 'a timed-out transaction cannot commit later');
  await reopen(db, cache, [], 0);
});

test('NX278 signatures and packet identity fields and typed-array bytes survive overlap', async () => {
  const db = controllableIDB(), cache = await openKitCache('nx278', db, { capBytes: 32 });
  const original = { version: 1, id: 7, op: 'lod0', profile: 'T1', cell: '0,0',
    data: new Uint8Array([0, 17, 128, 255]), indices: new Uint16Array([0, 3, 513]),
    offset: new Float32Array([1.25, -2.5]) };
  assert.deepEqual(await Promise.all([cache.put('a', original), cache.put('b', packet(4))]), [true, true]);
  assert.deepEqual(await cache.get('a'), original);
  await reopen(db, cache, ['a', 'b'], 22, 32);
  const wrong = await openKitCache('other', db, { capBytes: 32 });
  assert.equal(await wrong.get('a'), null); assert.equal(wrong.stats.hits, 0); wrong.close();
  const right = await openKitCache('nx278', db, { capBytes: 32 });
  assert.deepEqual(await right.get('a'), original); right.close();
});

test('NX278 conservative alias byte accounting remains unchanged', async () => {
  const db = controllableIDB(), cache = await openKitCache('nx278', db, { capBytes: 8 });
  const buffer = new ArrayBuffer(6), alias = { first: new Uint8Array(buffer), second: new Uint8Array(buffer) };
  assert.equal(await cache.put('aliases', alias), false, 'distinct aliases retain conservative byte accounting');
  await reopen(db, cache, [], 0);
});

test('NX278 every Provides export keeps its source anchor and callable behaviour', async () => {
  const source = fs.readFileSync(new URL('../js/gfx/kits/cache.js', import.meta.url), 'utf8');
  for (const name of ['openKitCache', 'openWorkerKitCache', 'kitCacheKey']) {
    assert.match(source, new RegExp('export (?:async )?function ' + name + '\\('));
  }
  const input = { plan: 'p', kits: 'k', materials: 'm', cards: 'c', code: 'v', profile: 'T1', lod: 0, cell: '0,0', hour: 12 };
  assert.deepEqual(JSON.parse(kitCacheKey(input)), ['p', 'k', 'm', 'c', 'v', 'T1', 0, '0,0', 12]);
  assert.equal(JSON.parse(kitCacheKey({ ...input, lod: 2 }))[8], null);
  const messages = [], value = packet(4);
  const worker = await openWorkerKitCache(async message => {
    messages.push(message);
    return { value: message.op === 'cache:get' ? value : true, cache: { stats: { bytes: 4 }, events: [] } };
  }, 'nx278');
  assert.equal(await worker.put('a', value), true); assert.deepEqual(await worker.get('a'), value);
  assert.equal(await worker.remove('a'), true); await worker.close();
  assert.deepEqual(messages.map(m => m.op), ['cache:open', 'cache:put', 'cache:get', 'cache:remove', 'cache:close']);
  assert.equal(await worker.get('a'), null); assert.equal(await worker.put('a', value), false);
});
