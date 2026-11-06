import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { portPlugins, portJobContext } from '../../js/shared/v2/jobs/port/index.js';
import { stevedorePlugin } from '../../js/shared/v2/jobs/port/stevedore.js';
import { cranePlugin } from '../../js/shared/v2/jobs/port/crane.js';
import { pilotPlugin } from '../../js/shared/v2/jobs/port/pilot.js';
import { welderPlugin } from '../../js/shared/v2/jobs/port/welder.js';
import { createRecorder, validatePortEvents } from '../../js/shared/v2/jobs/port/common.js';
import { createStevedoreCueProvider } from '../../js/shared/v2/jobs/port/stevedore.js';
import { createJobHost } from '../../js/shared/v2/jobs/host.js';
import { createRunner } from '../../js/jobs4/runner.js';
import { normalizeLog } from '../../js/shared/v2/jobs/score_util.js';
import { createSoloJobs4 } from '../../js/v2/solo/jobs4.js';
import { createMemorySoloStore, loadTables, seededRandom } from './harness.mjs';
import { V2_CLOCK_EPOCH_MS, GAME_DAY_S } from '../../js/shared/v2/clock.js';

const tables = loadTables(), start = Math.ceil(V2_CLOCK_EPOCH_MS + GAME_DAY_S * 1000 / 3);
const input = JSON.parse(fs.readFileSync(new URL('./fixtures/g3h_envelope.json', import.meta.url)));

test('G3h frozen ordinary index injects the four real plugins and table context into real G2', () => {
  assert.ok(Object.isFrozen(portPlugins));
  assert.deepEqual(Object.keys(portPlugins), ['boc_xep', 'lai_cau', 'hoa_tieu', 'tho_han']);
  assert.deepEqual(Object.values(portPlugins), [stevedorePlugin, cranePlugin, pilotPlugin, welderPlugin]);
  assert.equal(Object.hasOwn(portPlugins, 'ca_tau'), false);
  const host = createJobHost({ tables, plugins: portPlugins });
  const ctx = portJobContext(tables, { gameHour: 8 });
  assert.equal(ctx.jobsTable.rows, tables.jobs.rows);
  assert.equal(ctx.jobsTable.validation, tables.jobs.validation);
  assert.equal(ctx.jobsTable.find(row => row.id === 'hoa_tieu'), tables.jobs.rows.find(row => row.id === 'hoa_tieu'));
  for (const jobId of Object.keys(portPlugins)) {
    const offer = host.makeOffer({ jobId, seed: 7, rank: 'hoc_viec', ctx });
    assert.ok(offer.task, JSON.stringify({ jobId, offer }));
    assert.equal(offer.task.jobId, jobId);
  }
});

test('G3h STOP gate: real G2 solo runner must preserve the complete recorded envelope through normalizeLog', async () => {
  const store = createMemorySoloStore(); let now = start;
  const ctx = portJobContext(tables, { canPlay: true, age: '18+', playedMinutesToday: 0, accountCreatedAt: start - 96 * 3600000 });
  const service = createSoloJobs4({ store, tables, plugins: portPlugins, now: () => now, rng: seededRandom(17) });
  const offer = service.offers('solo', ctx).find(row => row.jobId === 'boc_xep');
  assert.equal(offer.available, true);
  const recorder = createRecorder({ task: offer.task, cueProvider: createStevedoreCueProvider(offer.task) });
  for (const raw of input.raw) assert.equal(recorder.record(raw).ok, true);
  const recorded = recorder.snapshot().events;
  assert.equal(validatePortEvents(recorded, offer.task, { cueProvider: createStevedoreCueProvider(offer.task) }).valid, true);
  assert.deepEqual(normalizeLog(recorded), recorded, 'real normalization accepts and retains fractional milliseconds');
  let submitted;
  const host = createJobHost({ tables, plugins: portPlugins });
  const runner = createRunner({ host, clock: () => now, transport: {
    accept: body => service.accept('solo', body, ctx),
    finish: body => { submitted = structuredClone(body); return service.finish('solo', body, ctx); },
  } });
  try {
    await runner.start(offer);
    for (const event of recorded) { now = start + event.atMs; assert.equal(runner.record(event), true); }
    now = start + offer.task.durationMs;
    const result = await runner.finish();
    assert.equal(result.finished, true);
    assert.deepEqual(Object.keys(submitted), ['taskId', 'reqId', 'events']);
    assert.deepEqual(submitted.events, recorded,
      'STOP: js/jobs4/runner.js floors atMs; APPROACH_G3 §8.3 requires reporting a lossy envelope');
  } finally { runner.dispose(); }
});
