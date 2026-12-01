import * as THREE from 'three';
import { attachHelmet } from '../helmet.js';
import { npc5Hash } from '../npc5/assets.js';
import { npc5Tier } from '../npc5/lod.js';

const schema = 'npcm-variants/1';
const ensure = (ok, code) => { if (!ok) throw Error(code); };
const actorOwners = new WeakMap(), umbrellaPools = new Map(), canopyMaterials = new Map();
function tokenMap(kit, result = new Map()) {
  for (const [key, value] of Object.entries(kit ?? {})) {
    if (key.startsWith('c-') && /^#[\da-f]{6}$/i.test(Array.isArray(value) ? value[0] : value)) result.set(key, Array.isArray(value) ? value[0] : value);
    else if (value && typeof value === 'object' && !Array.isArray(value)) tokenMap(value, result);
  }
  return result;
}
const bodyRows = bodies => Array.isArray(bodies) ? bodies : bodies?.bodies ?? [];

/** Pending exports have no source pin yet. Once pinned, a correction is mandatory,
 * including bodies.mjs's sourceOverride convention and manifest sourceSha256.
 */
export function validateExtras(variants, bodies, kitTokens = {}) {
  const errors = [], rows = new Map(bodyRows(bodies).map(row => [row.id, row]));
  const tokens = tokenMap(kitTokens), seen = new Set(), ids = new Set();
  const issue = (code, id, detail) => errors.push({ code, id, detail });
  if (variants?.schema !== schema || !Array.isArray(variants?.extras)) issue('NPCM_VARIANTS_SCHEMA', null, schema);
  for (const extra of variants?.extras ?? []) {
    const row = rows.get(extra.base);
    if (!row || row.named !== false) issue('NPCM_EXTRA_NAMED_IDENTITY', extra.id, extra.base);
    if (!extra.id || ids.has(extra.id) || !/^K[1-8]$/.test(extra.zone)) issue('NPCM_EXTRA_DESCRIPTOR', extra.id, extra.zone);
    ids.add(extra.id);
    const key = extra.zone + '/' + extra.base;
    if (seen.has(key)) issue('NPCM_EXTRA_DUP_IN_ZONE', extra.id, key); seen.add(key);
    if (!Number.isFinite(extra.heightScale) || extra.heightScale < .94 || extra.heightScale > 1.06) issue('NPCM_EXTRA_HEIGHT', extra.id, extra.heightScale);
    for (const value of Object.values(extra.tint ?? {})) if (!tokens.has(value)) issue('NPCM_EXTRA_TINT_TOKEN', extra.id, value);
  }
  for (const [id, correction] of Object.entries(variants?.albedoCorrections ?? {})) {
    const row = rows.get(id), pinned = row?.sourceSha256 ?? row?.sourceOverride ?? (row?.status === 'ready' ? row.rigSha256 : null);
    if (!row || pinned !== null && pinned !== correction.outputSha256) issue('NPCM_CORRECTION_PIN', id, pinned);
  }
  return { ok: errors.length === 0, errors };
}

const tintKey = () => 'npcm-tint/1', configuredMasks = new WeakSet();
/** R8 label map: zero is protected, values 1..255 address the region table.
 * The caller owns the material and texture. Empty tint requests do not mutate it.
 * Fixed eight-slot uniforms keep one shader source/key for all masks and colours.
 */
export function npcmTint(material, mask, multipliers = {}) {
  if (!mask?.texture?.isTexture || !Object.keys(multipliers).length) return material;
  const regions = mask.regions ?? [], ids = new Float32Array(8).fill(-1), mul = Array.from({ length: 8 }, () => new THREE.Vector3(1, 1, 1));
  const selected = Object.entries(multipliers);
  ensure(selected.length <= 8, 'NPCM_TINT_REGIONS');
  selected.forEach(([name, rgb], i) => {
    const region = regions.find(row => row.id === name);
    ensure(region && Number.isInteger(region.value) && region.value > 0 && region.value <= 255, 'NPCM_TINT_REGION');
    ensure(Array.isArray(rgb) && rgb.length === 3 && rgb.every(v => Number.isFinite(v) && v >= 0), 'NPCM_TINT_MULTIPLIER');
    ids[i] = region.value; mul[i].fromArray(rgb);
  });
  if (!configuredMasks.has(mask.texture)) {
    mask.texture.flipY = false; mask.texture.colorSpace = THREE.NoColorSpace;
    mask.texture.minFilter = mask.texture.magFilter = THREE.NearestFilter; mask.texture.generateMipmaps = false;
    mask.texture.needsUpdate = true; configuredMasks.add(mask.texture);
  }
  const previous = material.userData.npcmTint;
  const uniforms = { npcmTintMask: { value: mask.texture }, npcmTintIds: { value: ids }, npcmTintMul: { value: mul } };
  if (previous) {
    Object.assign(previous.uniforms.npcmTintMask, uniforms.npcmTintMask);
    Object.assign(previous.uniforms.npcmTintIds, uniforms.npcmTintIds);
    Object.assign(previous.uniforms.npcmTintMul, uniforms.npcmTintMul);
    return material;
  }
  const before = material.onBeforeCompile;
  material.onBeforeCompile = function(shader, renderer) {
    before.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vNpcmTintUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvNpcmTintUv = uv;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vNpcmTintUv;\nuniform sampler2D npcmTintMask;\nuniform float npcmTintIds[8];\nuniform vec3 npcmTintMul[8];')
      .replace('#include <map_fragment>', `#include <map_fragment>
float npcmRegion = floor(texture2D(npcmTintMask, vNpcmTintUv).r * 255.0 + 0.5);
for (int i = 0; i < 8; i++) {
  if (abs(npcmRegion - npcmTintIds[i]) < 0.25) diffuseColor.rgb *= npcmTintMul[i];
}`);
  };
  material.customProgramCacheKey = tintKey;
  material.userData.npcmTint = { uniforms, format: 'R8', program: tintKey() }; material.needsUpdate = true;
  return material;
}

function umbrellaPool(tier) {
  let pool = umbrellaPools.get(tier);
  if (!pool) {
    const points = [], segments = tier >= 2 ? 24 : 8;
    const point = (r, angle) => [Math.sin(angle) * r, .85 - .12 * (r / .5) ** 1.6, Math.cos(angle) * r];
    for (let i = 0; i < segments; i++) for (let ring = 0; ring < 2; ring++) {
      const a = i * Math.PI * 2 / segments, b = (i + 1) * Math.PI * 2 / segments, r = ring * .25, s = r + .25;
      const p = point(r, a), q = point(s, a), t = point(s, b), u = point(r, b);
      points.push(...p, ...q, ...t); if (ring) points.push(...p, ...t, ...u);
    }
    const canopy = new THREE.BufferGeometry(); canopy.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); canopy.computeVertexNormals();
    canopy.userData.panels = 8;
    const shaft = new THREE.CylinderGeometry(.006, .006, .85, tier >= 2 ? 8 : 5).translate(0, .425, 0);
    pool = { canopy, shaft, metal: new THREE.MeshStandardMaterial({ color: '#7C8790', metalness: .3, roughness: .65 }), refs: 0 };
    umbrellaPools.set(tier, pool);
  }
  pool.refs++; return pool;
}
function disposeGraph(object) {
  const resources = new Set(); object?.traverse(o => { if (o.geometry) resources.add(o.geometry);
    for (const material of [o.material].flat().filter(Boolean)) { resources.add(material); for (const value of Object.values(material)) if (value?.isTexture) resources.add(value); } });
  for (const resource of resources) resource.dispose();
}
async function parseRigid(bytes) {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  return new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
}

/** WORK-only gifted hats. An actor is its NPCM4 root (or {root}). */
export function wearGift(actor, gift) {
  const owner = actorOwners.get(actor?.root ?? actor);
  if (!['hat', 'headwear'].includes(gift?.type)) return { applied: false, reason: 'NPCM_WEARGIFT_BAKED' };
  return owner?.wearGift(gift) ?? { applied: false, reason: 'NPCM_WEARGIFT_ACTOR' };
}

/** Dormant NPCM4 extension. No IO until attach. loadPart is a callable read(file,
 * {signal}) with optional .parse(bytes, context), or {read, parse}. Only verified
 * bytes reach parse. Pending NK1h/NK1i descriptors are reported, never thrown.
 * Extras are selected by frame.extra; lookFor(id) supplies the pre-bind look.
 * frame.tintMask is {texture, regions}; L1 atlas masks belong to NPCM6.
 */
export function createNpcmVariants({ tier = 0, bodies, variants, kitTokens, loadPart } = {}) {
  npc5Tier(tier); ensure(variants?.schema === schema, 'NPCM_VARIANTS_SCHEMA');
  variants = structuredClone(variants);
  const tokens = tokenMap(kitTokens), rows = new Map(bodyRows(bodies).map(row => [row.id, row]));
  const extras = new Map((variants.extras ?? []).map(extra => [extra.id, extra]));
  const states = new Map(), lastStates = new WeakMap(), parts = new Map(), colours = new Map();
  const controller = new AbortController(); let disposed = false, pool;
  const descriptors = [...variants.headwear ?? [], ...variants.props ?? []];
  const hex = token => tokens.get(token) ?? (/^#[\da-f]{6}$/i.test(token ?? '') ? token : null);
  function lookFor(id) {
    const extra = extras.get(id), row = rows.get(extra?.base);
    if (!extra || !row || row.named !== false || !Number.isFinite(row.crown) || !Number.isFinite(extra.heightScale) || !(extra.heightScale >= .94 && extra.heightScale <= 1.06)) return null;
    return { ...row, extraId: id, heightM: row.crown * extra.heightScale };
  }
  function track(state, promise) {
    state.pending.add(promise); promise.finally(() => state.pending.delete(promise)); return promise;
  }
  function skip(state, descriptor, reason) { state.skipped.push({ id: descriptor.id, reason }); }
  function sourcePart(descriptor) {
    const file = descriptor.file, key = file.sha256 + '/' + file.path;
    if (!parts.has(key)) parts.set(key, (async () => {
      const read = typeof loadPart === 'function' ? loadPart : loadPart?.read;
      ensure(read, 'NPCM_PART_LOADER_MISSING');
      const input = await read.call(loadPart, file, { signal: controller.signal }), bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
      ensure(bytes.byteLength === file.bytes, 'NPCM_PART_BYTES'); ensure(await npc5Hash(bytes) === file.sha256, 'NPCM_PART_HASH');
      const result = await (loadPart.parse ?? parseRigid)(bytes, { descriptor, signal: controller.signal });
      const scene = result?.scene ?? result; ensure(scene?.isObject3D, 'NPCM_PART_PARSE');
      let skinned = false; scene.traverse(o => { if (o.isSkinnedMesh) skinned = true; }); ensure(!skinned, 'NPCM_PART_RIGID');
      if (disposed) { disposeGraph(scene); throw Error('NPCM_PART_CANCELLED'); }
      return scene;
    })());
    return parts.get(key);
  }
  function visibility(state) {
    const helmet = !!state.helmet?.status().on;
    for (const part of state.mounted) part.object.visible = !(part.descriptor.hideWhenRiding && (part.gift ? state.frame.riding : helmet))
      && !(state.umbrella?.visible && part.descriptor.kind === 'prop' && ['S_RH', 'S_LH'].includes(part.descriptor.socket))
      && !(state.gift && !part.gift && part.descriptor.socket === 'S_HEAD_TOP');
  }
  function mount(state, descriptor, giftColour) {
    if (!descriptor.file) { skip(state, descriptor, descriptor.kind === 'headwear' ? 'NPCM_PART_PENDING_NK1H' : 'NPCM_PART_PENDING_NK1I'); return Promise.resolve(null); }
    const socket = state.ctx.sockets.get(giftColour ? 'S_HEAD_TOP' : descriptor.socket);
    if (!socket) { skip(state, descriptor, 'NPCM_PART_SOCKET'); return Promise.resolve(null); }
    return track(state, (async () => {
      try {
        const source = await sourcePart(descriptor); if (!state.active) return null;
        const object = source.clone(true), owned = [];
        object.name = (giftColour ? 'npcm-gift-' : 'npcm-part-') + descriptor.id;
        if (giftColour) object.traverse(o => { if (!o.material) return;
          const tint = m => { const clone = m.clone(); clone.color?.set(giftColour); owned.push(clone); return clone; };
          o.material = Array.isArray(o.material) ? o.material.map(tint) : tint(o.material);
        });
        if (giftColour) for (const old of state.mounted.filter(p => p.gift)) { old.object.removeFromParent(); old.owned.forEach(m => m.dispose()); }
        if (giftColour) state.mounted = state.mounted.filter(p => !p.gift);
        socket.add(object); state.mounted.push({ descriptor: giftColour ? { ...descriptor, hideWhenRiding: true } : descriptor, object, owned, gift: !!giftColour });
        if (giftColour) state.gift = descriptor.id;
        visibility(state); return object;
      } catch (error) { if (state.active) skip(state, descriptor, error.message === 'ENOENT' || error.code === 'ENOENT' ? 'NPCM_PART_MISSING' : error.message); return null; }
    })());
  }
  function makeUmbrella(state, colour) {
    pool ??= umbrellaPool(tier);
    if (!colours.has(colour)) {
      let shared = canopyMaterials.get(colour);
      if (!shared) { shared = { material: new THREE.MeshStandardMaterial({ color: colour, roughness: .9, side: THREE.DoubleSide }), refs: 0 }; canopyMaterials.set(colour, shared); }
      shared.refs++; colours.set(colour, shared);
    }
    const group = new THREE.Group(); group.name = 'npcm-umbrella'; group.visible = false;
    const canopy = new THREE.Mesh(pool.canopy, colours.get(colour).material); canopy.name = 'npcm-umbrella-canopy';
    group.add(canopy, new THREE.Mesh(pool.shaft, pool.metal)); state.ctx.sockets.get('S_RH')?.add(group); return group;
  }
  function restoreTint(state) {
    for (const [mesh, original] of state.tinted) { mesh.material.dispose(); mesh.material = original; }
    state.tinted.clear();
  }
  function applyExtra(state, frame) {
    const id = Object.hasOwn(frame, 'extra') ? frame.extra : state.ctx.row.extraId, extra = extras.get(id), look = lookFor(id);
    if (state.ctx.row.named !== false) return;
    if (extra?.base !== state.ctx.id || !look) {
      state.extraId = null; state.look = null; state.ctx.rig.clone.scale.copy(state.baseScale); restoreTint(state); return;
    }
    state.extraId = id; state.look = look;
    const factor = look.heightM / (state.ctx.row.crown * state.ctx.rig.info().scale);
    state.ctx.rig.clone.scale.copy(state.baseScale).multiplyScalar(factor);
    if (!['hero', 'l0'].includes(state.ctx.lod) || !frame.tintMask) return;
    const multipliers = {};
    for (const [region, token] of Object.entries(extra.tint ?? {})) {
      const colour = hex(token); if (!colour) continue;
      const target = new THREE.Color(colour), source = new THREE.Color(state.ctx.row.tint?.[region === 'shirt' ? 'top' : 'bottom'] ?? '#ffffff');
      multipliers[region] = [target.r / Math.max(source.r, .001), target.g / Math.max(source.g, .001), target.b / Math.max(source.b, .001)];
    }
    for (const mesh of state.ctx.meshes) {
      if (!state.tinted.has(mesh)) { const original = mesh.material; mesh.material = original.clone(); state.tinted.set(mesh, original); }
      npcmTint(mesh.material, frame.tintMask, multipliers);
    }
  }
  function update(ctx, frame = {}) {
    const state = states.get(ctx); if (!state?.active) return;
    if (frame.state && !Object.hasOwn(frame, 'stateKey')) frame = { ...frame, stateKey: frame.state };
    state.frame = { ...state.frame, ...frame }; frame = state.frame; applyExtra(state, frame);
    state.helmet?.set({ mounted: !!frame.riding, type: frame.vehicle ?? 'scooter', role: frame.role ?? 'driver' });
    const rain = variants.rain?.[ctx.id] ?? 'R', match = /^[UP]:(c-[\w-]+)$/.exec(rain);
    if (match && hex(match[1]) && ctx.sockets.has('S_RH')) state.umbrella ??= makeUmbrella(state, hex(match[1]));
    if (state.umbrella) {
      state.umbrella.visible = !!frame.raining && !frame.riding && !frame.sheltered;
      if (state.umbrella.visible) {
        ctx.root.updateMatrixWorld(true);
        const top = state.headTop.clone(); state.head.localToWorld(top); ctx.root.worldToLocal(top);
        // The .73m rim and raised grip allow for reachable-palm IK and crown bob.
        const right = [top.x + .10, top.y + .22 - .73, top.z + .04];
        ctx.rig.update({ ...frame, dt: 0, hold: { ...frame.hold, right } });
        const socket = state.umbrella.parent;
        state.umbrella.quaternion.copy(socket.getWorldQuaternion(new THREE.Quaternion()).invert());
        state.umbrella.scale.set(1, 1, 1).divide(socket.getWorldScale(new THREE.Vector3()));
        state.umbrella.updateMatrixWorld(true);
      }
    }
    visibility(state);
  }
  function attach(ctx) {
    if (disposed || !['hero', 'l0', 'l1'].includes(ctx.lod)) return;
    const previous = lastStates.get(ctx.root);
    const state = { ctx, active: true, frame: { stateKey: 'WORK', ...previous?.frame }, mounted: [], skipped: [], pending: new Set(), tinted: new Map(), baseScale: ctx.rig.clone.scale.clone(), head: ctx.rig.byName.get('Head') };
    states.set(ctx, state); lastStates.set(ctx.root, state);
    state.helmet = attachHelmet(ctx.root, state.head, { tier, profile: ctx.row.profile, seed: ctx.row.id });
    const top = state.helmet ? state.helmet.fit.center.clone().add(new THREE.Vector3(0, .095, .008)) : new THREE.Vector3(0, ctx.row.crown ?? ctx.row.heightM, 0);
    state.headTop = state.head.worldToLocal(ctx.root.localToWorld(top));
    actorOwners.set(ctx.root, { wearGift(gift) {
      if (state.frame.stateKey !== 'WORK' && state.frame.state !== 'WORK') return { applied: false, reason: 'NPCM_WEARGIFT_WORK_ONLY' };
      const descriptor = typeof gift.descriptor === 'object' ? gift.descriptor : descriptors.find(d => d.id === (gift.descriptor ?? gift.id));
      if (!descriptor || descriptor.kind !== 'headwear' || !descriptor.file) return { applied: false, reason: 'NPCM_WEARGIFT_RIGID_PENDING' };
      const colour = hex(gift.color ?? gift.colour); if (!colour) return { applied: false, reason: 'NPCM_EXTRA_TINT_TOKEN' };
      state.giftSpec = { ...gift };
      return mount(state, descriptor, colour).then(object => object ? { applied: true } : { applied: false, reason: 'NPCM_WEARGIFT_PART_UNAVAILABLE' });
    } });
    for (const descriptor of descriptors) if (!descriptor.bodies || descriptor.bodies.includes(ctx.id)) mount(state, descriptor);
    update(ctx, state.frame);
    if (previous?.giftSpec) {
      const gift = previous.giftSpec;
      const descriptor = typeof gift.descriptor === 'object' ? gift.descriptor : descriptors.find(d => d.id === (gift.descriptor ?? gift.id));
      if (descriptor && hex(gift.color ?? gift.colour)) { state.giftSpec = gift; mount(state, descriptor, hex(gift.color ?? gift.colour)); }
    }
  }
  function detach(ctx) {
    const state = states.get(ctx); if (!state) return; state.active = false;
    state.helmet?.dispose(); state.umbrella?.removeFromParent();
    for (const part of state.mounted) { part.object.removeFromParent(); part.owned.forEach(m => m.dispose()); }
    restoreTint(state);
    ctx.rig.clone.scale.copy(state.baseScale); actorOwners.delete(ctx.root); states.delete(ctx);
  }
  function dispose() {
    if (disposed) return; disposed = true; controller.abort();
    for (const ctx of [...states.keys()]) detach(ctx);
    for (const promise of parts.values()) promise.then(disposeGraph, () => {}); parts.clear();
    for (const [colour, shared] of colours) if (--shared.refs === 0) { shared.material.dispose(); canopyMaterials.delete(colour); }
    colours.clear();
    if (pool && --pool.refs === 0) { pool.canopy.dispose(); pool.shaft.dispose(); pool.metal.dispose(); umbrellaPools.delete(tier); }
  }
  return { attach, update, detach, dispose, lookFor, wearGift,
    async ready(actor) { const state = lastStates.get(actor?.root ?? actor); while (state?.pending.size) await Promise.all([...state.pending]); },
    info(actor) { const state = lastStates.get(actor?.root ?? actor); return state ? { active: state.active, skipped: [...state.skipped], mounted: state.mounted.map(p => p.descriptor.id), look: state.look ?? null, helmet: state.helmet?.status() ?? null } : null; } };
}
