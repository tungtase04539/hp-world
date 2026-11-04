// One real-GPU fresh browser. --measure retains diagnostics without applying the
// single-run regression gate; paired acceptance is computed from these raw rows.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { args } from './launch.mjs';
import { run, summarize, blockingProgramWait } from './j3_stall_probe.mjs';

export function sourceHashes(root) {
  const files = [];
  function visit(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) visit(file);
      else if (/\.(?:js|mjs|json|css|html)$/.test(entry.name)) files.push(file);
    }
  }
  for (const dir of ['js', 'lib', 'content', 'css']) visit(path.join(root, dir));
  files.push(path.join(root, 'index.html'));
  return Object.fromEntries(files.sort().map(file => [path.relative(root, file).replaceAll('\\', '/'), createHash('sha256').update(fs.readFileSync(file)).digest('hex')]));
}

export function stallGate(row) {
  const all = summarize(row.frames || []);
  const blockingFrames = (row.frames || []).filter(f => blockingProgramWait(f) > 50);
  return { pass: !!row.done && row.validHost && !row.errors?.length && !row.failedResponses?.length && !row.networkFailures?.length
      && !blockingFrames.length && all.stalls100 <= 1,
    blockingFrames: blockingFrames.map(f => ({ frame: f.i, ms: blockingProgramWait(f) })), stalls100: all.stalls100 };
}

export async function main() {
  const a = args(), adapter = a.get('gpu', process.env.HPW_GPU || 'igpu');
  const [lo, hi] = a.get('port-range', '18180-18199').split('-').map(Number), port = Number(a.get('port', String(lo)));
  const root = path.resolve(a.get('root', port === 18181 ? 'C:/Users/Admin/hp-world-work/jobs-out/PERF1/base-tree' : fileURLToPath(new URL('../../', import.meta.url))));
  if (!(Number.isInteger(lo) && Number.isInteger(hi) && port >= lo && port <= hi)) throw Error('Port outside --port-range');
  if (!process.env[adapter === 'dgpu' ? 'HPWORLD_GPU_LOCK_DGPU' : 'HPWORLD_GPU_LOCK']) throw Error('Launch PERF1 through node tools/qa/gpulock.mjs run --gpu ' + adapter + ' -- ...');
  const hashes = sourceHashes(root), label = a.get('label', port === 18181 ? 'base' : 'fix');
  const tier = Number(a.get('tier', '2')), id = a.get('id', `${label}-${adapter}-t${tier}-${Date.now()}`);
  const cfg = { root, label, port, seconds: Number(a.get('seconds', '60')), idleOnly: a.has('idle-only'), mobile: a.has('mobile'),
    trace: a.has('trace'), readbacks: a.has('trace'), deepGl: a.has('deep-gl'), profile: a.has('profile'), extra: a.get('extra', ''),
    perf1: true, out: path.resolve(a.get('out', 'C:/Users/Admin/hp-world-work/jobs-out/PERF1/raw')), resume: a.has('resume'),
    requiredState: a.get('state'), sourceHashes: hashes, sourceHash: createHash('sha256').update(JSON.stringify(hashes)).digest('hex'),
    revision: a.get('revision', label === 'base' ? 'b5304f073b57f2447d62de66df15b4961f562e76' : 'worktree'),
    probeHash: createHash('sha256').update(fs.readFileSync(new URL('./j3_stall_probe.mjs', import.meta.url))).digest('hex'), ownedPids: [] };
  const progressPath = a.get('progress');
  if (progressPath && fs.existsSync(progressPath)) cfg.ownedPids = JSON.parse(fs.readFileSync(progressPath)).pids.map(p => p.pid);
  const row = await run({ id, adapter, tier, variant: a.get('toggle', 'base'), group: a.get('group', 'gate'), pair: Number(a.get('pair', '0')) }, cfg);
  const gate = stallGate(row);
  console.log(JSON.stringify({ id, hostState: row.hostState, validHost: row.validHost, hp: row.hp, period: row.period, programWork: row.programWork, gate }));
  if (progressPath) {
    const progress = JSON.parse(fs.readFileSync(progressPath));
    progress.doneRuns = [...new Set([...progress.doneRuns, ...(row.done ? [id] : [])])];
    progress.lastRun = { id, hostState: row.hostState, done: row.done, validHost: row.validHost, at: new Date().toISOString() };
    fs.writeFileSync(progressPath, JSON.stringify(progress, null, 2));
  }
  process.exitCode = a.has('measure') ? (row.done ? 0 : 1) : gate.pass ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
