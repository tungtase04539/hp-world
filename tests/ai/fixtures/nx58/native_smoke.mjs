import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { createHash } from 'node:crypto';
import { recoverUsageJournal } from '../../../../tools/ai/codex_usage_journal.mjs';

const repo = fileURLToPath(new URL('../../../../', import.meta.url));
const evidence = path.resolve(process.env.EVIDENCE || path.join(os.tmpdir(), `nx58-evidence-${process.pid}`));
const temporary = path.join(evidence, 'tmp');
const nativeEvidence = path.join(evidence, 'native');
const modules = ['tools/ai/oa_codex.mjs', 'tools/ai/codex_usage_journal.mjs',
  'tools/ai/ds_min.mjs', 'tools/ai/ds_offpeak.mjs', 'phaseD/env.mjs'];
const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  !/^(?:NODE_TEST_CONTEXT$|NODE_OPTIONS$|CODEX_|OPENAI_|ANTHROPIC_|CLAUDE|DEEPSEEK|HPWORLD_GPU_LOCK)/i.test(key)));

function contained(parent, target) {
  const relative = path.relative(fs.realpathSync(parent), fs.realpathSync(target));
  assert.ok(relative && relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative),
    `owned path must stay under ${parent}`);
}

function alive(pid) {
  try { process.kill(pid, 0); return true; }
  catch (error) { if (error.code === 'ESRCH') return false; throw error; }
}

async function stopOwned(child, receiptPath, closed) {
  const owned = new Set();
  const errors = [];
  if (Number.isSafeInteger(child?.pid) && child.pid > 1) owned.add(child.pid);
  if (owned.size && fs.existsSync(receiptPath)) {
    try {
      const receipt = JSON.parse(fs.readFileSync(receiptPath, 'utf8'));
      assert.equal(receipt.parentPid, child.pid, 'receipt belongs to the spawned runner');
      assert.ok(Number.isSafeInteger(receipt.pid) && receipt.pid > 1);
      owned.add(receipt.pid);
    } catch (error) { errors.push(error); } // Still stop the directly spawned runner.
  }
  const deadline = performance.now() + 5000;
  const attempts = [];
  for (const pid of owned) {
    try {
      if (!alive(pid)) continue;
      const remaining = Math.floor(deadline - performance.now());
      assert.ok(remaining > 0, 'owned cleanup budget remains');
      const result = spawnSync('taskkill', ['/T', '/F', '/PID', String(pid)],
        { windowsHide: true, timeout: Math.min(2000, remaining), encoding: 'utf8' });
      attempts.push({ pid, status: result.status, error: result.error?.code ?? null });
      assert.ok(!alive(pid), `owned PID ${pid} survived cleanup (status ${result.status}, error ${result.error?.code ?? 'none'})`);
    } catch (error) { errors.push(error); } // Attempt every independently verified owned PID.
  }
  if (child?.pid) {
    let timer;
    try {
      await Promise.race([closed, new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('owned runner pipes did not close after cleanup')),
          Math.max(1, Math.min(1000, deadline - performance.now())));
      })]);
    } catch (error) { errors.push(error); }
    finally { clearTimeout(timer); }
  }
  for (const pid of owned) {
    try { assert.equal(alive(pid), false, `owned PID ${pid} stopped before deleting files`); }
    catch (error) { errors.push(error); }
  }
  if (errors.length) throw new AggregateError(errors, 'owned cleanup or receipt validation failed');
  return attempts;
}

for (const mode of ['failed', 'normal']) test(`NX58 native Windows ${mode} actual process exit`, { timeout: 30000 }, async () => {
  assert.equal(process.platform, 'win32', 'this certificate requires native Windows');
  fs.mkdirSync(temporary, { recursive: true }); fs.mkdirSync(nativeEvidence, { recursive: true });
  // Exclusive ownership also prevents overlapping smoke invocations from sharing logs.
  const root = path.join(temporary, 'hpw');
  const work = root;
  const stage = path.join(root, 'stage');
  const cwd = path.join(work, 'fake-repo');
  const account = path.join(root, 'empty-account');
  let child, guard, guarded = false, ownsRoot = false, resolveClosed;
  const closed = new Promise(resolve => { resolveClosed = resolve; });
  const started = performance.now();
  let stdout = '', stderr = '';
  try {
    fs.mkdirSync(root); ownsRoot = true;
    for (const directory of [cwd, account]) fs.mkdirSync(directory, { recursive: true });
    const manifest = [];
    for (const file of modules) {
      const dest = path.join(stage, file); fs.mkdirSync(path.dirname(dest), { recursive: true });
      const bytes = fs.readFileSync(path.join(repo, file)); fs.writeFileSync(dest, bytes);
      manifest.push({ file, sha256: createHash('sha256').update(bytes).digest('hex') });
    }
    fs.copyFileSync(new URL('./exec.cjs', import.meta.url), path.join(cwd, 'exec'));
    const init = spawnSync('git', ['init', '--quiet', cwd], { encoding: 'utf8', timeout: 5000, windowsHide: true, env: cleanEnv });
    assert.equal(init.error, undefined); assert.equal(init.status, 0, init.stderr);
    const env = { ...cleanEnv, HPW_CODEX_BIN: process.execPath, HPW_WORK: work, HP_CODEX_HOME: account,
      NX58_FAKE_CASE: mode, NX58_FAKE_EXIT: '0' };
    const args = [path.join(stage, 'tools/ai/oa_codex.mjs'), '--cwd', cwd, '--task', 'synthetic native task', '--tag', `nx58-${mode}`];
    const result = await new Promise((resolve, reject) => {
      child = spawn(process.execPath, args, { cwd, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
      child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
      child.stdout.on('data', data => { stdout += data; }); child.stderr.on('data', data => { stderr += data; });
      child.on('error', reject);
      child.on('close', (code, signal) => { resolveClosed(); resolve({ code, signal }); });
      guard = setTimeout(() => {
        guarded = true;
        reject(new Error('native fixture exceeded 20 seconds'));
      }, 20000);
    });
    clearTimeout(guard);
    const elapsedMs = performance.now() - started;
    const lines = stdout.trim().split(/\r?\n/);
    assert.equal(lines.length, 1, 'exactly one native stdout JSON');
    const value = JSON.parse(lines[0]);
    const receipt = JSON.parse(fs.readFileSync(path.join(cwd, 'receipt.json'), 'utf8'));
    assert.equal(receipt.parentPid, child.pid); assert.equal(receipt.executable, process.execPath);
    assert.equal(receipt.accountHome, account); assert.equal(receipt.contextRemoved, true); assert.equal(receipt.noProviderEnv, true);
    assert.equal(receipt.out, value.out + '.last.md');
    contained(work, value.out + '.usage.jsonl');
    const journal = fs.readFileSync(value.out + '.usage.jsonl');
    const rows = journal.toString().trim().split('\n').map(line => JSON.parse(line));
    const terminal = rows.filter(row => row.kind === 'terminal');
    const recovered = recoverUsageJournal({ bytes: journal });
    const expected = mode === 'normal';
    assert.equal(value.ok, expected); assert.equal(result.code, expected ? 0 : 1); assert.equal(result.signal, null);
    assert.deepEqual(Object.keys(value).sort(), (expected ? ['ok', 'ms', 'usage', 'last', 'out']
      : ['ok', 'ms', 'usage', 'last', 'out', 'code', 'stderrTail']).sort());
    if (!expected) { assert.equal(value.code, 1); assert.match(value.stderrTail, /turn failed/); }
    assert.deepEqual(value.usage, { input_tokens: 3, output_tokens: 1, fixture_unknown: 'preserved' });
    assert.equal(terminal.length, 1); assert.equal(terminal[0].state, expected ? 'completed' : 'failed'); assert.equal(terminal[0].code, 0);
    assert.equal(rows.at(-1).kind, 'terminal');
    assert.equal(recovered.state, expected ? 'completed' : 'failed'); assert.equal(recovered.complete, expected);
    assert.deepEqual(recovered.known, { input_tokens: 3, output_tokens: 1 });
    const spend = fs.readFileSync(path.join(work, 'openai/codex_spend.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line));
    assert.equal(spend.length, 1); assert.equal(spend[0].code, 0); assert.deepEqual(spend[0].usage, value.usage);
    assert.deepEqual(Object.keys(spend[0]).sort(), ['at', 'tag', 'model', 'usage', 'ms', 'code'].sort());
    assert.throws(() => process.kill(receipt.pid, 0), { code: 'ESRCH' }, 'fake child exited');
    assert.throws(() => process.kill(child.pid, 0), { code: 'ESRCH' }, 'runner exited');
    assert.equal(guarded, false); assert.ok(elapsedMs < 30000);
    fs.writeFileSync(path.join(nativeEvidence, `${mode}.stdout.json`), stdout);
    fs.writeFileSync(path.join(nativeEvidence, `${mode}.stderr.txt`), stderr);
    fs.writeFileSync(path.join(nativeEvidence, `${mode}.usage.jsonl`), journal);
    fs.writeFileSync(path.join(nativeEvidence, `${mode}.recovery.json`), JSON.stringify(recovered, null, 2) + '\n');
    fs.writeFileSync(path.join(nativeEvidence, `${mode}.json`), JSON.stringify({ platform: process.platform, execPath: process.execPath,
      mode, runnerPid: child.pid, fakePid: receipt.pid, elapsedMs, ...result, guarded, manifest, receipt,
      result: value, spend, terminal, recovered, ownedProcessesStopped: true }, null, 2) + '\n');
    fs.writeFileSync(path.join(nativeEvidence, `${mode}.exit`), result.code + '\n');
  } catch (error) {
    fs.writeFileSync(path.join(nativeEvidence, `${mode}.failure.json`), JSON.stringify({ stdout, stderr, guarded, message: String(error) }, null, 2));
    throw error;
  } finally {
    clearTimeout(guard);
    if (ownsRoot) {
      try {
        const attempts = await stopOwned(child, path.join(cwd, 'receipt.json'), closed);
        fs.writeFileSync(path.join(nativeEvidence, `${mode}.cleanup.json`), JSON.stringify({ attempts, stopped: true }, null, 2) + '\n');
        // Resolve the complete removal target only after owned processes are reaped.
        contained(temporary, root);
        fs.rmSync(root, { recursive: true, force: true });
      } catch (error) {
        fs.writeFileSync(path.join(nativeEvidence, `${mode}.cleanup-failure.json`), JSON.stringify({ message: String(error), root }, null, 2));
        throw error; // Preserve the tree for a failed cleanup instead of deleting live-child files.
      }
    }
  }
});
