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
function stopOwned(pid, parent) {
  const ppid = () => Number(spawnSync('ps', ['-p', String(pid), '-o', 'ppid='], { encoding: 'utf8', timeout: 5000 }).stdout?.trim());
  if (!ppid()) return;
  if (ppid() !== parent) throw Error('Refusing to stop an unverified test child');
  const children = spawnSync('pgrep', ['-P', String(pid)], { encoding: 'utf8', timeout: 5000 }).stdout.trim().split(/\s+/).filter(Boolean);
  for (const child of children) stopOwned(Number(child), pid);
  if (!ppid()) return;
  const cwd = process.platform === 'darwin'
    ? spawnSync('lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn'], { encoding: 'utf8', timeout: 5000 }).stdout?.split('\n').find(line => line.startsWith('n'))?.slice(1)
    : fs.readlinkSync(`/proc/${pid}/cwd`);
  if (!ppid()) return;
  if (ppid() !== parent || !cwd || !(path.resolve(cwd) === path.resolve(root) || cwd.startsWith(root))) throw Error('Refusing to stop a test outside this worktree');
  process.kill(pid, 'SIGKILL');
}
async function run(file, mode, onBase) {
  const log = path.join(out, file.replaceAll('/', '_') + '.' + (onBase ? 'base' : 'branch') + '.' + mode + '.log');
  const fd = fs.openSync(log, 'w'), started = Date.now();
  const server = file.startsWith('server/test/');
  const child = spawn(process.execPath, [
    ...(mode === 'preload' ? ['--import', path.join(root, 'tests/net/register.mjs')] : []),
    ...(onBase ? ['--import', path.join(root, 'tools/qa/sess1/base-register.mjs')] : []), '--test', server ? file.slice(7) : file,
  ], { cwd: server ? path.join(root, 'server') : root, env: { ...process.env, HPW_NO_DEPLOY: '1' }, stdio: ['ignore', fd, fd] });
  let timedOut = false;
  const timer = setTimeout(() => {
    // Verify ownership and cwd immediately before stopping only this runner's child.
    timedOut = true; stopOwned(child.pid, process.pid);
  }, 235000);
  const result = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (status, signal) => resolve({ status, signal }));
  }).finally(() => clearTimeout(timer));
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
