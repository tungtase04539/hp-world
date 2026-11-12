import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DataTexture, Matrix4, Object3D, PerspectiveCamera, Vector3 } from 'three';
import * as fogModule from '../js/gfx/weather/fog2.js';

const { createFog2Pass } = fogModule;
const caps = { T3: 12, T2: 6 };
const bytes = array => Buffer.from(array.buffer, array.byteOffset, array.byteLength);

function fixture(size, red = () => 128) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    data.set([red(x, y), (x + y) % 255, 0, 255], (y * size + x) * 4);
  }
  return new DataTexture(data, size, size);
}

// Reconstruct the original records independently from the published shore field.
// The oracle never reads the production index or the instrumented records.
function oracleBanks(texture) {
  if (!texture) return [];
  const { data, width, height } = texture.image;
  const distance = (x, y) => {
    const offset = 4 * (y * width + x);
    return (data[offset] * 256 + data[offset + 2]) / 8 - 4096;
  };
  const result = [];
  for (let y = 1; y < height - 1; y += 2) for (let x = 1; x < width - 1; x += 2) {
    if (Math.abs(distance(x, y)) >= 8) continue;
    result.push({
      x: ((x + 0.5) / width - 0.5) * 4096,
      z: ((y + 0.5) / height - 0.5) * 4096,
      angle: Math.atan2(distance(x + 1, y) - distance(x - 1, y), distance(x, y + 1) - distance(x, y - 1)),
    });
  }
  return result;
}

// BASE algorithm: a full stable distance sort followed by the original greedy
// spacing. Keep inactive matrix slots from earlier publications, as Three does.
function bruteForce(banks, cap) {
  const matrices = new Float32Array(cap * 16), matrix = new Matrix4();
  for (let i = 0; i < cap; i++) matrix.toArray(matrices, i * 16);
  let lastX = Infinity, lastZ = Infinity, count = 0, version = 0, chosen = [];
  return {
    update(x, z) {
      if (Math.hypot(x - lastX, z - lastZ) < 16) return false;
      lastX = x; lastZ = z;
      const candidates = banks.map((p, index) => ({ ...p, index, d: Math.hypot(p.x - lastX, p.z - lastZ) }))
        .filter(p => p.d > 8 && p.d < 200).sort((a, b) => a.d - b.d);
      chosen = [];
      for (const p of candidates) {
        if (chosen.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 200 / cap)) continue;
        chosen.push(p);
        if (chosen.length === cap) break;
      }
      count = chosen.length;
      for (let i = 0; i < count; i++) {
        const p = chosen[i];
        matrix.makeRotationY(p.angle); matrix.setPosition(p.x, 3, p.z);
        matrix.toArray(matrices, i * 16);
      }
      version++;
      return true;
    },
    get matrices() { return matrices; },
    get count() { return count; },
    get version() { return version; },
    get chosen() { return chosen; },
  };
}

function withFog(profile, source, run) {
  const pushDescriptor = Object.getOwnPropertyDescriptor(Array.prototype, 'push');
  const captured = [], touched = new Set();
  let reads = 0, pass;
  try {
    Object.defineProperty(Array.prototype, 'push', { ...pushDescriptor, value: function (...values) {
      for (const record of values) {
        if (!record || Object.getPrototypeOf(record) !== Object.prototype) continue;
        const keys = Object.keys(record);
        if (keys.length !== 3 || !keys.includes('x') || !keys.includes('z') || !keys.includes('angle')) continue;
        const x = Object.getOwnPropertyDescriptor(record, 'x'), z = Object.getOwnPropertyDescriptor(record, 'z');
        if (typeof x?.value !== 'number' || typeof z?.value !== 'number' || typeof record.angle !== 'number') continue;
        const index = captured.length;
        Reflect.apply(pushDescriptor.value, captured, [{ record, x, z }]);
        for (const [key, descriptor] of [['x', x], ['z', z]]) {
          Object.defineProperty(record, key, { configurable: true, enumerable: true, get() {
            reads++; touched.add(index); return descriptor.value;
          } });
        }
      }
      return Reflect.apply(pushDescriptor.value, this, values);
    } });
    try { pass = createFog2Pass({ profile, shoreTexture: source }); }
    finally { Object.defineProperty(Array.prototype, 'push', pushDescriptor); }
    const banks = caps[profile] ? oracleBanks(pass.uniforms.gfx4d_shore.value) : [];
    assert.deepEqual(captured.map(({ record, x, z }) => ({ x: x.value, z: z.value, angle: record.angle })), banks);
    const meter = { get reads() { return reads; }, touched, reset() { reads = 0; touched.clear(); } };
    meter.reset(); // Exclude shore construction and the once-only index build.
    return run({ pass, banks, meter, captured });
  } finally {
    Object.defineProperty(Array.prototype, 'push', pushDescriptor);
    try { pass?.dispose(); }
    finally {
      for (const { record, x, z } of captured) {
        Object.defineProperty(record, 'x', x); Object.defineProperty(record, 'z', z);
      }
    }
  }
}

function compare(pass, oracle, label) {
  assert.equal(pass.wisps.object.count, oracle.count, label + ' count');
  assert.equal(pass.info().wisps, oracle.count, label + ' diagnostics');
  assert.equal(pass.wisps.object.instanceMatrix.version, oracle.version, label + ' publications');
  assert.deepEqual(bytes(pass.wisps.object.instanceMatrix.array), bytes(oracle.matrices), label + ' full matrix bytes');
}

function move(camera, x, z) {
  camera.position.set(x, 9, z); camera.updateMatrixWorld(true);
}

for (const profile of ['T3', 'T2']) {
  test(`NX286 ${profile} fixed shore operation gate and ordered matrix parity at origin and 32m`, t => {
    const source = fixture(256), original = Buffer.from(source.image.data);
    try {
      withFog(profile, source, ({ pass, banks, meter }) => {
        assert.equal(banks.length, 16129);
        const oracle = bruteForce(banks, caps[profile]), camera = new PerspectiveCamera(), samples = [];
        for (const [x, z] of [[0, 0], [32, 0]]) {
          move(camera, x, z); meter.reset();
          const start = performance.now();
          pass.update({ camera, weather: { state: 'fog' } });
          const elapsedMs = performance.now() - start;
          samples.push({ x, z, reads: meter.reads, touched: meter.touched.size, elapsedMs });
          oracle.update(x, z); compare(pass, oracle, `${profile} ${x},${z}`);
          assert.equal(oracle.count, caps[profile]);
          if (x === 0) {
            const expected = new Matrix4().makeRotationY(0).setPosition(-8, 3, -8).elements;
            assert.deepEqual([...pass.wisps.object.instanceMatrix.array.slice(0, 16)], expected);
            if (profile === 'T3') assert.deepEqual(oracle.chosen.slice(0, 3).map(p => [p.x, p.z]), [[-8, -8], [24, -8], [-8, 24]]);
          }
        }
        assert.deepEqual(Buffer.from(source.image.data), original, 'source RGBA unchanged');
        t.diagnostic(JSON.stringify({ profile, banks: banks.length, samples }));
        assert.ok(samples.every(p => p.reads <= 2000), 'coordinate-read operation gate <=2000: ' + JSON.stringify(samples));
      });
    } finally { source.dispose(); }
  });
}

for (const profile of ['T3', 'T2']) {
  test(`NX286 ${profile} BASE parity across moving, negative, cell-edge, tied and empty poses`, () => {
    const source = fixture(256, (x, y) => 128 + (x + 2 * y) % 7 - 3);
    try {
      withFog(profile, source, ({ pass, banks, meter }) => {
        assert.ok(banks.some(p => p.angle !== 0), 'fixture exercises bank rotations');
        const oracle = bruteForce(banks, caps[profile]), camera = new PerspectiveCamera(), parent = new Object3D();
        parent.position.set(128, 0, -64); parent.add(camera);
        const poses = [[0, 0], [0, 0], [15.999, 0], [16, 0], [32, 0], [32, 15.999], [32, 16],
          [-0.001, -0.001], [-64, -64], [-49, -63], [-48, -64], [63.999, 64], [64, 64], [80, 64],
          [-64.001, 64.001], [-2048, -2048], [-2112, -1984], [2112, 2048], [8192, -8192], [0, 0]];
        for (const [i, [x, z]] of poses.entries()) {
          camera.position.set(x - parent.position.x, 9, z - parent.position.z);
          camera.rotation.y = i * 0.3; parent.updateMatrixWorld(true); meter.reset();
          const world = camera.getWorldPosition(new Vector3());
          const rebuilt = oracle.update(world.x, world.z);
          pass.update({ camera, realDt: 0.25, hours: 6, sunEl: 1, weather: { state: 'fog', windVector: { x: 0, z: 1 }, wind: 0 } });
          compare(pass, oracle, `${profile} pose ${i} ${x},${z}`);
          if (!rebuilt) assert.equal(meter.reads, 0, 'under 16m does not query bank records');
          assert.equal(pass.uniforms.gfx4d_fogAmount.value, 1);
          assert.equal(pass.uniforms.gfx4d_fogDrift.value.z, (i + 1) * 0.25 * 0.02, 'drift evolves even without rebuilding');
        }
      });
    } finally { source.dispose(); }
  });
}

test('NX286 strict 8m/200m radii at exact boundaries', () => {
  const source = fixture(256, (x, y) => x === 127 && y === 127 ? 128 : 96);
  try {
    withFog('T3', source, ({ pass, banks, meter }) => {
      assert.deepEqual(banks.map(p => [p.x, p.z]), [[-8, -8]]);
      const oracle = bruteForce(banks, 12), camera = new PerspectiveCamera();
      for (const [x, z, expectedCount] of [[-8, -16, 0], [-8, -208, 0], [-8, 191.999, 1], [-8, -8, 0], [-8, -16.001, 0], [-8, -192, 1], [-8, 192, 0], [-8, 176, 1], [-8, 0.001, 1]]) {
        // The sub-16m poses intentionally keep the previous publication.
        move(camera, x, z); meter.reset(); oracle.update(x, z); pass.update({ camera });
        compare(pass, oracle, `strict radius ${x},${z}`); assert.equal(oracle.count, expectedCount);
      }
    });
  } finally { source.dispose(); }
});

for (const [label, size, red] of [
  ['dense', 512, () => 128],
  ['sparse', 512, (x, y) => x % 16 === 1 && y % 16 === 1 ? 128 : 96],
]) {
  test(`NX286 bounded nearby bank access on an additional ${label} shore`, t => {
    const source = fixture(size, red);
    try {
      withFog('T3', source, ({ pass, banks, meter }) => {
        const oracle = bruteForce(banks, 12), camera = new PerspectiveCamera(), samples = [];
        for (const [x, z] of [[0, 0], [32, 0], [-64, -64], [1024, -1024], [8192, -8192]]) {
          move(camera, x, z); meter.reset(); pass.update({ camera }); oracle.update(x, z);
          compare(pass, oracle, `${label} ${x},${z}`);
          const far = [...meter.touched].filter(i => Math.hypot(banks[i].x - x, banks[i].z - z) >= 300);
          samples.push({ x, z, reads: meter.reads, touched: meter.touched.size, far: far.length });
        }
        t.diagnostic(JSON.stringify({ fixture: label, banks: banks.length, samples }));
        assert.ok(samples.every(p => p.far === 0), 'bounded cells never read remote bank coordinates');
        assert.ok(samples.every(p => p.touched < banks.length / 4), 'query work stays local as bank density changes');
        assert.ok(samples.at(-1).reads === 0, 'empty distant query reads no banks');
      });
    } finally { source.dispose(); }
  });
}

test('NX286 zero-wisp profiles retain their pass/vertex paths and continuous uniforms', () => {
  const source = fixture(32), camera = new PerspectiveCamera();
  try {
    for (const profile of ['T2M', 'T1', 'T0']) withFog(profile, source, ({ pass, captured }) => {
      assert.equal(captured.length, 0);
      if (profile === 'T0') { assert.equal(pass, null); return; }
      assert.equal(pass.wisps ?? null, null);
      if (profile === 'T1') { assert.equal(pass.enabled, false); assert.ok(pass.riverFogVertexPatch); }
      else assert.ok(pass.isPass);
      for (const x of [0, 0, 15, 32]) {
        move(camera, x, 0);
        pass.update({ camera, realDt: 1, hours: 12, sunEl: 60, weather: { state: 'fog', wind: 1, windVector: { x: 0, z: 2 } } });
      }
      assert.equal(pass.info().wisps, 0); assert.equal(pass.uniforms.gfx4d_fogAmount.value, 1);
      assert.equal(pass.uniforms.gfx4d_fogDrift.value.y, 2.4); assert.equal(pass.uniforms.gfx4d_fogDrift.value.z, 0.08);
    });
  } finally { source.dispose(); }
});

test('NX286 instance resources dispose once and instrumentation restores descriptors on failure', () => {
  const source = fixture(32), originalPush = Object.getOwnPropertyDescriptor(Array.prototype, 'push');
  let saved, events = { geometry: 0, material: 0, object: 0, shore: 0, pass: 0 };
  try {
    assert.throws(() => withFog('T3', source, ({ pass, captured }) => {
      saved = captured;
      for (const [key, resource] of [['geometry', pass.wisps.object.geometry], ['material', pass.wisps.material], ['object', pass.wisps.object], ['shore', pass.uniforms.gfx4d_shore.value], ['pass', pass.material]]) {
        resource.addEventListener('dispose', () => events[key]++);
      }
      pass.dispose(); pass.dispose();
      throw new Error('NX286 restoration control');
    }), /NX286 restoration control/);
    assert.deepEqual(events, { geometry: 1, material: 1, object: 1, shore: 1, pass: 1 });
    assert.deepEqual(Object.getOwnPropertyDescriptor(Array.prototype, 'push'), originalPush);
    assert.ok(saved.length > 0);
    for (const { record, x, z } of saved) {
      assert.deepEqual(Object.getOwnPropertyDescriptor(record, 'x'), x);
      assert.deepEqual(Object.getOwnPropertyDescriptor(record, 'z'), z);
    }
  } finally { source.dispose(); }
});

test('NX286 all provided exports retain source contracts and behaviour', () => {
  const source = fs.readFileSync(new URL('../js/gfx/weather/fog2.js', import.meta.url), 'utf8');
  for (const name of ['createFog2Pass', 'extendShoreDistance', 'riverFogAmount', 'fogIntegral', 'inlandFalloff', 'fogDensity']) {
    assert.match(source, new RegExp('export (?:async )?function ' + name + '\\('));
    assert.equal(typeof fogModule[name], 'function');
  }
  assert.equal(fogModule.riverFogAmount({ state: 'fog' }), 1);
  assert.equal(fogModule.riverFogAmount({ hours: 12, sunEl: 60 }), 0);
  assert.equal(fogModule.fogDensity(-1), 0); assert.equal(fogModule.fogDensity(0), 0.035);
  assert.equal(fogModule.fogIntegral(0, 0, 100), 3.5000000000000004);
  assert.equal(fogModule.inlandFalloff(25), 0.5); assert.equal(fogModule.inlandFalloff(70), 0);
  assert.equal(fogModule.extendShoreDistance(null), null);
  const texture = fixture(4), extended = fogModule.extendShoreDistance(texture);
  try {
    for (let i = 0; i < 16; i++) assert.deepEqual([...extended.image.data.slice(i * 4, i * 4 + 4)], [128, texture.image.data[i * 4 + 1], 0, 255]);
  } finally { extended.dispose(); texture.dispose(); }
});
