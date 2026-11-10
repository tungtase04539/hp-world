// Portable system observations. Never enumerate account directories.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { HPW_WORK, HPW_DRY_RUN } from './env.mjs';
const execute = (cmd, args, exec = execFileSync) => exec(cmd, args, {
  encoding: 'utf8', timeout: 15000, maxBuffer: 16 << 20, env: { ...process.env, LC_ALL: 'C' },
});
export function parseProcs(text) {
  return String(text).split('\n').flatMap(line => {
    const m = line.match(/^\s*(\d+)\s+(\d+)\s+(\w{3}\s+\w{3}\s+\d+\s+\d\d:\d\d:\d\d\s+\d{4})\s+(.*)$/);
    if (!m) return [];
    const startedMs = Date.parse(m[3]);
    return Number.isFinite(startedMs) ? [{ pid: +m[1], ppid: +m[2], started: m[3], startedMs, command: m[4] }] : [];
  });
}
export function procs({ exec = execFileSync } = {}) {
  return parseProcs(execute('ps', ['-axo', 'pid,ppid,lstart,command'], exec));
}
export const procText = options => procs(options).map(p => p.command).join('\n');
export function freeMB({ exec = execFileSync, platform = process.platform } = {}) {
  if (platform !== 'darwin') return Math.floor(os.freemem() / 1048576);
  const text = execute('vm_stat', [], exec), page = Number(text.match(/page size of (\d+) bytes/)?.[1]);
  if (!(page > 0)) throw new Error('vm_stat: missing page size');
  let pages = 0;
  for (const name of ['free', 'inactive', 'speculative', 'purgeable']) {
    const m = text.match(new RegExp(`Pages ${name}:\\s*(\\d+)`));
    if (!m) throw new Error(`vm_stat: missing ${name} pages`);
    pages += Number(m[1]);
  }
  return Math.floor(pages * page / 1048576);
}
export function diskFreeGB(dir = HPW_WORK, { exec = execFileSync } = {}) {
  const text = execute('df', ['-kP', dir], exec).trim().split('\n').at(-1);
  const m = text.match(/^\S+\s+\d+\s+\d+\s+(\d+)\s+\d+%\s+/);
  if (!m) throw new Error('df: missing available space');
  return Math.floor(Number(m[1]) / 1048576);
}
export function killPid(pid, signal = 'SIGTERM', { expected, snapshot = procs, kill = process.kill } = {}) {
  if (!Number.isSafeInteger(Number(pid)) || Number(pid) <= 1 || Number(pid) === process.pid || Number(pid) === process.ppid) throw new Error('Unsafe PID');
  if (HPW_DRY_RUN) throw new Error('kill disabled in dry mode');
  if (expected) {
    const current = snapshot().find(p => p.pid === Number(pid));
    if (!current || current.started !== expected.started || current.command !== expected.command) return false;
  }
  try { kill(Number(pid), signal); return true; } catch (e) { if (e.code === 'ESRCH') return false; throw e; }
}
export function matchingProcs({ match = [], exclude = [], type, olderMinutes = 0 } = {}, snapshot = procs()) {
  const types = type && new RegExp(`^(?:\\S*/)?(?:${type})(?:\\s|$)`, 'i');
  return snapshot.filter(p => p.pid !== process.pid && p.pid !== process.ppid && (!types || types.test(p.command)) &&
    match.every(s => new RegExp(s, 'i').test(p.command)) && !exclude.some(s => new RegExp(s, 'i').test(p.command)) &&
    Date.now() - p.startedMs >= Number(olderMinutes) * 60000);
}
export function killMatching(options) {
  return matchingProcs(options).filter(p => killPid(p.pid, 'SIGTERM', { expected: p })).map(p => p.pid);
}
export function symlinkCount(dir, depth = 3) {
  let n = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) n++;
    else if (entry.isDirectory() && depth > 0) n += symlinkCount(path.join(dir, entry.name), depth - 1);
  }
  return n;
}
export function main(argv) {
  const [action, ...args] = argv, opts = { match: [], exclude: [] };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--match') opts.match.push(args[++i]);
    else if (args[i] === '--exclude') opts.exclude.push(args[++i]);
    else if (args[i] === '--type') opts.type = args[++i];
    else if (args[i] === '--older-min') opts.olderMinutes = Number(args[++i]);
  }
  if (action === 'free-mb') console.log(freeMB());
  else if (action === 'disk-free-gb') console.log(diskFreeGB(args[0] || HPW_WORK));
  else if (action === 'count') console.log(matchingProcs(opts).length);
  else if (action === 'exists') return matchingProcs(opts).length ? 0 : 1;
  else if (action === 'none') return matchingProcs(opts).length ? 1 : 0;
  else if (action === 'kill-match') { if (!opts.match.length) throw new Error('kill-match requires a command pattern'); console.log(killMatching(opts).join('\n')); }
  else if (action === 'kill-pid') killPid(Number(args[0]));
  else if (action === 'alive') { try { process.kill(Number(args[0]), 0); console.log(1); } catch { console.log(0); } }
  else if (action === 'symlink-count') console.log(symlinkCount(args[0]));
  else if (action === 'cwd-list') console.log(matchingProcs(opts).flatMap(p => [...p.command.matchAll(/--cwd\s+(?:"([^"]+)"|'([^']+)'|(\S+))/g)].map(m => m[1] || m[2] || m[3])).join('\n'));
  else throw new Error('Unknown sys command');
  return 0;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(`sys: ${e.message}`); process.exitCode = 2; }
}
