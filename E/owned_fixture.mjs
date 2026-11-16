// Audit explicit session-owned PIDs only; never discover targets by name or port.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const [label, rootArg, ...targetArgs] = process.argv.slice(2);
const root = Number(rootArg), targets = targetArgs.map(Number);
const out = '/Users/macstudio/hp-world-work/jobs-out/ENTRY1OR';
const worktree = '/Users/macstudio/hp-world-work/macq/wt/ENTRY1OR';
const owner = JSON.parse(fs.readFileSync(out + '/selector-owned-audit.json')).auditParent;
const table = () => new Map(execFileSync('ps', ['-axo', 'pid=,ppid=,pgid=,comm='], { encoding: 'utf8', timeout: 10000 }).trim().split('\n').map(line => {
  const [, pid, ppid, pgid, comm] = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/);
  return [Number(pid), { pid: Number(pid), ppid: Number(ppid), pgid: Number(pgid), comm }];
}));
const ancestry = (rows, pid, ancestor) => {
  const chain = [pid];
  while (chain.at(-1) !== ancestor) {
    const parent = rows.get(chain.at(-1))?.ppid;
    if (!parent || parent === 1 || chain.includes(parent)) throw new Error('Unowned ancestry: ' + pid);
    chain.push(parent);
  }
  return chain;
};
const cwd = pid => execFileSync('lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn'], { encoding: 'utf8', timeout: 10000 }).split('\n').find(s => s.startsWith('n'))?.slice(1);
const scoped = path => [worktree, out].some(root => path === root || path?.startsWith(root + '/'));
let rows = table();
ancestry(rows, process.pid, owner); ancestry(rows, root, owner);
if (!scoped(cwd(root))) throw new Error('Root outside session scope');
const descendants = [...rows.values()].filter(row => { try { ancestry(rows, row.pid, root); return true; } catch { return false; } });
const records = descendants.map(row => ({ ...row, cwd: cwd(row.pid) }));
fs.writeFileSync(out + '/' + label + '-audit.json', JSON.stringify({ root, owner, records }, null, 2) + '\n');
const signals = [];
for (const pid of targets) {
  rows = table();
  if (!rows.has(pid)) continue;
  const chain = ancestry(rows, pid, root);
  ancestry(rows, root, owner);
  const directory = cwd(pid);
  if (!scoped(directory) || pid === root) throw new Error('Refuse unsafe fixture target: ' + pid);
  signals.push({ pid, ancestry: chain, cwd: directory, signal: 'SIGTERM' });
  fs.writeFileSync(out + '/' + label + '-cleanup.json', JSON.stringify(signals, null, 2) + '\n');
  process.kill(pid, 'SIGTERM');
}
console.log(JSON.stringify({ root, records, signals }, null, 2));
