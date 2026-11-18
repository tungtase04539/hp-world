// Hotfix điện thoại 18/11 (nhóm C): js/gfx/gpu_evict.js — TIER ≤ 1 trả VRAM của tài nguyên xa + lâu không vẽ;
// TIER 2/3 không tạo evictor (PC giữ nguyên từng byte hành vi).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../lib/three.module.js';
import { createGpuEvictor, gpuEvictEnabled, geometryEvictable, textureEvictable, GPU_EVICT_CFG } from '../js/gfx/gpu_evict.js';

// Mimic WebGLRenderer bookkeeping: an uploaded geometry/texture carries exactly the renderer's named dispose listener.
function upload(resource, log) {
  const name = resource.isTexture ? 'onTextureDispose' : 'onGeometryDispose';
  const fn = { [name](e) { e.target.removeEventListener('dispose', fn); log.push(e.target); } }[name];
  resource.addEventListener('dispose', fn);
  return resource;
}
function box(x, log, { tex = true } = {}) {
  const g = upload(new THREE.BoxGeometry(4, 4, 4), log);
  const mat = new THREE.MeshBasicMaterial();
  if (tex) mat.map = upload(new THREE.DataTexture(new Uint8Array(16), 2, 2), log);
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, 0, 0); m.updateMatrixWorld(true);
  return m;
}
function rig(tier, cfg = {}) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  let t = 0;
  const ev = createGpuEvictor({ scene, camera, tier, now: () => t, cfg: { ...GPU_EVICT_CFG, ...cfg } });
  return { scene, camera, ev, at: (v) => { t = v; } };
}

test('TIER 2/3: no evictor, scene objects and resources untouched (PC unchanged)', () => {
  for (const tier of [2, 3]) {
    assert.equal(gpuEvictEnabled(tier), false);
    const log = [];
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
    const far = box(5000, log); scene.add(far);
    const before = far.onAfterRender;
    assert.equal(createGpuEvictor({ scene, camera, tier, now: () => 1e9 }), null);
    assert.equal(far.onAfterRender, before);
    assert.equal(Object.getOwnPropertySymbols(far).length, 0);
    assert.deepEqual(log, []);
  }
  for (const tier of [0, 1]) assert.equal(gpuEvictEnabled(tier), true);
  assert.equal(GPU_EVICT_CFG.maxTier, 1);
});

test('main.js: evictor only created through createGpuEvictor(TIER) and used null-guarded', () => {
  const src = fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const uses = src.split('\n').filter((l) => /_gpuEvict|gpu_evict|GpuEvictor/.test(l) && !/^\s*\/\//.test(l));
  assert.deepEqual(uses.map((l) => l.trim()), [
    "import { v2Requested } from './v2/flag.js'; import { createGpuEvictor } from './gfx/gpu_evict.js';   // 1 dòng: tests/gfx_patch_audit ghim số dòng main.js",
    "const _gpuEvict = createGpuEvictor({ scene, camera, tier: TIER, paused: () => !!(window.__hp && window.__hp._aerialCam) });",
    '_gpuEvict?.tick();',
    '...(_gpuEvict ? { gpuEvict: _gpuEvict } : {}),   // chỉ TIER ≤ 1 (hotfix điện thoại 18/11): stats()/scan()',
  ]);
});

test('TIER 1: far + idle geometry/texture freed; near, recently drawn and unidle kept', () => {
  const log = [];
  const { scene, ev, at } = rig(1);
  const near = box(50, log), far = box(2000, log), drawn = box(2500, log);
  scene.add(near, far, drawn);
  at(0); ev.scan();                         // first sight stamps every object
  at(GPU_EVICT_CFG.idleMs - 1); ev.scan();
  assert.deepEqual(log, [], 'nothing before idleMs');
  drawn.onAfterRender();                    // renderer drew it at t = idle - 1
  at(GPU_EVICT_CFG.idleMs + 10); ev.scan();
  assert.ok(log.includes(far.geometry) && log.includes(far.material.map), 'far idle freed');
  assert.ok(!log.includes(near.geometry) && !log.includes(near.material.map), 'near kept');
  assert.ok(!log.includes(drawn.geometry), 'recently drawn kept');
  const s = ev.stats();
  assert.equal(s.geometries, 1); assert.equal(s.textures, 1);
  // CPU data intact: three can re-upload when the player comes back.
  assert.ok(far.geometry.attributes.position.array.length > 0);
  assert.ok(far.material.map.image.data.length > 0);
  // Not uploaded again → no listener → not freed twice.
  at(GPU_EVICT_CFG.idleMs * 3); ev.scan();
  assert.equal(log.filter((x) => x === far.geometry).length, 1);
});

test('TIER 1: tick() scans only every scanMs and not while paused', () => {
  const log = [];
  let paused = true, t = 0;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const ev = createGpuEvictor({ scene, camera, tier: 1, now: () => t, paused: () => paused });
  scene.add(box(3000, log));
  t = GPU_EVICT_CFG.scanMs; assert.equal(ev.tick(), false);
  paused = false; assert.equal(ev.tick(), true);
  t += 1; assert.equal(ev.tick(), false);
});

test('TIER 1: unsafe resources are never freed', () => {
  const log = [];
  const { scene, ev, at } = rig(0);
  // shared attribute between a far and a near geometry
  const shared = new THREE.BufferAttribute(new Float32Array(9), 3);
  const gA = upload(new THREE.BufferGeometry(), log); gA.setAttribute('position', shared);
  const gB = upload(new THREE.BufferGeometry(), log); gB.setAttribute('position', shared);
  const sharedFar = new THREE.Mesh(gA, new THREE.MeshBasicMaterial()); sharedFar.position.x = 3000;
  const sharedNear = new THREE.Mesh(gB, new THREE.MeshBasicMaterial());
  // game cleanup listener on dispose (vehicle kits…)
  const owned = box(3000, log, { tex: false }); owned.geometry.addEventListener('dispose', () => log.push('app'));
  // CPU array released after upload (citygen fab_*)
  const released = box(3000, log, { tex: false }); released.geometry.attributes.position.array = null;
  const freeing = box(3000, log, { tex: false }); freeing.geometry.attributes.normal.onUpload(function freeArr() { this.array = null; });
  const dynamic = box(3000, log, { tex: false }); dynamic.geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
  // custom onAfterRender cannot be stamped → pinned
  const custom = box(3000, log); custom.onAfterRender = () => {};
  // never uploaded (no renderer listener)
  const fresh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); fresh.position.x = 3000;
  // texture freeing its data after upload / closed bitmap
  const onUpd = box(3000, log); onUpd.material.map.onUpdate = () => {};
  const closed = box(3000, log); closed.material.map = upload(new THREE.Texture({ width: 0, height: 0 }), log);
  for (const o of [sharedFar, sharedNear, owned, released, freeing, dynamic, custom, fresh, onUpd, closed]) { o.updateMatrixWorld(true); scene.add(o); }
  at(0); ev.scan(); at(GPU_EVICT_CFG.idleMs * 2); ev.scan();
  const freed = new Set(log);
  for (const g of [gA, gB, owned.geometry, released.geometry, freeing.geometry, dynamic.geometry, custom.geometry, fresh.geometry])
    assert.ok(!freed.has(g), 'geometry must stay');
  for (const t of [custom.material.map, onUpd.material.map, closed.material.map]) assert.ok(!freed.has(t), 'texture must stay');
  assert.ok(!freed.has('app'));
  assert.ok(freed.has(onUpd.geometry), 'its geometry alone is safe');
});

test('textureEvictable / geometryEvictable classify formats', () => {
  const log = [];
  assert.equal(textureEvictable(upload(new THREE.DataTexture(null, 2, 2), log)), false);
  const rt = new THREE.WebGLRenderTarget(4, 4); upload(rt.texture, log);
  assert.equal(textureEvictable(rt.texture), false);
  const ct = upload(new THREE.CompressedTexture([{ data: new Uint8Array(8), width: 4, height: 4 }], 4, 4), log);
  assert.equal(textureEvictable(ct), true);
  const ctGone = upload(new THREE.CompressedTexture([{ data: null, width: 4, height: 4 }], 4, 4), log);
  assert.equal(textureEvictable(ctGone), false);
  assert.equal(textureEvictable(upload(new THREE.Texture({ width: 8, height: 8 }), log)), true);
  assert.equal(textureEvictable(new THREE.Texture({ width: 8, height: 8 })), false, 'never uploaded');
  const morph = upload(new THREE.BoxGeometry(), log); morph.morphAttributes.position = [morph.attributes.position.clone()];
  assert.equal(geometryEvictable(morph), false);
  assert.equal(geometryEvictable(upload(new THREE.BoxGeometry(), log)), true);
});

test('InstancedMesh: static far instances freed, dynamic (traffic) kept', () => {
  const log = [];
  const { scene, ev, at } = rig(1);
  const mk = (usage) => {
    const m = new THREE.InstancedMesh(upload(new THREE.BoxGeometry(), log), new THREE.MeshBasicMaterial(), 2);
    m.instanceMatrix.setUsage(usage); m.position.x = 4000; m.updateMatrixWorld(true); scene.add(m); return m;
  };
  const st = mk(THREE.StaticDrawUsage), dyn = mk(THREE.DynamicDrawUsage);
  at(0); ev.scan(); at(GPU_EVICT_CFG.idleMs * 2); ev.scan();
  assert.ok(log.includes(st.geometry));
  assert.ok(!log.includes(dyn.geometry));
});
