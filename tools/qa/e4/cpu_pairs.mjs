// E4: fresh serial AB/BA CPU pairs; no discarded pairs or concurrent simulations.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';
import { gunzipSync } from 'node:zlib';

export const REPO = fileURLToPath(new URL('../../../', import.meta.url));
export const CENTERS = [[-5, 72], [150, -455], [260, 450]];
export const RUNNER = 'tools/qa/traffic_cd9_perf.mjs';
export const mean = xs => xs.reduce((s, x) => s + x, 0) / xs.length;
export function median(xs) {
  const sorted = [...xs].sort((a, b) => a - b), n = sorted.length;
  return n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
}
export function summarizePairs(pairs) {
  return [...new Set(pairs.map(p => p.tier))].sort((a, b) => a - b).map(tier => {
    const rows = pairs.filter(p => p.tier === tier);
    const ratios = rows.map(p => {
      const beforeSum = p.before.reduce((s, r) => s + r.cpuMs.mean, 0);
      const afterSum = p.after.reduce((s, r) => s + r.cpuMs.mean, 0);
      return afterSum / beforeSum;
    });
    return { tier, pairs: rows.length, pooledDeltaPct: (mean(ratios) - 1) * 100,
      medianDeltaPct: (median(ratios) - 1) * 100,
      areas: CENTERS.map(center => {
        const at = data => {
          const row = data.find(r => JSON.stringify(r.center) === JSON.stringify(center));
          if (!row || !Number.isFinite(row.cpuMs?.mean) || row.cpuMs.mean <= 0) throw Error('Invalid CPU centre');
          return row.cpuMs.mean;
        };
        return { center, meanDeltaPct: (mean(rows.map(p => at(p.after) / at(p.before))) - 1) * 100,
          beforeMeanMs: mean(rows.map(p => at(p.before))), afterMeanMs: mean(rows.map(p => at(p.after))) };
      }) };
  });
}
export function parseArgs(argv, allowed) {
  const opts = {};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i]?.replace(/^--/, '');
    if (!argv[i]?.startsWith('--') || !allowed.includes(key) || !argv[i + 1] || opts[key] !== undefined) throw Error('Invalid argument: ' + argv[i]);
    opts[key] = argv[i + 1];
  }
  return opts;
}
export function integers(text, name, min = 1) {
  const xs = text.split(',').map(Number);
  if (!xs.length || xs.some(x => !Number.isSafeInteger(x) || x < min)) throw Error('Invalid ' + name);
  return xs;
}
export function assertIdle() {
  const lines = execFileSync('ps', ['-eo', 'args'], { encoding: 'utf8' }).split('\n');
  const busy = lines.filter(line => {
    const args = line.trim().split(/\s+/);
    if (!/^node(?:js)?$/.test(path.basename(args[0] || ''))) return false;
    return args.some(a => path.basename(a) === 'traffic_cd9_perf.mjs' || a === '--test' || a.startsWith('--test='));
  });
  if (busy.length) { const error = Error('Another traffic runner or node --test is running:\n' + busy.join('\n')); error.exitCode = 2; throw error; }
}
export function writeJSON(file, data) {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file + '.tmp', JSON.stringify(data, null, 2) + '\n');
  fs.renameSync(file + '.tmp', file);
}
export function readResult(file, expected = {}) {
  const raw = fs.readFileSync(file), data = JSON.parse(file.endsWith('.gz') ? gunzipSync(raw) : raw);
  if (!Array.isArray(data.results) || data.results.length !== CENTERS.length) throw Error('Expected three results: ' + file);
  for (const [key, value] of Object.entries(expected)) if (data[key] !== value) throw Error('Metadata mismatch ' + key + ': ' + file);
  CENTERS.forEach((center, i) => {
    const r = data.results[i];
    if (JSON.stringify(r.center) !== JSON.stringify(center) || !Number.isFinite(r.cpuMs?.mean) || r.cpuMs.mean <= 0 || typeof r.stateHash !== 'string') throw Error('Invalid result: ' + file);
  });
  return data;
}
export function runPerf(root, file, frames, tier, seed = 1) {
  const args = ['--max-old-space-size=512', '--import', './tests/net/register.mjs', '--import', './tools/qa/traffic_cd8_seed_register.mjs', RUNNER, root, file, String(frames)];
  fs.mkdirSync(path.dirname(file), { recursive: true });
  return new Promise((resolve, reject) => {
    const log = fs.openSync(file + '.log', 'a');
    const child = spawn(process.execPath, args, { cwd: REPO, env: { ...process.env, HP_TIER: String(tier), CD8_HARNESS_SEED: String(seed) }, stdio: ['ignore', log, log] });
    fs.closeSync(log);
    const stop = signal => child.kill(signal);
    const onInt = () => stop('SIGINT'), onTerm = () => stop('SIGTERM');
    process.once('SIGINT', onInt); process.once('SIGTERM', onTerm);
    const clean = () => { process.off('SIGINT', onInt); process.off('SIGTERM', onTerm); };
    child.once('error', error => { clean(); reject(error); });
    child.once('exit', (code, signal) => {
      clean(); fs.writeFileSync(file + '.exit', String(code ?? signal) + '\n');
      if (code !== 0) reject(Error(`Runner failed (${code ?? signal}); see ${file}.log`));
      else { try { resolve(readResult(file, { root, tier, seed, frames })); } catch (error) { reject(error); } }
    });
  });
}
export async function main(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv, ['before', 'after', 'tiers', 'pairs', 'frames', 'out']);
  for (const key of ['before', 'after', 'out']) if (!opts[key]) throw Error('Missing --' + key);
  const tiers = integers(opts.tiers || '1,2', 'tiers'), counts = integers(opts.pairs || '8,8', 'pairs');
  const frames = integers(opts.frames || '24000', 'frames')[0];
  if (frames <= 600 || tiers.length !== counts.length || new Set(tiers).size !== tiers.length || tiers.some(t => t > 3)) throw Error('Invalid cohort');
  assertIdle();
  const before = path.resolve(opts.before), after = path.resolve(opts.after), out = path.resolve(opts.out);
  const config = { before, after, tiers, pairs: counts, frames, seed: 1, warmupFrames: 600, dt: 0.05, centers: CENTERS };
  const protocolFile = path.join(out, 'protocol.json');
  let protocol;
  if (fs.existsSync(protocolFile)) {
    protocol = JSON.parse(fs.readFileSync(protocolFile, 'utf8'));
    if (JSON.stringify(protocol.config) !== JSON.stringify(config)) throw Error('Resume protocol does not match arguments');
    const schedule = tiers.flatMap((tier, t) => Array.from({ length: counts[t] }, (_, index) => ({ tier, index, order: index % 2 ? 'BA' : 'AB' })));
    if (JSON.stringify(protocol.schedule) !== JSON.stringify(schedule)) throw Error('Invalid resume schedule');
  } else {
    protocol = { args: argv, config, node: process.version, cpus: os.cpus().length, loadavg: os.loadavg(), startedAt: new Date().toISOString(),
      runner: RUNNER, childFlags: ['--max-old-space-size=512', '--import ./tests/net/register.mjs', '--import ./tools/qa/traffic_cd8_seed_register.mjs'],
      order: 'zero-based pair index: even AB, odd BA; fresh serial children; all pairs retained',
      schedule: tiers.flatMap((tier, t) => Array.from({ length: counts[t] }, (_, index) => ({ tier, index, order: index % 2 ? 'BA' : 'AB' }))) };
    writeJSON(protocolFile, protocol);
  }
  const pairs = [];
  for (const item of protocol.schedule) {
    const { tier, index, order } = item, stem = `tier${tier}-pair${String(index).padStart(2, '0')}`;
    const beforeFile = path.join(out, stem + '-before.json.gz'), afterFile = path.join(out, stem + '-after.json.gz');
    let a, b, resumed = false;
    if (fs.existsSync(beforeFile) && fs.existsSync(afterFile)) {
      try { a = readResult(beforeFile, { root: before, tier, seed: 1, frames }); b = readResult(afterFile, { root: after, tier, seed: 1, frames }); resumed = true; }
      catch { /* Re-run both sides of an incomplete/corrupt pair, in declared order. */ }
    }
    if (!resumed) {
      assertIdle();
      console.log(JSON.stringify({ event: 'start', tier, index, order, at: new Date().toISOString() }));
      for (const side of order) {
        console.log(JSON.stringify({ event: 'child', tier, index, side, at: new Date().toISOString() }));
        if (side === 'A') a = await runPerf(before, beforeFile, frames, tier);
        else b = await runPerf(after, afterFile, frames, tier);
      }
    }
    pairs.push({ tier, index, order, resumed, beforeFile, afterFile, before: a.results, after: b.results });
    writeJSON(path.join(out, 'pairs.json'), pairs);
    const summary = summarizePairs(pairs);
    console.log(JSON.stringify({ event: 'pair', tier, index, resumed, summary: summary.find(r => r.tier === tier) }));
  }
  const summary = summarizePairs(pairs);
  writeJSON(path.join(out, 'summary.json'), summary);
  writeJSON(path.join(out, 'completion.json'), { finishedAt: new Date().toISOString(), pairs: pairs.length, loadavg: os.loadavg() });
  return summary;
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => { console.error(error.stack); process.exitCode = error.exitCode || 1; });
}
