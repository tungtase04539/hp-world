import * as THREE from 'three';
import { createNpc5Rig, NPC5_JOINTS } from '../npc5/rig.js';
import { chooseNpc5LOD, NPC5_LIMITS, npc5Tier } from '../npc5/lod.js';
import { n1Clip } from '../n1_motion.js';

const ensure = (ok, code) => { if (!ok) throw Error(code); };
const fallback = error => ({ fallback: true, reason: 'NPCM_BODY_ERROR', error });

/** Dormant actor adapter. The caller retains its humanoid until ready succeeds.
 * Extensions receive the same context on attach/update/detach, and a frame as
 * the second update argument. The caller owns the injected registry.
 */
export function createNpcmRenderer({ registry, tier = registry?.tier ?? 0, scene, renderer, holdFactory,
  extensions = [], onError = () => {} } = {}) {
  npc5Tier(tier); ensure(registry && registry.tier === tier && scene?.isObject3D, 'NPCM_RENDERER_CONFIG');
  ensure(Array.isArray(extensions), 'NPCM_EXTENSIONS'); extensions = [...extensions];
  const actors = new Map(), errors = []; let disposed = false, serial = 0;
  function report(error, actor) {
    const record = { slot: actor?.slot ?? null, id: actor?.row.id ?? null, error: error.message ?? String(error) };
    errors.push(record); if (actor) actor.error = record.error;
    try { onError(error, actor?.slot); } catch { /* Reporting cannot break actor cleanup. */ }
  }
  function detach(visual, actor) {
    if (!visual || visual.detached) return; visual.detached = true;
    for (const extension of [...visual.attached].reverse()) try { extension.detach?.(visual.ctx); } catch (error) { report(error, actor); }
    visual.mesh.removeFromParent(); visual.ownedGeometry?.dispose(); visual.lease.release();
  }
  function clear(actor) {
    detach(actor.visual, actor); actor.visual = null; actor.rig?.setMeshes([]); actor.root.visible = false;
  }
  function cancel(actor) {
    actor.controller?.abort(); actor.inflight?.lease.release(); actor.inflight = null;
  }
  function clean(actor) {
    if (!actor || actor.released) return; actor.released = true; actor.generation++; cancel(actor);
    clear(actor); actor.rig?.dispose(); actor.rig = null; actor.root.removeFromParent();
    if (actor.previous) { clean(actor.previous); actor.previous = null; }
  }
  function animationFrame(actor, dt = 0) {
    const frame = actor.frame, motion = frame.motion ?? {}, locomotion = n1Clip({ previous: actor.clip ?? 'Idle', ...motion });
    const still = !['Walk', 'Run'].includes(locomotion);
    return { ...frame, dt, clip: frame.clip ?? (frame.talking && still ? 'Talk' : locomotion) };
  }
  function step(actor, dt) {
    if (!actor.rig) return;
    dt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    const frame = animationFrame(actor, dt); actor.rig.update(frame);
    if (actor.clip !== frame.clip) actor.time = 0;
    actor.clip = frame.clip;
    const duration = actor.rig.source.animations.find(c => c.name === actor.clip)?.duration ?? Infinity;
    actor.time = duration > 0 ? (actor.time + Math.max(0, dt) * actor.rig.info().gait) % duration : 0;
  }
  function attach(actor, lease, animations) {
    const first = !actor.rig; let ownedGeometry, mesh, visual;
    try {
      if (first) actor.rig = createNpc5Rig({ source: { scene: lease.gltf.scene, animations }, root: actor.root,
        look: { sex: actor.row.sex, band: actor.row.band, age: actor.row.age, heightM: actor.row.heightM }, holdFactory,
        sockets: actor.row.sockets.map(([id, joint, offset]) => [id, joint, offset, 'joint-local']) });
      else ensure(actor.rig.compatible(lease.gltf), 'NPCM_INCOMPATIBLE_BIND');
      const sourceMesh = lease.mesh, remap = sourceMesh.skeleton.bones.map(b => NPC5_JOINTS.indexOf(b.name));
      let geometry = sourceMesh.geometry;
      if (remap.some((index, i) => index !== i)) {
        geometry = ownedGeometry = geometry.clone(); const indices = geometry.attributes.skinIndex;
        for (let v = 0; v < indices.count; v++) for (let c = 0; c < 4; c++) {
          const joint = remap[indices.getComponent(v, c)]; ensure(joint >= 0, 'NPCM_SKIN_PALETTE'); indices.setComponent(v, c, joint);
        }
      }
      const material = Array.isArray(lease.material) ? (ensure(lease.material.length === 1, 'NPCM_BODY_MATERIAL'), lease.material[0]) : lease.material;
      mesh = new THREE.SkinnedMesh(geometry, material); mesh.name = 'npcm-' + actor.row.id + '-' + lease.lod;
      mesh.bind(actor.rig.skeleton, actor.rig.bindMatrix); mesh.frustumCulled = false; mesh.receiveShadow = tier >= 2;
      mesh.userData.npc5Part = { lod: lease.lod, kind: 'body', id: actor.row.id };
      const ctx = { id: actor.row.id, row: actor.row, lod: lease.lod, tier, rig: actor.rig, root: actor.root, meshes: [mesh], sockets: actor.rig.sockets };
      visual = { lease, mesh, ownedGeometry, ctx, attached: [], lod: lease.lod, tris: (geometry.index?.count ?? geometry.attributes.position.count) / 3 };
      // Keep the old visual usable until the replacement has passed compatibility.
      const previous = actor.visual;
      actor.root.add(mesh); actor.rig.setMeshes([mesh]); step(actor, 0); actor.root.updateMatrixWorld(true); actor.rig.skeleton.update();
      detach(previous, actor);
      for (const extension of extensions) { visual.attached.push(extension); extension.attach?.(ctx); }
      actor.visual = visual; actor.root.visible = true; actor.error = null;
      if (actor.previous) { clean(actor.previous); actor.previous = null; }
      return actorInfo(actor);
    } catch (error) {
      if (visual) detach(visual, actor); else { mesh?.removeFromParent(); ownedGeometry?.dispose(); lease.release(); }
      if (first) { actor.rig?.dispose(); actor.rig = null; }
      actor.rig?.setMeshes(actor.visual?.detached ? [] : actor.visual?.ctx.meshes ?? []);
      if (actor.visual?.detached) { actor.visual = null; actor.root.visible = false; }
      throw error;
    }
  }
  function request(actor, choice) {
    if (disposed || actor.released) return Promise.resolve(fallback('NPCM_DISPOSED'));
    const lod = choice.lod === 'proxy' ? 'l1' : choice.lod;
    actor.choice = choice;
    if (actor.target === lod) return actor.ready;
    actor.target = lod; cancel(actor); const generation = ++actor.generation;
    actor.controller = new AbortController(); actor.pending = true;
    if (lod === 'hidden') {
      clear(actor); if (actor.previous) { clean(actor.previous); actor.previous = null; }
      actor.pending = false; actor.ready = Promise.resolve(actorInfo(actor)); return actor.ready;
    }
    actor.ready = (async () => {
      let lease;
      try {
        lease = await registry.acquire(actor.row.id, lod, { signal: actor.controller.signal });
        if (disposed || actor.released || actor.generation !== generation) { lease.release(); return null; }
        actor.inflight = { lease, generation };
        const source = await registry.source(actor.row.id);
        if (disposed || actor.released || actor.generation !== generation || actor.controller.signal.aborted) { lease.release(); return null; }
        return attach(actor, lease, source.animations);
      } catch (error) {
        lease?.release();
        if (disposed || actor.released || actor.generation !== generation || error.name === 'AbortError') return null;
        report(error, actor);
        if (actor.previous && actors.get(actor.slot) === actor) {
          const previous = actor.previous; actor.previous = null; clean(actor); actors.set(actor.slot, previous);
        }
        return fallback(error.message);
      } finally {
        if (actor.inflight?.generation === generation) actor.inflight = null;
        if (actor.generation === generation) actor.pending = false;
      }
    })();
    return actor.ready;
  }
  function reconcile() {
    const roster = [...actors.values()];
    const heroes = roster.filter(a => tier > 0 && (a.distance <= 7 || a.dialogue))
      .sort((a, b) => +b.dialogue - +a.dialogue || a.distance - b.distance || a.order - b.order);
    const choices = new Map(roster.map(a => {
      const rank = heroes.indexOf(a);
      const choice = chooseNpc5LOD(a.distance, a.choice, tier, { dialogue: a.dialogue, heroRank: rank < 0 ? Infinity : rank });
      // Validate a recycled slot at L1 while its former body remains visible.
      return [a, a.previous && !a.visual && choice.lod !== 'hidden' ? { ...choice, lod: 'l1', hero: false } : choice];
    }));
    // Release all demoted hero reservations before promoting anyone else.
    for (const actor of roster) if (actor.choice?.hero && !choices.get(actor).hero) {
      cancel(actor); actor.target = null;
      if (actor.visual?.lod === 'hero') clear(actor);
    }
    return roster.map(actor => request(actor, choices.get(actor)));
  }
  function setFrame(actor, frame) {
    if (frame.distance !== undefined) actor.distance = frame.distance;
    if (frame.dialogue !== undefined) actor.dialogue = !!frame.dialogue;
    if (frame.stateKey !== undefined) actor.stateKey = frame.stateKey;
    if (!Object.hasOwn(frame, 'clip') && (Object.hasOwn(frame, 'motion') || Object.hasOwn(frame, 'talking'))) delete actor.frame.clip;
    for (const [key, value] of Object.entries(frame)) if (!['actors', 'dt'].includes(key)) actor.frame[key] = value;
  }
  function bind(slot, id, options = {}) {
    if (disposed) return fallback('NPCM_DISPOSED');
    const row = registry.resolve(id); if (row.fallback) return row;
    const distance = options.distance ?? 30;
    if (!Number.isFinite(distance) || distance < 0) return fallback('NPCM_DISTANCE');
    const previous = actors.get(slot), root = new THREE.Group(); root.name = 'npcm-slot-' + String(slot); root.visible = false; scene.add(root);
    const actor = { slot, row, root, previous, frame: {}, distance, dialogue: !!options.dialogue, stateKey: options.stateKey ?? 'WORK',
      order: ++serial, generation: 0, rig: null, visual: null, clip: null, time: 0, error: null, pending: false, released: false };
    actors.set(slot, actor); reconcile();
    return { root, get ready() { return actor.ready; }, get info() { return actorInfo(actor); } };
  }
  function update(frame = {}) {
    if (disposed) return Promise.resolve([]);
    const states = new Map();
    for (const actor of actors.values()) {
      const state = frame.actors instanceof Map ? frame.actors.get(actor.slot) : frame.actors?.[actor.slot];
      const merged = { ...frame, ...state }; delete merged.actors;
      setFrame(actor, merged); states.set(actor, merged);
      if (!Number.isFinite(actor.distance) || actor.distance < 0) { actor.distance = Infinity; report(Error('NPCM_DISTANCE'), actor); }
    }
    const tasks = reconcile();
    for (const actor of actors.values()) {
      try {
        step(actor, states.get(actor)?.dt ?? 0);
        for (const extension of actor.visual?.attached ?? []) extension.update?.(actor.visual.ctx, animationFrame(actor, states.get(actor)?.dt ?? 0));
      } catch (error) { report(error, actor); }
    }
    return Promise.all(tasks);
  }
  function release(slot) { const actor = actors.get(slot); if (!actor) return; actors.delete(slot); clean(actor); }
  function actorInfo(actor) {
    const visible = actor.root.visible && actor.visual && !actor.visual.detached;
    return { slot: actor.slot, id: actor.row.id, canonicalId: actor.row.canonicalId, lod: visible ? actor.visual.lod : actor.choice?.lod === 'hidden' ? 'hidden' : null,
      requested: actor.choice?.lod, policy: actor.choice?.policy, stateKey: actor.stateKey, pending: actor.pending, error: actor.error,
      calls: visible ? 1 : 0, tris: visible ? actor.visual.tris : 0, bytes: visible ? actor.visual.lease.bytes : 0,
      clip: actor.clip, time: actor.time, rig: actor.rig?.info() ?? null };
  }
  function info() {
    const list = [...actors.values()].map(actorInfo), assets = registry.info();
    return { disposed, tier, actors: list, lod: list.length === 1 ? list[0].lod : null,
      heroes: list.filter(a => a.lod === 'hero').length, heroCap: NPC5_LIMITS.heroes[tier],
      calls: list.reduce((n, a) => n + a.calls, 0), tris: list.reduce((n, a) => n + a.tris, 0), bytes: assets.bytes,
      clip: list.length === 1 ? list[0].clip : list.map(a => ({ id: a.id, clip: a.clip })), errors: [...errors], assets,
      renderer: renderer?.info?.render ? { calls: renderer.info.render.calls, tris: renderer.info.render.triangles } : null };
  }
  function dispose() {
    if (disposed) return; disposed = true;
    for (const slot of [...actors.keys()]) release(slot);
    for (const extension of [...extensions].reverse()) try { extension.dispose?.(); } catch (error) { report(error); }
  }
  return Object.freeze({ bind, update, release, info, dispose });
}
