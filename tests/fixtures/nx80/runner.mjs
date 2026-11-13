import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cgroupProcs, fixtureMemory } from './memory.mjs';
export const root = fileURLToPath(new URL('../../../', import.meta.url));
export const inventory = JSON.parse(fs.readFileSync(new URL('./inventory.json', import.meta.url)));
export function childEnv(extra = {}) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith('NODE_TEST_') || key === 'NODE_OPTIONS' || key === 'TEST_DB_URL' || /^(?:TEST_NAME_PATTERN|TEST_SKIP_PATTERN|TEST_ONLY)$/.test(key) || /^(?:NX80_INTERRUPT|NX80_NEGATIVE|NX80_TRACE)$/.test(key)) delete env[key];
  }
  return { ...env, ...extra };
}
export async function deadline(promise, label, ms = 10000) {
  let timer;
  try { return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label}: deadline ${ms}ms`)), ms); })]); }
  finally { clearTimeout(timer); }
}
export async function until(predicate, label, ms = 3000) {
  const end = performance.now() + ms;
  while (!await predicate()) {
    assert.ok(performance.now() < end, `${label}: observable state deadline`);
    await new Promise(resolve => setTimeout(resolve, 5));
  }
}
const memoryFields = ['memory.current', 'memory.peak', 'memory.max', 'memory.events'];
export function cgroup() {
  if (process.platform === 'darwin') return { ...Object.fromEntries(memoryFields.map(name => [name, null])), memoryEvidence: 'unavailable-on-darwin' };
  const result = {};
  for (const name of memoryFields) {
    try { result[name] = fs.readFileSync('/sys/fs/cgroup/' + name, 'utf8').trim(); }
    catch (error) { result[name] = { unavailable: error.code }; }
  }
  return result;
}
function processes() {
  const result = [];
  try {
    if (process.platform === 'darwin') {
      const output = execFileSync('/bin/ps', ['-axo', 'pid,ppid,pgid,rss,stat,lstart'], { encoding: 'utf8', timeout: 2000, maxBuffer: 8 * 1024 * 1024 });
      for (const line of output.trim().split('\n').slice(1)) {
        const fields = line.trim().split(/\s+/);
        if (fields.length < 10 || !/^\d+$/.test(fields[0])) throw new Error('Invalid process evidence row');
        result.push({ pid: +fields[0], parent: +fields[1], group: +fields[2], rss: +fields[3] * 1024, state: fields[4], start: fields.slice(5).join(' ') });
      }
      return result;
    }
    for (const name of fs.readdirSync('/proc')) {
      if (!/^\d+$/.test(name)) continue;
      try {
        const stat = fs.readFileSync(`/proc/${name}/stat`, 'utf8').replace(/^\d+ \(.*\) /, '').split(' ');
        const status = fs.readFileSync(`/proc/${name}/status`, 'utf8');
        result.push({ pid: +name, parent: +stat[1], group: +stat[2], state: stat[0], start: stat[19], rss: +(status.match(/^VmRSS:\s+(\d+)/m)?.[1] || 0) * 1024 });
      } catch (error) { if (error.code !== 'ENOENT' && error.code !== 'ESRCH') throw error; }
    }
  } catch (error) { return { unavailable: error.code || error.message }; }
  return result;
}
function tree(all, pid, owned = new Map()) {
  if (!Array.isArray(all)) return all;
  const ids = new Set([pid, ...all.filter(p => owned.get(p.pid) === p.start).map(p => p.pid)]);
  let size;
  do { size = ids.size; for (const p of all) if (ids.has(p.parent) || p.group === pid) ids.add(p.pid); } while (ids.size !== size);
  return all.filter(p => ids.has(p.pid));
}
export const processTree = pid => tree(processes(), pid);
function readLines(file) {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
}
function memoryDelta(before, after) {
  if (typeof before['memory.events'] !== 'string' || typeof after['memory.events'] !== 'string') return null;
  const parse = value => Object.fromEntries(value.split('\n').map(line => { const [name, n] = line.trim().split(/\s+/); return [name, Number(n)]; }));
  const a = parse(before['memory.events']), b = parse(after['memory.events']);
  return Object.fromEntries(Object.entries(b).map(([key, value]) => [key, value - (a[key] || 0)]));
}
const outputRoots = new Set(), activeRuns = new Set();
function stopRuns(signal) {
  process.exitCode = signal === 'SIGTERM' ? 143 : 130;
  for (const controller of activeRuns) controller.abort(new Error(signal));
}
const onTerm = () => stopRuns('SIGTERM'), onInt = () => stopRuns('SIGINT');
function registerRun(controller) {
  if (!activeRuns.size) { process.on('SIGTERM', onTerm); process.on('SIGINT', onInt); }
  activeRuns.add(controller);
  return () => {
    activeRuns.delete(controller);
    if (!activeRuns.size) { process.off('SIGTERM', onTerm); process.off('SIGINT', onInt); }
  };
}
function removeEmptyOutput(out) {
  if (!outputRoots.has(out)) return;
  try { fs.rmdirSync(out); outputRoots.delete(out); }
  catch (error) { if (!['ENOENT', 'ENOTEMPTY', 'EEXIST'].includes(error.code)) throw error; }
}
export async function runFile(file, { out = outputRoot(), label = path.basename(file), extraEnv = {}, expected = inventory[file], timeoutMs = 220000, signal } = {}) {
  assert.ok(timeoutMs > 0 && timeoutMs <= 230000, 'child work plus bounded teardown fits 240s');
  assert.equal(path.basename(label), label, 'label stays inside its owned root');
  fs.mkdirSync(out, { recursive: true });
  const runRoot = fs.mkdtempSync(path.join(out, label + '-'));
  const scratch = path.join(runRoot, 'tmp'), evidenceRoot = path.join(runRoot, 'evidence');
  fs.mkdirSync(scratch); fs.mkdirSync(evidenceRoot);
  const tapPath = path.join(evidenceRoot, 'child.tap');
  const eventPath = path.join(evidenceRoot, 'worker.jsonl');
  const tracePath = path.join(evidenceRoot, 'trace.jsonl');
  const samplesPath = path.join(evidenceRoot, 'resources.jsonl');
  // Each invocation already owns a fresh OS process. An additional test worker
  // duplicates loaders and runtime state without providing another boundary.
  const args = ['--import', './tests/net/register.mjs', '--import', './tests/fixtures/nx80/observe.mjs', '--test', '--test-isolation=none', '--test-concurrency=1', '--test-reporter=tap', '--test-reporter-destination=stdout', '--test-reporter=./tests/fixtures/nx80/reporter.mjs', '--test-reporter-destination=' + eventPath, file];
  const env = childEnv({ ...extraEnv, NX80_TRACE: tracePath, TMPDIR: scratch, TMP: scratch, TEMP: scratch });
  const startedAt = new Date().toISOString(), start = performance.now(), cgroupBefore = cgroup();
  const fd = fs.openSync(tapPath, 'w');
  let child;
  try { child = spawn(process.execPath, args, { cwd: root, env, detached: true, stdio: ['ignore', fd, fd] }); }
  finally { fs.closeSync(fd); }
  const lifecycle = [{ event: 'spawn', pid: child.pid, atMs: performance.now() - start }];
  const exits = new Promise(resolve => child.once('exit', (exit, signal) => { lifecycle.push({ event: 'exit', exit, signal, atMs: performance.now() - start }); resolve({ exit, signal }); }));
  const closes = new Promise(resolve => {
    child.once('error', error => { lifecycle.push({ event: 'spawn-error', message: error.message }); resolve({ exit: null, signal: null, error: error.message }); });
    child.once('close', (exit, signal) => { lifecycle.push({ event: 'close', exit, signal, atMs: performance.now() - start }); resolve({ exit, signal }); });
  });
  let cgroupShared = false, cgroupSoleTenantPeak = 0;
  let rssPeak = 0, memoryCurrentPeak = process.platform === 'darwin' ? null : 0, timedOut = false, cancelled = false;
  const owned = new Map(), forced = [], telemetryErrors = [], teardownErrors = [];
  const membersOwned = () => {
    const all = processes();
    return Array.isArray(all) ? all.filter(p => (child.pid && p.group === child.pid) || owned.get(p.pid) === p.start) : all;
  };
  const sample = () => {
    try {
      const members = tree(processes(), child.pid, owned);
      if (!Array.isArray(members)) throw new Error('process-tree evidence unavailable: ' + JSON.stringify(members));
      for (const p of members) owned.set(p.pid, p.start);
      const group = cgroup();
      const cgroupPids = cgroupProcs();
      const scoped = fixtureMemory(members, cgroupPids, group['memory.current']);
      rssPeak = Math.max(rssPeak, scoped.rss);
      cgroupShared ||= scoped.cgroupShared;
      if (scoped.cgroupSoleTenantCurrent !== null) cgroupSoleTenantPeak = Math.max(cgroupSoleTenantPeak, scoped.cgroupSoleTenantCurrent);
      if (memoryCurrentPeak !== null) memoryCurrentPeak = Math.max(memoryCurrentPeak, Number(group['memory.current']) || 0);
      fs.appendFileSync(samplesPath, JSON.stringify({ atMs: performance.now() - start, members, cgroup: group, cgroupPids, ...scoped }) + '\n');
    } catch (error) { telemetryErrors.push(error.message); }
  };
  const signalOwned = signal => {
    // The process group remains ours even if its leader exits before a sample.
    if (child.pid) {
      try { process.kill(-child.pid, signal); forced.push({ group: child.pid, signal }); }
      catch (error) { if (error.code !== 'ESRCH') teardownErrors.push(error.message); }
    }
    const members = membersOwned();
    if (!Array.isArray(members)) { teardownErrors.push('Cannot identify owned descendants for teardown'); return; }
    for (const p of members) {
      try { process.kill(p.pid, signal); forced.push({ pid: p.pid, signal }); }
      catch (error) { if (error.code !== 'ESRCH') teardownErrors.push(error.message); }
    }
  };
  const controller = new AbortController(), unregister = registerRun(controller);
  const onAbort = () => controller.abort(signal.reason);
  if (signal?.aborted) onAbort(); else signal?.addEventListener('abort', onAbort, { once: true });
  const cancellation = new Promise(resolve => {
    const abort = () => resolve({ cancelled: true });
    if (controller.signal.aborted) abort(); else controller.signal.addEventListener('abort', abort, { once: true });
  });
  sample();
  const sampling = setInterval(sample, 100);
  let status, remainingBeforeCleanup, remainingAfterCleanup;
  try {
    try {
      status = await deadline(Promise.race([closes, cancellation]), file, timeoutMs);
      cancelled = status.cancelled === true;
    } catch (error) { timedOut = true; lifecycle.push({ event: 'deadline', error: error.message }); }
    if (cancelled || timedOut) {
      lifecycle.push({ event: cancelled ? 'cancel' : 'terminate', atMs: performance.now() - start });
      signalOwned('SIGTERM');
      try { status = await deadline(closes, 'TERM reap', 3000); }
      catch { signalOwned('SIGKILL'); status = await deadline(closes, 'KILL reap', 3000); }
    }
    if (!status.error) await deadline(exits, 'child exit event', 1000);
    sample();
    remainingBeforeCleanup = membersOwned();
    if (Array.isArray(remainingBeforeCleanup) && remainingBeforeCleanup.length) {
      signalOwned('SIGTERM');
      try { await until(() => { const members = membersOwned(); return Array.isArray(members) && !members.length; }, 'descendant reaping', 3000); }
      catch { signalOwned('SIGKILL'); await until(() => { const members = membersOwned(); return Array.isArray(members) && !members.length; }, 'killed descendant reaping', 3000); }
    }
  } catch (error) {
    teardownErrors.push(error.message);
    signalOwned('SIGKILL');
    try { status = await deadline(closes, 'final KILL reap', 1000); } catch (error) { teardownErrors.push(error.message); }
  } finally {
    clearInterval(sampling); sample();
    remainingAfterCleanup = membersOwned();
    signal?.removeEventListener('abort', onAbort); unregister();
  }
  status ||= { exit: null, signal: null, error: 'child status unavailable' };
  const read = file => { try { return readLines(file); } catch (error) { telemetryErrors.push(error.message); return []; } };
  const tap = fs.readFileSync(tapPath, 'utf8'), events = read(eventPath), trace = read(tracePath);
  const names = [...tap.matchAll(/^(?:ok|not ok) \d+ - (.+)$/gm)].map(m => m[1]);
  const counts = Object.fromEntries([...tap.matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$/gm)].map(m => [m[1], +m[2]]));
  const errors = [];
  if (status.exit !== 0 || status.signal || status.error) errors.push('child exit/signal');
  if (timedOut || cancelled || forced.length) errors.push('deadline/forced termination');
  if (!expected || JSON.stringify(names) !== JSON.stringify(expected)) errors.push('missing/changed named inventory');
  if (!/^1\.\.[1-9]\d*$/m.test(tap) || counts.tests !== expected?.length || counts.pass !== expected?.length || counts.fail !== 0 || counts.skipped !== 0 || counts.todo !== 0 || counts.cancelled !== 0) errors.push('incomplete/failing TAP counts');
  if (/^not ok |^(?:ok|not ok) \d+[^\n]*# (?:SKIP|TODO)\b/im.test(tap)) errors.push('failing/skipped TAP');
  const passes = events.filter(e => e.type === 'test:pass' && e.data.nesting === 0).map(e => e.data.name);
  if (JSON.stringify(passes) !== JSON.stringify(expected)) errors.push('incomplete worker results');
  if (!lifecycle.some(e => e.event === 'exit') || !lifecycle.some(e => e.event === 'close')) errors.push('missing exit/close event');
  if (!Array.isArray(remainingAfterCleanup)) errors.push('descendant telemetry unavailable');
  else if (remainingAfterCleanup.length) errors.push('owned descendants survived');
  if (telemetryErrors.length) errors.push('telemetry failed');
  if (teardownErrors.length) errors.push('teardown failed');
  if (rssPeak > 6656 * 1024 * 1024 || cgroupSoleTenantPeak > 6656 * 1024 * 1024) errors.push('cgroup memory budget');
  if (trace.some(e => e.event === 'boot-ready' && (e.driver !== 'pglite' || e.directory !== 'memory' || e.health !== 200 || e.ports.game === 0 || e.ports.admin === 0 || e.counts.accounts !== 0 || e.counts.clubs !== 0 || e.queue.reserved !== 0 || e.queue.queued !== 0 || e.previousIdentity.identity !== null))) errors.push('fixture identity/readiness/isolation');
  const boots = trace.filter(e => e.event === 'boot-ready');
  if (boots.length !== trace.filter(e => e.event === 'stop-complete').length) errors.push('unfinished stop');
  const cgroupAfter = cgroup(), memoryEventsDelta = memoryDelta(cgroupBefore, cgroupAfter);
  const workerSignals = events.filter(e => e.type === 'test:fail').map(e => e.data.details?.error?.signal || e.data.details?.signal).filter(Boolean);
  // Cgroup counters include siblings: retain their delta without attributing a
  // sibling's OOM event to a child that reported an assertion failure.
  const classification = !errors.length ? null : timedOut || cancelled ? 'timeout' : status.signal === 'SIGKILL' || workerSignals.includes('SIGKILL') ? 'resource_kill' : 'assertion';
  const failingSubtests = [...new Set([...events.filter(e => e.type === 'test:fail').map(e => e.data.name), ...[...tap.matchAll(/^\s*not ok \d+ - (.+)$/gm)].map(m => m[1]), ...(expected || []).filter(name => !passes.includes(name))])];
  const tapTail = tap.trimEnd().split('\n').slice(-60);
  const memoryEvidence = process.platform === 'darwin' ? 'unavailable-on-darwin' : typeof cgroupAfter['memory.events'] === 'string' ? 'linux-cgroup' : 'unavailable-on-linux';
  const diagnostics = { classification, failingSubtests, exit: status.exit, signal: status.signal, workerSignals, rssPeak, cgroupShared, cgroupSoleTenantPeak, memoryEvidence, memoryEventsDelta, tapTail };
  const result = { file, label, command: [process.execPath, ...args], startedAt, durationMs: performance.now() - start, pid: child.pid, ...status, timedOut, cancelled, forced, runRoot, scratch, evidenceRoot, scratchOwner: process.pid, names, counts, errors, ok: errors.length === 0, classification, diagnostics, lifecycle, rssPeak, memoryCurrentPeak, cgroupShared, cgroupSoleTenantPeak, memoryEvidence, memoryEventsDelta, cgroupBefore, cgroupAfter, telemetryErrors, teardownErrors, ownedPids: [...owned.keys()], remainingBeforeCleanup, remainingAfterCleanup, boots, paths: { tap: tapPath, events: eventPath, trace: tracePath, resources: samplesPath }, events, trace };
  fs.rmSync(scratch, { recursive: true, force: true });
  result.retained = !result.ok && !cancelled;
  if (result.retained) fs.writeFileSync(path.join(evidenceRoot, 'result.json'), JSON.stringify(result, null, 2) + '\n');
  else fs.rmSync(runRoot, { recursive: true, force: true });
  removeEmptyOutput(out);
  // Explicit durable matrix output is separate from disposable run directories.
  if (process.env.NX80_RESULTS) fs.appendFileSync(process.env.NX80_RESULTS, JSON.stringify(result) + '\n');
  return result;
}
export function assertPassed(result) {
  const d = result.diagnostics;
  assert.deepEqual(result.errors, [], `${result.file}: ${d.classification}; subtests: ${d.failingSubtests.join('; ')}\nexit=${d.exit} signal=${d.signal} peak RSS=${d.rssPeak}; memory.events delta=${JSON.stringify(d.memoryEventsDelta)} (${d.memoryEvidence})\nlast 60 TAP lines:\n${d.tapTail.join('\n')}\nevidence: ${result.paths.tap}`);
}
export function outputRoot() {
  const base = process.env.NX80_EVIDENCE || path.join(os.tmpdir(), 'nx80-evidence');
  // A caller may explicitly choose an evidence container. The default is a
  // unique top-level directory, without a shared fixed-name parent.
  if (process.env.NX80_EVIDENCE) fs.mkdirSync(base, { recursive: true });
  const out = fs.mkdtempSync(process.env.NX80_EVIDENCE ? path.join(base, 'regression-') : base + '-');
  outputRoots.add(out);
  return out;
}
