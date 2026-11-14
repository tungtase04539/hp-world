import * as THREE from 'three';
import { riderContacts, CAR_FAR_SCALE } from './models_kit.js';
import { vehicleHalfLength } from './traffic_rules.js';
import { edgeY } from './roadgraph.js';

export const RESCUE = Object.freeze({ THRESHOLD_S: 30, FADE_S: 1, NEAR_M: 130 });
const BLOCKERS = ['leader', 'kinematicBlocker', 'slotBlocker', 'rollbackBlocker', 'mergeBlocker', 'pathBlocker', 'conflictBlocker', 'yieldBlocker'];
const KINDS = { bike: new Set(['scooter', 'underbone', 'bigscooter']), car: new Set(['sedan', 'hatch', 'suv', 'mpv', 'van', 'truck']) };
const COSMETIC = new Set(['npc4RiderFar', 'npc4RiderModel']);
const LIMIT = 65536;
const sharedMaterialBindings = new WeakMap(), objectLoss = new WeakMap();
const pose = a => ({ x: a.x, z: a.z, h: a.h, type: a.type, kind: a.kind, len: a.len, hw: a.hw });
const dimensions = a => [a.len ? a.len / 2 : a.type === 'walk' ? .3 : a.type === 'car' ? ['van', 'truck'].includes(a.kind) ? 2.9 : 2.25 : 1.05, a.hw ?? (a.type === 'walk' ? .3 : a.type === 'car' ? 1 : .48)];
function overlaps(a, b) {
  const [al, aw] = dimensions(a), [bl, bw] = dimensions(b), sa = Math.sin(a.h), ca = Math.cos(a.h), sb = Math.sin(b.h), cb = Math.cos(b.h);
  for (const [x, z] of [[sa, ca], [ca, -sa], [sb, cb], [cb, -sb]]) {
    if (Math.abs((b.x - a.x) * x + (b.z - a.z) * z) >= al * Math.abs(x * sa + z * ca) + aw * Math.abs(x * ca - z * sa) + bl * Math.abs(x * sb + z * cb) + bw * Math.abs(x * cb - z * sb) - 1e-8) return false;
  }
  return true;
}
function sweptInto(a, before, after) {
  let dh = after.h - before.h;
  while (dh > Math.PI) dh -= 2 * Math.PI;
  while (dh < -Math.PI) dh += 2 * Math.PI;
  for (let i = 0; i <= 8; i++) if (overlaps(a, { ...after, x: before.x + (after.x - before.x) * i / 8, z: before.z + (after.z - before.z) * i / 8, h: before.h + dh * i / 8 })) return true;
  return false;
}

// The factory owns ambient traffic only. Player vehicles have a separate
// factory, array, position and mesh; NPC4 passengers are cosmetic actors.
export function createTrafficRescue({ scene, agents, graph, junctionControl: jc, world, groups, remove, rebuild, view, frozen = false }) {
  const owned = new WeakMap(), fades = new Map(), debt = { bike: [], car: [] }, skipped = new WeakSet(), removed = new Map(), previous = new Map();
  const instanceBindings = new Map(), materialBindings = new Map(), materialOwner = { bindings: materialBindings };
  let totals = null, simTime = 0, frame = null, sceneHook = null, previousSceneHook = null, disposed = false;
  const stats = () => totals ??= { activations: 0, completed: 0, hidden: 0, faded: 0, turning: 0, protectedSkips: 0, replaced: 0, events: [], overflow: false, bindingFaults: 0 };
  const event = (a, reason, replacementId = null, at = simTime) => {
    const s = stats();
    if (s.events.length >= LIMIT) { s.overflow = true; throw Error('TRJAMS2 event overflow'); }
    s.events.push({ simTime: at, sourceId: a.audioId, replacementId, reason });
  };
  function adopt(a) { owned.set(a, { type: a.type, kind: a.kind, group: a.grp, keys: new Set(Object.keys(a)) }); }
  function ambient(a) {
    const owner = owned.get(a);
    return !!owner && KINDS[a.type]?.has(a.kind) && a.type === owner.type && a.kind === owner.kind && a.grp === owner.group && a.grp.list.includes(a) && agents.includes(a) && Object.keys(a).every(k => owner.keys.has(k) || COSMETIC.has(k));
  }
  function jam(a, live) {
    const visiting = new Set(), visited = new Set();
    function visit(b) {
      if (!live.has(b) || b.kill || (b.v ?? 0) > .05) return false;
      if (visiting.has(b)) return true;
      if (visited.has(b)) return false;
      if (b.next?.blocked || b.holdReason === 'exitFull' || b.holdReason === 'noExit') return true;
      visiting.add(b);
      const blockers = new Set(BLOCKERS.map(k => b[k]).filter(v => live.has(v) && v !== b));
      for (const v of jc.waitGraph?.get(b) ?? []) if (live.has(v) && v !== b) blockers.add(v);
      for (const v of blockers) if (visit(v)) return true;
      visiting.delete(b); visited.add(b);
      return blockers.size > 0 && !['red', 'amber'].includes(b.holdReason) && [...blockers].some(v => !['red', 'amber'].includes(v.holdReason) && (v.v ?? 0) <= .05);
    }
    return visit(a);
  }
  function turning(a) {
    const edge = graph.edges[a.e], half = vehicleHalfLength(a), width = a.type === 'car' ? 1 : .48;
    if (!(a.movement || a.controlPassed || a.prev && a.s < a.prevRb + half || a.next && a.s > edge.L - a.rb - half)) return false;
    const sh = Math.sin(a.h), ch = Math.cos(a.h);
    for (const [box] of jc.state) for (const member of box.members ?? [box]) {
      const dx = member.x - a.x, dz = member.z - a.z, u = dx * sh + dz * ch, v = dx * ch - dz * sh;
      if (Math.max(0, Math.abs(u) - half) ** 2 + Math.max(0, Math.abs(v) - width) ** 2 <= member.rad ** 2 && Math.abs((member.h ?? 2) - (a.y ?? 2)) < 3) return true;
    }
    return false;
  }
  function bounds(a) {
    const geo = a.grp?.geo;
    const y = a.y ?? edgeY(graph.edges[a.e], a.dir, a.s) ?? world.groundHeight(a.x, a.z) + .11;
    if (!geo || !Number.isFinite(y) || ![a.x, a.z, a.h].every(Number.isFinite)) return null;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const p = a.renderPose ?? a, m = new THREE.Matrix4().compose(new THREE.Vector3(p.x, y, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.h, a.lean || 0, 'YZX')), new THREE.Vector3(1, 1, 1));
    const box = geo.boundingBox.clone().applyMatrix4(m);
    const far = groups?.[a.type === 'car' ? 'car_far' : 'bike_far'];
    if (far) {
      if (!far.geo.boundingBox) far.geo.computeBoundingBox();
      const scale = a.type === 'car' ? CAR_FAR_SCALE[a.kind] : [1, 1, 1];
      box.union(far.geo.boundingBox.clone().applyMatrix4(m.clone().scale(new THREE.Vector3(scale[2], scale[1], scale[0]))));
    }
    if (a.grp.sh) {
      const [rx, rz] = a.grp.sh, shadow = new THREE.Box3(new THREE.Vector3(-rx, 0, -rz), new THREE.Vector3(rx, 0, rz));
      box.union(shadow.applyMatrix4(new THREE.Matrix4().makeRotationY(p.h).setPosition(p.x, y, p.z)));
    }
    if (a.type === 'bike' && a.npc4Skinned) {
      const root = scene.getObjectByName('npc4_local');
      if (!root) return null;
      let found = false;
      for (const child of root.children) if (new RegExp(`^rider:${a.audioId}(?::p)?(?::mesh)?$`).test(child.name)) {
        child.updateMatrixWorld(true); box.union(new THREE.Box3().setFromObject(child)); found = true;
      }
      // Atlas identity/bounds are established after NPC4 updates at render time.
      if (!found) return null;
    }
    return box;
  }
  function unseen(a, px, pz) {
    const v = view(), box = bounds(a);
    if (!v.known || !box || v.frustum.intersectsBox(box)) return false;
    const distance = (x, z) => Math.hypot(Math.max(box.min.x - x, 0, x - box.max.x), Math.max(box.min.z - z, 0, z - box.max.z));
    return distance(px, pz) > RESCUE.NEAR_M && distance(v.observer.x, v.observer.z) > RESCUE.NEAR_M;
  }
  const alpha = a => removed.has(a.audioId) ? 0 : fades.has(a) ? Math.max(0, 1 - (simTime - fades.get(a).at) / RESCUE.FADE_S) : 1;
  function patchMaterial(material) {
    if (materialBindings.has(material)) return;
    const existing = sharedMaterialBindings.get(material);
    if (existing) { existing.owners.add(materialOwner); materialBindings.set(material, existing); return; }
    const compile = material.onBeforeCompile, key = material.customProgramCacheKey, render = material.onBeforeRender, baseKey = key.call(material), shaders = new Set();
    let currentLoss = 0;
    const onCompile = function(shader, renderer) {
      compile.call(this, shader, renderer);
      if (!shader.vertexShader.includes('#include <common>') || !shader.fragmentShader.includes('#include <alphatest_fragment>')) throw Error('TRJAMS2 unsupported rider shader');
      shader.uniforms.uTrafficRescueLoss = { value: currentLoss };
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTrafficRescueLoss; varying float vTrafficRescueLoss;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTrafficRescueLoss=aTrafficRescueLoss;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTrafficRescueLoss; varying float vTrafficRescueLoss;').replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\nfloat rescueLoss=max(uTrafficRescueLoss,vTrafficRescueLoss);\nif(rescueLoss>0.0 && (rescueLoss>=1.0 || fract(dot(mod(floor(gl_FragCoord.xy),4.0),vec2(.25,.0625)))<rescueLoss)) discard;');
      shaders.add(shader);
    };
    const onRender = function(renderer, s, camera, geometry, object, group) {
      render.call(this, renderer, s, camera, geometry, object, group);
      currentLoss = objectLoss.get(object) ?? 0;
      for (const shader of shaders) shader.uniforms.uTrafficRescueLoss.value = currentLoss;
      // Reuse the composed program, uploading the per-object scalar each draw.
      this.needsUpdate = true;
    };
    const cache = () => baseKey + '|trjams2-rescue-v1';
    material.onBeforeCompile = onCompile; material.customProgramCacheKey = cache; material.onBeforeRender = onRender; material.needsUpdate = true;
    const reset = () => {
      if (material.onBeforeCompile === onCompile) material.onBeforeCompile = compile;
      if (material.onBeforeRender === onRender) material.onBeforeRender = render;
      if (material.customProgramCacheKey === cache) material.customProgramCacheKey = key;
      material.removeEventListener('dispose', onDispose); shaders.clear(); sharedMaterialBindings.delete(material); material.needsUpdate = true;
    };
    const onDispose = () => { for (const owner of binding.owners) owner.bindings.delete(material); binding.owners.clear(); reset(); };
    const binding = { compile, key, render, onCompile, onRender, cache, reset, owners: new Set([materialOwner]) };
    material.addEventListener('dispose', onDispose);
    materialBindings.set(material, binding); sharedMaterialBindings.set(material, binding);
  }
  function bindInstances(mesh, capacity, original = mesh.geometry) {
    let binding = instanceBindings.get(mesh);
    if (!binding) {
      const geometry = original.clone(), loss = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
      loss.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute('aTrafficRescueLoss', loss); mesh.geometry = geometry;
      const discard = () => {
        if (mesh.geometry === geometry) mesh.geometry = original;
        for (const key of ['aShirt', 'aShirt2', 'aOpt', 'aPhase', 'aWalk', 'aNpcRiderCell']) if (geometry.getAttribute(key) === original.getAttribute(key)) geometry.deleteAttribute(key);
        original.removeEventListener('dispose', discard); geometry.dispose(); instanceBindings.delete(mesh);
      };
      binding = { original, geometry, loss, ids: [], version: -1, discard }; instanceBindings.set(mesh, binding); original.addEventListener('dispose', discard);
    }
    for (const key of ['aShirt', 'aShirt2', 'aOpt', 'aPhase', 'aWalk', 'aNpcRiderCell']) if (original.getAttribute(key)) binding.geometry.setAttribute(key, original.getAttribute(key));
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) patchMaterial(material);
    return binding;
  }
  function renderGroup(g, index, a) {
    if (!totals || a.type === 'walk') return;
    const binding = bindInstances(g.mesh, g.cap, g.geo);
    binding.loss.setX(index, 1 - alpha(a)); binding.loss.needsUpdate = true;
  }
  function bindRiders() {
    const root = scene.getObjectByName('npc4_local');
    if (!root) return;
    const live = new Map(agents.map(a => [a.audioId, a]));
    for (const child of root.children) {
      const match = /^rider:(\d+)(?::p)?(?::mesh)?$/.exec(child.name);
      if (!match) continue;
      const id = Number(match[1]), a = live.get(id), loss = a ? 1 - alpha(a) : removed.has(id) ? 1 : 0;
      child.traverse(o => { if (!o.isMesh) return; objectLoss.set(o, loss); for (const m of Array.isArray(o.material) ? o.material : [o.material]) patchMaterial(m); });
    }
    const mesh = root.getObjectByName('npc4_riders_far');
    if (!mesh) return;
    const b = bindInstances(mesh, mesh.instanceMatrix.count), matrix = new THREE.Matrix4();
    if (b.version !== mesh.instanceMatrix.version || b.ids.length !== mesh.count) {
      const candidates = [];
      for (const a of agents) if (a.type === 'bike' && a.npc4Skinned && a.npc4RiderFar && !a.npc4RiderModel) for (const passenger of (a.opt | 0) & 1 ? [false, true] : [false]) {
        const p = a.renderPose ?? a, c = riderContacts(a.kind, passenger, 0), seed = a.audioId + (passenger ? 17 : 0), base = a.audioRole === 'V14' ? [1, 5, 0][seed % 3] : [2, 3][seed % 2];
        candidates.push({ id: a.audioId, x: Math.fround(p.x + Math.sin(p.h) * c.seat[2]), y: Math.fround(a.y + .22), z: Math.fround(p.z + Math.cos(p.h) * c.seat[2]), cell: 7 - base, passenger });
      }
      const used = new Set(); b.ids = [];
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix); const e = matrix.elements, cell = b.original.getAttribute('aNpcRiderCell');
        const matches = candidates.filter(c => c.x === e[12] && c.y === e[13] && c.z === e[14] && c.cell === cell.getY(i) && !used.has(c));
        if (matches.length !== 1) throw Error('TRJAMS2 atlas identity is missing or ambiguous');
        used.add(matches[0]); b.ids.push(matches[0].id);
      }
      b.version = mesh.instanceMatrix.version;
    }
    for (let i = 0; i < b.ids.length; i++) b.loss.setX(i, live.has(b.ids[i]) ? 1 - alpha(live.get(b.ids[i])) : removed.has(b.ids[i]) ? 1 : 0);
    b.loss.needsUpdate = true;
    for (const id of removed.keys()) if (!b.ids.includes(id)) removed.delete(id);
  }
  function installRenderHook() {
    if (sceneHook) return;
    previousSceneHook = scene.onBeforeRender;
    sceneHook = function(...args) {
      previousSceneHook.apply(this, args);
      try { bindRiders(); } catch (error) { stats().bindingFaults++; throw error; }
    };
    scene.onBeforeRender = sceneHook;
  }
  function finish(a, mode, isTurning) {
    if (!ambient(a)) { cancel(a, 'protected'); return; }
    const s = stats(); s.completed++; s[mode]++; if (isTurning) s.turning++;
    event(a, mode); debt[a.type].push(a.audioId); removed.set(a.audioId, pose(a)); fades.delete(a);
    jc.release(a); remove(a); rebuild();
  }
  function cancel(a, reason) { if (fades.delete(a)) event(a, 'cancel:' + reason); }
  function forget(a) { cancel(a, 'removed'); previous.delete(a); }
  function tick(logicMs, elapsed, player, camera, renderCamera) {
    if (disposed || frozen || !(elapsed > 0)) return;
    simTime = logicMs / 1000; frame = { player, camera, renderCamera };
    const live = new Set(agents), candidates = [];
    for (const a of agents) {
      const age = Number.isFinite(a.progressAt) ? (logicMs - a.progressAt) / 1000 : 0;
      const f = fades.get(a), progressed = f && (f.progressAt !== a.progressAt || f.e !== a.e || f.dir !== a.dir || Math.abs(a.s - f.s) >= 1 || (a.v ?? 0) > .05);
      if (f && (!ambient(a) || progressed || age < RESCUE.THRESHOLD_S)) { cancel(a, ambient(a) ? 'progress' : 'protected'); continue; }
      if (a.type === 'walk' || age < RESCUE.THRESHOLD_S || (a.v ?? 0) > .05 || !f && !jam(a, live)) continue;
      if (!ambient(a)) { if (!skipped.has(a)) { skipped.add(a); stats().protectedSkips++; event(a, 'protected'); } continue; }
      candidates.push(a);
    }
    candidates.sort((a, b) => a.audioId - b.audioId);
    for (const a of candidates) {
      let f = fades.get(a);
      if (!f) {
        stats().activations++; event(a, 'activate'); installRenderHook();
        const isTurning = turning(a);
        if (!isTurning && unseen(a, player.x, player.z)) { finish(a, 'hidden', false); continue; }
        f = { at: simTime, progressAt: a.progressAt, e: a.e, dir: a.dir, s: a.s, turning: isTurning }; fades.set(a, f);
      }
      if (simTime - f.at >= RESCUE.FADE_S - 1e-6) finish(a, 'faded', f.turning);
    }
    if (totals) { previous.clear(); for (const a of agents) previous.set(a, pose(a)); }
  }
  function spawnAllowed(a, px, pz, logicMs) {
    if (!debt[a.type]?.length) return true;
    if (frozen || !frame || logicMs <= simTime * 1000 || !unseen(a, px, pz)) return false;
    const e = graph.edges[a.e], [half, width] = dimensions(a);
    if (!e?.ys && world.roadNet?.surfaceAt) {
      const sh = Math.sin(a.h), ch = Math.cos(a.h);
      for (const u of [-half, half]) for (const v of [-width, width]) {
        const surface = world.roadNet.surfaceAt(a.x + sh * u + ch * v, a.z + ch * u - sh * v);
        if (!(surface > 0 && surface < .2)) return false;
      }
    }
    for (const b of agents) if (b !== a && !b.kill && sweptInto(a, previous.get(b) ?? pose(b), pose(b))) return false;
    for (const b of [...(world.props?.parkedCars ?? []), ...(world.props?.stalls ?? [])]) if (overlaps(a, { ...b, h: b.heading || 0, type: 'car', len: b.len || 4.4, hw: b.hw || .95 })) return false;
    return true;
  }
  function replacement(a, logicMs) {
    if (!debt[a.type]?.length) return;
    const id = debt[a.type].shift(); stats().replaced++; event({ audioId: id }, 'replaced', a.audioId, logicMs / 1000);
  }
  function cleanup() {
    disposed = true;
    if (sceneHook && scene.onBeforeRender === sceneHook) scene.onBeforeRender = previousSceneHook;
    for (const b of [...instanceBindings.values()]) b.discard();
    for (const [m, b] of materialBindings) {
      b.owners.delete(materialOwner); if (b.owners.size) continue;
      b.reset();
    }
    fades.clear(); instanceBindings.clear(); materialBindings.clear(); previous.clear(); removed.clear();
    return snapshot();
  }
  function snapshot() { return { ...(totals ?? { activations: 0, completed: 0, hidden: 0, faded: 0, turning: 0, protectedSkips: 0, replaced: 0, events: [], overflow: false, bindingFaults: 0 }), events: totals?.events.slice() ?? [], pending: debt.bike.length + debt.car.length, fading: fades.size, debt: { bike: debt.bike.slice(), car: debt.car.slice() } }; }
  return { adopt, tick, alpha, renderGroup, spawnAllowed, replacement, hasDebt: type => !!debt[type]?.length, forget, snapshot, cleanup };
}
