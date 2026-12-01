import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { CENTERS, summarizePairs } from '../../tools/qa/e4/cpu_pairs.mjs';
import { compareResultFiles } from '../../tools/qa/e4/state_hash.mjs';

const result = (means, hash = 'same') => ({ tier: 1, seed: 1, results: CENTERS.map((center, i) => ({ center, cpuMs: { mean: means[i] }, stateHash: hash })) });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, `${a} != ${b}`);

test('E4 pooled uses each pair total CPU, then mean ratios; median preserves input', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'e4-arithmetic-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const pairs = [
    { tier: 1, before: result([1, 2, 7]).results, after: result([2, 2, 7]).results },
    { tier: 1, before: result([10, 20, 70]).results, after: result([10, 20, 60]).results },
    { tier: 2, before: result([1, 1, 8]).results, after: result([1, 1, 10]).results },
    { tier: 2, before: result([1, 1, 8]).results, after: result([1, 1, 8]).results },
    { tier: 2, before: result([1, 1, 8]).results, after: result([1, 1, 14]).results },
  ];
  const file = path.join(dir, 'pairs.json'); fs.writeFileSync(file, JSON.stringify(pairs));
  const loaded = JSON.parse(fs.readFileSync(file, 'utf8')), original = JSON.stringify(loaded);
  const [one, two] = summarizePairs(loaded);
  assert.equal(one.pairs, 2); close(one.pooledDeltaPct, 0); close(one.medianDeltaPct, 0);
  close(one.areas[0].meanDeltaPct, 50); close(one.areas[0].beforeMeanMs, 5.5); close(one.areas[0].afterMeanMs, 6);
  close(one.areas[2].meanDeltaPct, -100 / 14);
  assert.equal(two.pairs, 3); close(two.pooledDeltaPct, 80 / 3); close(two.medianDeltaPct, 20);
  assert.equal(JSON.stringify(loaded), original);
});

test('E4 state_hash CLI exits nonzero and records exactly the changed synthetic hash', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'e4-hash-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const a = path.join(dir, 'a.json'), b = path.join(dir, 'b.json'), out = path.join(dir, 'hash.json');
  fs.writeFileSync(a, JSON.stringify(result([1, 2, 3])));
  const changed = result([1, 2, 3]); changed.results[1].stateHash = 'different'; fs.writeFileSync(b, JSON.stringify(changed));
  const cli = new URL('../../tools/qa/e4/state_hash.mjs', import.meta.url);
  const run = spawnSync(process.execPath, [cli.pathname, '--a-file', a, '--b-file', b, '--out', out], { encoding: 'utf8', timeout: 10000 });
  assert.equal(run.status, 1, run.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(out, 'utf8')).map(r => r.equal), [true, false, true]);
  assert.ok(compareResultFiles(a, a).every(r => r.equal));
});
