import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../../../', import.meta.url));
export const fixtures = fileURLToPath(new URL('./', import.meta.url));
export const inventory = JSON.parse(fs.readFileSync(new URL('./original_inventory.json', import.meta.url), 'utf8'));
export const samples = JSON.parse(fs.readFileSync(new URL('./samples.json', import.meta.url), 'utf8'));
export const mutations = JSON.parse(fs.readFileSync(new URL('./mutations.json', import.meta.url), 'utf8'));
export const sha256 = (text) => createHash('sha256').update(text).digest('hex');
export const testArgs = (file) => ['--test', '--test-concurrency=1', '--test-reporter=tap', file];
const running = new Set();
const stopAll = () => { for (const child of running) child.kill('SIGTERM'); };
process.on('SIGTERM', stopAll);
process.on('SIGINT', stopAll);

export function parseTap(text) {
  const rows = [...text.matchAll(/^(\s*)(ok|not ok) (\d+) - ([^\n]+)$/gm)].map((m) => ({
    ok: m[2] === 'ok', index: Number(m[3]), name: m[4], depth: m[1].length,
  }));
  const count = (name) => Number(text.match(new RegExp('^# ' + name + ' (\\d+)$', 'm'))?.[1] ?? -1);
  return { rows, tests: count('tests'), pass: count('pass'), fail: count('fail'), skipped: count('skipped'), todo: count('todo') };
}

export async function measured(command, args, { cwd, env, ownedRoot, deadlineMs = 10000, signal,
  readyLine, startupMs = 0, onReady } = {}) {
  assert.ok(deadlineMs > 0 && deadlineMs <= 120000);
  assert.ok(!readyLine || (startupMs > 0 && startupMs <= 10000));
  const metadata = path.join(ownedRoot, 'process.json');
  const readyPath = path.join(ownedRoot, 'ready');
  const supervisor = fileURLToPath(new URL('./supervise.py', import.meta.url));
  let stdout = '', stderr = '';
  const launched = performance.now();
  const child = spawn('python3', [supervisor, String(deadlineMs), metadata,
    ...(readyLine ? ['--ready-file', readyPath, String(startupMs)] : []), command, ...args], {
    cwd, env, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'],
  });
  running.add(child);
  const abort = () => child.kill('SIGTERM');
  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) abort();
  child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
  let readyAfterMs;
  child.stdout.on('data', (s) => {
    stdout += s;
    if (readyLine && readyAfterMs === undefined && stdout.split(/\r?\n/).includes(readyLine)) {
      readyAfterMs = performance.now() - launched;
      fs.writeFileSync(readyPath, 'ready\n', {flag: 'wx'});
      onReady?.();
    }
  });
  child.stderr.on('data', (s) => { stderr += s; });
  let watchdog = false;
  const timer = setTimeout(() => { watchdog = true; child.kill('SIGTERM'); }, startupMs + deadlineMs + 2000);
  let status;
  try {
    status = await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('close', (code, childSignal) => resolve({ code, signal: childSignal }));
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
    running.delete(child);
  }
  assert.ok(fs.existsSync(metadata), 'supervisor must record exit, resources and reap observations: ' + stderr);
  assert.ok(!readyLine || readyAfterMs !== undefined, 'probe must become ready before its owned startup deadline: ' + stdout + stderr);
  const result = {
    ...JSON.parse(fs.readFileSync(metadata, 'utf8')), command: [command, ...args], cwd,
    supervisorExit: status, parentObservedDurationMs: performance.now() - launched,
    watchdog, readyObservedAfterMs: readyAfterMs ?? null, stdout, stderr, tap: parseTap(stdout),
  };
  assert.equal(result.remainingProcesses.length, 0, 'supervisor must reap all owned children');
  return result;
}

function hostEnv(dir, mode) {
  assert.ok(['absent', 'misleading'].includes(mode));
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.startsWith('HPW_') || ['NODE_OPTIONS', 'NODE_PATH', 'NODE_TEST_CONTEXT', 'NODE_UNIQUE_ID', 'NODE_CHANNEL_FD', 'NODE_CHANNEL_SERIALIZATION_MODE', 'NX87_ROOT'].includes(key)) delete env[key];
  const host = path.join(dir, 'host');
  Object.assign(env, {
    HPW_WORK: path.join(host, 'work'), HPW_PD: path.join(host, 'work', 'phaseD'),
    HPW_REPO: path.join(host, 'repo'), HPW_USER_HOME: path.join(host, 'home'),
    HOME: path.join(host, 'home'), USERPROFILE: path.join(host, 'profile'),
    XDG_CONFIG_HOME: path.join(host, 'config'), HPW_TMP: path.join(dir, 'tmp'),
    TMPDIR: path.join(dir, 'tmp'), TEMP: path.join(dir, 'tmp'), TMP: path.join(dir, 'tmp'),
  });
  for (const key of ['HPW_WORK', 'HPW_PD', 'HPW_REPO', 'HPW_USER_HOME', 'USERPROFILE', 'XDG_CONFIG_HOME', 'TMPDIR']) fs.mkdirSync(env[key], { recursive: true });
  const archives = [...new Set([
    path.join(env.HPW_PD, 'jobs'), path.join(env.HPW_WORK, 'phaseD', 'jobs'),
    path.join(env.HPW_USER_HOME, 'hp-world-work', 'phaseD', 'jobs'),
    path.join(env.USERPROFILE, 'hp-world-work', 'phaseD', 'jobs'),
  ])];
  if (mode === 'misleading') {
    for (const archive of archives) {
      fs.mkdirSync(archive, { recursive: true });
      for (const { name } of samples.samples) fs.writeFileSync(path.join(archive, name), '## Files\n- May edit: js/nx87-poison.js\n');
      fs.writeFileSync(path.join(archive, 'STALE.md'), '# No permission\n');
    }
  }
  return { env, archives };
}

function persist(result, label) {
  const target = process.env.NX87_EVIDENCE_DIR;
  if (!target) return;
  fs.mkdirSync(target, { recursive: true });
  const dir = fs.mkdtempSync(path.join(path.resolve(target), label.replace(/[^A-Za-z0-9_-]/g, '_') + '-'));
  const { stdout, stderr, trace, ...summary } = result;
  fs.writeFileSync(path.join(dir, 'stdout.tap'), stdout);
  fs.writeFileSync(path.join(dir, 'stderr.txt'), stderr);
  if (trace) fs.writeFileSync(path.join(dir, 'fs-trace.jsonl'), trace.map((row) => JSON.stringify(row)).join('\n') + '\n');
  fs.writeFileSync(path.join(dir, 'result.json'), JSON.stringify(summary, null, 2) + '\n');
  result.evidence = dir;
}

export async function runOriginal({ mode = 'absent', mutation, omit, signal, deadlineMs = 10000 } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx87-consumer-'));
  const mirror = path.join(dir, 'mirror');
  const source = 'phaseD/tests/overlap.test.mjs';
  const copied = [
    source, 'phaseD/overlap.mjs', 'phaseD/env.mjs',
    'tests/fixtures/nx87/inventory.mjs', 'tests/fixtures/nx87/samples.json',
    ...samples.samples.map(({ name }) => 'tests/fixtures/nx87/samples/' + name),
  ];
  let result;
  try {
    for (const file of copied) {
      const dest = path.join(mirror, file);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(path.join(root, file), dest);
    }
    const guarded = path.join(dir, 'fs_guard.mjs');
    fs.copyFileSync(path.join(fixtures, 'fs_guard.mjs'), guarded);
    if (mutation) {
      const file = path.join(mirror, 'tests/fixtures/nx87/samples', mutation.name);
      const before = fs.readFileSync(file, 'utf8');
      assert.equal(before.split(mutation.before).length - 1, 1, 'mutation must target one actual permission/boundary/inheritance fragment');
      fs.writeFileSync(file, before.replace(mutation.before, mutation.after));
    }
    if (omit) fs.unlinkSync(path.join(mirror, 'tests/fixtures/nx87/samples', omit));
    const { env, archives } = hostEnv(dir, mode);
    env.NX87_ROOT = dir;
    const cwd = path.join(dir, 'unrelated', mode);
    fs.mkdirSync(cwd, { recursive: true });
    const commandArgs = ['--import', guarded, ...testArgs(path.join(mirror, source))];
    result = await measured(process.execPath, commandArgs, { cwd, env, ownedRoot: dir, deadlineMs, signal });
    const tracePath = path.join(dir, 'fs-trace.jsonl');
    const trace = fs.existsSync(tracePath) ? fs.readFileSync(tracePath, 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line)) : [];
    Object.assign(result, {
      mode, mutation: mutation ?? null, omittedSample: omit ?? null, archives,
      fixtureState: mode === 'absent' ? 'all host jobs archives absent' : archives.length + ' generated misleading host jobs archives',
      consumerSha256: sha256(fs.readFileSync(path.join(mirror, source))),
      productionSha256: sha256(fs.readFileSync(path.join(mirror, 'phaseD/overlap.mjs'))),
      node: process.version, trace,
      scratchRemainder: fs.readdirSync(path.join(dir, 'tmp')),
      consumedForms: [...new Set(trace.filter((x) => x.op === 'readFileSync' && x.viaReal).map((x) => path.basename(x.path)).filter((name) => samples.samples.some((s) => s.name === name)))].sort(),
      hostReads: trace.filter((x) => x.path?.startsWith(path.join(dir, 'host') + path.sep)),
      violations: trace.filter((x) => x.violation),
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    if (result) result.ownedRootRemoved = !fs.existsSync(dir);
  }
  persist(result, 'consumer-' + mode + '-' + (mutation?.name ?? omit ?? 'pristine'));
  return result;
}

export function summary(result) {
  const { stdout, stderr, trace, observedProcesses, reaped, ...rest } = result;
  return { ...rest, traceEvents: trace?.length, observedProcessCount: observedProcesses.length, reapedProcessCount: reaped.length };
}

export function assertComplete(result, { green = true } = {}) {
  const detail = result.stdout + '\n' + result.stderr;
  assert.equal(result.watchdog, false, detail);
  assert.equal(result.requested, null, detail);
  assert.equal(result.signal, null, detail);
  if (green) assert.equal(result.exitCode, 0, detail);
  else assert.equal(result.exitCode, 1, detail);
  assert.deepEqual(result.tap.rows.map((x) => sha256(x.name)), inventory.testNameHashes, detail);
  assert.equal(result.tap.tests, inventory.testNameHashes.length, detail);
  assert.equal(result.tap.skipped, 0, detail);
  assert.equal(result.tap.todo, 0, detail);
  assert.equal(result.tap.pass + result.tap.fail, inventory.testNameHashes.length, detail);
  if (green) {
    assert.equal(result.tap.pass, inventory.testNameHashes.length, detail);
    assert.equal(result.tap.fail, 0, detail);
    assert.deepEqual(result.consumedForms, samples.samples.map((x) => x.name).sort(), detail);
  }
  assert.equal(result.violations.length, 0, JSON.stringify(result.violations));
  assert.equal(result.hostReads.length, 0, JSON.stringify(result.hostReads));
  assert.deepEqual(result.scratchRemainder, [], 'every original temp root must be cleaned');
  assert.equal(result.ownedRootRemoved, true);
  assert.equal(result.remainingProcesses.length, 0);
  assert.ok(result.trace.some((x) => x.op === 'guard-ready'));
  assert.ok(result.trace.some((x) => x.op === 'process-exit'));
  for (const row of result.trace.filter((x) => x.op === 'execFileSync')) assert.ok(row.timeout > 0 && row.timeout <= 15000);
}

export async function runRegression({ mode = 'absent', signal } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx87-regression-'));
  let result;
  try {
    const { env, archives } = hostEnv(dir, mode);
    const cwd = path.join(dir, 'unrelated', mode);
    fs.mkdirSync(cwd, { recursive: true });
    const source = path.join(root, 'tests/nx87_overlap_fixture_contract.test.mjs');
    result = await measured(process.execPath, testArgs(source), {
      cwd, env, ownedRoot: dir, deadlineMs: 120000, signal,
    });
    Object.assign(result, {
      mode, archives, node: process.version,
      fixtureState: mode === 'absent' ? 'all host jobs archives absent' : archives.length + ' generated misleading host jobs archives',
      regressionSha256: sha256(fs.readFileSync(source)),
      scratchRemainder: fs.readdirSync(path.join(dir, 'tmp')),
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    if (result) result.ownedRootRemoved = !fs.existsSync(dir);
  }
  persist(result, 'regression-' + mode);
  return result;
}
