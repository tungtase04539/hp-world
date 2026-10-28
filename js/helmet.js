import * as THREE from 'three';
import { Kit, CH, PAL, ell, box, beam, kitMaterial } from './models_kit.js';
import { TIER } from './device.js';
import { equippedHelmet, helmetColor, helmetLOD, wearsHelmet } from './shared/helmets.js';

// Unit head: shell rim y=0, crown y=1, facing +Z. One existing veh-kit
// InstancedMesh/program, count=1, per wearer. All parts share geometry/material.
const geometries = new Map();
export function helmetGeometry(tier = TIER) {
  const lod = helmetLOD(tier);
  if (!geometries.has(lod)) {
    const k = new Kit(), detailed = lod === 'detailed', n = detailed ? 20 : 10;
    k.add(ell([0, 0, 0], 1, 1, 1, n, detailed ? 8 : 4, 0, Math.PI / 2), { ch: CH.PAINT, r: .3 });
    k.add(box(1.38, .075, .46, 0, .015, .99, .15), { ch: CH.PAINT, r: .65 });
    if (detailed) {
      const dark = PAL.hair[0];
      // Inward liner lip and a rounded rim; opaque, no transparency variant.
      const rim = new THREE.TorusGeometry(1, .035, 4, n).rotateX(Math.PI / 2);
      k.add(rim, { c: dark, r: .85 });
      const liner = new THREE.CylinderGeometry(.96, .92, .09, n, 1, true).translate(0, -.03, 0);
      k.add(liner, { c: PAL.bot[1], r: .95 });
      for (const side of [-1, 1]) {
        k.add(beam([side * .91, -.015, -.27], [side * .69, -1.17, .16], .065, .04), { c: dark, r: .95 });
        k.add(beam([side * .94, -.015, .29], [side * .69, -1.17, .16], .065, .04), { c: dark, r: .95 });
      }
      k.add(beam([-.69, -1.17, .16], [.69, -1.17, .16], .065, .04), { c: dark, r: .95 });
    }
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
export function attachHelmet(actor, head, { tier = TIER, profile, seed } = {}) {
  if (!head) return null;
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
      for (let j = 0; j < 4; j++) if (a.skinIndex.array[i * 4 + j] === index) weight += a.skinWeight.array[i * 4 + j];
      if (weight < .5) continue;
      p.fromBufferAttribute(a.position, i).applyMatrix4(into); bounds.expandByPoint(p); indices.push(i);
    }
    rows.push({ mesh: m, into, indices });
  });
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
  mesh.name = 'traffic-helmet'; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.setMatrixAt(0, new THREE.Matrix4());
  mesh.setColorAt(0, new THREE.Color(helmetColor(profile, seed))); socket.add(mesh); socket.visible = false;
  // Reversible geometry swap, cached across N1 clones. No per-frame vertex work,
  // shared source positions/morphs/UVs remain untouched. NPC owned clones release it.
  const swaps = rows.map(({ mesh: body, into, indices }) => {
    const original = body.geometry;
    let entry = covered.get(original);
    if (!entry) {
      const g = original.clone(), a = g.attributes.position, out = into.clone().invert();
      let compressed = 0;
      for (const i of indices) {
        p.fromBufferAttribute(a, i).applyMatrix4(into);
        if (p.y < center.y - .006) continue;
        // The 10x4 low-tier dome is faceted inside its ideal ellipsoid.
        // Leave enough inset for those chords too, rather than exposing hair
        // through triangular gaps near the front of the simple shell.
        const inset = .88;
        const x = (p.x - center.x) / (radius.x * inset), y = Math.max(0, (p.y - center.y) / (radius.y * inset)), z = (p.z - center.z) / (radius.z * inset);
        const length = Math.hypot(x, y, z);
        if (length <= 1) continue;
        p.set(center.x + x / length * radius.x * inset, center.y + y / length * radius.y * inset, center.z + z / length * radius.z * inset).applyMatrix4(out);
        a.setXYZ(i, p.x, p.y, p.z); compressed++;
      }
      g.computeVertexNormals(); g.computeBoundingSphere(); g.userData.helmetCompressed = compressed;
      entry = { geometry: g, refs: 0 }; covered.set(original, entry);
    }
    entry.refs++; return { body, original, entry };
  });
  let on = false, started = 0, disposed = false, currentColor = helmetColor(profile, seed);
  const paint = new THREE.Color();
  // A subtle 6% settle within 120ms; never shrinks inside the covered hair.
  mesh.onBeforeRender = () => {
    const scale = 1 + .06 * (1 - Math.min(1, (performance.now() - started) / 120));
    if (mesh.scale.x !== scale) { mesh.scale.setScalar(scale); mesh.updateMatrixWorld(true); }
  };
  return {
    mesh, socket, fit: { center, radius },
    set(state, nextProfile = profile) {
      if (disposed) return;
      const next = wearsHelmet(state);
      profile = nextProfile;
      const color = helmetColor(profile, seed);
      if (color !== currentColor) { currentColor = color; mesh.setColorAt(0, paint.setHex(color)); mesh.instanceColor.needsUpdate = true; }
      if (next === on) return;
      on = next; socket.visible = on;
      if (on) {
        const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        started = performance.now() - (reduced ? 120 : 0); mesh.scale.setScalar(reduced ? 1 : 1.06);
      }
      for (const s of swaps) s.body.geometry = on ? s.entry.geometry : s.original;
    },
    status: () => ({ on, id: equippedHelmet(profile).id, lod: helmetLOD(tier), compressed: swaps.reduce((n, s) => n + s.entry.geometry.userData.helmetCompressed, 0) }),
    syncAttributes() {
      // A club uniform may add its immutable clothing mask while mounted.
      // Both reversible position variants must retain that same classification.
      for (const { body, original, entry } of swaps) for (const [name, attr] of Object.entries(body.geometry.attributes)) {
        if (!original.hasAttribute(name)) original.setAttribute(name, attr);
        if (!entry.geometry.hasAttribute(name)) entry.geometry.setAttribute(name, attr);
      }
    },
    dispose() {
      if (disposed) return; disposed = true; socket.removeFromParent(); mesh.dispose();
      for (const s of swaps) { if (s.body.geometry === s.entry.geometry) s.body.geometry = s.original;
        if (--s.entry.refs === 0) { s.entry.geometry.dispose(); covered.delete(s.original); } }
    },
  };
}
