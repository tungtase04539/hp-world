import test from 'node:test';
import assert from 'node:assert/strict';
import {bootTestServer, testConfig} from './helpers/client.mjs';
import {register as registry} from '../src/game/v2/registry.js';
import {register as registerTransport} from '../src/game/jobs4/transport.js';
import {i1Server, I1_FEATURES, whenI1Ready} from '../src/game/v2/integration/server.js';

test('NX99 normal enabled directory discovery links the real service before listen without registration waiting for readiness', {timeout: 60000}, async () => {
  // Default FEATURES and the production feature directory: no feature override.
  const run = await bootTestServer({}, {config: {...testConfig({TRANSPORT: 'ws'}), v2: {enabled: true}}});
  try {
    assert.equal(i1Server(run.app).linked, true);
    await whenI1Ready(run.app); // Only after normal registration/boot completed.
    for (const row of I1_FEATURES) for (const name of row.provides) assert.equal(run.app.has(name), true, name);
    assert.equal(run.app.has('v2services'), true);
    assert.equal(run.app.has('jobs4Transport'), false, 'standalone transport registrar stays out of startup');
    assert.equal((await fetch(run.game + '/v1/services')).status, 401);
  } finally { await run.app.stop('nx99-discovery'); }
  assert.equal(run.app.timers.count, 0);
});

test('NX99 disabled registry/transport touch no providers, routes, timers or database ports', async () => {
  let configReads = 0;
  const app = new Proxy({}, {get(_target, key) {
    if (key === 'config') { configReads++; return {v2: {enabled: false}}; }
    throw Error('disabled port access: ' + String(key));
  }});
  await registry(app);
  assert.equal(configReads, 1);
  await registerTransport(app, {enabled: false});
  assert.equal(configReads, 1);
});
