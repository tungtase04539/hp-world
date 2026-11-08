// Dormant NPC5 library: no game hook, global registration, DOM or IO at import.
import * as THREE from 'three';
import { makePackedTint } from './packed_tint.js';
import { chooseNpc5LOD, selectNpc5Heroes, npc5Tier } from './lod.js';
import { mergeNpc5Parts, createNpc5Rig } from './rig.js';

let nextRenderer = 0;
const aborted = () => new DOMException('NPC5 cancelled', 'AbortError');
const keyOf = slot => slot?.isObject3D ? slot : slot?.id ?? slot;
const frameRow = (frame, slot) => frame.actors?.get?.(slot) ?? {};
const reflectiveTrim = look => look.runtime?.reflectiveTrim ?? (['G07', 'G08'].includes(look.garment) && look.palette?.trim === 'c-hivis-lime');

/** assets is a tier-specific pool. The caller owns it unless disposeAssets is
 * true. bind resolves to {ok,root,error}; release invalidates even an injected
 * fetch implementation that ignores AbortSignal. update never retries errors. */
export function createNpc5Renderer({ assets, tier = assets?.tier, scene, renderer, materialFactory = makePackedTint, signal, disposeAssets = false } = {}) {
  npc5Tier(tier);
  if (assets?.tier !== tier || !assets.acquire || !assets.resolveLook || !assets.reserveRuntime) throw Error('NPC5_RENDERER_ASSETS');
  const id = ++nextRenderer, actors = new Map(), geometries = new Map();
  let disposed = false, order = 0, frame = {}, serial = 0;
  function neutral(actor) {
    if (actor.neutral) { actor.neutral.visible = true; return; }
    const geometry = new THREE.CapsuleGeometry(.2, .85, 3, 6);
    const material = new THREE.MeshLambertMaterial({ color: 0x95958b });
    const mesh = new THREE.Mesh(geometry, material); mesh.position.y = .68; mesh.name = 'npc5-neutral';
    actor.root.add(mesh); actor.neutral = mesh;
  }
  function removeNeutral(actor) {
    const mesh = actor.neutral; if (!mesh) return;
    mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); actor.neutral = null;
  }
  function releaseGeometry(entry) {
    if (--entry.refs) return;
    geometries.delete(entry.key); entry.merged.geometry.dispose(); entry.releaseReservation();
  }
  function sharedGeometry(lease) {
    const key = JSON.stringify([lease.lod, lease.parts.map(p => [p.id, p.file?.sha256, p.runtime])]);
    let entry = geometries.get(key);
    if (entry) { entry.refs++; return entry; }
    const merged = mergeNpc5Parts(lease, { maxTextureSize: renderer?.capabilities?.maxTextureSize ?? 4096 });
    let releaseReservation;
    try { releaseReservation = assets.reserveRuntime(`npc5:${id}:morph:${++serial}`, merged.morphTextureBytes); }
    catch (error) { merged.geometry.dispose(); throw error; }
    entry = { key, refs: 1, merged, releaseReservation }; geometries.set(key, entry); return entry;
  }
  function cancel(actor) {
    ++actor.generation;
    const pending = actor.pending; actor.pending = null;
    pending?.controller.abort();
  }
  function dropVisual(actor) {
    const visual = actor.visual; if (!visual) return;
    actor.rig?.setHelmet(false); actor.helmetKey = null;
    actor.rig?.setVisual(null); visual.mesh.removeFromParent();
    releaseGeometry(visual.geometry); visual.lease.release(); actor.visual = null;
  }
  function current(actor, generation) { return !disposed && !actor.disposed && actors.get(actor.slot) === actor && actor.generation === generation; }
  function choices() {
    for (const a of actors.values()) {
      const r = frameRow(frame, a.slot);
      a.distance = r.distance ?? frame.distance ?? a.options.distance ?? (frame.cameraPosition ? a.root.getWorldPosition(new THREE.Vector3()).distanceTo(frame.cameraPosition) : Infinity);
      a.dialogue = r.dialogue ?? frame.dialogue?.has?.(a.slot) ?? a.options.dialogue ?? false;
    }
    const heroes = selectNpc5Heroes(actors.values(), tier), result = new Map();
    for (const a of actors.values()) {
      const d = chooseNpc5LOD(a.distance, a.policy, tier, { dialogue: a.dialogue, heroAllowed: heroes.has(a.slot) });
      a.policy = d; result.set(a, d);
    }
    return result;
  }
  function load(actor, decision, force = false) {
    const target = `${actor.revision}:${decision.lod}`;
    if (decision.lod === 'hidden') {
      cancel(actor); dropVisual(actor); removeNeutral(actor); actor.actual = 'hidden'; return Promise.resolve({ ok: true, root: actor.root });
    }
    if (!force && actor.failedTarget === target) {
      if (actor.pending) cancel(actor);
      return Promise.resolve({ ok: false, root: actor.root, error: actor.error });
    }
    if (actor.visual?.target === target) {
      // Returning inside the previous band revokes a replacement still in
      // flight, even though no new visual has to be loaded.
      if (actor.pending && actor.pending.target !== target) cancel(actor);
      return Promise.resolve({ ok: true, root: actor.root });
    }
    if (actor.pending?.target === target) return actor.pending.promise;
    const retained = actor.visual;
    cancel(actor);
    // A lost Hero cap releases its textures immediately; no old Hero remains
    // during the lower-LOD request or while another actor consumes the cap.
    if (actor.visual?.lod === 'hero' && decision.lod !== 'hero') dropVisual(actor);
    if (!actor.visual) neutral(actor);
    const controller = new AbortController(), generation = actor.generation;
    const pending = { controller, target, lod: decision.lod, promise: null }; actor.pending = pending;
    pending.promise = (async () => {
      let lease, geometry, newRig, boneRelease, mesh;
      try {
        lease = await assets.acquire({ look: actor.look.id, lod: decision.lod, state: actor.options.stateKey ?? 'WORK' }, { signal: controller.signal });
        if (!current(actor, generation)) throw aborted();
        geometry = sharedGeometry(lease);
        const merged = geometry.merged;
        if (!actor.rig && merged.skinned) {
          // 24 joints: r186 rounds sqrt(24*4) up to a multiple of four.
          boneRelease = assets.reserveRuntime(`npc5:${id}:bones:${actor.order}`, 12 * 12 * 16);
          newRig = createNpc5Rig(merged, actor.look, { maxTextureSize: renderer?.capabilities?.maxTextureSize ?? 4096, reserveRuntime: bytes => assets.reserveRuntime(`npc5:${id}:hair:${++serial}`, bytes) }); newRig.skeleton.computeBoneTexture();
        } else if (actor.rig && merged.skinned) actor.rig.validate(merged, actor.look);
        if (!current(actor, generation)) throw aborted();
        const palette = actor.look.paletteHex ?? Array(16).fill('#EDE7DA');
        if (!actor.pack) actor.pack = materialFactory({ tier, format: 'mixed', palette });
        actor.pack.setPalette?.(palette);
        const materials = merged.draws.map(() => actor.pack.material); // same instance in every group
        mesh = merged.skinned ? new THREE.SkinnedMesh(merged.geometry, materials) : new THREE.Mesh(merged.geometry, materials); mesh.name = `npc5-${decision.lod}`;
        mesh.frustumCulled = false; mesh.castShadow = tier >= 2; mesh.receiveShadow = tier >= 2;
        mesh.onBeforeRender = (webgl, _scene, _camera, _g, _m, group) => {
          actor.pack.bindDraw?.(merged.draws[group?.materialIndex ?? 0], lease.textureMap, webgl);
        };
        const rig = actor.rig ?? newRig, old = actor.visual;
        if (rig) { rig.setLook(actor.look); rig.setHelmet(false); rig.setVisual({ mesh, merged }); }
        else actor.root.add(mesh);
        if (newRig) { actor.rig = newRig; actor.boneRelease = boneRelease; actor.root.add(newRig.root); newRig = null; boneRelease = null; }
        actor.visual = { mesh, geometry, lease, lod: decision.lod, target }; actor.actual = decision.lod;
        // The acquired lease is live now. A later frame must not abort its
        // owner signal merely because a lazy helmet is still finishing.
        if (actor.pending === pending) actor.pending = null;
        actor.helmetKey = null;
        actor.error = null; actor.failedTarget = null;
        if (old) { old.mesh.removeFromParent(); releaseGeometry(old.geometry); old.lease.release(); }
        removeNeutral(actor);
        // Reuse the previous clip time and pose; only set a new clip explicitly.
        actor.rig?.applyMorphs(); actor.pack.update({ ...frame, pattern: actor.look.pattern, reflectiveTrim: reflectiveTrim(actor.look) });
        await syncHelmet(actor);
        if (!current(actor, generation)) return { ok: false, root: actor.root, cancelled: true, error: 'NPC5 cancelled' };
        return { ok: true, root: actor.root };
      } catch (error) {
        mesh?.removeFromParent(); newRig?.dispose(); boneRelease?.();
        if (geometry) releaseGeometry(geometry); lease?.release();
        if (current(actor, generation) && error.name !== 'AbortError') {
          actor.failedTarget = target; actor.error = String(error.message ?? error);
          // Keep the old attached LOD while a replacement is unavailable.
          // A deliberate Hero-cap release already removed it above, so that
          // path falls back to the neutral visual and frees the reservation.
          if (!actor.visual && retained) actor.rig?.setVisual(null);
          if (!actor.visual) neutral(actor);
          actor.actual = actor.visual?.lod ?? 'neutral';
        }
        return { ok: false, root: actor.root, error: String(error.message ?? error), cancelled: error.name === 'AbortError' };
      } finally { if (actor.pending === pending) actor.pending = null; }
    })();
    return pending.promise;
  }
  async function syncHelmet(actor) {
    if (!actor.rig || !actor.visual) return;
    const settings = frameRow(frame, actor.slot).helmet ?? actor.options.helmet ?? /^RIDING(?:_|$)/.test(actor.options.stateKey ?? '');
    const on = actor.visual.geometry.merged.skinned && !!settings && settings.on !== false;
    const config = typeof settings === 'object' ? settings : {};
    const mode = config.hairMode ?? actor.look.runtime?.hairHelmet ?? 'compress';
    const key = `${on}:${mode}`;
    if (actor.helmetKey === key) return;
    actor.helmetKey = key;
    try {
      await actor.rig.setHelmet(on, { tier, geometry: config.geometry, material: actor.pack.material, hairMode: mode });
    } catch (error) {
      // A failed optional helmet must not dispose the newly committed LOD.
      if (!actor.disposed && !disposed) { actor.rig.setHelmet(false); actor.error = String(error.message ?? error); }
    }
  }
  function reconcile(forceActor) {
    const decisions = choices();
    // Release lost Hero slots before starting ANY newly granted Hero request.
    for (const [a, d] of decisions) {
      if (d.lod !== 'hero' && (a.visual?.lod === 'hero' || a.pending?.lod === 'hero')) { cancel(a); dropVisual(a); neutral(a); }
    }
    return new Map([...decisions].map(([a, d]) => [a, load(a, d, a === forceActor)]));
  }
  function bind(slot, look) {
    if (disposed) return Promise.reject(aborted());
    const key = keyOf(slot); if (key == null) throw Error('NPC5_SLOT');
    const input = typeof look === 'string' ? { id: look } : look;
    const resolved = assets.resolveLook(input);
    if (input.paletteHex) resolved.paletteHex = input.paletteHex;
    let a = actors.get(key);
    if (!a) {
      const externalRoot = slot?.isObject3D ? slot : slot?.root;
      const root = externalRoot ?? new THREE.Group(); if (!externalRoot) { root.name = 'npc5-actor'; scene?.add(root); }
      a = { slot: key, root, ownRoot: !externalRoot, order: order++, revision: 0, generation: 0, options: {}, actual: 'neutral' }; actors.set(key, a);
    }
    cancel(a); a.failedTarget = null; a.error = null; a.revision++;
    // A different sex/source rest rig cannot share a live skeleton.
    if (a.look && (a.look.sex !== resolved.sex || a.look.runtime?.rigId !== resolved.runtime?.rigId)) {
      dropVisual(a); a.rig?.dispose(); a.boneRelease?.(); a.rig = null; a.boneRelease = null;
    }
    a.look = resolved; a.options = { ...input }; if (!a.visual) neutral(a);
    return reconcile(a).get(a);
  }
  function update(next = {}) {
    if (disposed) return Promise.resolve([]);
    frame = next;
    const pending = reconcile();
    for (const a of actors.values()) {
      const r = frameRow(frame, a.slot);
      a.pack?.update({ night: frame.night ?? 0, wet: frame.wet ?? 0, pattern: a.look.pattern, reflectiveTrim: reflectiveTrim(a.look) });
      a.rig?.update({ dt: frame.dt ?? 0, time: frame.time ?? 0, clip: r.clip ?? a.options.clip, hold: r.hold ?? a.options.hold });
    }
    return Promise.all([...pending.values(), ...[...actors.values()].map(syncHelmet)]);
  }
  function release(slot) {
    const a = actors.get(keyOf(slot)); if (!a) return;
    a.disposed = true; cancel(a); dropVisual(a); removeNeutral(a); a.rig?.dispose(); a.boneRelease?.(); a.pack?.dispose();
    if (a.ownRoot) a.root.removeFromParent(); actors.delete(a.slot);
  }
  function info() {
    const rows = [...actors.values()].map(a => ({ slot: a.slot?.isObject3D ? a.slot.uuid : a.slot, look: a.look.id, lod: a.actual, target: a.policy?.lod,
      distance: a.distance, pending: !!a.pending, error: a.error, calls: a.visual?.geometry.merged.draws.length ?? (a.neutral ? 1 : 0),
      triangles: (a.visual?.geometry.merged.triangles ?? (a.neutral ? a.neutral.geometry.index.count / 3 : 0)) + (a.rig?.info().helmetTriangles ?? 0),
      neutral: !!a.neutral, generation: a.generation, rig: a.rig?.info() ?? null }));
    return { disposed, tier, actors: rows, activeLooks: rows.filter(r => !['neutral', 'hidden'].includes(r.lod)).length,
      calls: rows.reduce((n, r) => n + r.calls, 0), triangles: rows.reduce((n, r) => n + r.triangles, 0),
      heroCount: rows.filter(r => r.lod === 'hero').length, heroPending: [...actors.values()].filter(a => a.pending?.lod === 'hero').length,
      pendingLoads: rows.filter(r => r.pending).length, materialInstances: [...actors.values()].filter(a => a.pack).length,
      mergedGeometryBytes: [...geometries.values()].reduce((n, e) => n + e.merged.bytes, 0),
      actorGeometryBytes: rows.reduce((n, r) => n + (r.rig?.hair?.geometryBytes ?? 0) + (r.rig?.helmetGeometryBytes ?? 0), 0),
      merged: [...geometries.values()].map(e => ({ refs: e.refs, bytes: e.merged.bytes, morphTextureBytes: e.merged.morphTextureBytes })),
      assets: assets.info() };
  }
  function dispose() {
    if (disposed) return; disposed = true; signal?.removeEventListener('abort', dispose);
    for (const key of [...actors.keys()]) release(key); if (disposeAssets) assets.dispose();
  }
  signal?.addEventListener('abort', dispose, { once: true }); if (signal?.aborted) dispose();
  return { bind, update, release, info, dispose };
}
