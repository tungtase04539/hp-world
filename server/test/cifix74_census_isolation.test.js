import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
const root = new URL('../../', import.meta.url);

test('CIFIX74 setup cleanup ignores and preserves another census scratch directory', { timeout: 60000 }, async () => {
  const scratch = await fs.mkdtemp(path.join(os.tmpdir(), 'cifix74-census-'));
  try {
    // Run unchanged sources with private fixture JSON. The deliberate sibling
    // must never pollute fixtures observed by another concurrently running test.
    for (const name of [
      'server/package.json', 'server/scripts/route_census.mjs', 'server/test/nx102_route_census.test.js',
      'server/test/fixtures/nx102/routes.json', 'server/test/fixtures/nx102/adapters.json', 'server/test/fixtures/nx102/gaps.json',
    ]) {
      const destination = path.join(scratch, name);
      await fs.mkdir(path.dirname(destination), { recursive: true });
      await fs.copyFile(new URL(name, root), destination);
    }
    for (const name of ['server/src', 'server/node_modules', 'server/test/helpers', 'js', 'content']) {
      await fs.symlink(fileURLToPath(new URL(name, root)), path.join(scratch, name), 'junction');
    }
    const cwd = path.join(scratch, 'server');
    const fixtures = path.join(cwd, 'test/fixtures/nx102');
    const evidenceRoot = path.join(scratch, 'evidence');
    await fs.mkdir(evidenceRoot);
    const sibling = await fs.mkdtemp(path.join(fixtures, 'tmp-cifix74-'));
    const marker = path.join(sibling, 'owner.txt');
    const owner = 'CIFIX74 sibling census is still using this directory\n';
    await fs.writeFile(marker, owner);
    const env = { ...process.env, NX102_EVIDENCE_DIR: evidenceRoot };
    delete env.NODE_TEST_CONTEXT;
    const { stdout, stderr } = await run(process.execPath, [
      '--test', '--test-concurrency=1', '--test-reporter=tap',
      '--test-name-pattern=^setup failure closes discovered feature resources and removes owned data$',
      'test/nx102_route_census.test.js',
    ], { cwd, env, timeout: 45000, maxBuffer: 1024 * 1024 });
    assert.match(stdout, /^# tests 1$/m, stdout + stderr);
    assert.match(stdout, /^# pass 1$/m, stdout + stderr);
    assert.match(stdout, /^# fail 0$/m, stdout + stderr);
    assert.match(stdout, /^# skipped 0$/m, stdout + stderr);
    assert.equal(await fs.readFile(marker, 'utf8'), owner, 'cleanup must preserve the live sibling');
    assert.deepEqual(await fs.readdir(sibling), ['owner.txt']);
    assert.deepEqual(await fs.readdir(evidenceRoot), ['boot-setup-failure.json'], 'owned census scratch must be removed');
    const result = JSON.parse(await fs.readFile(path.join(evidenceRoot, 'boot-setup-failure.json'), 'utf8'));
    assert.equal(result.ok, false);
    assert.deepEqual(result.errors.map(row => [row.code, row.detail]), [['boot_or_harness_failure', 'injected_setup_failure']]);
    assert.deepEqual(result.newGaps, []);
  } finally {
    await fs.rm(scratch, { recursive: true, force: true });
  }
});
