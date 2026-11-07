import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {loadTables} from './harness.mjs';
import {trustedContext} from '../../js/shared/v2/jobs/host.js';
import {jobWeather} from '../../js/shared/v2/jobs/weather_ctx.js';

// Imports stay inside tests so BASE fails with a named, reviewable assertion.
const path = '../../js/shared/v2/jobs/transport/index.js';
const detail = loadTables(undefined, ['jobs_transport']).jobs_transport;
const tables = loadTables();
test('G5gcFU G1 exports four frozen REAL plugins with trusted validation and required passenger accept', async () => {
  const {createTransportPlugins} = await import(path);
  const plugins = createTransportPlugins(detail, {jobs: tables.jobs, potholeRadiusM: .6, loadingDurationS: 8});
  assert.deepEqual(plugins.map(p => p.id), ['xe_om', 'giao_hang', 'taxi', 'xe_tai']);
  assert.ok(Object.isFrozen(plugins));
  for (const p of plugins) {
    assert.equal(p.group, 'transport'); assert.ok(Object.isFrozen(p));
    assert.equal(typeof p.validate, 'function');
    if (['taxi','xe_om'].includes(p.id)) assert.equal(p.acceptPolicy, 'required');
    assert.equal(p.score.length, 2);
  }
});
test('G5gcFU A5(iv) trusted projection preserves rain without inventing kind', () => {
  const W = jobWeather({kind: 'showers'});
  assert.deepEqual(trustedContext({weather: W}).weather, {rain: true});
  assert.deepEqual(jobWeather({rain: true}), {kind: null, rain: false, key: null});
});
test('G5gcFU flag off: boot, vehicles, wire and ride sources never reference the transport modules', () => {
  const re = new RegExp(['jobs4/transport','jobs/transport','solo/transport','createTransportServer','createSoloTransportJobs4','createTransportPlugins'].join('|'));
  for (const p of ['js/main.js','server/src/main.js','js/vehicles.js','js/ride.js','js/shared/constants.js','js/net/net.js','js/shared/protocol.js','js/shared/codec.js'])
    assert.doesNotMatch(fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8'), re, p);
});
test('G5gcFU flag off leaves boot, vehicles, wire and ride source identical to dispatch (when G5G_BASE is supplied)', t => {
  const base = process.env.G5G_BASE ?? '/work/base';
  if (!fs.existsSync(base + '/js/main.js')) return t.skip('ENV: supply G5G_BASE dispatch checkout for source parity');
  for (const p of ['js/main.js','server/src/main.js','js/vehicles.js','js/ride.js','js/shared/constants.js','js/net/net.js','js/shared/protocol.js','js/shared/codec.js']) {
    assert.equal(fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8'), fs.readFileSync(base + '/' + p, 'utf8'), p);
  }
});
