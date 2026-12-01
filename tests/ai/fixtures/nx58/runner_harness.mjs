// Controlled host bindings for the real runner; no accounting/parser rewrites.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { EventEmitter } from 'node:events';
import { StringDecoder } from 'node:string_decoder';
import { fileURLToPath } from 'node:url';
import * as journal from '../../../../tools/ai/codex_usage_journal.mjs';

export const runnerPath = fileURLToPath(new URL('../../../../tools/ai/oa_codex.mjs', import.meta.url));
const envURL = new URL('../../../../phaseD/env.mjs', import.meta.url);
export const json = value => JSON.parse(JSON.stringify(value));

function hostConfig(platform, env) {
  const source = fs.readFileSync(envURL, 'utf8')
    .replace(/^import .*;\r?\n/gm, '').replace(/^export /gm, '')
    .replaceAll('import.meta.url', JSON.stringify(envURL.href));
  return new vm.Script(`${source}\n({ HPW_WORK, HPW_CODEX_BIN, resolveAccount, MAC_HOST_RULES });`).runInNewContext({
    os: { homedir: () => platform === 'win32' ? path.win32.join('C:', 'fixture', 'user') : '/fixture/user' },
    path: platform === 'win32' ? path.win32 : path.posix,
    fs: { existsSync() { assert.fail('account material must never be inspected'); } },
    fileURLToPath, process: { platform, env: { HPW_WORK: '/tmp/hp-world-work', ...env }, argv: [] }, console,
  }, { timeout: 2000 });
}

// Volatile files and fsynced prefixes are deliberately separate.
export class MemoryFS {
  files = new Map(); durable = new Map(); fds = new Map(); nextFd = 10;
  operations = []; pendingRaw = []; rawEnds = 0; fault = null;
  name(fd) { return typeof fd === 'number' ? this.fds.get(fd) : String(fd); }
  check(op, name, data) {
    this.operations.push({ op, name, data: data === undefined ? undefined : String(data) });
    if (this.fault?.(op, name, data)) throw Object.assign(new Error('synthetic private IO detail'), { code: 'EIO' });
  }
  mkdirSync() {}
  existsSync(p) { return this.files.has(String(p)); }
  openSync(p, flags) {
    p = String(p); this.check('open', p);
    if (typeof flags !== 'number') {
      if (flags.includes('x') && this.files.has(p)) throw Object.assign(new Error('collision'), { code: 'EEXIST' });
      if (flags.includes('w') || (flags.includes('a') && !this.files.has(p))) this.files.set(p, Buffer.alloc(0));
    }
    if (!this.files.has(p)) throw Object.assign(new Error('absent'), { code: 'ENOENT' });
    const fd = this.nextFd++; this.fds.set(fd, p); return fd;
  }
  appendFileSync(p, data) {
    p = this.name(p); this.check('append', p, data);
    this.files.set(p, Buffer.concat([this.files.get(p) || Buffer.alloc(0), Buffer.from(data)]));
  }
  fsyncSync(fd) {
    const p = this.name(fd); this.check('fsync', p);
    this.durable.set(p, Buffer.from(this.files.get(p)));
  }
  closeSync(fd) { this.check('close', this.name(fd)); this.fds.delete(fd); }
  readFileSync(p, encoding) {
    const b = this.files.get(this.name(p));
    if (!b) throw Object.assign(new Error('absent'), { code: 'ENOENT' });
    return encoding ? b.toString(encoding) : Buffer.from(b);
  }
  fstatSync(fd) { return { size: this.files.get(this.name(fd)).length }; }
  readSync(fd, buf, offset, length, position) {
    return this.files.get(this.name(fd)).copy(buf, offset, position, position + length);
  }
  createWriteStream(p) {
    return { write: b => this.pendingRaw.push({ path: p, bytes: Buffer.from(b) }), end: () => { this.rawEnds++; } };
  }
  prefix() { return [...this.durable].find(([p]) => p.endsWith('.usage.jsonl'))?.[1] || Buffer.alloc(0); }
  rows(suffix) {
    const text = [...this.files].find(([p]) => p.endsWith(suffix))?.[1]?.toString() || '';
    return text.trim() ? text.trim().split('\n').map(line => JSON.parse(line)) : [];
  }
}

export function boot({ io = new MemoryFS(), source = fs.readFileSync(runnerPath, 'utf8'),
  argv = [], env = {}, platform = 'win32', pid = 58, guard = t => t,
  top = '/tmp/hp-world-work/nx58' } = {}) {
  const child = new EventEmitter(); child.pid = pid; child.killCount = 0;
  for (const name of ['stdin', 'stdout', 'stderr']) {
    child[name] = new EventEmitter();
    child[name].destroy = () => { child[name].destroyed = true; };
  }
  child.stdin.end = (task, encoding) => { child.input = { task, encoding }; };
  child.kill = () => { child.killCount++; };
  const timers = new Set(), logs = [], errors = [], spawns = [], treeKills = [];
  const exits = [];
  class FakeDate extends Date { constructor(...args) { super(...(args.length ? args : [100000])); } static now() { return 100000; } }
  const fakeProcess = {
    argv: ['node', 'oa_codex.mjs', '--cwd', '/tmp/hp-world-work/nx58', '--task', 'synthetic task', ...argv],
    env, platform, kill: (...args) => treeKills.push(['posix', args]), exitCode: undefined,
    exit: code => { exits.push(code); throw Object.assign(new Error('fake exit'), { exitCode: code }); },
  };
  const bindings = {
    fs: io, path, StringDecoder, ...hostConfig(platform, env), MAC_HOST_RULES: 'MAC FIXTURE RULES\n\n',
    spawn: (exe, args, options) => { spawns.push({ exe, args, options, durableAtSpawn: Buffer.from(io.prefix()) }); return child; },
    spawnSync: (...args) => { treeKills.push(args); return { status: 0 }; },
    execFileSync: () => top, guardText: guard, ...journal,
  };
  const imports = {
    "import fs from 'fs';": 'const fs = __host.fs;',
    "import path from 'path';": 'const path = __host.path;',
    "import { spawn, spawnSync, execFileSync } from 'child_process';": 'const { spawn, spawnSync, execFileSync } = __host;',
    "import { guardText } from './ds_min.mjs';": 'const { guardText } = __host;',
    "import { StringDecoder } from 'node:string_decoder';": 'const { StringDecoder } = __host;',
    "import { createUsageJournal } from './codex_usage_journal.mjs';": 'const { createUsageJournal } = __host;',
    "import { HPW_WORK, HPW_CODEX_BIN, resolveAccount, MAC_HOST_RULES } from '../../phaseD/env.mjs';": 'const { HPW_WORK, HPW_CODEX_BIN, resolveAccount, MAC_HOST_RULES } = __host;',
  };
  for (const [from, to] of Object.entries(imports)) {
    assert.equal(source.split(from).length, 2, `exactly one required import: ${from}`);
    source = source.replace(from, to);
  }
  assert.doesNotMatch(source, /^import /m, 'all seven imports are bound explicitly');
  const context = vm.createContext({
    __host: bindings, process: fakeProcess, Buffer, TextDecoder, Date: FakeDate,
    console: { log: line => logs.push(JSON.parse(line)), error: line => errors.push(line) },
    setTimeout: (fn, ms) => { const t = { fn, ms, unref() { t.unrefed = true; return t; } }; timers.add(t); return t; },
    clearTimeout: t => timers.delete(t),
  });
  new vm.Script(source, { filename: runnerPath }).runInContext(context, { timeout: 2000 });
  return {
    io, child, logs, errors, spawns, timers, treeKills, exits, process: fakeProcess,
    emit: (event, newline = true) => child.stdout.emit('data', Buffer.from(JSON.stringify(event) + (newline ? '\n' : ''))),
    data: bytes => child.stdout.emit('data', Buffer.from(bytes)),
    tick: ms => { for (const t of [...timers]) if (t.ms === ms) { timers.delete(t); t.fn(); } },
    last: (text = 'synthetic completion') => {
      const args = spawns[0].args;
      io.files.set(args[args.indexOf('-o') + 1], Buffer.from(text));
    },
  };
}

export const turn = (extra = {}) => ({ type: 'turn.completed', thread_id: 'thread-a', turn_id: 'turn-a',
  usage: { input_tokens: 40, output_tokens: 5 }, ...extra });
export const recover = r => journal.recoverUsageJournal({ bytes: r.io.prefix() });
export const terminals = r => r.io.rows('.usage.jsonl').filter(row => row.kind === 'terminal');
export const durableTerminals = r => r.io.prefix().toString().split('\n').filter(Boolean)
  .map(line => JSON.parse(line)).filter(row => row.kind === 'terminal');
export const SUCCESS_KEYS = ['ok', 'ms', 'usage', 'last', 'out'].sort();
export const FAILURE_KEYS = [...SUCCESS_KEYS, 'code', 'stderrTail'].sort();

export function assertResult(r, { state, ok = false, code = 1, spendCode = 0, spendPresent = true,
  usage = turn().usage, terminal = true, complete = ok } = {}) {
  assert.equal(r.logs.length, 1, 'exactly one stdout JSON');
  const result = r.logs[0];
  assert.equal(result.ok, ok, 'returned ok agrees with terminal state');
  assert.equal(r.process.exitCode, ok ? 0 : 1, 'wrapper exit agrees with terminal state');
  assert.deepEqual(Object.keys(result).sort(), ok ? SUCCESS_KEYS : FAILURE_KEYS, 'frozen JSON key set');
  if (!ok) { assert.equal(result.code, code); assert.ok(result.stderrTail.length <= 800); }
  assert.ok(result.last.length <= 1500);
  assert.deepEqual(result.usage, usage, 'latest usage object is preserved');
  const rows = r.io.rows('codex_spend.jsonl');
  if (spendPresent) {
    assert.equal(rows.length, 1, 'one legacy spend append');
    assert.deepEqual(Object.keys(rows[0]).sort(), ['at', 'tag', 'model', 'usage', 'ms', 'code'].sort());
    assert.equal(rows[0].code, spendCode);
    assert.deepEqual(rows[0].usage, usage);
  } else assert.equal(rows.length, 0, 'failed spend append cannot fabricate a row');
  const summary = recover(r);
  assert.equal(summary.state, state);
  assert.equal(summary.complete, complete);
  assert.equal(durableTerminals(r).length, terminal ? 1 : 0);
  return result;
}
