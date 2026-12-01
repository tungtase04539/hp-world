import * as THREE from 'three';
import { chooseNpc5LOD, NPC5_LIMITS, npc5Tier } from './lod.js';
import { makePackedTint, npc5Palette, npc5Surface } from './packed_tint.js';
import { createNpc5Rig, mergeNpc5Parts, npc5DetachedParts } from './rig.js';

const check = (v, code) => { if (!v) throw Error(code); };
function textureLayout(lease) {
  const masks = [], layers = new Map(); let luma, pattern, opacity;
  for (const t of lease.plan.textureIds) {
    const descriptor = lease.descriptors?.get(t); if (!descriptor) continue;
    if (descriptor.role === 'pattern') pattern = lease.textures.get(t);
    if (descriptor.role === 'opacity') opacity = lease.textures.get(t);
  }
  for (const { descriptor: d } of lease.parts) {
    const id = d.tint?.mask ?? d.textureIds?.[0];
    const mask = lease.textures.get(id); check(mask, 'NPC5_MASK_BINDING');
    let layer = masks.indexOf(mask); if (layer < 0) { layer = masks.length; masks.push(mask); }
    layers.set(d.id, layer);
    if (d.tint?.luma) { const next = lease.textures.get(d.tint.luma); check(!luma || luma === next, 'NPC5_GARMENT_LUMA_LAYOUT'); luma = next; }
    if (d.tint?.pattern) pattern = lease.textures.get(d.tint.pattern);
    if (d.tint?.opacity) opacity = lease.textures.get(d.tint.opacity);
  }
  check(masks.length <= 8, 'NPC5_MASK_SAMPLERS');
  return { masks, layers, luma, pattern, opacity, garment: lease.parts.find(p => p.descriptor.kind === 'garment')?.descriptor,
    foot: lease.parts.find(p => p.descriptor.kind === 'footwear')?.descriptor };
}
function fillAttributes(g, d, layer, kit) {
  const count = g.attributes.position.count;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  for (const [name, values] of Object.entries({ aSlot: d.slots ?? [13, 14, 15, 9], aSurface: npc5Surface(d, kit),
    aLayer: [layer], aPropIndex: [d.propIndex ?? 0], aWear: [0], aSheen: [d.material === 'silk' ? .3 : 0], aRideDelta: [0, 0, 0], aRideNormalDelta: [0, 0, 0] })) {
    const array = new Float32Array(count * values.length); for (let i = 0; i < count; i++) array.set(values, i * values.length);
    g.setAttribute(name, new THREE.BufferAttribute(array, values.length));
  }
  if (!g.attributes.aPatternUV) g.setAttribute('aPatternUV', g.attributes.uv.clone());
}

/** Dormant until constructed. It never registers itself with main/world/XB7. */
export function createNpc5Renderer({ assets, tier = 0, scene, renderer, kit = assets?.manifest?.kit,
  contract = assets?.manifest?.sourceContract, holdFactory, helmetGeometry, neutralFactory,
  ownsAssets = false, onError = () => {} } = {}) {
  npc5Tier(tier); check(assets?.acquire && scene?.add, 'NPC5_RENDERER_INJECTION'); assets.useRenderer?.(renderer);
  const actors = new Map(); let disposed = false, serial = 0, lastFrame = {};
  const neutralGeometry = new THREE.CapsuleGeometry(.18, 1.1, 2, 4);
  const neutralMaterial = tier >= 2 ? new THREE.MeshStandardMaterial({ color: 0x8d9194, roughness: .85 }) : new THREE.MeshLambertMaterial({ color: 0x8d9194 });
  function acquireHelmet() {
    if (!helmetGeometry) return null;
    return assets.shareGeometry('npc5-helmet:' + tier, () => {
      const source = helmetGeometry(tier); check(source?.isBufferGeometry, 'NPC5_HELMET_GEOMETRY');
      const geometry = source.clone();
      fillAttributes(geometry, { kind: 'headwear', designId: 'helmet', slots: [7, 7, 7, 7], surface: [.35, 0, 0, 0] }, 0, kit);
      return [geometry];
    });
  }
  function neutral() { const m = neutralFactory?.() ?? new THREE.Mesh(neutralGeometry, neutralMaterial); m.name = 'npc5-neutral'; m.position.y = .73; return m; }
  function cleanVisual(v) {
    if (!v) return;
    for (const mesh of v.meshes) mesh.removeFromParent();
    for (const geometryLease of v.geometryLeases ?? []) geometryLease.release();
    v.group.removeFromParent(); v.shared?.release(); for (const g of v.owned ?? []) g.dispose(); for (const allocation of v.auxiliary ?? []) allocation.release();
    v.lease.release();
  }
  function tintFor(actor, format, layout) {
    let tint = actor.materials.get(format);
    const palette = npc5Palette(actor.look, { contract, kit });
    const prop2 = npc5Palette(actor.look, { contract, kit, propId: actor.look.prop2 ?? actor.look.prop });
    if (!tint) {
      tint = makePackedTint({ tier, format, palette, propPalettes: [...palette.slice(13), ...prop2.slice(13)], masks: layout.masks,
        luma: layout.luma, patternTexture: layout.pattern, opacityTexture: layout.opacity,
        pattern: Number(String(actor.look.pattern ?? 'PT0').replace('PT', '')),
        sheen: actor.look.garment === 'G13' ? .3 : 0,
        patternScale: actor.look.patternScale ?? [1, 1], reflectiveTrim: ['G07', 'G08'].includes(actor.look.garment) && actor.look.palette?.trim === 'c-hivis-lime' });
      actor.materials.set(format, tint);
    }
    const u = tint.uniforms;
    const reflectiveTrim = ['G07', 'G08'].includes(actor.look.garment) && actor.look.palette?.trim === 'c-hivis-lime';
    const cloth = npc5Surface(layout.garment ?? { kind: 'garment', designId: actor.look.garment }, kit)[0];
    const roughness = layout.garment?.roughness ?? [cloth, cloth, reflectiveTrim ? .35 : cloth, .6];
    check(roughness.length === 4 && roughness.every(n => Number.isFinite(n) && n >= 0 && n <= 1), 'NPC5_GARMENT_ROUGHNESS');
    u.uRough.value.fromArray(roughness);
    u.uFootRough.value = npc5Surface(layout.foot ?? { kind: 'footwear', designId: actor.look.foot?.id }, kit)[0];
    palette.forEach((c, i) => u.uPal.value[i].fromArray(c));
    [...palette.slice(13), ...prop2.slice(13)].forEach((c, i) => u.uPropPal.value[i].fromArray(c));
    for (let i = 0; i < 8; i++) {
      const mask = layout.masks[i] ?? layout.masks[0]; u['tMask' + i].value = mask;
      u[i < 4 ? 'uMaxMip0' : 'uMaxMip1'].value.setComponent(i % 4, mask?.userData.npc5?.samplerMaxLevel ?? 0);
    }
    u.tLuma.value = layout.luma ?? null; u.tPattern.value = layout.pattern ?? null; u.tOpacity.value = layout.opacity ?? null; u.uCutout.value = +!!layout.opacity;
    u.uPattern.value = Number(String(actor.look.pattern ?? 'PT0').replace('PT', ''));
    u.uRiding.value = +(actor.frame?.riding ?? lastFrame.riding ?? false); u.uSheen.value = tier === 3 && actor.look.garment === 'G13' ? .3 : 0;
    u.uPatternScale.value.fromArray(actor.look.patternScale ?? [1, 1]);
    const pitch = { PT1: .018, PT2: .012, PT3: .025, PT4: .020, PT5: .008 }[actor.look.pattern];
    if (pitch && !actor.look.patternScale) u.uPatternScale.value.setScalar((actor.rig?.info().scale ?? 1) / pitch);
    u.uLumaMaxMip.value = layout.luma?.userData.npc5?.samplerMaxLevel ?? 0;
    u.uPatternMaxMip.value = layout.pattern?.userData.npc5?.samplerMaxLevel ?? 0;
    u.uReflectTrim.value = +(['G07', 'G08'].includes(actor.look.garment) && actor.look.palette?.trim === 'c-hivis-lime');
    tint.setNight(lastFrame.night ?? 0); return tint;
  }
  function attach(actor, lease) {
    const createdRig = !actor.rig;
    const copyUniform = value => Array.isArray(value) ? value.map(copyUniform) : value?.isTexture ? value : value?.clone?.() ?? value;
    const savedUniforms = new Map([...actor.materials].map(([format, tint]) =>
      [format, Object.fromEntries(Object.entries(tint.uniforms).map(([key, uniform]) => [key, copyUniform(uniform.value)]))]));
    const source = lease.parts.find(p => { let skinned = false; p.gltf.scene.traverse(m => { if (m.isSkinnedMesh) skinned = true; }); return skinned; })?.gltf;
    check(source || lease.plan.lod === 'proxy', 'NPC5_SKIN_SOURCE');
    if (!actor.rig && source) {
      actor.boneAllocation = assets.reserveAuxTexture(actor.boneKey, 12 * 12 * 4 * 4, { tier, kind: 'bone-rgba32f' });
      try { actor.rig = createNpc5Rig({ source, root: actor.root, look: actor.look, kit, tier, holdFactory, acquireHelmet }); actor.boneAllocation.markLive(); }
      catch (e) { actor.boneAllocation.release(); actor.boneAllocation = null; throw e; }
    }
    const group = new THREE.Group(); group.name = 'npc5-' + lease.plan.lod;
    const owned = [], meshes = [], auxiliary = [], geometryLeases = [], format = lease.plan.parts[0].tint?.format ?? 'PartTint';
    let shared;
    try {
      const layout = textureLayout(lease);
      const skinParts = lease.plan.lod === 'hero' ? lease.parts.filter(p => { let has = false; p.gltf.scene.traverse(m => { if (m.isSkinnedMesh) has = true; }); return has; }) : lease.parts;
      const batches = lease.plan.lod === 'hero' ? skinParts.map(p => [p]) : [skinParts];
      const detached = npc5DetachedParts(lease.parts, lease.plan.lod);
      shared = assets.shareGeometry(lease.plan.key, () => {
        const geometries = [];
        try { for (const batch of batches) geometries.push(mergeNpc5Parts(batch, { rig: actor.rig, lod: lease.plan.lod, layers: layout.layers, kit }).geometry); }
        catch (e) { for (const geometry of geometries) geometry.dispose(); throw e; }
        return geometries;
      });
      shared.value.forEach((geometry, i) => {
        const targets = geometry.morphAttributes.position?.length ?? 0;
        let morphAllocation;
        if (targets) {
          const stride = geometry.morphAttributes.color ? 3 : geometry.morphAttributes.normal ? 2 : 1;
          const max = renderer?.capabilities?.maxTextureSize ?? 4096, texels = geometry.attributes.position.count * stride;
          const bytes = Math.min(max, texels) * Math.ceil(texels / max) * 4 * 4 * targets;
          morphAllocation = assets.reserveAuxTexture('morph:' + lease.plan.key + ':' + i, bytes, { tier, hero: lease.plan.lod === 'hero', kind: 'morph-rgba32f-array' }); auxiliary.push(morphAllocation);
        }
        const d = batches[i][0].descriptor, f = lease.plan.lod === 'hero' ? d.tint?.format ?? 'PartTint' : format;
        check(lease.plan.lod === 'hero' || lease.plan.parts.every(p => (p.tint?.format ?? 'PartTint') === f), 'NPC5_MERGE_FORMAT');
        const mat = tintFor(actor, f, layout).material;
        const material = lease.plan.lod === 'l0' ? [mat, mat] : mat;
        const mesh = geometry.attributes.skinIndex ? new THREE.SkinnedMesh(geometry, material) : new THREE.Mesh(geometry, material); mesh.name = 'npc5-' + d.id;
        if (mesh.isSkinnedMesh) mesh.bind(actor.rig.skeleton, actor.rig.bindMatrix); mesh.frustumCulled = false;
        mesh.updateMorphTargets();
        mesh.userData.npc5Part = d; mesh.receiveShadow = tier >= 2; group.add(mesh); meshes.push(mesh);
        if (geometry.userData.npc5Grip) {
          mesh.userData.npc5GripBind = new THREE.Vector3().fromArray(geometry.userData.npc5Grip.point);
          mesh.userData.npc5GripJoint = geometry.userData.npc5Grip.joint; mesh.userData.npc5TwoHanded = true;
        }
        if (morphAllocation) mesh.onAfterRender = () => morphAllocation.markLive();
        if (d.twoHanded) {
          const grip = batches[i][0].gltf.scene.getObjectByName('grip_L'); check(grip, 'NPC5_BH_GRIP_L');
          batches[i][0].gltf.scene.updateMatrixWorld(true); mesh.userData.npc5GripBind = grip.getWorldPosition(new THREE.Vector3()); mesh.userData.npc5TwoHanded = true;
        }
      });
      for (const { part, mesh: sourceMesh } of detached) {
        const d = part.descriptor, geometryLease = assets.shareGeometry(lease.plan.key + ':rigid:' + d.id + ':' + sourceMesh.uuid, () => {
          sourceMesh.updateWorldMatrix(true, false);
          const geometry = sourceMesh.geometry.clone(); geometry.applyMatrix4(sourceMesh.matrixWorld);
          fillAttributes(geometry, d, layout.layers.get(d.id), kit); return [geometry];
        }); geometryLeases.push(geometryLease);
        const geometry = geometryLease.value[0];
        const mesh = new THREE.Mesh(geometry, tintFor(actor, d.tint?.format ?? 'PartTint', layout).material);
        mesh.name = 'npc5-' + d.id; mesh.userData.npc5Part = d;
        if (d.twoHanded) {
          const sourceGrip = part.gltf.scene.getObjectByName('grip_L'); check(sourceGrip, 'NPC5_BH_GRIP_L');
          part.gltf.scene.updateMatrixWorld(true);
          const grip = new THREE.Group(); grip.name = 'grip_L';
          sourceGrip.matrixWorld.decompose(grip.position, grip.quaternion, grip.scale); mesh.add(grip);
        }
        const socket = actor.rig.sockets.get(d.socket); check(socket, 'NPC5_SOCKET'); socket.add(mesh);
        if (d.twoHanded) { check(mesh.getObjectByName('grip_L'), 'NPC5_BH_GRIP_L'); mesh.userData.npc5TwoHanded = true; }
        meshes.push(mesh);
      }
      const triangles = meshes.reduce((n, m) => n + (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3, 0);
      const calls = meshes.reduce((n, m) => n + (Array.isArray(m.material) ? m.geometry.groups.length : 1), 0);
      check(lease.plan.lod !== 'l0' || triangles <= 8000 && calls === 2, 'NPC5_L0_BUDGET');
      check(lease.plan.lod !== 'l1' || triangles <= 2000 && calls === 1, 'NPC5_L1_BUDGET');
      check(lease.plan.lod !== 'proxy' || triangles === 4 && calls === 1, 'NPC5_PROXY_BUDGET');
      const previous = actor.visual;
      actor.rig?.setMeshes(meshes); actor.rig?.update({ ...lastFrame, ...actor.frame, dt: 0 });
      actor.root.add(group);
      actor.visual = { group, shared, owned, auxiliary, geometryLeases, meshes, lease, triangles, calls, lod: lease.plan.lod };
      actor.neutral.visible = false;
      cleanVisual(previous); return actor.visual;
    } catch (e) {
      group.removeFromParent(); shared?.release(); for (const allocation of auxiliary) allocation.release();
      for (const geometryLease of geometryLeases) geometryLease.release();
      for (const m of meshes) m.removeFromParent(); for (const g of owned) g.dispose();
      if (createdRig) { actor.rig?.dispose(); actor.rig = null; actor.boneAllocation?.release(); actor.boneAllocation = null; }
      else actor.rig?.setMeshes(actor.visual?.meshes ?? []);
      for (const [format, tint] of actor.materials) {
        const saved = savedUniforms.get(format);
        if (saved) for (const [key, value] of Object.entries(saved)) tint.uniforms[key].value = value;
        else { tint.dispose(); actor.materials.delete(format); }
      }
      throw e;
    }
  }
  function request(actor, choice, retry = false) {
    if (disposed || actor.released) return Promise.resolve(null);
    if (actor.error && !retry && choice.lod !== 'hidden') {
      actor.root.visible = true; if (!actor.visual) actor.neutral.visible = true;
      return actor.ready;
    }
    const target = [choice.lod, actor.stateKey, actor.look.id, actor.revision].join(':');
    if (!retry && actor.target === target) return actor.ready;
    actor.target = target; actor.controller?.abort(); const generation = ++actor.generation;
    actor.controller = new AbortController(); if (choice.lod !== 'hidden') actor.error = null; actor.pending = true;
    if (choice.lod === 'hidden') {
      cleanVisual(actor.visual); actor.visual = null; actor.rig?.setMeshes([]); actor.neutral.visible = false; actor.root.visible = false;
      actor.pending = false; actor.ready = Promise.resolve(null); return actor.ready;
    }
    actor.root.visible = true;
    if (!actor.visual) actor.neutral.visible = true;
    let plan;
    try { plan = assets.plan(actor.look, { ...choice, tier }, actor.stateKey); }
    catch (e) { actor.pending = false; actor.error = e.message; onError(e, actor.slot); actor.ready = Promise.resolve(null); return actor.ready; }
    actor.ready = assets.acquire(plan, { signal: actor.controller.signal }).then(lease => {
      if (disposed || actor.released || actor.generation !== generation || actor.controller.signal.aborted) { lease.release(); return null; }
      try { return attach(actor, lease); } catch (e) { lease.release(); throw e; }
    }).catch(e => {
      if (disposed || actor.released || actor.generation !== generation) return null;
      actor.error = e.message; onError(e, actor.slot); return null;
    }).finally(() => { if (actor.generation === generation) actor.pending = false; });
    return actor.ready;
  }
  function bind(slot, value) {
    check(!disposed, 'NPC5_DISPOSED');
    const look = assets.resolveLook(value); let actor = actors.get(slot);
    if (!actor) {
      const root = new THREE.Group(); root.name = 'npc5-slot-' + String(slot); const placeholder = neutral(); root.add(placeholder); scene.add(root);
      actor = { slot, root, neutral: placeholder, materials: new Map(), generation: 0, revision: 0, order: ++serial,
        visual: null, rig: null, released: false, boneKey: Symbol('npc5-bone-' + serial) }; actors.set(slot, actor);
    } else {
      actor.controller?.abort(); actor.generation++;
      for (const m of actor.visual?.meshes ?? []) m.removeFromParent(); cleanVisual(actor.visual); actor.visual = null;
      actor.rig?.dispose(); actor.boneAllocation?.release(); actor.boneAllocation = null; actor.rig = null; actor.neutral.visible = true; actor.revision++;
    }
    actor.look = look; actor.error = null; actor.stateKey = look.stateKey ?? 'WORK'; actor.distance = look.distance ?? 30; actor.dialogue = !!look.dialogue;
    const choice = chooseNpc5LOD(actor.distance, undefined, tier); actor.choice = choice;
    const ready = request(actor, choice);
    return { root: actor.root, ready, get info() { return actorInfo(actor); } };
  }
  function actorInfo(a) {
    return { slot: a.slot, lookId: a.look.id, requested: a.choice?.lod, lod: a.visual?.lod ?? 'neutral', policy: a.choice?.policy,
      generation: a.generation, pending: a.pending,
      error: a.error, calls: (a.visual?.calls ?? (a.root.visible ? 1 : 0)) + (a.rig?.info().extraCalls ?? 0),
      triangles: (a.visual?.triangles ?? (a.root.visible ? neutralGeometry.index.count / 3 : 0)) + (a.rig?.info().extraTriangles ?? 0),
      rig: a.rig?.info() ?? null, signature: a.look.signature ?? null };
  }
  function update(frame = {}) {
    if (disposed) return Promise.resolve([]); lastFrame = frame;
    for (const a of actors.values()) {
      const state = frame.actors instanceof Map ? frame.actors.get(a.slot) : frame.actors?.[a.slot];
      if (state) { if (state.distance !== undefined) a.distance = state.distance; if (state.dialogue !== undefined) a.dialogue = state.dialogue;
        if (state.stateKey) a.stateKey = state.stateKey; }
      else if (frame.camera?.position) a.distance = a.root.getWorldPosition(new THREE.Vector3()).distanceTo(frame.camera.position);
    }
    const heroes = [...actors.values()].filter(a => tier > 0 && (a.distance <= 7 || a.dialogue))
      .sort((a, b) => +b.dialogue - +a.dialogue || a.distance - b.distance || a.order - b.order);
    const tasks = [];
    const choices = new Map([...actors.values()].map(a => {
      const rank = heroes.indexOf(a);
      return [a, chooseNpc5LOD(a.distance, a.choice, tier, { dialogue: a.dialogue, heroRank: rank < 0 ? Infinity : rank })];
    }));
    // Complete the release phase before any replacement acquires a reservation.
    for (const a of actors.values()) {
      if (a.choice?.hero && !choices.get(a).hero) a.controller?.abort();
      if (a.visual?.lod === 'hero' && !choices.get(a).hero) {
        for (const m of a.visual.meshes) m.removeFromParent(); cleanVisual(a.visual); a.visual = null; a.neutral.visible = true;
        a.rig?.setMeshes([]);
      }
    }
    for (const a of actors.values()) {
      const choice = choices.get(a);
      a.choice = choice;
      tasks.push(request(a, choice, !!frame.retry));
      const state = frame.actors instanceof Map ? frame.actors.get(a.slot) : frame.actors?.[a.slot];
      a.frame = state; a.rig?.update({ ...frame, ...state }); for (const tint of a.materials.values()) { tint.setNight(frame.night ?? 0); tint.uniforms.uRiding.value = +(state?.riding ?? frame.riding ?? false); }
    }
    return Promise.all(tasks);
  }
  function release(slot) {
    const a = actors.get(slot); if (!a) return;
    actors.delete(slot); a.released = true; a.generation++; a.controller?.abort();
    for (const m of a.visual?.meshes ?? []) m.removeFromParent(); cleanVisual(a.visual); a.visual = null;
    a.rig?.dispose(); a.boneAllocation?.release(); for (const tint of a.materials.values()) tint.dispose(); a.materials.clear(); a.root.removeFromParent();
  }
  function info() { return { disposed, tier, actors: [...actors.values()].map(actorInfo),
    heroCount: [...actors.values()].filter(a => a.visual?.lod === 'hero').length,
    heroCap: NPC5_LIMITS.heroes[tier], assets: assets.info(),
    renderer: renderer?.info ? { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, programs: renderer.info.programs?.length } : null }; }
  function dispose() { if (disposed) return; disposed = true; for (const slot of [...actors.keys()]) release(slot); neutralGeometry.dispose(); neutralMaterial.dispose(); if (ownsAssets) assets.dispose(); }
  return Object.freeze({ bind, update, release, info, dispose });
}
