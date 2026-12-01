import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';

export const repo = fileURLToPath(new URL('../../../', import.meta.url));
export const originals = [
  { file: 'mac-kit/macq.next.test.mjs', names: [
    'Mac launcher does nothing until enabled, then keeps the finite 24h loop arguments',
    'direct Mac tick is also inert without the flag, before queue/state/SSH activity',
  ] },
  { file: 'phaseD/merge_guard.next.test.mjs', names: ['legacy merge guard cannot fabricate or age-delete an owner lock'] },
];

export function tapInfo(stdout) {
  const counts = Object.fromEntries([...stdout.matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)\s*$/gm)].map(m => [m[1], Number(m[2])]));
  const names = [...stdout.matchAll(/^# Subtest: (.+)$/gm)].map(m => m[1]);
  const diagnostics = [...stdout.matchAll(/^# (NX85_[A-Z_]+) (.+)$/gm)].map(m => ({ kind: m[1], value: JSON.parse(m[2].replace(/\\([\\#])/g, '$1')) }));
  return { counts, names, diagnostics };
}

function groupMembers(group) {
  if (process.platform !== 'linux') {
    if (process.platform === 'win32') throw new Error('NX85 lifecycle observation requires POSIX process groups');
    const table = execFileSync('ps', ['-axo', 'pid=,ppid=,pgid=,stat=,rss=,comm='], {
      encoding: 'utf8', timeout: 1500, killSignal: 'SIGKILL', stdio: ['ignore', 'pipe', 'pipe'],
    });
    return table.split(/\r?\n/).map(line => /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(\d+)\s+(.+)$/.exec(line))
      .filter(row => row && Number(row[3]) === group)
      .map(row => ({ pid: Number(row[1]), parent: Number(row[2]), name: row[6], state: row[4][0], rssKiB: Number(row[5]), highWaterKiB: null }));
  }
  const rows = [];
  for (const pid of fs.readdirSync('/proc').filter(name => /^\d+$/.test(name))) {
    try {
      const raw = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
      const stat = raw.split(') ').at(-1).split(' ');
      if (Number(stat[2]) !== group) continue;
      const status = fs.readFileSync(`/proc/${pid}/status`, 'utf8');
      rows.push({ pid: Number(pid), parent: Number(stat[1]), name: raw.slice(raw.indexOf('(') + 1, raw.lastIndexOf(')')), state: stat[0], rssKiB: Number(/^VmRSS:\s+(\d+)/m.exec(status)?.[1] || 0), highWaterKiB: Number(/^VmHWM:\s+(\d+)/m.exec(status)?.[1] || 0) });
    } catch (error) { if (!['ENOENT', 'ESRCH'].includes(error.code)) throw error; }
  }
  return rows;
}

export async function runTestFile({ file, bash, mode = 'missing-default', iteration = 0, deadlineMs = 90000, signal, onSample, onResult }) {
  if (!(deadlineMs > 0 && deadlineMs <= 90000)) throw new Error('NX85 child deadline must be <=90000 ms');
  if (!['valid-override', 'missing-default', 'missing-override', 'non-bash', 'old-bash', 'no-bash'].includes(mode)) throw new Error(`Unknown NX85 mode: ${mode}`);
  if (!path.isAbsolute(bash)) throw new Error('NX85 needs an installed absolute Bash path');
  if (process.platform === 'win32') throw new Error('NX85 lifecycle observation requires POSIX process groups');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nx85-child-'));
  const started = performance.now();
  const missing = path.join(root, 'opt/homebrew/bin/bash');
  const old = fileURLToPath(new URL('./old_version.sh', import.meta.url));
  const env = {
    PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, WINDIR: process.env.WINDIR,
    TMPDIR: root, TEMP: root, TMP: root, HPW_USER_HOME: `${root}/outer-home`, HPW_WORK: `${root}/outer-work`,
    HPW_PD: `${root}/outer-work/phaseD`, HPW_REPO: `${root}/outer-repo`, HPW_TMP: `${root}/outer-tmp`,
    HPW_MAC_LOCK_ROOT: `${root}/outer-locks`, HPW_LOCAL_MAC: '0',
    HPW_ENV_SH: path.join(repo, 'phaseD/env.sh'), HPW_KIT: path.join(repo, 'mac-kit'),
  };
  if (mode === 'valid-override') { env.HPW_BASH = bash; env.NX85_BASH_CANDIDATES = JSON.stringify([missing]); }
  else if (mode === 'missing-default') env.HPW_BASH = missing;
  else if (mode === 'missing-override') { env.HPW_BASH = missing; env.NX85_BASH_CANDIDATES = JSON.stringify([bash]); }
  else if (mode === 'non-bash') { env.HPW_BASH = process.execPath; env.NX85_BASH_CANDIDATES = JSON.stringify([bash]); }
  else if (mode === 'old-bash') { env.HPW_BASH = old; env.NX85_BASH_CANDIDATES = JSON.stringify([bash]); }
  else if (mode === 'no-bash') { env.HPW_BASH = process.execPath; env.NX85_BASH_CANDIDATES = JSON.stringify([old, missing]); }
  const args = ['--test', '--test-concurrency=1', '--test-reporter=tap', file];
  const result = { file, mode, iteration, command: [process.execPath, ...args], cwd: repo, node: process.version,
    root, fixture: { override: env.HPW_BASH, missing, old, candidates: env.NX85_BASH_CANDIDATES ? JSON.parse(env.NX85_BASH_CANDIDATES) : 'PATH/platform', missingExists: fs.existsSync(missing) },
    stdout: '', stderr: '', code: null, signal: null, timedOut: false, aborted: false,
    resources: { method: process.platform === 'linux' ? 'proc group RSS/HWM sampled every 25ms' : 'ps group RSS sampled every 100ms; HWM unavailable', samples: 0, peakGroupRssKiB: 0, peakProcessHwmKiB: process.platform === 'linux' ? 0 : null, observedPids: [] }, cleanup: {},
  };
  let child, deadline, sampler, stoppingAt;
  const observed = new Set();
  const signalGroup = signal => {
    if (!child?.pid) return;
    try { if (process.platform === 'win32') child.kill(signal); else process.kill(-child.pid, signal); }
    catch (error) { if (error.code !== 'ESRCH') throw error; }
  };
  // Stop leaves first so waiting parents can reap them, including sync commands.
  const stopLeaves = () => {
    const rows = child?.pid ? groupMembers(child.pid) : null;
    const chosenSignal = performance.now() - stoppingAt >= 1000 ? 'SIGKILL' : 'SIGTERM';
    if (!rows) { signalGroup(chosenSignal); return; }
    const parents = new Set(rows.filter(p => p.state !== 'Z').map(p => p.parent));
    for (const row of rows.filter(p => p.state !== 'Z' && !parents.has(p.pid))) {
      try { process.kill(row.pid, chosenSignal); } catch (error) { if (error.code !== 'ESRCH') throw error; }
    }
  };
  const stop = () => { stoppingAt ??= performance.now(); stopLeaves(); };
  const abort = () => { result.aborted = true; stop(); };
  const sample = () => {
    const rows = child?.pid ? groupMembers(child.pid) : null;
    if (!rows) return;
    result.resources.samples++;
    result.resources.peakGroupRssKiB = Math.max(result.resources.peakGroupRssKiB, rows.reduce((n, p) => n + p.rssKiB, 0));
    for (const p of rows) { observed.add(p.pid); if (p.highWaterKiB !== null) result.resources.peakProcessHwmKiB = Math.max(result.resources.peakProcessHwmKiB, p.highWaterKiB); }
    onSample?.(rows);
    if (stoppingAt !== undefined) stopLeaves();
  };
  process.on('SIGTERM', abort); process.on('SIGINT', abort);
  signal?.addEventListener('abort', abort, { once: true });
  try {
    child = spawn(process.execPath, args, { cwd: repo, env, detached: process.platform !== 'win32', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    result.pid = child.pid;
    child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
    child.stdout.on('data', text => { result.stdout += text; });
    child.stderr.on('data', text => { result.stderr += text; });
    sample(); sampler = setInterval(sample, process.platform === 'linux' ? 25 : 100);
    deadline = setTimeout(() => { result.timedOut = true; stop(); }, deadlineMs);
    if (signal?.aborted) abort();
    await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('exit', (code, signal) => {
        result.code = code; result.signal = signal; result.exitAfterMs = performance.now() - started;
        result.cleanup.descendantsAtExit = groupMembers(child.pid);
        if (result.cleanup.descendantsAtExit?.length) stop();
      });
      child.once('close', resolve);
    });
    result.cleanup.directChildReaped = true;
  } catch (error) {
    result.spawnError = { code: error.code, message: error.message };
  } finally {
    clearInterval(sampler); clearTimeout(deadline);
    process.off('SIGTERM', abort); process.off('SIGINT', abort);
    signal?.removeEventListener('abort', abort);
    const rows = child?.pid ? groupMembers(child.pid) : null;
    if (rows?.length) { stop(); await new Promise(resolve => setTimeout(resolve, 25)); }
    const remaining = child?.pid ? groupMembers(child.pid) : [];
    result.cleanup.remainingBeforeKill = result.cleanup.descendantsAtExit ?? remaining;
    if (remaining?.length) signalGroup('SIGKILL');
    result.cleanup.remainingAfterKill = child?.pid ? groupMembers(child.pid) : [];
    result.resources.observedPids = [...observed].sort((a, b) => a - b);
    result.cleanup.entriesBeforeRemoval = fs.readdirSync(root);
    if (path.dirname(root) !== os.tmpdir() || !path.basename(root).startsWith('nx85-child-')) throw new Error('Unsafe NX85 cleanup root');
    fs.rmSync(root, { recursive: true, force: true });
    result.cleanup.rootRemoved = !fs.existsSync(root);
    result.cleanup.handlesClosed = child ? child.stdout.destroyed && child.stderr.destroyed : true;
    result.durationMs = performance.now() - started;
  }
  try { result.tap = tapInfo(result.stdout); }
  catch (error) { result.tapError = error.message; result.tap = { counts: {}, names: [], diagnostics: [] }; }
  await onResult?.(result);
  return result;
}
