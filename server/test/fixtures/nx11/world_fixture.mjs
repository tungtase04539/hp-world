import assert from 'node:assert/strict';
import { connect } from 'node:net';
import { FEATURES, startServer } from '../../../src/main.js';
import { whenI1Ready } from '../../../src/game/v2/integration/server.js';
import { v2bus } from '../../../src/game/v2/bus.js';
import { nullLogger } from '../../../src/log.js';
import { testConfig } from '../../helpers/client.mjs';
import { setBenchesV2 } from '../../../../js/shared/benches.js';

const fromScheduler = () => new Error().stack.includes('/src/game/street_events.js:');
const schedulerEvents = ['player:join', 'player:leave', 'social:caps', 'conn:close'];

function instrument(app, clock) {
  // Features may capture this function at register time. Install it before
  // ANY production registration or first street-scheduler tick.
  const epochBase = app.nowMs(), perfBase = performance.now();
  app.nowMs = () => clock.phase === 'before' ? epochBase + performance.now() - perfBase
    : clock.phase === 'start' ? clock.start : clock.phase === 'after' ? clock.start + 3001 : clock.end;
  const timers = [], subscriptions = [], hooks = [], hookErrors = [];
  let attempts = 0, provided = 0, rejected = 0, dbClosed = false;
  const provide = app.provide, on = app.bus.on, off = app.bus.off, onStop = app.onStop, closeDb = app.db.close;
  app.provide = (name, value) => {
    if (name === 'worldV2') attempts++;
    try {
      const result = provide(name, value);
      if (name === 'worldV2') provided++;
      return result;
    } catch (error) {
      if (name === 'worldV2') rejected++;
      throw error;
    }
  };
  app.bus.on = (key, fn) => {
    const entry = { key, fn, scheduler: fromScheduler(), active: true, dispose: on(key, fn) };
    subscriptions.push(entry);
    return () => { entry.active = false; return entry.dispose(); };
  };
  app.bus.off = (key, fn) => {
    for (const entry of subscriptions) if (entry.key === key && entry.fn === fn) entry.active = false;
    return off(key, fn);
  };
  for (const method of ['every', 'after', 'loop']) {
    const original = app.timers[method];
    app.timers[method] = (...args) => {
      const entry = { method, args: args.filter(v => typeof v !== 'function'), scheduler: fromScheduler(), active: true };
      timers.push(entry);
      if (method === 'after') {
        const fn = args[1];
        args[1] = (...values) => { entry.active = false; return fn(...values); };
      }
      const handle = original(...args);
      return typeof handle === 'function' ? () => { entry.active = false; return handle(); } : handle;
    };
  }
  app.onStop = fn => {
    let done = false;
    const once = async () => {
      if (done) return;
      done = true;
      try { await fn(); } catch (error) { hookErrors.push(error); throw error; }
    };
    hooks.push(once);
    onStop(once);
  };
  app.db.close = async () => { await closeDb(); dbClosed = true; };

  return {
    snapshot() {
      return {
        routes: app.http.routes, adminRoutes: app.admin.routes,
        timers: timers.map(({ method, args }) => [method, ...args]),
        subscriptions: Object.fromEntries([...new Set(subscriptions.map(e => e.key))].sort()
          .map(key => [key, subscriptions.filter(e => e.key === key).length])),
        liveTimers: app.timers.count,
        provideAttempts: attempts, provided, rejected,
        worldRoutes: app.http.routes.filter(route => / \/v1\/world\//.test(route)),
        schedulerTimers: timers.filter(e => e.scheduler).length,
        schedulerSubscriptions: subscriptions.filter(e => e.scheduler).map(e => e.key),
        liveSchedulerTimers: timers.filter(e => e.scheduler && e.active).length,
        liveSchedulerSubscriptions: subscriptions.filter(e => e.scheduler && e.active).length,
      };
    },
    async finishHooks() { for (const hook of hooks.slice().reverse()) { try { await hook(); } catch { /* recorded; continue cleanup */ } } },
    detach() { for (const entry of subscriptions) { entry.dispose(); entry.active = false; } },
    teardown() {
      return {
        timers: app.timers.count,
        busListeners: [...new Set(subscriptions.map(e => e.key))].reduce((n, key) => n + app.bus.listenerCount(key), 0),
        v2Listeners: v2bus.size(), connections: app.ws.connections, dbClosed,
        schedulerTimers: timers.filter(e => e.scheduler && e.active).length,
        schedulerSubscriptions: schedulerEvents.reduce((n, key) => n + subscriptions.filter(e => e.scheduler && e.key === key && e.active).length, 0),
        stopErrors: hookErrors.map(e => e.message),
      };
    },
  };
}

async function listenerClosed(port) {
  if (!port) return true; // Startup rejected before listen.
  return new Promise((resolve, reject) => {
    const socket = connect({ host: '127.0.0.1', port });
    socket.setTimeout(2000, () => { socket.destroy(); reject(new Error('listener close probe timed out')); });
    socket.once('connect', () => { socket.destroy(); resolve(false); });
    socket.once('error', error => { socket.destroy(); error.code === 'ECONNREFUSED' ? resolve(true) : reject(error); });
  });
}

export async function bootWorld({ enabled = true, includeRegistry = true, rejectAfterFeatures = false } = {}) {
  assert.ok(!enabled || includeRegistry, 'enabled integration must keep the entire production FEATURES graph');
  // SPAWN1: street-event membership fixtures exercise the legacy city relocation rule.
  const config = { ...testConfig({ TRANSPORT: 'ws', INVITE_REQUIRED: 'false', QUEST3_ENABLED: 'true', NQYARD_SPAWN_ENABLED: 'false' }), v2: { enabled } };
  const clock = { phase: 'before', start: null, end: null };
  let captured, observed;
  const inspect = { register(app) { captured = app; observed = instrument(app, clock); } };
  // Only the explicitly flag-off reference omits the registry. The enabled
  // path uses every production feature, including all I1 adapters and world.
  const graph = includeRegistry ? FEATURES : FEATURES.filter(([name]) => name !== 'game/v2');
  const features = [['nx11-inspect', inspect], ...graph];
  if (rejectAfterFeatures) features.push(['nx11-reject', { register() { throw new Error('NX11 startup rejection after production FEATURES'); } }]);
  try {
    const app = await startServer({ config, log: nullLogger, ports: { game: 0, admin: 0 }, features });
    if (enabled) await whenI1Ready(app);
    return {
      app, world: app.has('worldV2') ? app.get('worldV2') : undefined, observed, clock,
      graph: features.map(([name]) => name), startup: observed.snapshot(),
      game: `http://127.0.0.1:${app.ports.game}`, ws: `ws://127.0.0.1:${app.ports.game}`,
    };
  } catch (error) {
    // startServer undoes DB/transports/timers on rejection but does not call
    // feature stop hooks. The fixture owns these disposers even without app.stop.
    if (captured) {
      error.nx11Startup = observed.snapshot();
      try { error.nx11Teardown = await stopWorld({ app: captured, observed }); }
      catch (cleanup) { throw new AggregateError([error, cleanup], 'NX11 startup and cleanup failed'); }
    }
    throw error;
  }
}

export async function stopWorld(s, clients = []) {
  const errors = [];
  const attempt = async fn => { try { await fn(); } catch (error) { errors.push(error); } };
  for (const { c } of clients) await attempt(async () => {
    await c.terminate();
    for (const waiter of c.waiters.splice(0)) clearTimeout(waiter.t);
    c.ws.removeAllListeners();
  });
  await attempt(() => s.app.has('worldV2') && s.app.get('worldV2').scheduler.stop());
  if (s.app.stop) await attempt(() => s.app.stop());
  await attempt(() => s.observed.finishHooks());
  s.app.timers.clearAll();
  s.observed.detach();
  await attempt(() => s.app.db.close());
  setBenchesV2(false);
  const result = { ...s.observed.teardown(), listenersClosed: await listenerClosed(s.app.ports.game) && await listenerClosed(s.app.ports.admin),
    clientsClosed: clients.every(({ c }) => c.ws.readyState === 3 && c.ws.eventNames().length === 0) };
  console.log('NX11 teardown:', JSON.stringify(result));
  assert.deepEqual(errors.map(e => e.message), [], 'fixture cleanup errors');
  assert.deepEqual(result.stopErrors, []);
  assert.equal(result.timers, 0);
  assert.equal(result.schedulerTimers, 0);
  assert.equal(result.schedulerSubscriptions, 0);
  assert.equal(result.busListeners, 0);
  assert.equal(result.v2Listeners, 0);
  assert.equal(result.connections, 0);
  assert.equal(result.dbClosed, true);
  assert.equal(result.listenersClosed, true);
  assert.equal(result.clientsClosed, true);
  return result;
}
