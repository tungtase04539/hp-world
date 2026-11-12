import test from 'node:test';
import assert from 'node:assert/strict';
import {FEATURES} from '../src/main.js';
import {bootTestServer} from './helpers/client.mjs';
import {v2bus} from '../src/game/v2/bus.js';

const repRoutes = ['GET /v1/rep/player', 'GET /v1/rep', 'GET /v1/rep/board', 'GET /v1/rep/votes', 'POST /v1/rep/vote'];

async function withFlag(value, run) {
  const saved = process.env.V2_ENABLED;
  if (value === undefined) delete process.env.V2_ENABLED;
  else process.env.V2_ENABLED = value;
  try { await run(); }
  finally {
    if (saved === undefined) delete process.env.V2_ENABLED;
    else process.env.V2_ENABLED = saved;
  }
}

async function boot() {
  const timers = [];
  const inspect = {register(app) {
    const every = app.timers.every;
    app.timers.every = (ms, name, run) => {
      const cancel = every(ms, name, run);
      if (!name.startsWith('v2_rep_')) return cancel;
      const timer = {ms, name, run, cancelled: false, busAliveAtCancel: false};
      timers.push(timer);
      return () => {
        timer.cancelled = true;
        timer.busAliveAtCancel = v2bus.size() > 0;
        cancel();
      };
    };
  }};
  // Keep the production registry and its default discovery directory intact.
  const server = await bootTestServer({TRANSPORT: 'ws'}, {features: [['rep-inspect', inspect], ...FEATURES]});
  return {...server, timers};
}

test('G17aFU flag unset or zero: discovery adds no reputation routes, service or timers', async () => {
  for (const flag of [undefined, '0']) await withFlag(flag, async () => {
    const {app, game, timers} = await boot();
    try {
      assert.equal(app.db.driver, 'pglite');
      assert.equal((await fetch(game + '/v1/rep')).status, 404);
      assert.deepEqual(app.http.routes.filter(route => route.includes('/v1/rep')), []);
      assert.equal(app.has('rep'), false);
      assert.deepEqual(timers, []);
      assert.equal(v2bus.size(), 0);
    } finally { await app.stop('rep-feature-off'); }
    assert.equal(app.timers.count, 0);
  });
});

test('G17aFU flag on: default v2 discovery serves five rep routes and stops both timers', async t => {
  await withFlag('true', async () => {
    const {app, game, timers} = await boot();
    try {
      assert.deepEqual(app.http.routes.filter(route => route.includes('/v1/rep')), repRoutes);
      assert.ok(Object.isFrozen(app.get('rep')));
      assert.deepEqual(timers.map(({ms, name}) => [ms, name]),
        [[600000, 'v2_rep_refresh'], [60000, 'v2_rep_visits']]);
      assert.ok(timers.every(timer => !timer.cancelled));
      for (const route of repRoutes) {
        const [method, path] = route.split(' ');
        const response = await fetch(game + path, {method, ...(method === 'POST'
          ? {headers: {'content-type': 'application/json'}, body: '{}'} : {})});
        assert.equal(response.status, 401, route);
      }
      for (const timer of timers) await timer.run();
    } finally { await app.stop('rep-feature-on'); }
    assert.ok(timers.every(timer => timer.cancelled && timer.busAliveAtCancel));
    assert.equal(app.timers.count, 0);
    assert.equal(v2bus.size(), 0);
    t.diagnostic('five authenticated routes; refresh 600s and visits 60s cancelled before bus release; no live timers after app.stop');
  });
});
