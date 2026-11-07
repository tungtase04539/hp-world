import test from 'node:test';
import assert from 'node:assert/strict';
import { openKitCache, kitCacheKey } from '../js/gfx/kits/cache.js';

function fakeIDB({ fail = false } = {}) {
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
          put: (value, key) => request(tx, () => { map.set(key, value); return key; }),
          delete: key => request(tx, () => { map.delete(key); return undefined; }),
          clear: () => request(tx, () => { map.clear(); return undefined; }),
          openCursor: () => {
            const r = {}, entries = [...map.entries()]; let i = 0;
            tx.pending++;
            const next = () => queueMicrotask(() => {
              if (fail) { r.error = new Error('denied'); r.onerror?.({ target: r }); tx.pending--; return; }
              if (i >= entries.length) { r.result = null; r.onsuccess?.({ target: r }); tx.pending--; if (!tx.pending) queueMicrotask(() => tx.oncomplete?.({ target: tx })); return; }
              const [key, value] = entries[i++]; r.result = { key, value, continue: next }; r.onsuccess?.({ target: r });
            });
            next(); return r;
          },
        };
      },
    };
    return tx;
  };
  return {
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
