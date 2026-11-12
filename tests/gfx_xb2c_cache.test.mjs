import test from 'node:test';
import assert from 'node:assert/strict';
import { openKitCache, openWorkerKitCache, kitCacheKey } from '../js/gfx/kits/cache.js';

function fakeIDB({ fail = false, quota = false } = {}) {
  const rows = new Map();
  const stores = new Map([['geometry', rows], ['meta', new Map()]]);
  const request = (tx, work) => {
    const r = {};
    tx.pending++;
    queueMicrotask(() => {
      try { r.result = fail ? (() => { throw new Error('denied'); })() : work(); r.onsuccess?.({ target: r }); }
      catch (error) { r.error = error; r.onerror?.({ target: r }); tx.error = error; tx.onerror?.({ target: tx }); }
      finally { tx.pending--; if (!tx.pending) queueMicrotask(() => tx.oncomplete?.({ target: tx })); }
    });
    return r;
  };
  const transaction = (names, mode) => {
    const tx = { mode, pending: 0, error: null, oncomplete: null, onerror: null, onabort: null,
      objectStore(name) {
        const map = stores.get(name);
        return {
          get: key => request(tx, () => map.get(key)),
          put: (value, key) => request(tx, () => { if (quota) throw Error('QuotaExceededError'); map.set(key, value); return key; }),
          delete: key => request(tx, () => { map.delete(key); return undefined; }),
          clear: () => request(tx, () => { map.clear(); return undefined; }),
          openCursor: (keysOnly = false) => {
            const r = {}, entries = [...map.entries()]; let i = 0;
            tx.pending++;
            const next = () => queueMicrotask(() => {
              if (fail) { r.error = new Error('denied'); r.onerror?.({ target: r }); tx.pending--; return; }
              if (i >= entries.length) { r.result = null; r.onsuccess?.({ target: r }); tx.pending--; if (!tx.pending) queueMicrotask(() => tx.oncomplete?.({ target: tx })); return; }
              const [key, value] = entries[i++]; r.result = { key, ...(keysOnly ? {} : { value }), continue: next }; r.onsuccess?.({ target: r });
            });
            next(); return r;
          },
          openKeyCursor() { return this.openCursor(true); },
        };
      },
    };
    return tx;
  };
  return {
    seed(key, row) { rows.set(key, row); stores.get('meta').set(key, row && { bytes: row.bytes, used: row.used, signature: row.signature }); },
    open() {
      if (fail) throw new Error('private mode');
      const r = {};
      queueMicrotask(() => { r.result = { objectStoreNames: { [Symbol.iterator]: function* () { yield 'geometry'; yield 'meta'; }, contains: name => stores.has(name) }, transaction }; r.onupgradeneeded?.({ target: r }); r.onsuccess?.(); });
      return r;
    },
  };
}

test('cache key contains every invalidation component and LOD/hour details', () => {
  const a = kitCacheKey({ plan: 'p', kits: 'k', materials: 'm', cards: 'c', code: 'v', profile: 'T1', lod: 0, cell: '1,2', hour: 12 });
  const b = kitCacheKey({ plan: 'p', kits: 'k', materials: 'm', cards: 'c', code: 'v', profile: 'T1', lod: 0, cell: '1,2', hour: 13 });
  assert.notEqual(a, b);
  for (const part of ['p', 'k', 'm', 'c', 'v', 'T1', '0', '1,2']) assert.match(a, new RegExp(part.replace(/[|\\]/g, '\\$&')));
});

test('cache errors degrade to a usable no-cache object', async () => {
  const cache = await openKitCache('sig', fakeIDB({ fail: true }));
  assert.equal(await cache.get('x'), null);
  assert.equal(await cache.put('x', { ok: true }), false);
  assert.ok(cache.stats.errors >= 1);
});

test('cache round trip works with the minimal fake IndexedDB', async () => {
  const cache = await openKitCache('sig', fakeIDB());
  const packet = { version: 1, lod: 2, cell: '0,0', bytes: 4, data: new Uint8Array([1, 2, 3, 4]) };
  assert.equal(await cache.put('key', packet), true);
  assert.deepEqual(await cache.get('key'), packet);
  cache.close();
});

test('LRU touch survives close/reopen and eviction observes the byte cap', async () => {
  const db = fakeIDB(), packet = n => ({ data: new Uint8Array([n, 2, 3, 4]) });
  let cache = await openKitCache('sig', db, { capBytes: 8 });
  await cache.put('old', packet(1));
  await cache.put('new', packet(2));
  await cache.get('old');
  cache.close();
  cache = await openKitCache('sig', db, { capBytes: 8 });
  assert.equal(cache.stats.bytes, 8);
  await cache.put('third', packet(3));
  assert.equal(await cache.get('new'), null);
  assert.deepEqual(await cache.get('old'), packet(1));
  assert.deepEqual(await cache.get('third'), packet(3));
  assert.equal(cache.stats.bytes, 8);
  assert.equal(await cache.put('oversize', { data: new Uint8Array(9) }), false);
  cache.close();
});

test('blocked and timed-out opens fail soft, and late open success is closed', async () => {
  for (const mode of ['blocked', 'timeout']) {
    let request, closed = false;
    const db = { open() {
      request = {};
      if (mode === 'blocked') queueMicrotask(() => request.onblocked());
      return request;
    } };
    const cache = await openKitCache('sig', db, { timeoutMs: 10 });
    assert.ok(cache.stats.errors >= 1);
    assert.equal(await cache.get('a'), null);
    assert.equal(await cache.put('a', { data: new Uint8Array(4) }), false);
    request.result = { close() { closed = true; } };
    request.onsuccess();
    assert.equal(closed, true, mode);
  }
});

test('quota and request timeouts disable cache without rejecting the builder', async () => {
  const quota = await openKitCache('sig', fakeIDB({ quota: true }));
  assert.equal(await quota.put('a', { data: new Uint8Array(4) }), false);
  assert.match(quota.stats.error, /QuotaExceededError/);
  assert.equal(await quota.get('a'), null);
  const db = { open() {
    const req = {};
    queueMicrotask(() => {
      req.result = { close() {}, transaction() {
        return { objectStore() { return { get() { return {}; } }; } };
      } };
      req.onsuccess();
    });
    return req;
  } };
  const timeout = await openKitCache('sig', db, { timeoutMs: 10 });
  assert.equal(await timeout.get('a'), null);
  assert.match(timeout.stats.error, /timeout/);
});

test('cache observations use the injected clock for open/get/put and preserve deadlines', async () => {
 let clock=700;const events=[];
 const cache=await openKitCache('sig',fakeIDB(),{now:()=>++clock,observe:row=>events.push(row)});
 const packet={data:new Uint8Array([1,2,3])};
 await cache.put('key',packet);assert.deepEqual(await cache.get('key'),packet);cache.close();
 for(const op of ['open','index','get','put','touch']){
  const start=events.find(e=>e.op===op&&e.phase==='start'),end=events.find(e=>e.op===op&&e.phase==='end');
  assert.ok(start&&end,op);assert.equal(end.start,start.at);assert.ok(end.at>=start.at);
 }
 const timeout=await openKitCache('sig',{open:()=>({})},{timeoutMs:10,now:()=>++clock,observe:row=>events.push(row)});
 assert.match(timeout.stats.error,/kit cache timeout/);
 assert.ok(events.some(e=>e.op==='open'&&e.phase==='error'&&e.error==='kit cache timeout'));
});

test('worker cache RPC preserves packets and persistent hits and reports quota failures', async t => {
 const original=Object.getOwnPropertyDescriptor(globalThis,'indexedDB');
 t.after(()=>{if(original)Object.defineProperty(globalThis,'indexedDB',original);else delete globalThis.indexedDB;});
 globalThis.indexedDB=fakeIDB();
 const {receiveKitCacheMessage}=await import('../js/gfx/kits/worker.js');
 const send=async message=>{
  const reply=await receiveKitCacheMessage(message);
  if(!reply.ok)throw Error(reply.error);
  return structuredClone(reply);
 };
 const events=[],packet={data:new Uint8Array([1,2,3,4])};
 let cache=await openWorkerKitCache(send,'rpc-sig',{observe:row=>events.push(row)});
 assert.equal(await cache.put('key',packet),true);
 assert.deepEqual(await cache.get('key'),packet);
 assert.equal(cache.stats.hits,1);assert.equal(cache.stats.errors,0);
 assert.ok(events.some(e=>e.op==='put'&&e.phase==='end'&&e.thread==='worker'));
 await cache.close();
 cache=await openWorkerKitCache(send,'rpc-sig');
 assert.deepEqual(await cache.get('key'),packet);assert.equal(cache.stats.hits,1);
 await cache.close();
 globalThis.indexedDB=fakeIDB({quota:true});
 cache=await openWorkerKitCache(send,'rpc-sig');
 assert.equal(await cache.put('key',packet),false);
 assert.match(cache.stats.error,/QuotaExceededError/);assert.equal(cache.stats.errors,1);
 await cache.close();
});

test('worker cache transport failure disables persistence and records a failed read as a miss', async()=>{
 const cache=await openWorkerKitCache(async message=>{
  if(message.op==='cache:open')return {cache:{stats:{hits:0,misses:0,bytes:0,errors:0},events:[]}};
  throw Error('worker unavailable');
 },'sig');
 assert.equal(await cache.get('key'),null);
 assert.equal(cache.stats.errors,1);assert.equal(cache.stats.misses,1);
 assert.match(cache.stats.error,/worker unavailable/);
 assert.equal(await cache.put('key',{data:new Uint8Array(4)}),false);
 assert.equal(await cache.get('key'),null);assert.equal(cache.stats.misses,2);
});

test('corrupt cache metadata fails soft without escaping the IndexedDB callback', async () => {
 for (const row of [null, {bytes:'broken',used:1,signature:'sig'}, {bytes:-4,used:1,signature:'sig'}]) {
  const db=fakeIDB();db.seed('broken',row);
  const cache=await openKitCache('sig',db,{timeoutMs:20});
  assert.equal(await cache.get('broken'),null);
  assert.ok(cache.stats.errors>0);
  assert.ok(Number.isFinite(cache.stats.bytes));
  cache.close();
 }
});

test('overlapping worker cache writes preserve the byte cap across reopen', async t => {
 const original=Object.getOwnPropertyDescriptor(globalThis,'indexedDB');
 t.after(()=>{if(original)Object.defineProperty(globalThis,'indexedDB',original);else delete globalThis.indexedDB;});
 globalThis.indexedDB=fakeIDB();
 const {receiveKitCacheMessage}=await import('../js/gfx/kits/worker.js');
 const send=async message=>{const reply=await receiveKitCacheMessage(message);if(!reply.ok)throw Error(reply.error);return reply;};
 let cache=await openWorkerKitCache(send,'overlap',{profile:'T0'});
 const packet={data:new Uint8Array(6*1048576)};
 assert.deepEqual(await Promise.all([cache.put('first',packet),cache.put('second',packet)]),[true,true]);
 await cache.close();
 cache=await openWorkerKitCache(send,'overlap',{profile:'T0'});
 assert.equal(cache.stats.bytes,6*1048576,'persisted rows must stay under the 8 MiB T0 cap');
 assert.equal(await cache.get('first'),null);
 assert.deepEqual(await cache.get('second'),packet);
 await cache.close();
});
