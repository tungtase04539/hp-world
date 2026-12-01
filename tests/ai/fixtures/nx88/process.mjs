import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

export const CONSUMER = fileURLToPath(new URL('../../../../tools/ai/logbook.mjs', import.meta.url));
export const SCENARIO = fileURLToPath(new URL('./scenario.mjs', import.meta.url));
export const CLI_GUARD = fileURLToPath(new URL('./cli-guard.mjs', import.meta.url));
export const TEST_COMMAND = ['--test', '--test-concurrency=1', '--test-reporter=tap', 'tests/ai/nx88_logbook_append.test.mjs'];
export const CHILD_DEADLINE_MS = 20000;
export const errorInfo = e => ({ name: e.name, code: e.code || null, message: e.message });
const activeChildren = new Set(), ownedRoots = new Set();
const groupAlive = pid => { try { process.kill(process.platform === 'win32' ? pid : -pid, 0); return true; } catch (e) { if (e.code === 'ESRCH') return false; throw e; } };
const signalGroup = (pid, signal) => { try { process.kill(process.platform === 'win32' ? pid : -pid, signal); } catch (e) { if (e.code !== 'ESRCH') throw e; } };
const sampleRss = pid => {
  try {
    const s = fs.readFileSync(`/proc/${pid}/status`, 'utf8');
    return Number(/^VmHWM:\s+(\d+)/m.exec(s)?.[1] || /^VmRSS:\s+(\d+)/m.exec(s)?.[1] || 0);
  } catch { return null; }
};

export function startChild(args, { cwd = process.cwd(), env = {}, deadlineMs = CHILD_DEADLINE_MS, ipc = false } = {}) {
  assert.ok(deadlineMs > 0 && deadlineMs <= 120000);
  const started = performance.now();
  const child = spawn(process.execPath, args, { cwd, env: { ...process.env, ...env }, detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe', ...(ipc ? ['ipc'] : [])], windowsHide: true });
  const observation = { command: [process.execPath, ...args], cwd, pid: child.pid ?? null, deadlineMs, stdout: '', stderr: '',
    messages: [], exit: null, signal: null, timedOut: false, durationMs: null, sampledPeakRssKiB: null, cleanup: null, spawnError: null };
  let readyResolve, readyReject, finished = false;
  const ready = new Promise((resolve, reject) => { readyResolve = resolve; readyReject = reject; });
  ready.catch(() => {});
  child.stdout.on('data', b => { observation.stdout += b.toString(); });
  child.stderr.on('data', b => { observation.stderr += b.toString(); });
  child.on('message', message => { observation.messages.push(message); if (message.type === 'ready') readyResolve(message); });
  let killer;
  const timer = setTimeout(() => {
    observation.timedOut = true;
    if (child.pid) signalGroup(child.pid, 'SIGTERM');
    killer = setTimeout(() => { if (!finished && child.pid) signalGroup(child.pid, 'SIGKILL'); }, Math.min(1000, deadlineMs / 2));
  }, Math.max(1, deadlineMs - Math.min(1000, deadlineMs / 2)));
  const sampler = setInterval(() => {
    const sample = child.pid ? sampleRss(child.pid) : null;
    if (sample !== null) observation.sampledPeakRssKiB = Math.max(observation.sampledPeakRssKiB || 0, sample);
  }, 25);
  const done = new Promise(resolve => {
    child.once('error', error => { observation.spawnError = errorInfo(error); });
    child.once('close', (code, signal) => {
      finished = true;
      clearTimeout(timer);
      clearTimeout(killer);
      clearInterval(sampler);
      observation.exit = code;
      observation.signal = signal;
      observation.durationMs = performance.now() - started;
      readyReject(Error(`NX88 child exited before its barrier: ${code}/${signal}`));
      const remaining = child.pid ? groupAlive(child.pid) : false;
      if (remaining) signalGroup(child.pid, 'SIGKILL');
      observation.cleanup = { reaped: true, groupAliveAfterClose: remaining, groupAliveAfterCleanup: child.pid ? groupAlive(child.pid) : false };
      resolve(observation);
    });
  });
  const terminate = async () => {
    if (!finished && child.pid) signalGroup(child.pid, 'SIGKILL');
    return done;
  };
  return { child, observation, ready, done, terminate, send: message => new Promise((resolve, reject) => child.send(message, e => e ? reject(e) : resolve())) };
}

let abortInstalled = false;
function installFixtureAbort() {
  if (abortInstalled) return;
  abortInstalled = true;
  let aborting = false;
  for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => {
    if (aborting) return;
    aborting = true;
    void (async () => {
      await Promise.allSettled([...activeChildren].map(c => c.terminate()));
      for (const root of ownedRoots) fs.rmSync(root, { recursive: true, force: true });
      process.exit(signal === 'SIGTERM' ? 143 : 130);
    })();
  });
}

export function fixture(t, prefix, { exists = true } = {}) {
  installFixtureAbort();
  const runRoot = process.env.NX88_RUN_ROOT || os.tmpdir();
  fs.mkdirSync(runRoot, { recursive: true });
  const root = fs.mkdtempSync(path.join(runRoot, 'nx88-'));
  ownedRoots.add(root);
  const file = path.join(root, 'lessons with spaces.md');
  if (exists) fs.writeFileSync(file, prefix);
  const children = [];
  const start = performance.now();
  const initial = { exists, prefixBase64: Buffer.from(prefix).toString('base64'), entries: fs.readdirSync(root) };
  const evidence = process.env.NX88_EVIDENCE_DIR;
  const recordFile = evidence ? path.join(evidence, t.name.replace(/[^a-zA-Z0-9_-]/g, '_') + '.json') : null;
  const persist = record => {
    if (recordFile) { fs.mkdirSync(evidence, { recursive: true }); fs.writeFileSync(recordFile, JSON.stringify(record, null, 2) + '\n'); }
  };
  persist({ name: t.name, root, initial, state: 'running', children: [] });
  t.after(async () => {
    for (const child of children) await child.terminate();
    const entries = fs.readdirSync(root, { recursive: true });
    fs.rmSync(root, { recursive: true, force: true });
    ownedRoots.delete(root);
    const record = { name: t.name, root, initial, state: 'complete', durationMs: performance.now() - start, children: children.map(c => c.observation),
      cleanup: { entriesBeforeRemoval: entries, rootRemoved: !fs.existsSync(root), allChildrenReaped: children.every(c => c.observation.cleanup?.reaped && !c.observation.cleanup?.groupAliveAfterCleanup) },
      resources: process.resourceUsage(), memoryLimitations: 'Child self-report maxRSS and 25ms /proc sampling; short-lived peaks between samples and aggregate simultaneous RSS are not measured.' };
    persist(record);
    t.diagnostic(JSON.stringify({ name: record.name, cleanup: record.cleanup, children: children.map(c => ({ pid: c.observation.pid, exit: c.observation.exit,
      signal: c.observation.signal, durationMs: c.observation.durationMs, sampledPeakRssKiB: c.observation.sampledPeakRssKiB })), evidence: evidence || null }));
    assert.ok(record.cleanup.rootRemoved, 'owned scratch root was removed');
    assert.ok(record.cleanup.allChildrenReaped, 'all owned children and process groups were reaped');
  });
  const launch = (args, options) => {
    const child = startChild(args, options);
    children.push(child);
    activeChildren.add(child);
    void child.done.then(() => {
      activeChildren.delete(child);
      if (args.includes(CLI_GUARD)) {
        try { child.observation.consumerTrace = JSON.parse(fs.readFileSync(path.join(root, 'cli-trace.json'), 'utf8')); }
        catch (e) { child.observation.traceError = errorInfo(e); }
      }
      persist({ name: t.name, root, initial, state: 'running', children: children.map(c => c.observation) });
    });
    return child;
  };
  return { root, file, children, initial, launch,
    scenario(mode, config = {}) { return launch([SCENARIO, mode, root, JSON.stringify(config)], { ipc: mode === 'writer' || mode === 'holder' }); },
    cli(args, inputs = []) { return launch(['--import', CLI_GUARD, CONSUMER, ...args], { env: { NX88_SCRATCH_ROOT: root, NX88_SCRATCH_FILE: file, NX88_READ_INPUTS: JSON.stringify(inputs) } }); },
  };
}

export async function scenarioResult(child) {
  const observed = await child.done;
  assert.equal(observed.spawnError, null, 'child spawned');
  assert.equal(observed.timedOut, false, 'child met its deadline');
  assert.equal(observed.signal, null, 'child exited without a signal');
  assert.equal(observed.exit, 0, `scenario completed: ${observed.stderr}`);
  const result = JSON.parse(observed.stdout);
  assert.equal(result.uncaught, undefined, 'no uncaught exception');
  assert.equal(result.unhandled, undefined, 'no unhandled rejection');
  assert.equal(result.aborted, undefined, 'scenario was not aborted');
  if (result.trace) {
    assert.deepEqual(result.trace.openDescriptors, [], 'consumer closes every descriptor');
    assert.deepEqual(result.trace.locks, [], 'consumer releases every owned lock');
  }
  return result;
}
