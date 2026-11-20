import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const args = process.argv.slice(2), base = args.includes('--base'), label = base ? 'base' : 'branch';
const modes = args.includes('--plain-only') ? ['plain'] : args.includes('--preload-only') ? ['preload'] : ['plain', 'preload'];
const from = args.indexOf('--files-from');
const files = from >= 0 ? JSON.parse(fs.readFileSync(args[from + 1], 'utf8')) : args.filter(arg => !arg.startsWith('--'));
const out = process.env.SESS1_OUT;
if (!out || !files.length) throw Error('Set SESS1_OUT and supply test files');
fs.mkdirSync(out, { recursive: true });
const results = [];
function verifyOwned(pid, parent) {
  const ppid = () => Number(spawnSync('ps', ['-p', String(pid), '-o', 'ppid='], { encoding: 'utf8', timeout: 5000 }).stdout?.trim());
  if (!ppid()) return false;
  if (ppid() !== parent) throw Error('Refusing to stop an unverified test child');
  const cwd = process.platform === 'darwin'
    ? spawnSync('lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn'], { encoding: 'utf8', timeout: 5000 }).stdout?.split('\n').find(line => line.startsWith('n'))?.slice(1)
    : fs.readlinkSync(`/proc/${pid}/cwd`);
  if (!ppid()) return false;
  if (!cwd && /^Z/.test(spawnSync('ps', ['-p', String(pid), '-o', 'stat='], { encoding: 'utf8', timeout: 5000 }).stdout?.trim())) return false;
  if (ppid() !== parent || !cwd || !(path.resolve(cwd) === path.resolve(root) || cwd.startsWith(root))) throw Error('Refusing to stop a test outside this worktree');
  return true;
}
function ownedTree(pid, parent) {
  if (!verifyOwned(pid, parent)) return [];
  const children = spawnSync('pgrep', ['-P', String(pid)], { encoding: 'utf8', timeout: 5000 }).stdout.trim().split(/\s+/).filter(Boolean);
  return [...children.flatMap(child => ownedTree(Number(child), pid)), { pid, parent }];
}
function stopOwned(pid, parent) {
  // Preflight the whole tree before stopping a service that its remaining tests still need.
  for (const child of ownedTree(pid, parent)) if (verifyOwned(child.pid, child.parent)) process.kill(child.pid, 'SIGKILL');
}
async function run(file, mode, onBase) {
  const log = path.join(out, file.replaceAll('/', '_') + '.' + (onBase ? 'base' : 'branch') + '.' + mode + '.log');
  const fd = fs.openSync(log, 'w'), started = Date.now();
  const server = file.startsWith('server/test/');
  const child = spawn(process.execPath, [
    ...(mode === 'preload' ? ['--import', path.join(root, 'tests/net/register.mjs')] : []),
    ...(onBase ? ['--import', path.join(root, 'tools/qa/sess1/base-register.mjs')] : []), '--test', server ? file.slice(7) : file,
  ], { cwd: server ? path.join(root, 'server') : root, env: { ...process.env, HPW_NO_DEPLOY: '1',
    ...(onBase ? { NODE_OPTIONS: (process.env.NODE_OPTIONS || '') + ' --import=' + JSON.stringify(path.join(root, 'tools/qa/sess1/base-register.mjs')) } : {}),
  }, stdio: ['ignore', fd, fd] });
  let timedOut = false, retry, lastRefusal;
  const tryStop = () => {
    try { stopOwned(child.pid, process.pid); clearInterval(retry); return true; }
    catch (error) {
      if (lastRefusal !== error.message) console.error('SESS1_TIMEOUT_DEFERRED ' + file + ': ' + error.message);
      lastRefusal = error.message; return false;
    }
  };
  const timer = setTimeout(() => {
    // Retain ownership while a fixture outside the permitted cwd finishes naturally.
    timedOut = true; if (!tryStop()) retry = setInterval(tryStop, 1000);
  }, 235000);
  const result = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (status, signal) => resolve({ status, signal }));
  }).finally(() => { clearTimeout(timer); clearInterval(retry); });
  fs.closeSync(fd);
  return { file, mode, base: onBase, status: result.status, signal: result.signal, timedOut, ms: Date.now() - started };
}
for (const file of files) for (const mode of modes) {
  const row = await run(file, mode, base);
  results.push(row); console.log(JSON.stringify(row));
  if (!base && row.status !== 0 && args.includes('--verify-base')) {
    const comparison = await run(file, mode, true); results.push(comparison); console.log(JSON.stringify(comparison));
  }
  fs.writeFileSync(path.join(out, 'results-' + label + '.json'), JSON.stringify(results, null, 2));
}
process.exitCode = results.some(row => row.status !== 0) ? 1 : 0;
