import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { selectBash } from './fixtures/nx85/shell_fixture.mjs';
import { originals, repo, runTestFile } from './fixtures/nx85/consumer.mjs';

const installed = selectBash({ override: '' }).bash;
const modes = ['missing-default', 'valid-override', 'missing-override', 'non-bash', 'old-bash', 'no-bash'];

for (const mode of modes) for (const original of originals) {
  test(`NX85 ${mode}: ${original.file}`, async t => {
    const result = await runTestFile({ file: original.file, bash: installed, mode });
    t.diagnostic(`NX85_CHILD ${JSON.stringify(result)}`);
    assert.equal(result.timedOut, false, 'consumer must finish within its deadline');
    assert.equal(result.aborted, false);
    assert.equal(result.spawnError, undefined);
    assert.equal(result.signal, null);
    assert.equal(result.cleanup.rootRemoved, true);
    assert.equal(result.cleanup.handlesClosed, true);
    assert.deepEqual(result.cleanup.remainingBeforeKill, []);
    assert.deepEqual(result.cleanup.remainingAfterKill, []);
    assert.equal(fs.existsSync(result.root), false);
    assert.deepEqual(result.tap.names, original.names, 'every original test must execute');
    const counts = result.tap.counts;
    assert.equal(counts.tests, original.names.length);
    assert.equal(counts.skipped, 0); assert.equal(counts.todo, 0); assert.equal(counts.cancelled, 0);
    if (mode === 'no-bash') {
      assert.notEqual(result.code, 0, 'consumer refusal must propagate');
      assert.equal(counts.fail, 1); assert.equal(counts.pass, original.names.length - 1);
      assert.match(result.stdout, /NX85: no Bash >=4 available/);
      const refusal = result.tap.diagnostics.find(d => d.kind === 'NX85_DISCOVERY')?.value;
      assert.equal(refusal?.refused, true);
      assert.deepEqual(refusal.attempts.map(a => a.reason), ['not executable Bash', 'Bash version below 4', 'absent']);
      assert.equal(result.tap.diagnostics.some(d => d.kind === 'NX85_FIXTURE'), false);
      return;
    }
    assert.equal(result.code, 0, `complete original consumer failed:\n${result.stdout}\n${result.stderr}`);
    assert.equal(counts.pass, original.names.length); assert.equal(counts.fail, 0);
    const fixture = result.tap.diagnostics.find(d => d.kind === 'NX85_FIXTURE')?.value;
    assert.ok(fixture, 'the real consumer must use the fixture');
    assert.equal(fixture.roundTrip, true);
    assert.equal(fixture.settings.HPW_ENV_SH, path.join(repo, 'phaseD/env.sh'));
    assert.equal(fixture.settings.HPW_KIT, path.join(repo, 'mac-kit'));
    assert.ok(Number(fixture.version.split('.')[0]) >= 4);
    assert.equal(fs.realpathSync(fixture.bash), fs.realpathSync(installed));
    for (const [key, value] of Object.entries(fixture.settings)) {
      if (['HPW_BASH', 'HPW_ENV_SH', 'HPW_KIT'].includes(key)) continue;
      assert.ok(value.startsWith(`${fixture.root}/`) || value === fixture.root, `${key} must stay in the owned test root`);
      assert.ok(fixture.root.startsWith(`${result.root}${path.sep}`), 'inner root must stay in the child root');
    }
    assert.equal(fixture.attempts.at(-1).reason, 'selected');
    if (mode === 'valid-override') assert.equal(fixture.attempts.length, 1, 'explicit override must win');
    if (mode.startsWith('missing-')) assert.equal(fixture.attempts[0].reason, 'absent');
    if (mode === 'non-bash') assert.equal(fixture.attempts[0].reason, 'not executable Bash');
    if (mode === 'old-bash') assert.equal(fixture.attempts[0].reason, 'Bash version below 4');
    const outcome = result.tap.diagnostics.find(d => d.kind === 'NX85_OUTCOME')?.value;
    assert.equal(outcome?.checked, true, 'all original behavior assertions must be reached');
  });
}
