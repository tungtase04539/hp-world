import * as THREE from 'three';
import { cloneN1 } from './n1_character.js';
import { attachHelmet } from './helmet.js';

const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
const materialsOf = object => Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];

// Three constructors use Math.random for UUIDs. Scope the private stream to
// synchronous calls only; never keep the replacement across an await.
export function createWarmRandom(seed = 0x51f15e) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}
export function withWarmRandom(random, fn) {
  const previous = Math.random;
  try { Math.random = random; return fn(); }
  finally { Math.random = previous; }
}

// The real N1 mixer, transition and helmet state are private closures. Do not
// call ride(true/false) on that actor: a visual snapshot cannot restore them.
// A detached skeleton exercises the same mounted shader/geometry layouts while
// the live actor retains every action, material, variant key and userData value.
export function warmPlayerVariant(player, { castShadow = true, mounted = true } = {}) {
  const group = cloneN1(player.group), materials = new Map();
  // Object3D.copy does not carry custom depth/distance materials in r160.
  function copyDepth(source, target) {
    target.customDepthMaterial = source.customDepthMaterial;
    target.customDistanceMaterial = source.customDistanceMaterial;
    source.children.forEach((child, i) => copyDepth(child, target.children[i]));
  }
  copyDepth(player.group, group);
  const oldHelmets = [];
  group.traverse(o => { if (o.name === 'traffic-helmet-socket') oldHelmets.push(o); });
  if (mounted) for (const helmet of oldHelmets) helmet.removeFromParent();
  group.traverse(o => {
    if (!o.isMesh) return;
    const copy = source => {
      if (!materials.has(source)) {
        const material = source.clone();
        material.onBeforeCompile = source.onBeforeCompile;
        material.customProgramCacheKey = source.customProgramCacheKey;
        material.onBeforeRender = source.onBeforeRender;
        materials.set(source, material);
      }
      return materials.get(source);
    };
    o.material = Array.isArray(o.material) ? o.material.map(copy) : copy(o.material);
    if (o.customDepthMaterial) o.customDepthMaterial = copy(o.customDepthMaterial);
    if (o.customDistanceMaterial) o.customDistanceMaterial = copy(o.customDistanceMaterial);
    o.castShadow = castShadow;
    const grip = o.userData.rideGripMorph;
    if (mounted && grip !== undefined && o.morphTargetInfluences) o.morphTargetInfluences[grip] = 1;
  });
  const head = group.getObjectByName('N1_' + player.gender)?.getObjectByName('Head');
  const helmet = mounted && head ? attachHelmet(group, head) : null;
  helmet?.set({ mounted: true, type: 'motorbike', role: 'driver' });
  group.name = 'warm:player';
  let released = false;
  group.userData.hpWarmReleaseGeometry = () => {
    if (released) return;
    released = true;
    helmet?.dispose();
    group.traverse(o => o.skeleton?.dispose());
  };
  return group;
}

export async function warmupScene({ renderer, scene, camera, renderTarget = null,
  horizon, prepare = () => {}, updateLate = () => {}, variants = async () => [],
  render = () => renderer.render(scene, camera), bloomMaterials = [], uploadTextures = null, pumpUploads = null,
  player = null, playerCastShadow = true, timeoutMs = 1500, horizonMs = 1500, uploadBudgetMs = 8, exhaustive = false,
  frame = nextFrame, now = () => performance.now() } = {}) {
  const began = now(), budgetMs = exhaustive ? Infinity : Math.max(0, Math.min(1500, timeoutMs)), deadlineAt = began + budgetMs, retained = new Set(), representatives = new Set(), signal = new AbortController();
  const stats = { compileSyncMs: 0, compileCalls: 0, textures: 0, renders: 0, shadowPasses: 0, shadowCasters: 0, horizonReady: false, stages: {} };
  let stopped = false, timer;
  const random = createWarmRandom(), sync = fn => withWarmRandom(random, fn);
  const active = () => !stopped && !signal.signal.aborted && now() < deadlineAt;
  // Appearance can finish an async replacement during boot. Resolve ancestry
  // when visiting, so even newly attached bones/materials stay actor-owned.
  const isLivePlayerNode = object => {
    if (!player) return false;
    for (let node = object; node; node = node.parent) if (node === player.group) return true;
    return false;
  };
  const attach = objects => {
    for (const object of objects || []) {
      if (!active()) { object.removeFromParent(); object.userData.hpWarmReleaseGeometry?.(); continue; }
      representatives.add(object); scene.add(object); object.updateMatrixWorld(true);
    }
  };
  function landmarkOwners() {
    const owners = [], seen = new Set();
    scene.traverse(object => {
      if (!active() || !object.isMesh || !object.name.startsWith('lmp_')) return;
      for (const source of materialsOf(object)) {
        const signature = source.uuid + ':' + Object.keys(object.geometry.attributes).join(',');
        if (seen.has(signature)) continue;
        seen.add(signature);
        // publishLandmark uses transparent clones only for a late visible
        // publication. Already published landmarks will not fade again.
        // T1's shared alpha patch retains their real original class layouts;
        // the other paths keep the legacy fade representatives as well.
        const modes=scene.userData?.gfx4hSharedWarm ? ['original'] : ['original','fade','lit-fade'];
        for (const mode of modes) {
          const material = source.clone();
          if (mode !== 'fade') {
            material.onBeforeCompile = source.onBeforeCompile;
            material.customProgramCacheKey = source.customProgramCacheKey;
          }
          if (mode !== 'original') { material.transparent = true; material.opacity = 0; }
          const mesh = object.clone(false); mesh.material = material;
          mesh.name = 'warm:' + object.name; mesh.visible = true;
          mesh.matrixAutoUpdate = true; mesh.matrix.copy(object.matrixWorld);
          mesh.matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
          owners.push(mesh);
        }
      }
    });
    attach(owners);
  }
  function withTarget(fn, target = renderTarget) {
    const previous = renderer.getRenderTarget();
    try { renderer.setRenderTarget(target); return fn(); }
    finally { renderer.setRenderTarget(previous); }
  }
  const compiledLayouts = new WeakMap();
  async function compile(object, lighting = scene) {
    if (!active()) return;
    const nodes = [], waiting = [];
    object.traverse(o => {
      if (isLivePlayerNode(o)) return;
      const materials = [...materialsOf(o), o.customDepthMaterial, o.customDistanceMaterial].filter(Boolean);
      for (const material of materials) retained.add(material);
      if (!o.material) return;
      const layout = [o.geometry?.id, Object.keys(o.geometry?.attributes || {}).join(','), ...materials.map(m => m.uuid + ':' + m.version)].join('|');
      const prior = compiledLayouts.get(o);
      if (prior?.layout === layout) { waiting.push(prior.ready); return; }
      let resolve, reject;
      const ready = new Promise((yes, no) => { resolve = yes; reject = no; });
      ready.catch(() => {});
      const entry = { object: o, layout, ready, resolve, reject };
      compiledLayouts.set(o, entry); waiting.push(ready); nodes.push(entry);
    });
    if (!renderer.compileAsync) { for (const entry of nodes) entry.resolve(); return; }
    // r160 compile only needs these two traversal methods. Keep the real
    // object/layout and target scene lights/fog/RT, but yield between small
    // batches instead of entering one uninterruptible city-wide compile.
    let sliceStart = now();
    for (let i = 0; i < nodes.length && active(); i += 8) {
      const batch = nodes.slice(i, i + 8);
      const subset = { traverse: visit => batch.forEach(entry => visit(entry.object)), traverseVisible() {} };
      const start = now();
      const p = sync(() => withTarget(() => renderer.compileAsync(subset, camera, lighting)));
      stats.compileSyncMs += now() - start; stats.compileCalls++;
      Promise.resolve(p).then(() => batch.forEach(entry => entry.resolve()), error => batch.forEach(entry => entry.reject(error)));
      if (i + 8 < nodes.length && now() - sliceStart >= uploadBudgetMs) { await frame(); sliceStart = now(); }
    }
    if (!active()) for (const entry of nodes) entry.resolve();
    await Promise.all(waiting);
  }
  function draw({ all = false, yaw = 0 } = {}) {
    if (!active()) return;
    const savedCamera = camera.clone(), savedTarget = renderer.getRenderTarget();
    const savedShadow = { needsUpdate: renderer.shadowMap.needsUpdate, autoUpdate: renderer.shadowMap.autoUpdate };
    const objects = [], shadows = [], materialVisibility = new Map();
    const playerVisible = player?.group.visible;
    scene.traverse(o => {
      objects.push([o, o.visible, o.frustumCulled, o.layers.mask]);
      if (all) {
        o.visible = true;
        if (o.isMesh || o.isLine || o.isPoints || o.isLight) { o.frustumCulled = false; o.layers.mask |= camera.layers.mask; }
        for (const material of materialsOf(o)) {
          if (!materialVisibility.has(material)) materialVisibility.set(material, material.visible);
          material.visible = true;
        }
      }
      if (o.castShadow && o.shadow?.camera) {
        const shadow = o.shadow, c = shadow.camera;
        shadows.push([shadow, c.clone(), shadow.matrix.clone(), shadow.needsUpdate, shadow.autoUpdate]);
        if (all) {
          shadow.needsUpdate = true;
          if (c.isOrthographicCamera) { c.left = c.bottom = -6000; c.right = c.top = 6000; c.far = Math.max(c.far, 16000); c.updateProjectionMatrix(); }
        }
      }
    });
    try {
      camera.rotation.y += yaw; camera.updateMatrixWorld(true);
      if (player) player.group.visible = false;
      scene.updateMatrixWorld(true);
      renderer.shadowMap.needsUpdate = true;
      // Use the real renderer entry point: shadowMap.render on its own has no
      // currentRenderState in r160. A plain scene render guarantees the depth
      // pass with these all-caster flags before postprocessing restores state.
      withTarget(all ? () => renderer.render(scene, camera) : render); stats.renders++;
      if (all && renderer.shadowMap.enabled) {
        stats.shadowPasses++;
        scene.traverseVisible(o => { if (o.castShadow && o.isMesh) stats.shadowCasters++; });
      }
    } finally {
      for (const [object, visible, frustumCulled, mask] of objects) { object.visible = visible; object.frustumCulled = frustumCulled; object.layers.mask = mask; }
      for (const [material, visible] of materialVisibility) material.visible = visible;
      for (const [shadow, saved, matrix, needsUpdate, autoUpdate] of shadows) {
        shadow.camera.copy(saved); shadow.matrix.copy(matrix);
        shadow.needsUpdate = needsUpdate; shadow.autoUpdate = autoUpdate;
      }
      camera.copy(savedCamera);
      renderer.setRenderTarget(savedTarget);
      Object.assign(renderer.shadowMap, savedShadow);
      if (player) player.group.visible = playerVisible;
    }
  }
  const queuedTextures = new Set();
  async function upload(object) {
    if (!active()) return;
    const textures = new Set();
    object.traverse(o => { if (isLivePlayerNode(o)) return; for (const material of [...materialsOf(o), o.customDepthMaterial, o.customDistanceMaterial].filter(Boolean)) {
      for (const value of [...Object.values(material), ...Object.values(material.uniforms || {}).map(u => u.value)]) {
        if (value?.isTexture && value.image && !value.isRenderTargetTexture && !queuedTextures.has(value)) textures.add(value);
      }
    } });
    for (const texture of textures) queuedTextures.add(texture);
    if (uploadTextures) {
      await uploadTextures([...textures], { signal: signal.signal, deadlineAt });
      if (active()) stats.textures += textures.size;
    } else {
      let sliceStart = now();
      for (const texture of textures) {
        if (!active()) return;
        sync(() => renderer.initTexture(texture)); stats.textures++;
        if (now() - sliceStart >= uploadBudgetMs) { await frame(); sliceStart = now(); }
      }
    }
  }
  const contentJobs = new Set();
  async function warmContent(object = scene) {
    if (!active()) return;
    const job = Promise.all([compile(object), upload(object)]);
    contentJobs.add(job);
    try { await job; }
    finally { contentJobs.delete(job); }
    if (active() && !contentJobs.size) sync(() => draw({ all: true }));
  }
  async function warmHorizon() {
    const start = now();
    Promise.resolve(sync(() => horizon?.start())).catch(error => { stats.horizonError = error.message; });
    if (!horizon) return;
    while (active() && !horizon.ready && (exhaustive || now() - start < horizonMs)) await frame();
    if (!active() || !horizon.ready) return;
    sync(updateLate);
    while (active() && horizon.stats?.().pending && (exhaustive || now() - start < horizonMs)) await frame();
    if (!active()) return;
    stats.horizonReady = true;
    await warmContent();
  }
  async function warmVariants() {
    const objects = await sync(() => variants({ signal: signal.signal, deadlineAt, active, sync }));
    attach(objects);
    if (active() && objects?.length) await warmContent();
  }
  async function warmBloom() {
    if (!active() || !bloomMaterials.some(Boolean)) return;
    const [quads, geometry] = sync(() => [new THREE.Scene(), new THREE.PlaneGeometry(1, 1)]);
    try {
      sync(() => { for (const material of bloomMaterials.filter(Boolean)) quads.add(new THREE.Mesh(geometry, material)); });
      await compile(quads, quads);
    } finally { geometry.dispose(); }
  }
  async function pumpWhilePending() {
    while (active()) {
      if (pumpUploads) sync(() => pumpUploads(Math.min(uploadBudgetMs, deadlineAt - now())));
      await frame();
    }
  }
  const work = async () => {
    if (!active()) return;
    prepare();
    sync(() => {
      if (player) for (const mounted of [false, true]) {
        if (active()) attach([warmPlayerVariant(player, { castShadow: playerCastShadow, mounted })]);
      }
      landmarkOwners();
    });
    // Horizon/NPC delivery, scene compile, texture uploads and bloom are
    // independent. No slow provider may hold up work on already resident data.
    const settled = await Promise.allSettled([warmHorizon(), warmVariants(), warmContent(), warmBloom()]);
    const failed = settled.filter(item => item.status === 'rejected').map(item => item.reason?.message || String(item.reason));
    if (failed.length) stats.providerErrors = failed;
    if (exhaustive && failed.length) throw new Error(failed.join('; '));
    if (!active()) return;
    stats.stages.contentMs = now() - began;
    for (const object of representatives) { object.removeFromParent(); object.userData.hpWarmReleaseGeometry?.(); }
    representatives.clear();
    const drawStart = now();
    for (let direction = 0; direction < 4 && active(); direction++) {
      await frame(); sync(() => draw({ yaw: direction * Math.PI / 2 }));
    }
    sync(() => draw());
    stats.stages.drawMs = now() - drawStart;
  };
  // The parity runner owns a real-clock watchdog outside this page. Exhaustive
  // QA must fail there on a stalled provider, rather than accept a partial cache.
  const deadline = new Promise(resolve => { if (!exhaustive) timer = setTimeout(() => resolve({ reason: 'timeout' }), budgetMs); });
  try {
    const working = work();
    const pumping = pumpUploads ? pumpWhilePending() : new Promise(() => {});
    const result = await Promise.race([working.then(() => ({ reason: active() ? 'complete' : 'timeout' })),
      pumping.then(() => ({ reason: 'timeout' })), deadline]).catch(error => ({ reason: 'error', error: error.message }));
    return { ...result, retained, stats: { ...stats, elapsedMs: now() - began, budgetMs: exhaustive ? null : budgetMs, exhaustive } };
  } finally {
    stopped = true; signal.abort(); clearTimeout(timer);
    for (const object of representatives) { object.removeFromParent(); object.userData.hpWarmReleaseGeometry?.(); }
  }
}
