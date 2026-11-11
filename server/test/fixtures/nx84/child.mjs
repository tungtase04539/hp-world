import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

export const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
export const CONSUMER = 'server/test/jobs4_port_service.test.js';
export const REGRESSION = 'server/test/nx84_port_income_fixture.test.js';
export const PAYOUT = 'G3g real replay uses jobs3 + jobs4 daily income and own G2 completed-job minutes';
export const CLOCKS = ['2026-11-09T16:59:50.000Z', '2026-11-09T04:00:00.000Z'];
export const REGRESSION_NAMES = [
  'NX84 actual clock aligns the failing ambient seed just before VN midnight',
  'NX84 existing payout consumer is independent of the ambient wall clock',
  'NX84 real history obeys VN midnight and game-hour boundaries before settle'
];
export const ORIGINAL_NAMES = JSON.parse(fs.readFileSync(new URL('./consumer-names.json', import.meta.url), 'utf8'));

export function parseTap(stdout) {
  const cases = [];
  for (const line of stdout.split('\n')) {
    const match = /^(ok|not ok) \d+ - (.*)$/.exec(line);
    if (match) cases.push({ name: match[2].replace(/ # (?:SKIP|TODO).*$/, ''), ok: match[1] === 'ok',
      markedSkip: / # SKIP/.test(match[2]), markedTodo: / # TODO/.test(match[2]) });
  }
  const counts = Object.fromEntries([...stdout.matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$/gm)].map(m => [m[1], Number(m[2])]));
  const trace = stdout.split('\n').flatMap(line => {
    const m = /^(?:# )?NX84_TRACE (.*)$/.exec(line);
    return m ? [JSON.parse(m[1])] : [];
  });
  return { cases, counts, trace };
}

function processTable() {
  const rows = [];
  for (const pid of fs.readdirSync('/proc').filter(p => /^\d+$/.test(p))) {
    try {
      const raw = fs.readFileSync('/proc/' + pid + '/stat', 'utf8'), fields = raw.slice(raw.lastIndexOf(')') + 2).split(' ');
      const status = fs.readFileSync('/proc/' + pid + '/status', 'utf8');
      rows.push({ pid: Number(pid), state: fields[0], parent: Number(fields[1]), group: Number(fields[2]),
        rssKiB: Number(/VmRSS:\s+(\d+)/.exec(status)?.[1] ?? 0), hwmKiB: Number(/VmHWM:\s+(\d+)/.exec(status)?.[1] ?? 0) });
    } catch (error) { if (!['ENOENT','ESRCH'].includes(error.code)) throw error; }
  }
  return rows;
}
const kill = (pid, signal) => { try { process.kill(pid, signal); } catch (error) { if (error.code !== 'ESRCH') throw error; } };

// One awaited process tree at a time. All elapsed/deadline measurements are real.
export async function runFile({ file, ambient, onlyPayout = false, deadlineMs = 285000, signal } = {}) {
  if (!(deadlineMs > 0 && deadlineMs <= 295000)) throw Error('NX84 child deadline exceeds 300 seconds');
  const ownedRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'nx84-child-'));
  const pre = file === CONSUMER ? ['--import', fileURLToPath(new URL('./clock-preload.mjs', import.meta.url))] : [];
  const args = [...pre, '--test', '--test-concurrency=1', '--test-reporter=tap',
    ...(onlyPayout ? ['--test-name-pattern', '^' + PAYOUT.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'] : []), file];
  if (onlyPayout && file !== CONSUMER) throw Error('NX84 pattern is restricted to the payout consumer');
  const env = { ...process.env, NX84_AMBIENT_ISO: ambient, NX84_REVERSE_CLOCKS: ambient === CLOCKS[1] ? '1' : '0', TMPDIR: ownedRoot };
  delete env.NODE_TEST_CONTEXT;
  const startedAt = new Date().toISOString(), start = performance.now();
  let child, monitor, deadline, escalation, stopReason = null, spawnError = null, stdout = '', stderr = '';
  let peakTreeRssKiB = 0, peakTreeHwmSumKiB = 0, samples = 0;
  const seen = new Set(), groups = new Set(), observed = new Map();
  const sample = () => {
    if (!child?.pid) return [];
    const table = processTable(), descendants = new Set([child.pid]);
    let count;
    do { count = descendants.size; for (const row of table) if (descendants.has(row.parent)) descendants.add(row.pid); } while (count !== descendants.size);
    const live = table.filter(row => descendants.has(row.pid) || seen.has(row.pid));
    for (const row of live) { seen.add(row.pid); groups.add(row.group); observed.set(row.pid, { ...row, hwmKiB: Math.max(row.hwmKiB, observed.get(row.pid)?.hwmKiB ?? 0) }); }
    peakTreeRssKiB = Math.max(peakTreeRssKiB, live.reduce((sum, row) => sum + row.rssKiB, 0));
    peakTreeHwmSumKiB = Math.max(peakTreeHwmSumKiB, live.reduce((sum, row) => sum + row.hwmKiB, 0));
    samples++;
    return live;
  };
  const terminate = reason => {
    stopReason ??= reason;
    sample();
    for (const group of groups) if (group > 0 && group !== process.pid) kill(-group, 'SIGTERM');
    if (child?.pid) kill(-child.pid, 'SIGTERM');
    escalation ??= setTimeout(() => { for (const row of sample()) kill(row.pid, 'SIGKILL'); }, 1000);
  };
  const onInt = () => terminate('SIGINT'), onTerm = () => terminate('SIGTERM'), onAbort = () => terminate('abort');
  const onExit = () => {
    for (const group of groups) if (group > 0 && group !== process.pid) kill(-group, 'SIGKILL');
    if (child?.pid) kill(-child.pid, 'SIGKILL');
    fs.rmSync(ownedRoot, { recursive: true, force: true });
  };
  process.on('SIGINT', onInt); process.on('SIGTERM', onTerm); process.on('exit', onExit);
  signal?.addEventListener('abort', onAbort, { once: true });
  let exit = null, exitSignal = null, remainingBeforeKill = [], remaining = [], rootEntries = [];
  try {
    child = spawn(process.execPath, args, { cwd: ROOT, env, detached: true, stdio: ['ignore','pipe','pipe'] });
    if (child.pid) { seen.add(child.pid); groups.add(child.pid); }
    child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
    child.stdout.on('data', chunk => { stdout += chunk; }); child.stderr.on('data', chunk => { stderr += chunk; });
    monitor = setInterval(sample, 100);
    deadline = setTimeout(() => terminate('deadline'), deadlineMs);
    if (signal?.aborted) terminate('abort');
    await new Promise(resolve => {
      child.on('error', error => { spawnError = error.message; });
      child.on('close', (code, sig) => { exit = code; exitSignal = sig; resolve(); });
    });
    remainingBeforeKill = sample();
    if (remainingBeforeKill.length) {
      terminate('descendants survived child close');
      const until = performance.now() + 1500;
      do { await delay(25); remaining = sample(); } while (remaining.length && performance.now() < until);
      for (const row of remaining) kill(row.pid, 'SIGKILL');
      await delay(25); remaining = sample();
    }
    rootEntries = fs.readdirSync(ownedRoot);
  } finally {
    // Also cover exceptions in setup, sampling or stream handling after spawn.
    if (child?.pid && child.exitCode === null && child.signalCode === null) {
      terminate('driver error');
      await new Promise(resolve => {
        if (child.exitCode !== null || child.signalCode !== null) resolve();
        else child.once('close', resolve);
      });
    }
    clearInterval(monitor); clearTimeout(deadline); clearTimeout(escalation);
    process.removeListener('SIGINT', onInt); process.removeListener('SIGTERM', onTerm); process.removeListener('exit', onExit);
    signal?.removeEventListener('abort', onAbort);
    fs.rmSync(ownedRoot, { recursive: true, force: true });
  }
  return { command: [process.execPath, ...args], cwd: ROOT, ambient, onlyPayout, startedAt, endedAt: new Date().toISOString(),
    durationMs: performance.now() - start, deadlineMs, exit, signal: exitSignal, stopReason, spawnError, stdout, stderr,
    ...parseTap(stdout), resources: { method: '/proc tree RSS sampled every 100ms; VmHWM per observed PID', samples,
      peakTreeRssKiB, peakTreeHwmSumKiB, processes: [...observed.values()] },
    cleanup: { ownedRoot, rootEntries, rootRemoved: !fs.existsSync(ownedRoot), remainingBeforeKill, remaining } };
}

export function problems(result, names) {
  const errors = [];
  if (result.exit !== 0 || result.signal || result.stopReason || result.spawnError) errors.push('child did not exit cleanly');
  if (JSON.stringify(result.cases.map(c => c.name)) !== JSON.stringify(names)) errors.push('test names differ');
  if (result.cases.some(c => !c.ok || c.markedSkip || c.markedTodo)) errors.push('failed, skipped or TODO case');
  const c = result.counts;
  if (c.tests !== names.length || c.pass !== names.length || c.fail !== 0 || c.cancelled !== 0 || c.skipped !== 0 || c.todo !== 0) errors.push('TAP counts differ');
  if (!result.cleanup.rootRemoved || result.cleanup.remainingBeforeKill.length || result.cleanup.remaining.length) errors.push('unclean process/root teardown');
  if (result.command.includes(CONSUMER)) {
    const exits = result.trace.filter(t => t.kind === 'exit');
    if (!exits.some(t => t.opened > 0) || exits.some(t => t.opened !== t.closed)) errors.push('PGlite close not observed');
    if (exits.some(t => t.activeResources.some(kind => kind !== 'PipeWrap'))) errors.push('child exited with resources beyond stdio');
    if (!result.cases.some(c => c.name === PAYOUT)) errors.push('named payout consumer not executed');
  }
  if (result.command.includes(REGRESSION) && !result.stdout.includes('# NX84_BOUNDARY_DB closed')) errors.push('boundary PGlite close not observed');
  return errors;
}

export function nestedChildren(stdout) {
  return stdout.split('\n').flatMap(line => {
    const match = /^# NX84_CHILD_B64 (\S+)$/.exec(line);
    return match ? [JSON.parse(Buffer.from(match[1], 'base64').toString('utf8'))] : [];
  });
}

export function incomeObservation(run) {
  const wages = run.trace.filter(t => t.kind === 'seed-wage');
  if (wages.length !== 2) throw Error('NX84 expected both seeded wage receipts');
  const account = wages[0].account;
  const completed = run.trace.filter(t => t.kind === 'seed-completed' && t.account === account);
  const paid = run.trace.filter(t => t.kind === 'settled' && t.result.accountId === account);
  if (completed.length !== 1 || paid.length !== 1) throw Error('NX84 expected owned completed task and real settlement');
  const receipt = paid[0], result = receipt.result;
  const earned = run.trace.filter(t => t.kind === 'earned' && t.account === account && t.start <= receipt.at && receipt.at < t.end);
  const worked = run.trace.filter(t => t.kind === 'worked' && t.account === account && t.start <= receipt.at && receipt.at < t.end);
  if (earned.length !== 1 || worked.length !== 1) throw Error('NX84 expected real history on the settlement day');
  return { ambient: run.ambient, wages, completed, receipt, history: { earnedToday: earned[0].earnedToday, minutesWorkedToday: worked[0].minutesWorkedToday },
    canonical: { seededAt: wages[0].at, settledAt: receipt.at, startDay: wages[0].vnDay, settlementDay: receipt.vnDay,
      sources: wages.map(t => [t.source,t.amount]), completedSeconds: completed[0].seconds,
      earnedToday: earned[0].earnedToday, minutesWorkedToday: worked[0].minutesWorkedToday,
      jobId: result.jobId, valid: result.valid, quality: result.quality, verifiedMinutes: result.verifiedMinutes,
      money: result.money, jobXp: result.jobXp, flags: result.flags, afkMs: result.afkMs, groupRealPlayers: result.groupRealPlayers } };
}
