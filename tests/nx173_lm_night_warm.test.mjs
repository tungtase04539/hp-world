import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as Native from '../lib/three.module.js';
import { createIdleScheduler, hydrateGeometry, publishLandmark } from '../js/lm/idle_build.js';
const { listWarm, warmAll } = await import('../js/gfx/warmup.js');

// No WebGL: the renderer models program keys, including hooks that Three's
// Material.clone deliberately does not copy. Opacity/night are uniform values.
function fixture() {
  const scene = new Native.Scene(), camera = new Native.PerspectiveCamera(60, 1, .1, 100);
  camera.position.z = 5; camera.updateMatrixWorld(true);
  const THREE = { ...Native, MaterialLoader: class {
    parse(json) {
      const material = new Native.MeshLambertMaterial(); material.name = json.name;
      material.onBeforeCompile = function nx173NightPatch(shader) { shader.uniforms.night = { value: 0 }; };
      material.customProgramCacheKey = () => 'nx173|lm-night-v1';
      return material;
    }
  } };
  const packet = { name: 'nx173', materials: [{ id: 0, key: 'kit:stucco', night: true,
    json: { type: 'MeshLambertMaterial', name: 'lm_stucco_night' }, textures: {} }], buffers: [{
    p: new Float32Array([-1,-1,0, 1,-1,0, 0,1,0]), n: new Float32Array([0,0,1, 0,0,1, 0,0,1]),
    c: new Float32Array(9).fill(1), u: new Float32Array([0,0, 1,0, .5,1]),
    i: new Uint16Array([0,1,2]), sphere: [0,0,0,2], material: 0, mk: 'stucco', bk: 'core'
  }] };
  const programs = new Map(), acquired = new WeakMap(), calls = [];
  let target = null;
  const request = object => {
    const material = object.material;
    if (!material) return;
    const key = [material.customProgramCacheKey(), material.onBeforeCompile.name, material.transparent,
      Object.keys(object.geometry.attributes).sort().join(','), object.receiveShadow, target?.name ?? 'screen'].join(':');
    if (!acquired.has(material)) {
      acquired.set(material, new Set());
      material.addEventListener('dispose', () => {
        for (const key of acquired.get(material)) if (programs.get(key).owners.delete(material) && !programs.get(key).owners.size) programs.delete(key);
      });
    }
    if (!programs.has(key)) { programs.set(key, { name: material.name, owners: new Set() }); calls.push({ name: material.name, key }); }
    programs.get(key).owners.add(material); acquired.get(material).add(key);
  };
  const renderer = {
    getRenderTarget: () => target, setRenderTarget: value => { target = value; },
    compileAsync(root) { root.traverse(request); return Promise.resolve(); },
    render(root) { root.traverseVisible(request); }
  };
  const world = { facadeMats: [] }, frames = [], renderTarget = { name: 'sceneRT' };
  const hp = { THREE, scene, camera, renderer, world, post: { scenePass: { sceneRT: renderTarget } } };
  return { THREE, scene, camera, packet, programs, calls, renderer, world, frames, hp, renderTarget };
}

const turn = () => new Promise(resolve => setImmediate(resolve));

test('NX173 default boot awaits the warm registry drain before boot.finish', () => {
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const boot = main.slice(main.indexOf('\nanimate();'), main.indexOf('\n  boot.finish();'));
  assert.match(boot, /_warmup\.then\(async result => \{/);
  assert.match(boot, /if \(_gfx\.core\) await _gfx\.warm\(renderer, camera, scenePass\?\.sceneRT\);\s*else\s*\{/);
  assert.match(boot, /await import\('\.\/gfx\/warmup\.js'\)/);
  assert.match(boot, /await warmAll\(renderer, camera, \{\s*sceneRT: scenePass\?\.sceneRT \?\? null,\s*postRT: composer\?\.writeBuffer \?\? null, lightingScene: scene \}\);/);
  assert.match(boot, /return result;\s*\}\)\.then\(result => \{/);
});

test('NX173 boot drains deferred hydration and its new owners before readiness on both gfx paths', async () => {
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const match = main.match(/\n_warmup\.then\(async result => \{([\s\S]*?)\n  return result;\n\}\)\.then/);
  assert.ok(match, 'boot must await its material drain');
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  const drain = new AsyncFunction('_gfx', 'world', 'renderer', 'camera', 'scenePass', 'composer', 'scene', 'warmAPI', 'result',
    match[1].replaceAll("await import('./gfx/warmup.js')", '({ warmAll: warmAPI })') + '\nreturn result;');
  for (const core of [false, true]) {
    const renderer = {}, camera = {}, scene = {}, scenePass = { sceneRT: {} }, composer = { writeBuffer: {} };
    const events = [], result = {}, owners = [], world = { lmProc: { pending: 1 } };
    let complete, ready = false;
    world.lmProc.done = new Promise(resolve => { complete = () => { owners.push('late _night', 'late fade'); world.lmProc.pending = 0; resolve(); }; });
    world.lmProc.releaseIdle = () => events.push('release-idle');
    const gfx = { core, profile: core ? { id: 'T1' } : null, warm: async (...args) => {
      assert.deepEqual(args, [renderer, camera, scenePass.sceneRT]); events.push('core-warm');
    } };
    const warmAll = async (r, c, options) => {
      assert.equal(r, renderer); assert.equal(c, camera);
      assert.equal(options.sceneRT, scenePass.sceneRT); assert.equal(options.postRT, composer.writeBuffer);
      assert.equal(options.lightingScene, scene); owners.length = 0; events.push('registry-drain');
    };
    const pending = drain(gfx, world, renderer, camera, scenePass, composer, scene, warmAll, result).then(value => { ready = true; return value; });
    await turn();
    assert.equal(ready, false, 'Start must wait for deferred hydration, even after its first registry drain');
    assert.equal(events.filter(e => e === 'release-idle').length, 1);
    assert.equal(events.filter(e => e === 'core-warm').length, core ? 1 : 0, 'the core warmer keeps its existing invocation');
    complete(); assert.equal(await pending, result);
    assert.deepEqual(owners, [], 'owners created by pending hydration must also be drained');
    assert.equal(events.at(-1), 'registry-drain');

    world.lmProc.pending = 1; world.lmProc.done = Promise.resolve(); world.lmProc.error = 'NX173 hydration failed';
    await assert.rejects(drain(gfx, world, renderer, camera, scenePass, composer, scene, warmAll, result), /NX173 hydration failed/);
  }
});

test('NX173 hydrates and warms _night and real fade keys before their first display', async () => {
  const priorHp = globalThis.__hp, priorDocument = globalThis.document;
  const f = fixture(), cache = new Map();
  globalThis.__hp = f.hp;
  globalThis.document = { getElementById: () => ({ classList: { contains: () => true } }) };
  const beforeRegistry = listWarm();
  try {
    const scheduler = createIdleScheduler({ requestIdle: null });
    const meshes = await scheduler.run(hydrateGeometry(f.packet, f.THREE, cache, f.world));
    await warmAll(f.renderer, f.camera, { lightingScene: f.scene, sceneRT: f.renderTarget });
    const original = meshes[0].material;
    assert.equal(f.world.facadeMats[0], original);
    assert.equal(meshes[0].parent, null, 'compile-only owners never publish live geometry');
    const atStart = f.calls.length;
    f.renderer.setRenderTarget(f.renderTarget);
    f.world.facadeMats[0].emissiveIntensity = .95;
    f.renderer.render(meshes[0]);
    publishLandmark(f.scene, meshes, f.world, { late: true, raf: frame => f.frames.push(frame) });
    assert.equal(meshes[0].material.transparent, true, 'the real visible publish path must exercise fading');
    assert.equal(meshes[0].material.depthWrite, original.depthWrite);
    f.renderer.render(f.scene);
    for (let time = 0; f.frames.length; time += 300) f.frames.shift()(time);
    f.renderer.render(f.scene);
    publishLandmark(f.scene, meshes, f.world, { late: true, raf: frame => f.frames.push(frame) });
    f.renderer.render(f.scene);
    for (let time = 0; f.frames.length; time += 300) f.frames.shift()(time);
    const added = f.calls.slice(atStart);
    assert.deepEqual(added, [], 'missing landmark warming: night/fade must request zero new program keys after Start');
    assert.ok(f.calls.some(row => row.name.endsWith('_night')), 'the fixture really requests a night program');
  } finally {
    // Fixture renderers release their own program references at test teardown.
    for (const row of listWarm()) if (!beforeRegistry.some(old => old.id === row.id)) row.material?.dispose();
    globalThis.__hp = priorHp; globalThis.document = priorDocument;
  }
});

test('NX173 late hydration waits for compile completion and restores the live render target while waiting', { timeout: 5000 }, async () => {
  const priorHp = globalThis.__hp;
  const f = fixture(), compile = f.renderer.compileAsync;
  let release, observed, started = false, completed = false;
  const progress = new Promise(resolve => { observed = resolve; });
  const gate = new Promise(resolve => { release = resolve; });
  f.renderer.compileAsync = (root, camera, lighting) => {
    started = true;
    observed();
    assert.equal(lighting, f.scene, 'compile with the live lights, fog and environment');
    assert.equal(f.renderer.getRenderTarget(), f.renderTarget);
    compile(root, camera, lighting);
    return gate;
  };
  globalThis.__hp = f.hp;
  const pending = createIdleScheduler({ requestIdle: null }).run(hydrateGeometry(f.packet, f.THREE, new Map(), f.world))
    .then(meshes => { completed = true; observed(); return meshes; });
  try {
    await progress;
    assert.equal(started, true, 'late hydration must start its own compile path after boot warming');
    assert.equal(completed, false, 'publish cannot receive meshes until asynchronous linking finishes');
    assert.equal(f.renderer.getRenderTarget(), null, 'the live renderer target is restored before awaiting the driver');
    release();
    const meshes = await pending;
    assert.equal(meshes[0].parent, null);
    assert.ok(f.programs.size >= 2, 'night and fade keys both complete before hydration returns');
  } finally { release(); await pending; globalThis.__hp = priorHp; }
});

test('NX173 initial registration warms kit _night parts as well as packet and fade owners before Start', async () => {
  const priorHp = globalThis.__hp, priorWindow = globalThis.window;
  const f = fixture();
  const kit = new Native.Mesh(new Native.BoxGeometry(), new Native.MeshPhongMaterial());
  kit.material.name = 'lm_museum_zinc_night';
  kit.material.customProgramCacheKey = () => 'nx173-kit|lm-night-v1';
  kit.receiveShadow = true; f.scene.add(kit);
  globalThis.window = {};
  globalThis.__hp = { ...f.hp, renderer: undefined };
  try {
    const meshes = await createIdleScheduler({ requestIdle: null }).run(hydrateGeometry(f.packet, f.THREE, new Map(), f.world));
    globalThis.__hp = f.hp;
    await warmAll(f.renderer, f.camera, { lightingScene: f.scene, sceneRT: f.renderTarget });
    const atStart = f.calls.length;
    f.renderer.setRenderTarget(f.renderTarget);
    f.renderer.render(kit); f.renderer.render(meshes[0]);
    assert.deepEqual(f.calls.slice(atStart), [], 'boot warm owners must include kit night parts absent from the hydrated packet');
    assert.ok(f.calls.some(row => row.name === 'lm_museum_zinc_night'));
  } finally { globalThis.__hp = priorHp; globalThis.window = priorWindow; }
});

test('NX173 a rejected link rejects hydration instead of publishing unready geometry', async () => {
  const priorHp = globalThis.__hp, f = fixture();
  f.renderer.compileAsync = () => Promise.reject(new Error('NX173 driver link failed'));
  globalThis.__hp = f.hp;
  try {
    const scheduler = createIdleScheduler({ requestIdle: null });
    await assert.rejects(scheduler.run(hydrateGeometry(f.packet, f.THREE, new Map(), f.world)), /NX173 driver link failed/);
    assert.equal(scheduler.pending, 0);
    assert.equal(f.scene.children.length, 0);
    assert.equal(f.renderer.getRenderTarget(), null);
  } finally { globalThis.__hp = priorHp; }
});

test('NX173 compile-only owners leave the procedural random stream unchanged', async () => {
  const priorHp = globalThis.__hp, random = Math.random;
  async function draws(warm) {
    const f = fixture(); let count = 0;
    globalThis.__hp = warm ? f.hp : undefined;
    Math.random = () => (++count % 31) / 31;
    try {
      await createIdleScheduler({ requestIdle: null }).run(hydrateGeometry(f.packet, f.THREE, new Map(), f.world));
      return count;
    } finally { Math.random = random; }
  }
  try { assert.equal(await draws(true), await draws(false)); }
  finally { globalThis.__hp = priorHp; Math.random = random; }
});
