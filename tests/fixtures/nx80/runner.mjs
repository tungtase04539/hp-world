import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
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
export function cgroup() {
  const result = {};
  for (const name of ['memory.current', 'memory.peak', 'memory.max', 'memory.events']) {
    try { result[name] = fs.readFileSync('/sys/fs/cgroup/' + name, 'utf8').trim(); }
    catch (error) { result[name] = { unavailable: error.code }; }
  }
  return result;
}
function processes() {
  const result = [];
  try {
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
function tree(all, pid) {
  if (!Array.isArray(all)) return all;
  const ids = new Set([pid]);
  let size;
  do { size = ids.size; for (const p of all) if (ids.has(p.parent) || p.group === pid) ids.add(p.pid); } while (ids.size !== size);
  return all.filter(p => ids.has(p.pid));
}
export const processTree = pid => tree(processes(), pid);
function readLines(file) {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
}
export async function runFile(file, { out, label = path.basename(file), extraEnv = {}, expected = inventory[file], timeoutMs = 220000 } = {}) {
  assert.ok(timeoutMs > 0 && timeoutMs <= 230000, 'child work plus bounded teardown fits 240s');
  fs.mkdirSync(out, { recursive: true });
  const scratch = fs.mkdtempSync(path.join(out, label + '-'));
  const tapPath = path.join(scratch, 'child.tap');
  const eventPath = path.join(scratch, 'worker.jsonl');
  const tracePath = path.join(scratch, 'trace.jsonl');
  const samplesPath = path.join(scratch, 'resources.jsonl');
  const args = ['--import', './tests/net/register.mjs', '--import', './tests/fixtures/nx80/observe.mjs', '--test', '--test-concurrency=1', '--test-reporter=tap', '--test-reporter-destination=stdout', '--test-reporter=./tests/fixtures/nx80/reporter.mjs', '--test-reporter-destination=' + eventPath, file];
  const env = childEnv({ ...extraEnv, NX80_TRACE: tracePath, TMPDIR: scratch });
  const startedAt = new Date().toISOString(), start = performance.now();
  const fd = fs.openSync(tapPath, 'w');
  const child = spawn(process.execPath, args, { cwd: root, env, detached: true, stdio: ['ignore', fd, fd] });
  fs.closeSync(fd);
  const lifecycle = [{ event: 'spawn', pid: child.pid, atMs: performance.now() - start }];
  const exits = new Promise(resolve => child.once('exit', (exit, signal) => { lifecycle.push({ event: 'exit', exit, signal, atMs: performance.now() - start }); resolve({ exit, signal }); }));
  const closes = new Promise(resolve => {
    child.once('error', error => { lifecycle.push({ event: 'spawn-error', message: error.message }); resolve({ exit: null, signal: null, error: error.message }); });
    child.once('close', (exit, signal) => { lifecycle.push({ event: 'close', exit, signal, atMs: performance.now() - start }); resolve({ exit, signal }); });
  });
  let rssPeak = 0, memoryCurrentPeak = 0, timedOut = false;
  const owned = new Map(), forced = [], telemetryErrors = [];
  const sample = () => {
    try {
      const members = tree(processes(), child.pid);
      if (Array.isArray(members)) for (const p of members) owned.set(p.pid, p.start);
      const group = cgroup();
      rssPeak = Math.max(rssPeak, Array.isArray(members) ? members.reduce((n, p) => n + p.rss, 0) : 0);
      memoryCurrentPeak = Math.max(memoryCurrentPeak, Number(group['memory.current']) || 0);
      fs.appendFileSync(samplesPath, JSON.stringify({ atMs: performance.now() - start, members, cgroup: group }) + '\n');
    } catch (error) { telemetryErrors.push(error.message); }
  };
  sample();
  const sampling = setInterval(sample, 100);
  const signalOwned = signal => {
    const all = processes();
    if (!Array.isArray(all)) throw new Error('Cannot identify owned descendants for teardown');
    for (const p of all.filter(p => p.group === child.pid || owned.get(p.pid) === p.start)) {
      try { process.kill(p.pid, signal); forced.push({ pid: p.pid, signal }); }
      catch (error) { if (error.code !== 'ESRCH') throw error; }
    }
  };
  let status;
  try {
    status = await deadline(closes, file, timeoutMs);
  } catch (error) {
    timedOut = true; lifecycle.push({ event: 'deadline', error: error.message });
    signalOwned('SIGTERM');
    try { status = await deadline(closes, 'TERM reap', 3000); }
    catch { signalOwned('SIGKILL'); status = await deadline(closes, 'KILL reap', 3000); }
  } finally { clearInterval(sampling); sample(); }
  if (!status.error) await deadline(exits, 'child exit event', 1000);
  let remaining = processes();
  remaining = Array.isArray(remaining) ? remaining.filter(p => p.group === child.pid || owned.get(p.pid) === p.start) : remaining;
  if (Array.isArray(remaining) && remaining.length) {
    signalOwned('SIGTERM');
    try { await until(() => { const all = processes(); return Array.isArray(all) && !all.some(p => p.group === child.pid || owned.get(p.pid) === p.start); }, 'descendant reaping', 3000); }
    catch { signalOwned('SIGKILL'); await until(() => { const all = processes(); return Array.isArray(all) && !all.some(p => p.group === child.pid || owned.get(p.pid) === p.start); }, 'killed descendant reaping', 3000); }
  }
  const tap = fs.readFileSync(tapPath, 'utf8'), events = readLines(eventPath), trace = readLines(tracePath);
  const names = [...tap.matchAll(/^(?:ok|not ok) \d+ - (.+)$/gm)].map(m => m[1]);
  const counts = Object.fromEntries([...tap.matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$/gm)].map(m => [m[1], +m[2]]));
  const errors = [];
  if (status.exit !== 0 || status.signal || status.error) errors.push('child exit/signal');
  if (timedOut || forced.length) errors.push('deadline/forced termination');
  if (!expected || JSON.stringify(names) !== JSON.stringify(expected)) errors.push('missing/changed named inventory');
  if (!/^1\.\.[1-9]\d*$/m.test(tap) || counts.tests !== expected?.length || counts.pass !== expected?.length || counts.fail !== 0 || counts.skipped !== 0 || counts.todo !== 0 || counts.cancelled !== 0) errors.push('incomplete/failing TAP counts');
  if (/^not ok |^(?:ok|not ok) \d+[^\n]*# (?:SKIP|TODO)\b/im.test(tap)) errors.push('failing/skipped TAP');
  const passes = events.filter(e => e.type === 'test:pass' && e.data.nesting === 0).map(e => e.data.name);
  if (JSON.stringify(passes) !== JSON.stringify(expected)) errors.push('incomplete worker results');
  if (!lifecycle.some(e => e.event === 'exit') || !lifecycle.some(e => e.event === 'close')) errors.push('missing exit/close event');
  if (!Array.isArray(remaining)) errors.push('descendant telemetry unavailable');
  if (telemetryErrors.length) errors.push('telemetry failed');
  if (memoryCurrentPeak > 6656 * 1024 * 1024) errors.push('cgroup memory budget');
  if (trace.some(e => e.event === 'boot-ready' && (e.driver !== 'pglite' || e.directory !== 'memory' || e.health !== 200 || e.ports.game === 0 || e.ports.admin === 0 || e.counts.accounts !== 0 || e.counts.clubs !== 0 || e.queue.reserved !== 0 || e.queue.queued !== 0 || e.previousIdentity.identity !== null))) errors.push('fixture identity/readiness/isolation');
  const boots = trace.filter(e => e.event === 'boot-ready');
  if (boots.length !== trace.filter(e => e.event === 'stop-complete').length) errors.push('unfinished stop');
  const result = { file, label, command: [process.execPath, ...args], startedAt, durationMs: performance.now() - start, pid: child.pid, ...status, timedOut, forced, scratch, scratchOwner: process.pid, names, counts, errors, ok: errors.length === 0, lifecycle, rssPeak, memoryCurrentPeak, cgroupAfter: cgroup(), telemetryErrors, ownedPids: [...owned.keys()], remainingBeforeCleanup: remaining, boots, paths: { tap: tapPath, events: eventPath, trace: tracePath, resources: samplesPath }, events, trace };
  fs.writeFileSync(path.join(scratch, 'result.json'), JSON.stringify(result, null, 2) + '\n');
  return result;
}
export function assertPassed(result) { assert.deepEqual(result.errors, [], `${result.file}: ${result.paths.tap}`); }
export function outputRoot() {
  const base = process.env.NX80_EVIDENCE || path.join(os.tmpdir(), 'nx80-evidence');
  fs.mkdirSync(base, { recursive: true });
  return fs.mkdtempSync(path.join(base, 'regression-'));
}
