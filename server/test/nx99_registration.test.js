import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FEATURES} from '../src/main.js';
import {register as registry} from '../src/game/v2/registry.js';
import {register as registerTransport} from '../src/game/jobs4/transport.js';
import {i1Server, whenI1Ready} from '../src/game/v2/integration/server.js';
import {bootTestServer, testConfig} from './helpers/client.mjs';

const dir = new URL('../src/game/v2/features/', import.meta.url);
const realKinds = (await Promise.all(fs.readdirSync(dir).filter(name => /^svc_[a-z0-9_]+\.js$/.test(name))
  .map(async name => (await import(new URL(name, dir))).SERVICE_KIND))).filter(Boolean);
const expectedKinds = [...new Set(['eat', 'fleet_rental', 'ride', ...realKinds])].sort();

test('NX99 enabled V2 discovers the normal directory and links real ride before listening', {timeout: 30000}, async t => {
  const providers = [];
  let beforeListen;
  const inspect = {register(app) {
    const provide = app.provide;
    app.provide = (name, service) => {
      if (name === 'v2services') {
        const register = service.registerProvider;
        service = {...service, registerProvider: (kind, provider) => { providers.push(kind); return register(kind, provider); }};
      }
      return provide(name, service);
    };
  }};
  const features = [['nx99_inspect', inspect], ...FEATURES.map(([name, module]) => name === 'game/v2'
    ? [name, {register: async app => {
      // No explicit feature list: exercise production directory discovery.
      await registry(app);
      beforeListen = {linked: i1Server(app).linked, providers: providers.slice().sort()};
    }}] : [name, module])];
  const run = await bootTestServer({}, {features, config: {...testConfig({TRANSPORT: 'ws'}), v2: {enabled: true}}});
  try {
    assert.deepEqual(beforeListen, {linked: true, providers: expectedKinds});
    await whenI1Ready(run.app);
    assert.equal(run.app.has('v2services'), true);
    assert.equal(run.app.has('jobs4Transport'), false);
    assert.equal((await fetch(run.game + '/v1/services')).status, 401);
    t.diagnostic('NX99_DISCOVERY real directory, providers=' + expectedKinds.join(',') + ', linked before listen; no standalone transport registration');
  } finally { await run.app.stop('nx99-discovery'); }
  assert.equal(run.app.timers.count, 0);
});

test('NX99 disabled registry and transport add zero providers, routes, timers or DB calls', async () => {
  const accesses = [];
  const app = new Proxy({config: {v2: {enabled: false}}}, {get(target, key) {
    if (key === 'config') return target.config;
    accesses.push(String(key)); throw Error('disabled app access: ' + String(key));
  }});
  await registry(app);
  await registerTransport(app, {enabled: false});
  assert.deepEqual(accesses, []);
});
