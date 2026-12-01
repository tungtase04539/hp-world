import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { decodeS2C } from '../../../../js/shared/codec.js';
import { routeHarness } from './harness.mjs';
import { deadline } from './wait_stats.mjs';

let imports = 0;
const ownedURL = new URL('../../ops_netprobe.test.js', import.meta.url);

// Execute the owned test's real body, including its wait/assert sequence. Only its I/O helpers are replaced.
export async function replayOwnedProtocol({ schedule = 'delayed', omitCleanup = false } = {}) {
  const h = routeHarness(), clients = new Set(), scheduled = new Set(), waits = new Set();
  let observed = 0;
  function observe(ws) {
    if (ws.observed) return;
    ws.observed = true;
    h.events.push({ event: 'client-close', socket: ws.conn.id, ...h.stats() });
    if (schedule === 'normal' || ++observed === 1) h.deliver(ws.conn);
    else if (!omitCleanup) {
      const handle = setImmediate(() => { scheduled.delete(handle); h.deliver(ws.conn); });
      scheduled.add(handle);
    }
  }
  const mocks = {
    async bootTestServer() {
      return { ws: 'ws://127.0.0.1:1', app: { get: h.app.get, async stop() { h.dispose(); } } };
    },
    async openWs() {
      const ws = {
        closed: false, waiters: new Set(),
        send(bytes) {
          if (ws.closed) return;
          // The first socket is paced by the owned test; the second deliberately bursts.
          if (ws.conn.id === 1) h.advance();
          h.route.message(ws.conn, bytes, true);
        },
        close() { requestClose(1000, 'client close'); },
        terminate() { if (!ws.conn.closed) { requestClose(1006, ''); h.deliver(ws.conn); } },
      };
      function requestClose(code, reason) {
        if (ws.closed) return;
        ws.closed = true; ws.result = { code, reason };
        for (const resolve of [...ws.waiters]) resolve();
      }
      ws.conn = h.open('127.0.0.1', requestClose); clients.add(ws);
      return ws;
    },
    async nextMessage(ws) { assert.ok(ws.conn.sent.length, 'real route sent a PONG'); return decodeS2C(ws.conn.sent.shift()); },
    waitClose(ws) {
      if (ws.closed) { observe(ws); return Promise.resolve(ws.result); }
      return new Promise((resolve, reject) => {
        const done = () => { clearTimeout(timer); waits.delete(timer); ws.waiters.delete(done); observe(ws); resolve(ws.result); };
        const timer = setTimeout(() => { waits.delete(timer); ws.waiters.delete(done); reject(new Error('controlled client close deadline')); }, 1000);
        waits.add(timer); ws.waiters.add(done);
      });
    },
  };
  const callbacks = [];
  const key = `__nx23_owned_${++imports}`;
  globalThis[key] = { ...mocks, test(title, options, body) { callbacks.push({ title, body: typeof options === 'function' ? options : body }); } };
  try {
    let source = await readFile(ownedURL, 'utf8');
    assert.match(source, /import test from 'node:test'/);
    source = source.replace(/import test from 'node:test';?/, `const test = globalThis.${key}.test;`);
    source = source.replace(/import\s*\{([^}]+)\}\s*from\s*'\.\/helpers\/client\.mjs';?/, (_, names) => `const {${names}} = globalThis.${key};`);
    source = source.replace(/(\bfrom\s*['"])(\.[^'"\n]+)(['"])/g, (_, left, relative, right) => left + new URL(relative, ownedURL).href + right);
    source += `\n//# sourceURL=nx23-owned-protocol-${imports}.mjs\n`;
    await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
    const targets = callbacks.filter(({ title }) => title.startsWith('/probe answers PING'));
    assert.equal(targets.length, 1, 'exactly one actual owned protocol test');
    await deadline(targets[0].body(), 5000, 'owned protocol');
    assert.deepEqual(h.stats(), { open: 0, perIpKeys: 0 });
    assert.equal(h.pendingTimers.size, 0);
    assert.ok(h.timers.every((timer) => timer.cancelCalls === 1), 'each lifetime timer cancelled once');
    assert.equal(waits.size, 0, 'no client close listeners/timers');
    assert.equal(scheduled.size, 0, 'no queued server close delivery');
    return h.events;
  } finally {
    for (const handle of scheduled) clearImmediate(handle);
    for (const timer of waits) clearTimeout(timer);
    for (const ws of clients) ws.waiters.clear();
    h.dispose(); delete globalThis[key];
  }
}
