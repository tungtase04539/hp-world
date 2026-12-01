import * as THREE from 'three';
import { createPlayerHold } from '../player_hold.js';
import { NPC5_MORPHS, npc5Surface } from './packed_tint.js';

export const NPC5_JOINTS = Object.freeze(['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase',
  'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase', 'Spine02', 'Spine01', 'Spine', 'LeftShoulder',
  'LeftArm', 'LeftForeArm', 'LeftHand', 'neck', 'Head', 'head_end', 'headfront', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand']);
export const NPC5_SOCKETS = Object.freeze([
  ['S_HEAD_TOP', 'Head', [0, .115, .005]], ['S_FACE', 'headfront', [0, .035, .010]],
  ['S_NECK', 'neck', [0, .040, .060]], ['S_CHEST', 'Spine02', [0, .060, .140]],
  ['S_BACK', 'Spine02', [0, .050, -.150]], ['S_SH_R', 'RightShoulder', [.060, .050, 0]],
  ['S_SH_L', 'LeftShoulder', [-.060, .050, 0]], ['S_RH', 'RightHand', [0, 0, 0]],
  ['S_LH', 'LeftHand', [0, 0, 0]], ['S_HIP_L', 'Hips', [-.180, 0, .020]],
  ['S_HIP_R', 'Hips', [.180, 0, .020]], ['S_FOREARM_L', 'LeftForeArm', [0, .120, .040]],
]);
const check = (v, code) => { if (!v) throw Error(code); };
const closeMatrix = (a, b) => a.elements.every((v, i) => Math.abs(v - b.elements[i]) <= 1e-5);

/** Copy the complete transform hierarchy; never clone a live skeleton per LOD. */
export function createNpc5Rig({ source, root, look, kit, holdFactory = createPlayerHold, acquireHelmet, sockets = NPC5_SOCKETS }) {
  const mesh = (() => { let found; source.scene.traverse(m => { if (!found && m.isSkinnedMesh) found = m; }); return found; })();
  check(mesh && mesh.skeleton.bones.length === 24 && NPC5_JOINTS.every(n => mesh.skeleton.bones.some(b => b.name === n)), 'NPC5_RIG_PALETTE');
  const clone = source.scene.clone(true), byName = new Map(); clone.traverse(o => { if (o.isBone) byName.set(o.name, o); });
  const copiedMeshes = []; clone.traverse(o => { if (o.isMesh) copiedMeshes.push(o); });
  for (const o of copiedMeshes) o.removeFromParent();
  clone.name = 'npc5-rig'; root.add(clone);
  const bones = NPC5_JOINTS.map(name => byName.get(name));
  const skeleton = new THREE.Skeleton(bones, NPC5_JOINTS.map(n => mesh.skeleton.boneInverses[mesh.skeleton.bones.findIndex(b => b.name === n)].clone()));
  skeleton.computeBoneTexture();
  const bindMatrix = mesh.bindMatrix.clone();
  root.updateMatrixWorld(true);
  const socketRows = sockets;
  sockets = new Map();
  // Convert metres by the inverse linear source matrix, including .01 bone scale.
  clone.updateMatrixWorld(true);
  const rootQ = root.getWorldQuaternion(new THREE.Quaternion());
  const rootScale = root.getWorldScale(new THREE.Vector3());
  for (const [id, name, offset, space] of socketRows) {
    const bone = byName.get(name), socket = new THREE.Group(); socket.name = id;
    const relative = root.matrixWorld.clone().invert().multiply(bone.matrixWorld), linear = new THREE.Matrix3().setFromMatrix4(relative).invert();
    socket.position.fromArray(offset);
    if (space !== 'joint-local') socket.position.applyMatrix3(linear);
    socket.quaternion.copy(bone.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(rootQ));
    socket.scale.copy(rootScale).divide(bone.getWorldScale(new THREE.Vector3()));
    bone.add(socket); sockets.set(id, socket);
  }
  clone.updateMatrixWorld(true);
  const restSockets = new Map([...sockets].map(([id, socket]) => [id, root.matrixWorld.clone().invert().multiply(socket.matrixWorld)]));
  const chains = ['Left', 'Right'].map((s, i) => ({ arm: byName.get(s + 'Arm'), fore: byName.get(s + 'ForeArm'), wrist: byName.get(s + 'Hand'),
    tip: sockets.get(i ? 'S_RH' : 'S_LH'), side: i ? -1 : 1 }));
  let hold;
  try {
    hold = holdFactory(root, chains, { head: byName.get('Head'), neck: byName.get('neck'), torso: byName.get('Spine02') });
    check(typeof hold?.before === 'function' && typeof hold?.apply === 'function', 'NPC5_HOLD_CONTRACT');
  } catch (error) { skeleton.dispose(); clone.removeFromParent(); throw error; }
  const mixer = new THREE.AnimationMixer(clone), actions = new Map(); let action, clipName = null, visualMeshes = [], ageApplied = false, disposed = false, helmet = null, helmetLease;
  const sampled = bones.map(b => ({ b, q: b.quaternion.clone(), p: b.position.clone(), s: b.scale.clone() }));
  let crown = source.scene.userData?.n2SharedBody?.crownHeightM ?? (look.sex === 'F' || look.sex === 'female' ? 1.630000114440918 : 1.75);
  source.scene.traverse(m => { if (m.isSkinnedMesh && m.geometry.userData.npc5Crown) crown = m.geometry.userData.npc5Crown; });
  const scale = THREE.MathUtils.clamp((look.heightM ?? crown) / crown, .9, 1.06); clone.scale.multiplyScalar(scale);
  function before() {
    hold.before(); if (!ageApplied) return;
    for (const s of sampled) { s.b.quaternion.copy(s.q); s.b.position.copy(s.p); s.b.scale.copy(s.s); } ageApplied = false;
  }
  function update(frame = {}) {
    if (disposed) return;
    before();
    if (frame.clip && frame.clip !== clipName) {
      const clip = source.animations.find(c => c.name === frame.clip); check(clip, 'NPC5_CLIP_NOT_FOUND');
      action?.stop(); action = actions.get(frame.clip) ?? mixer.clipAction(clip); actions.set(frame.clip, action); action.reset().play(); clipName = frame.clip;
    }
    const gait = look.age >= 80 || look.extra?.age80 ? .75 : look.band === 'E' ? .85 : look.band === 'M' ? .95 : 1;
    mixer.update(Math.max(0, frame.dt ?? 0) * gait);
    for (const s of sampled) { s.q.copy(s.b.quaternion); s.p.copy(s.b.position); s.s.copy(s.b.scale); } ageApplied = true;
    const tilt = (name, degrees) => byName.get(name).rotateX(degrees * Math.PI / 180);
    if (look.band === 'M') { tilt('Spine', 2); tilt('neck', -2); }
    if (look.band === 'E') {
      tilt('Spine', 4); tilt('Spine01', 3); tilt('neck', -6); tilt('LeftShoulder', 3); tilt('RightShoulder', 3);
      if (/walk/i.test(frame.clip ?? clipName ?? '')) { tilt('LeftLeg', 4); tilt('RightLeg', 4); }
      if (look.age >= 80 || look.extra?.age80) tilt('Spine02', 3);
    }
    const face = kit?.faces?.find(f => f.id === look.face)?.morphs ?? look.morphs ?? {};
    const build = { S: 'build_slim', H: 'build_heavy', A: 'build_athletic' }[look.build];
    for (const m of visualMeshes) if (m.morphTargetDictionary) {
      for (const [name, i] of Object.entries(m.morphTargetDictionary)) {
        if (!NPC5_MORPHS.includes(name)) {
          if (frame.morphs?.[name] !== undefined) {
            check(Number.isFinite(frame.morphs[name]), 'NPC5_MORPH_VALUE'); m.morphTargetInfluences[i] = frame.morphs[name];
          }
          continue;
        }
        const value = frame.morphs?.[name] ?? (name.startsWith('build_') ? name === build ? .7 : 0 : face[name] ?? 0);
        m.morphTargetInfluences[i] = THREE.MathUtils.clamp(value, ['eyeH', 'sag'].includes(name) || name.startsWith('build_') ? 0 : -.8, name.startsWith('build_') ? .7 : .8);
      }
    }
    root.updateMatrixWorld(true);
    let kin = frame.hold ? { ...frame.hold, left: frame.hold.left && [...frame.hold.left], right: frame.hold.right && [...frame.hold.right] } : null;
    const bh = visualMeshes.find(m => m.userData.npc5TwoHanded);
    if (bh) {
      // Place the driving right hand before measuring the prop's second grip.
      // apply() removes its own previous overlay, so the final application stays
      // relative to the sampled clip/age pose rather than accumulating twice.
      hold.apply(kin); root.updateMatrixWorld(true);
      const grip = bh.getObjectByName('grip_L'); check(grip || bh.userData.npc5GripBind, 'NPC5_BH_GRIP_L');
      const joint = bh.userData.npc5GripJoint ?? 23;
      const p = bh.userData.npc5GripBind ? bh.userData.npc5GripBind.clone().applyMatrix4(bindMatrix)
        .applyMatrix4(skeleton.boneInverses[joint]).applyMatrix4(bones[joint].matrixWorld) : grip.getWorldPosition(new THREE.Vector3());
      root.worldToLocal(p); kin = { ...kin, left: p.toArray() };
    }
    // The actual hold API removes its prior overlay before sampling, then applies.
    hold.apply(kin);
    root.updateMatrixWorld(true); skeleton.update();
    if (frame.riding !== undefined) setRiding(!!frame.riding);
  }
  function clearHelmet() { helmet?.removeFromParent(); helmet = null; helmetLease?.release(); helmetLease = null; }
  function setMeshes(meshes) {
    visualMeshes = meshes;
    if (!meshes.some(m => m.userData.npc5Part?.lod === 'hero')) clearHelmet();
  }
  function setRiding(riding) {
    if (!helmet && riding && acquireHelmet && !visualMeshes.some(m => m.userData.npc5Part?.designId === 'helmet') && visualMeshes.some(m => m.userData.npc5Part?.lod === 'hero')) {
      // The existing helper is injected to avoid importing the global vehicle kit.
      const material = visualMeshes.flatMap(m => [m.material].flat()).find(m => m?.userData.npc5Tint?.format === 'PartTint');
      check(material, 'NPC5_HELMET_PART_TINT');
      helmetLease = acquireHelmet();
      if (helmetLease) {
        helmet = new THREE.Mesh(helmetLease.value[0], material); helmet.name = 'npc5-helmet'; helmet.scale.set(.095, .112, .112); sockets.get('S_HEAD_TOP').add(helmet);
      }
    }
    if (helmet) helmet.visible = riding;
    for (const m of visualMeshes) {
      const d = m.userData.npc5Part;
      if (d?.kind === 'headwear') {
        if (d.designId === 'helmet') { m.visible = riding; continue; }
        if (d.designId === 'W01') { const socket = sockets.get(riding ? 'S_BACK' : 'S_HEAD_TOP'); if (m.parent !== socket) socket.add(m); }
        else m.visible = !riding;
      }
      if (d?.kind === 'hair') {
        const rule = kit?.hair?.find(h => h.id === d.designId)?.helmet ?? 'compress';
        m.visible = !riding || rule !== 'hide';
        // Merged/skinned parts use the per-vertex reversible riding deltas.
        if (!m.isSkinnedMesh) m.scale.y = riding && rule === 'compress' ? .7 : 1;
      }
    }
  }
  function compatible(gltf) {
    let found = false;
    gltf.scene.traverse(m => { if (!m.isSkinnedMesh) return; found = true;
      check(m.skeleton.bones.length === 24 && new Set(m.skeleton.bones.map(b => b.name)).size === 24
        && m.skeleton.bones.every((b, i) => NPC5_JOINTS.includes(b.name) && closeMatrix(m.skeleton.boneInverses[i], skeleton.boneInverses[NPC5_JOINTS.indexOf(b.name)]))
        && closeMatrix(m.bindMatrix, bindMatrix), 'NPC5_INCOMPATIBLE_BIND');
    });
    return found;
  }
  return { root, clone, skeleton, bindMatrix, sockets, restSockets, byName, source, update, setMeshes, compatible,
    info: () => ({ joints: bones.length, sockets: sockets.size, scale, gait: look.age >= 80 ? .75 : look.band === 'E' ? .85 : look.band === 'M' ? .95 : 1, clip: clipName,
      extraCalls: helmet?.visible ? 1 : 0, extraTriangles: helmet?.visible ? (helmet.geometry.index?.count ?? helmet.geometry.attributes.position.count) / 3 : 0 }),
    dispose() { if (disposed) return; disposed = true; before(); mixer.stopAllAction(); mixer.uncacheRoot(clone); skeleton.dispose(); clone.removeFromParent(); clearHelmet(); } };
}

function sourceMeshes(part) {
  const result = []; part.gltf.scene.traverse(m => { if (m.isMesh) result.push(m); }); return result;
}
export function npc5DetachedParts(parts, lod = 'hero') {
  return lod === 'hero' ? parts.flatMap(part => sourceMeshes(part).filter(mesh => !mesh.isSkinnedMesh && part.descriptor.socket).map(mesh => ({ part, mesh }))) : [];
}
function constant(geometry, name, values, count) {
  const array = new Float32Array(count * values.length); for (let i = 0; i < count; i++) array.set(values, i * values.length);
  geometry.setAttribute(name, new THREE.BufferAttribute(array, values.length));
}

/** Attribute concatenation only: never weld UV, morph or skin discontinuities. */
export function mergeNpc5Parts(parts, { rig, lod, layers = new Map(), kit } = {}) {
  const rows = [], detached = [];
  const morphNames = [...NPC5_MORPHS, ...new Set(parts.flatMap(sourceMeshes)
    .flatMap(mesh => Object.keys(mesh.morphTargetDictionary ?? {})).filter(name => !NPC5_MORPHS.includes(name)).sort())];
  for (const part of parts) {
    const d = part.descriptor;
    rig?.compatible(part.gltf);
    for (const mesh of sourceMeshes(part)) {
      const g = mesh.geometry.clone(), count = g.attributes.position.count;
      check(g.attributes.normal && g.attributes.uv, 'NPC5_MERGE_ATTRIBUTES');
      if (!mesh.isSkinnedMesh) {
        if (d.socket && lod === 'hero') { detached.push({ part, mesh }); g.dispose(); continue; }
        if (d.socket && rig && lod !== 'proxy') {
          const socket = rig.restSockets.get(d.socket), joint = NPC5_SOCKETS.find(s => s[0] === d.socket)?.[1];
          check(socket && joint, 'NPC5_SOCKET');
          mesh.updateWorldMatrix(true, false);
          const into = rig.bindMatrix.clone().invert().multiply(socket).multiply(mesh.matrixWorld);
          g.applyMatrix4(into);
          constant(g, 'skinIndex', [NPC5_JOINTS.indexOf(joint), 0, 0, 0], count);
          constant(g, 'skinWeight', [1, 0, 0, 0], count);
          if (d.twoHanded) {
            const grip = part.gltf.scene.getObjectByName('grip_L'); check(grip, 'NPC5_BH_GRIP_L');
            const point = grip.getWorldPosition(new THREE.Vector3()).applyMatrix4(socket).applyMatrix4(rig.bindMatrix.clone().invert());
            g.userData.npc5Grip = { point: point.toArray(), joint: NPC5_JOINTS.indexOf(joint) };
          }
        } else if (lod !== 'proxy') failRigid();
      }
      if (mesh.isSkinnedMesh) {
        check(mesh.skeleton.bones.length === 24 && new Set(mesh.skeleton.bones.map(b => b.name)).size === 24, 'NPC5_SKIN_24');
        const a = g.attributes.skinIndex, w = g.attributes.skinWeight; check(a && w, 'NPC5_SKIN_ATTRIBUTES');
        const remap = mesh.skeleton.bones.map(b => NPC5_JOINTS.indexOf(b.name)); check(remap.every(n => n >= 0), 'NPC5_SKIN_PALETTE');
        for (let v = 0; v < count; v++) {
          let sum = 0; for (let c = 0; c < 4; c++) {
            const index = a.getComponent(v, c), weight = w.getComponent(v, c);
            check(Number.isInteger(index) && index >= 0 && index < 24 && Number.isFinite(weight) && weight >= 0, 'NPC5_SKIN_WEIGHT');
            a.setComponent(v, c, remap[index]); sum += weight;
          }
          check(Math.abs(sum - 1) <= .0001, 'NPC5_SKIN_WEIGHT_SUM');
        }
      }
      constant(g, 'aSlot', d.slots ?? [10, 4, 11, 3], count);
      const surface = npc5Surface(d, kit);
      constant(g, 'aSurface', surface, count); constant(g, 'aLayer', [layers.get(d.id) ?? 0], count);
      constant(g, 'aPropIndex', [d.propIndex ?? 0], count);
      constant(g, 'aSheen', [d.material === 'silk' || d.designId === 'G13' && ['garment', 'classB'].includes(d.kind) ? .3 : 0], count);
      const hairMode = kit?.hair?.find(h => h.id === d.designId)?.helmet ?? 'compress';
      const wear = d.kind === 'hair' ? hairMode === 'hide' ? 2 : 1 : d.kind === 'headwear' && d.designId !== 'helmet' ? d.designId === 'W01' ? 4 : 3 : 0;
      constant(g, 'aWear', [wear], count);
      const delta = new Float32Array(count * 3), normalDelta = new Float32Array(count * 3);
      if (wear && rig) {
        const p = new THREE.Vector3(), q = new THREE.Vector3(), n = new THREE.Vector3();
        const head = new THREE.Vector3().setFromMatrixPosition(rig.restSockets.get('S_HEAD_TOP')).add(new THREE.Vector3(0, -.095, 0));
        const toBack = rig.restSockets.get('S_BACK').clone().multiply(rig.restSockets.get('S_HEAD_TOP').clone().invert());
        const normalMatrix = new THREE.Matrix3().getNormalMatrix(toBack);
        for (let v = 0; v < count; v++) {
          p.fromBufferAttribute(g.attributes.position, v); q.copy(p);
          if (wear === 1 && p.y >= head.y - .006) {
            const x = (p.x - head.x) / (.095 * .88), y = Math.max(0, (p.y - head.y) / (.112 * .88)), z = (p.z - head.z) / (.112 * .88), length = Math.hypot(x, y, z);
            if (length > 1) q.set(head.x + x / length * .095 * .88, head.y + y / length * .112 * .88, head.z + z / length * .112 * .88);
          }
          if (wear === 4) {
            q.applyMatrix4(toBack); n.fromBufferAttribute(g.attributes.normal, v); const old = n.clone(); n.applyNormalMatrix(normalMatrix).sub(old).toArray(normalDelta, v * 3);
          }
          q.sub(p).toArray(delta, v * 3);
        }
      }
      g.setAttribute('aRideDelta', new THREE.BufferAttribute(delta, 3)); g.setAttribute('aRideNormalDelta', new THREE.BufferAttribute(normalDelta, 3));
      if (!g.attributes.aPatternUV) {
        const a = new Float32Array(count * 2), p = g.attributes.position, n = g.attributes.normal;
        for (let v = 0; v < count; v++) {
          const axis = [Math.abs(n.getX(v)), Math.abs(n.getY(v)), Math.abs(n.getZ(v))];
          const dominant = axis.indexOf(Math.max(...axis));
          a[v * 2] = dominant === 0 ? p.getZ(v) : p.getX(v); a[v * 2 + 1] = dominant === 1 ? p.getZ(v) : p.getY(v);
        }
        g.setAttribute('aPatternUV', new THREE.BufferAttribute(a, 2));
      }
      if (d.uvTransform) {
        const [sx, sy, ox, oy] = d.uvTransform, uv = g.attributes.uv;
        for (let i = 0; i < count; i++) uv.setXY(i, uv.getX(i) * sx + ox, uv.getY(i) * sy + oy);
      }
      if (!g.index) g.setIndex(Array.from({ length: count }, (_, i) => i));
      const names = mesh.morphTargetDictionary ?? {}, relative = g.morphTargetsRelative;
      // Align the union by name, preserving every source target and attribute.
      // Source UV/skin/morph boundaries remain separate vertices.
      for (const kind of new Set(['position', ...Object.keys(g.morphAttributes)])) {
        const original = g.morphAttributes[kind], base = g.attributes[kind];
        g.morphAttributes[kind] = morphNames.map(name => {
          const a = original?.[names[name]], data = new Float32Array(count * 3);
          if (a) for (let v = 0; v < count; v++) for (let c = 0; c < 3; c++) data[v * 3 + c] = a.getComponent(v, c) - (relative ? 0 : base.getComponent(v, c));
          const attr = new THREE.BufferAttribute(data, 3); attr.name = name; return attr;
        });
      }
      g.morphTargetsRelative = true;
      rows.push({ geometry: g, descriptor: d, group: lod === 'l0' ? (d.page === 'A' ? 0 : 1) : 0 });
    }
  }
  rows.sort((a, b) => a.group - b.group);
  const total = rows.reduce((n, r) => n + r.geometry.attributes.position.count, 0), merged = new THREE.BufferGeometry();
  check(total > 0, 'NPC5_MERGE_EMPTY');
  const names = new Set(rows.flatMap(r => Object.keys(r.geometry.attributes)));
  let vertexOffset = 0, indexOffset = 0; const indices = [];
  for (const name of names) {
    const sample = rows.find(r => r.geometry.attributes[name]).geometry.attributes[name], data = new Float32Array(total * sample.itemSize); let offset = 0;
    for (const row of rows) {
      const a = row.geometry.attributes[name]; check(a && a.itemSize === sample.itemSize, 'NPC5_ATTRIBUTE_DISCONTINUITY');
      for (let v = 0; v < a.count; v++) for (let c = 0; c < a.itemSize; c++) data[offset++] = a.getComponent(v, c);
    }
    merged.setAttribute(name, new THREE.BufferAttribute(data, sample.itemSize));
  }
  for (const row of rows) {
    const g = row.geometry; for (const v of g.index.array) indices.push(v + vertexOffset);
    merged.addGroup(indexOffset, g.index.count, row.group); indexOffset += g.index.count; vertexOffset += g.attributes.position.count;
  }
  merged.setIndex(indices);
  // Exactly one contiguous range for each L0 page; one range for L1.
  const groups = new Map(); for (const g of merged.groups) { const old = groups.get(g.materialIndex); if (old) old.count += g.count; else groups.set(g.materialIndex, { ...g }); }
  merged.groups = [...groups.values()];
  for (const kind of new Set(rows.flatMap(r => Object.keys(r.geometry.morphAttributes)))) {
    merged.morphAttributes[kind] = morphNames.map((name, i) => {
      const out = new Float32Array(total * 3); let at = 0;
      for (const row of rows) { const a = row.geometry.morphAttributes[kind]?.[i]; if (a) out.set(a.array, at); at += row.geometry.attributes.position.count * 3; }
      const attr = new THREE.BufferAttribute(out, 3); attr.name = name; return attr;
    });
  }
  merged.morphTargetsRelative = true;
  merged.userData.npc5Parts = rows.map(r => ({ id: r.descriptor.id, kind: r.descriptor.kind, designId: r.descriptor.designId }));
  merged.userData.npc5Grip = rows.find(r => r.geometry.userData.npc5Grip)?.geometry.userData.npc5Grip;
  merged.computeBoundingSphere(); for (const r of rows) r.geometry.dispose();
  return { geometry: merged, detached };
}
function failRigid() { throw Error('NPC5_RIGID_SOCKET_REQUIRED'); }
