import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../js/assets.js', import.meta.url), 'utf8');
const helper = src.slice(src.indexOf('async function fetchWithIdleTimeout'), src.indexOf('let fetchWorker ='));
const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };

for (const mode of ['worker', 'fallback']) for (const stall of [false, true]) {
  test(`LD ${mode}: ${stall ? 'stalled body aborts and releases request' : 'progress beyond 60s completes byte-exactly'}`, async () => {
    let now = 0, seq = 0, released = 0, aborted = 0;
    const timers = new Map(), posted = [];
    const context = vm.createContext({
      AbortController, URL, Uint8Array, Error, String, Map,
      Date: { now: () => now },
      setTimeout: (fn, ms) => { timers.set(++seq, { at: now + ms, fn }); return seq; },
      clearTimeout: id => timers.delete(id),
      self: { postMessage: m => posted.push(m) },
      location: { href: 'http://localhost/' },
      fetch: async (url, { signal }) => {
        signal.addEventListener('abort', () => aborted++);
        let n = 0;
        return { ok: true, body: { getReader: () => ({
          read: () => new Promise((resolve, reject) => {
            const abort = () => reject(new Error('aborted'));
            signal.addEventListener('abort', abort, { once: true });
            if (stall && n === 2) return;
            context.setTimeout(() => {
              signal.removeEventListener('abort', abort);
              resolve(n < 7 ? { value: new Uint8Array([++n]), done: false } : { done: true });
            }, 10000);
          }),
          releaseLock: () => released++,
        }) } };
      },
    });
    let result, failure;
    if (mode === 'worker') {
      // Evaluate the exact Blob source expression shipped to the real Worker.
      const expression = src.slice(src.indexOf("const src = 'const q=[]"), src.indexOf('const url = URL.createObjectURL')).trim();
      const worker = vm.runInContext(helper + '\nconst FETCH_PARALLEL=1,FETCH_TIMEOUT_MS=60000;\n' + expression + '\nsrc;', context);
      vm.runInContext(worker, context);
      context.self.onmessage({ data: { id: 1, url: 'http://localhost/large.glb' } });
      context.self.onmessage({ data: { id: 2, url: 'http://localhost/queued.glb' } });
    } else {
      const one = src.slice(src.indexOf('function fetchOne(url)'), src.indexOf('// Hạ cỡ texture'));
      vm.runInContext(helper + '\nconst FETCH_TIMEOUT_MS=60000,fetchWorker=null,_inflight=new Map(),_fetchLog=[];\n' + one, context);
      const promise = vm.runInContext("fetchOne('large.glb')", context);
      assert.equal(vm.runInContext("fetchOne('large.glb')", context), promise, 'inflight stays deduplicated');
      promise.then(b => { result = b; }, e => { failure = e; });
    }
    const advance = async target => {
      await flush();
      for (;;) {
        const next = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
        if (!next || next[1].at > target) break;
        now = next[1].at; timers.delete(next[0]); next[1].fn(); await flush();
      }
      now = target;
    };
    await advance(81000);
    if (mode === 'worker') {
      assert.equal(posted.length, 1);
      if (stall) assert.match(posted[0].error, /aborted/);
      else assert.deepEqual([...new Uint8Array(posted[0].buf)], [1, 2, 3, 4, 5, 6, 7]);
      await advance(170000);
      assert.equal(posted.length, 2, 'queued request completes or aborts too');
      assert.equal(vm.runInContext('active', context), 0);
    } else {
      if (stall) assert.match(failure.message, /aborted/);
      else assert.deepEqual([...new Uint8Array(result)], [1, 2, 3, 4, 5, 6, 7]);
      assert.equal(vm.runInContext('_inflight.size', context), 0, 'no stale inflight promise');
    }
    assert.equal(released, mode === 'worker' ? 2 : 1);
    assert.equal(aborted, stall ? released : 0);
    assert.equal(timers.size, 0, 'timeout cleaned up');
  });
}
