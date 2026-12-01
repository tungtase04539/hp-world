import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import * as THREE from '../lib/three.module.js';
register('./net/loader.mjs', import.meta.url);
const {warmupScene} = await import('../js/warmup.js');

function fixture(cost) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), names = new Set();
  for (let i = 0; i < 25; i++) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    mesh.name = 'layout-' + i; scene.add(mesh);
  }
  let target = null, now = 0, frames = 0;
  const horizon = {ready: false, start() {}, stats: () => ({pending: frames < 4 ? 1 : 0})};
  const renderer = {shadowMap: {enabled: false}, getRenderTarget: () => target, setRenderTarget: value => {target = value;},
    compileAsync(object) { object.traverse(o => {if (o.material) names.add(o.name);}); now += cost; return Promise.resolve(); },
    initTexture() {}, render() {}};
  return {scene, camera, renderer, horizon, names, now: () => now,
    frame: async () => { now += cost; frames++; if (frames >= 2) horizon.ready = true; }};
}

test('FIX2FU exhaustive warmup completes the same layouts beyond the player and horizon deadlines', async () => {
  for (const cost of [1, 1600]) {
    const f = fixture(cost), result = await warmupScene({...f, exhaustive: true, horizonMs: 1});
    assert.equal(result.reason, 'complete'); assert.equal(result.stats.exhaustive, true); assert.equal(result.stats.budgetMs, null);
    assert.equal(result.stats.horizonReady, true); assert.equal(f.names.size, 25); assert.equal(result.retained.size, 25);
    assert.ok(result.stats.renders >= 5); assert.equal(f.renderer.getRenderTarget(), null);
  }
});

test('FIX2FU exhaustive provider failures fail readiness while the player path retains its bounded contract', async () => {
  for (const exhaustive of [false, true]) {
    const f = fixture(1), result = await warmupScene({...f, horizon: null, exhaustive, variants: async () => {throw Error('failed provider');}});
    assert.equal(result.reason, exhaustive ? 'error' : 'complete'); assert.deepEqual(result.stats.providerErrors, ['failed provider']);
    assert.equal(result.stats.budgetMs, exhaustive ? null : 1500);
  }
});

test('FIX2FU exhaustive readiness never silently accepts a stalled provider at the old 1500ms deadline', async t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  let resolve, complete = false;
  const f = fixture(1), provider = new Promise(yes => {resolve = yes;});
  const pending = warmupScene({...f, horizon: null, exhaustive: true, variants: () => provider}).then(value => {complete = true; return value;});
  t.mock.timers.tick(100000); await new Promise(yes => setImmediate(yes)); assert.equal(complete, false);
  resolve([]); assert.equal((await pending).reason, 'complete');
});

test('FIX2FUFU exhaustive=false caps player readiness at 1500ms even with a stalled horizon', async t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  for (const timeoutMs of [1500, 9000]) {
    const f = fixture(1); let done = false, signal;
    const pending = warmupScene({...f, exhaustive: false, timeoutMs, now: () => 0,
      frame: () => new Promise(() => {}), variants: options => {signal = options.signal; return new Promise(() => {});}
    }).then(value => {done = true; return value;});
    t.mock.timers.tick(1499); await new Promise(yes => setImmediate(yes));
    assert.equal(done, false); assert.equal(signal.aborted, false);
    t.mock.timers.tick(1);
    const result = await pending;
    assert.equal(result.reason, 'timeout'); assert.equal(result.stats.budgetMs, 1500);
    assert.equal(result.stats.exhaustive, false); assert.equal(result.stats.horizonReady, false);
    assert.equal(signal.aborted, true); assert.equal(f.renderer.getRenderTarget(), null);
  }
});

test('FIX2FUFU exhaustive=false respects the separate horizon readiness/upload limit', async () => {
  for (const ready of [false, true]) {
    const f = fixture(1), polls = []; let time = 0, updated = 0;
    const horizon = {ready, start() {}, stats() {polls.push(time); return {pending: 1};}};
    const result = await warmupScene({...f, horizon, exhaustive: false, horizonMs: 300,
      now: () => time, frame: async () => {time += 100;}, updateLate: () => {updated++;}});
    assert.equal(result.reason, 'complete'); assert.equal(result.stats.budgetMs, 1500);
    assert.equal(updated, ready ? 1 : 0);
    assert.equal(result.stats.horizonReady, ready);
    assert.equal(time, 700, 'horizon stops at 300ms, followed by four ordinary warm frames');
    assert.ok(polls.every(at => at <= 300));
    if (ready) assert.ok(polls.length > 1);
  }
});
