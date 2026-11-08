import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const records = (output, label) => output.split('\n')
  .filter(line => line.startsWith(`# ${label}: `))
  .map(line => JSON.parse(line.slice(label.length + 4)));

test('NX11 nx11_world_provider: production HTTP boots once, rejects a real duplicate and tears down', { timeout: 165000 }, t => {
  // An inherited NODE_TEST_CONTEXT can make a nested runner report exit 0
  // despite failing cases. This must be a standalone, bounded test runner.
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const child = spawnSync(process.execPath, [
    '--test', '--test-concurrency=1', '--test-reporter=tap',
    'server/test/world_v2_http.test.js',
  ], { cwd: root, env, encoding: 'utf8', timeout: 125000, killSignal: 'SIGKILL', maxBuffer: 8 * 1024 * 1024 });
  const output = child.stdout + child.stderr;
  t.diagnostic(output);
  console.log('NX11 child verdict:', JSON.stringify({
    status: child.status, signal: child.signal, error: child.error?.code ?? null,
    tests: Number(/^# tests (\d+)$/m.exec(output)?.[1] ?? 0),
  }));
  assert.ifError(child.error);
  assert.equal(child.signal, null, 'HTTP child must exit through its own teardown');
  assert.equal(child.status, 0, output);
  assert.ok(Number(/^# tests (\d+)$/m.exec(output)?.[1]) >= 2, 'HTTP cases must actually execute');
  for (const kind of ['fail', 'cancelled', 'skipped', 'todo']) {
    assert.match(output, new RegExp(`^# ${kind} 0$`, 'm'));
  }
  assert.match(output, /^ok \d+ - G15b live flag off:/m);
  assert.match(output, /^ok \d+ - G15b REAL HTTP/m);

  const [provider] = records(output, 'NX11 production provider');
  assert.ok(provider, 'production startup and duplicate rejection must be observed');
  assert.equal(provider.startup.provideAttempts, 1);
  assert.equal(provider.startup.provided, 1);
  assert.equal(provider.startup.worldRoutes.length, 2);
  assert.equal(provider.startup.schedulerTimers, 1);
  assert.equal(provider.duplicate.provideAttempts, 2);
  assert.equal(provider.duplicate.provided, 1);
  assert.equal(provider.duplicate.rejected, 1);
  assert.equal(provider.duplicate.sameService, true);
  assert.equal(provider.duplicate.httpStatus, 200);

  const teardown = records(output, 'NX11 teardown');
  assert.ok(teardown.length >= 3, 'both off fixtures and production on must close');
  for (const result of teardown) {
    assert.equal(result.timers, 0);
    assert.equal(result.busListeners, 0);
    assert.equal(result.v2Listeners, 0);
    assert.equal(result.connections, 0);
    assert.equal(result.dbClosed, true);
    assert.equal(result.listenersClosed, true);
    assert.equal(result.clientsClosed, true);
    assert.equal(result.schedulerTimers, 0);
    assert.equal(result.schedulerSubscriptions, 0);
  }

  const rejection = spawnSync(process.execPath, [
    '--test', '--test-concurrency=1', '--test-reporter=tap',
    'server/test/fixtures/nx11/startup_rejection.mjs',
  ], { cwd: root, env, encoding: 'utf8', timeout: 35000, killSignal: 'SIGKILL', maxBuffer: 2 * 1024 * 1024 });
  const rejectedOutput = rejection.stdout + rejection.stderr;
  t.diagnostic(rejectedOutput);
  assert.ifError(rejection.error);
  assert.equal(rejection.signal, null);
  assert.equal(rejection.status, 0, rejectedOutput);
  assert.match(rejectedOutput, /^# tests 1$/m);
  for (const kind of ['fail', 'cancelled', 'skipped', 'todo']) assert.match(rejectedOutput, new RegExp(`^# ${kind} 0$`, 'm'));
  assert.equal(records(rejectedOutput, 'NX11 rejected startup').length, 1);
});
