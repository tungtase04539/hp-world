import test from 'node:test';
import assert from 'node:assert/strict';
import { createProcessAdapter } from '../../tools/ai/oa_codex_retry.mjs';

test('Mac admission queries the portable process helper within its remaining deadline', { skip: process.platform !== 'darwin' }, async () => {
  const calls = [];
  const adapter = createProcessAdapter({
    platform: 'darwin', execPath: process.execPath,
    spawn() { assert.fail('admission must not dispatch a job'); },
    execFile(file, args, options, callback) {
      calls.push({ file, args, options });
      queueMicrotask(() => callback(null, '3\n'));
      return { stdout: { destroy() {} }, stderr: { destroy() {} }, unref() {} };
    },
    kill() { assert.fail('admission must not kill a process'); },
    now: () => 0, setTimer: setTimeout, clearTimer: clearTimeout,
  });
  assert.equal(await adapter.queryRunning({ timeoutMs: 1000, remainingMs: () => 75 }), '3\n');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].file, process.execPath);
  assert.match(calls[0].args[0], /phaseD\/sys\.mjs$/);
  assert.deepEqual(calls[0].args.slice(1), ['count', '--type', 'node', '--match', 'oa_codex\\.mjs']);
  assert.equal(calls[0].options.timeout, 75);
});
