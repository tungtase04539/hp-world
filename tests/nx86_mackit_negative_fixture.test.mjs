import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {runChild, original, assertClean} from './fixtures/nx86/harness.mjs';
import {verifyPool} from './fixtures/nx86/pool.mjs';

const inventory = JSON.parse(fs.readFileSync(new URL('./fixtures/nx86/inventory.json', import.meta.url), 'utf8'));
test('NX86 actual original consumer passes inside a three-slot outer environment', async t => {
  const result = await runChild(original, {slots:'3', label:'consumer-three'});
  t.diagnostic('NX86_CONSUMER ' + Buffer.from(JSON.stringify(result)).toString('base64'));
  assert.equal(result.exit, 0, `Actual consumer failures: ${result.tap.failures.join('; ')}\n${result.stdout}\n${result.stderr}`);
  assert.equal(result.signal, null);
  assert.deepEqual(result.tap.names, [...inventory.names, ...inventory.addedNames]);
  assert.equal(result.tap.tests, inventory.names.length + inventory.addedNames.length);
  assert.equal(result.tap.pass, result.tap.tests);
  assert.equal(result.tap.fail, 0);
  assert.equal(result.tap.skipped, 0);
  assert.equal(result.tap.todo, 0);
  assert.ok(result.observations.some(o => o.roots.length), 'The original file must actually run');
  assertClean(result);
});
for (const slots of [1, 3]) {
  test(`NX86 explicit ${slots}-slot pool preserves owners and restores its outer environment`, async t => {
    const result = await verifyPool(slots);
    t.diagnostic('NX86_POOL ' + JSON.stringify(result));
    assert.equal(result.environmentRestored, true);
    assert.equal(result.saturatedRejected, true);
    assert.equal(result.ownersUnchanged, true);
    assert.equal(result.scratchRemoved, true);
    assert.equal(result.releaseHandlesRemaining, 0);
  });
}
for (const mode of ['failure', 'abort', 'deadline']) {
  test(`NX86 supervisor reaps detached descendants and removes owned fixtures on ${mode}`, async t => {
    const result = await runChild('tests/fixtures/nx86/lifecycle.mjs', {mode, slots:'1', deadlineMs:mode === 'deadline' ? 500 : 10000, label:mode});
    t.diagnostic('NX86_LIFECYCLE ' + Buffer.from(JSON.stringify(result)).toString('base64'));
    const ready = JSON.parse(result.stdout.trim());
    assert.equal(ready.ready, true);
    assert.ok(result.resources.processes.some(p => p.pid === ready.descendant));
    assert.equal(result.stopReason, mode === 'failure' ? null : mode);
    assert.equal(result.exit, mode === 'failure' ? 7 : null);
    assert.equal(result.signal, mode === 'failure' ? null : 'SIGKILL');
    assert.deepEqual(result.cleanup.remainingProcesses, []);
    assert.ok(result.cleanup.reaped.some(p => p.pid === ready.descendant));
    assert.ok(result.cleanup.remainingFixtureFiles.some(p => pathEnds(p, 'owner.json')));
    assert.ok(result.cleanup.remainingFixtureFiles.some(p => pathEnds(p, '.git')));
    assert.equal(result.cleanup.scratchRemoved, true);
  });
}
function pathEnds(file, name) { return file.replaceAll('\\', '/').endsWith('/' + name); }
