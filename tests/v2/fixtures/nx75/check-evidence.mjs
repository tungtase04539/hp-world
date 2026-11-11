import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {assertTap} from './process.mjs';
export const ENTRIES = [
  {file: 'tests/v2/nx07_migration_scope.test.mjs', key: 'nx07', tests: 3, names: [
    'NX07 migration scope: migration 220 target accepts current catch-up',
    'NX07 migration scope: G9r migration 240 target accepts current catch-up',
    'NX07 migration scope: unrelated forward DDL and fresh-history negative mutations']},
  {file: 'tests/v2/g7_schema.test.mjs', key: 'g7', tests: 2, names: ['G7 schema: public migrations', 'G7 schema: game migrations']},
  {file: 'tests/v2/nx75_migration_fixture_lifetime.test.mjs', key: 'nx75', tests: 6, names: [
    'NX75 lifetime: actual NX07 target cancellation drains startup before the next target',
    'NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts',
    'NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection',
    'NX75 lifetime: cancellation bounds pending acquisition and reclaims a late handle',
    'NX75 lifetime: unsupported supervisor hosts fail explicitly before starting a target',
    'NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal']},
];
export async function checkAttempt(entry, result, nested) {
  assertTap(result, entry);
  assert.deepEqual(result.remaining, []);
  assert.deepEqual(result.cleanupErrors, []);
  assert.equal(result.scratchRemoved, true);
  assert.equal(result.nodeTestContextCleared, true);
  if (entry.key === 'nx07') {
    const read = async label => JSON.parse(await fs.readFile(path.join(nested, label + '.json'), 'utf8'));
    const core = await read('target-220'), fleet = await read('target-240');
    assertTap(core, {tests: 6, names: ['migration 220: public', 'migration 220: game', 'defaults, origins, integer CHECKs, legacy isolation, cascade and RLS']});
    assertTap(fleet, {tests: 3, names: ['G9r migration 240:', 'owned: real runner twice and direct SQL twice', 'catch-up: real runner twice and direct SQL twice']});
    const mutations = await read('mutations');
    assert.deepEqual(mutations.map(row => [row.name, row.outcome]), [
      ['forward-220', 'PASS'], ['forward-240', 'PASS'], ['omit-220', 'DETECTED'], ['omit-240', 'DETECTED'],
      ['weak-220-played-check', 'DETECTED'], ['weak-240-wear-check', 'DETECTED'],
      ['backfill-240-used-empty', 'DETECTED'], ['backfill-240-existing-fuel', 'DETECTED'], ['backfill-240-car-tank', 'DETECTED'],
    ]);
  }
}
export async function checkBatch(dir, {runs = 20, mode} = {}) {
  const batch = JSON.parse(await fs.readFile(path.join(dir, 'batch.json'), 'utf8'));
  assert.equal(batch.complete, true, 'incomplete batch fails');
  assert.equal(batch.mode, mode || batch.mode);
  assert.equal(batch.runs, runs);
  const rows = (await fs.readFile(path.join(dir, 'summary.ndjson'), 'utf8')).trim().split('\n').map(JSON.parse);
  assert.equal(rows.length, runs * ENTRIES.length, 'all attempts required; no retries');
  for (const entry of ENTRIES) {
    const attempts = rows.filter(row => row.entry === entry.key);
    assert.equal(attempts.length, runs);
    assert.deepEqual(attempts.map(row => row.run), Array.from({length: runs}, (_, i) => i + 1));
    for (const row of attempts) {
      assert.equal(row.ok, true, `${entry.key} attempt ${row.run}`);
      const result = JSON.parse(await fs.readFile(path.join(dir, row.directory, 'result.json'), 'utf8'));
      await checkAttempt(entry, result, path.join(dir, row.directory, 'nested'));
      if (batch.mode === 'contended') {
        assert.equal(row.competitors, 1);
        assert.ok(row.readiness.at <= row.competitor.started * 1000);
        assert.ok(row.competitorReady.at < result.ended * 1000, 'competitor must overlap the entry');
        const competitor = JSON.parse(await fs.readFile(path.join(dir, row.directory, 'competitor/process.json'), 'utf8'));
        const closed = JSON.parse(await fs.readFile(path.join(dir, row.directory, 'control/competitor-closed.json'), 'utf8'));
        for (const key of ['code', 'signal', 'stopReason', 'scratchRemoved', 'started', 'ended']) {
          assert.equal(row.competitor[key], competitor[key], `raw competitor ${key}`);
        }
        assert.equal(row.competitor.code, 0);
        assert.equal(row.competitor.signal, null);
        assert.equal(row.competitor.stopReason, null);
        assert.equal(row.competitor.spawnError, null);
        assert.equal(row.competitor.scratchRemoved, true);
        assert.deepEqual(row.competitor.remaining, []);
        assert.deepEqual(row.competitor.cleanupErrors, []);
        assert.ok(closed.at >= result.ended * 1000, 'competitor must stay live until entry teardown');
        assert.ok(closed.at <= competitor.ended * 1000, 'competitor must close before its supervisor settles');
      } else assert.equal(row.competitors, 0);
    }
  }
  return {runs, mode: batch.mode, entries: ENTRIES.length, attempts: rows.length, complete: true};
}
if (process.argv[1] && new URL(import.meta.url).pathname === path.resolve(process.argv[1])) {
  console.log(JSON.stringify(await checkBatch(process.argv[2])));
}
