// E4: BASE/final physical-state identity, using the unchanged CD9 observer.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CENTERS, assertIdle, integers, parseArgs, readResult, runPerf, writeJSON } from './cpu_pairs.mjs';

export function compareResultFiles(aFile, bFile, tier, seed) {
  const a = readResult(aFile), b = readResult(bFile);
  return CENTERS.map((center, i) => ({ tier: tier ?? a.tier, seed: seed ?? a.seed, center,
    aHash: a.results[i].stateHash, bHash: b.results[i].stateHash,
    equal: a.results[i].stateHash === b.results[i].stateHash, aFile, bFile }));
}
export async function main(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv, ['a', 'b', 'tiers', 'seeds', 'frames', 'out', 'a-file', 'b-file']);
  if (!opts.out) throw Error('Missing --out');
  const out = path.resolve(opts.out), rows = [];
  if (opts['a-file'] || opts['b-file']) {
    if (!opts['a-file'] || !opts['b-file'] || opts.a || opts.b) throw Error('Use both --a-file and --b-file, without roots');
    rows.push(...compareResultFiles(opts['a-file'], opts['b-file']));
  } else {
    if (!opts.a || !opts.b) throw Error('Missing --a/--b');
    const tiers = integers(opts.tiers || '1,2', 'tiers'), seeds = integers(opts.seeds || '1,2,3', 'seeds', 0);
    const frames = integers(opts.frames || '3600', 'frames')[0];
    if (frames <= 600 || tiers.some(t => t > 3) || seeds.some(s => s > 0xffffffff)) throw Error('Invalid identity protocol');
    assertIdle();
    const dir = out.replace(/\.json$/, '') + '-runs';
    writeJSON(out + '.protocol.json', { args: argv, tiers, seeds, frames, node: process.version, startedAt: new Date().toISOString() });
    for (const tier of tiers) for (const seed of seeds) {
      const aFile = path.join(dir, `tier${tier}-seed${seed}-a.json.gz`), bFile = path.join(dir, `tier${tier}-seed${seed}-b.json.gz`);
      await runPerf(path.resolve(opts.a), aFile, frames, tier, seed);
      await runPerf(path.resolve(opts.b), bFile, frames, tier, seed);
      rows.push(...compareResultFiles(aFile, bFile, tier, seed));
      writeJSON(out, rows);
      console.log(JSON.stringify({ tier, seed, equal: rows.filter(r => r.equal).length, rows: rows.length }));
    }
  }
  writeJSON(out, rows);
  return rows.every(r => r.equal);
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().then(equal => { process.exitCode = equal ? 0 : 1; }).catch(error => { console.error(error.stack); process.exitCode = error.exitCode || 1; });
}
