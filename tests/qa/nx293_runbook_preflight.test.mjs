import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const FIXTURES = fileURLToPath(new URL('../docs/fixtures/nx293/', import.meta.url));
const TARGET = path.join(ROOT, 'tests/docs/nx141_van_hanh_v2_refs.test.mjs');

async function runProbe(scenario, { real = false } = {}) {
  const dir = await fs.mkdtemp(path.join(FIXTURES, '.probe-'));
  const eventsFile = path.join(dir, 'events.jsonl');
  const env = { ...process.env, NX293_EVENTS: eventsFile, NX293_SCENARIO: scenario,
    NX293_MODE: real ? 'real' : 'synthetic', NX293_SANDBOX: dir };
  delete env.NODE_TEST_CONTEXT;
  if (!/--test-reporter\b/.test(env.NODE_OPTIONS || '')) {
    env.NODE_OPTIONS = (env.NODE_OPTIONS || '') + ' --test-reporter=tap';
  }
  const args = ['--import', pathToFileURL(path.join(FIXTURES, 'register.mjs')).href,
    real ? TARGET : path.join(FIXTURES, 'probe.mjs')];
  let child, timer, closed, identity;
  try {
    child = spawn(process.execPath, args, { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
    let stdout = '', stderr = '';
    child.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk; });
    child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
    child.on('message', message => { if (message.type === 'nx293-child') identity = message; });
    closed = new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('close', (code, signal) => resolve({ code, signal }));
    });
    const budget = new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error(`probe exceeded its budget: ${scenario}`)), real ? 900_000 : 20_000);
    });
    const result = await Promise.race([closed, budget]);
    assert.equal(result.signal, null, stderr);
    assert.equal(result.code, 0, `${scenario}\n${stdout}\n${stderr}`);
    const events = (await fs.readFile(eventsFile, 'utf8').catch(error => {
      if (error.code === 'ENOENT') return '';
      throw error;
    })).trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
    const counts = Object.fromEntries(['helper-import', 'boot', 'created', 'stop', 'admin-routes', 'public-routes']
      .map(type => [type, events.filter(event => event.type === type).length]));
    if (real) return { stdout, counts, events };
    const line = stdout.split('\n').find(line => line.startsWith('NX293_RESULT '));
    assert.ok(line, `probe result required: ${stdout}\n${stderr}`);
    return { ...JSON.parse(line.slice('NX293_RESULT '.length)), counts, events };
  } finally {
    clearTimeout(timer);
    if (child) {
      if (child.pid && child.exitCode === null && child.signalCode === null) {
        try {
          // Verify this directly spawned child before signalling it. Synthetic
          // probes and the ordinary test never spawn subprocesses or chdir.
          const parent = Number(execFileSync('ps', ['-o', 'ppid=', '-p', String(child.pid)],
            { encoding: 'utf8', timeout: 1000 }).trim());
          assert.equal(parent, process.pid, 'timeout child must still be ours');
          const cwd = ROOT.replace(/\/$/, '');
          if (process.platform === 'darwin') {
            const fields = execFileSync('lsof', ['-a', '-p', String(child.pid), '-d', 'cwd', '-Fn'],
              { encoding: 'utf8', timeout: 1000 }).split('\n');
            assert.ok(fields.includes('n' + cwd), 'timeout child cwd must remain inside this worktree');
          } else {
            assert.deepEqual(identity, { type: 'nx293-child', pid: child.pid, ppid: process.pid, cwd });
          }
          child.kill('SIGKILL');
        } catch (error) {
          if (child.exitCode === null && child.signalCode === null) throw error;
        }
      }
      await closed?.catch(() => {});
      child.stdout?.destroy();
      child.stderr?.destroy();
      if (child.connected) child.disconnect();
    }
    await fs.rm(dir, { recursive: true, force: true });
  }
}

const cheapFailures = [
  ['manifest-shape', /manifest references required/],
  ['missing-path', /missing repo path/],
  ['missing-anchor', /anchor not found/],
  ['invalid-anchor', /invalid regex anchor/],
  ['duplicate-id', /duplicate reference id/],
  ['invalid-id', /invalid reference id/],
  ['traversal', /invalid in-repo path/],
  ['escaped-source', /path escapes repository/],
  ['unknown-env', /undeclared env/],
  ['bad-command', /undeclared CLI subcommand/],
  ['bad-flag', /undeclared CLI option/],
  ['undeclared-route', /unregistered public route|route not declared by/],
  ['unlinked-id', /reference id is not linked/],
  ['unmanifested-inline', /unmanifested inline operational reference/],
];

for (const [scenario, pattern] of cheapFailures) {
  test(`NX293 ${scenario} rejects before helper import or boot`, async () => {
    const result = await runProbe(scenario);
    assert.match(result.error || '', pattern, 'the intended cheap validation must reject');
    assert.equal(result.counts['helper-import'], 0, 'cheap rejection must not import the server helper');
    assert.equal(result.counts.boot, 0, 'cheap rejection must not boot a server');
    assert.equal(result.counts.stop, 0);
  });
}

test('NX293 path-only manifest needs no server or declaration infrastructure', async () => {
  const result = await runProbe('path-only');
  assert.equal(result.error, undefined, result.error);
  assert.deepEqual(result.value, { count: 1 });
  assert.equal(result.counts['helper-import'], 0);
  assert.equal(result.counts.boot, 0);
});

test('NX293 concurrent requests and successful reuse share one inventory boot', async () => {
  const result = await runProbe('concurrent');
  assert.deepEqual(result.values, Array(5).fill({ count: 2 }));
  assert.equal(result.counts['helper-import'], 1);
  assert.equal(result.counts.boot, 1);
  assert.equal(result.counts.stop, 1);
  assert.equal(result.counts['admin-routes'], 1);
  assert.equal(result.counts['public-routes'], 1);
  assert.equal(result.active, 0);
});

test('NX293 rejected inventory boot is retried and then cached', async () => {
  const result = await runProbe('retry');
  assert.match(result.outcomes[0].error || '', /NX293 synthetic boot failure/);
  assert.deepEqual(result.outcomes[1], { value: { count: 2 } }, 'a rejected inventory must permit the next boot');
  assert.deepEqual(result.outcomes[2], { value: { count: 2 } });
  assert.equal(result.counts.boot, 2);
  assert.equal(result.counts.created, 1);
  assert.equal(result.counts.stop, 1);
  assert.equal(result.active, 0);
});

test('NX293 canonical aliases share inventory while a second root is independent', async () => {
  const result = await runProbe('roots');
  assert.deepEqual(result.values, Array(3).fill({ count: 2 }));
  assert.equal(result.counts['helper-import'], 1);
  assert.equal(result.counts.boot, 2);
  assert.equal(result.counts.stop, 2);
  assert.equal(result.active, 0);
});

for (const scenario of ['malformed-admin', 'admin-gather', 'public-gather']) {
  test(`NX293 ${scenario} failure stops the app and allows inventory retry`, async () => {
    const result = await runProbe(scenario);
    assert.match(result.outcomes[0].error || '', scenario === 'malformed-admin'
      ? /inner admin router declaration/ : /NX293 synthetic route gathering failure/);
    assert.deepEqual(result.outcomes[1], { value: { count: 2 } });
    assert.equal(result.counts.boot, 2);
    assert.equal(result.counts.created, 2);
    assert.equal(result.counts.stop, 2);
    assert.equal(result.active, 0);
  });
}

test('NX293 declared routes still require live inventory membership', async () => {
  const result = await runProbe('unregistered-route');
  assert.match(result.error || '', /unregistered public route/);
  assert.equal(result.counts.boot, 1);
  assert.equal(result.counts.stop, 1);
});

test('NX293 ordinary NX141 controls use the real production graph exactly once', { timeout: 900_000 }, async () => {
  const result = await runProbe('ordinary', { real: true });
  assert.match(result.stdout, /NX141 reference contracts and independent negative controls/);
  assert.match(result.stdout, /# tests 16\b/);
  assert.match(result.stdout, /# pass 16\b/);
  assert.match(result.stdout, /# fail 0\b/);
  assert.match(result.stdout, /# skipped 0\b/);
  assert.equal(result.counts['helper-import'], 1);
  assert.equal(result.counts.boot, 1);
  assert.equal(result.counts.created, 1);
  assert.equal(result.counts.stop, 1);
  assert.equal(result.events.some(event => event.type === 'suppressed-test'), false);
});
