import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';

const root = fileURLToPath(new URL('../../', import.meta.url));
const target = fileURLToPath(new URL('./interior_lifecycle.test.mjs', import.meta.url));
const loader = fileURLToPath(new URL('./register.mjs', import.meta.url));
const reporter = fileURLToPath(new URL('./fixtures/nx06/progress-reporter.mjs', import.meta.url));
const scenarios = [
  'a join waits for an outstanding leave instead of being deleted by its late response',
  'temporary offline poll preserves the room; expired presence rejoins through authority',
  'revoked access closes the room and never rejoins; account changes cannot restore it',
  'an obsolete poll cannot replace a newly joined room',
];
const deadlineMs = 12_000;

test('NX06 nx06_interior_exit: all four real lifecycle scenarios pass and exit naturally', {timeout: 20_000}, async t => {
  const env = {...process.env};
  // Otherwise Node inherits the outer test worker context and is not a standalone runner.
  delete env.NODE_TEST_CONTEXT;
  const started = performance.now();
  const child = spawn(process.execPath, [
    '--import', loader, '--test', '--test-concurrency=1',
    '--test-reporter=tap', '--test-reporter-destination=stdout',
    `--test-reporter=${reporter}`, '--test-reporter-destination=stderr', target,
  ], {cwd: root, env, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe']});
  let stdout = '', stderr = '', expired = false, spawnError, killError;
  child.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk; });
  child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
  child.on('error', error => { spawnError = error; });
  const closed = new Promise(resolve => child.once('close', (code, signal) => resolve({code, signal})));
  const terminate = () => {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
    try {
      // Include Node's test-file worker in the owned process group.
      if (process.platform !== 'win32') process.kill(-child.pid, 'SIGKILL');
      else child.kill('SIGKILL');
    } catch (error) {
      if (error.code !== 'ESRCH') killError = error;
    }
  };
  t.signal.addEventListener('abort', terminate);
  const deadline = setTimeout(() => {
    expired = true;
    terminate();
  }, deadlineMs);
  let result;
  try {
    result = await closed; // Reap after a deadline as well as on natural exit.
  } finally {
    clearTimeout(deadline);
    t.signal.removeEventListener('abort', terminate);
    if (child.exitCode === null && child.signalCode === null) {
      terminate();
      await closed;
    }
  }
  const elapsedMs = Math.round(performance.now() - started);
  const events = stderr.split('\n').filter(line => line.startsWith('NX06_PROGRESS '))
    .map(line => JSON.parse(line.slice('NX06_PROGRESS '.length)));
  const executed = events.filter(event => event.type === 'test:dequeue' && scenarios.includes(event.name));
  const finished = events.filter(event => ['test:pass', 'test:fail'].includes(event.type) && scenarios.includes(event.name));
  const pending = executed.filter(event => !finished.some(done => done.name === event.name)).map(event => event.name);
  const summary = {pid: child.pid, ...result, elapsedMs, expired, executed: executed.length,
    completed: finished.length, pending, awaitingNaturalExitAfter: finished.at(-1)?.name};
  const context = JSON.stringify(summary) + `\nstdout:\n${stdout}\nstderr:\n${stderr}`;
  t.diagnostic(`NX06 child ${JSON.stringify(summary)}`);
  assert.ifError(spawnError);
  assert.ifError(killError);
  assert.equal(expired, false, `NX06 child deadline ${deadlineMs}ms; pending scenario: ${pending.join('; ') || `natural exit after ${finished.at(-1)?.name || 'runner bootstrap'}`}\n${context}`);
  assert.ok(executed.length > 0, `NX06 child executed no target scenarios\n${context}`);
  assert.equal(result.signal, null, context);
  assert.equal(result.code, 0, context);
  assert.deepEqual(finished.map(event => event.name), scenarios, context);
  assert.ok(finished.every(event => event.type === 'test:pass' && !event.isSkip && !event.isTodo), context);
  assert.match(stdout, /^# tests 4\r?$/m, context);
  for (const verdict of ['fail', 'cancelled', 'skipped', 'todo']) {
    assert.match(stdout, new RegExp(`^# ${verdict} 0\\r?$`, 'm'), context);
  }
  assert.ok(elapsedMs <= 20_000, context);
});
