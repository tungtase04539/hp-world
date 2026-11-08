import test from 'node:test';
import assert from 'node:assert/strict';
import { halfOffset, featherSeams, estimatePeriod, snapPattern, alignChannel, appearanceMetrics, prefilterLinear, writeChecks, ingestRulesForSeamless, PUBLICATION_SEAM_MAX } from '../tools/gfx/make_seamless.mjs';
import { processPixels, readRules, seamMetric, toLinear } from '../tools/gfx/texproc.mjs';

function image(w, h, pixel) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(pixel(x, y), (y * w + x) * 4);
  return { w, h, data, hasAlpha: false };
}
function assertClosed(a) {
  for (let y = 0; y < a.h; y++) assert.deepEqual(a.data.slice(y * a.w * 4, y * a.w * 4 + 3), a.data.slice((y * a.w + a.w - 1) * 4, (y * a.w + a.w - 1) * 4 + 3));
  for (let x = 0; x < a.w; x++) assert.deepEqual(a.data.slice(x * 4, x * 4 + 3), a.data.slice(((a.h - 1) * a.w + x) * 4, ((a.h - 1) * a.w + x) * 4 + 3));
}
test('half offset wraps and reverses exactly, including odd rectangular images', () => {
  const source = image(65, 49, (x, y) => [x * 3, y * 4, (x * 13 + y * 29) % 256, 255]);
  const shifted = halfOffset(source);
  assert.deepEqual([...shifted.data.slice(0, 4)], [...source.data.slice((24 * 65 + 32) * 4, (24 * 65 + 32) * 4 + 4)]);
  assert.deepEqual(halfOffset(shifted, -32, -24), source);
  assert.notDeepEqual(shifted.data, source.data);
});
test('organic feather closes both axes without touching any pixel outside the declared band', () => {
  const source = image(96, 80, (x, y) => [50 + (x * 11 + y * 7) % 100, 60 + y, 70 + x, 255]), saved = source.data.slice();
  const fixed = featherSeams(source, { band: 16 });
  assertClosed(fixed); assert.deepEqual(source.data, saved);
  assert.deepEqual(featherSeams(source, { band: 16 }).data, fixed.data);
  assert.equal(appearanceMetrics(source, fixed, 16).mean, 0);
  for (let y = 16; y < 64; y++) for (let x = 16; x < 80; x++) assert.deepEqual(fixed.data.slice((y * 96 + x) * 4, (y * 96 + x + 1) * 4), source.data.slice((y * 96 + x) * 4, (y * 96 + x + 1) * 4));
});
test('regular tile period is measured and snapped to an integer repeat count', () => {
  const source = image(101, 101, (x, y) => [Math.round(130 + 45 * Math.cos(x * Math.PI * 2 / 20)), Math.round(120 + 40 * Math.cos(y * Math.PI * 2 / 20)), 90, 255]);
  const periods = [0, 1].map(axis => estimatePeriod(source, axis, { min: 18, max: 22 }));
  for (const p of periods) { assert.ok(Math.abs(p.measured - 20) < .15); assert.equal(p.repeats, 5); assert.equal(p.snapped * p.repeats, 101); }
  const aligned = snapPattern(source, periods), fixed = featherSeams(aligned, { band: 8 });
  assertClosed(fixed); assert.ok(appearanceMetrics(source, fixed, 8).mean < 2);
});
test('drain keeps one dark channel at the V wrap and retains the centre', () => {
  const source = image(128, 128, (x, y) => { const channel = 73 + y / 16; return Math.abs(x - channel) < 3 ? [30, 30, 30, 255] : [140, 140, 140, 255]; });
  const aligned = alignChannel(source, 24, { min: .5, max: .8 });
  assert.notEqual(aligned.top, aligned.bottom);
  const fixed = featherSeams(aligned.image, { band: 24 }); assertClosed(fixed);
  const dark = Array.from({ length: 128 }, (_, x) => x).filter(x => fixed.data[x * 4] < 70);
  assert.ok(dark.length >= 4 && dark.length <= 8); assert.ok(dark.every((x, i) => !i || x === dark[i - 1] + 1));
  assert.equal(appearanceMetrics(source, fixed, 24).mean, 0);
});
test('per-row recipe retains quality gates and repairs a seam reopened by ground plane removal', async () => {
  const rules = await readRules(), saved = structuredClone(rules), recipe = ingestRulesForSeamless(rules);
  assert.deepEqual(rules, saved); assert.deepEqual(recipe.quality, rules.quality); assert.deepEqual(recipe.encoder, rules.encoder);
  assert.ok(recipe.processing.seamRejectRatio <= rules.processing.seamRejectRatio); assert.equal(recipe.processing.seamRejectRatio, PUBLICATION_SEAM_MAX);
  const source = image(96, 96, (x, y) => [90 + Math.floor(y / 4) + x % 7, 85 + x % 11, 75 + y % 13, 255]);
  const fixed = featherSeams(source, { band: 16 }), row = { uid: 'test/ground', class: 'ground.concrete', kind: 'mat', view: 'top', tiling: true };
  const ordinary = processPixels(fixed, row, rules), repaired = processPixels(fixed, row, recipe);
  assert.ok(ordinary.qc.seam.final.ratio >= PUBLICATION_SEAM_MAX);
  assert.equal(repaired.qc.status, 'ok'); assert.ok(repaired.qc.seam.afterDelight.ratio > PUBLICATION_SEAM_MAX); assert.ok(repaired.qc.seam.final.ratio < PUBLICATION_SEAM_MAX);
  const rgb = new Float32Array(fixed.w * fixed.h * 3);
  for (let p = 0; p < fixed.w * fixed.h; p++) for (let c = 0; c < 3; c++) rgb[p * 3 + c] = toLinear(fixed.data[p * 4 + c] / 255);
  assert.equal(seamMetric(rgb, fixed.w, fixed.h, true).ratio, 0);
});
test('appearance audit detects a colour change away from the seam', () => {
  const source = image(48, 48, () => [100, 110, 120, 255]), changed = image(48, 48, () => [160, 160, 160, 255]);
  assert.equal(appearanceMetrics(source, changed, 4).pass, false);
  assert.throws(() => featherSeams(source, { band: 13 })); assert.throws(() => featherSeams(source, { gain: -1 })); assert.throws(() => appearanceMetrics(source, changed, 24));
});
test('periodic antialiasing retains constant colour and luma mode retains chromaticity', () => {
  const constant = image(32, 32, () => [100, 110, 120, 255]);
  assert.deepEqual(prefilterLinear(constant, { sigma: 1.4, mix: .55, mode: 'luma' }).data, constant.data);
  const source = image(32, 32, (x, y) => x % 2 ? [100, 80, 60, 255] : [150, 120, 90, 255]);
  const fixed = prefilterLinear(source, { sigma: 1.4, mix: .55, mode: 'luma' });
  assert.notDeepEqual(fixed.data, source.data);
  for (let p = 0; p < 32 * 32; p++) {
    const i = p * 4, ratio = toLinear(fixed.data[i] / 255) / toLinear(source.data[i] / 255);
    for (let c = 1; c < 3; c++) assert.ok(Math.abs(toLinear(fixed.data[i + c] / 255) / toLinear(source.data[i + c] / 255) - ratio) < .035);
  }
  assert.deepEqual(prefilterLinear(source, { sigma: 1.4, mix: 0 }).data, source.data);
  assert.throws(() => prefilterLinear(source, { sigma: 1.4, mix: 1.1 }));
});
test('source/check writing preserves opaque RGB metadata and deterministic PNG pixels', async () => {
  const fs = await import('node:fs/promises'), os = await import('node:os'), path = await import('node:path');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'hp-make-seamless-'));
  const source = featherSeams(image(32, 32, (x, y) => [100 + x, 110 + y, 120, 255]), { band: 4 });
  try {
    const stem = path.join(dir, 'texture'); await writeChecks(source, stem);
    const png = await fs.readFile(stem + '.png'); assert.equal(png[25], 2);
    const { readImage } = await import('../tools/gfx/texproc.mjs');
    assert.deepEqual((await readImage(stem + '.png')).data, source.data);
    assert.deepEqual((await readImage(stem + '_halfoffset.png')).data, halfOffset(source).data);
    const tiled = await readImage(stem + '_tile2x2.png'); assert.equal(tiled.w, 32); assert.equal(tiled.h, 32);
    await writeChecks(source, stem); assert.deepEqual(await fs.readFile(stem + '.png'), png);
  } finally {
    assert.ok(path.resolve(dir).startsWith(path.resolve(os.tmpdir()) + path.sep + 'hp-make-seamless-'));
    await fs.rm(dir, { recursive: true, force: true });
  }
});
