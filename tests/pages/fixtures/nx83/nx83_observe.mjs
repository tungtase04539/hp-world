// Observation only: forward the real Git argv, result and errors unchanged.
import fs from 'node:fs';
import cp from 'node:child_process';
import path from 'node:path';
import {syncBuiltinESMExports} from 'node:module';
import {fileURLToPath} from 'node:url';

const events = process.env.NX83_EVENTS;
let split = false;
export function record(type, data = {}) {
  if (!events) return;
  const line = JSON.stringify({type, pid: process.pid, at: Date.now(), ...data}) + '\n';
  if (!split && type === 'git-start' && process.env.NX83_SPLIT_READY) {
    split = true;
    const cut = Math.floor(line.length / 2);
    fs.appendFileSync(events, line.slice(0, cut));
    const ready = process.env.NX83_SPLIT_READY;
    fs.writeFileSync(ready + '.writing', JSON.stringify({pid: process.pid, type, repo: data.repo}));
    fs.renameSync(ready + '.writing', ready);
    const until = Date.now() + 30_000, wait = new Int32Array(new SharedArrayBuffer(4));
    while (!fs.existsSync(process.env.NX83_SPLIT_RELEASE) && Date.now() < until) Atomics.wait(wait, 0, 0, 10);
    if (!fs.existsSync(process.env.NX83_SPLIT_RELEASE)) throw new Error('NX83 event append barrier deadline');
    fs.appendFileSync(events, line.slice(cut));
  } else fs.appendFileSync(events, line);
}
if (events) {
  const exec = cp.execFileSync, temp = fs.mkdtempSync, remove = fs.rmSync, exists = fs.existsSync;
  let gated = false;
  record('process-start', {ppid: process.ppid, argv: process.argv, execArgv: process.execArgv});
  cp.execFileSync = function(command, args, options = {}) {
    if (command !== 'git') return exec(command, args, options);
    const i = args.indexOf('-C'), repo = i < 0 ? options.cwd : args[i + 1];
    const fixture = repo && path.resolve(repo).startsWith(path.resolve(process.env.TMPDIR) + path.sep);
    const env = options.env || process.env;
    record('git-start', {repo, args, fixture, setup: Array.isArray(options.stdio), timeout: options.timeout ?? null,
      gitEnv: Object.fromEntries(['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_CONFIG_GLOBAL', 'GIT_CONFIG_SYSTEM', 'GIT_CONFIG_NOSYSTEM'].map(k => [k, env[k] ?? null]))});
    try {
      let result;
      if (fixture && args.includes('commit') && !gated && process.env.NX83_RELEASE) {
        gated = true;
        result = exec(process.execPath, [fileURLToPath(new URL('./nx83_gate_git.mjs', import.meta.url)), ...args], {
          ...options, env: {...env, NX83_EVENTS: events, NX83_RELEASE: process.env.NX83_RELEASE, NX83_REPO: repo},
        });
      } else result = exec(command, args, options);
      record('git-close', {repo, args, fixture, exit: 0});
      return result;
    } catch (error) {
      record('git-close', {repo, args, fixture, exit: error.status, signal: error.signal, code: error.code, message: error.message});
      throw error;
    }
  };
  fs.mkdtempSync = function(prefix, ...args) {
    const root = temp(prefix, ...args); record('scratch-created', {root}); return root;
  };
  fs.rmSync = function(target, ...args) {
    record('remove-start', {target: String(target)});
    const result = remove(target, ...args); record('remove-close', {target: String(target)}); return result;
  };
  fs.existsSync = function(target) {
    const result = exists(target), name = String(target);
    if (/header-refusal-fixture|[/\\]release(?:\.tmp|\.build\.json)?$/.test(name)) record('output-check', {target: name, exists: result});
    return result;
  };
  process.on('exit', code => record('process-exit', {code}));
  syncBuiltinESMExports();
}
