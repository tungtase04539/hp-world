import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { EventEmitter } from 'node:events';
import { StringDecoder } from 'node:string_decoder';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { pathHas } from '../helpers/env_gate.mjs';

const runnerPath = fileURLToPath(new URL('../../tools/ai/oa_codex.mjs', import.meta.url));
const journalURL = new URL('../../tools/ai/codex_usage_journal.mjs', import.meta.url);
const journal = pathHas(fileURLToPath(journalURL)) ? await import(journalURL.href) : null;
const json = value => JSON.parse(JSON.stringify(value));
const envURL = new URL('../../phaseD/env.mjs', import.meta.url);

// Evaluate the real defaults with synthetic homes and no account filesystem IO.
function hostConfig(platform, env) {
  const source = fs.readFileSync(envURL, 'utf8')
    .replace(/^import .*;\n/gm, '')
    .replace(/^export /gm, '')
    .replaceAll('import.meta.url', JSON.stringify(envURL.href));
  return new vm.Script(`${source}\n({ HPW_WORK, HPW_CODEX_BIN, resolveAccount, MAC_HOST_RULES });`).runInNewContext({
    os: { homedir: () => platform === 'win32' ? 'C:/Users/Admin' : '/fixture/user' },
    path: platform === 'win32' ? path.win32 : path.posix,
    fs: { existsSync() { assert.fail('default selection must not inspect account material'); } },
    fileURLToPath, process: { platform, env: { HPW_WORK: '/tmp/hp-world-work', ...env }, argv: [] }, console,
  }, { timeout: 2000 });
}

// Writes and acknowledged fsync prefixes are separate. Reading evidence never
// drains a stream, advances a clock, closes a child, or flushes pending writes.
class MemoryFS {
  files = new Map(); durable = new Map(); fds = new Map(); nextFd = 10;
  pendingRaw = []; acknowledgements = []; operations = []; fault = null;
  check(op, name) {
    this.operations.push({ op, name });
    if (this.fault?.(op, name)) throw Object.assign(new Error('synthetic IO failure'), { code: 'EIO' });
  }
  name(fd) { return typeof fd === 'number' ? this.fds.get(fd) : String(fd); }
  mkdirSync() {}
  existsSync(p) { return this.files.has(String(p)); }
  openSync(p, flags) {
    p = String(p); this.check('open', p);
    if (typeof flags === 'number') {
      if (!this.files.has(p)) throw Object.assign(new Error('absent'), { code: 'ENOENT' });
      const fd = this.nextFd++; this.fds.set(fd, p); return fd;
    }
    if (flags.includes('x') && this.files.has(p)) throw Object.assign(new Error('collision'), { code: 'EEXIST' });
    if (flags.includes('w') || (flags.includes('a') && !this.files.has(p))) this.files.set(p, Buffer.alloc(0));
    if (!this.files.has(p)) throw Object.assign(new Error('absent'), { code: 'ENOENT' });
    const fd = this.nextFd++; this.fds.set(fd, p); return fd;
  }
  appendFileSync(p, data) {
    p = this.name(p); this.check('append', p);
    this.files.set(p, Buffer.concat([this.files.get(p) || Buffer.alloc(0), Buffer.from(data)]));
  }
  fsyncSync(fd) {
    const p = this.name(fd); this.check('fsync', p);
    this.durable.set(p, Buffer.from(this.files.get(p)));
    this.acknowledgements.push({ path: p, bytes: this.files.get(p).length });
  }
  closeSync(fd) { this.check('close', this.name(fd)); this.fds.delete(fd); }
  readFileSync(p, encoding) {
    const b = this.files.get(this.name(p));
    if (!b) throw Object.assign(new Error('absent'), { code: 'ENOENT' });
    return encoding ? b.toString(encoding) : Buffer.from(b);
  }
  fstatSync(fd) { return { size: this.files.get(this.name(fd)).length }; }
  readSync(fd, buf, offset, length, position) {
    const data = this.files.get(this.name(fd));
    return data.copy(buf, offset, position, position + length);
  }
  ftruncateSync(fd, length) {
    const p = this.name(fd); this.check('truncate', p); this.files.set(p, this.files.get(p).subarray(0, length));
  }
  createWriteStream(p) {
    return { write: b => this.pendingRaw.push({ path: p, bytes: Buffer.from(b) }), end() {} };
  }
  prefix(suffix = '.usage.jsonl') {
    return [...this.durable].find(([p]) => p.endsWith(suffix))?.[1] || Buffer.alloc(0);
  }
  rows(suffix) {
    const value = [...this.files].find(([p]) => p.endsWith(suffix))?.[1]?.toString() || '';
    return value.trim() ? value.trim().split('\n').map(l => JSON.parse(l)) : [];
  }
}

function boot({ io = new MemoryFS(), source = fs.readFileSync(runnerPath, 'utf8'), now = 100000, argv = [], env = {}, guard = t => t, top = '/tmp/hp-world-work/nx16', platform = 'win32' } = {}) {
  const child = new EventEmitter(); child.pid = 10;
  for (const name of ['stdin', 'stdout', 'stderr']) {
    child[name] = new EventEmitter();
    child[name].destroy = () => { child[name].destroyed = true; };
  }
  child.stdin.end = (task, encoding) => { child.input = { task, encoding }; };
  child.kill = () => { child.killed = true; };
  const timers = new Set(), logs = [], errors = [], spawns = [], treeKills = [];
  class FakeDate extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } }
  const fakeProcess = {
    argv: ['node', 'oa_codex.mjs', '--cwd', '/tmp/hp-world-work/nx16', '--task', 'synthetic task', ...argv],
    env, platform, kill: (...args) => treeKills.push(['posix', args]), exitCode: undefined, exit: code => { throw Object.assign(new Error('fake exit'), { exitCode: code }); }
  };
  const bindings = {
    fs: io, path, StringDecoder,
    ...hostConfig(platform, env), MAC_HOST_RULES: 'MAC FIXTURE RULES\n\n',
    spawn: (exe, args, options) => { spawns.push({ exe, args, options, durableAtSpawn: Buffer.from(io.prefix()) }); return child; },
    spawnSync: (...args) => { treeKills.push(args); return { status: 0 }; },
    execFileSync: () => top,
    guardText: guard, ...journal
  };
  // Only import bindings / host globals are substituted. Accounting and parser
  // statements are byte-for-byte runner source, including when overlaid on BASE.
  const imports = {
    "import fs from 'fs';": 'const fs = __host.fs;',
    "import path from 'path';": 'const path = __host.path;',
    "import { spawn, spawnSync, execFileSync } from 'child_process';": 'const { spawn, spawnSync, execFileSync } = __host;',
    "import { guardText } from './ds_min.mjs';": 'const { guardText } = __host;',
    "import { StringDecoder } from 'node:string_decoder';": 'const { StringDecoder } = __host;',
    "import { createUsageJournal } from './codex_usage_journal.mjs';": 'const { createUsageJournal } = __host;',
    "import { HPW_WORK, HPW_CODEX_BIN, resolveAccount, MAC_HOST_RULES } from '../../phaseD/env.mjs';": 'const { HPW_WORK, HPW_CODEX_BIN, resolveAccount, MAC_HOST_RULES } = __host;'
  };
  for (const [a, b] of Object.entries(imports)) source = source.replace(a, b);
  assert.doesNotMatch(source, /^import /m, 'harness must bind every import explicitly');
  const context = vm.createContext({
    __host: bindings, process: fakeProcess, Buffer, TextDecoder, Date: FakeDate,
    console: { log: l => logs.push(JSON.parse(l)), error: l => errors.push(l) },
    setTimeout: (fn, ms) => { const t = { fn, ms, unref() { return t; } }; timers.add(t); return t; },
    clearTimeout: t => timers.delete(t)
  });
  new vm.Script(source, { filename: runnerPath }).runInContext(context, { timeout: 2000 });
  return {
    io, child, logs, errors, spawns, timers, treeKills, process: fakeProcess,
    emit: (event, newline = true) => child.stdout.emit('data', Buffer.from(JSON.stringify(event) + (newline ? '\n' : ''))),
    tick: ms => { for (const t of [...timers]) if (t.ms === ms) { timers.delete(t); t.fn(); } },
    last: (text = 'synthetic completion') => {
      const p = spawns[0].args[spawns[0].args.indexOf('-o') + 1];
      io.files.set(p, Buffer.from(text));
    }
  };
}

const turn = (id, input = 40, output = 5, extra = {}) => ({
  type: 'turn.completed', thread_id: 'thread-a', turn_id: id,
  usage: { input_tokens: input, output_tokens: output }, ...extra
});

// This case must be independently runnable on BASE with only this new test
// overlaid. In particular an absent journal module must not be its red reason.
test('NX16 usage survives missing child close', () => {
  const r = boot();
  r.emit(turn('turn-a'));
  const prefix = r.io.prefix(); // synchronous observation at the crash boundary
  const rows = prefix.toString().split('\n').filter(Boolean).map(l => JSON.parse(l));
  const usages = rows.filter(row => row.kind === 'usage');
  assert.equal(usages.length, 1, 'zero durable usage acknowledgements before finish on BASE');
  const start = JSON.parse(r.spawns[0].durableAtSpawn.toString().trim());
  assert.equal(start.kind, 'start', 'start fsynced before child spawn');
  assert.equal(start.schema, 'codex-usage/1');
  assert.equal(start.runId, usages[0].runId);
  assert.equal(r.logs.length, 0);
  assert.equal(r.io.rows('codex_spend.jsonl').length, 0);
  assert.equal(r.io.pendingRaw.length, 1, 'raw event stream is still pending, never durable evidence');
  assert.equal(usages[0].source, 'usage');
  assert.deepEqual(usages[0].counters, { input_tokens: 40, output_tokens: 5 });
  const recovered = journal.recoverUsageJournal({ bytes: prefix });
  assert.deepEqual(recovered.known, { input_tokens: 40, output_tokens: 5 });
  assert.equal(recovered.state, 'incomplete');
  assert.ok(recovered.unknownCauses.includes('terminal_missing'));
  assert.ok(!rows.some(row => row.kind === 'terminal'));
});

const recover = r => journal.recoverUsageJournal({ bytes: r.io.prefix() });
const rowsOf = r => r.io.prefix().toString().trim().split('\n').map(l => JSON.parse(l));
function finishRun(r, code = 0, last = true) {
  if (last) r.last();
  r.child.emit('close', code);
  assert.equal(r.logs.length, 1, 'one stdout result');
  assert.equal(r.io.rows('codex_spend.jsonl').length, 1, 'one legacy spend row');
  return r.logs[0];
}

test('NX16 import is IO-free and schema/exports are versioned', () => {
  assert.equal(typeof journal.createUsageJournal, 'function');
  assert.equal(typeof journal.recoverUsageJournal, 'function');
  assert.equal(journal.USAGE_SCHEMA, 'codex-usage/1');
  assert.equal(journal.MAX_JOURNAL_LINE_BYTES, 16384);
  assert.equal(journal.MAX_JOURNAL_BYTES, 64 * 1024 * 1024);
  const source = fs.readFileSync(journalURL, 'utf8');
  assert.match(source, /export function createUsageJournal\(/);
  assert.match(source, /export function recoverUsageJournal\(/);
  // A fresh isolate binding hostile fs proves import cannot touch storage.
  const body = source.replace("import fs from 'node:fs';", 'const fs = __fs;')
    .replace("import path from 'node:path';", 'const path = __path;')
    .replace("import { createHash, randomUUID } from 'node:crypto';", 'const { createHash, randomUUID } = __crypto;')
    .replaceAll('export ', '');
  new vm.Script(body).runInNewContext({
    __fs: new Proxy({}, { get() { throw new Error('import IO'); } }),
    __path: {}, __crypto: {}, Buffer, TextDecoder
  }, { timeout: 2000 });
});

test('NX16 real parser normalizes all envelopes and separates cumulative scopes', () => {
  const r = boot();
  r.emit({ type: 'thread.started', thread_id: 'thread-a' });
  r.emit(turn('turn-a', 10, 2));
  r.emit(turn('turn-a', 10, 2));
  r.emit(turn('turn-a', 15, 4));
  r.emit(turn('turn-b', 7, 1));
  const turnSummary = recover(r);
  assert.deepEqual(turnSummary.known, { input_tokens: 22, output_tokens: 5 });
  assert.equal(turnSummary.scopes.length, 2);
  r.emit({ type: 'request.completed', request_id: 'request-a', payload: { usage: { input_tokens: 3, output_tokens: 1 } } });
  r.emit({ type: 'request.completed', request_id: 'request-b', payload: { usage: { input_tokens: 6, output_tokens: 2 } } });
  r.emit({ msg: { info: { total_token_usage: { input_tokens: 60, output_tokens: 8 } } } });
  r.emit({ msg: { info: { total_token_usage: { input_tokens: 60, output_tokens: 8 } } } });
  r.emit({ msg: { info: { total_token_usage: { input_tokens: 70, output_tokens: 10 } } } });
  const got = recover(r);
  assert.deepEqual(got.knownByKind.turn, { input_tokens: 22, output_tokens: 5 });
  assert.deepEqual(got.knownByKind.request, { input_tokens: 9, output_tokens: 3 });
  assert.deepEqual(got.knownByKind.session, { input_tokens: 70, output_tokens: 10 });
  assert.deepEqual(got.known, { input_tokens: 22, output_tokens: 5 }, 'session baseline is not spend for this invocation; overlapping views never sum');
  assert.deepEqual(got.sessionCounters, { input_tokens: 70, output_tokens: 10 });
  assert.deepEqual(got.sessionObservedIncreases, { input_tokens: 10, output_tokens: 2 });
  assert.ok(got.unknownCauses.includes('session_baseline_unknown'));
  assert.ok(got.unknownCauses.includes('overlapping_scope_kinds'));
  assert.deepEqual([...new Set(rowsOf(r).filter(x => x.kind === 'usage').map(x => x.source))].sort(),
    ['msg.info.total_token_usage', 'payload.usage', 'usage']);
  const log = finishRun(r);
  assert.deepEqual(log.usage, { input_tokens: 70, output_tokens: 10 }, 'legacy latest object');
});

test('NX16 known and unknown semantics stay separate with observed zero versus missing', () => {
  const r = boot();
  r.emit(turn('turn-a', 0, 0));
  r.emit({ type: 'other', usage: { input_tokens: 99, output_tokens: 3 } });
  r.emit({ type: 'other', payload: { turn_id: 'turn-b', usage: { input_tokens: 80 } } });
  r.emit({ msg: { info: { total_token_usage: { input_tokens: 60 } } } }); // no session identity
  r.emit({ type: 'usage.delta', usage: { input_tokens: 7 } }); // no stable ID/scope
  const got = recover(r);
  assert.deepEqual(got.known, { input_tokens: 0, output_tokens: 0 });
  for (const code of ['semantics_unknown', 'scope_missing', 'delta_identity_missing']) assert.ok(got.unknownCauses.includes(code), code);
  assert.equal(got.complete, false);
  const log = finishRun(r);
  assert.deepEqual(log.usage, { input_tokens: 7 }, 'last ambiguous object is retained by legacy');
  assert.deepEqual(r.io.rows('codex_spend.jsonl')[0].usage, log.usage);
  const empty = boot(); finishRun(empty);
  assert.equal(empty.logs[0].usage, null);
  assert.deepEqual(recover(empty).known, {});
  assert.ok(recover(empty).unknownCauses.includes('usage_missing'));
  assert.equal(recover(empty).complete, false);
  const zero = boot(); zero.emit(turn('turn-zero', 0, 0)); finishRun(zero);
  assert.equal(recover(zero).complete, true);
  assert.deepEqual(recover(zero).known, { input_tokens: 0, output_tokens: 0 });
});

test('NX16 resumed session snapshots retain raw maxima without attributing a previous invocation baseline', () => {
  const r = boot();
  r.emit({ type: 'thread.started', thread_id: 'resumed-thread' });
  const session = n => ({ msg: { info: { total_token_usage: { input_tokens: n } } } });
  r.emit(session(100));
  const first = recover(r);
  assert.deepEqual(first.sessionCounters, { input_tokens: 100 });
  assert.deepEqual(first.known, {}, 'unknown invocation baseline is never an exact zero or a 100-token bill');
  assert.ok(first.unknownCauses.includes('session_baseline_unknown'));
  r.emit(session(100)); r.emit(session(120)); r.emit(session(110));
  finishRun(r);
  const got = recover(r);
  assert.deepEqual(got.sessionCounters, { input_tokens: 120 });
  assert.deepEqual(got.sessionObservedIncreases, { input_tokens: 20 });
  assert.deepEqual(got.known, { input_tokens: 20 });
  assert.equal(got.complete, false);
  assert.ok(got.unknownCauses.includes('counter_decrease'));
  const next = boot({ now: 100006 });
  next.emit({ type: 'thread.started', thread_id: 'resumed-thread' }); next.emit(session(120));
  assert.notEqual(recover(next).runId, got.runId);
  assert.deepEqual(recover(next).known, {}, 'continuation cannot count the entire previous session again');
  const nested = boot();
  nested.emit({ msg: { session_id: 'session-a', info: { total_token_usage: { input_tokens: 10 } } } });
  nested.emit({ msg: { session_id: 'session-a', info: { total_token_usage: { input_tokens: 12 } } } });
  assert.deepEqual(recover(nested).known, { input_tokens: 2 });
  assert.ok(rowsOf(nested).find(x => x.kind === 'usage').identity.session);
  const enrichment = boot();
  enrichment.emit({ thread_id: 'thread-a', msg: { info: { total_token_usage: { input_tokens: 100 } } } });
  enrichment.emit({ thread_id: 'thread-a', session_id: 'session-a', msg: { info: { total_token_usage: { input_tokens: 100 } } } });
  assert.deepEqual(recover(enrichment).sessionCounters, { input_tokens: 100 }, 'enriched parent identity never doubles a session');
  assert.ok(recover(enrichment).unknownCauses.includes('ambiguous_scope_identity'));
});

test('NX16 deltas require event identity, deduplicate per scope and diagnose conflicts', () => {
  const r = boot();
  const delta = (scope, event, value) => ({ type: 'usage.delta', turn_id: scope, event_id: event, usage: { input_tokens: value } });
  r.emit(delta('turn-a', 'event-a', 4));
  r.emit(delta('turn-a', 'event-a', 4));
  r.emit(delta('turn-a', 'event-b', 3));
  r.emit(delta('turn-b', 'event-a', 2)); // same event ID, different actual scope
  assert.deepEqual(recover(r).known, { input_tokens: 9 });
  r.emit(delta('turn-a', 'event-a', 90));
  assert.deepEqual(recover(r).known, { input_tokens: 9 });
  assert.ok(recover(r).unknownCauses.includes('conflicting_event_id'));
  r.emit({ type: 'usage.delta', turn_id: 'turn-a', usage: { input_tokens: 40 } });
  assert.deepEqual(recover(r).known, { input_tokens: 9 });
  assert.ok(recover(r).unknownCauses.includes('delta_identity_missing'));
});

test('NX16 cumulative replay, increases, decreases, resets and out-of-order events never add twice', () => {
  const r = boot();
  r.emit(turn('turn-a', 10, 2)); r.emit(turn('turn-a', 10, 2));
  r.emit(turn('turn-a', 20, 4)); r.emit(turn('turn-a', 15, 3));
  r.emit(turn('turn-a', 2, 1)); // unexplained reset remains unresolved
  assert.deepEqual(recover(r).known, { input_tokens: 20, output_tokens: 4 });
  assert.ok(recover(r).unknownCauses.includes('counter_decrease'));
  r.emit(turn('turn-b', 2, 1)); // explicit new turn permits a fresh counter
  assert.deepEqual(recover(r).known, { input_tokens: 22, output_tokens: 5 });
  r.emit(turn('turn-b', 3, 1, { event_id: 'snapshot-a' }));
  r.emit(turn('turn-b', 4, 1, { event_id: 'snapshot-a' })); // conflicting replay, not a new observation
  assert.deepEqual(recover(r).known, { input_tokens: 23, output_tokens: 5 });
  assert.ok(recover(r).unknownCauses.includes('conflicting_event_id'));
  const noParent = boot();
  noParent.emit({ type: 'turn.completed', turn_id: 'turn-a', usage: { input_tokens: 10 } });
  noParent.emit(turn('turn-a', 10, 0));
  assert.deepEqual(recover(noParent).known, { input_tokens: 10 });
  assert.ok(recover(noParent).unknownCauses.includes('ambiguous_scope_identity'));
  const enrich = boot(); enrich.emit(turn('turn-a', 10, 1));
  enrich.emit(turn('turn-a', 10, 1, { session_id: 'session-a' }));
  assert.deepEqual(recover(enrich).known, { input_tokens: 10, output_tokens: 1 });
  assert.ok(recover(enrich).unknownCauses.includes('ambiguous_scope_identity'));
});

test('NX16 duplicate envelope paths never duplicate scope totals and conflicting metadata remains unknown', () => {
  const r = boot();
  r.emit({ ...turn('turn-a', 5, 2), payload: { usage: { input_tokens: 5, output_tokens: 2 } } });
  assert.equal(recover(r).observations, 2);
  assert.deepEqual(recover(r).known, { input_tokens: 5, output_tokens: 2 });
  r.emit({ type: 'request.completed', request_id: 'request-a', payload: { request_id: 'request-b', usage: { input_tokens: 9 } } });
  r.emit({ type: 'usage', turn_id: 'turn-b', usage_semantics: 'delta', event_id: 'event-a', payload: { usage_semantics: 'cumulative', usage: { input_tokens: 10 } } });
  const got = recover(r);
  assert.ok(got.unknownCauses.includes('identity_conflict'));
  assert.ok(got.unknownCauses.includes('semantics_conflict'));
  assert.deepEqual(got.known, { input_tokens: 5, output_tokens: 2 });
  const mixed = boot();
  mixed.emit(turn('turn-a', 10, 1));
  mixed.emit({ type: 'usage.delta', thread_id: 'thread-a', turn_id: 'turn-a', event_id: 'event-a', usage: { input_tokens: 3 } });
  assert.equal(recover(mixed).known.input_tokens, 10);
  assert.ok(recover(mixed).unknownCauses.includes('mixed_counter_semantics'));
});

test('NX16 recognized counters are bounded and content is excluded; no invented cache, reasoning or USD', () => {
  const r = boot();
  r.emit({ type: 'usage', usage_semantics: 'cumulative', request_id: 'request-a',
    usage: { input_tokens: 10, output_tokens: -1, total_tokens: '11', cached_input_tokens: 0,
      prompt_tokens: 9, input_tokens_details: { cached_tokens: 2, text: 'omitted detail' },
      output_tokens_details: { reasoning_tokens: 1 }, arbitrary: 'omitted usage text' },
    prompt: 'omitted prompt', answer: 'omitted answer', stderr: 'omitted stderr', env: { sample: 'omitted env' }
  });
  const row = rowsOf(r).find(x => x.kind === 'usage');
  assert.deepEqual(row.counters, { cached_input_tokens: 0, input_tokens: 10,
    'input_tokens_details.cached_tokens': 2, 'output_tokens_details.reasoning_tokens': 1, prompt_tokens: 9 });
  assert.ok(row.issues.includes('invalid_counter'));
  assert.doesNotMatch(r.io.prefix().toString(), /omitted|USD|usd|prompt"|answer"|stderr|env"/);
  assert.equal(row.identity.request.length, 64, 'identity hashed to a fixed bounded value');
  assert.equal(row.counters.total_tokens, undefined);
  const legacy = finishRun(r);
  assert.equal(legacy.usage.arbitrary, 'omitted usage text', 'legacy usage object is not replaced by normalized counters');
  assert.equal(legacy.usage.output_tokens, -1);
  assert.deepEqual(legacy.usage.input_tokens_details, { cached_tokens: 2, text: 'omitted detail' });
  const plain = boot(); plain.emit(turn('turn-a'));
  assert.deepEqual(rowsOf(plain).find(x => x.kind === 'usage').counters, { input_tokens: 40, output_tokens: 5 });
  const extreme = boot();
  extreme.child.stdout.emit('data', Buffer.from('{"type":"turn.completed","turn_id":"t","usage":{"input_tokens":1e400,"output_tokens":9007199254740992,"total_tokens":4}}\n'));
  assert.deepEqual(recover(extreme).known, { total_tokens: 4 });
  assert.ok(recover(extreme).unknownCauses.includes('invalid_counter'));
});

test('NX16 parser handles split UTF-8, split records, raw logging and complete final records without newline', () => {
  const r = boot();
  const event = { ...turn('turn-é', 12, 2), event_id: 'event-é', extra: 'omitted é' };
  const b = Buffer.from(JSON.stringify(event));
  const split = b.indexOf(Buffer.from('é')) + 1;
  r.child.stdout.emit('data', b.subarray(0, split));
  r.child.stdout.emit('data', b.subarray(split));
  assert.equal(recover(r).observations, 0, 'unterminated event not accepted prematurely');
  r.last(); r.child.emit('exit', 0); // inherited pipes never close
  r.tick(10000);
  assert.deepEqual(recover(r).known, { input_tokens: 12, output_tokens: 2 });
  assert.equal(recover(r).complete, true);
  assert.deepEqual(r.logs[0].usage, event.usage);
  assert.deepEqual(Buffer.concat(r.io.pendingRaw.map(x => x.bytes)), b, 'raw bytes preserved');
  r.child.emit('close', 0); r.tick(10000);
  assert.equal(r.logs.length, 1); assert.equal(r.io.rows('codex_spend.jsonl').length, 1);
  assert.equal(rowsOf(r).filter(x => x.kind === 'terminal').length, 1);
  assert.equal(r.child.stdout.destroyed, true);
});

test('NX16 parser bounds incomplete/oversized records and preserves earlier durable usage', () => {
  const r = boot(); r.emit(turn('turn-a', 10, 1));
  r.child.stdout.emit('data', Buffer.from('{"usage":'));
  finishRun(r);
  assert.deepEqual(recover(r).known, { input_tokens: 10, output_tokens: 1 });
  assert.ok(recover(r).unknownCauses.includes('incomplete_event'));
  const big = boot(); big.emit(turn('turn-a', 5, 1));
  for (let i = 0; i < 1100; i++) big.child.stdout.emit('data', Buffer.from('x'.repeat(1024)));
  big.child.stdout.emit('data', Buffer.from('\n'));
  big.emit(turn('turn-b', 2, 1)); finishRun(big);
  assert.deepEqual(recover(big).known, { input_tokens: 7, output_tokens: 2 });
  assert.ok(recover(big).unknownCauses.includes('stream_line_too_long'));
  assert.equal(rowsOf(big).filter(x => x.kind === 'diagnostic').length, 1);
  const bad = boot(); bad.child.stdout.emit('data', Buffer.from('{bad}\n'));
  bad.emit(turn('turn-a')); finishRun(bad);
  assert.ok(recover(bad).unknownCauses.includes('invalid_event_json'));
});

test('NX16 real parser append/fsync errors are latched past JSON catch and retain latest legacy fields', () => {
  for (const operation of ['append', 'fsync']) {
    const r = boot(); r.emit(turn('turn-a', 10, 1));
    const old = Buffer.from(r.io.prefix());
    r.io.fault = (op, name) => op === operation && name?.endsWith('.usage.jsonl');
    r.emit(turn('turn-a', 20, 3));
    const log = finishRun(r);
    assert.equal(log.ok, false, operation);
    assert.equal(log.code, 1);
    assert.match(log.stderrTail, /usage journal failed/);
    assert.deepEqual(log.usage, { input_tokens: 20, output_tokens: 3 });
    assert.equal(log.last, 'synthetic completion');
    assert.equal(r.process.exitCode, 1);
    assert.deepEqual(r.io.prefix(), old, 'only the acknowledged fsynced prefix is durable evidence');
    assert.deepEqual(recover(r).known, { input_tokens: 10, output_tokens: 1 });
    assert.equal(recover(r).state, 'incomplete');
    assert.equal(r.child.killed, true);
    r.child.emit('close', 0); assert.equal(r.logs.length, 1);
  }
});

test('NX16 persistent start/terminal IO failures refuse success and collisions happen before spawn', () => {
  for (const operation of ['open', 'append', 'fsync']) {
    const io = new MemoryFS(); io.fault = (op, name) => op === operation && name?.endsWith('.usage.jsonl');
    const r = boot({ io });
    assert.equal(r.spawns.length, 0);
    assert.equal(r.logs.length, 1);
    assert.equal(r.logs[0].ok, false);
    assert.equal(r.logs[0].usage, null);
    assert.equal(io.rows('codex_spend.jsonl').length, 1);
  }
  for (const operation of ['append', 'fsync']) {
    const r = boot(); r.emit(turn('turn-a'));
    r.io.fault = (op, name) => op === operation && name?.endsWith('.usage.jsonl');
    const log = finishRun(r);
    assert.equal(log.ok, false); assert.equal(log.code, 1);
    assert.equal(recover(r).state, 'incomplete');
    assert.deepEqual(recover(r).known, { input_tokens: 40, output_tokens: 5 });
  }
  const first = boot(); first.emit(turn('turn-a'));
  const original = Buffer.from(first.io.prefix());
  const second = boot({ io: first.io });
  assert.equal(second.spawns.length, 0); assert.equal(second.logs[0].ok, false);
  assert.match(second.logs[0].stderrTail, /collision/);
  assert.deepEqual(first.io.prefix(), original);
  assert.equal(first.io.pendingRaw.length, 1, 'collision never opens/truncates raw stream');
  const next = boot({ io: first.io, now: 100001 });
  const starts = [...first.io.durable].map(([, b]) => JSON.parse(b.toString().split('\n')[0]));
  assert.equal(new Set(starts.map(s => s.runId)).size, 2, 'same tag continuation has distinct invocation');
  assert.equal(next.spawns.length, 1);
});

test('NX16 success/failure/abort/zero-usage preserve legacy keys and terminal states', () => {
  for (const [code, last, state, ok] of [[0, true, 'completed', true], [1, true, 'failed', false], [null, false, 'unknown', false], [0, false, 'failed', false]]) {
    const r = boot(); r.emit(turn('turn-a'));
    const log = finishRun(r, code, last);
    assert.equal(log.ok, ok);
    assert.deepEqual(Object.keys(log).sort(), (ok ? ['ok', 'ms', 'usage', 'last', 'out'] : ['ok', 'ms', 'usage', 'last', 'out', 'code', 'stderrTail']).sort());
    const spend = r.io.rows('codex_spend.jsonl')[0];
    assert.deepEqual(Object.keys(spend).sort(), ['at', 'tag', 'model', 'usage', 'ms', 'code'].sort());
    assert.deepEqual(log.usage, spend.usage);
    assert.equal(spend.code, code);
    assert.equal(recover(r).state, state);
    assert.equal(recover(r).complete, ok);
    r.child.emit('close', code); r.child.emit('exit', code); r.tick(10000);
    assert.equal(r.logs.length, 1); assert.equal(r.io.rows('codex_spend.jsonl').length, 1);
  }
  const abort = boot(); abort.emit(turn('turn-a')); abort.tick(180 * 60000);
  finishRun(abort, 1);
  assert.equal(recover(abort).state, 'aborted');
  const failed = boot(); failed.emit(turn('turn-a')); failed.emit({ type: 'turn.failed' });
  finishRun(failed, 1); assert.ok(recover(failed).unknownCauses.includes('turn_failed'));
  const signal = boot(); signal.emit(turn('turn-a')); signal.last(); signal.child.emit('close', null, 'SIGTERM');
  assert.equal(recover(signal).state, 'aborted');
  const error = boot(); error.child.emit('error', new Error('synthetic child failure'));
  assert.equal(error.logs.length, 1); assert.equal(error.logs[0].ok, false);
  assert.deepEqual(recover(error).known, {}); assert.ok(recover(error).unknownCauses.includes('usage_missing'));
  error.child.emit('close', null); assert.equal(error.logs.length, 1);
});

test('NX16 recovery reads only valid prefix and reports byte offsets for truncated tails/interior corruption', () => {
  const r = boot(); r.emit(turn('turn-a', 10, 2)); r.emit(turn('turn-b', 5, 1)); finishRun(r);
  const bytes = r.io.prefix();
  const lines = bytes.toString().trimEnd().split('\n');
  const boundary = Buffer.byteLength(lines.slice(0, 2).join('\n') + '\n');
  const prefix = bytes.subarray(0, boundary);
  const truncated = Buffer.concat([prefix, Buffer.from('{"schema":"codex-usage/1","id":"é')]);
  const a = journal.recoverUsageJournal({ bytes: truncated });
  assert.equal(a.ok, true); assert.equal(a.complete, false);
  assert.deepEqual(a.known, { input_tokens: 10, output_tokens: 2 });
  assert.equal(a.incompleteTail.offset, boundary);
  assert.equal(a.validBytes, boundary);
  assert.ok(a.unknownCauses.includes('incomplete_tail'));
  assert.deepEqual(journal.recoverUsageJournal({ bytes: truncated }), a, 'recovery replay deterministic');
  const corrupt = Buffer.concat([prefix, Buffer.from('not-json\n'), bytes.subarray(boundary)]);
  const bad = journal.recoverUsageJournal({ bytes: corrupt });
  assert.equal(bad.ok, false); assert.equal(bad.validBytes, boundary);
  assert.deepEqual(bad.known, { input_tokens: 10, output_tokens: 2 });
  assert.equal(bad.diagnostics.at(-1).offset, boundary);
  const noNewline = journal.recoverUsageJournal({ bytes: bytes.subarray(0, bytes.length - 1) });
  assert.equal(noNewline.state, 'incomplete', 'a journal acknowledgement is a complete newline-delimited record');
  assert.deepEqual(noNewline.known, { input_tokens: 15, output_tokens: 3 });
  assert.ok(noNewline.incompleteTail);
  const invalidUtf8 = Buffer.concat([prefix, Buffer.from([0xff, 10])]);
  const utf8 = journal.recoverUsageJournal({ bytes: invalidUtf8 });
  assert.equal(utf8.ok, false); assert.equal(utf8.validBytes, boundary);
  assert.deepEqual(utf8.known, { input_tokens: 10, output_tokens: 2 });
});

test('NX16 recovery diagnoses conflicting identities/sequences and duplicate terminals are idempotent', () => {
  const r = boot(); r.emit(turn('turn-a')); finishRun(r);
  const rows = rowsOf(r);
  const encode = rows => Buffer.from(rows.map(x => JSON.stringify(x) + '\n').join(''));
  const repeated = encode([rows[0], rows[1], rows[1], rows[2], rows[2]]);
  assert.deepEqual(journal.recoverUsageJournal({ bytes: repeated }).known, { input_tokens: 40, output_tokens: 5 });
  assert.equal(journal.recoverUsageJournal({ bytes: repeated }).complete, true);
  const duplicateTerminal = { ...rows[2], seq: 3 };
  assert.equal(journal.recoverUsageJournal({ bytes: encode([...rows, duplicateTerminal]) }).complete, true);
  const conflict = { ...rows[1], counters: { input_tokens: 90 } };
  const got = journal.recoverUsageJournal({ bytes: encode([rows[0], rows[1], conflict, rows[2]]) });
  assert.equal(got.ok, false); assert.ok(got.unknownCauses.includes('conflicting_sequence'));
  assert.deepEqual(got.known, { input_tokens: 40, output_tokens: 5 });
  const other = boot({ now: 100005 }); other.emit(turn('turn-b'));
  const foreign = { ...rowsOf(other)[1], seq: 2 };
  const identities = journal.recoverUsageJournal({ bytes: encode([rows[0], rows[1], foreign]) });
  assert.equal(identities.ok, false); assert.ok(identities.unknownCauses.includes('conflicting_run_identity'));
  const invalidSemantics = { ...rows[1], source: 'msg.info.total_token_usage' };
  const invalid = journal.recoverUsageJournal({ bytes: encode([rows[0], invalidSemantics, rows[2]]) });
  assert.equal(invalid.ok, false); assert.ok(invalid.unknownCauses.includes('invalid_record'));
  assert.deepEqual(invalid.known, {});
  const invalidIdentity = { ...rows[1], identity: { ...rows[1].identity, turn: [rows[1].identity.turn] } };
  assert.equal(journal.recoverUsageJournal({ bytes: encode([rows[0], invalidIdentity]) }).ok, false, 'identity type corruption is rejected');
  const oversized = Buffer.concat([encode(rows.slice(0, 2)), Buffer.from('x'.repeat(journal.MAX_JOURNAL_LINE_BYTES + 1))]);
  assert.equal(journal.recoverUsageJournal({ bytes: oversized }).ok, false);
});

test('NX16 recovered append refuses corrupt/torn bytes unless tail repair is explicit and fsynced', () => {
  const r = boot(); r.emit(turn('turn-a', 10, 1));
  const [file, bytes] = [...r.io.durable].find(([p]) => p.endsWith('.usage.jsonl'));
  r.io.files.set(file, Buffer.concat([bytes, Buffer.from('{torn')]));
  const runId = recover(r).runId;
  assert.throws(() => journal.createUsageJournal({ path: file, io: r.io, resume: true }), /resume_run_identity_required/);
  assert.throws(() => journal.createUsageJournal({ path: file, io: r.io, resume: true, expectedRunId: runId }), /resume_needs_tail_repair/);
  assert.ok(r.io.files.get(file).toString().endsWith('{torn'));
  const j = journal.createUsageJournal({ path: file, io: r.io, resume: true, repairIncompleteTail: true, expectedRunId: recover(r).runId });
  assert.equal(r.io.files.get(file).length, bytes.length);
  assert.deepEqual(r.io.prefix(), bytes);
  j.observe(turn('turn-a', 15, 2)); j.terminal({ state: 'completed', code: 0 });
  assert.deepEqual(recover(r).known, { input_tokens: 15, output_tokens: 2 });
  assert.equal(recover(r).complete, true);
  const after = Buffer.from(r.io.prefix());
  j.terminal({ state: 'failed', code: 1 }); assert.deepEqual(r.io.prefix(), after, 'terminal call idempotent');
  assert.throws(() => journal.createUsageJournal({ path: file, io: r.io, resume: true, expectedRunId: runId }), /resume_terminal/);
  const broken = boot(); broken.emit(turn('turn-a'));
  const brokenFile = [...broken.io.durable.keys()][0];
  broken.io.files.set(brokenFile, Buffer.concat([broken.io.prefix(), Buffer.from('bad\n')]));
  assert.throws(() => journal.createUsageJournal({ path: brokenFile, io: broken.io, resume: true, repairIncompleteTail: true, expectedRunId: recover(broken).runId }), /resume_invalid_prefix/);
  assert.ok(broken.io.files.get(brokenFile).toString().endsWith('bad\n'));
  const absent = new MemoryFS();
  assert.throws(() => journal.createUsageJournal({ path: '/tmp/absent.usage.jsonl', io: absent, resume: true, expectedRunId: runId }), /absent/);
  assert.equal(absent.files.size, 0, 'resume never creates a missing journal');
  for (const operation of ['truncate', 'fsync']) {
    const brokenRepair = boot(); brokenRepair.emit(turn('turn-a'));
    const file = [...brokenRepair.io.durable.keys()][0];
    brokenRepair.io.files.set(file, Buffer.concat([brokenRepair.io.prefix(), Buffer.from('{torn')]));
    brokenRepair.io.fault = (op, name) => op === operation && name === file;
    assert.throws(() => journal.createUsageJournal({ path: file, io: brokenRepair.io, resume: true,
      expectedRunId: recover(brokenRepair).runId, repairIncompleteTail: true }), /synthetic IO failure/);
    assert.deepEqual(recover(brokenRepair).known, { input_tokens: 40, output_tokens: 5 });
  }
});

test('NX16 recovery restores observed thread context and reports partial counter coverage', () => {
  const r = boot();
  r.emit({ type: 'thread.started', thread_id: 'thread-a' });
  r.emit(turn('turn-a', 10, 1));
  const file = [...r.io.durable.keys()][0], before = recover(r);
  const j = journal.createUsageJournal({ path: file, io: r.io, resume: true, expectedRunId: before.runId });
  j.observe({ type: 'turn.completed', turn_id: 'turn-a', usage: { input_tokens: 15, output_tokens: 2 } });
  j.observe({ type: 'turn.completed', turn_id: 'turn-b', usage: { input_tokens: 5 } });
  j.terminal({ state: 'completed', code: 0 });
  const got = recover(r);
  assert.deepEqual(got.known, { input_tokens: 20, output_tokens: 2 });
  assert.ok(got.unknownCauses.includes('counter_coverage_incomplete'));
  assert.ok(!got.unknownCauses.includes('ambiguous_scope_identity'));
  assert.equal(got.complete, false);
  const snap = j.snapshot(); snap.scopes[0].cumulative.input_tokens = 900;
  assert.deepEqual(j.snapshot().known, got.known, 'returned views cannot mutate accounting state');
});

test('Mac runner prepends host rules and stops only its owned POSIX group', () => {
  const r = boot({ platform: 'darwin' });
  assert.equal(r.spawns[0].exe, 'codex');
  assert.equal(r.spawns[0].options.env.CODEX_HOME, '/fixture/user/.codex-mac');
  assert.equal(r.child.input.task, 'MAC FIXTURE RULES\n\nsynthetic task');
  assert.equal(r.spawns[0].options.detached, true);
  r.emit(turn('mac-turn')); r.last(); r.tick(120000); r.child.emit('close', 1);
  assert.deepEqual(json(r.treeKills), [['posix', [-10, 'SIGKILL']]]);
  assert.equal(r.logs[0].ok, true);
});

test('NX16 win32 defaults keep the pinned npm codex.exe and .codex-hp account', () => {
  const { exe, options } = boot({ platform: 'win32' }).spawns[0];
  assert.equal(options.env.CODEX_HOME.replaceAll('\\', '/'), 'C:/Users/Admin/.codex-hp');
  assert.equal(exe.replaceAll('\\', '/'), 'C:/Users/Admin/AppData/Roaming/npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe');
  assert.equal(options.detached, false);
});

test('NX16 selected account and executable overrides survive on both hosts', () => {
  for (const platform of ['win32', 'darwin']) {
    const r = boot({ platform, env: { HP_CODEX_HOME: '/fixture/selected-account', HPW_CODEX_HOME: '/fixture/default-account', HPW_CODEX_BIN: '/fixture/custom-codex' } });
    assert.equal(r.spawns[0].options.env.CODEX_HOME, '/fixture/selected-account');
    assert.equal(r.spawns[0].exe, '/fixture/custom-codex');
    const configured = boot({ platform, env: { HPW_CODEX_HOME: '/fixture/default-account' } });
    assert.equal(configured.spawns[0].options.env.CODEX_HOME, '/fixture/default-account');
  }
});

test('NX16 existing guard, cwd, environment, flags and stuck-child cleanup stay intact', () => {
  assert.throws(() => boot({ top: '/tmp/unapproved' }), { exitCode: 2 });
  assert.throws(() => boot({ guard() { throw new Error('synthetic guard rejection'); } }), { exitCode: 3 });
  const r = boot({ guard: t => t + ' guarded', argv: ['--model', 'synthetic-model', '--sandbox', 'workspace-write', '--add-dir', '/tmp/extra'],
    env: { ANTHROPIC_SYNTHETIC: 'test', CLAUDE_SYNTHETIC: 'test', DEEPSEEK_SYNTHETIC: 'test', OPENAI_SYNTHETIC: 'test', CODEX_SYNTHETIC: 'test', HPWORLD_GPU_LOCK: 'test', KEEP_SYNTHETIC: 'test' } });
  const spawn = r.spawns[0];
  assert.deepEqual(json(spawn.options.env), { KEEP_SYNTHETIC: 'test', CODEX_HOME: 'C:\\Users\\Admin\\.codex-hp', HPW_NO_PUSH: '1', HPW_NO_DEPLOY: '1' });
  assert.equal(spawn.options.windowsHide, true);
  assert.equal(spawn.options.cwd, '/tmp/hp-world-work/nx16');
  assert.equal(path.win32.basename(spawn.exe), 'codex.exe');
  assert.equal(r.child.input.task, 'synthetic task guarded');
  assert.deepEqual(json(spawn.args.slice(0, 8)), ['exec', '--add-dir', '/tmp/extra', '-m', 'synthetic-model', '-s', 'workspace-write', '-C']);
  assert.ok(spawn.args.includes('--json')); assert.ok(spawn.args.includes('--skip-git-repo-check'));
  r.emit(turn('turn-a')); r.last(); r.tick(120000); r.child.emit('close', 1);
  assert.equal(r.child.killed, true);
  assert.equal(r.treeKills[0][0], 'taskkill');
  assert.deepEqual(json(r.treeKills[0][1]), ['/T', '/F', '/PID', '10']);
  assert.equal(r.logs[0].ok, true, 'completed turn with last file retains stuck-child success behavior');
  assert.equal(r.io.rows('codex_spend.jsonl')[0].code, 0);
  const failure = boot(); failure.emit(turn('turn-a')); failure.last();
  failure.io.fault = (op, name) => op === 'append' && name?.endsWith('codex_spend.jsonl');
  failure.child.emit('close', 0);
  assert.equal(failure.logs.length, 1, 'spend disk failure still has one stdout result');
  assert.equal(failure.logs[0].ok, false);
  assert.match(failure.logs[0].stderrTail, /legacy spend append failed/);
  assert.deepEqual(recover(failure).known, { input_tokens: 40, output_tokens: 5 });
});

test('NX16 real disk recovery and byte-wise reads preserve the fsynced prefix', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'nx16-'));
  try {
    const file = path.join(directory, 'run.usage.jsonl');
    const j = journal.createUsageJournal({ path: file, now: () => 100 });
    j.observe(turn('turn-a', 10, 2));
    const disk = journal.recoverUsageJournal({ path: file });
    assert.deepEqual(disk.known, { input_tokens: 10, output_tokens: 2 });
    assert.equal(disk.state, 'incomplete');
    assert.throws(() => journal.createUsageJournal({ path: file }), { code: 'EEXIST' });
    j.terminal({ state: 'completed', code: 0 });
    const expected = journal.recoverUsageJournal({ path: file });
    const shortRead = { ...fs, readSync: (fd, buf, offset, length, pos) => fs.readSync(fd, buf, offset, Math.min(1, length), pos) };
    assert.deepEqual(journal.recoverUsageJournal({ path: file, io: shortRead }), expected);
    assert.equal(expected.complete, true);
    const boundary = fs.readFileSync(file).indexOf(10) + 1;
    const readError = { ...fs, readSync: (fd, buf, offset, length, pos) => {
      if (pos >= boundary) throw new Error('synthetic read failure');
      return fs.readSync(fd, buf, offset, Math.min(boundary, length), pos);
    } };
    const failedRead = journal.recoverUsageJournal({ path: file, io: readError });
    assert.equal(failedRead.ok, false); assert.equal(failedRead.validBytes, boundary);
    assert.ok(failedRead.unknownCauses.includes('journal_read_failure'));
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});

test('NX16 real parser mutations expose missing append, missing fsync and doubled cumulative accounting', t => {
  const original = fs.readFileSync(journalURL, 'utf8');
  const runner = fs.readFileSync(runnerPath, 'utf8');
  const testSource = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
  const mutations = [
    { name: 'per-event append disabled', before: "io.appendFileSync(fd, line, 'utf8');",
      after: "if (kind !== 'usage') io.appendFileSync(fd, line, 'utf8');", pattern: '^NX16 usage survives missing child close$' },
    { name: 'per-event fsync disabled', before: "operation = 'fsync'; io.fsyncSync(fd);",
      after: "operation = 'fsync'; if (kind !== 'usage') io.fsyncSync(fd);", pattern: '^NX16 usage survives missing child close$' },
    { name: 'cumulative snapshots doubled', before: 'scope.cumulative = maximum(scope.cumulative, row.counters);',
      after: 'scope.cumulative = add(scope.cumulative, row.counters, s);', pattern: '^NX16 cumulative replay, increases, decreases, resets and out-of-order events never add twice$' }
  ];
  for (const mutation of mutations) {
    assert.equal(original.split(mutation.before).length, 2, `unique mutation anchor: ${mutation.name}`);
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'nx16-mutation-'));
    try {
      fs.mkdirSync(path.join(directory, 'tools/ai'), { recursive: true });
      fs.mkdirSync(path.join(directory, 'tests/ai'), { recursive: true });
      fs.mkdirSync(path.join(directory, 'tests/helpers'), { recursive: true });
      fs.writeFileSync(path.join(directory, 'tests/helpers/env_gate.mjs'), fs.readFileSync(new URL('../helpers/env_gate.mjs', import.meta.url), 'utf8'));
      fs.mkdirSync(path.join(directory, 'phaseD'), { recursive: true });
      fs.writeFileSync(path.join(directory, 'phaseD/env.mjs'), fs.readFileSync(envURL, 'utf8'));
      fs.writeFileSync(path.join(directory, 'tools/ai/oa_codex.mjs'), runner);
      fs.writeFileSync(path.join(directory, 'tools/ai/codex_usage_journal.mjs'), original.replace(mutation.before, mutation.after));
      fs.writeFileSync(path.join(directory, 'tests/ai/nx16_usage_journal.test.mjs'), testSource);
      const env = { ...process.env };
      delete env.NODE_TEST_CONTEXT; // Otherwise nested node --test can report a false green with no tests.
      const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-concurrency=1',
        '--test-name-pattern', mutation.pattern, 'tests/ai/nx16_usage_journal.test.mjs'], {
        cwd: directory, env, encoding: 'utf8', timeout: 25000, maxBuffer: 1024 * 1024
      });
      assert.equal(result.status, 1, `${mutation.name}: ${result.stderr}\n${result.stdout}`);
      assert.match(result.stdout, /# tests 1\n/);
      assert.match(result.stdout, /# fail 1\n/);
      assert.match(result.stdout, /ERR_ASSERTION/);
      assert.doesNotMatch(result.stdout + result.stderr, /ERR_MODULE_NOT_FOUND|SyntaxError|ReferenceError/);
      t.diagnostic(`${mutation.name}: exit=1 actual_tests=1 assertion_failures=1 (expected red)`);
    } finally { fs.rmSync(directory, { recursive: true, force: true }); }
  }
});
