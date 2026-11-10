// A preload for the complete overlap consumer, never for a live host process.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import childProcess from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';

const root = path.resolve(process.env.NX87_ROOT);
const trace = path.join(root, 'fs-trace.jsonl');
const traceFd = fs.openSync(trace, 'a');
const write = fs.writeSync.bind(fs);
const realpath = fs.realpathSync.bind(fs);
const log = (event) => write(traceFd, JSON.stringify({ pid: process.pid, ...event }) + '\n');
const inside = (p) => p === root || p.startsWith(root + path.sep);
const asPath = (value) => value instanceof URL ? fileURLToPath(value) : Buffer.isBuffer(value) ? value.toString() : value;

function check(op, value) {
  if (typeof value === 'number') return;
  const p = path.resolve(asPath(value));
  const stack = new Error().stack;
  const event = { op, path: p, viaReal: stack.includes('at real (') };
  if (!inside(p)) {
    log({ ...event, violation: 'outside owned root' });
    throw new Error('NX87 filesystem escape: ' + op + ' ' + p);
  }
  // No fixture may smuggle a symlink to a host directory.
  let existing = p;
  while (existing !== root) {
    try {
      if (!inside(realpath(existing))) throw new Error('NX87 symlink escape: ' + p);
      break;
    } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') {
        log({ ...event, violation: error.message });
        throw error;
      }
      existing = path.dirname(existing);
    }
  }
  log(event);
}
const onePath = [
  'readFileSync', 'readdirSync', 'existsSync', 'statSync', 'lstatSync',
  'accessSync', 'openSync', 'realpathSync', 'writeFileSync', 'appendFileSync',
  'mkdirSync', 'rmSync', 'rmdirSync', 'unlinkSync', 'mkdtempSync', 'chmodSync',
  'readFile', 'readdir', 'stat', 'lstat', 'access', 'open', 'realpath',
  'writeFile', 'appendFile', 'mkdir', 'rm', 'rmdir', 'unlink', 'mkdtemp',
];
for (const op of onePath) {
  const original = fs[op];
  if (typeof original !== 'function') continue;
  const wrapped = function (value, ...args) { check(op, value); return original.call(this, value, ...args); };
  if (original.native) wrapped.native = (value, ...args) => { check(op + '.native', value); return original.native(value, ...args); };
  fs[op] = wrapped;
}
for (const op of ['renameSync', 'copyFileSync', 'linkSync', 'symlinkSync', 'rename', 'copyFile', 'link', 'symlink']) {
  const original = fs[op];
  fs[op] = function (from, to, ...args) {
    check(op + ':from', from); check(op + ':to', to);
    if (op.startsWith('symlink')) throw new Error('NX87 symlinks are forbidden');
    return original.call(this, from, to, ...args);
  };
}
for (const op of ['readFile', 'readdir', 'stat', 'lstat', 'access', 'open', 'realpath', 'writeFile', 'appendFile', 'mkdir', 'rm', 'unlink', 'mkdtemp']) {
  const original = fs.promises[op];
  fs.promises[op] = function (value, ...args) { check('promises.' + op, value); return original.call(this, value, ...args); };
}
for (const op of ['rename', 'copyFile', 'link', 'symlink']) {
  const original = fs.promises[op];
  fs.promises[op] = function (from, to, ...args) {
    check('promises.' + op + ':from', from); check('promises.' + op + ':to', to);
    if (op === 'symlink') throw new Error('NX87 symlinks are forbidden');
    return original.call(this, from, to, ...args);
  };
}
for (const op of ['exec', 'execSync', 'execFile', 'execFileSync', 'spawn', 'spawnSync', 'fork']) {
  const original = childProcess[op];
  childProcess[op] = function (file, args, options, ...rest) {
    const executable = path.basename(String(file));
    const allowed = op === 'execFileSync' && ['bash', 'python3'].includes(executable);
    if (!allowed) {
      log({ op, executable, violation: 'unexpected child process' });
      throw new Error('NX87 forbids this child process: ' + executable);
    }
    log({ op, executable, timeout: options?.timeout ?? null });
    return original.call(this, file, args, options, ...rest);
  };
}
syncBuiltinESMExports();
log({ op: 'guard-ready', root });
process.on('exit', () => {
  log({
    op: 'process-exit', resourceUsage: process.resourceUsage(),
    handles: process._getActiveHandles().map((h) => h.constructor.name),
    requests: process._getActiveRequests().map((h) => h.constructor.name),
  });
  fs.closeSync(traceFd);
});
