import * as THREE from 'three';
import { npc5Hash } from '../npc5/assets.js';
import { NPC5_LIMITS, npc5Tier } from '../npc5/lod.js';
import { NPC5_JOINTS } from '../npc5/rig.js';
import { compensateAll, restFromSkeleton, NPCM_CANONICAL } from './retarget.js';

export const NPCM_BODIES_SCHEMA = 'npcm-bodies/1';
const ensure = (value, code) => { if (!value) throw Error(code); };
const abortError = () => new DOMException('NPCM cancelled', 'AbortError');
const aborted = signal => { if (signal?.aborted) throw abortError(); };
const integer = n => Number.isSafeInteger(n) && n >= 0;
const fallback = (reason, error) => error ? { fallback: true, reason, error } : { fallback: true, reason };
const asBytes = bytes => bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
}
function skin(gltf) {
  const meshes = []; gltf?.scene?.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });
  ensure(meshes.length === 1 && meshes[0].skeleton.bones.length === 24
    && NPC5_JOINTS.every(name => meshes[0].skeleton.bones.filter(b => b.name === name).length === 1), 'NPCM_BODY_SKIN');
  return meshes[0];
}
function validateFile(file) {
  ensure(file && typeof file.path === 'string' && file.path.length && integer(file.bytes) && file.bytes > 0
    && /^[a-f0-9]{64}$/.test(file.sha256), 'NPCM_FILE_DESCRIPTOR');
}
function textureBytes(file) {
  ensure(Array.isArray(file.textures), 'NPCM_TEXTURE_DESCRIPTOR');
  return file.textures.reduce((n, t) => {
    ensure(integer(t.gpuBytes) && integer(t.w) && t.w > 0 && integer(t.h) && t.h > 0, 'NPCM_TEXTURE_DESCRIPTOR');
    ensure(Number.isSafeInteger(n + t.gpuBytes), 'NPCM_TEXTURE_DESCRIPTOR'); return n + t.gpuBytes;
  }, 0);
}

/** gltfpack folds each LOD's position quantization into every inverse bind.
 * Bake that common coordinate transform into float positions, leaving strict
 * npc5 compatibility to compare the actual rest skeleton in metre coordinates.
 * A joint-specific bind change is rejected before any normalization.
 */
function normalizeSkin(mesh, disposeOld) {
  mesh.updateWorldMatrix(true, false);
  const bones = mesh.skeleton.bones;
  for (const bone of bones) bone.updateWorldMatrix(true, false);
  const transforms = bones.map((bone, i) => bone.matrixWorld.clone().multiply(mesh.skeleton.boneInverses[i]).multiply(mesh.bindMatrix));
  const into = transforms[0];
  ensure(transforms.every(t => t.elements.every((v, i) => Number.isFinite(v)
    && Math.abs(v - into.elements[i]) <= (i >= 12 && i <= 14 ? 1e-5 : 1e-8))), 'NPCM_INCOMPATIBLE_BIND');
  const identity = new THREE.Matrix4();
  if (into.elements.some((v, i) => Math.abs(v - identity.elements[i]) > 1e-8)) {
    const old = mesh.geometry, geometry = old.clone();
    // Quantized/interleaved integers cannot hold the baked fractional metres.
    const floats = (attribute, size = attribute.itemSize) => {
      const array = new Float32Array(attribute.count * size);
      for (let i = 0; i < attribute.count; i++) for (let c = 0; c < size; c++) array[i * size + c] = attribute.getComponent(i, c);
      return new THREE.BufferAttribute(array, size);
    };
    for (const name of ['position', 'normal', 'tangent']) if (geometry.attributes[name]) geometry.setAttribute(name, floats(geometry.attributes[name]));
    const linear = new THREE.Matrix3().setFromMatrix4(into), normal = new THREE.Matrix3().getNormalMatrix(into);
    for (const [name, attributes] of Object.entries(geometry.morphAttributes)) geometry.morphAttributes[name] = attributes.map(attribute => {
      const result = floats(attribute);
      if (name === 'position') geometry.morphTargetsRelative ? result.applyMatrix3(linear) : result.applyMatrix4(into);
      else if (name === 'normal') result.applyNormalMatrix(normal);
      return result;
    });
    geometry.applyMatrix4(into); mesh.geometry = geometry; disposeOld(old);
  }
  const old = mesh.skeleton;
  mesh.bind(new THREE.Skeleton(bones, bones.map(b => b.matrixWorld.clone().invert())), identity); disposeOld(old);
}

/** Browser decoder keeps embedded hero materials and images. Node callers inject parse. */
async function parseDefault(bytes, context) {
  aborted(context.signal);
  if (context.kind === 'texture') {
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }), { imageOrientation: 'none', premultiplyAlpha: 'none' });
    const texture = new THREE.Texture(bitmap); texture.flipY = false; texture.colorSpace = THREE.SRGBColorSpace; texture.needsUpdate = true;
    return texture;
  }
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js'),
  ]);
  await MeshoptDecoder.ready;
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
}

/** An inert registry. IO, URL policy and class packs belong to its caller.
 * parse(bytes, {kind:'body'|'pack'|'texture', file, row, lod, signal}) returns
 * a GLTF or a Texture. packs[class] is {clips, donor:{rest}} or a verified
 * npcm-clips/1 manifest with path (alternatively {file, manifest}).
 */
export function createNpcmRegistry({ bodies, tier = 0, resolveURL = path => path, fetch: fetcher = globalThis.fetch,
  parse = parseDefault, packs = {} } = {}) {
  npc5Tier(tier); ensure(bodies?.schema === NPCM_BODIES_SCHEMA && Array.isArray(bodies.bodies), 'NPCM_BODIES_SCHEMA');
  ensure(typeof resolveURL === 'function' && typeof fetcher === 'function' && typeof parse === 'function', 'NPCM_INJECT_IO');
  bodies = freeze(structuredClone(bodies));
  const rows = new Map(), aliases = new Map(), errors = new Map();
  for (const row of bodies.bodies) {
    ensure(typeof row.id === 'string' && !rows.has(row.id), 'NPCM_DUPLICATE_ID'); rows.set(row.id, row);
    if (row.canonicalId !== null && row.canonicalId !== undefined) {
      ensure(typeof row.canonicalId === 'string' && !aliases.has(row.canonicalId), 'NPCM_DUPLICATE_ID'); aliases.set(row.canonicalId, row);
    }
  }
  for (const [id, row] of aliases) ensure(!rows.has(id) || rows.get(id) === row, 'NPCM_DUPLICATE_ID');
  const entries = new Map(), bodyScenes = new Map(), sources = new Map(), packCache = new Map(), packObjects = new Set(), controllers = new Set();
  const disposedObjects = new WeakSet();
  let disposed = false, residentBytes = 0, heroBytes = 0, peakBytes = 0, payloadBytes = 0, firstPayload = null, firstBodyId, compensations = 0, compensateMs = 0;
  const lookup = id => rows.get(id) ?? aliases.get(id);
  function resolve(id) {
    const row = lookup(id);
    if (!row) return fallback('NPCM_BODY_UNKNOWN');
    if (row.status !== 'ready') return fallback('NPCM_BODY_PENDING');
    if (disposed || errors.has(row.id)) return fallback('NPCM_BODY_ERROR');
    return row;
  }
  function getRow(id) {
    ensure(!disposed, 'NPCM_DISPOSED'); const row = lookup(id);
    ensure(row, 'NPCM_BODY_UNKNOWN'); ensure(row.status === 'ready', 'NPCM_BODY_PENDING'); return row;
  }
  function disposeObject(object) {
    if (!object || disposedObjects.has(object)) return; disposedObjects.add(object);
    if (object.isTexture && object.image?.close && !disposedObjects.has(object.image)) { disposedObjects.add(object.image); object.image.close(); }
    object.dispose?.();
  }
  function collect(value, into) {
    if (value?.isTexture || value?.isMaterial || value?.isBufferGeometry) into.add(value);
    value?.scene?.traverse(o => {
      if (o.geometry) into.add(o.geometry);
      if (o.skeleton) into.add(o.skeleton);
      for (const material of [o.material].flat().filter(Boolean)) {
        into.add(material); for (const v of Object.values(material)) if (v?.isTexture) into.add(v);
      }
    });
  }
  async function fileBytes(file, signal) {
    validateFile(file); aborted(signal);
    const response = await fetcher(resolveURL(file.path), { signal });
    ensure(response?.ok !== false, 'NPCM_FILE_HTTP');
    const bytes = asBytes(response?.arrayBuffer ? await response.arrayBuffer() : response); aborted(signal);
    payloadBytes += bytes.byteLength;
    ensure(bytes.byteLength === file.bytes, 'NPCM_FILE_BYTES');
    ensure(await npc5Hash(bytes) === file.sha256, 'NPCM_FILE_HASH'); aborted(signal);
    return bytes;
  }
  function free(entry) {
    if (entry.dead) return; entry.dead = true; entry.controller.abort();
    if (entries.get(entry.key) === entry) entries.delete(entry.key);
    residentBytes -= entry.bytes; heroBytes -= entry.hero ? entry.bytes : 0;
    for (const object of entry.objects) disposeObject(object); entry.objects.clear();
  }
  function drop(entry) { if (entry.refs > 0) entry.refs--; if (!entry.refs) free(entry); }
  function wait(promise, signal) {
    if (!signal) return promise;
    aborted(signal);
    return new Promise((resolve, reject) => {
      const cancel = () => reject(abortError()); signal.addEventListener('abort', cancel, { once: true });
      promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', cancel));
    });
  }
  function start(row, lod) {
    ensure(['hero', 'l0', 'l1'].includes(lod), 'NPCM_LOD');
    ensure(lod !== 'hero' || tier > 0, 'NPCM_HERO_BUDGET');
    const level = lod === 'hero' ? ['', 'hero_lite', 'hero_t2', 'hero_t3'][tier] : lod;
    const file = row.files?.[level], tileFile = lod === 'hero' ? null : row.files?.[lod === 'l0' ? 'tile256' : 'tile128'];
    const files = [file, tileFile].filter(Boolean); ensure(file && (lod === 'hero' || tileFile), 'NPCM_FILE_DESCRIPTOR');
    files.forEach(validateFile);
    const bytes = files.reduce((n, f) => n + textureBytes(f), 0), hero = lod === 'hero';
    ensure(!hero || heroBytes + bytes <= NPC5_LIMITS.heroBytes[tier], 'NPCM_HERO_BUDGET');
    ensure(residentBytes + bytes <= NPC5_LIMITS.resident[tier], 'NPCM_TEXTURE_BUDGET');
    const payload = files.reduce((n, f) => n + f.bytes, 0);
    ensure(firstPayload !== null || payload <= NPC5_LIMITS.payload[tier], 'NPCM_PAYLOAD_BUDGET');
    const entry = { key: row.id + ':' + lod, row, lod, level, refs: 0, bytes, hero, objects: new Set(), controller: new AbortController(), dead: false };
    entries.set(entry.key, entry); residentBytes += bytes; heroBytes += hero ? bytes : 0; peakBytes = Math.max(peakBytes, residentBytes);
    const context = { row, lod, signal: entry.controller.signal };
    entry.promise = (async () => {
      try {
        // Verify all files in a request before passing any bytes to a decoder.
        const verified = await Promise.all(files.map(f => fileBytes(f, context.signal)));
        const gltf = await parse(verified[0], { ...context, kind: 'body', file }); collect(gltf, entry.objects);
        aborted(context.signal); const mesh = skin(gltf);
        normalizeSkin(mesh, object => { disposeObject(object); entry.objects.delete(object); }); collect(gltf, entry.objects);
        ensure(Number.isFinite(mesh.geometry.userData.npc5Crown) && mesh.geometry.userData.npc5Crown > 0, 'NPCM_BODY_CROWN');
        let texture = null, material = mesh.material;
        if (tileFile) {
          texture = await parse(verified[1], { ...context, kind: 'texture', file: tileFile }); collect(texture, entry.objects);
          ensure(texture?.isTexture, 'NPCM_TILE_TEXTURE'); texture.flipY = false; texture.colorSpace = THREE.SRGBColorSpace;
          material = new THREE.MeshStandardMaterial({ map: texture, roughness: .8, metalness: 0 }); entry.objects.add(material);
        }
        for (const mat of [material].flat()) { ensure(mat?.isMaterial, 'NPCM_BODY_MATERIAL'); mat.roughness = .8; mat.metalness = 0; }
        aborted(context.signal);
        entry.value = { row, lod, level, gltf, mesh, texture, material, files, bytes, payloadBytes: payload, tris: file.tris };
        if (!bodyScenes.has(row.id)) bodyScenes.set(row.id, gltf.scene);
        if (firstPayload === null) { firstBodyId = row.id; firstPayload = freeze({ bytes: payload, files: files.map(f => f.path), lod, tier }); }
        errors.delete(row.id); return entry.value;
      } catch (error) {
        // A decoder may finish after the last consumer cancelled.
        for (const object of entry.objects) disposeObject(object); entry.objects.clear(); free(entry);
        if (error.name !== 'AbortError' && !disposed) errors.set(row.id, error.message);
        throw error;
      }
    })();
    entry.promise.catch(() => {}); return entry;
  }
  async function acquire(id, lod, { signal } = {}) {
    aborted(signal); const row = getRow(id); let entry;
    try { entry = entries.get(row.id + ':' + lod) ?? start(row, lod); }
    catch (error) { errors.set(row.id, error.message); throw error; }
    entry.refs++;
    try {
      const value = await wait(entry.promise, signal); aborted(signal); ensure(!disposed && !entry.dead, 'NPCM_DISPOSED');
      let released = false;
      return { ...value, release() { if (released) return; released = true; drop(entry); } };
    } catch (error) { drop(entry); throw error; }
  }
  async function loadPack(name) {
    if (packCache.has(name)) return packCache.get(name);
    const promise = (async () => {
      const supplied = packs instanceof Map ? packs.get(name) : packs[name], pack = await (typeof supplied === 'function' ? supplied() : supplied);
      ensure(pack, 'NPCM_PACK_MISSING');
      const manifest = pack.manifest ?? pack, donor = manifest.donor ?? pack.donor;
      let clips = pack.animations ?? pack.clips, file;
      const owned = new Set();
      try {
        if (!Array.isArray(clips) || !clips.every(c => c instanceof THREE.AnimationClip)) {
          ensure(manifest.schema === 'npcm-clips/1', 'NPCM_PACK_SCHEMA');
          file = typeof pack.file === 'object' ? pack.file : { path: pack.path ?? pack.file, bytes: manifest.bytes, sha256: manifest.sha256 };
          validateFile(file);
          if (lookup(firstBodyId)?.clipClass === name && !firstPayload.files.includes(file.path))
            ensure(firstPayload.bytes + file.bytes <= NPC5_LIMITS.payload[tier], 'NPCM_PAYLOAD_BUDGET');
          const controller = new AbortController(); controllers.add(controller);
          try {
            const bytes = await fileBytes(file, controller.signal), gltf = await parse(bytes, { kind: 'pack', file, signal: controller.signal });
            collect(gltf, owned); aborted(controller.signal); ensure(!disposed, 'NPCM_DISPOSED'); clips = gltf.animations;
          } finally { controllers.delete(controller); }
        }
        ensure(donor?.rest && Array.isArray(clips) && new Set(clips.map(c => c.name)).size === clips.length
          && NPCM_CANONICAL.every(n => clips.some(c => c.name === n)), 'NPCM_PACK_CLIPS');
        for (const object of owned) packObjects.add(object); return { clips, donor, file };
      } catch (error) { for (const object of owned) disposeObject(object); throw error; }
    })();
    packCache.set(name, promise);
    try { return await promise; } catch (error) { if (packCache.get(name) === promise) packCache.delete(name); throw error; }
  }
  async function source(id) {
    const row = getRow(id); if (sources.has(row.id)) return sources.get(row.id);
    const promise = (async () => {
      let temporary;
      try {
        if (!bodyScenes.has(row.id)) temporary = await acquire(row.id, 'l1');
        const scene = bodyScenes.get(row.id), pack = await loadPack(row.clipClass); ensure(!disposed, 'NPCM_DISPOSED');
        if (row.id === firstBodyId && pack.file && !firstPayload.files.includes(pack.file.path)) {
          ensure(firstPayload.bytes + pack.file.bytes <= NPC5_LIMITS.payload[tier], 'NPCM_PAYLOAD_BUDGET');
          firstPayload = freeze({ ...firstPayload, bytes: firstPayload.bytes + pack.file.bytes, files: [...firstPayload.files, pack.file.path] });
        }
        const start = performance.now(), animations = compensateAll(pack.clips, pack.donor.rest, restFromSkeleton(skin({ scene }).skeleton));
        compensateMs += performance.now() - start;
        ensure(NPCM_CANONICAL.every(n => animations.some(c => c.name === n)) && animations.every(c => Number.isFinite(c.duration)
          && c.tracks.every(t => [...t.times, ...t.values].every(Number.isFinite))), 'NPCM_CLIPS_NONFINITE');
        compensations++; return { scene, animations };
      } finally { temporary?.release(); }
    })();
    sources.set(row.id, promise);
    try { return await promise; } catch (error) { sources.delete(row.id); if (!disposed && error.name !== 'AbortError') errors.set(row.id, error.message); throw error; }
  }
  function info() {
    return { disposed, tier, refs: [...entries.values()].reduce((n, e) => n + e.refs, 0), bytes: residentBytes, residentBytes,
      heroBytes, peakBytes, payloadBytes, firstPayload, compensations, compensateMs,
      cache: [...entries.values()].map(e => ({ id: e.row.id, lod: e.lod, level: e.level, refs: e.refs, bytes: e.bytes, pending: !e.value })),
      errors: [...errors].map(([id, error]) => ({ id, error })) };
  }
  function dispose() {
    if (disposed) return; disposed = true;
    for (const entry of [...entries.values()]) { entry.refs = 0; free(entry); }
    for (const controller of controllers) controller.abort(); controllers.clear();
    for (const object of packObjects) disposeObject(object); packObjects.clear();
    bodyScenes.clear(); sources.clear(); packCache.clear();
  }
  return Object.freeze({ bodies, tier, resolve, acquire, source, info, dispose });
}
