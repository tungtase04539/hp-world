// Ready, caller-owned XB3 adapter. No renderer, I/O, registry edits or global hooks.
import { Color, Float32BufferAttribute, SRGBColorSpace, FrontSide, DoubleSide } from 'three';

export const PORT_MATERIAL_PORT_VERSION = 1;
const SOURCE_IDS = Object.freeze(['prop.container_paint', 'veh.rubber', 'ground.concrete_yard']);
const thenable = value => value != null && typeof value.then === 'function';
const hex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const paintLinear = value => (Array.isArray(value) ? new Color().setRGB(...value, SRGBColorSpace) : new Color(value)).toArray();
const luminance = rgb => rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
const abortError = () => new DOMException('Port material creation aborted', 'AbortError');
function checkAbort(signal) { if (signal?.aborted) throw abortError(); }
function abortable(promise, signal) {
  if (!signal) return Promise.resolve(promise);
  return new Promise((resolve, reject) => {
    const abort = () => { cleanup(); reject(abortError()); };
    const cleanup = () => signal.removeEventListener('abort', abort);
    signal.addEventListener('abort', abort, { once: true });
    Promise.resolve(promise).then(value => { cleanup(); resolve(value); }, error => { cleanup(); reject(error); });
    if (signal.aborted) abort();
  });
}
function replaceChecked(text, anchor, code) {
  if (!text.includes(anchor)) throw Error('nx03_shader_anchor');
  return text.replace(anchor, code);
}
function assertFixed(material, placement, profile, catalog) {
  if (!material?.isMeshStandardMaterial || thenable(material) || material.userData?.gfx?.poolKey !== placement.poolKey ||
      material.userData.gfx.kind !== placement.kind || placement.kind !== 'opaque') throw TypeError('nx03_pool_program');
  // Validate the documented opaque contract without importing the graphics
  // implementation. The injected library remains the sole material producer.
  const state = { vertexColors: true, side: FrontSide, shadowSide: DoubleSide, flatShading: false, transparent: false,
    alphaTest: ['T0', 'T1'].includes(profile) ? 0 : catalog.render.cutAlphaTest, alphaToCoverage: false,
    premultipliedAlpha: false, fog: true, toneMapped: true, depthWrite: true, polygonOffset: false,
    polygonOffsetFactor: 0, polygonOffsetUnits: 0, forceSinglePass: true };
  if (Object.entries(state).some(([key, value]) => material[key] !== value) || material.map || material.normalMap ||
      material.envMap || material.opacity !== 1 || material.color.getHex() !== 0xffffff || material.roughness !== 1 || material.metalness !== 1 ||
      typeof material.onBeforeCompile !== 'function' || typeof material.customProgramCacheKey !== 'function') throw TypeError('nx03_fixed_state');
}
function validate(mesh, descriptor, profile) {
  if (!mesh?.isMesh || mesh.parent || !mesh.geometry?.isBufferGeometry || mesh.isSkinnedMesh || mesh.isBatchedMesh ||
      mesh.instanceColor || mesh._colorsTexture || Object.values(mesh.geometry.morphAttributes).some(a => a.length)) throw TypeError('nx03_mesh');
  const g = mesh.geometry, count = mesh.isInstancedMesh ? mesh.count : g.attributes.position?.count;
  if (!count || mesh.isInstancedMesh && mesh.instanceMatrix.count !== count || !descriptor || thenable(descriptor) ||
      !Object.isFrozen(descriptor) || descriptor.profile !== profile || !SOURCE_IDS.includes(descriptor.id)) throw TypeError('nx03_descriptor');
  const { token, instances, map, normalMap } = descriptor;
  if (!token || thenable(token) || token.id !== descriptor.id || !Array.isArray(token.roughness) || token.roughness.length !== 2 ||
      token.roughness.some(x => !Number.isFinite(x) || x < 0 || x > 1) || token.roughness[0] > token.roughness[1] ||
      !Number.isFinite(token.metalness) || token.metalness < 0 || token.metalness > 1 ||
      !Number.isFinite(token.normalStrength) || token.normalStrength < 0) throw TypeError('nx03_token');
  for (const texture of [map, normalMap]) if (texture !== null && (!texture?.isTexture || thenable(texture))) throw TypeError('nx03_atlas');
  if (normalMap && !map || descriptor.id !== SOURCE_IDS[0] && (map || normalMap)) throw TypeError('nx03_atlas_owner');
  if (!Array.isArray(instances) || !Object.isFrozen(instances) || instances.length !== count) throw TypeError('nx03_instances');
  for (const row of instances) {
    if (!row || thenable(row) || !Object.isFrozen(row) || !hex(row.paintHex) || !Number.isFinite(row.shelter) || row.shelter < 0 || row.shelter > 1 ||
        !Number.isInteger(row.mode) || row.mode < 0 || row.mode > 4 || !Array.isArray(row.offset) || !Object.isFrozen(row.offset) ||
        row.offset.length !== 2 || row.offset.some(x => !Number.isFinite(x))) throw TypeError('nx03_parameters');
  }
  for (const attribute of Object.values(g.attributes)) if (!Array.from(attribute.array).every(Number.isFinite)) throw TypeError('nx03_attribute');
  if (mesh.isInstancedMesh && !Array.from(mesh.instanceMatrix.array).every(Number.isFinite)) throw TypeError('nx03_transform');
}
function isoClone(source, descriptor, rowToken) {
  const clone = source.clone(), { map, normalMap, token } = descriptor;
  try {
    // Material.copy drops callbacks and serializes userData. Restore the borrowed
    // contract and callbacks explicitly; never edit the source material.
    clone.userData = { ...source.userData, gfx: source.userData.gfx };
    clone.map = map; clone.normalMap = normalMap;
    clone.normalScale.set(token.normalStrength, token.normalStrength);
    clone.onBeforeRender = source.onBeforeRender;
    const srcKey = source.customProgramCacheKey();
    const feature = 'nx03-iso-v1:' + (map ? 'atlas' : 'plain') + (normalMap ? ':normal' : '');
    const uniforms = { nx03PaintBase: { value: paintLinear(rowToken.albedo_srgb.typ) },
      nx03Surface: { value: [(token.roughness[0] + token.roughness[1]) / 2, token.metalness] } };
    clone.onBeforeCompile = (shader, ...args) => {
      source.onBeforeCompile.call(clone, shader, ...args);
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader = replaceChecked(shader.fragmentShader, '#include <common>',
        '#include <common>\nuniform vec3 nx03PaintBase;\nuniform vec2 nx03Surface;');
      const start = shader.fragmentShader.indexOf('vec3 gfxAlbedoLin=gfxColour.rgb;');
      const end = shader.fragmentShader.indexOf('float gfxExposure=');
      if (start < 0 || end <= start || !shader.fragmentShader.slice(start, end).includes('gfxAlbedoLin*=vGfxTint;')) throw Error('nx03_shader_anchor');
      const paint = 'vec3 gfxAlbedoLin=vGfxTint*(vGfx3.w>1.5?vec3(1.0):nx03PaintBase);\n' +
        (map ? 'gfxAlbedoLin*=texture2D(map,vMapUv).rgb;\n' : '');
      shader.fragmentShader = shader.fragmentShader.slice(0, start) + paint + shader.fragmentShader.slice(end);
      shader.fragmentShader = replaceChecked(shader.fragmentShader, 'float roughnessFactor=gfxNumeric.b;', 'float roughnessFactor=nx03Surface.x;');
      shader.fragmentShader = replaceChecked(shader.fragmentShader, 'roughnessFactor=vGfx0.z;', 'roughnessFactor=nx03Surface.x;');
      shader.fragmentShader = replaceChecked(shader.fragmentShader, 'float metalnessFactor=vGfx4.x>0.5?gfxColour.a:vGfx0.w;', 'float metalnessFactor=nx03Surface.y;');
      // Replace the array normal hook rather than stacking two perturbations.
      // Low profiles retain authored geometry normals; high profiles use the
      // original ISO atlas in Three's derivative tangent frame once only.
      const normalStart = shader.fragmentShader.indexOf('#if !defined(GFX_T0) && !defined(GFX_DECAL)\n vec2 gfxSlope=');
      const normalEndAnchor = 'normal=normalize((viewMatrix*vec4(gfxPerturbed,0.0)).xyz);\n#endif';
      const normalEnd = shader.fragmentShader.indexOf(normalEndAnchor, normalStart);
      if (normalStart < 0 || normalEnd < normalStart) throw Error('nx03_shader_anchor');
      shader.fragmentShader = shader.fragmentShader.slice(0, normalStart) +
        (normalMap ? '#include <normal_fragment_maps>' : '// NX03 ISO: authored geometry normals') +
        shader.fragmentShader.slice(normalEnd + normalEndAnchor.length);
    };
    clone.customProgramCacheKey = () => srcKey + '|' + feature;
    return clone;
  } catch (error) { clone.dispose(); throw error; }
}

export async function createPortMaterialPort({ library, profile, materialIds, signal } = {}) {
  if (!library || thenable(library) || library.profile !== profile || !['T0', 'T1', 'T2M', 'T2', 'T3'].includes(profile) ||
      ['place', 'acquire', 'release', 'material', 'prepare', 'setInstance'].some(key => typeof library[key] !== 'function')) throw TypeError('nx03_library');
  if (signal != null && (thenable(signal) || typeof signal.aborted !== 'boolean' || typeof signal.addEventListener !== 'function' ||
      typeof signal.removeEventListener !== 'function')) throw TypeError('nx03_signal');
  checkAbort(signal);
  await abortable(library.ready, signal); checkAbort(signal);
  const catalog = library.catalog, entries = new Map();
  if (catalog?.schema !== 'hp.gfx.materials/1' || !Array.isArray(catalog.materials) || !Array.isArray(catalog.tokens)) throw TypeError('nx03_catalog');
  if (!materialIds || thenable(materialIds) || typeof materialIds !== 'object' || Array.isArray(materialIds) ||
      Object.keys(materialIds).length !== SOURCE_IDS.length) throw TypeError('nx03_material_ids');
  for (const id of SOURCE_IDS) {
    const uid = materialIds[id];
    if (typeof uid !== 'string') throw TypeError('nx03_canonical_id:' + id);
    const row = catalog.materials.find(row => row.uid === uid);
    if (!row || row.renderClass === 'decal' || row.renderClass === 'cut' || row.kind === 'mask' || row.kind === 'card' ||
        id === SOURCE_IDS[0] && !row.tint) throw TypeError('nx03_canonical_row:' + id);
    const token = catalog.tokens.find(token => token.id === row.tok);
    if (!token) throw TypeError('nx03_row_token');
    const place = library.place(uid);
    if (place.kind !== 'opaque') throw TypeError('nx03_pool_program');
    entries.set(id, { row, token, place });
  }
  let lease, pending;
  try {
    checkAbort(signal);
    pending = Promise.resolve(library.acquire([...new Set([...entries.values()].map(e => e.row.uid))]));
    lease = await abortable(pending, signal); checkAbort(signal);
    for (const e of entries.values()) {
      e.place = library.place(e.row.uid);
      if (!Number.isInteger(e.place.layer) || e.place.layer < 0) throw Error('nx03_unacquired_row');
      e.material = library.material(e.place.poolKey, e.place.kind);
      assertFixed(e.material, e.place, profile, library.catalog);
    }
  } catch (error) {
    if (lease) library.release(lease);
    else if (pending) pending.then(value => library.release(value)).catch(() => {});
    throw error;
  }
  const live = new Set(), targets = new WeakSet(), geometries = new WeakSet(), routes = { converted: 0, local: 0 };
  let closing = false, disposed = false, clones = 0, bound = 0, released = 0;
  const finish = () => {
    if (closing && !live.size && !disposed) {
      disposed = true; signal?.removeEventListener('abort', dispose); library.release(lease); lease = null;
    }
  };
  function dispose() { closing = true; finish(); }
  function bind(mesh, descriptor) {
    if (closing || disposed) throw Error('nx03_port_disposed');
    checkAbort(signal); validate(mesh, descriptor, profile);
    if (targets.has(mesh) || geometries.has(mesh.geometry)) throw Error('nx03_mesh_already_bound');
    const e = entries.get(descriptor.id), g = mesh.geometry, originalMaterial = mesh.material;
    const attributes = { ...g.attributes }, prior = Object.fromEntries(['gfxLayer', 'gfxTint', 'gfxAux']
      .filter(key => attributes[key]).map(key => [key, attributes[key].array.slice()]));
    const restore = () => {
      mesh.material = originalMaterial;
      for (const key of Object.keys(g.attributes)) if (!(key in attributes)) g.deleteAttribute(key);
      for (const [key, attribute] of Object.entries(attributes)) g.setAttribute(key, attribute);
      for (const [key, array] of Object.entries(prior)) { attributes[key].array.set(array); attributes[key].needsUpdate = true; }
    };
    let clone, binding;
    try {
      const place = library.place(e.row.uid);
      if (place.poolKey !== e.place.poolKey || place.kind !== e.place.kind || place.layer !== e.place.layer) throw Error('nx03_row_changed');
      assertFixed(e.material, place, profile, library.catalog);
      if (descriptor.id === SOURCE_IDS[0]) clone = isoClone(e.material, descriptor, e.token);
      mesh.material = clone ?? e.material;
      if (thenable(library.prepare(mesh))) throw TypeError('nx03_async_prepare');
      descriptor.instances.forEach((params, index) => {
        if (thenable(library.setInstance(mesh, index, e.row.uid, params))) throw TypeError('nx03_async_set_instance');
      });
      if (!clone) {
        // Vertex colours on the quay already contain paint * AO. Divide out the
        // library's dry base once. Fender vertices contain AO only, so include
        // their instance paint in the residual. Canonical texture variation and
        // XB3 wetness remain live; no borrowed uniform or material is changed.
        const base = paintLinear(e.token.albedo_srgb.typ);
        const dry = p => {
          if (!e.row.tint) return base;
          const paint = paintLinear(p.paintHex), lum = luminance(paint), range = e.token.albedo_lum_linear;
          const clamped = Math.max(range.dark, Math.min(range.light, lum));
          return lum < 1e-10 ? [clamped, clamped, clamped] : paint.map(x => x * clamped / lum);
        };
        const color = g.getAttribute('color'), values = new Float32Array(color.count * 3);
        const first = descriptor.instances[0];
        if (mesh.isInstancedMesh && descriptor.instances.some(p => p.paintHex !== first.paintHex)) throw Error('nx03_unbatchable_paint');
        for (let v = 0; v < color.count; v++) {
          const params = mesh.isInstancedMesh ? first : descriptor.instances[v], rgb = dry(params), paint = paintLinear(params.paintHex);
          for (let c = 0; c < 3; c++) values[v * 3 + c] = color.getComponent(v, c) *
            (mesh.isInstancedMesh ? paint[c] : 1) / Math.max(1e-6, rgb[c]);
        }
        g.setAttribute('color', new Float32BufferAttribute(values, 3));
      }
      binding = Object.freeze({ material: mesh.material, route: 'converted', release() {
        if (!live.delete(binding)) return;
        targets.delete(mesh); geometries.delete(g); routes.converted--; released++;
        try { restore(); if (clone) { clones--; clone.dispose(); } } finally { finish(); }
      } });
      live.add(binding); targets.add(mesh); geometries.add(g); routes.converted++; bound++; if (clone) clones++;
      return binding;
    } catch (error) {
      restore();
      clone?.dispose(); throw error;
    }
  }
  signal?.addEventListener('abort', dispose, { once: true });
  if (signal?.aborted) { dispose(); throw abortError(); }
  return Object.freeze({ version: PORT_MATERIAL_PORT_VERSION, profile, bind, dispose,
    stats: () => Object.freeze({ version: PORT_MATERIAL_PORT_VERSION, profile, bindings: live.size,
      routes: Object.freeze({ ...routes }), clones, bound, released, lease: !!lease, closing, disposed }) });
}
