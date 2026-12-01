import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { register, PROBE } from '../../../src/api/netprobe.js';
import { nullLogger } from '../../../src/log.js';

// The real register(app), with transport close delivery and lifetime callbacks under test control.
export function routeHarness(registerFn = register) {
  const routes = new Map(), guards = [], services = new Map();
  const active = new Set(), timers = [], pendingTimers = new Set();
  const events = [];
  let now = 1000, nextId = 0;
  const app = {
    log: nullLogger, config: {},
    metrics: { counter: () => ({ inc() {} }), gauge() {} },
    admin: { use() {} }, http: { post() {} }, bus: { on() {} },
    provide(name, value) { services.set(name, value); },
    get: (name) => services.get(name), nowMs: () => now,
    ws: { route: (path, handlers) => routes.set(path, handlers), guard: (fn) => guards.push(fn) },
    timers: {
      after(ms, fn) {
        const timer = { ms, fn, cancelCalls: 0 };
        timers.push(timer); pendingTimers.add(timer);
        return () => { timer.cancelCalls++; pendingTimers.delete(timer); };
      },
    },
  };
  registerFn(app);
  const route = routes.get('/probe');
  assert.ok(route?.open && route.message && route.close, 'actual /probe lifecycle registered');
  const stats = () => app.get('netprobe').stats();
  const guard = (ip, path = '/probe') => {
    for (const fn of guards) { const deny = fn({ path, ip }); if (deny) return deny; }
    return null;
  };
  function open(ip = '127.0.0.1', onClose = () => {}) {
    assert.equal(guard(ip), null, 'guard must accept before opening');
    const conn = {
      id: ++nextId, ip, closed: false, data: null, sent: [], closeCalls: [],
      send(bytes) { conn.sent.push(Uint8Array.from(bytes)); return 1; },
      close(code, reason) { conn.closeCalls.push({ code, reason }); onClose(code, reason); },
    };
    active.add(conn); route.open(conn);
    events.push({ event: 'server-open', socket: conn.id, ...stats() });
    return conn;
  }
  function deliver(conn) {
    conn.closed = true;
    route.close(conn);
    active.delete(conn);
    events.push({ event: 'server-close', socket: conn.id, ...stats() });
  }
  function fire(timer) { pendingTimers.delete(timer); timer.fn(); }
  function dispose() { for (const conn of [...active]) deliver(conn); }
  return { app, route, open, deliver, fire, dispose, guard, stats, events, active, timers, pendingTimers,
    advance: (ms = PROBE.MIN_GAP_MS) => { now += ms; } };
}

// Mutate only in memory: exercise the actual route while leaving production bytes untouched.
export async function mutatedRegister(kind) {
  const url = new URL('../../../src/api/netprobe.js', import.meta.url);
  let source = await readFile(url, 'utf8');
  const mutations = {
    'no-decrement': ['open = Math.max(0, open - 1);', '/* mutation: open decrement omitted */'],
    'ip-key-leak': ['perIp.delete(st.k)', 'perIp.set(st.k, 0)'],
  };
  const [before, after] = mutations[kind];
  assert.equal(source.split(before).length, 2, 'exactly one lifecycle mutation site');
  source = source.replace(before, after);
  source = source.replace(/(\bfrom\s*['"])(\.[^'"\n]+)(['"])/g, (_, left, relative, right) => left + new URL(relative, url).href + right);
  source += `\n//# sourceURL=nx23-${kind}.mjs\n`;
  return (await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))).register;
}

// Scope instrumentation to this feature; never inspect process-wide active handles.
export function traceLoopback() {
  const active = new Set(), pendingTimers = new Set(), listeners = new Set();
  const events = [], timers = [];
  let appRef;
  const stats = () => appRef.get('netprobe').stats();
  function registerTraced(app) {
    appRef = app;
    register({
      ...app,
      timers: {
        ...app.timers,
        after(ms, fn) {
          const timer = { ms, cancelCalls: 0 };
          timers.push(timer); pendingTimers.add(timer);
          const cancel = app.timers.after(ms, () => { pendingTimers.delete(timer); fn(); });
          return () => { timer.cancelCalls++; pendingTimers.delete(timer); cancel(); };
        },
      },
      ws: {
        ...app.ws,
        route(path, handlers) {
          app.ws.route(path, {
            ...handlers,
            open(conn) { active.add(conn); handlers.open(conn); events.push({ event: 'server-open', socket: conn.id, ...stats() }); },
            close(conn, code, reason) {
              handlers.close(conn, code, reason); active.delete(conn);
              events.push({ event: 'server-close', socket: conn.id, code, reason, ...stats() });
            },
          });
        },
      },
    });
  }
  function observeClient(ws, socket) {
    const off = () => { ws.off('close', onClose); listeners.delete(off); };
    const onClose = (code, reason) => {
      events.push({ event: 'client-close', socket, code, reason: reason.toString(), ...stats() }); off();
    };
    listeners.add(off); ws.once('close', onClose);
  }
  function dispose() { for (const off of [...listeners]) off(); }
  return { register: registerTraced, active, pendingTimers, listeners, events, timers, observeClient, dispose };
}
