// Preload only for mig_verify_mac.mjs's disposable, non-dispatch verification.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import cp from 'node:child_process';
import http from 'node:http';
import https from 'node:https';
import http2 from 'node:http2';
import net from 'node:net';
import dgram from 'node:dgram';
import tls from 'node:tls';
import dns from 'node:dns';
import { syncBuiltinESMExports } from 'node:module';
import { fileURLToPath } from 'node:url';

const clone = path.resolve(process.env.MIG_VERIFY_CLONE || '/__missing_mig_verify_clone__');
const code = path.resolve(process.env.MIG_VERIFY_CODE || '/__missing_mig_verify_code__');
const repo = path.resolve(process.env.MIG_VERIFY_REPO || '/__missing_mig_verify_repo__');
const home = path.resolve(os.homedir());
const events = process.env.MIG_VERIFY_EVENTS;
const native = Object.fromEntries(['appendFileSync', 'realpathSync', 'existsSync', 'lstatSync'].map(k => [k, fs[k].bind(fs)]));
const inside = (parent, value) => value === parent || value.startsWith(parent + path.sep);
const deny = kind => { record('blocked', kind); const e = new Error(`MIG_VERIFY_BLOCKED ${kind}`); e.code = 'MIG_VERIFY_BLOCKED'; throw e; };
function record(event, kind = '') {
  if (events && inside(clone, path.resolve(events))) native.appendFileSync(events, JSON.stringify({ event, kind, pid: process.pid }) + '\n');
}
function canonical(value) {
  let target = path.resolve(value), suffix = [];
  while (!native.existsSync(target)) { const parent = path.dirname(target); if (parent === target) break; suffix.unshift(path.basename(target)); target = parent; }
  return path.join(native.realpathSync(target), ...suffix);
}
function check(value, write = false) {
  if (typeof value === 'number' || value === undefined || value === null) return;
  if (value instanceof URL) value = fileURLToPath(value);
  if (Buffer.isBuffer(value)) value = value.toString();
  if (typeof value !== 'string') return;
  const resolved = path.resolve(value);
  // Account directories and provider key stores are forbidden even for stat/exists.
  if (/(?:^|[\\/])\.(?:codex[^\\/]*|claude[^\\/]*|ssh|anthropic|apinew|aws|azure|config[\\/]gcloud)(?:[\\/]|$)/i.test(resolved)
      || /(?:^|[\\/])(?:\.hp-claude-token|\.env(?:\.[^\\/]*)?|id_(?:rsa|ed25519)|console_key|auth\.json|credentials[^\\/]*)(?:[\\/]|$)/i.test(resolved)) deny('credential-path');
  if (!write && inside(home, resolved) && ![clone, code, repo].some(root => inside(root, canonical(resolved)))) deny('home-read-outside-reviewed-roots');
  if (write && !inside(clone, canonical(resolved)) && resolved !== '/dev/null') deny('write-outside-clone');
}
function openWrites(flags) { return typeof flags === 'number' ? !!(flags & (fs.constants.O_WRONLY | fs.constants.O_RDWR | fs.constants.O_CREAT | fs.constants.O_TRUNC | fs.constants.O_APPEND)) : /[wa+]/.test(String(flags)); }
const reads = ['readFile', 'readdir', 'stat', 'lstat', 'access', 'realpath', 'readlink', 'opendir'];
const writes = ['writeFile', 'appendFile', 'truncate', 'unlink', 'rm', 'rmdir', 'mkdir', 'chmod', 'chown', 'utimes', 'mkdtemp'];
for (const [object, sync] of [[fs, true], [fs.promises, false]]) {
  for (const name of reads) for (const key of sync ? [name, name + 'Sync'] : [name]) {
    if (typeof object[key] !== 'function') continue;
    const real = object[key]; object[key] = function (...args) { check(args[0]); return Reflect.apply(real, this, args); };
  }
  for (const name of writes) for (const key of sync ? [name, name + 'Sync'] : [name]) {
    if (typeof object[key] !== 'function') continue;
    const real = object[key]; object[key] = function (...args) { check(args[0], true); return Reflect.apply(real, this, args); };
  }
  for (const name of ['open']) for (const key of sync ? [name, name + 'Sync'] : [name]) {
    const real = object[key]; object[key] = function (...args) { check(args[0], openWrites(args[1])); return Reflect.apply(real, this, args); };
  }
  for (const name of ['rename', 'copyFile', 'cp']) for (const key of sync ? [name, name + 'Sync'] : [name]) {
    if (typeof object[key] !== 'function') continue;
    const real = object[key]; object[key] = function (...args) { check(args[0], name === 'rename'); check(args[1], true); return Reflect.apply(real, this, args); };
  }
  for (const name of ['link', 'symlink']) for (const key of sync ? [name, name + 'Sync'] : [name]) if (object[key]) object[key] = () => deny('link-creation');
}
for (const [name, write] of [['existsSync', false], ['createReadStream', false], ['createWriteStream', true]]) {
  const real = fs[name]; fs[name] = function (...args) { check(args[0], write); return Reflect.apply(real, this, args); };
}
const safeGit = new Set(['rev-parse', 'show', 'diff', 'log', 'merge-base', 'ls-files', 'ls-tree', 'for-each-ref', 'cat-file', 'status', 'grep']);
function checkCommand(command, args = []) {
  const binary = path.basename(String(command));
  if (binary === 'git') {
    let i = 0;
    while (i < args.length && args[i] === '-C') { check(args[i + 1]); i += 2; }
    if (!safeGit.has(args[i]) || args.some(a => /^--(?:ext-diff|textconv|output|open-files-in-pager)(?:=|$)/.test(a))) deny('git-mutation-or-unsafe-command');
    return;
  }
  if (['ps', 'vm_stat', 'df', 'date'].includes(binary)) return;
  if (['node', 'bash', 'sh'].includes(binary)) {
    const target = args[0];
    if (!target || target.startsWith('-')) deny('dynamic-program');
    const full = path.resolve(target); check(full);
    if (!(inside(code, full) || inside(repo, full)) || inside(clone, full)) deny('untrusted-program');
    return;
  }
  deny('external-command-' + binary.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 32));
}
for (const name of ['spawn', 'spawnSync', 'execFile', 'execFileSync', 'fork']) {
  const real = cp[name];
  cp[name] = function (command, args = [], ...rest) {
    checkCommand(name === 'fork' ? 'node' : command, name === 'fork' ? [command, ...args] : args);
    if (rest.some(o => o && typeof o === 'object' && o.shell)) deny('subprocess-shell');
    let at = rest.findIndex(o => o && typeof o === 'object');
    if (at < 0) { rest.unshift({}); at = 0; }
    const opts = { ...rest[at], env: { ...process.env, ...(rest[at].env || {}) }, detached: false };
    for (const key of Object.keys(process.env).filter(k => k.startsWith('MIG_VERIFY_') || ['NODE_OPTIONS', 'BASH_ENV', 'GIT_CONFIG_GLOBAL', 'GIT_CONFIG_SYSTEM', 'GIT_CONFIG_NOSYSTEM', 'GIT_OPTIONAL_LOCKS'].includes(k))) opts.env[key] = process.env[key];
    rest[at] = opts;
    return Reflect.apply(real, this, [command, args, ...rest]);
  };
}
cp.exec = cp.execSync = () => deny('shell-command');
globalThis.fetch = () => Promise.reject((() => { try { deny('fetch'); } catch (e) { return e; } })());
for (const api of [http, https]) for (const name of ['request', 'get']) api[name] = () => deny('http');
http2.connect = () => deny('http2');
dgram.createSocket = () => deny('datagram');
for (const name of ['connect', 'createConnection']) net[name] = () => deny('socket');
net.Socket.prototype.connect = () => deny('socket');
net.Server.prototype.listen = () => deny('listen');
tls.connect = () => deny('tls');
for (const name of Object.keys(dns)) if (/^(lookup|resolve|reverse)/.test(name) && typeof dns[name] === 'function') dns[name] = () => deny('dns');
for (const name of Object.keys(dns.promises)) if (/^(lookup|resolve|reverse)/.test(name) && typeof dns.promises[name] === 'function') dns.promises[name] = async () => deny('dns');
process.kill = (_pid, signal) => { if (signal === 0) { const e = new Error('No inherited verification process'); e.code = 'ESRCH'; throw e; } return deny('process-signal'); };
const timer = globalThis.setTimeout;
globalThis.setTimeout = (fn, delay, ...args) => {
  if (Number(delay) >= 1000) { record('bounded-cycle', 'first-long-timer'); queueMicrotask(() => process.exit(85)); return timer(() => {}, 0); }
  return timer(fn, delay, ...args);
};
globalThis.setInterval = () => { record('bounded-cycle', 'interval'); queueMicrotask(() => process.exit(85)); return timer(() => {}, 0); };
record('guard-active', 'filesystem-network-process-timers');
syncBuiltinESMExports();
