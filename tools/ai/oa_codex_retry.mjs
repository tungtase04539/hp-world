#!/usr/bin/env node
// oa_codex_retry.mjs — admission + rate-limit-only continuation share one timeout.
// Same flags/defaults as oa_codex.mjs, plus --max-agents 4 and --retries 3.
// Execution ends at the deadline; owned-child cleanup gets a separate bounded
// 5-second grace. Supervisor failures include that grace in their observed ms.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFile } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { createRetryDeadline } from './retry_deadline.mjs';

const QUERY_TIMEOUT_MS = 10000;
export const CLEANUP_GRACE_MS = 5000;
const MAX_TIMER_MS = 2147483647;

function configuration(argv) {
  const options = new Map(), base = [];
  for (let i = 0; i < argv.length; i++) {
    const match = /^--(timeout-min|max-agents|retries)(?:=(.*))?$/.exec(argv[i]);
    if (!match) { base.push(argv[i]); continue; }
    const name = match[1], value = match[2] ?? argv[++i];
    if (typeof value !== 'string' || !/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value) || !Number.isFinite(Number(value))) {
      throw new Error(`invalid --${name}`);
    }
    const n = Number(value);
    if ((name === 'timeout-min' && n <= 0) || (name === 'max-agents' && (!Number.isSafeInteger(n) || n < 1)) ||
        (name === 'retries' && (!Number.isSafeInteger(n) || n < 0))) throw new Error(`invalid --${name}`);
    if (!options.has(name)) options.set(name, n); // Keep the original first-occurrence CLI convention.
  }
  const val = (name, fallback) => { const i = base.indexOf(`--${name}`); return i >= 0 ? base[i + 1] : fallback; };
  const timeoutMs = (options.get('timeout-min') ?? 180) * 60000;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new Error('invalid --timeout-min');
  return { base, timeoutMs, max: options.get('max-agents') ?? 4, retries: options.get('retries') ?? 3,
    taskFile: val('task-file'), tag: val('tag', 'codex') };
}

// Dependencies are explicit: importing the wrapper and calling its pure helpers
// never select a host, start a timer, query a process, or write a task file.
export async function runRetry(argv, { now, sleep, process: proc, io, random, signal }) {
  const started = now();
  let last = null;
  const failure = (code, message, previous = last) => ({
    ...previous, ok: false, ms: Math.max(0, now() - started), usage: previous?.usage ?? null,
    last: previous?.last ?? '', out: previous?.out ?? null, code,
    stderrTail: [previous?.stderrTail, message].filter(Boolean).join('\n').slice(-800),
  });
  const stopped = (deadline) => signal?.aborted
    ? failure('ABORT_ERR', `oa_codex_retry: interrupted (${signal.reason?.message ?? signal.reason ?? 'signal'})`)
    : deadline.remainingMs() < 1 ? failure('ETIMEDOUT', 'oa_codex_retry: total deadline exhausted') : null;
  async function execute() {
    let config;
    try { config = configuration(argv); } catch (error) { return failure('ERR_INVALID_ARGUMENT', error.message); }
    const { base, timeoutMs, max, retries, taskFile, tag } = config;
    let firstRead = true;
    const deadline = createRetryDeadline({ timeoutMs, now: () => {
      if (firstRead) { firstRead = false; return started; }
      return now();
    } });
    for (let attempt = 0; attempt <= retries; attempt++) {
      for (;;) {
        let end = stopped(deadline); if (end) return end;
        let count;
        try { count = await proc.queryRunning({ timeoutMs: Math.floor(Math.min(QUERY_TIMEOUT_MS, deadline.remainingMs())), remainingMs: deadline.remainingMs, signal }); }
        catch (error) { return stopped(deadline) ?? failure('ERR_ADMISSION', `oa_codex_retry: admission query failed: ${error.message}`); }
        end = stopped(deadline); if (end) return end;
        // Empty output is not zero; all uncertain admission results fail closed.
        if ((typeof count !== 'number' && typeof count !== 'string') || String(count).trim() === '' ||
            !/^\d+$/.test(String(count).trim()) || !Number.isSafeInteger(Number(count)) || Number(count) < 0) {
          return failure('ERR_ADMISSION', 'oa_codex_retry: invalid admission count');
        }
        if (Number(count) < max) break;
        await sleep(Math.min(60000, deadline.remainingMs()), { signal });
      }
      let end = stopped(deadline); if (end) return end;
      let args = [...base], continuation = null;
      try {
        if (attempt > 0 && taskFile) {
          const original = io.readFileSync(taskFile, 'utf8');
          end = stopped(deadline); if (end) return end;
          continuation = path.join(path.dirname(taskFile), `${path.basename(taskFile, '.md')}.cont${attempt}.md`);
          io.writeFileSync(continuation, `LƯỢT TIẾP THEO (${attempt}) — lượt trước bị NGẮT vì giới hạn token/phút của OpenAI, không phải vì lỗi việc. ĐỌC trạng thái hiện có trước
(git log, git status, báo cáo/tệp dở trong thư mục việc), KHÔNG làm lại phần đã commit, làm NỐT phần còn thiếu theo đề gốc dưới đây. Giữ ngữ cảnh gọn (đọc đúng phần cần).

${original}`, 'utf8');
          args[args.indexOf('--task-file') + 1] = continuation;
          const ti = args.indexOf('--tag'); if (ti >= 0) args[ti + 1] = `${tag}-cont${attempt}`;
        }
        end = stopped(deadline);
        if (end) {
          if (continuation) io.unlinkSync(continuation);
          return end;
        }
        const childBudget = Math.floor(deadline.remainingMs());
        // The decimal string must round-trip through the child's Number parser
        // without its minute-to-ms conversion exceeding the launch budget.
        let minutes = childBudget / 60000;
        while (minutes * 60000 > childBudget) minutes -= Math.max(Number.MIN_VALUE, minutes * Number.EPSILON);
        if (minutes <= 0) {
          if (continuation) io.unlinkSync(continuation);
          return failure('ETIMEDOUT', 'oa_codex_retry: insufficient launch budget');
        }
        args.push('--timeout-min', String(minutes));
        const child = await proc.runChild(['tools/ai/oa_codex.mjs', ...args], { timeoutMs: childBudget, remainingMs: deadline.remainingMs, signal });
        const line = (child.stdout || '').trim().split('\n').pop() || '';
        let valid = true;
        try {
          last = JSON.parse(line);
          if (!last || Array.isArray(last) || typeof last !== 'object' || typeof last.ok !== 'boolean') throw new Error('invalid result');
          if (!last.ok && typeof last.stderrTail === 'string') last.stderrTail = last.stderrTail.slice(-800);
        } catch {
          valid = false;
          last = failure('ERR_CHILD_RESULT', 'oa_codex_retry: missing or malformed child JSON', null);
          last.raw = line.slice(0, 400);
          last.stderrTail = [child.stderr, last.stderrTail].filter(Boolean).join('\n').slice(-800);
        }
        if (child.cleanupError) return failure('ERR_CLEANUP', `oa_codex_retry: cleanup failed: ${child.cleanupError}`);
        if (child.timedOut) return failure('ETIMEDOUT', 'oa_codex_retry: child watchdog deadline');
        if (child.signal || signal?.aborted) return failure('ABORT_ERR', `oa_codex_retry: interrupted (${child.signal ?? signal.reason})`);
        if (child.error) return failure('ERR_CHILD', `oa_codex_retry: child failed: ${child.error.message ?? child.error}`);
        end = stopped(deadline); if (end) return end;
        if (!valid || last.ok || attempt === retries) return last;
        // Preserve the existing rate-only rule, including the bounded event tail.
        let rate = /rate limit/i.test(String(last.stderrTail || ''));
        try { rate ||= /"turn\.failed"[^\n]*rate limit/i.test(io.readFileSync(`${last.out}.jsonl`, 'utf8').slice(-4000)); } catch {}
        end = stopped(deadline); if (end) return end;
        if (!rate) return last;
        const sample = random();
        if (!Number.isFinite(sample) || sample < 0 || sample >= 1) return failure('ERR_RANDOM', 'oa_codex_retry: invalid random sample');
        await sleep(Math.min(90000 + Math.floor(sample * 60000), deadline.remainingMs()), { signal });
      } catch (error) {
        return stopped(deadline) ?? failure('ERR_RETRY', `oa_codex_retry: ${error.message}`);
      }
    }
  }
  let result;
  try { result = await execute(); }
  catch (error) { result = failure(signal?.aborted ? 'ABORT_ERR' : 'ERR_RETRY', `oa_codex_retry: ${error.message}`); }
  if (!result.ok && result.stderrTail) io.stderr(`${result.stderrTail}\n`);
  io.stdout(`${JSON.stringify(result)}\n`);
  return { result, exitCode: result.ok ? 0 : 1 };
}

// Real asynchronous supervision, independent of the timeout understood by the
// child. Windows commands are bounded and operate on this child's PID only.
export function createProcessAdapter({ platform, execPath, spawn, execFile, kill, now, setTimer, clearTimer, cleanupGraceMs = CLEANUP_GRACE_MS }) {
  if (!Number.isFinite(cleanupGraceMs) || cleanupGraceMs < 1) throw new RangeError('invalid cleanup grace');
  const command = (file, args, timeoutMs, signal) => new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new Error('process command aborted')); return; }
    if (!Number.isFinite(timeoutMs) || timeoutMs < 1) { reject(new Error('process command deadline exhausted')); return; }
    const controller = new AbortController();
    let timer, commandChild, settled = false;
    const finish = (error, stdout) => {
      if (settled) return;
      settled = true; clearTimer(timer); signal?.removeEventListener('abort', onAbort);
      if (error) reject(error); else resolve(stdout);
    };
    const cancel = (message) => {
      finish(new Error(message)); controller.abort();
      commandChild?.stdout?.destroy(); commandChild?.stderr?.destroy(); commandChild?.unref();
    };
    const onAbort = () => cancel('process command aborted');
    signal?.addEventListener('abort', onAbort, { once: true });
    timer = setTimer(() => cancel('process command timed out'), Math.min(MAX_TIMER_MS, Math.floor(timeoutMs)));
    try {
      commandChild = execFile(file, args, { encoding: 'utf8', windowsHide: true, timeout: Math.max(1, Math.floor(timeoutMs)),
        killSignal: 'SIGKILL', maxBuffer: 1 << 20, signal: controller.signal }, finish);
    } catch (error) { finish(error); }
  });
  return {
    queryRunning: async ({ timeoutMs, remainingMs = () => timeoutMs, signal }) => {
      const budget = Math.min(timeoutMs, remainingMs());
      // @(…): PowerShell 5.1 gives an EMPTY .Count for exactly one CIM instance (11/11: one oa_codex running ⇒ every new launch ERR_ADMISSION).
      if (platform === 'win32') return command('powershell', ['-NoProfile', '-Command',
        "$ErrorActionPreference = 'Stop'; @(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'oa_codex\\.mjs' }).Count"], budget, signal);
      // sys.mjs owns the ps format and command-line filters on POSIX hosts.
      return command(execPath, [fileURLToPath(new URL('../../phaseD/sys.mjs', import.meta.url)),
        'count', '--type', 'node', '--match', 'oa_codex\\.mjs'], budget, signal);
    },
    runChild: (args, { timeoutMs, remainingMs = () => timeoutMs, signal }) => new Promise((resolve) => {
      let child, executionTimer, cleanupTimer, closed = false, stopping = false, settled = false;
      let stdout = '', stderr = '', status = null, exitSignal = null, spawnError = null, cause = null;
      let killDone = false, cleanupError = null;
      const executionEnd = now() + timeoutMs;
      const cleanupController = new AbortController();
      const finish = () => {
        if (settled) return;
        settled = true; clearTimer(executionTimer); clearTimer(cleanupTimer);
        signal?.removeEventListener('abort', onAbort);
        child?.stdout?.destroy(); child?.stderr?.destroy();
        if (!closed) child?.unref();
        resolve({ stdout, stderr, status, signal: cause === 'signal' ? signal?.reason ?? exitSignal ?? 'signal' : exitSignal,
          timedOut: cause === 'timeout', error: spawnError, cleanupError });
      };
      const cleanupFinished = () => { if (closed && killDone) finish(); };
      const stop = (reason) => {
        if (stopping || settled) return;
        stopping = true; cause = reason; clearTimer(executionTimer);
        const cleanupEnd = now() + cleanupGraceMs;
        cleanupTimer = setTimer(() => {
          cleanupError ||= 'cleanup grace exhausted';
          cleanupController.abort(); finish();
        }, cleanupGraceMs);
        (async () => {
          try {
            if (!Number.isSafeInteger(child?.pid) || child.pid <= 0) throw new Error('missing owned child PID');
            if (platform === 'win32') {
              await command('taskkill', ['/T', '/F', '/PID', String(child.pid)], Math.max(1, cleanupEnd - now()), cleanupController.signal);
            } else {
              try { kill(-child.pid, 'SIGKILL'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
            }
          } catch (error) { cleanupError = error.message; }
          killDone = true; cleanupFinished();
        })();
      };
      const onAbort = () => stop('signal');
      const watch = () => {
        const remaining = Math.min(executionEnd - now(), remainingMs());
        if (remaining <= 0) stop('timeout');
        else executionTimer = setTimer(watch, Math.min(MAX_TIMER_MS, remaining));
      };
      if (signal?.aborted || !Number.isFinite(timeoutMs) || timeoutMs < 1 || remainingMs() < 1) {
        cause = signal?.aborted ? 'signal' : 'timeout'; closed = true; finish(); return;
      }
      try {
        child = spawn(execPath, args, { windowsHide: true, detached: platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
        child.stdout.on('data', (data) => {
          stdout += data.toString();
          if (stdout.length > (64 << 20)) { stdout = stdout.slice(-(64 << 20)); spawnError = new Error('child stdout limit'); stop('output'); }
        });
        child.stderr.on('data', (data) => { stderr = (stderr + data.toString()).slice(-800); });
        child.on('error', (error) => { spawnError = error; if (!child.pid) { closed = true; finish(); } else stop('error'); });
        child.on('close', (code, sig) => {
          closed = true; status = code; exitSignal ??= sig;
          if (sig && !stopping) stop('signal');
          else if (stopping) cleanupFinished(); else finish();
        });
        signal?.addEventListener('abort', onAbort, { once: true });
        if (signal?.aborted) onAbort(); else watch();
      } catch (error) { spawnError = error; closed = true; finish(); }
    }),
  };
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const controller = new AbortController();
  const onSignal = (name) => controller.abort(name);
  const onInt = () => onSignal('SIGINT'), onTerm = () => onSignal('SIGTERM');
  process.on('SIGINT', onInt); process.on('SIGTERM', onTerm);
  try {
    const now = () => performance.now();
    const proc = createProcessAdapter({ platform: process.platform, execPath: process.execPath, spawn, execFile,
      kill: (pid, signal) => process.kill(pid, signal), now, setTimer: setTimeout, clearTimer: clearTimeout });
    const { exitCode } = await runRetry(process.argv.slice(2), { now, sleep: (ms, options) => sleep(ms, undefined, options),
      process: proc, random: Math.random, signal: controller.signal,
      io: { readFileSync: fs.readFileSync, writeFileSync: fs.writeFileSync, unlinkSync: fs.unlinkSync,
        stdout: (line) => process.stdout.write(line), stderr: (line) => process.stderr.write(line) } });
    process.exitCode = exitCode;
  } finally { process.off('SIGINT', onInt); process.off('SIGTERM', onTerm); }
}
