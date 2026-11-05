import * as THREE from 'three';
const registry = new Map();
/** Factories create registry-owned materials, retained until unregister so compiled
 * programs survive. Geometry/meshes used only for compilation are always released.
 */
export function registerWarm({ id, material, factory, targets = ['post'], profiles } = {}) {
  if (!id || (!material && typeof factory !== 'function') || targets.some(t => !['scene', 'post', 'screen'].includes(t))) throw new TypeError('Invalid warm-up entry');
  if (registry.has(id)) throw new Error(`Warm-up id already registered: ${id}`);
  const entry = { id, material, factory, targets: [...targets], profiles, owned: false };
  registry.set(id, entry);
  return () => { if (registry.get(id) === entry) { registry.delete(id); if (entry.owned) entry.material?.dispose(); } };
}
export function listWarm() { return [...registry.values()].map(({ id, material, targets, profiles }) => ({ id, material, targets: [...targets], profiles })); }
export async function warmAll(renderer, camera, { sceneRT, postRT, profile } = {}) {
  for (const entry of registry.values()) {
    if (entry.profiles && profile && !entry.profiles.includes(typeof profile === 'string' ? profile : profile.id)) continue;
    if (!entry.material) { entry.material = entry.factory(); entry.owned = true; }
    const geometry = new THREE.PlaneGeometry(2, 2), quad = new THREE.Mesh(geometry, entry.material), scene = new THREE.Scene();
    quad.frustumCulled = false; scene.add(quad);
    try {
      for (const uniform of Object.values(entry.material.uniforms || {})) if (uniform.value?.isTexture) renderer.initTexture?.(uniform.value);
      for (const name of entry.targets) {
        const previous = renderer.getRenderTarget(); let compiled;
        try { renderer.setRenderTarget(name === 'scene' ? sceneRT : name === 'post' ? postRT : null); compiled = renderer.compileAsync(scene, camera); }
        finally { renderer.setRenderTarget(previous); }
        await compiled;
      }
    } finally { scene.remove(quad); geometry.dispose(); }
  }
}
export function createWarmupDiagnostics(renderer) {
  const programs = () => (renderer.info.programs || []).map(p => ({ name: p.name || '', cacheKey: p.cacheKey }));
  return {
    snapshot() { const list = programs(); return { programs: list.length, cacheKeys: list.map(p => p.cacheKey), list }; },
    since(snapshot) { const old = new Set(snapshot.cacheKeys); return programs().filter(p => !old.has(p.cacheKey)); },
    list: listWarm,
  };
}
