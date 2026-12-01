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

function isStallRecord(value) {
  return value !== null && typeof value === 'object'
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

function isStallDuration(value) {
  return Number.isFinite(value) && value >= 0;
}

function stallEvidenceReasons(row) {
  if (!isStallRecord(row)) return ['capture must be an ordinary record'];
  const reasons = [];
  if (row.done !== true) reasons.push('done must be true');
  if (row.validHost !== true) reasons.push('validHost must be true');
  for (const field of ['errors', 'failedResponses', 'networkFailures']) {
    if (Object.hasOwn(row, field) && !Array.isArray(row[field])) reasons.push(`${field} must be an array when present`);
  }
  if (!Array.isArray(row.frames) || !row.frames.length) {
    reasons.push('frames must be a nonempty dense array');
    return reasons;
  }
  for (let i = 0; i < row.frames.length; i++) {
    const label = `frames[${i}]`;
    if (!Object.hasOwn(row.frames, i) || !isStallRecord(row.frames[i])) {
      reasons.push(`${label} must be an ordinary record at an occupied index`);
      continue;
    }
    const frame = row.frames[i], duration = frame.dt === null ? 'cpu' : 'dt';
    if (!isStallDuration(frame[duration])) reasons.push(`${label}.${duration} must be finite and nonnegative`);
    if (Object.hasOwn(frame, 'api')) {
      if (!isStallRecord(frame.api)) {
        reasons.push(`${label}.api must be an ordinary record when present`);
        continue;
      }
      for (const [name, observation] of Object.entries(frame.api)) {
        if (!isStallRecord(observation) || !isStallDuration(observation.ms)) {
          reasons.push(`${label}.api.${name}.ms must be finite and nonnegative in an ordinary record`);
        }
      }
    }
  }
  return reasons;
}

function invalidStallEvidence(reasons) {
  // Unknown evidence is not a measured zero-stall capture.
  return { pass: false, blockingFrames: null, stalls100: null, reasons };
}

export function stallGate(row) {
  const reasons = stallEvidenceReasons(row);
  if (reasons.length) return invalidStallEvidence(reasons);
  const waits = row.frames.map(f => blockingProgramWait(f));
  const invalidWait = waits.findIndex(ms => !isStallDuration(ms));
  if (invalidWait !== -1) return invalidStallEvidence([`frames[${invalidWait}] program wait sum must be finite and nonnegative`]);
  let all;
  try {
    all = summarize(row.frames);
  } catch (error) {
    return invalidStallEvidence([`statistics validation failed: ${error?.message ?? error}`]);
  }
  if (!Number.isInteger(all?.stalls100) || all.stalls100 < 0) return invalidStallEvidence(['statistics must provide a nonnegative integer stalls100']);
  const blockingFrames = row.frames.flatMap((f, i) => waits[i] > 50 ? [{ frame: f.i, ms: waits[i] }] : []);
  for (const field of ['errors', 'failedResponses', 'networkFailures']) {
    if (row[field]?.length) reasons.push(`${field} must be empty`);
  }
  if (blockingFrames.length) reasons.push('blocking program wait exceeds 50 ms');
  if (all.stalls100 > 1) reasons.push('more than one frame exceeds 100 ms');
  return { pass: !reasons.length && !blockingFrames.length && all.stalls100 <= 1,
    blockingFrames, stalls100: all.stalls100, reasons };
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
