import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

// Exercise the actual policy assertions against the pruned production ratchet.
// Replaying this file alone on CIFIX60's pinned base exposes all four failures.
const run = promisify(execFile);
const cwd = fileURLToPath(new URL('../', import.meta.url));
for (const [owner, file, name] of [
  ['NX170', 'nx170_actor_gate.test.js', '^NX170 census'],
  ['NX196', 'nx196_platform_gate.test.js', '^NX196 census'],
  ['NX197', 'nx197_social_gate.test.js', '^NX197 census'],
  ['NX203', 'nx203_safety_routes.test.js', '^NX203 exact 40-row policy'],
]) {
  test(`CIFIX60 ${owner} policy remains executable after allowance pruning`, { timeout: 360000 }, async () => {
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const { stdout, stderr } = await run(process.execPath, [
      '--test', '--test-concurrency=1', '--test-reporter=tap', `--test-name-pattern=${name}`, `test/${file}`,
    ], { cwd, env, timeout: 330000, maxBuffer: 4 * 1024 * 1024 });
    assert.match(stdout, /^# pass 1$/m, stdout + stderr);
    assert.match(stdout, /^# fail 0$/m, stdout + stderr);
    assert.match(stdout, /^# skipped 0$/m, stdout + stderr);
  });
}
