// Runs the real NX162 consumer, including its import and scratch cleanup.
// The injected audit child exits before measuring; only diagnostics are tested.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const exec = promisify(execFile);
test('NX191 NX162 assertion retains actual child stdout, stderr and numeric exit', {timeout: 15000}, async t => {
  const owned = await fs.mkdtemp(path.join(process.env.NX191_OUT || os.tmpdir(), 'nx191-diagnostic-'));
  let result;
  try {
    const env = {...process.env, NX191_SCHEDULE: 'audit-failure', NX162_EVIDENCE_ROOT: owned};
    for (const key of ['NODE_TEST_CONTEXT', 'NODE_UNIQUE_ID', 'NODE_CHANNEL_FD', 'NODE_CHANNEL_SERIALIZATION_MODE']) delete env[key];
    try {
      await exec(process.execPath, ['--import', fileURLToPath(new URL('./nx191_instrument.mjs', import.meta.url)),
        '--test', '--test-reporter=tap', '--test-concurrency=1', '--test-name-pattern', '^NX162 audit contract',
        'tests/v2/nx162_boundary_audit.test.mjs'], {
        cwd: root, timeout: 10000, killSignal: 'SIGKILL', maxBuffer: 1024 * 1024,
        env,
      });
      assert.fail('injected child failure must fail the real audit test');
    } catch (error) { result = error; }
    t.diagnostic(result.stdout);
    assert.equal(result.code, 1, result.message);
    const match = result.stdout.match(/NX162 child failure (\{[^\n]+\})/);
    assert.ok(match, 'the assertion must retain the child status/output object');
    // TAP quotes an error string and escapes its existing backslashes again.
    // Check the actual JSON fields, allowing that reporter escape level.
    assert.match(match[1], /"exitCode":7,/);
    assert.match(match[1], /"stdout":"NX191 stdout\\+n"/);
    assert.match(match[1], /"stderr":"NX191 stderr\\+n"/);
    assert.match(match[1], /"signal":null,/);
    assert.deepEqual(await fs.readdir(owned), [], 'failed audit child scratch is removed after its exit');
  } finally { await fs.rm(owned, {recursive: true, force: true}); }
});
