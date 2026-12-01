import * as THREE from 'three';
import { Kit, CH, PAL, ell, box, beam, kitMaterial } from './models_kit.js';
import { TIER } from './device.js';
import { equippedHelmet, helmetColor, helmetLOD, wearsHelmet } from './shared/helmets.js';
import { batchRiderGear } from './rider_gear.js'; // HELMET1

// Unit head: shell rim y=0, crown y=1, facing +Z. One existing veh-kit
// material path. HELMET1 batches the moving sockets in their owning scene.
const geometries = new Map();
export function helmetGeometry(tier = TIER) {
  const lod = helmetLOD(tier);
  if (!geometries.has(lod)) {
    const k = new Kit(), detailed = lod === 'detailed', n = detailed ? 12 : 8;
    k.add(ell([0, 0, 0], 1, 1, 1, n, detailed ? 4 : 3, 0, Math.PI / 2), { ch: CH.PAINT, r: .3 });
    // HELMET1: 156/78 triangles, including a thin chin strap on both tiers.
    k.add(detailed ? box(1.38, .075, .46, 0, .015, .99, .15)
      : new THREE.PlaneGeometry(1.38, .46).rotateX(-Math.PI / 2 + .15).translate(0, .015, .99), { ch: CH.PAINT, r: .65 });
    const dark = PAL.hair[0];
    if (detailed) {
      const liner = new THREE.CylinderGeometry(.96, .92, .09, n, 1, true).translate(0, -.03, 0);
      k.add(liner, { c: PAL.bot[1], r: .95 });
    }
    for (const side of [-1, 1]) k.add(beam([side * .94, -.015, .10], [side * .69, -1.17, .16], .065, .04), { c: dark, r: .95 });
    k.add(beam([-.69, -1.17, .16], [.69, -1.17, .16], .065, .04), { c: dark, r: .95 });
    const g = k.build();
    g.setAttribute('aOpt', new THREE.InstancedBufferAttribute(new Float32Array([0]), 1));
    for (const name of ['aShirt', 'aShirt2']) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array([1, 1, 1]), 3));
    geometries.set(lod, g);
  }
  return geometries.get(lod);
}

const covered = new WeakMap();
// Measure head-weighted vertices in the actor's neutral coordinate system,
// including baked hair. N1 bone units are centimetres; NPC/kit differ.
export function attachHelmet(actor, head, { tier = TIER, profile, seed, ownedGeometry = false } = {}) {
  if (!head) return null;
  // HELMET1: the actor root survives head/outfit rebuilds for this session.
  if (!Number.isFinite(seed)) {
    seed = 2166136261;
    for (const char of actor.uuid) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  }
  actor.updateMatrixWorld(true);
  const actorInverse = actor.matrixWorld.clone().invert(), rows = [], bounds = new THREE.Box3(), p = new THREE.Vector3();
  actor.traverse(m => {
    if (!m.isSkinnedMesh) return;
    const a = m.geometry.attributes, index = m.skeleton.bones.indexOf(head);
    if (index < 0 || !a.skinIndex || !a.skinWeight) return;
    const into = actorInverse.clone().multiply(head.matrixWorld).multiply(m.skeleton.boneInverses[index]).multiply(m.bindMatrix);
    const indices = [];
    for (let i = 0; i < a.position.count; i++) {
      let weight = 0;
      for (let j = 0; j < 4; j++) if (a.skinIndex.getComponent(i, j) === index) weight += a.skinWeight.getComponent(i, j);
      if (weight < .5) continue;
      p.fromBufferAttribute(a.position, i).applyMatrix4(into); bounds.expandByPoint(p); indices.push(i);
    }
    rows.push({ mesh: m, into, indices, headIndex: index });
  });
  // HELMET1: P1's exported head is blended mostly with its neck (Head never
  // reaches .5, even at the crown). Fit its upper head surface, not an empty
  // weight selection. Restrict this fallback above the head joint and to the
  // top 12 cm so a weak neck/torso influence cannot enlarge the helmet.
  if (bounds.isEmpty()) {
    const floor = head.getWorldPosition(new THREE.Vector3()).applyMatrix4(actorInverse).y;
    let crown = -Infinity;
    for (const row of rows) {
      const a = row.mesh.geometry.attributes; row.candidates = [];
      for (let i = 0; i < a.position.count; i++) {
        let weight = 0;
        for (let j = 0; j < 4; j++) if (a.skinIndex.getComponent(i, j) === row.headIndex) weight += a.skinWeight.getComponent(i, j);
        if (weight < .01) continue;
        p.fromBufferAttribute(a.position, i).applyMatrix4(row.into);
        if (p.y < floor) continue;
        crown = Math.max(crown, p.y); row.candidates.push(i);
      }
    }
    for (const row of rows) for (const i of row.candidates) {
      p.fromBufferAttribute(row.mesh.geometry.attributes.position, i).applyMatrix4(row.into);
      if (p.y < crown - .12) continue;
      bounds.expandByPoint(p); row.indices.push(i);
    }
  }
  if (bounds.isEmpty()) return null;
  const size = bounds.getSize(new THREE.Vector3()), center = bounds.getCenter(new THREE.Vector3());
  // The rim is about 10 cm below the crown. Preserve face and hair below it.
  const radius = new THREE.Vector3(Math.max(.085, size.x / 2 + .008), .112, Math.max(.105, size.z / 2 + .004));
  center.y = bounds.max.y - .095; center.z -= .008;
  const socket = new THREE.Group(); socket.name = 'traffic-helmet-socket';
  socket.position.copy(head.worldToLocal(actor.localToWorld(center.clone())));
  socket.quaternion.copy(head.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(actor.getWorldQuaternion(new THREE.Quaternion())));
  socket.scale.copy(actor.getWorldScale(new THREE.Vector3()).divide(head.getWorldScale(new THREE.Vector3()))).multiply(radius);
  head.add(socket);
  const mesh = new THREE.InstancedMesh(helmetGeometry(tier), kitMaterial({ name: 'veh', shirts: true, std: tier >= 2 }), 1);
  // HELMET1: head-local identity is NOT a static instance at world (0,0).
  mesh.userData.dyn = true; mesh.userData.noCull = true;
  mesh.name = 'traffic-helmet'; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.setMatrixAt(0, new THREE.Matrix4());
  mesh.setColorAt(0, new THREE.Color(helmetColor(profile, seed))); socket.add(mesh); socket.visible = false;
  // Share immutable attributes; only the compressed position needs another array.
  // NPC4 already owns its geometry, so swap positions on that same object.
  const swaps = rows.map(({ mesh: body, into, indices }) => {
    const original = body.geometry;
    let entry = ownedGeometry ? null : covered.get(original);
    if (!entry) {
      const g = ownedGeometry ? original : new THREE.BufferGeometry();
      if (!ownedGeometry) {
        g.index = original.index; g.attributes = { ...original.attributes };
        g.morphAttributes = original.morphAttributes; g.morphTargetsRelative = original.morphTargetsRelative;
        g.groups = original.groups.map(group => ({ ...group }));
        g.drawRange = { ...original.drawRange }; g.userData = { ...original.userData };
        g.boundingBox = original.boundingBox?.clone() ?? null;
        g.boundingSphere = original.boundingSphere?.clone() ?? null;
      }
      const a = original.attributes.position.clone(), out = into.clone().invert();
      let compressed = 0;
      for (const i of indices) {
        p.fromBufferAttribute(a, i).applyMatrix4(into);
        if (p.y < center.y - .006) continue;
        // The 8x3 low-tier dome is faceted inside its ideal ellipsoid.
        // Leave enough inset for those chords too, rather than exposing hair
        // through triangular gaps near the front of the simple shell.
        const inset = .84;
        const x = (p.x - center.x) / (radius.x * inset), y = Math.max(0, (p.y - center.y) / (radius.y * inset)), z = (p.z - center.z) / (radius.z * inset);
        const length = Math.hypot(x, y, z);
        if (length <= 1) continue;
        p.set(center.x + x / length * radius.x * inset, center.y + y / length * radius.y * inset, center.z + z / length * radius.z * inset).applyMatrix4(out);
        a.setXYZ(i, p.x, p.y, p.z); compressed++;
      }
      // Keep authored split normals exactly. A baked tangent belongs to the old
      // positions; without it Three derives the normal-map basis from position/UV.
      if (!ownedGeometry) { g.setAttribute('position', a); g.deleteAttribute('tangent'); }
      g.userData.helmetCompressed = compressed;
      entry = { geometry: g, position: a, refs: 0 };
      if (!ownedGeometry) covered.set(original, entry);
    }
    // Club masks can be added to the shared source after another rig cached it.
    for (const [name, attr] of Object.entries(original.attributes)) {
      if (name !== 'tangent' && !entry.geometry.hasAttribute(name)) entry.geometry.setAttribute(name, attr);
    }
    entry.refs++; return { body, original, entry, position: original.attributes.position, tangent: original.attributes.tangent };
  });
  function swap(s, show) {
    if (!ownedGeometry) { s.body.geometry = show ? s.entry.geometry : s.original; return; }
    const g = s.original, position = show ? s.entry.position : s.position;
    if (g.attributes.position === position) return;
    // Release the outgoing GPU buffers before replacing an owned attribute;
    // otherwise the compressed position survives actor disposal in WebGLAttributes.
    g.dispose(); g.setAttribute('position', position);
    if (!show && s.tangent) g.setAttribute('tangent', s.tangent);
    else g.deleteAttribute('tangent');
  }
  let on = false, started = 0, disposed = false, currentColor = helmetColor(profile, seed);
  // HELMET1: wardrobe extras can attach after the async head/helmet rebuild.
  // Baked hair uses the reversible position cover; separate hats are stowed.
  const headwear = new Map();
  const coverHeadwear = child => {
    if (!on || child === socket || !(child.userData?.headwear || /^(?:nq-cap-socket|hat|cap)$/.test(child.name))) return;
    if (!headwear.has(child)) headwear.set(child, child.visible);
    child.visible = false;
  };
  const addedHeadwear = event => coverHeadwear(event.child);
  const restoreHeadwear = () => { for (const [child, visible] of headwear) child.visible = visible; headwear.clear(); };
  head.addEventListener('childadded', addedHeadwear);
  const paint = new THREE.Color();
  // A subtle 6% settle within 120ms; never shrinks inside the covered hair.
  mesh.onBeforeRender = () => {
    const scale = 1 + .06 * (1 - Math.min(1, (performance.now() - started) / 120));
    if (mesh.scale.x !== scale) { mesh.scale.setScalar(scale); mesh.updateMatrixWorld(true); }
  };
  const gearBatch = batchRiderGear(actor, mesh);
  return {
    mesh, socket, fit: { center, radius },
    set(state, nextProfile = profile) {
      if (disposed) return;
      gearBatch.bind();
      const next = wearsHelmet(state);
      profile = nextProfile;
      const color = helmetColor(profile, seed);
      if (color !== currentColor) { currentColor = color; mesh.setColorAt(0, paint.setHex(color)); mesh.instanceColor.needsUpdate = true; }
      if (next === on) return;
      on = next; socket.visible = on;
      if (on) for (const child of head.children) coverHeadwear(child); else restoreHeadwear();
      if (on) {
        const reduced = globalThis.document?.documentElement?.dataset?.pcMotion === 'reduce' || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        started = performance.now() - (reduced ? 120 : 0); mesh.scale.setScalar(reduced ? 1 : 1.06);
      }
      for (const s of swaps) swap(s, on);
    },
    status: () => ({ on, id: equippedHelmet(profile).id, lod: helmetLOD(tier), compressed: swaps.reduce((n, s) => n + s.entry.geometry.userData.helmetCompressed, 0) }),
    syncAttributes() {
      // A club uniform may add its immutable clothing mask while mounted.
      // Both reversible position variants must retain that same classification.
      for (const { body, original, entry } of swaps) for (const [name, attr] of Object.entries(body.geometry.attributes)) {
        if (!original.hasAttribute(name)) original.setAttribute(name, attr);
        if ((name !== 'tangent' || ownedGeometry) && !entry.geometry.hasAttribute(name)) entry.geometry.setAttribute(name, attr);
      }
    },
    dispose() {
      if (disposed) return; disposed = true; head.removeEventListener('childadded', addedHeadwear); restoreHeadwear(); gearBatch.dispose(); socket.removeFromParent(); mesh.dispose();
      for (const s of swaps) { swap(s, false);
        if (--s.entry.refs === 0 && !ownedGeometry) { s.entry.geometry.dispose(); covered.delete(s.original); } }
    },
  };
}
