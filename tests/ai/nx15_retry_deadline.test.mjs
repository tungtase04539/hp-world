import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import cp from 'node:child_process';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { performance } from 'node:perf_hooks';
import { syncBuiltinESMExports } from 'node:module';
import timerPromises from 'node:timers/promises';

const wrapperURL = new URL('../../tools/ai/oa_codex_retry.mjs', import.meta.url);
const wrapperSource = fs.readFileSync(wrapperURL, 'utf8');
const deadlineURL = new URL('../../tools/ai/retry_deadline.mjs', import.meta.url);
const budget = 180000;
const success = { ok: true, ms: 1, usage: null, last: 'done', out: 'fake-output' };
const limited = { ok: false, ms: 50000, usage: null, last: '', out: 'fake-output', code: 1, stderrTail: 'rate limit' };

function fakeHost({ counts = [0], results = [success], durations = [], random = 0, files = {}, queryMs = 0 } = {}) {
  let clock = 0, queries = 0, children = 0;
  const events = [], stdout = [], stderr = [], writes = [];
  const tick = (ms) => { assert.ok(Number.isFinite(ms) && ms >= 0); clock += ms; };
  const host = {
    now: () => clock,
    random: () => random,
    events, stdout, stderr, writes,
    sleep: async (ms, { signal } = {}) => {
      signal?.throwIfAborted();
      assert.ok(events.length < 100, 'bounded adapter operation count');
      events.push({ kind: 'sleep', start: clock, ms }); tick(ms);
    },
    io: {
      readFileSync(name) {
        events.push({ kind: 'read', start: clock, name });
        if (!(name in files)) throw new Error('fake missing file');
        return files[name];
      },
      writeFileSync(name, content) { writes.push({ name, content, start: clock }); files[name] = content; },
      unlinkSync(name) { delete files[name]; },
      stdout: (line) => stdout.push(line), stderr: (line) => stderr.push(line),
    },
    process: {
      queryRunning(options) {
        assert.ok(queries < 30, 'bounded admission queries');
        events.push({ kind: 'query', start: clock, options }); tick(queryMs);
        const count = counts[Math.min(queries++, counts.length - 1)];
        if (count instanceof Error) throw count;
        return count;
      },
      runChild(args, options) {
        events.push({ kind: 'child', start: clock, args: [...args], options });
        tick(durations[children] ?? 0);
        const result = results[Math.min(children++, results.length - 1)];
        return typeof result?.stdout === 'string' ? result : { stdout: JSON.stringify(result), stderr: '', status: result?.ok ? 0 : 1 };
      },
    },
    tick,
  };
  return host;
}

// Saved-BASE adapter: ONLY import bindings and host globals are replaced. All
// admission/retry/deadline statements below remain the actual wrapper source.
// Top-level await is enclosed in an async function; fake timers advance time
// immediately and operation caps prevent an unbounded legacy loop.
async function executeLegacy(source, argv, host) {
  const bindings = [
    ["import fs from 'fs';", 'const fs = host.io;'],
    ["import path from 'path';", 'const path = host.path;'],
    ["import { spawnSync, execFileSync } from 'child_process';", 'const { spawnSync, execFileSync } = host.legacyProcess;'],
  ];
  for (const [before, after] of bindings) {
    assert.ok(source.includes(before), `legacy import binding: ${before}`);
    source = source.replace(before, after);
  }
  host.path = path;
  host.legacyProcess = {
    execFileSync: () => String(host.process.queryRunning()),
    spawnSync: (_file, args, options) => host.process.runChild(args, options),
  };
  const math = Object.create(Math); math.random = host.random;
  const proc = { argv: ['node', fileURLToPath(wrapperURL), ...argv], execPath: 'fake-node', exitCode: 0 };
  const context = vm.createContext({
    host, process: proc, Math: math, Date: { now: host.now },
    console: { log: (line) => host.io.stdout(line), error: (line) => host.io.stderr(line) },
    setTimeout: (fn, ms) => { host.sleep(ms); fn(); return 1; },
  });
  await new vm.Script(`(async () => {\n${source.replace(/^#![^\n]*\n/, '')}\n})()`, { filename: 'saved-base-wrapper.mjs' })
    .runInContext(context, { timeout: 1000 });
  return { result: JSON.parse(host.stdout.at(-1)), exitCode: proc.exitCode };
}

async function execute(argv, host) {
  if (!/export async function runRetry\(/.test(wrapperSource)) return executeLegacy(wrapperSource, argv, host);
  const { runRetry } = await import(wrapperURL);
  return runRetry(argv, host);
}

async function totalDeadlineScenario(run = execute) {
  const host = fakeHost({ counts: [4, 4, 0], results: [limited, success], durations: [50000, 1], files: { 'task.md': 'original task' } });
  const argv = ['--timeout-min', '3', '--task-file', 'task.md', '--tag', 'nx15'];
  const { result, exitCode } = await run(argv, host);
  const children = host.events.filter((event) => event.kind === 'child');
  assert.ok(children.every((event) => event.start < budget) && host.now() <= budget,
    `deadline timing: child starts=${children.map((event) => event.start)}; scheduled elapsed=${host.now()}; one original deadline=${budget}`);
  assert.equal(children.length, 1);
  assert.equal(host.now(), budget);
  assert.deepEqual(host.events.filter((event) => event.kind === 'sleep').map((event) => event.ms), [60000, 60000, 10000]);
  assert.equal(host.writes.length, 0);
  assert.equal(children[0].options.timeoutMs, 60000);
  assert.equal(Number(children[0].args.at(-1)) * 60000, 60000);
  assert.equal(result.ok, false);
  assert.equal(result.ms, budget);
  assert.equal(exitCode, 1);
  assert.equal(host.stdout.length, 1);
  assert.deepEqual(JSON.parse(host.stdout[0]), result);
  assert.deepEqual(argv, ['--timeout-min', '3', '--task-file', 'task.md', '--tag', 'nx15']);
  return { elapsedMs: host.now(), childStarts: children.map((event) => event.start), childTimeoutMs: children[0].options.timeoutMs,
    timeoutArg: children[0].args.at(-1), waits: host.events.filter((event) => event.kind === 'sleep').map((event) => event.ms),
    continuationWrites: host.writes.length, result };
}

test('NX15 total deadline includes admission and retry', async (t) => t.diagnostic(`NX15_SCENARIO ${JSON.stringify(await totalDeadlineScenario())}`));

test('NX15 helper has one expiry, clamps reads, and validates budgets and clocks', async () => {
  const { createRetryDeadline } = await import(deadlineURL);
  let clock = 20;
  const deadline = createRetryDeadline({ timeoutMs: 180000, now: () => clock });
  assert.equal(deadline.remainingMs(), 180000);
  clock += 120000; assert.equal(deadline.remainingMs(), 60000);
  clock += 50000; assert.equal(deadline.remainingMs(), 10000);
  clock -= 20000; assert.equal(deadline.remainingMs(), 10000);
  clock = 180020; assert.equal(deadline.remainingMs(), 0); assert.equal(deadline.expired(), true);
  clock = 0; assert.equal(deadline.remainingMs(), 0);
  assert.ok(Object.isFrozen(deadline));
  for (const timeoutMs of [0, -1, NaN, Infinity, -Infinity, '10', undefined, null]) {
    assert.throws(() => createRetryDeadline({ timeoutMs, now: () => 0 }), /timeoutMs/);
  }
  assert.throws(() => createRetryDeadline({ timeoutMs: 1, now: null }), /clock/);
  assert.throws(() => createRetryDeadline({ timeoutMs: 1, now: () => NaN }), /clock/);
  assert.throws(() => createRetryDeadline({ timeoutMs: Number.MAX_VALUE, now: () => Number.MAX_VALUE }), /expiry/);
  clock = NaN; assert.throws(deadline.remainingMs, /clock/);
});

for (const [name, value] of [
  ['timeout-min', '0'], ['timeout-min', '-1'], ['timeout-min', 'NaN'], ['timeout-min', 'Infinity'],
  ['timeout-min', ''], ['timeout-min', '1e309'], ['timeout-min', '1e304'], ['timeout-min', undefined],
  ['max-agents', '0'], ['max-agents', '-1'], ['max-agents', '1.5'], ['max-agents', 'NaN'],
  ['retries', '-1'], ['retries', '1.5'], ['retries', 'Infinity'], ['retries', undefined],
]) {
  test(`NX15 invalid --${name}=${String(value)} fails before process or file IO`, async () => {
    const host = fakeHost();
    const args = [`--${name}`, ...(value === undefined ? [] : [value])];
    const { result, exitCode } = await execute(args, host);
    assert.equal(result.code, 'ERR_INVALID_ARGUMENT'); assert.equal(result.ok, false); assert.equal(exitCode, 1);
    assert.equal(result.usage, null); assert.equal(result.out, null); assert.equal(result.last, '');
    assert.deepEqual(host.events, []); assert.deepEqual(host.writes, []);
    assert.equal(host.stdout.length, 1); assert.equal(host.stderr.length, 1);
  });
}

test('NX15 all timeout occurrences are validated, removed, and replaced once using remaining fractional budget', async () => {
  const host = fakeHost({ queryMs: 0.25 });
  await execute(['--timeout-min', '0.0001', '--timeout-min=7', '--timeout-min', '8', '--retries', '0', '--max-agents', '2', '--model', 'fixture-model'], host);
  const launch = host.events.find((event) => event.kind === 'child');
  assert.equal(launch.start, 0.25); assert.equal(launch.options.timeoutMs, 5);
  assert.equal(launch.args.filter((arg) => arg === '--timeout-min').length, 1);
  assert.ok(!launch.args.some((arg) => arg.startsWith('--timeout-min=')));
  assert.ok(Number(launch.args.at(-1)) * 60000 <= 5.75);
  assert.ok(Number(launch.args.at(-1)) * 60000 <= launch.options.timeoutMs);
  assert.ok(!launch.args.includes('--max-agents') && !launch.args.includes('--retries'));
  assert.deepEqual(launch.args.slice(0, 3), ['tools/ai/oa_codex.mjs', '--model', 'fixture-model']);
  for (const duplicate of [undefined, 'abc', 'NaN', '-1', '']) {
    const invalid = fakeHost();
    const { result } = await execute(['--timeout-min', '3', '--timeout-min', ...(duplicate === undefined ? [] : [duplicate])], invalid);
    assert.equal(result.code, 'ERR_INVALID_ARGUMENT'); assert.deepEqual(invalid.events, []);
  }
});

test('NX15 forwarded fractional minutes never round above launch milliseconds including large valid budgets', async () => {
  for (const ms of [1, 7, 31, 233, 59999, 60001, 99999999, 1000000001, 8640000000]) {
    const host = fakeHost();
    await execute(['--timeout-min', String(ms / 60000)], host);
    const child = host.events.find((event) => event.kind === 'child');
    const forwarded = Number(child.args.at(-1)) * 60000;
    assert.ok(forwarded > 0 && forwarded <= child.options.timeoutMs, `forwarded=${forwarded}, budget=${child.options.timeoutMs}`);
    assert.ok(child.options.timeoutMs <= ms);
  }
});

test('NX15 a positive sub-millisecond budget cannot launch a zero-timeout child', async () => {
  const host = fakeHost();
  const { result } = await execute(['--timeout-min', '0.000001'], host);
  assert.equal(result.code, 'ETIMEDOUT'); assert.equal(host.events.length, 0); assert.equal(host.writes.length, 0);
});

test('NX15 deadline starts before the first query and closes admission at exact expiry', async () => {
  for (const counts of [[4], [0]]) {
    const host = fakeHost({ counts, queryMs: 60000 });
    const { result } = await execute(['--timeout-min', '1'], host);
    assert.equal(result.code, 'ETIMEDOUT'); assert.equal(result.ms, 60000);
    assert.equal(result.usage, null); assert.equal(result.out, null);
    assert.equal(host.events.length, 1); assert.equal(host.events[0].options.timeoutMs, 10000);
    assert.equal(host.writes.length, 0);
  }
});

test('NX15 admission waits and query timeouts are capped by the original remaining budget', async () => {
  const host = fakeHost({ counts: [4] });
  const { result } = await execute(['--timeout-min', '0.25'], host);
  assert.equal(host.now(), 15000); assert.equal(result.ms, 15000);
  assert.deepEqual(host.events.map((event) => event.kind), ['query', 'sleep']);
  assert.equal(host.events[0].options.timeoutMs, 10000); assert.equal(host.events[1].ms, 15000);
  const short = fakeHost({ queryMs: 200 });
  await execute(['--timeout-min', '0.01'], short);
  assert.equal(short.events[0].options.timeoutMs, 600);
  assert.equal(short.events[1].options.timeoutMs, 400);
});

for (const count of ['', ' ', NaN, -1, 1.5, 'NaN', 'no count', null, undefined, {}, '9007199254740992', new Error('CIM denied')]) {
  test(`NX15 uncertain admission count ${String(count)} fails closed`, async () => {
    const host = fakeHost({ counts: [count] });
    const { result } = await execute([], host);
    assert.equal(result.ok, false); assert.equal(result.code, 'ERR_ADMISSION');
    assert.equal(host.events.filter((event) => event.kind === 'child').length, 0);
    assert.equal(host.writes.length, 0); assert.equal(host.now(), 0);
  });
}

test('NX15 valid zero count and successful child preserve all result keys and one JSON stdout line', async () => {
  const result0 = { ...success, usage: { input_tokens: 7 }, extra: 'retained' };
  const host = fakeHost({ counts: ['0\r\n'], results: [{ stdout: `diagnostic\n${JSON.stringify(result0)}\n`, status: 0 }] });
  const result = await execute([], host);
  assert.deepEqual(result, { result: result0, exitCode: 0 });
  assert.equal(host.stdout.length, 1); assert.equal(host.stdout[0], `${JSON.stringify(result0)}\n`);
  assert.deepEqual(host.stderr, []);
});

test('NX15 defaults retain max-agents four, three retries, and no-task-file routing', async () => {
  const host = fakeHost({ counts: [4, 0], results: [limited] });
  const { result, exitCode } = await execute(['--task', 'fixture', '--tag', 'nx15'], host);
  const children = host.events.filter((event) => event.kind === 'child');
  assert.equal(children.length, 4); assert.equal(exitCode, 1); assert.deepEqual(result, limited);
  assert.equal(children[0].options.timeoutMs, 180 * 60000 - 60000);
  assert.deepEqual(host.events.filter((event) => event.kind === 'sleep').map((event) => event.ms), [60000, 90000, 90000, 90000]);
  assert.equal(host.writes.length, 0);
  for (const child of children) assert.deepEqual(child.args.slice(0, -2), ['tools/ai/oa_codex.mjs', '--task', 'fixture', '--tag', 'nx15']);
});

test('NX15 retries zero and final exhausted attempt return without final backoff or journal reads', async () => {
  for (const retries of [0, 1, 2]) {
    const host = fakeHost({ results: [limited], durations: [7, 7, 7] });
    const { result } = await execute(['--retries', String(retries)], host);
    assert.deepEqual(result, limited);
    assert.equal(host.events.filter((event) => event.kind === 'child').length, retries + 1);
    assert.equal(host.events.filter((event) => event.kind === 'sleep').length, retries);
    assert.equal(host.now(), retries * 90000 + (retries + 1) * 7);
  }
});

test('NX15 non-rate failures return immediately; rate journal detection reads only its final 4000 characters', async () => {
  for (const stderrTail of ['ordinary failure', 'network error', 'token quota exhausted']) {
    const host = fakeHost({ results: [{ ...limited, stderrTail }] });
    await execute([], host);
    assert.equal(host.events.filter((event) => event.kind === 'child').length, 1);
    assert.equal(host.events.filter((event) => event.kind === 'sleep').length, 0);
  }
  for (const [text, expected] of [
    ['{"type":"turn.failed","message":"RATE LIMIT"}', 2],
    ['{"type":"turn.failed","message":"rate limit"}' + 'x'.repeat(4001), 1],
    ['{"type":"turn.completed","message":"rate limit"}', 1],
  ]) {
    const host = fakeHost({ results: [{ ...limited, stderrTail: '' }, success], files: { 'fake-output.jsonl': text } });
    await execute([], host);
    assert.equal(host.events.filter((event) => event.kind === 'child').length, expected);
  }
});

test('NX15 continuation is created only after admission, keeps names/tag/text, and uses remaining budget', async () => {
  const host = fakeHost({ counts: [0, 4, 0], results: [limited, success], durations: [10, 1], files: { 'jobs/task.md': 'ORIGINAL' }, random: 0.5 });
  await execute(['--timeout-min', '10', '--task-file', 'jobs/task.md', '--tag', 'nx15'], host);
  assert.equal(host.writes.length, 1);
  assert.equal(host.writes[0].name, 'jobs/task.cont1.md'); assert.equal(host.writes[0].start, 180010);
  assert.ok(host.writes[0].content.startsWith('LƯỢT TIẾP THEO (1)'));
  assert.ok(host.writes[0].content.endsWith('\n\nORIGINAL'));
  const children = host.events.filter((event) => event.kind === 'child');
  assert.ok(children[1].args.includes('nx15-cont1')); assert.ok(children[1].args.includes('jobs/task.cont1.md'));
  assert.equal(children[1].options.timeoutMs, 419990);
  assert.ok(Number(children[1].args.at(-1)) * 60000 <= 419990);
  assert.deepEqual(host.events.filter((event) => event.kind === 'sleep').map((event) => event.ms), [120000, 60000]);
});

test('NX15 no continuation is written when retry admission or source read consumes the remaining budget', async () => {
  const waiting = fakeHost({ counts: [0, 4], results: [limited], files: { 'task.md': 'original' } });
  await execute(['--timeout-min', '2', '--task-file', 'task.md'], waiting);
  assert.equal(waiting.now(), 120000); assert.equal(waiting.writes.length, 0);
  const reading = fakeHost({ results: [limited], files: { 'task.md': 'original' } });
  const read = reading.io.readFileSync;
  reading.io.readFileSync = (name, ...rest) => { const text = read(name, ...rest); if (name === 'task.md') reading.tick(30000); return text; };
  const { result } = await execute(['--timeout-min', '2', '--task-file', 'task.md'], reading);
  assert.equal(result.code, 'ETIMEDOUT'); assert.equal(reading.now(), 120000); assert.equal(reading.writes.length, 0);
  assert.equal(reading.events.filter((event) => event.kind === 'child').length, 1);
});

test('NX15 event journal reads consume budget and continuation IO errors fail without another child', async () => {
  const host = fakeHost({ results: [{ ...limited, stderrTail: '' }], files: { 'fake-output.jsonl': '{"type":"turn.failed","message":"rate limit"}' } });
  const read = host.io.readFileSync;
  host.io.readFileSync = (...args) => { host.tick(60000); return read(...args); };
  const { result } = await execute(['--timeout-min', '1'], host);
  assert.equal(result.code, 'ETIMEDOUT'); assert.equal(result.ms, 60000);
  assert.equal(host.events.filter((event) => event.kind === 'sleep').length, 0);
  for (const operation of ['readFileSync', 'writeFileSync']) {
    const broken = fakeHost({ results: [limited], files: { 'task.md': 'original' } });
    broken.io[operation] = () => { throw new Error('fixture IO denied'); };
    const { result: failed } = await execute(['--task-file', 'task.md'], broken);
    assert.equal(failed.code, 'ERR_RETRY'); assert.equal(broken.events.filter((event) => event.kind === 'child').length, 1);
    assert.match(failed.stderrTail, /fixture IO denied/);
  }
});

test('NX15 a continuation write consumes budget and an unlaunched continuation is removed', async () => {
  const host = fakeHost({ results: [limited], files: { 'task.md': 'original' } });
  const write = host.io.writeFileSync; const removed = [];
  host.io.writeFileSync = (...args) => { write(...args); host.tick(30000); };
  host.io.unlinkSync = (name) => removed.push(name);
  const { result } = await execute(['--timeout-min', '2', '--task-file', 'task.md'], host);
  assert.equal(result.code, 'ETIMEDOUT'); assert.deepEqual(removed, ['task.cont1.md']);
  assert.equal(host.events.filter((event) => event.kind === 'child').length, 1);
});

test('NX15 injected backoff distribution is preserved and capped without a post-deadline launch', async () => {
  for (const [random, expected] of [[0, 90000], [0.5, 120000], [0.999999, 149999]]) {
    const host = fakeHost({ random, results: [limited, success] });
    await execute(['--timeout-min', '10'], host);
    assert.equal(host.events.find((event) => event.kind === 'sleep').ms, expected);
  }
  const host = fakeHost({ random: 0.99999, results: [limited] });
  await execute(['--timeout-min', '1'], host);
  assert.equal(host.now(), 60000); assert.equal(host.events.filter((event) => event.kind === 'child').length, 1);
  for (const random of [NaN, -0.1, 1]) {
    const invalid = fakeHost({ random, results: [limited] });
    const { result } = await execute([], invalid); assert.equal(result.code, 'ERR_RANDOM');
    assert.equal(invalid.events.filter((event) => event.kind === 'sleep').length, 0);
  }
});

for (const stdout of ['', 'not json', '{}', 'null', '[]', 'false', '12', '"text"', '{"ok":"yes"}', 'x'.repeat(600)]) {
  test(`NX15 malformed child JSON ${stdout.slice(0, 20)} is a structured failure without retry`, async () => {
    const host = fakeHost({ results: [{ stdout, stderr: 'rate limit ' + 'e'.repeat(1000), status: 1 }] });
    const { result, exitCode } = await execute([], host);
    assert.equal(result.ok, false); assert.equal(result.code, 'ERR_CHILD_RESULT'); assert.equal(exitCode, 1);
    assert.equal(result.usage, null); assert.equal(result.out, null); assert.equal(result.last, '');
    assert.ok(result.stderrTail.length <= 800); assert.ok(result.raw.length <= 400);
    assert.equal(host.events.filter((event) => event.kind === 'child').length, 1);
    assert.equal(host.events.filter((event) => event.kind === 'sleep').length, 0);
    assert.equal(host.stdout.length, 1); assert.deepEqual(JSON.parse(host.stdout[0]), result);
  });
}

test('NX15 valid failure stderr tail remains bounded and child process errors cannot become success', async () => {
  const host = fakeHost({ results: [{ ...limited, stderrTail: 'e'.repeat(2000) }] });
  const { result } = await execute([], host); assert.equal(result.stderrTail.length, 800);
  for (const details of [{ error: new Error('spawn denied') }, { timedOut: true }, { cleanupError: 'taskkill failed' }, { signal: 'SIGTERM' }]) {
    const fake = fakeHost();
    fake.process.runChild = () => ({ stdout: JSON.stringify(success), ...details });
    const { result: failed } = await execute([], fake);
    assert.equal(failed.ok, false); assert.equal(fake.stdout.length, 1);
  }
});

test('NX15 signals stop admission and backoff before any continuation or new child', async () => {
  for (const phase of ['before', 'query', 'admission', 'backoff']) {
    const controller = new AbortController();
    const host = fakeHost({ counts: [phase === 'admission' ? 4 : 0], results: [limited], files: { 'task.md': 'original' } });
    host.signal = controller.signal;
    if (phase === 'before') controller.abort('SIGTERM');
    if (phase === 'query') {
      const query = host.process.queryRunning;
      host.process.queryRunning = (...args) => { const result = query(...args); controller.abort('SIGINT'); return result; };
    }
    if (phase === 'admission' || phase === 'backoff') host.sleep = async () => { host.tick(17); controller.abort('SIGTERM'); throw new Error('aborted'); };
    const { result } = await execute(['--task-file', 'task.md'], host);
    assert.equal(result.code, 'ABORT_ERR'); assert.equal(result.ok, false); assert.equal(host.writes.length, 0);
    assert.equal(host.events.filter((event) => event.kind === 'child').length, phase === 'backoff' ? 1 : 0);
  }
});

function fakeTimers() {
  let clock = 0, serial = 0;
  const timers = new Map();
  return {
    now: () => clock, timers,
    setTimer(fn, ms) { const id = ++serial; assert.ok(ms >= 0 && Number.isFinite(ms)); timers.set(id, { at: clock + ms, fn }); return id; },
    clearTimer(id) { timers.delete(id); },
    async advance(ms) {
      const end = clock + ms;
      for (let operations = 0; ; operations++) {
        assert.ok(operations < 200, 'bounded fake timers');
        const next = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
        if (!next || next[1].at > end) break;
        clock = next[1].at; timers.delete(next[0]); next[1].fn();
        for (let i = 0; i < 12; i++) await Promise.resolve();
      }
      clock = end;
      for (let i = 0; i < 12; i++) await Promise.resolve();
    },
  };
}

async function simulatedProcess({ platform = 'win32', queryError, queryHang = false, killError, killHang = false, closeHang = false, killDelay = 7 } = {}) {
  const { createProcessAdapter, CLEANUP_GRACE_MS } = await import(wrapperURL);
  assert.equal(CLEANUP_GRACE_MS, 5000);
  const clock = fakeTimers(), commands = [], launches = [], kills = [];
  const child = new EventEmitter(); child.pid = 43210;
  child.stdout = new PassThrough(); child.stderr = new PassThrough(); child.unref = () => {};
  const adapter = createProcessAdapter({ platform, execPath: 'fixture-node', now: clock.now,
    setTimer: clock.setTimer, clearTimer: clock.clearTimer,
    spawn(file, args, options) { launches.push({ file, args, options }); return child; },
    execFile(file, args, options, done) {
      commands.push({ file, args, options, start: clock.now() });
      if (file === 'powershell') { if (!queryHang) done(queryError, '0\r\n'); return; }
      assert.equal(file, 'taskkill');
      if (killHang) return;
      clock.setTimer(() => { done(killError, ''); if (!closeHang) child.emit('close', 1, 'SIGKILL'); }, killDelay);
    },
    kill(pid, signal) { kills.push({ pid, signal, at: clock.now() }); child.emit('close', null, signal); },
  });
  return { adapter, clock, commands, launches, kills, child };
}

test('NX15 production process query has hidden bounded PowerShell and reports query errors/timeouts', async () => {
  const normal = await simulatedProcess();
  assert.equal(await normal.adapter.queryRunning({ timeoutMs: 123.9 }), '0\r\n');
  const command = normal.commands[0];
  assert.equal(command.file, 'powershell'); assert.equal(command.options.windowsHide, true); assert.equal(command.options.timeout, 123);
  assert.equal(command.options.killSignal, 'SIGKILL');
  assert.match(command.args.at(-1), /Get-CimInstance Win32_Process/); assert.match(command.args.at(-1), /oa_codex/);
  assert.match(command.args.at(-1), /\$ErrorActionPreference = 'Stop'/);
  assert.deepEqual(command.args, ['-NoProfile', '-Command', "$ErrorActionPreference = 'Stop'; @(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'oa_codex\\.mjs' }).Count"]);
  assert.equal(normal.clock.timers.size, 0);
  const failed = await simulatedProcess({ queryError: new Error('CIM query failed') });
  await assert.rejects(failed.adapter.queryRunning({ timeoutMs: 100 }), /CIM query failed/);
  const hung = await simulatedProcess({ queryHang: true });
  const result = hung.adapter.queryRunning({ timeoutMs: 100 });
  const rejection = assert.rejects(result, /timed out/);
  await hung.clock.advance(100); await rejection;
  assert.equal(hung.commands[0].options.signal.aborted, true); assert.equal(hung.launches.length, 0);
});

test('NX15 admission query cancellation reaches the process command and starts no child', async () => {
  const fixture = await simulatedProcess({ queryHang: true }); const controller = new AbortController();
  const host = fakeHost(); host.now = fixture.clock.now; host.process = fixture.adapter; host.signal = controller.signal;
  const pending = execute([], host);
  for (let i = 0; i < 12; i++) await Promise.resolve();
  await fixture.clock.advance(123); controller.abort('SIGINT');
  const { result } = await pending;
  assert.equal(result.code, 'ABORT_ERR'); assert.equal(result.ms, 123);
  assert.equal(fixture.commands[0].options.signal.aborted, true); assert.equal(fixture.launches.length, 0);
  assert.equal(fixture.clock.timers.size, 0);
});

test('NX15 production query rechecks remaining budget and never invokes an expired command', async () => {
  const fixture = await simulatedProcess();
  await assert.rejects(fixture.adapter.queryRunning({ timeoutMs: 100, remainingMs: () => 0 }), /exhausted/);
  assert.equal(fixture.commands.length, 0);
  assert.equal(await fixture.adapter.queryRunning({ timeoutMs: 100, remainingMs: () => 9.8 }), '0\r\n');
  assert.equal(fixture.commands[0].options.timeout, 9);
});

test('NX15 production watchdog invokes only the known Windows tree with bounded cleanup grace', async () => {
  const fixture = await simulatedProcess();
  const result = fixture.adapter.runChild(['fake-child'], { timeoutMs: 250 });
  await fixture.clock.advance(250);
  assert.equal(fixture.commands.length, 1);
  const kill = fixture.commands[0];
  assert.deepEqual(kill.args, ['/T', '/F', '/PID', '43210']); assert.equal(kill.file, 'taskkill');
  assert.equal(kill.options.windowsHide, true); assert.equal(kill.options.timeout, 5000); assert.equal(kill.start, 250);
  await fixture.clock.advance(7);
  const done = await result; assert.equal(done.timedOut, true); assert.equal(done.cleanupError, null);
  assert.equal(fixture.clock.now(), 257); assert.equal(fixture.clock.timers.size, 0);
  assert.equal(fixture.launches[0].options.windowsHide, true); assert.equal(fixture.launches[0].options.detached, false);
});

test('NX15 failed or hanging Windows tree termination is a bounded reported failure', async () => {
  for (const options of [{ killError: new Error('tree denied') }, { killHang: true }, { closeHang: true }]) {
    const fixture = await simulatedProcess(options);
    const result = fixture.adapter.runChild(['fake-child'], { timeoutMs: 100 });
    await fixture.clock.advance(5100);
    const done = await result;
    assert.equal(done.timedOut, true); assert.ok(done.cleanupError);
    assert.equal(fixture.clock.timers.size, 0);
    assert.equal(fixture.launches.length, 1);
  }
});

test('NX15 signal cleanup includes grace in observed elapsed and never starts more work', async () => {
  const fixture = await simulatedProcess();
  const controller = new AbortController(); const host = fakeHost();
  host.now = fixture.clock.now; host.process = fixture.adapter; host.signal = controller.signal;
  const pending = execute(['--timeout-min', '1'], host);
  for (let i = 0; i < 12; i++) await Promise.resolve();
  assert.equal(fixture.launches.length, 1);
  await fixture.clock.advance(200); controller.abort('SIGTERM'); await fixture.clock.advance(7);
  const { result } = await pending;
  assert.equal(result.ok, false); assert.equal(result.code, 'ABORT_ERR'); assert.equal(result.ms, 207);
  assert.equal(fixture.launches.length, 1); assert.equal(host.writes.length, 0); assert.equal(host.stdout.length, 1);
  assert.match(result.stderrTail, /SIGTERM/); assert.equal(fixture.clock.timers.size, 0);
});

test('NX15 child signalled close still supervises its known tree before returning', async () => {
  const fixture = await simulatedProcess();
  const pending = fixture.adapter.runChild(['fake'], { timeoutMs: 1000 });
  fixture.child.emit('close', null, 'SIGTERM');
  assert.equal(fixture.commands[0].file, 'taskkill');
  await fixture.clock.advance(7);
  const result = await pending;
  assert.equal(result.signal, 'SIGTERM'); assert.equal(result.cleanupError, null); assert.equal(result.timedOut, false);
  assert.equal(fixture.clock.timers.size, 0);
});

test('NX15 cleanup failures reach the structured wrapper result and include the full bounded grace', async () => {
  const fixture = await simulatedProcess({ killHang: true });
  const host = fakeHost(); host.now = fixture.clock.now; host.process = fixture.adapter;
  const pending = execute(['--timeout-min', '0.001'], host);
  for (let i = 0; i < 12; i++) await Promise.resolve();
  await fixture.clock.advance(5060);
  const { result, exitCode } = await pending;
  assert.equal(result.code, 'ERR_CLEANUP'); assert.equal(result.ms, 5060); assert.equal(exitCode, 1);
  assert.equal(result.usage, null); assert.equal(result.out, null); assert.match(result.stderrTail, /cleanup/);
  assert.equal(fixture.launches.length, 1); assert.equal(host.writes.length, 0);
});

test('NX15 normal close clears watchdog; POSIX termination uses only the owned process group', async () => {
  const normal = await simulatedProcess();
  const pending = normal.adapter.runChild(['fake-child'], { timeoutMs: 100 });
  normal.child.stdout.emit('data', Buffer.from(JSON.stringify(success))); normal.child.emit('close', 0, null);
  const result = await pending;
  assert.equal(result.stdout, JSON.stringify(success)); assert.equal(result.status, 0); assert.equal(result.timedOut, false);
  assert.equal(normal.clock.timers.size, 0); assert.equal(normal.commands.length, 0);
  const posix = await simulatedProcess({ platform: 'linux' });
  const killed = posix.adapter.runChild(['fake-child'], { timeoutMs: 100 });
  await posix.clock.advance(100); await killed;
  assert.deepEqual(posix.kills, [{ pid: -43210, signal: 'SIGKILL', at: 100 }]);
  assert.equal(posix.launches[0].options.detached, true); assert.equal(posix.commands.length, 0);
});

test('NX15 process supervisor reports spawn errors, bounds stderr, and watches inherited open pipes', async () => {
  const failed = await simulatedProcess();
  const failedRun = failed.adapter.runChild(['fake'], { timeoutMs: 100 });
  delete failed.child.pid; failed.child.emit('error', new Error('fixture ENOENT'));
  const error = await failedRun; assert.match(error.error.message, /ENOENT/); assert.equal(failed.commands.length, 0);
  assert.equal(failed.clock.timers.size, 0);
  const pipes = await simulatedProcess();
  const pending = pipes.adapter.runChild(['fake'], { timeoutMs: 100 });
  pipes.child.stderr.emit('data', Buffer.from('e'.repeat(10000)));
  pipes.child.emit('exit', 0, null); // 'close' never arrives from inherited pipes until tree cleanup.
  await pipes.clock.advance(107);
  const result = await pending; assert.equal(result.timedOut, true); assert.equal(result.stderr.length, 800);
  assert.equal(pipes.commands[0].file, 'taskkill');
  const long = await simulatedProcess();
  const longRun = long.adapter.runChild(['fake'], { timeoutMs: 2147483647 + 1000 });
  assert.equal([...long.clock.timers.values()][0].at, 2147483647);
  await long.clock.advance(2147483647);
  assert.equal(long.commands.length, 0);
  assert.equal([...long.clock.timers.values()][0].at, 2147484647);
  long.child.emit('close', 0, null); await longRun; assert.equal(long.clock.timers.size, 0);
});

test('NX15 already aborted child and expired launch budget never spawn or kill anything', async () => {
  const fixture = await simulatedProcess(); const controller = new AbortController(); controller.abort('SIGINT');
  assert.equal((await fixture.adapter.runChild(['fake'], { timeoutMs: 100, signal: controller.signal })).signal, 'SIGINT');
  assert.equal((await fixture.adapter.runChild(['fake'], { timeoutMs: 100, remainingMs: () => 0 })).timedOut, true);
  assert.equal(fixture.launches.length, 0); assert.equal(fixture.commands.length, 0); assert.equal(fixture.clock.timers.size, 0);
});

test('NX15 importing production modules performs no process, task write, or timer IO', async () => {
  const patches = [], calls = [];
  const forbid = (object, key) => {
    patches.push([object, key, object[key]]);
    object[key] = () => { calls.push(key); throw new Error(`import IO: ${key}`); };
  };
  try {
    for (const key of ['spawn', 'spawnSync', 'execFile', 'execFileSync']) forbid(cp, key);
    for (const key of ['writeFileSync', 'appendFileSync', 'mkdirSync', 'unlinkSync', 'createWriteStream']) forbid(fs, key);
    for (const key of ['setTimeout', 'setInterval']) forbid(globalThis, key);
    forbid(timerPromises, 'setTimeout'); syncBuiltinESMExports();
    await import(`${wrapperURL.href}?import-safe=nx15`);
    await import(`${deadlineURL.href}?import-safe=nx15`);
    assert.deepEqual(calls, []);
  } finally {
    for (const [object, key, original] of patches) object[key] = original;
    syncBuiltinESMExports();
  }
});

// Exercise the actual CLI entry by substituting import bindings and host
// globals, removing export declarations, and wrapping top-level await only.
async function executeCLI(argv, options = {}, signalPhase) {
  const { createRetryDeadline } = await import(deadlineURL);
  const host = fakeHost(options), clock = fakeTimers(), events = [], listeners = new Map();
  const proc = {
    argv: ['fixture-node', '/fixture/oa_codex_retry.mjs', ...argv], execPath: 'fixture-node', platform: 'win32', exitCode: 0,
    on(name, fn) { listeners.set(name, fn); }, off(name) { listeners.delete(name); },
    stdout: { write: host.io.stdout }, stderr: { write: host.io.stderr },
    kill() { throw new Error('unexpected POSIX process kill'); },
  };
  let child;
  const childProcess = {
    execFile(file, args, opts, done) {
      events.push({ kind: file, args, opts, at: clock.now() });
      if (file === 'powershell') {
        if (signalPhase === 'admission') return;
        done(null, '0'); return;
      }
      assert.equal(file, 'taskkill');
      done(null, ''); child.emit('close', 1, 'SIGKILL');
    },
    spawn(file, args, opts) {
      events.push({ kind: 'spawn', file, args, opts, at: clock.now() });
      child = new EventEmitter(); child.pid = 7654;
      child.stdout = new PassThrough(); child.stderr = new PassThrough(); child.unref = () => {};
      if (signalPhase !== 'child') clock.setTimer(() => { child.stdout.emit('data', Buffer.from(JSON.stringify(options.result ?? success))); child.emit('close', 0, null); }, 0);
      return child;
    },
  };
  const bindings = [
    ["import fs from 'node:fs';", 'const fs = host.io;'],
    ["import path from 'node:path';", 'const path = host.path;'],
    ["import { spawn, execFile } from 'node:child_process';", 'const { spawn, execFile } = host.childProcess;'],
    ["import { performance } from 'node:perf_hooks';", 'const performance = { now: host.clock.now };'],
    ["import { setTimeout as sleep } from 'node:timers/promises';", 'const sleep = host.sleep;'],
    ["import { pathToFileURL, fileURLToPath } from 'node:url';", 'const { pathToFileURL, fileURLToPath } = host;'],
    ["import { createRetryDeadline } from './retry_deadline.mjs';", 'const createRetryDeadline = host.createRetryDeadline;'],
  ];
  let source = wrapperSource;
  for (const [before, after] of bindings) {
    assert.ok(source.includes(before), before); source = source.replace(before, after);
  }
  const imports = { io: host.io, path, childProcess, clock, createRetryDeadline,
    moduleURL: 'file:///fixture/oa_codex_retry.mjs', pathToFileURL: (name) => ({ href: `file://${name}` }), fileURLToPath,
    sleep: (ms, _value, { signal } = {}) => new Promise((resolve, reject) => {
      signal?.throwIfAborted();
      const onAbort = () => { clock.clearTimer(timer); reject(new Error('fixture sleep aborted')); };
      const timer = clock.setTimer(() => { signal?.removeEventListener('abort', onAbort); resolve(); }, ms);
      signal?.addEventListener('abort', onAbort, { once: true });
    }),
  };
  source = source.replace(/^#![^\n]*\n/, '').replace(/\bexport (?=(?:async function|function|const) )/g, '').replaceAll('import.meta.url', 'host.moduleURL');
  const context = vm.createContext({ host: imports, process: proc, AbortController, setTimeout: clock.setTimer, clearTimeout: clock.clearTimer });
  const pending = new vm.Script(`(async () => {\n${source}\n})()`).runInContext(context, { timeout: 1000 });
  for (let i = 0; i < 25; i++) await Promise.resolve();
  if (signalPhase) { await clock.advance(11); listeners.get('SIGTERM')(); }
  await clock.advance(0); await pending;
  assert.equal(host.stdout.length, 1); assert.equal(host.stdout[0].trim().split('\n').length, 1);
  assert.equal(listeners.size, 0); assert.equal(clock.timers.size, 0);
  return { result: JSON.parse(host.stdout[0]), exitCode: proc.exitCode, events, stderr: host.stderr };
}

test('NX15 direct CLI fake-adapter JSON, exit conventions, and signal entry work', async () => {
  const normal = await executeCLI([]);
  assert.deepEqual(normal.result, success); assert.equal(normal.exitCode, 0);
  const invalid = await executeCLI(['--timeout-min', 'NaN']);
  assert.equal(invalid.result.code, 'ERR_INVALID_ARGUMENT'); assert.equal(invalid.exitCode, 1); assert.equal(invalid.events.length, 0);
  const failure = await executeCLI(['--retries', '0'], { result: limited });
  assert.deepEqual(failure.result, limited); assert.equal(failure.exitCode, 1);
  for (const phase of ['admission', 'child', 'backoff']) {
    const stopped = await executeCLI([], phase === 'backoff' ? { result: limited } : {}, phase);
    assert.equal(stopped.result.code, 'ABORT_ERR'); assert.equal(stopped.result.ms, 11); assert.equal(stopped.exitCode, 1);
    assert.equal(stopped.events.filter((event) => event.kind === 'spawn').length, phase === 'admission' ? 0 : 1);
  }
});

test('NX15 resetting the deadline is killed by the original timing assertion', async (t) => {
  const original = fs.readFileSync(deadlineURL, 'utf8');
  const mutated = original.replace('const expiry = start + timeoutMs;', 'let expiry = start + timeoutMs;')
    .replace('const current = now();', 'const current = now(); expiry = current + timeoutMs;');
  assert.notEqual(mutated, original);
  const dataURL = (text) => `data:text/javascript;base64,${Buffer.from(text).toString('base64')}`;
  const source = wrapperSource.replace("'./retry_deadline.mjs'", JSON.stringify(dataURL(mutated)));
  const { runRetry } = await import(dataURL(source));
  await assert.rejects(() => totalDeadlineScenario((argv, host) => runRetry(argv, host)), (error) => {
    assert.match(error.message, /deadline timing/);
    t.diagnostic(`NX15_MUTATION ${error.message}`); return true;
  });
});

test('NX15 production watchdog stops a real owned Node FAKE child ignoring its timeout', { timeout: 8000 }, async (t) => {
  const { createProcessAdapter } = await import(wrapperURL);
  let owned, fallbackUsed = false;
  const host = fakeHost(), launches = [], kills = [];
  host.now = () => performance.now();
  const started = host.now();
  const killOwned = () => process.platform === 'win32' ? owned.kill('SIGKILL') : process.kill(-owned.pid, 'SIGKILL');
  host.process = createProcessAdapter({ platform: process.platform, execPath: process.execPath, now: host.now,
    setTimer: setTimeout, clearTimer: clearTimeout,
    execFile(file, args, options, done) {
      if (file === 'powershell') { done(null, '0'); return; }
      if (process.platform !== 'win32' && file === process.execPath) {
        assert.match(args[0], /phaseD\/sys\.mjs$/);
        assert.deepEqual(args.slice(1), ['count', '--type', 'node', '--match', 'oa_codex\\.mjs']);
        done(null, '0'); return;
      }
      // On a Windows test host the tree command remains injected. Only this
      // one owned Node FAKE is really killed; host tree smoke is separate.
      assert.equal(file, 'taskkill'); assert.deepEqual(args, ['/T', '/F', '/PID', String(owned.pid)]);
      kills.push({ pid: owned.pid, signal: 'SIGKILL', injectedTaskkill: true }); killOwned(); done(null, '');
    },
    spawn(file, args, options) {
      launches.push({ file, args, options });
      // The only real child in this test is this self-authored, model-free fake.
      owned = cp.spawn(file, ['-e', "process.on('SIGTERM', () => {}); console.error('FAKE ready'); setInterval(() => {}, 1000)", '--', ...args], options);
      return owned;
    },
    kill(pid, signal) { assert.equal(pid, -owned.pid); kills.push({ pid, signal }); return process.kill(pid, signal); },
  });
  const guard = setTimeout(() => { fallbackUsed = true; if (owned && owned.exitCode === null && owned.signalCode === null) killOwned(); }, 2500);
  t.after(() => clearTimeout(guard));
  const { result, exitCode } = await execute(['--timeout-min', '0.01'], host);
  const elapsed = host.now() - started;
  assert.equal(fallbackUsed, false); assert.equal(result.code, 'ETIMEDOUT'); assert.equal(result.ok, false); assert.equal(exitCode, 1);
  assert.equal(launches.length, 1); assert.equal(kills.length, 1); assert.equal(owned.signalCode, 'SIGKILL');
  assert.match(result.stderrTail, /FAKE ready/);
  assert.ok(elapsed >= 550 && elapsed < 2000, `actual supervision elapsed=${elapsed}`);
  assert.ok(Math.abs(result.ms - elapsed) < 100); assert.equal(result.usage, null); assert.equal(result.out, null);
  assert.throws(() => process.kill(owned.pid, 0), { code: 'ESRCH' });
  assert.equal(host.stdout.length, 1); assert.equal(host.writes.length, 0);
  t.diagnostic(`NX15_WATCHDOG ${JSON.stringify({ ownedPid: owned.pid, elapsed, observedMs: result.ms, code: result.code, exitSignal: owned.signalCode, fallbackUsed })}`);
});
