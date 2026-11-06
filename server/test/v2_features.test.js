import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {startServer, FEATURES} from '../src/main.js';
import {testConfig} from './helpers/client.mjs';
import {nullLogger} from '../src/log.js';
import * as v2registry from '../src/game/v2/registry.js';
import {v2bus} from '../src/game/v2/bus.js';

async function temporaryProbe(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-g0c-server-'));
  fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}');
  fs.writeFileSync(path.join(dir, 'probe.js'), `
export function register(app, ctx) {
  app.http.get('/v1/g0c_probe', (req, res) => res.json({ok: true}));
  const off = app.timers.every(60000, 'g0c_probe', () => {});
  app.onStop(off);
  const offBus = ctx.bus.on('v2.till.filled', () => {});
  app.onStop(offBus);
}
`);
  try { return await run(dir); }
  finally { fs.rmSync(dir, {recursive: true, force: true}); }
}

async function boot({enabled, omit = false, featuresDir, explicitEmpty = false} = {}) {
  const config = {...testConfig({TRANSPORT: 'ws'}), ...(enabled === undefined ? {} : {v2: {enabled}})};
  const observed = {probeTimers: []};
  const inspect = {register(app) {
    const every = app.timers.every;
    app.timers.every = (...args) => {
      const cancel = every(...args);
      if (args[1] !== 'g0c_probe') return cancel;
      const timer = {cancelled: false, busAliveAtCancel: false};
      observed.probeTimers.push(timer);
      return () => { timer.cancelled = true; timer.busAliveAtCancel = v2bus.size() > 0; cancel(); };
    };
  }};
  const rows = FEATURES.filter(([name]) => !omit || name !== 'game/v2').map(([name, mod]) => {
    if (name !== 'game/v2' || featuresDir === undefined && !explicitEmpty) return [name, mod];
    return ['game/v2', {register: app => v2registry.register(app,
      explicitEmpty ? {features: []} : {featuresDir})}];
  });
  const app = await startServer({config, log: nullLogger, ports: {game: 0, admin: 0},
    features: [['g0c-inspect', inspect], ...rows]});
  // Settle existing startup after(0) callbacks before comparing live timers.
  await new Promise(resolve => setTimeout(resolve, 0));
  return {app, observed, snapshot: () => structuredClone({routes: app.http.routes,
    adminRoutes: app.admin.routes, timerCount: app.timers.count})};
}
const probe = app => fetch(`http://127.0.0.1:${app.ports.game}/v1/g0c_probe`);

test('G0c flag off leaves probe absent and full server snapshots equal (unset and 0)', async t => {
  const saved = process.env.V2_ENABLED;
  try {
    await temporaryProbe(async dir => {
      for (const value of [undefined, '0']) {
        if (value === undefined) delete process.env.V2_ENABLED;
        else process.env.V2_ENABLED = value;
        let baseline;
        const omitted = await boot({omit: true});
        try { baseline = omitted.snapshot(); }
        finally { await omitted.app.stop('g0c-baseline'); }
        const run = await boot({featuresDir: dir});
        try {
          assert.equal((await probe(run.app)).status, 404);
          assert.deepEqual(run.snapshot(), baseline);
          assert.deepEqual(run.observed.probeTimers, []);
          t.diagnostic(`flag-off ${value ?? 'unset'}: snapshots deepEqual; routes=${baseline.routes.length}, adminRoutes=${baseline.adminRoutes.length}, timerCount=${baseline.timerCount}; probe=404`);
        } finally { await run.app.stop('g0c-off'); }
        assert.equal(v2bus.size(), 0);
      }
    });
  } finally {
    if (saved === undefined) delete process.env.V2_ENABLED;
    else process.env.V2_ENABLED = saved;
  }
});

test('G0c flag on installs probe route and one timer, then cancels it before releasing bus', async t => {
  await temporaryProbe(async dir => {
    let baseline;
    const empty = await boot({enabled: true, explicitEmpty: true});
    try { baseline = empty.snapshot(); }
    finally { await empty.app.stop('g0c-empty'); }
    const run = await boot({enabled: true, featuresDir: dir});
    const snapshot = run.snapshot();
    try {
      const response = await probe(run.app);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {ok: true});
      assert.equal(snapshot.timerCount, baseline.timerCount + 1);
      assert.equal(run.observed.probeTimers.length, 1);
      assert.equal(run.observed.probeTimers[0].cancelled, false);
      t.diagnostic(`flag-on: probe=200 {ok:true}; timerCount=${snapshot.timerCount} = baseline ${baseline.timerCount} + 1`);
    } finally { await run.app.stop('g0c-on'); }
    assert.deepEqual(run.observed.probeTimers, [{cancelled: true, busAliveAtCancel: true}]);
    assert.equal(run.app.timers.count, 0);
    assert.equal(v2bus.size(), 0);
    t.diagnostic('after stop: probe timer cancelled while bus alive; timerCount=0; v2bus.size()=0');
  });
});

test('G0c shipped feature discovery matches the explicit shipped list and empty hook stays inert', async t => {
  const dir = new URL('../src/game/v2/features/', import.meta.url);
  const files = fs.readdirSync(dir, {withFileTypes: true})
    .filter(entry => entry.isFile() && v2registry.V2_FEATURE_FILE.test(entry.name))
    .map(entry => entry.name).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  const features = await Promise.all(files.map(async file =>
    [file.slice(0, -3), await import(new URL(file, dir).href)]));
  async function bootExplicit(features) {
    const rows = FEATURES.map(([name, mod]) => name !== 'game/v2' ? [name, mod]
      : [name, {register: app => v2registry.register(app, {features})}]);
    const app = await startServer({config: {...testConfig({TRANSPORT: 'ws'}), v2: {enabled: true}},
      log: nullLogger, ports: {game: 0, admin: 0}, features: rows});
    // Settle existing startup after(0) callbacks before comparing live timers.
    await new Promise(resolve => setTimeout(resolve, 0));
    return {app, snapshot: () => structuredClone({routes: app.http.routes,
      adminRoutes: app.admin.routes, timerCount: app.timers.count})};
  }
  let baseline;
  const explicit = await bootExplicit(features);
  try { baseline = explicit.snapshot(); }
  finally { await explicit.app.stop('g0c-explicit-directory'); }
  assert.equal(v2bus.size(), 0);
  const real = await boot({enabled: true});
  try {
    assert.deepEqual(real.snapshot(), baseline, `discovery vs explicit shipped files:[${files.join(',')}]`);
    t.diagnostic(`shipped directory vs explicit features:[${features.map(([name]) => name).join(',')}]: snapshots deepEqual; routes=${baseline.routes.length}, adminRoutes=${baseline.adminRoutes.length}, timerCount=${baseline.timerCount}`);
  } finally { await real.app.stop('g0c-real-directory'); }
  assert.equal(v2bus.size(), 0);
  const explicitEmpty = await bootExplicit([]);
  try { baseline = explicitEmpty.snapshot(); }
  finally { await explicitEmpty.app.stop('g0c-explicit-empty'); }
  assert.equal(v2bus.size(), 0);
  const empty = await boot({enabled: true, explicitEmpty: true});
  try {
    assert.deepEqual(empty.snapshot(), baseline);
    assert.equal((await probe(empty.app)).status, 404);
    t.diagnostic(`empty hook vs features:[]: snapshots deepEqual; routes=${baseline.routes.length}, adminRoutes=${baseline.adminRoutes.length}, timerCount=${baseline.timerCount}; probe=404`);
  } finally { await empty.app.stop('g0c-empty-directory'); }
  assert.equal(v2bus.size(), 0);
});
