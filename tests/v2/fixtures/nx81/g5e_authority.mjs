// Dedicated G5e/NX81 measurement driver, not an alternative authority oracle.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';

export const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
export const ORIGINAL = 'tests/v2/g5e_authority.test.mjs';
export const REGRESSION = 'tests/v2/nx81_authority_fixture_lifetime.test.mjs';
export const ORACLE = 'server/test/g5_running_parity.test.js';
export const ORACLE_NAME = 'G5e E1 real migrated online/solo grid: accepted G9 use prediction, partial/fill, paid/free, replay/conflict and ownership';
export const REGRESSION_NAMES = [
  'NX81 cancellation at the live allocation barrier is followed by a complete fresh consumer',
  'NX81 substantive child assertion failure rejects the acceptance result',
  'NX81 early nonzero child exit rejects the acceptance result',
  'NX81 zero exit without an oracle result rejects the acceptance result',
  'NX81 late nonzero exit after the complete oracle rejects the acceptance result',
];

export function cleanEnvironment(source = process.env) {
  return Object.fromEntries(Object.entries(source).filter(([key]) =>
    key !== 'NODE_OPTIONS' && !key.startsWith('NODE_TEST_') &&
    !/^TEST_(?:FILTER|NAME_PATTERN|SKIP_PATTERN|ONLY)$/.test(key)));
}

export function argvFor(file, observe = false) {
  return [
    ...(file.startsWith('tests/') ? ['--import', './tests/net/register.mjs'] : []),
    ...(observe ? ['--import', './tests/v2/fixtures/nx81/observe.mjs'] : []),
    '--test', '--test-concurrency=1', '--test-reporter=tap', file,
  ];
}

export function inventory(tap) {
  const count = name => Number([...tap.matchAll(new RegExp('^# ' + name + ' (\\d+)$', 'gm'))].at(-1)?.[1] ?? NaN);
  return {
    names: [...tap.matchAll(/^(?:not )?ok \d+ - (.*)$/gm)].map(match => match[1]),
    passedNames: [...tap.matchAll(/^ok \d+ - (.*)$/gm)].map(match => match[1]),
    tests: count('tests'), pass: count('pass'), fail: count('fail'),
    cancelled: count('cancelled'), skipped: count('skipped'), todo: count('todo'),
    plans: [...tap.matchAll(/^1\.\.(\d+)$/gm)].map(match => Number(match[1])),
    directives: [...tap.matchAll(/^(?:not )?ok \d+ - .*# (?:SKIP|TODO)\b.*$/gmi)].map(match => match[0]),
  };
}

export function requireComplete(result, names) {
  assert.equal(result.spawnError, null, 'child spawn or cleanup error');
  assert.equal(result.code, 0, 'child nonzero exit');
  assert.equal(result.signal, null, 'child signal');
  assert.equal(result.timedOut, false, 'child deadline');
  assert.equal(result.forcedCleanup, false, 'child required forced cleanup');
  assert.deepEqual(result.leaks, [], 'owned descendants must have exited and been reaped');
  assert.deepEqual(result.inventory.names, names, 'full named-test inventory');
  assert.deepEqual(result.inventory.passedNames, names, 'all named assertions execute successfully');
  assert.equal(result.inventory.tests, names.length, 'test count');
  assert.equal(result.inventory.pass, names.length, 'pass count');
  for (const key of ['fail', 'cancelled', 'skipped', 'todo']) assert.equal(result.inventory[key], 0, key);
  assert.deepEqual(result.inventory.directives, [], 'no skipped or unfinished assertions');
  assert.deepEqual(result.inventory.plans, [names.length], 'complete TAP plan');
}

function proc(pid) {
  try {
    const base = '/proc/' + pid;
    const stat = fs.readFileSync(base + '/stat', 'utf8').split(') ')[1].split(' ');
    const status = fs.readFileSync(base + '/status', 'utf8');
    return { pid, ppid: Number(stat[1]), state: stat[0], birth: stat[19],
      rss: Number(/^VmRSS:\s+(\d+)/m.exec(status)?.[1] ?? 0) * 1024 };
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ESRCH') return null;
    throw error;
  }
}

function tree(pid) {
  const rows = [], pending = [pid], seen = new Set();
  while (pending.length) {
    const next = pending.pop();
    if (seen.has(next)) continue;
    seen.add(next);
    const row = proc(next);
    if (!row) continue;
    rows.push(row);
    try {
      const text = fs.readFileSync('/proc/' + next + '/task/' + next + '/children', 'utf8').trim();
      if (text) pending.push(...text.split(/\s+/).map(Number));
    } catch (error) { if (error.code !== 'ENOENT' && error.code !== 'ESRCH') throw error; }
  }
  return rows;
}

export function cgroup() {
  return Object.fromEntries(['memory.current', 'memory.peak', 'memory.events', 'memory.max'].map(name => {
    try { return [name, fs.readFileSync('/sys/fs/cgroup/' + name, 'utf8').trim()]; }
    catch (error) { return [name, { unavailable: error.code }]; }
  }));
}

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const sameProcess = row => proc(row.pid)?.birth === row.birth;

async function terminateOwned(known, events) {
  // Descendants first, so the still-live runner can reap its own children.
  const rows = [...known.values()].reverse();
  for (const signal of ['SIGTERM', 'SIGKILL']) {
    for (const row of rows) if (sameProcess(row)) {
      try { process.kill(row.pid, signal); events.push({ event: 'cleanup-signal', pid: row.pid, signal }); }
      catch (error) { if (error.code !== 'ESRCH') throw error; }
      const reapUntil = performance.now() + 500;
      while (sameProcess(row) && performance.now() < reapUntil) await pause(20);
    }
    const until = performance.now() + 2000;
    while (rows.some(sameProcess) && performance.now() < until) await pause(20);
    if (!rows.some(sameProcess)) return;
  }
}

let abortReason = null;
export const parentAborted = () => abortReason;

export async function runFile({ file = ORIGINAL, mode = 'normal', label = mode,
  evidenceDir = process.env.NX81_EVIDENCE_DIR, extraEnv = {}, observe = file === ORIGINAL,
  cancelAtAllocation = false, deadlineMs = 240000 } = {}) {
  assert.ok(deadlineMs > 0 && deadlineMs <= 300000);
  assert.equal(abortReason, null, 'do not launch more children after a parent abort');
  const persistent = Boolean(evidenceDir);
  const parent = evidenceDir || os.tmpdir();
  fs.mkdirSync(parent, { recursive: true });
  const scratch = fs.mkdtempSync(path.join(parent, 'nx81-'));
  const traceFile = path.join(scratch, 'workers.jsonl');
  const args = argvFor(file, observe);
  const env = { ...cleanEnvironment({ ...process.env, ...extraEnv }),
    NX81_CONTROL_MODE: mode, NX81_TRACE_DIR: scratch };
  const started = performance.now(), known = new Map(), events = [], samples = [];
  let output = '', stderr = '', timedOut = false, forcedCleanup = false, cancellation = null;
  let parentSignal = null, spawnError = null, closing = false, cleanupPromise = null;
  const before = cgroup();
  const child = spawn(process.execPath, args, { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  events.push({ event: 'spawn', pid: child.pid, command: [process.execPath, ...args] });
  child.stdout.on('data', data => { output += data; });
  child.stderr.on('data', data => { stderr += data; });
  child.on('error', error => { spawnError = String(error); });
  const trace = () => fs.existsSync(traceFile)
    ? fs.readFileSync(traceFile, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line)) : [];
  const sample = () => {
    const processes = tree(child.pid);
    for (const row of processes) known.set(row.pid, row);
    const memory = cgroup();
    samples.push({ ms: performance.now() - started, processes,
      treeRss: processes.reduce((sum, row) => sum + row.rss, 0), cgroup: memory });
    if (cancelAtAllocation && !cancellation) {
      const live = trace().find(event => event.event === 'test-start' && event.name === ORACLE_NAME);
      const worker = live && processes.find(row => row.pid === live.pid && row.rss >= 256 * 1024 * 1024);
      if (worker) {
        cancellation = { event: 'controlled-cancel', pid: worker.pid, rss: worker.rss,
          barrier: 'original oracle started; worker RSS >= 256 MiB', ms: performance.now() - started };
        events.push(cancellation);
        process.kill(worker.pid, 'SIGTERM');
      }
    }
  };
  sample();
  const interval = setInterval(sample, 50);
  const requestCleanup = reason => {
    if (closing) return;
    closing = true;
    forcedCleanup = true;
    events.push({ event: reason, ms: performance.now() - started });
    for (const row of tree(child.pid)) known.set(row.pid, row);
    cleanupPromise = terminateOwned(known, events).catch(error => { spawnError ||= String(error); });
  };
  const timeout = setTimeout(() => { timedOut = true; requestCleanup('deadline'); }, deadlineMs);
  const onTerm = () => { abortReason = parentSignal = 'SIGTERM'; requestCleanup('parent-abort'); };
  const onInt = () => { abortReason = parentSignal = 'SIGINT'; requestCleanup('parent-abort'); };
  process.on('SIGTERM', onTerm);
  process.on('SIGINT', onInt);
  let code, signal;
  try {
    ({ code, signal } = await new Promise(resolve => child.once('close', (code, signal) => {
      events.push({ event: 'close', pid: child.pid, code, signal, ms: performance.now() - started });
      resolve({ code, signal });
    })));
    clearInterval(interval);
    clearTimeout(timeout);
    await cleanupPromise;
    // close has reaped the immediate child. The identity check also catches
    // a worker surviving the runner, including a zombie awaiting reaping.
    const remaining = [...known.values()].filter(sameProcess);
    if (remaining.length) {
      forcedCleanup = true;
      await terminateOwned(known, events);
    }
    const leaks = [...known.values()].filter(sameProcess);
    const workers = trace();
    const result = { file, mode, label, command: [process.execPath, ...args], code, signal,
      durationMs: performance.now() - started, timedOut, forcedCleanup, cancellation, spawnError,
      inventory: inventory(output), pids: [...known.values()], events, workers, leaks,
      scratch: { path: scratch, ownerPid: process.pid, persistent },
      cgroupBefore: before, cgroupAfter: cgroup(),
      treeRssPeak: Math.max(0, ...samples.map(row => row.treeRss)),
      cgroupCurrentPeak: Math.max(0, ...samples.map(row => Number(row.cgroup['memory.current']) || 0)),
      stdout: output, stderr, evidence: persistent ? path.join(scratch, 'result.json') : null };
    if (persistent) {
      fs.writeFileSync(path.join(scratch, 'stdout.tap'), output);
      fs.writeFileSync(path.join(scratch, 'stderr.txt'), stderr);
      fs.writeFileSync(path.join(scratch, 'samples.json.gz'), gzipSync(JSON.stringify(samples)));
      fs.writeFileSync(result.evidence, JSON.stringify(result, null, 2) + '\n');
    }
    return result;
  } finally {
    clearInterval(interval);
    clearTimeout(timeout);
    process.removeListener('SIGTERM', onTerm);
    process.removeListener('SIGINT', onInt);
    if (!persistent) fs.rmSync(scratch, { recursive: true, force: true });
    if (parentSignal) {
      process.exitCode = parentSignal === 'SIGTERM' ? 143 : 130;
      throw new Error('NX81 parent abort after owned cleanup: ' + parentSignal);
    }
  }
}

export async function beginContender() {
  const command = [process.execPath, path.join(ROOT, 'tests/v2/fixtures/nx81/contender.mjs')];
  const before = cgroup(), events = [];
  const child = spawn(command[0], command.slice(1), { cwd: ROOT, env: cleanEnvironment(),
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  let stderr = '';
  child.stderr.on('data', data => { stderr += data; });
  const closed = new Promise(resolve => child.once('close', (code, signal) => resolve({ code, signal })));
  const ready = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { child.kill('SIGTERM'); reject(new Error('NX81 contender barrier deadline')); }, 10000);
    child.once('error', error => { clearTimeout(timer); reject(error); });
    child.once('close', (code, signal) => { clearTimeout(timer); reject(new Error(`NX81 contender closed before barrier: ${code}/${signal}`)); });
    child.once('message', message => { clearTimeout(timer); events.push(message); resolve(message); });
  });
  assert.equal(ready.event, 'ready');
  assert.equal(ready.bytes, 16 * 1024 * 1024);
  const identity = proc(child.pid);
  return { pid: child.pid, ready, command, cgroupBefore: before,
    async release() {
      child.on('message', message => events.push(message));
      child.send('release');
      let timedOut = false;
      const timer = setTimeout(() => { timedOut = true; child.kill('SIGTERM'); }, 10000);
      const result = await closed;
      clearTimeout(timer);
      assert.equal(timedOut, false, 'contender must release without forced cleanup');
      assert.deepEqual(result, { code: 0, signal: null });
      assert.equal(sameProcess(identity), false, 'contender reaped');
      assert.equal(stderr, '');
      assert.equal(events.at(-1).event, 'released');
      return { ...result, pid: child.pid, events, stderr, cgroupAfter: cgroup(), command };
    },
  };
}
