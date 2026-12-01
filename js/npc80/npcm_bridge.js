import * as THREE from 'three';
import { createNpcmRegistry } from '../npcm/registry.js';
import { createNpcmRenderer } from '../npcm/renderer.js';
import { npcmImpostorFrame, npcmImpostorGeometry, npcmImpostorUniforms } from '../npcm/impostor.js';
import { npcmGeometryBytes, npcmTextureDescriptor } from '../npcm/payload.js';
import { npc5Hash, npc5TextureBytes } from '../npc5/assets.js';
import { NPC5_LIMITS } from '../npc5/lod.js';
import { npc4Budget } from '../npc4_policy.js';
import { makeHumanoid } from '../character.js';

const ensure = (value, reason) => { if (!value) throw Error(reason); };
const phase1 = new Set([1, 2, 5, 8, 9, 12, 14, 22, 37, 44, 46, 51]);
const vertexShader = `
attribute float card;
varying vec2 vUv;
varying float vCard;
void main() {
  vUv = uv; vCard = card;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const fragmentShader = `
uniform sampler2D page;
uniform vec4 uvRect, headRect;
uniform vec3 tintTop, tintBottom, tintSkin;
varying vec2 vUv;
varying float vCard;
void main() {
  vec4 rect = vCard > 0.5 ? headRect : uvRect;
  vec4 sampleValue = texture2D(page, rect.xy + vUv * rect.zw);
  if (sampleValue.a < 0.5) discard;
  vec3 tint = tintTop * sampleValue.r + tintBottom * sampleValue.g
    + tintSkin * max(0.0, 1.0 - sampleValue.r - sampleValue.g);
  float luminance = max(0.015, dot(tint, vec3(0.2126, 0.7152, 0.0722)));
  gl_FragColor = vec4(tint * (sampleValue.b / luminance), sampleValue.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** NPCM6's texture-only GLB stores JPEG RGB and bottom-left RLE coverage.
 * Decode to one RGBA page, without asking GLTFLoader to invent a mesh/material.
 */
async function decodeImpostor(bytes, descriptor) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  ensure(bytes.byteLength >= 28 && view.getUint32(0, true) === 0x46546c67
    && view.getUint32(4, true) === 2 && view.getUint32(8, true) === bytes.byteLength, 'NPCM_IMPOSTOR_HEADER');
  let json, binary;
  for (let at = 12; at < bytes.length;) {
    ensure(at + 8 <= bytes.length, 'NPCM_IMPOSTOR_CHUNK');
    const size = view.getUint32(at, true), type = view.getUint32(at + 4, true); at += 8;
    ensure(size % 4 === 0 && at + size <= bytes.length, 'NPCM_IMPOSTOR_CHUNK');
    if (type === 0x4e4f534a) { ensure(!json, 'NPCM_IMPOSTOR_JSON'); json = JSON.parse(new TextDecoder().decode(bytes.subarray(at, at + size))); }
    else if (type === 0x004e4942) { ensure(!binary, 'NPCM_IMPOSTOR_BIN'); binary = bytes.subarray(at, at + size); }
    else throw Error('NPCM_IMPOSTOR_CHUNK');
    at += size;
  }
  const coverage = json?.extras?.coverage;
  ensure(binary && json?.extras?.schema === 'npcm-texture/1' && json.images?.length === 1
    && json.images[0].mimeType === 'image/jpeg' && !json.images[0].uri && !json.buffers?.some(b => b.uri)
    && coverage?.encoding === 'rle-u8' && coverage.origin === 'bottom-left'
    && coverage.byteLength === descriptor.w * descriptor.h, 'NPCM_IMPOSTOR_SCHEMA');
  const bufferView = index => {
    const d = json.bufferViews?.[index], offset = d?.byteOffset ?? 0;
    ensure(d?.buffer === 0 && Number.isSafeInteger(offset) && offset >= 0 && Number.isSafeInteger(d.byteLength)
      && d.byteLength > 0 && offset + d.byteLength <= binary.length, 'NPCM_IMPOSTOR_VIEW');
    return binary.subarray(offset, offset + d.byteLength);
  };
  const encoded = bufferView(coverage.bufferView), alpha = new Uint8Array(coverage.byteLength);
  ensure(encoded.length % 3 === 0, 'NPCM_IMPOSTOR_COVERAGE');
  let written = 0;
  for (let i = 0; i < encoded.length; i += 3) {
    const count = encoded[i] | encoded[i + 1] << 8;
    ensure(count > 0 && written + count <= alpha.length, 'NPCM_IMPOSTOR_COVERAGE');
    alpha.fill(encoded[i + 2], written, written + count); written += count;
  }
  ensure(written === alpha.length, 'NPCM_IMPOSTOR_COVERAGE');
  const bitmap = await createImageBitmap(new Blob([bufferView(json.images[0].bufferView)], { type: 'image/jpeg' }),
    { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  try {
    ensure(bitmap.width === descriptor.w && bitmap.height === descriptor.h, 'NPCM_IMPOSTOR_DIMENSIONS');
    const canvas = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(bitmap.width, bitmap.height) : document.createElement('canvas');
    canvas.width = bitmap.width; canvas.height = bitmap.height;
    const context = canvas.getContext('2d', { willReadFrequently: true }); ensure(context, 'NPCM_IMPOSTOR_CANVAS');
    context.drawImage(bitmap, 0, 0); const source = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
    const rgba = new Uint8Array(source.length), stride = bitmap.width * 4;
    for (let y = 0; y < bitmap.height; y++) rgba.set(source.subarray((bitmap.height - 1 - y) * stride, (bitmap.height - y) * stride), y * stride);
    for (let i = 0; i < alpha.length; i++) rgba[i * 4 + 3] = alpha[i];
    canvas.width = canvas.height = 1;
    return new THREE.DataTexture(rgba, bitmap.width, bitmap.height);
  } finally { bitmap.close(); }
}

/** Created only by NPC80's opt-in lazy hook. NPCM4 retains LOD/clip/lease policy. */
export function createNpcmBridge({ game, scene, slots, options = {} }) {
  const tier = game.tier ?? 0, abort = new AbortController(), entries = new Map(), byKey = new Map(), byRoot = new Map();
  const fetcher = options.npcmFetch ?? options.fetch ?? globalThis.fetch;
  let assetPath = path => path;
  const resolveURL = options.npcmResolveURL ?? (path => new URL(/^(assets|assets_lite)\//.test(path) ? assetPath(path) : path, new URL('../../', import.meta.url)));
  let status = 'loading', disposed = false, registry, runtime, bodies, assets, page, pageBytes = 0, pageTransfer = 0;
  let epoch = 0, serial = 0, transfer = 0, firstPayloadBytes = 0, initialPayload = true, staging, lastDt = 0, lastTime = 0;
  let geometry;
  const visuals = new Map();
  const location = globalThis.location;
  const qaStage = ['localhost', '127.0.0.1'].includes(location?.hostname)
    && new URLSearchParams(location?.search ?? '').get('qa') === '1';
  const rawRead = async path => {
    const response = await fetcher(resolveURL(path), { signal: abort.signal });
    ensure(response?.ok, 'NPCM_CONTENT_HTTP'); return response.json();
  };
  // Count the complete initial transfer, including shared packs and impostors.
  const measuredFetch = async (url, init) => {
    const response = await fetcher(url, init);
    return { ok: response?.ok, arrayBuffer: async () => {
      const value = response?.arrayBuffer ? await response.arrayBuffer() : response;
      const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
      if (initialPayload) { transfer += bytes.byteLength; ensure(transfer <= NPC5_LIMITS.payload[tier], 'NPCM_PAYLOAD_BUDGET'); }
      return bytes;
    } };
  };
  const restore = entry => {
    entry.slot.rig.mesh.visible = entry.meshVisible;
    if (entry.slot.rig.blob) entry.slot.rig.blob.visible = entry.blobVisible;
  };
  function release(entry) {
    if (entry.handle) { byRoot.delete(entry.handle.root); runtime?.release(entry.key); entry.handle = null; }
    restore(entry);
  }
  function fail(entry, reason) {
    release(entry); entry.reason = reason || 'NPCM_BODY_ERROR';
  }
  function hide(slot) {
    const entry = entries.get(slot); if (!entry) return;
    release(entry); entries.delete(slot); byKey.delete(entry.key);
  }
  function sync(entry) {
    if (disposed || entries.get(entry.slot) !== entry) return;
    const info = entry.handle?.info;
    if (info?.error) { fail(entry, info.error); return; }
    const visible = entry.handle?.root.visible && info?.calls > 0 && entry.slot.rig.group.visible;
    if (visible) {
      entry.slot.rig.mesh.visible = false; if (entry.slot.rig.blob) entry.slot.rig.blob.visible = false;
      entry.reason = null;
    } else restore(entry);
  }
  function updateImpostor(ctx, frame = {}) {
    const visual = visuals.get(ctx), entry = byRoot.get(ctx.root);
    if (!visual || !entry) return;
    const proxy = entry.handle?.info.requested === 'proxy';
    for (const mesh of ctx.meshes) mesh.visible = !proxy;
    ctx.rig.clone.visible = !proxy;
    visual.mesh.visible = proxy;
    if (!proxy) return;
    const position = game.camera?.position ?? game.pState?.pos ?? { x: 0, z: 0 }, state = entry.frame;
    const cameraYaw = Math.atan2(position.x - state.x, position.z - state.z), npcYaw = state.yaw ?? 0;
    const selection = npcmImpostorFrame(cameraYaw, npcYaw, frame.time ?? state.time ?? 0);
    const uniforms = visual.mesh.material.uniforms;
    uniforms.direction.value = selection.dir; uniforms.frame.value = selection.frame;
    uniforms.helmet.value = !!frame.riding;
    uniforms.uvRect.value.copy(uniforms.bodyRects.value[selection.frame * 8 + selection.dir]);
    uniforms.headRect.value.copy((uniforms.helmet.value ? uniforms.headHelmetRects : uniforms.headNoneRects).value[selection.dir]);
    visual.mesh.rotation.y = cameraYaw - npcYaw;
  }
  const impostor = {
    attach(ctx) {
      const entry = assets.bodies?.[ctx.id] ?? assets.bodies?.[ctx.row.canonicalId];
      ensure(entry, 'NPCM_IMPOSTOR_BODY');
      const uniforms = npcmImpostorUniforms(page, { ...entry, tier });
      const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geometry ??= npcmImpostorGeometry(), material);
      mesh.name = 'npcm-impostor-' + ctx.id; mesh.frustumCulled = false;
      mesh.scale.setScalar(ctx.row.heightM / 1.08); ctx.root.add(mesh);
      visuals.set(ctx, { mesh }); updateImpostor(ctx);
    },
    update: updateImpostor,
    detach(ctx) {
      const visual = visuals.get(ctx); if (!visual) return;
      visual.mesh.removeFromParent(); visual.mesh.material.dispose(); visuals.delete(ctx);
    },
    dispose() { geometry?.dispose(); geometry = null; },
  };
  function residentBytes() {
    const info = registry?.info(); let bytes = pageBytes + (info?.residentBytes ?? 0);
    for (const cache of info?.cache ?? []) {
      const row = registry.resolve(cache.id);
      if (!row.fallback) bytes += npcmGeometryBytes(row, cache.level);
    }
    return bytes;
  }
  function enforceBudget() {
    // Registry reservations are synchronous, so refuse before pending decode can publish.
    const candidates = [...entries.values()].filter(e => e.handle).sort((a, b) => b.frame.distance - a.frame.distance || b.key - a.key);
    for (const entry of candidates) {
      if (residentBytes() <= NPC5_LIMITS.resident[tier]) break;
      fail(entry, 'NPCM_TEXTURE_BUDGET');
    }
  }
  function frame(slot, state, lod, dt, time, { talking = false } = {}) {
    if (disposed) return;
    lastDt = dt; lastTime = time;
    if (staging && !staging.slots.includes(slot)) {
      staging.saved.set(slot, { group: slot.rig.group.visible, sprite: slot.sprite?.visible, board: slot.board?.visible });
      slot.rig.group.visible = false; if (slot.sprite) slot.sprite.visible = false; if (slot.board) slot.board.visible = false;
      hide(slot); return;
    }
    const id = slot.npc80Record?.id ?? slot.data?.id;
    if (entries.get(slot)?.id !== id) hide(slot);
    let entry = entries.get(slot);
    if (!entry) {
      entry = { slot, id, key: ++serial, handle: null, reason: null, meshVisible: slot.rig.mesh.visible,
        blobVisible: slot.rig.blob?.visible, staged: !!staging?.slots.includes(slot) };
      entries.set(slot, entry); byKey.set(entry.key, entry);
    }
    const camera = game.camera?.position ?? game.pState?.pos ?? state;
    entry.epoch = epoch;
    entry.frame = { x: state.x, z: state.z, yaw: state.face ?? 0, time, dt,
      distance: Math.hypot(state.x - camera.x, state.z - camera.z), dialogue: talking, talking,
      stateKey: state.activity ?? 'WORK', clip: state.moving ? 'Walk' : talking ? 'Talk' : 'Idle' };
    if (entry.reason === 'loading' && status === 'ready') entry.reason = null;
    if (status !== 'ready') entry.reason = status;
    else if (entry.staged && staging.fallback) entry.reason = 'staged-fallback';
    else if (!entry.handle && !entry.reason) {
      const resolved = registry.resolve(id);
      if (resolved.fallback) entry.reason = resolved.reason;
      else if (!resolved.named || !phase1.has(resolved.row)) entry.reason = 'NPCM_BODY_UNKNOWN';
      else {
        const handle = runtime.bind(entry.key, id, entry.frame);
        if (handle.fallback) entry.reason = handle.reason;
        else {
          entry.handle = handle; slot.rig.group.add(handle.root); byRoot.set(handle.root, entry);
          void handle.ready.then(result => {
            if (disposed || entries.get(slot) !== entry || entry.handle !== handle) return;
            if (result?.fallback) fail(entry, result.error ?? result.reason);
            else { updateImpostorFor(entry); sync(entry); }
          }).catch(error => { if (!disposed && entries.get(slot) === entry) fail(entry, error.message); });
        }
      }
    }
    sync(entry);
  }
  function updateImpostorFor(entry) {
    for (const ctx of visuals.keys()) if (ctx.root === entry.handle?.root) updateImpostor(ctx, entry.frame);
  }
  function endFrame(activeSlots = slots) {
    if (disposed) return Promise.resolve();
    if (staging) {
      for (const slot of activeSlots) {
        if (!staging.saved.has(slot)) staging.saved.set(slot, { group: slot.rig.group.visible, sprite: slot.sprite?.visible, board: slot.board?.visible });
        slot.rig.group.visible = false; if (slot.sprite) slot.sprite.visible = false; if (slot.board) slot.board.visible = false;
      }
      for (const slot of staging.slots) frame(slot, slot.stageState, slot.stageLod, lastDt, lastTime);
    }
    for (const entry of [...entries.values()]) if (entry.epoch !== epoch || !entry.slot.rig.group.visible) hide(entry.slot);
    epoch++;
    const states = new Map([...entries.values()].filter(e => e.handle).map(e => [e.key, e.frame]));
    const pending = runtime?.update({ actors: states }) ?? Promise.resolve([]);
    enforceBudget();
    for (const entry of entries.values()) sync(entry);
    return pending.then(() => {
      if (disposed) return;
      enforceBudget();
      for (const entry of entries.values()) { updateImpostorFor(entry); sync(entry); }
      if (initialPayload && states.size) { firstPayloadBytes = transfer; initialPayload = false; }
    }).catch(error => {
      for (const entry of entries.values()) if (entry.handle) fail(entry, error.message);
    });
  }
  function instances() {
    const ranked = [...entries.values()].filter(e => e.handle?.root.visible).sort((a, b) => a.frame.distance - b.frame.distance || a.key - b.key);
    return [...entries.values()].map(entry => {
      const info = entry.handle?.info, visible = entry.handle?.root.visible && info?.calls > 0;
      const proxy = visible && info.requested === 'proxy';
      return { id: entry.id, body: info?.id ?? null, slot: entry.key, staged: entry.staged, visible: !!visible,
        distance: entry.frame.distance, heroRank: ranked.includes(entry) ? ranked.indexOf(entry) : null,
        lod: visible ? proxy ? 'proxy' : info.lod : null, clip: info?.clip ?? null,
        calls: visible ? 1 : 0, tris: visible ? proxy ? 4 : info.tris : 0, fallback: visible ? null : entry.reason ?? 'loading' };
    });
  }
  function stats() {
    const fallback = {}, lod = { hero: 0, l0: 0, l1: 0, proxy: 0 }; let bound = 0;
    for (const instance of instances()) {
      if (instance.visible) { bound++; if (instance.lod in lod) lod[instance.lod]++; }
      else fallback[instance.fallback] = (fallback[instance.fallback] ?? 0) + 1;
    }
    return { status, bound, fallback, lod, residentBytes: disposed ? 0 : residentBytes(),
      firstPayloadBytes: firstPayloadBytes || (initialPayload ? transfer : pageTransfer), tier };
  }
  function unstage() {
    if (!staging) return;
    const previous = staging; staging = null;
    for (const slot of previous.slots) {
      hide(slot); slot.rig.group.removeFromParent(); slot.rig.mesh.geometry.dispose(); slot.rig.mesh.skeleton.dispose();
      slot.rig.blob?.geometry.dispose(); slot.rig.blob?.material.dispose();
    }
    for (const [slot, visible] of previous.saved) {
      slot.rig.group.visible = visible.group; if (slot.sprite) slot.sprite.visible = visible.sprite; if (slot.board) slot.board.visible = visible.board;
    }
    previous.saved.clear(); previous.slots.length = 0;
  }
  async function stage(opts = {}) {
    if (!['localhost', '127.0.0.1'].includes(globalThis.location?.hostname)
      || new URLSearchParams(globalThis.location?.search ?? '').get('qa') !== '1') return { ok: false, reason: 'NPCM_STAGE_FORBIDDEN' };
    await ready; if (disposed) return { ok: false, reason: 'NPCM_DISPOSED' };
    const budget = npc4Budget(tier), near = opts.near ?? budget.near, mid = opts.mid ?? budget.mid;
    if (![near, mid].every(n => Number.isSafeInteger(n) && n >= 0) || near > budget.near || mid > budget.mid)
      return { ok: false, reason: 'NPCM_STAGE_BUDGET' };
    const center = opts.center ?? game.pState?.pos ?? { x: 0, z: 0 }, yaw = opts.yaw ?? 0;
    if (![center.x, center.z, center.y ?? 0, yaw].every(Number.isFinite)) return { ok: false, reason: 'NPCM_STAGE_POSITION' };
    unstage(); if (!near && !mid) return { ok: true, staged: 0 };
    const roster = bodies?.bodies?.filter(row => row.named && phase1.has(row.row)).sort((a, b) => a.row - b.row) ?? [];
    if (!roster.length) return { ok: false, reason: 'no-assets' };
    for (const entry of [...entries.values()]) hide(entry.slot);
    staging = { slots: [], saved: new Map(), fallback: opts.fallback === true };
    for (const slot of slots) {
      staging.saved.set(slot, { group: slot.rig.group.visible, sprite: slot.sprite?.visible, board: slot.board?.visible });
      slot.rig.group.visible = false; if (slot.sprite) slot.sprite.visible = false; if (slot.board) slot.board.visible = false;
    }
    for (let i = 0; i < near + mid; i++) {
      const isNear = i < near, index = isNear ? i : i - near, count = isNear ? near : mid;
      const angle = yaw + (index - (count - 1) / 2) / Math.max(1, count) * .4;
      const distance = isNear ? index < NPC5_LIMITS.heroes[tier] ? 6 : [6, 12, 16, 16][tier] : [22, 34, 42, 42][tier];
      const row = roster[i % roster.length], rig = makeHumanoid(), state = {
        x: center.x + Math.sin(angle) * distance, z: center.z + Math.cos(angle) * distance,
        face: angle + Math.PI, moving: false, activity: 'WORK' };
      rig.group.name = 'npcm-stage-' + i; rig.group.position.set(state.x, center.y ?? 0, state.z); rig.group.rotation.y = state.face; scene.add(rig.group);
      staging.slots.push({ rig, npc80Record: { id: row.canonicalId }, stageState: state, stageLod: isNear ? 'near' : 'mid' });
    }
    await endFrame(slots); return { ok: true, staged: near + mid };
  }
  const qa = { stats, instances, ...(qaStage ? { stage } : {}) };
  globalThis.__hp ??= {}; globalThis.__hp.npcm = qa;
  const ready = (async () => {
    try {
      const bodyManifest = await rawRead('content/v2/npcm/bodies.json');
      if (disposed) return; bodies = bodyManifest;
      ensure(bodies?.schema === 'npcm-bodies/1' && Array.isArray(bodies.bodies), 'NPCM_BODIES_SCHEMA');
      // Pending exports cannot bind. Avoid requesting a nonexistent asset manifest
      // (and browser console 404s) until NPCM8 publishes at least one ready body.
      if (!bodies.bodies.some(row => row.status === 'ready')) { status = 'no-assets'; return; }
      const assetManifest = await rawRead('content/v2/npcm/assets.json');
      if (disposed) return; assets = assetManifest;
      ensure(assets?.schema === 'npcm-assets/1' && assets.bodies && assets.packs, 'NPCM_ASSETS_SCHEMA');
      // Reuse the game's lite/pinned-URL policy in the browser. Headless IO
      // fixtures need neither asset workers nor the game's global asset setup.
      if (!options.npcmResolveURL && typeof globalThis.Worker === 'function') assetPath = (await import('../assets.js')).assetURL;
      if (disposed) return;
      const descriptor = assets.impostor?.[tier];
      ensure(descriptor && Number.isSafeInteger(descriptor.bytes) && descriptor.bytes > 0
        && /^[a-f0-9]{64}$/.test(descriptor.sha256), 'NPCM_IMPOSTOR_DESCRIPTOR');
      pageBytes = npc5TextureBytes(npcmTextureDescriptor(descriptor));
      ensure(pageBytes <= NPC5_LIMITS.resident[tier], 'NPCM_TEXTURE_BUDGET');
      const response = await measuredFetch(resolveURL(descriptor.path), { signal: abort.signal }); ensure(response.ok, 'NPCM_FILE_HTTP');
      const bytes = await response.arrayBuffer();
      ensure(bytes.byteLength === descriptor.bytes && await npc5Hash(bytes) === descriptor.sha256, 'NPCM_FILE_HASH');
      page = await options.npcmParse?.(bytes, { kind: 'impostor', file: descriptor, signal: abort.signal }) ?? await decodeImpostor(bytes, descriptor);
      ensure(page?.isTexture, 'NPCM_IMPOSTOR_TEXTURE');
      page.colorSpace = THREE.SRGBColorSpace; page.flipY = false; page.generateMipmaps = true;
      page.minFilter = THREE.LinearMipmapLinearFilter; page.magFilter = THREE.LinearFilter; page.needsUpdate = true;
      pageTransfer = descriptor.bytes;
      if (disposed) { page.dispose(); page = null; return; }
      registry = createNpcmRegistry({ bodies, tier, packs: assets.packs, resolveURL, fetch: measuredFetch,
        ...(options.npcmParse ? { parse: options.npcmParse } : {}) });
      runtime = createNpcmRenderer({ registry, tier, scene, renderer: game.renderer, holdFactory: options.npcmHoldFactory,
        extensions: [impostor, ...(options.npcmExtensions ?? [])],
        onError(error, key) { const entry = byKey.get(key); if (entry) fail(entry, error.message); } });
      status = 'ready';
    } catch {
      runtime?.dispose(); registry?.dispose(); page?.dispose(); page = null; pageBytes = 0;
      if (disposed) bodies = assets = null;
      status = disposed ? 'disposed' : 'no-assets';
    }
  })();
  function dispose() {
    if (disposed) return; disposed = true; abort.abort(); unstage();
    for (const entry of [...entries.values()]) hide(entry.slot);
    runtime?.dispose(); registry?.dispose(); page?.dispose(); page = null; pageBytes = 0;
    entries.clear(); byRoot.clear(); byKey.clear(); visuals.clear(); bodies = assets = null; status = 'disposed';
    if (globalThis.__hp?.npcm === qa) delete globalThis.__hp.npcm;
  }
  return Object.freeze({ ready, frame, endFrame, hide, dispose, stats, instances,
    info: () => ({ registry: registry?.info() ?? { refs: 0, residentBytes: 0 }, renderer: runtime?.info() ?? null }),
    ...(qaStage ? { stage } : {}) });
}
