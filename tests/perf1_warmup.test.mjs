import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { register } from 'node:module';
import * as THREE from '../lib/three.module.js';
register('./net/loader.mjs', import.meta.url);

const root = process.env.PERF1_TEST_ROOT || fileURLToPath(new URL('../', import.meta.url));

test('PERF1 main starts horizon before Start and opens boot only after bounded warm-up', () => {
  const source = fs.readFileSync(path.join(root, 'js/main.js'), 'utf8');
  const startBody = source.slice(source.indexOf('async function startGame()'), source.indexOf("boot.step('shaders')"));
  assert.ok(!startBody.includes('horizonCity.start()'), 'horizon must start before startGame, not inside it');
  const warm = source.indexOf('warmupScene('), finish = source.indexOf('boot.finish()');
  assert.ok(warm >= 0 && finish > warm, 'warmupScene must run before boot.finish');
  assert.match(source.slice(warm, finish), /\.then\(/, 'Start readiness is chained to the warm-up result');
});

async function api(t) {
  const file = new URL('../js/warmup.js', import.meta.url);
  // Base proof above fails on behaviour before a missing new-module import.
  if (!fs.existsSync(file)) { t.skip('Warm-up module absent on base; source contract is the regression assertion'); return null; }
  return import(file);
}

function fixture({ pendingCompile = false } = {}) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 16 / 9, .3, 3200);
  camera.position.set(15, 8, 80); camera.rotation.set(.1, .6, .03); camera.updateMatrixWorld(true);
  scene.fog = new THREE.FogExp2(0x8899aa, .0004);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true;
  sun.shadow.camera.left = -75; sun.shadow.camera.right = 75; sun.shadow.camera.top = 80; sun.shadow.camera.bottom = -80;
  sun.shadow.camera.near = .5; sun.shadow.camera.far = 200; sun.shadow.camera.updateProjectionMatrix(); scene.add(sun);
  const hidden = new THREE.Group(); hidden.visible = false; hidden.name = 'hidden-at-boot'; scene.add(hidden);
  const material = new THREE.MeshLambertMaterial(); material.name = 'invisible';
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), material); mesh.castShadow = true; mesh.layers.set(4); hidden.add(mesh);
  const calls = [], programs = new Map(), compiledMaterials = new Set(), releases = new Map();
  let target = null;
  const keyOf = m => m.userData.testKey || m.name || m.type;
  function acquire(m) {
    if (compiledMaterials.has(m)) return;
    compiledMaterials.add(m); const key = keyOf(m); programs.set(key, (programs.get(key) || 0) + 1);
    m.addEventListener('dispose', () => { programs.set(key, programs.get(key) - 1); if (programs.get(key) === 0) releases.set(key, (releases.get(key) || 0) + 1); });
  }
  const renderer = {
    shadowMap: { enabled: true, needsUpdate: false, autoUpdate: false },
    getRenderTarget: () => target, setRenderTarget: value => { target = value; },
    compileAsync(object, c, lighting) {
      const names = []; object.traverse(o => { for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) { acquire(m); names.push(m.name || m.type); } });
      calls.push({ kind: 'compile', names, target, lighting });
      return pendingCompile ? new Promise(() => {}) : Promise.resolve();
    },
    initTexture(texture) { calls.push({ kind: 'texture', texture }); },
    render(object, c) {
      calls.push({ kind: 'render', yaw: c.rotation.y, shadowWidth: sun.shadow.camera.right - sun.shadow.camera.left });
      object.traverseVisible(o => {
        for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) acquire(m);
        if (o.castShadow && renderer.shadowMap.needsUpdate) calls.push({ kind: 'depth', mesh: o.name || o.type });
      });
      renderer.shadowMap.needsUpdate = false;
    },
  };
  const horizon = { ready: false, start() { calls.push({ kind: 'horizon-start' }); const m = new THREE.MeshLambertMaterial(); m.name = 'late-horizon'; const o = new THREE.Mesh(new THREE.PlaneGeometry(), m); scene.add(o); this.ready = true; }, update() { calls.push({ kind: 'horizon-update' }); }, stats: () => ({ pending: 0 }) };
  const variantMaterial = new THREE.MeshStandardMaterial(); variantMaterial.name = 'npc-real-variant'; variantMaterial.userData.testKey = 'npc-variant';
  variantMaterial.map = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  const variant = new THREE.SkinnedMesh(new THREE.BoxGeometry(), variantMaterial); variant.name = 'representative';
  variant.bind(new THREE.Skeleton([]));
  return { scene, camera, sun, hidden, mesh, calls, renderer, horizon, variant, variantMaterial, releases, programs, acquire };
}

function snapshot(f) {
  const c = f.camera, s = f.sun.shadow.camera;
  return { camera: [c.position.toArray(), c.quaternion.toArray(), c.scale.toArray(), c.projectionMatrix.toArray(), c.matrix.toArray(), c.matrixWorld.toArray(), c.matrixWorldInverse.toArray(), c.near, c.far, c.layers.mask],
    shadow: [s.left, s.right, s.top, s.bottom, s.near, s.far, s.projectionMatrix.toArray(), f.renderer.shadowMap.needsUpdate, f.renderer.shadowMap.autoUpdate],
    visible: [f.hidden.visible, f.mesh.visible, f.mesh.layers.mask, f.mesh.frustumCulled], target: f.renderer.getRenderTarget() };
}

test('PERF1 warms late horizon, real variant, hidden mesh, textures and shadow depth; restores state', async t => {
  const module = await api(t); if (!module) return;
  const f = fixture(), before = snapshot(f), target = {};
  const result = await module.warmupScene({ ...f, renderTarget: target, frame: () => Promise.resolve(),
    variants: async () => [f.variant], updateLate: () => f.horizon.update(), render: () => f.renderer.render(f.scene, f.camera) });
  assert.equal(result.reason, 'complete');
  const names = f.calls.filter(c => c.kind === 'compile').flatMap(c => c.names);
  for (const name of ['late-horizon', 'npc-real-variant', 'invisible']) assert.ok(names.includes(name), name);
  assert.ok(f.calls.some(c => c.kind === 'texture' && c.texture === f.variantMaterial.map));
  assert.ok(f.calls.some(c => c.kind === 'depth'));
  assert.ok(new Set(f.calls.filter(c => c.kind === 'render').map(c => c.yaw)).size >= 4);
  assert.ok(f.calls.some(c => c.kind === 'render' && c.shadowWidth > 150));
  assert.equal(f.variant.parent, null, 'representative is not visible after warm-up');
  assert.deepEqual(snapshot(f), before);
  assert.ok(result.retained.has(f.variantMaterial));
  const actorMaterial = f.variantMaterial.clone(); f.acquire(actorMaterial); actorMaterial.dispose();
  assert.equal(f.releases.get('npc-variant') || 0, 0, 'disposing the last real actor must not release the warmed program');
});

test('PERF1 readiness waits for completion or timeout and timeout restores state', async t => {
  const module = await api(t); if (!module) return;
  const f = fixture({ pendingCompile: true }), before = snapshot(f); let ready = false;
  const promise = module.warmupScene({ ...f, timeoutMs: 25, frame: () => Promise.resolve(), variants: async () => [f.variant], render: () => f.renderer.render(f.scene, f.camera) }).then(r => { ready = true; return r; });
  await new Promise(resolve => setTimeout(resolve, 5)); assert.equal(ready, false);
  const result = await promise; assert.equal(result.reason, 'timeout'); assert.equal(ready, true);
  assert.deepEqual(snapshot(f), before); assert.equal(f.variant.parent, null);
});

test('PERF1 landmark fade and original programs survive source material disposal', async t => {
  const module = await api(t); if (!module) return;
  const f = fixture(); f.mesh.name = 'lmp_test_wall';
  const result = await module.warmupScene({ ...f, frame: () => Promise.resolve(), variants: async () => [],
    render: () => f.renderer.render(f.scene, f.camera) });
  assert.equal(result.reason, 'complete');
  f.mesh.material.dispose();
  assert.equal(f.releases.get('invisible') || 0, 0);
  assert.ok([...result.retained].some(m => m !== f.mesh.material && m.transparent));
});

test('PERF1 warm-up preserves the caller random stream even on a rejected provider', async t => {
  const module = await api(t); if (!module) return;
  const f = fixture(), random = Math.random; let draws = 0;
  Math.random = () => { draws++; return .42; };
  try {
    const result = await module.warmupScene({ ...f, frame: () => Promise.resolve(), variants: async () => { new THREE.Mesh(); throw Error('provider'); }, render: () => f.renderer.render(f.scene, f.camera) });
    assert.equal(result.reason, 'error'); assert.equal(draws, 0); Math.random(); assert.equal(draws, 1);
  } finally { Math.random = random; }
});
