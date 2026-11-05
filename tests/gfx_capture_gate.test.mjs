import test from 'node:test';
import assert from 'node:assert/strict';
import { deltaE2000, conditions } from '../tools/qa/gfx/x0a_compare.mjs';

test('X0aF CIEDE2000 matches published reference pairs and identity', () => {
  const pairs = [
    [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
    [[50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615],
    [[50, 2.8361, -74.0200], [50, 0, -82.7485], 3.4412],
  ];
  for (const [a, b, value] of pairs) {
    assert.ok(Math.abs(deltaE2000(a, b) - value) < 0.0001);
    assert.ok(Math.abs(deltaE2000(b, a) - value) < 0.0001);
    assert.equal(deltaE2000(a, a), 0);
  }
});

const shot = () => ({ stable: true, hour: 21,
  boot: { complete: true, compileClean: true, protocol: 'X0aF-2', tier: 3, seed: 160,
    renderSetup: { canvasAntialias: false, sceneSamples: 0, width: 640, height: 360, pixelRatio: 1 } },
  snapshot: { hour: 21, exposure: 4, tone: 5, output: 'srgb', camera: [1, 0, 0, 0, 1, 0],
    weather: { state: 'clear', cloud: .4, precipitation: 0, wetness: 0, wind: .1, fog: 0 } },
});

test('X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures', () => {
  assert.deepEqual(conditions(shot(), shot()), []);
  const mutations = [
    b => { b.boot.tier = 1; }, b => { b.boot.renderSetup.sceneSamples = 4; },
    b => { b.boot.complete = false; }, b => { b.boot.fatal = 'timeout'; },
    b => { b.boot.compileClean = false; }, b => { b.stable = false; },
    b => { b.snapshot.hour = 10; }, b => { b.snapshot.exposure = 1; },
    b => { b.snapshot.weather.wetness = .2; }, b => { b.snapshot.camera[0] += .1; },
    b => { b.boot.seed++; }, b => { b.boot.renderSetup.width = 844; },
  ];
  for (const change of mutations) { const b = shot(); change(b); assert.ok(conditions(shot(), b).length); }
  assert.ok(conditions(shot(), null).length);
});
