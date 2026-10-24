import { test } from 'node:test';
import assert from 'node:assert/strict';
import { genLayers, ROAD_LAYERS } from '../js/roadtex.js';
import { ribbonGeometry, LAKE_KERB } from '../js/paving.js';
import { RL, MK } from '../js/roadnet.js';

for (const S of [256, 512]) test(`Tam Bac paving ${S}`, () => {
  assert.equal(ROAD_LAYERS, 10);
  const data = genLayers(S), off = 9 * S * S * 4;
  const n = [0, 0], sums = [[0, 0, 0], [0, 0, 0]];
  for (let p = off; p < off + S * S * 4; p += 4) {
    const red = +(data[p] - data[p + 2] > 30);
    n[red]++;
    for (let c = 0; c < 3; c++) sums[red][c] += data[p + c];
    assert.equal(data[p + 3], 255);
  }
  assert.ok(Math.abs(n[1] / (S * S) - 1 / 3) < 0.015);
  const mean = sums.map((a, i) => a.map(v => v / n[i]));
  for (let c = 0; c < 3; c++) {
    assert.ok(mean[0][c] >= [150, 153, 154][c] && mean[0][c] <= [158, 161, 163][c]);
    assert.ok(mean[1][c] >= [182, 148, 137][c] && mean[1][c] <= [198, 164, 153][c]);
  }
  assert.ok(mean[0][2] >= mean[0][0]); // nền đá xám, tránh ánh be-hồng của bản trước
  const lum = mean.map(a => (a[0] + a[1] + a[2]) / 3);
  assert.ok(lum[1] / lum[0] >= 1 && lum[1] / lum[0] <= 1.08);
  assert.ok(mean[1][0] - mean[1][1] >= 28 && mean[1][0] - mean[1][1] <= 38);
  assert.ok(mean[1][1] - mean[1][2] >= 6 && mean[1][1] - mean[1][2] <= 14);
  for (let i = 0; i < S; i++) for (let c = 0; c < 3; c++) {
    assert.equal(data[off + i * 4 + c], data[off + ((S - 1) * S + i) * 4 + c]);
    assert.equal(data[off + i * S * 4 + c], data[off + (i * S + S - 1) * 4 + c]);
  }
  const redAt = (x, y) => data[off + (y * S + x) * 4] - data[off + (y * S + x) * 4 + 2] > 30;
  const runs = (samples) => {
    const out = []; let start = -1;
    for (let i = 0; i <= samples.length; i++) {
      if (i < samples.length && samples[i] && start < 0) start = i;
      if ((i === samples.length || !samples[i]) && start >= 0) { out.push([start, i]); start = -1; }
    }
    return out;
  };
  const along = runs(Array.from({ length: S }, (_, x) => redAt(x, Math.round(S / 12))));
  assert.equal(along.length, 1);
  assert.ok(Math.abs((along[0][1] - along[0][0]) * 1.8 / S - 0.6) < 0.02);
  const across = runs(Array.from({ length: S }, (_, y) => redAt(Math.round(S * 0.5 / 1.8), y)));
  assert.equal(across.length, 3);
  for (const [a, b] of across) assert.ok(Math.abs((b - a) * 1.8 / S - 0.3) < 0.02);
  for (let i = 1; i < across.length; i++) assert.ok(Math.abs((across[i][0] - across[i - 1][0]) * 1.8 / S - 0.6) < 0.02);
});

test('lake ribbon layer, kerb distance and faces', () => {
  const F = [{ x: 0, z: 0, mx: 0, mz: 1, ix: 0, iz: 1, s: 0, fan: -1 },
    { x: 2, z: 0, mx: 0, mz: 1, ix: 0, iz: 1, s: 2, fan: -1 }];
  const g = ribbonGeometry(F, -0.6, [8, 8], { y: 2.27, yBot: 2.0, layer: RL.KE_HO, kerbBand: [true, true], outerFaceLayer: RL.KE_HO, outerFaceFlag: 0 });
  let top = 0, outer = 0, inner = 0;
  for (let p = 0; p < g.aSurf.length; p += 4) {
    const layer = g.aSurf[p], flag = g.aSurf[p + 1], d = g.aSurf[p + 3];
    if (!(flag & MK.FACE)) { assert.equal(layer, RL.KE_HO); assert.ok(d === 0 || Math.abs(d - 8.6) < 1e-4); top++; }
    else if (flag & MK.BACK) { assert.equal(layer, RL.CURB); inner++; }
    else { assert.equal(layer, RL.KE_HO); outer++; }
  }
  assert.ok(top && inner && outer);
  assert.ok(-LAKE_KERB <= 0.03);
});
