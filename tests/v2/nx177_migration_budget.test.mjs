import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Keep the acceptance budget independent of the implementation under test.
const MIGRATION_220_RSS_BUDGET = 335544320;
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const target = 'tests/v2/migration_220.test.mjs';
const forms = {
  ci: ['--import', './tests/net/register.mjs', '--test', '--test-concurrency=1', target],
  nx07: ['--import', './tests/v2/fixtures/nx07/wasm.mjs', '--import', './tests/net/register.mjs', '--test', '--test-concurrency=1', target],
};
const proof = 'defaults, origins, integer CHECKs, legacy isolation, cascade and RLS';
const expectedNames = ['public', 'game'].flatMap(schema => [
  `owned: ${proof}`, `catch-up: ${proof}`,
  `migration 220: ${schema}, owned schema proof and production catch-up`,
]);

function passingNames(stdout) {
  // Node 24 defaults to the spec reporter on some hosts; preserve the same
  // complete population with either reporter, without changing the commands.
  const tap = [...stdout.matchAll(/^\s*ok \d+ - (.+)$/gm)].map(match => match[1]);
  if (tap.length) return tap;
  return [...stdout.matchAll(/^\s*✔ (.+) \([\d.]+m?s\)$/gm)].map(match => match[1]);
}

async function measure({form, copy, concurrency, root, hook, signal}) {
  signal.throwIfAborted();
  const label = `${form}-${concurrency}-${copy}`;
  const tmp = path.join(root, label);
  await fs.mkdir(tmp);
  const env = {...process.env, TMPDIR: tmp, TMP: tmp, TEMP: tmp};
  delete env.NODE_TEST_CONTEXT;
  const darwin = process.platform === 'darwin';
  if (!darwin) {
    env.NODE_OPTIONS = `${env.NODE_OPTIONS || ''} --import=${JSON.stringify(pathToFileURL(hook).href)}`.trim();
  }
  const command = darwin ? '/usr/bin/time' : process.execPath;
  const args = darwin ? ['-l', process.execPath, ...forms[form]] : forms[form];
  const child = spawn(command, args, {cwd: ROOT, env, detached: true, stdio: ['ignore', 'pipe', 'pipe']});
  let stdout = '', stderr = '', stopReason, killTimer;
  child.stdout.on('data', data => {stdout += data;});
  child.stderr.on('data', data => {stderr += data;});
  const kill = term => {
    try {process.kill(-child.pid, term);}
    catch (error) {if (error.code !== 'ESRCH') throw error;}
  };
  const stop = reason => {
    if (stopReason) return;
    stopReason = reason;
    kill('SIGTERM');
    killTimer = setTimeout(() => kill('SIGKILL'), 2000);
  };
  const onAbort = () => stop('cancelled');
  signal.addEventListener('abort', onAbort, {once: true});
  const timer = setTimeout(() => stop('deadline'), 180000);
  let status;
  try {
    if (signal.aborted) onAbort();
    status = await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('close', (code, term) => resolve({code, signal: term}));
    });
  } finally {
    clearTimeout(timer);
    clearTimeout(killTimer);
    signal.removeEventListener('abort', onAbort);
  }
  // time(1) on Darwin reports bytes. resourceUsage().maxRSS on Linux reports
  // KiB; the exit hook runs in both the launcher and its real test worker.
  const workers = [...(stdout + '\n' + stderr).matchAll(/^\s*(?:#\s*)?NX177_MAX_RSS (\d+) (\d+)$/gm)];
  const peaks = darwin
    ? [...stderr.matchAll(/(\d+)\s+maximum resident set size/g)].map(match => Number(match[1]))
    : workers.filter(match => Number(match[1]) !== child.pid).map(match => Number(match[2]));
  const maxRSS = peaks.length ? Math.max(...peaks) : null;
  const leftovers = (await fs.readdir(tmp)).filter(name => name.startsWith('nx07-scope-'));
  return {label, form, concurrency, copy, ...status, stopReason, maxRSS, leftovers,
    names: passingNames(stdout), stdout, stderr};
}

test('NX177 migration 220: both invocation forms fit the RSS budget and reap their fixtures', {timeout: 840000}, async t => {
  assert.ok(['darwin', 'linux'].includes(process.platform), 'RSS measurement requires Darwin or Linux');
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'nx177-budget-'));
  t.after(() => fs.rm(root, {recursive: true, force: true}));
  const hook = path.join(root, 'max-rss.mjs');
  await fs.writeFile(hook, `process.once('exit', () => {process.stderr.write('NX177_MAX_RSS ' + process.pid + ' ' + (process.resourceUsage().maxRSS * 1024) + '\\n');});\n`);
  const evidence = process.env.NX177_EVIDENCE_DIR;
  if (evidence) await fs.mkdir(evidence, {recursive: true});
  const source = await fs.readFile(path.join(ROOT, target), 'utf8');
  const declaration = /\bMIGRATION_220_RSS_BUDGET\s*=\s*(\d+)/.exec(source);

  for (const form of Object.keys(forms)) {
    for (const concurrency of [1, 3]) {
      // Complete every copy before evaluating the budget so a red first copy
      // cannot hide the concurrent peaks or prevent teardown of its siblings.
      const attempts = await Promise.allSettled(Array.from({length: concurrency}, (_, i) =>
        measure({form, copy: i + 1, concurrency, root, hook, signal: t.signal})));
      const results = attempts.map(attempt => {
        if (attempt.status === 'rejected') throw attempt.reason;
        return attempt.value;
      });
      if (evidence) {
        for (const result of results) {
          await fs.writeFile(path.join(evidence, `${result.label}.json`), JSON.stringify(result, null, 2) + '\n');
        }
      }
      for (const result of results) {
        await t.test(result.label, () => {
          t.diagnostic(`${result.label}: maxRSS=${result.maxRSS} bytes; budget=${MIGRATION_220_RSS_BUDGET}; leftovers=${JSON.stringify(result.leftovers)}`);
          assert.equal(result.stopReason, undefined, 'target must complete without timeout/cancellation');
          assert.equal(result.signal, null, 'target must exit normally');
          assert.equal(result.code, 0, `${result.stdout}\n${result.stderr}`);
          assert.deepEqual(result.names, expectedNames, 'same six passing subtest names as the pinned base');
          assert.deepEqual(result.leftovers, [], 'no leftover nx07-scope-* fixture directories');
          assert.ok(Number.isSafeInteger(result.maxRSS) && result.maxRSS > 0, 'a real peak RSS measurement is required');
          assert.ok(result.maxRSS <= MIGRATION_220_RSS_BUDGET,
            `${result.label}: peak RSS ${result.maxRSS} exceeds ${MIGRATION_220_RSS_BUDGET} bytes`);
          assert.equal(Number(declaration?.[1]), MIGRATION_220_RSS_BUDGET, 'target declares the same RSS budget');
        });
      }
    }
  }
});
