import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import './net/register.mjs';

const THREE = await import('three');
const root = process.env.NX204_SUBJECT_ROOT
  ? pathToFileURL(process.env.NX204_SUBJECT_ROOT.replace(/\/$/, '') + '/')
  : new URL('../', import.meta.url);
const shadow = await import(new URL('js/gfx/diet/shadow.js', root));
const { applyDiet, dietStats, dietTick } = await import(new URL('js/gfx/diet/index.js', root));
const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js');
let location, hp;
beforeEach(() => {
  location = globalThis.location; hp = globalThis.__hp;
  globalThis.location = { hostname: 'localhost', search: '?qa=1&gfx2=diet' };
  globalThis.__hp = {};
});
afterEach(() => { globalThis.location = location; globalThis.__hp = hp; });

function fixture() {
  const scene = new THREE.Scene(), material = new THREE.MeshLambertMaterial();
  const light = new THREE.DirectionalLight(); light.castShadow = true;
  light.position.set(0, 0, 100);
  Object.assign(light.shadow.camera, { left: -70, right: 70, bottom: -35, top: 35, near: 20, far: 400 });
  light.shadow.camera.updateProjectionMatrix();
  scene.add(light, light.target);
  for (const o of [light, light.target]) { o.updateMatrix(); o.matrixAutoUpdate = false; }
  const add = (name, x, y = 0, z = 0, geometry = new THREE.BoxGeometry(.2, .2, .2)) => {
    const o = new THREE.Mesh(geometry, material); o.name = name; o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true; scene.add(o); return o;
  };
  const far = add('small_far', 71), near = add('small_near', 69);
  const edge = add('small_edge', 70.1), vertical = add('small_vertical', 0, 36);
  const upstream = add('small_upstream', 0, 0, 1000);
  const large = add('large_far', 90, 0, 0, new THREE.BoxGeometry(2, 2, 2));
  scene.updateMatrixWorld(true);
  const ctx = { scene, THREE, mergeGeometries, TIER: 1, T: 220, LITE: true, farHideList: [], shadowOn: true };
  return { scene, light, add, far, near, edge, vertical, upstream, large, ctx };
}
function cull(ctx) {
  assert.equal(typeof shadow.casterCull, 'function', 'NX204 casterCull export must exist');
  return shadow.casterCull(ctx);
}

test('T1 culls only small casters wholly outside the directional core; receivers survive', () => {
  const f = fixture(), receivers = [];
  f.scene.traverse(o => receivers.push([o, o.receiveShadow]));
  const result = cull(f.ctx);
  assert.equal(result.on, true); assert.equal(result.casters, 2); assert.equal(result.triangles, 24);
  assert.equal(f.far.castShadow, false); assert.equal(f.vertical.castShadow, false);
  for (const o of [f.near, f.edge, f.upstream, f.large]) assert.equal(o.castShadow, true, o.name);
  for (const [o, receive] of receivers) assert.equal(o.receiveShadow, receive);
  assert.ok(Number.isFinite(result.buildMs) && result.buildMs >= 0);
  assert.deepEqual(cull(f.ctx), result, 'a second call preserves both the flags and original build statistics');
});

test('core uses the light world transform and its asymmetric orthographic bounds', () => {
  const f = fixture();
  f.light.position.set(100, 0, 0); f.light.target.position.set(0, 0, 0);
  for (const o of [f.light, f.light.target]) o.updateMatrix();
  Object.assign(f.light.shadow.camera, { left: -20, right: 10, top: 15, bottom: -30 });
  const keep = f.add('transformed_near', 0, 0, -9), remove = f.add('transformed_far', 0, 0, -11);
  f.scene.updateMatrixWorld(true); cull(f.ctx);
  assert.equal(keep.castShadow, true); assert.equal(remove.castShadow, false);
});

test('camera zoom changes the core without introducing a distance constant', () => {
  const f = fixture(); f.light.shadow.camera.zoom = .5;
  f.light.shadow.camera.updateProjectionMatrix();
  const remove = f.add('beyond_zoomed_core', 141);
  cull(f.ctx); assert.equal(f.far.castShadow, true); assert.equal(remove.castShadow, false);
});

test('world radius includes scale and off-center geometry, with the existing strict .5 threshold', () => {
  const f = fixture();
  const scaled = f.add('scaled_far', 80); scaled.scale.set(4, 1, 1);
  const offset = f.add('offset_near', 80, 0, 0, new THREE.BoxGeometry(.2, .2, .2).translate(-20, 0, 0));
  const threshold = f.add('threshold_far', 80, 0, 0, new THREE.SphereGeometry(.5));
  threshold.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), .5);
  f.scene.updateMatrixWorld(true); cull(f.ctx);
  for (const o of [scaled, offset, threshold]) assert.equal(o.castShadow, true, o.name);
});

test('a rotated child of a nonuniform parent cannot underestimate the world radius', () => {
  const f = fixture(), parent = new THREE.Group(); parent.scale.set(2, 1, 1); parent.position.x = 90;
  const o = f.add('sheared_caster', 0, 0, 0, new THREE.SphereGeometry(.26));
  o.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), .26);
  o.rotation.z = Math.PI / 4; parent.add(o); f.scene.add(parent); f.scene.updateMatrixWorld(true);
  assert.ok(o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() < .5, 'column lengths alone underestimate this transformed sphere');
  cull(f.ctx); assert.equal(o.castShadow, true, 'the true world radius is .52 m');
});

test('legacy exclusions, including ancestry, survive the new rule', () => {
  const f = fixture(), excluded = [];
  for (const name of ['ground_patch', 'water', 'gfx_prop', 'act3d_table', 'hobby_tool', 'chess_piece', 'fish_pole', 'kite_pole', 'life_prop']) excluded.push(f.add(name, 90));
  for (const key of ['dyn', 'gfx2', 'gfxSys']) {
    const group = new THREE.Group(); group.userData[key] = true; f.scene.add(group);
    const o = f.add('owned_' + key, 90); group.add(o); excluded.push(o);
  }
  const activity = new THREE.Group(); activity.name = 'hobby_root'; f.scene.add(activity);
  const child = f.add('child', 90); activity.add(child); excluded.push(child);
  const transparent = f.add('transparent', 90); transparent.material = new THREE.MeshBasicMaterial({ transparent: true }); excluded.push(transparent);
  const array = f.add('material_array', 90); array.material = [f.far.material, transparent.material]; excluded.push(array);
  const morph = f.add('morph', 90); morph.geometry.morphAttributes.position = [morph.geometry.attributes.position.clone()]; excluded.push(morph);
  const instanced = new THREE.InstancedMesh(f.far.geometry, f.far.material, 1); instanced.castShadow = true; instanced.position.x = 90; f.scene.add(instanced); excluded.push(instanced);
  const skinned = new THREE.SkinnedMesh(f.far.geometry, f.far.material); skinned.castShadow = true; skinned.position.x = 90; f.scene.add(skinned); excluded.push(skinned);
  f.scene.updateMatrixWorld(true); cull(f.ctx);
  for (const o of excluded) assert.equal(o.castShadow, true, o.name);
});

test('missing, moving and unsupported shadow rigs keep all caster flags', () => {
  for (const kind of ['missing', 'moving-light', 'moving-target', 'moving-parent', 'spot', 'invalid']) {
    const f = fixture();
    if (kind === 'missing') f.scene.remove(f.light);
    if (kind === 'moving-light') f.light.matrixAutoUpdate = true;
    if (kind === 'moving-target') f.light.target.matrixAutoUpdate = true;
    if (kind === 'moving-parent') { const p = new THREE.Group(); f.scene.add(p); p.add(f.light); }
    if (kind === 'spot') { const l = new THREE.SpotLight(); l.castShadow = true; f.scene.add(l); }
    if (kind === 'invalid') f.light.shadow.camera.right = NaN;
    const before = f.scene.toJSON(); cull(f.ctx); assert.deepEqual(f.scene.toJSON(), before, kind);
  }
});

test('a caster is retained when it overlaps any shadow-light core', () => {
  const f = fixture(), light = f.light.clone(); light.target = f.light.target.clone();
  light.position.x = 71; light.target.position.x = 71;
  for (const o of [light, light.target]) { o.updateMatrix(); o.matrixAutoUpdate = false; f.scene.add(o); }
  f.scene.updateMatrixWorld(true); cull(f.ctx); assert.equal(f.far.castShadow, true);
});

test('flag off preserves the baseline cast set, serialized scene and complete diet statistics', () => {
  globalThis.location.search = '?qa=1&qaProfile=T2M';
  const f = fixture(), before = f.scene.toJSON(), oldPerformance = globalThis.performance;
  Object.defineProperty(globalThis, 'performance', { configurable: true, value: { now: () => 1000 } });
  try {
    const stats = applyDiet({ ...f.ctx, qaProfile: 'T2M' });
    assert.deepEqual(f.scene.toJSON(), before);
    // Exact pinned-base snapshot with the same fixed clock; no shadowCull field off.
    assert.deepEqual(stats, { on: false, classes: {}, buildMs: 0, freezeMs: 0, sliceMs: 0, maxSliceMs: 0, slices: 0, pending: false, extraGeoBytes: 0, excluded: {}, shadow: { on: false, casters: 0, triangles: 0 }, tick: { n: 0, p95: 0, max: 0 } });
    if (shadow.casterCull) assert.deepEqual(cull(f.ctx), { on: false, casters: 0, triangles: 0, buildMs: 0 });
    assert.deepEqual(f.scene.toJSON(), before);
  } finally { Object.defineProperty(globalThis, 'performance', { configurable: true, value: oldPerformance }); }
});

test('T2M report-only smallCasterRule retains the pinned behavior independently of the diet flag', () => {
  globalThis.location.search = '?qa=1&qaProfile=T2M';
  const f = fixture(), receivers = [f.far.receiveShadow, f.near.receiveShadow];
  assert.deepEqual(shadow.smallCasterRule({ ...f.ctx, qaProfile: 'T2M' }), { on: true, casters: 5, triangles: 60 });
  for (const o of [f.far, f.near, f.edge, f.vertical, f.upstream]) assert.equal(o.castShadow, false);
  assert.equal(f.large.castShadow, true); assert.deepEqual([f.far.receiveShadow, f.near.receiveShadow], receivers);
  assert.deepEqual(shadow.smallCasterRule({ ...f.ctx, qaProfile: 'T2M' }), { on: true, casters: 0, triangles: 0 });
  for (const ctx of [{ qaProfile: 'T1', shadowOn: true }, { qaProfile: 'T2M', shadowOn: false }]) {
    assert.deepEqual(shadow.smallCasterRule({ ...fixture().ctx, ...ctx }), { on: false, casters: 0, triangles: 0 });
  }
});

test('new rule is diet gated on public T1, and explicit T2M only on QA hosts', () => {
  globalThis.location = { hostname: 'example.org', search: '?gfx2=diet' };
  let f = fixture(); assert.equal(cull(f.ctx).casters, 2);
  f = fixture(); assert.equal(cull({ ...f.ctx, TIER: 2, qaProfile: 'T2M' }).on, false);
  globalThis.location.hostname = 'localhost';
  f = fixture(); assert.equal(cull({ ...f.ctx, TIER: 2, qaProfile: 'T2M' }).casters, 2);
  for (const tier of [0, 2, 3]) {
    f = fixture(); assert.equal(cull({ ...f.ctx, TIER: tier }).on, false); assert.equal(f.far.castShadow, true);
  }
});

test('applyDiet culls after deferred class A, preserving pre-flatten ownership and idempotence', () => {
  globalThis.location.search += '&dietOnly=A';
  const f = fixture(), queue = [], owned = f.add('owned_static', 95);
  const group = new THREE.Group(); group.userData.dyn = true; group.add(owned); f.scene.add(group);
  // Exclude ordinary sources from A, then give A two large mergeable meshes.
  for (const o of [f.far, f.near, f.edge, f.vertical, f.upstream, f.large]) o.userData.noMerge = true;
  f.add('merge_one', 20, 0, 0, new THREE.BoxGeometry(2, 2, 2));
  f.add('merge_two', 25, 0, 0, new THREE.BoxGeometry(2, 2, 2));
  f.ctx.scheduleIdle = fn => queue.push(fn);
  const initial = applyDiet(f.ctx);
  assert.equal(initial.pending, true); assert.equal(f.far.castShadow, true);
  owned.updateMatrix(); owned.matrixAutoUpdate = false; f.scene.attach(owned); f.scene.remove(group);
  let slices = 0;
  while (queue.length) { assert.ok(++slices < 1000); queue.shift()({ timeRemaining: () => 0, didTimeout: true }); }
  const final = dietStats();
  assert.ok(final.classes.A.meshesIn >= 2); assert.equal(final.pending, false);
  assert.equal(final.shadowCull.casters, 2); assert.equal(f.far.castShadow, false);
  assert.equal(owned.castShadow, true, 'flattening must not erase the original dynamic owner exclusion');
  assert.deepEqual(applyDiet(f.ctx), final); assert.equal(queue.length, 0);
});

test('applyDiet T1 still reports the cull with renderer shadows off and no per-frame work', () => {
  const f = fixture(), beforeRandom = Math.random;
  const result = applyDiet({ ...f.ctx, shadowOn: false });
  assert.equal(result.shadowCull.on, true); assert.equal(result.shadowCull.casters, 2);
  assert.equal(result.shadowCull.triangles, 24); assert.equal(f.near.receiveShadow, true);
  assert.equal(Math.random, beforeRandom); assert.deepEqual(applyDiet(f.ctx), result);
  f.scene.traverse = () => { throw Error('no traversal is allowed after the build'); };
  dietTick(0, 0, 1000); dietTick(100, 100, 2000);
});

test('browser build waits for the post-freeze sun and landmark completion, once', async () => {
  const oldRAF = globalThis.requestAnimationFrame, oldListener = globalThis.addEventListener;
  const events = [], queue = [], f = fixture(); f.scene.remove(f.light, f.light.target);
  globalThis.requestAnimationFrame = () => {};
  globalThis.addEventListener = (name, fn, options) => events.push({ name, fn, options });
  try {
    f.ctx.scheduleIdle = fn => queue.push(fn);
    assert.equal(applyDiet(f.ctx).pending, true); assert.equal(queue.length, 0);
    assert.equal(events.filter(e => e.name === 'hp3d:world-started' && e.options?.once).length, 1);
    let ready;
    globalThis.__hp.world = { lmProc: { done: new Promise(resolve => { ready = resolve; }) } };
    f.scene.add(f.light, f.light.target);
    for (const e of events) e.fn();
    await Promise.resolve(); assert.equal(queue.length, 0);
    ready(); await Promise.resolve(); await Promise.resolve();
    assert.equal(queue.length, 1); queue.shift()({ timeRemaining: () => 0, didTimeout: true });
    assert.equal(dietStats().pending, false); assert.equal(dietStats().shadowCull.casters, 2);
    assert.deepEqual(applyDiet(f.ctx), dietStats()); assert.equal(queue.length, 0);
  } finally {
    if (oldRAF === undefined) delete globalThis.requestAnimationFrame; else globalThis.requestAnimationFrame = oldRAF;
    if (oldListener === undefined) delete globalThis.addEventListener; else globalThis.addEventListener = oldListener;
  }
});
