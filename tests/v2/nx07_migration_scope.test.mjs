import './fixtures/nx07/wasm.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {runTarget} from './fixtures/nx75/lifetime.mjs';
import {withFixture} from './fixtures/nx75/lifetime.mjs';
import {loadTables} from './harness.mjs';
import {loadFleetTables} from '../../server/src/game/fleet.js';
import {runMutations} from './fixtures/nx07/mutations.mjs';

// This entry point first executes the existing tests unchanged. Its red verdict
// must come from their real assertions, rather than absent future helpers.
test('NX07 migration scope: migration 220 target accepts current catch-up', {timeout: 80000}, async t => {
  const result = await runTarget({file: 'tests/v2/migration_220.test.mjs', label: 'target-220', signal: t.signal, context: t});
  assert.equal(result.code, 0, `migration 220 target failed\n${result.stdout}\n${result.stderr}`);
});

test('NX07 migration scope: G9r migration 240 target accepts current catch-up', {timeout: 80000}, async t => {
  const result = await runTarget({file: 'server/test/fleet_running.test.js', pattern: '^G9r migration 240', label: 'target-240', signal: t.signal, context: t});
  assert.equal(result.code, 0, `G9r migration 240 target failed\n${result.stdout}\n${result.stderr}`);
});

test('NX07 migration scope: unrelated forward DDL and fresh-history negative mutations', {timeout: 115000}, async t => {
  const results = await withFixture(t, () => runMutations({origins: loadTables().economy.origins, tables: loadFleetTables(), diagnostic: line => t.diagnostic(line)}));
  assert.equal(results.filter(row => row.outcome === 'PASS').length, 2);
  assert.equal(results.filter(row => row.outcome === 'DETECTED').length, 7);
});
