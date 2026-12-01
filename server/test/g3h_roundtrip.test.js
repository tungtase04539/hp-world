import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createJobs4 } from '../src/game/jobs4/index.js';
import { portPlugins, portJobContext } from '../../js/shared/v2/jobs/port/index.js';
import { createJobHost } from '../../js/shared/v2/jobs/host.js';
import { normalizeLog } from '../../js/shared/v2/jobs/score_util.js';
import { createRunner } from '../../js/jobs4/runner.js';
import { createRecorder, validatePortEvents } from '../../js/shared/v2/jobs/port/common.js';
import { loadTables } from '../../tests/v2/harness.mjs';
import { V2_CLOCK_EPOCH_MS, GAME_DAY_S } from '../../js/shared/v2/clock.js';

const tables = loadTables(); let db;
before(async () => { db = await createDb({ driver: 'pglite', pgliteDir: 'memory' }); await migrate(db); });
after(async () => { await db?.close(); });

test('G3h STOP gate: real G2 online PGlite offers/accept/finish preserve a G3 recorded envelope', async () => {
  let now = Math.ceil(V2_CLOCK_EPOCH_MS + GAME_DAY_S * 1000 / 3);
  const start = now, account = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  const ctx = portJobContext(tables, { canPlay: true, age: '18+', dailyLimitReached: false,
    accountCreatedAt: start - 96 * 3600000, jobIdleMs: 0, playedMinutesToday: 0 });
  const service = createJobs4({ db, tables, plugins: portPlugins, now: () => now, playtime: { usedTodayS: () => 0 } });
  const offer = (await service.offers(account, ctx)).find(row => row.jobId === 'boc_xep');
  assert.equal(offer.available, true);
  const raw = JSON.parse(fs.readFileSync(new URL('../../tests/v2/fixtures/g3h_envelope.json', import.meta.url))).raw;
  // This diagnostic uses only the initial lift cue at 0 in the authority's task.
  // It does not complete a shift or stand in for the full real-mount/pay gate.
  const recorder = createRecorder({ task: offer.task });
  for (const event of raw) assert.equal(recorder.record(event).ok, true);
  const recorded = recorder.snapshot().events;
  assert.equal(validatePortEvents(recorded, offer.task).valid, true);
  assert.deepEqual(normalizeLog(recorded), recorded);
  let submitted;
  const runner = createRunner({ host: createJobHost({ tables, plugins: portPlugins }), clock: () => now, transport: {
    accept: body => service.accept(account, body, ctx),
    finish: body => { submitted = structuredClone(body); return service.finish(account, body, ctx); },
  } });
  try {
    await runner.start(offer);
    for (const event of recorded) { now = start + event.atMs; assert.equal(runner.record(event), true); }
    now = start + offer.task.durationMs;
    const result = await runner.finish();
    assert.equal(result.finished, true);
    assert.equal(result.valid, false, 'a diagnostic press/release is incomplete');
    assert.equal((await db.one('SELECT status FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2', [account, offer.taskId])).status, 'done');
    assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1', [account])).n, 0,
      'incomplete diagnostic controls must never earn money');
    assert.equal((await db.one('SELECT xp FROM v2_job_xp WHERE account_id=$1 AND job_id=$2', [account, 'boc_xep'])).xp, 0);
    assert.deepEqual(normalizeLog(submitted.events), submitted.events);
    assert.deepEqual(submitted.events, recorded,
      'STOP: real G2 runner loses fractional atMs before the real online authority; no mock substitution');
  } finally { runner.dispose(); }
});
