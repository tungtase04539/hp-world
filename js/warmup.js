import * as THREE from 'three';

const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
const materialsOf = object => Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];

// Warm-only constructors (including Three UUIDs) use a private random stream.
// Restore it before exposing Start, including the driver's timeout path.
export async function warmupScene({ renderer, scene, camera, renderTarget = null,
  horizon, prepare = () => {}, updateLate = () => {}, variants = async () => [],
  render = () => renderer.render(scene, camera), bloomMaterials = [], uploadTextures = null,
  pose = null, timeoutMs = 12000, horizonMs = 4000, uploadBudgetMs = 32,
  frame = nextFrame, now = () => performance.now() } = {}) {
  const began = now(), retained = new Set(), representatives = new Set(), signal = new AbortController();
  const stats = { compileSyncMs: 0, compileCalls: 0, textures: 0, renders: 0, horizonReady: false, stages: {} };
  const random = Math.random; let seed = 0x51f15e, stopped = false, timer;
  const privateRandom = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  Math.random = privateRandom;
  const active = () => !stopped && !signal.signal.aborted;
  const attach = objects => {
    for (const object of objects || []) {
      if (!active()) { object.removeFromParent(); continue; }
      representatives.add(object); scene.add(object); object.updateMatrixWorld(true);
    }
  };
  function landmarkOwners() {
    const owners = [], seen = new Set();
    scene.traverse(object => {
      if (!object.isMesh || !object.name.startsWith('lmp_')) return;
      for (const source of materialsOf(object)) {
        const signature = source.uuid + ':' + Object.keys(object.geometry.attributes).join(',');
        if (seen.has(signature)) continue;
        seen.add(signature);
        // publishLandmark uses transparent material clones, then restores the
        // original. Keep both real layouts alive across that short fade.
        for (const mode of ['original', 'fade', 'lit-fade']) {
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
  async function compile(object, lighting = scene) {
    if (!active()) return;
    object.traverse(o => { for (const material of [...materialsOf(o), o.customDepthMaterial, o.customDistanceMaterial].filter(Boolean)) retained.add(material); });
    if (!renderer.compileAsync) return;
    const start = now();
    const pending = withTarget(() => renderer.compileAsync(object, camera, lighting));
    stats.compileSyncMs += now() - start; stats.compileCalls++;
    await pending;
  }
  function draw({ all = false, yaw = 0 } = {}) {
    if (!active()) return;
    const savedCamera = camera.clone(), savedTarget = renderer.getRenderTarget();
    const savedShadow = { needsUpdate: renderer.shadowMap.needsUpdate, autoUpdate: renderer.shadowMap.autoUpdate };
    const objects = [], shadows = [];
    scene.traverse(o => {
      objects.push([o, o.visible, o.frustumCulled, o.layers.mask]);
      if (all && !o.isLight) { o.visible = true; if (o.isMesh) { o.frustumCulled = false; o.layers.enable(0); } }
      if (o.castShadow && o.shadow?.camera?.isOrthographicCamera) {
        const c = o.shadow.camera;
        shadows.push([c, c.clone()]);
        if (all) { c.left = c.bottom = -6000; c.right = c.top = 6000; c.far = Math.max(c.far, 16000); c.updateProjectionMatrix(); }
      }
    });
    let restorePose;
    try {
      camera.rotation.y += yaw; camera.updateMatrixWorld(true);
      if (all && pose) restorePose = pose();
      scene.updateMatrixWorld(true);
      renderer.shadowMap.needsUpdate = true;
      withTarget(render); stats.renders++;
    } finally {
      restorePose?.();
      for (const [object, visible, frustumCulled, mask] of objects) { object.visible = visible; object.frustumCulled = frustumCulled; object.layers.mask = mask; }
      for (const [shadowCamera, saved] of shadows) shadowCamera.copy(saved);
      camera.copy(savedCamera);
      renderer.setRenderTarget(savedTarget);
      Object.assign(renderer.shadowMap, savedShadow);
    }
  }
  const work = async () => {
    prepare();
    const horizonStart = now();
    const starting = horizon?.start();
    Promise.resolve(starting).catch(error => { stats.horizonError = error.message; });
    const providing = Promise.resolve(variants({ signal: signal.signal })).then(attach);
    providing.catch(() => {});
    while (active() && horizon && !horizon.ready && now() - horizonStart < horizonMs) await frame();
    if (!active()) return;
    stats.horizonReady = !!horizon?.ready;
    updateLate();
    while (active() && horizon?.stats?.().pending && now() - horizonStart < horizonMs) await frame();
    await providing;
    if (!active()) return;
    landmarkOwners();
    stats.stages.contentMs = now() - began;
    const compileStart = now(), compiling = [compile(scene)];
    if (bloomMaterials.some(Boolean)) {
      const quads = new THREE.Scene(), geometry = new THREE.PlaneGeometry(1, 1);
      for (const material of bloomMaterials.filter(Boolean)) quads.add(new THREE.Mesh(geometry, material));
      compiling.push(compile(quads, quads).finally(() => geometry.dispose()));
    }
    const compiled = Promise.all(compiling).then(() => { stats.stages.compileMs = now() - compileStart; });
    compiled.catch(() => {});
    const uploadStart = now();
    const textures = new Set();
    scene.traverse(o => { for (const material of materialsOf(o)) {
      for (const value of [...Object.values(material), ...Object.values(material.uniforms || {}).map(u => u.value)]) {
        if (value?.isTexture && value.image && !value.isRenderTargetTexture) textures.add(value);
      }
    } });
    if (uploadTextures) {
      await uploadTextures([...textures], { signal: signal.signal }); stats.textures = textures.size;
    } else {
      let sliceStart = now();
      for (const texture of textures) {
        if (!active()) return;
        renderer.initTexture(texture); stats.textures++;
        if (now() - sliceStart >= uploadBudgetMs) { await frame(); sliceStart = now(); }
      }
    }
    stats.stages.uploadMs = now() - uploadStart;
    await compiled;
    if (!active()) return;
    const drawStart = now();
    // A real draw initializes uniforms, attributes and shadow-depth programs;
    // KHR completion alone does not initialize any of those first-use paths.
    draw({ all: true });
    for (const object of representatives) { object.removeFromParent(); object.userData.hpWarmReleaseGeometry?.(); }
    for (let direction = 0; direction < 4 && active(); direction++) {
      await frame(); draw({ yaw: direction * Math.PI / 2 });
    }
    // Leave the cached shadow map and postprocess history at the spawn camera.
    draw();
    stats.stages.drawMs = now() - drawStart;
  };
  const deadline = new Promise(resolve => { timer = setTimeout(() => resolve({ reason: 'timeout' }), timeoutMs); });
  try {
    const result = await Promise.race([work().then(() => ({ reason: 'complete' }), error => ({ reason: 'error', error: error.message })), deadline]);
    return { ...result, retained, stats: { ...stats, elapsedMs: now() - began } };
  } finally {
    stopped = true; signal.abort(); clearTimeout(timer);
    for (const object of representatives) object.removeFromParent();
    if (Math.random === privateRandom) Math.random = random;
  }
}
