import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { comparePixels, bc7Mode5Alpha, analyseAlpha, alphaTolerance, reviewProbe } from '../tools/qa/gfx/ktx2_probe_review.mjs';

// One mode-5 block: RGB endpoints zero, alpha endpoints 0/255,
// alpha indices 0/1/2/3 on every row, including the one-bit first anchor.
const block = Buffer.from('20000000000000fc03000000e4e4e4e4', 'hex');
const rgba = alpha => Uint8Array.from(alpha.flatMap(a => [80, 120, 160, a]));

test('BC7 alpha diagnostic decodes endpoint interpolation, anchor and partial blocks', () => {
  assert.deepEqual([...bc7Mode5Alpha(block, 4, 4)], Array(4).fill([0, 84, 171, 255]).flat());
  assert.deepEqual([...bc7Mode5Alpha(block, 3, 2)], [0, 84, 171, 0, 84, 171]);
  assert.throws(() => bc7Mode5Alpha(block.subarray(0, 15), 4, 4), /size/);
  const rotated = new Uint8Array(block); rotated[0] |= 64;
  assert.throws(() => bc7Mode5Alpha(rotated, 4, 4), /unrotated/);
  assert.throws(() => bc7Mode5Alpha(new Uint8Array(16), 4, 4), /mode 5/);
});

test('alpha errors remain in the 45 dB RGBA score even with perfect RGB and coverage', () => {
  const actual = rgba(Array(4).fill([0, 84, 171, 255]).flat()), reference = rgba(Array(4).fill([0, 100, 160, 255]).flat());
  const measured = comparePixels(actual, reference, 4, 4), alpha = analyseAlpha(actual, reference, 4, 4, block);
  assert.equal(measured.rgbPsnr, Infinity); assert.equal(measured.coverageMismatch, 0); assert.ok(measured.rgbaPsnr < 45);
  assert.equal(alpha.softErrorFraction, 1); assert.equal(alpha.bc7Alpha.maxDelta, 0); assert.equal(alpha.bc7Alpha.mismatches, 0);
  assert.throws(() => comparePixels(actual, reference.subarray(4), 4, 4), /size/);
});

test('offline probe review replays stored verdicts, verifies hashes and refuses missing evidence', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ktx-probe-'));
  try {
    const actual = rgba(Array(4).fill([0, 84, 171, 255]).flat()), reference = rgba(Array(4).fill([0, 100, 160, 255]).flat()), readback = {};
    for (const [key, data] of Object.entries({ gpu: actual, rgba32: reference, bc7: block })) {
      await fs.writeFile(path.join(dir, key + '.gz'), gzipSync(data));
      readback[key] = { path: key + '.gz', sha256: createHash('sha256').update(data).digest('hex') };
    }
    const row = { uid: 'fixture/cut', map: 'albedo', alphaMeaning: 'cutout', readback, ...comparePixels(actual, reference, 4, 4), pass: false };
    const file = path.join(dir, 'probe.json');
    const write = async () => fs.writeFile(file, JSON.stringify({ nodeComparisons: [row] }, (_k, v) => v === Infinity ? 'Infinity' : v));
    await write(); const review = await reviewProbe(file);
    assert.equal(review.failed, 1); assert.equal(review.passed, 0); assert.equal(review.cases[0].alpha.bc7Alpha.maxDelta, 0);
    row.pass = true; await write(); await assert.rejects(reviewProbe(file), /verdict mismatch/);
    row.pass = false; row.readback.gpu.sha256 = '0'.repeat(64); await write(); await assert.rejects(reviewProbe(file), /hash mismatch/);
    delete row.readback; await write(); await assert.rejects(reviewProbe(file), /No stored readback/);
    await fs.writeFile(file, '{}'); await assert.rejects(reviewProbe(file), /No stored comparisons/);
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});

test('measured alpha tolerance is specific to source hash, map, target and mip and never waives RGBA', () => {
  const row = { uid: 'XD5/door_grille_folding_a', map: 'albedo', target: 'BC7', variant: 'full', level: 0, alphaMeaning: 'cutout', sourceKtx2Sha256: 'def456a2103e0d97c47536f9fe2260adba11c04d320c5074e5f813b9e7b74094' };
  const measured = { alphaPsnr: 38.752, maxAlphaDelta: 39, coverageMismatch: .00317, rgbPsnr: 51.9, rgbaPsnr: 44.18, pass: false }, alpha = { bc7Alpha: { maxDelta: 0 } };
  const result = alphaTolerance(row, measured, alpha);
  assert.equal(result.withinBounds, true); assert.equal(result.waivesRgbaGate, false); assert.equal(measured.pass, false);
  for (const changes of [{ sourceKtx2Sha256: 'f'.repeat(64) }, { map: 'nrao' }, { target: 'ETC2_RGBA' }, { level: 2 }, { alphaMeaning: 'coverage' }]) assert.equal(alphaTolerance({ ...row, ...changes }, measured, alpha), null);
  for (const changes of [{ maxAlphaDelta: 40 }, { rgbPsnr: 44 }, { coverageMismatch: .004 }, { alphaPsnr: 38 }]) assert.equal(alphaTolerance(row, { ...measured, ...changes }, alpha).withinBounds, false);
  assert.equal(alphaTolerance(row, measured, { bc7Alpha: { maxDelta: 1 } }).withinBounds, false);
});
