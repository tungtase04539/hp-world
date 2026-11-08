// Original N1 joint palette; no retargeting or changes to player adapters.
import * as THREE from 'three';
import { createPlayerHold } from '../player_hold.js';
import { linearPalette, materialConstants } from './packed_tint.js';

export const NPC5_JOINTS = Object.freeze(['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase', 'Spine02', 'Spine01', 'Spine', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'neck', 'Head', 'head_end', 'headfront', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand']);
export const NPC5_SOCKETS = Object.freeze([
  ['S_HEAD_TOP', 'Head', [0, .115, .005]], ['S_FACE', 'headfront', [0, .035, .010]],
  ['S_NECK', 'neck', [0, .040, .060]], ['S_CHEST', 'Spine02', [0, .060, .140]],
  ['S_BACK', 'Spine02', [0, .050, -.150]], ['S_SH_R', 'RightShoulder', [.060, .050, 0]],
  ['S_SH_L', 'LeftShoulder', [-.060, .050, 0]], ['S_RH', 'RightHand', [0, .065, 0]],
  ['S_LH', 'LeftHand', [0, .065, 0]], ['S_HIP_L', 'Hips', [-.180, 0, .020]],
  ['S_HIP_R', 'Hips', [.180, 0, .020]], ['S_FOREARM_L', 'LeftForeArm', [0, .120, .040]],
].map(([id, bone, offset]) => Object.freeze({ id, bone, offset: Object.freeze(offset) })));
const fail = code => { throw Error(code); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const nearMatrix = (a, b) => a.elements.every((v, i) => Math.abs(v - b.elements[i]) < 1e-6);
const flat = a => a?.isInterleavedBufferAttribute ? null : a?.array;
function component(a, i, c) { return a.getComponent(i, c); }
function identityMatrices() { return Array.from({ length: 24 }, () => new THREE.Matrix4()); }

export function selectNpc5Mesh(gltf, part) {
  const r = part.runtime ?? {}, candidates = [];
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    const association = gltf.parser?.associations?.get(o);
    if (r.node && o.name !== r.node) return;
    if (r.meshIndex !== undefined && association?.meshes !== r.meshIndex) return;
    if (r.primitive !== undefined && association?.primitives !== r.primitive) return;
    candidates.push(o);
  });
  if (candidates.length !== 1) fail(`NPC5_PART_MESH:${part.id}`);
  return candidates[0];
}
function canonicalSkeleton(mesh) {
  if (!mesh?.isSkinnedMesh || mesh.skeleton.bones.length !== 24 || new Set(mesh.skeleton.bones.map(b => b.name)).size !== 24 || NPC5_JOINTS.some(n => !mesh.skeleton.bones.some(b => b.name === n))) fail('NPC5_RIG_24');
  return NPC5_JOINTS.map(n => mesh.skeleton.bones.findIndex(b => b.name === n));
}
function tintAttributes(g, part) {
  const r = part.runtime ?? {}, count = g.attributes.position.count;
  const constant = (name, values) => {
    const a = new Float32Array(count * values.length);
    for (let i = 0; i < count; i++) a.set(values, i * values.length);
    g.setAttribute(name, new THREE.BufferAttribute(a, values.length));
  };
  const slots = r.slots ?? part.aSlot ?? [10, 4, 11, 3];
  if (slots.length !== 4 || slots.some(s => !Number.isInteger(s) || s < 0 || s > 15)) fail('NPC5_SLOT');
  const format = r.format ?? (part.materialClass === 'GarmentTint' ? 'garment' : 'part');
  if (!['garment', 'part'].includes(format)) fail('NPC5_PART_FORMAT');
  constant('aSlot', slots); constant('aFormat', [format === 'garment' ? 0 : 1]);
  const name = part.designId === 'trumpet' ? 'trumpet' : r.material ?? (part.kind === 'hair' ? 'hair' : 'skin');
  const constants = materialConstants(name);
  constant('aRough', r.roughness ?? Array(4).fill(constants.roughness)); constant('aMetal', r.metalness ?? Array(4).fill(constants.metalness));
  const effects = [...(r.effects ?? [0, 0, 0, 0])];
  if (!r.effects) {
    if (part.designId === 'O04') effects[0] = 3;
    if (name === 'silk') effects[2] = 1;
    if (name === 'reflective') effects[0] = 4;
    // Only the explicitly tagged cone emits; the flashlight casing is lit.
    if (part.designId === 'flashlight' && r.emissiveCone) effects[1] = 1;
  }
  const fixed = r.fixedHex ? linearPalette([...Array(13).fill('#EDE7DA'), ...r.fixedHex]).slice(13) : null;
  effects[3] = fixed ? 1 : 0;
  constant('aEffects', effects);
  for (const [i, name] of ['aFixedMain', 'aFixedDark', 'aFixedLight'].entries()) constant(name, fixed ? fixed[i].toArray() : [0, 0, 0]);
  // Producer emits metric pattern UV separately from the atlas rectangle.
  const pattern = g.getAttribute('_patternuv') ?? g.getAttribute('aPatternUv');
  g.setAttribute('aPatternUv', pattern?.clone() ?? g.attributes.uv.clone());
  for (const name of Object.keys(g.attributes)) if (name.startsWith('_')) g.deleteAttribute(name);
}

// Source helmetGeometry is shared by the vehicle renderer. Clone its positions
// and adapt this copy to PackedTint; never change or register its kit material.
export function prepareNpc5Helmet(source) {
  const g = source.clone(), count = g.attributes.position.count;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  tintAttributes(g, { kind: 'headwear', runtime: { material: 'hardhat', format: 'part', slots: [7, 2, 7, 7] } });
  g.getAttribute('aFormat').array.fill(2);
  return g;
}
function vertexBytes(g) {
  const arrays = new Set([g.index?.array, ...Object.values(g.attributes).map(a => a.array), ...Object.values(g.morphAttributes).flat().map(a => a.array)].filter(Boolean));
  return [...arrays].reduce((n, a) => n + a.byteLength, 0);
}

/** Concatenates vertices, never welds them. Reorders skin indices by NAME,
 * validates rest/binds, aligns morph names and preserves all delta channels.
 * Runtime group descriptors must agree per draw, otherwise the manifest cannot
 * meet the declared two/one draw contract and is rejected. */
export function mergeNpc5Parts(lease, { maxTextureSize = 4096 } = {}) {
  if (!Number.isSafeInteger(maxTextureSize) || maxTextureSize < 1) fail('NPC5_TEXTURE_SIZE');
  const live = lease.parts.filter(p => p.representation !== 'dropped' && !p.integratedInto);
  if (!live.length) fail('NPC5_EMPTY_GEOMETRY');
  const inputs = live.map(part => ({ part, gltf: lease.gltfs.get(part.file.path) }));
  for (const row of inputs) { if (!row.gltf) fail('NPC5_PART_BUFFER'); row.mesh = selectNpc5Mesh(row.gltf, row.part); }
  const first = inputs.find(r => r.mesh.isSkinnedMesh), skinned = !!first;
  if (!first && lease.lod !== 'proxy') fail('NPC5_RIG_MISSING');
  const ref = first?.mesh, refOrder = skinned ? canonicalSkeleton(ref) : [...Array(24).keys()], inverse = skinned ? refOrder.map(i => ref.skeleton.boneInverses[i]) : identityMatrices();
  if (first) first.gltf.scene.updateMatrixWorld(true);
  const referenceRest = skinned ? refOrder.map(i => ref.skeleton.bones[i].matrixWorld.clone()) : identityMatrices();
  const morphNames = [...new Set(inputs.flatMap(r => Object.keys(r.mesh.morphTargetDictionary ?? {})))].sort();
  const morphKinds = [...new Set(inputs.flatMap(r => Object.keys(r.mesh.geometry.morphAttributes)))].sort();
  const records = [], draws = new Map(), grips = []; let triangles = 0;
  for (const { part, mesh, gltf } of inputs) {
    const r = part.runtime ?? {}, skinned = mesh.isSkinnedMesh === true, order = skinned ? canonicalSkeleton(mesh) : refOrder;
    gltf.scene.updateMatrixWorld(true);
    if (skinned) {
      for (let i = 0; i < 24; i++) if (!nearMatrix(mesh.skeleton.boneInverses[order[i]], inverse[i]) || !nearMatrix(mesh.skeleton.bones[order[i]].matrixWorld, referenceRest[i])) fail('NPC5_RIG_BIND');
      if (!nearMatrix(mesh.bindMatrix, ref.bindMatrix) || !nearMatrix(mesh.matrixWorld, ref.matrixWorld)) fail('NPC5_MESH_SPACE');
    }
    const g = mesh.geometry.clone(), n = g.attributes.position?.count;
    if (!n || !g.attributes.normal || !g.attributes.uv || skinned && (!g.attributes.skinIndex || !g.attributes.skinWeight)) fail('NPC5_VERTEX_ATTRIBUTES');
    let rigidBone = 0;
    if (!skinned) {
      let into = mesh.matrixWorld.clone();
      if (ref) {
        const socket = NPC5_SOCKETS.find(s => s.id === (r.socket ?? part.sockets?.[0]));
        if (!socket) fail('NPC5_RIGID_SOCKET');
        rigidBone = NPC5_JOINTS.indexOf(socket.bone);
        const boneWorld = referenceRest[rigidBone], position = new THREE.Vector3(), rotation = new THREE.Quaternion(), scale = new THREE.Vector3();
        boneWorld.decompose(position, rotation, scale);
        position.add(new THREE.Vector3(...socket.offset).applyQuaternion(rotation));
        const socketWorld = new THREE.Matrix4().compose(position, rotation, new THREE.Vector3(1, 1, 1));
        if (r.twoHanded || part.sockets?.includes('S_RH') && part.sockets?.includes('S_LH')) {
          const grip = mesh.getObjectByName('grip_L') ?? gltf.scene.getObjectByName('grip_L');
          if (!grip) fail('NPC5_BH_GRIP_L');
          const contact = new THREE.Vector3().setFromMatrixPosition(socketWorld.clone().multiply(grip.matrixWorld));
          contact.applyMatrix4(boneWorld.clone().invert());
          grips.push({ id: part.id, bone: rigidBone, position: contact.toArray() });
        }
        into.premultiply(socketWorld).premultiply(ref.matrixWorld.clone().invert());
      }
      // Rigid props are expressed in metres at their socket. Bake that bind
      // placement before assigning one original joint; never stretch by N1's
      // centimetre armature scale or silently pin every prop to Hips.
      g.applyMatrix4(into);
      if (Object.keys(g.morphAttributes).length) fail('NPC5_RIGID_MORPHS');
    }
    const remap = skinned ? mesh.skeleton.bones.map(b => NPC5_JOINTS.indexOf(b.name)) : [rigidBone], indices = new Uint16Array(n * 4), weights = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let c = 0; c < 4; c++) {
        const j = skinned ? component(g.attributes.skinIndex, i, c) : 0, w = skinned ? component(g.attributes.skinWeight, i, c) : (c === 0 ? 1 : 0);
        if (!Number.isInteger(j) || j < 0 || j >= remap.length || !Number.isFinite(w) || w < 0 || w > 1) fail('NPC5_SKIN_WEIGHT');
        indices[i * 4 + c] = remap[j]; weights[i * 4 + c] = w; sum += w;
      }
      if (Math.abs(sum - 1) > .0001) fail('NPC5_SKIN_SUM');
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
    if (g.index.count % 3 || g.index.array.some(i => i >= n)) fail('NPC5_TRIANGLE_INDEX');
    if (part.triangles !== g.index.count / 3) fail('NPC5_TRIANGLE_DESCRIPTOR');
    triangles += g.index.count / 3;
    tintAttributes(g, part);
    for (const kind of morphKinds) {
      const base = g.attributes[kind];
      if (!base) fail('NPC5_MORPH_ATTRIBUTE');
      const old = g.morphAttributes[kind] ?? [];
      g.morphAttributes[kind] = morphNames.map(name => {
        const target = old[mesh.morphTargetDictionary?.[name]], a = new Float32Array(n * base.itemSize);
        if (target) for (let i = 0; i < n; i++) for (let c = 0; c < base.itemSize; c++) a[i * base.itemSize + c] = component(target, i, c) - (g.morphTargetsRelative ? 0 : component(base, i, c));
        return new THREE.BufferAttribute(a, base.itemSize);
      });
    }
    g.morphTargetsRelative = true;
    const group = lease.lod === 'l1' || lease.lod === 'proxy' ? 0 : (r.group ?? (r.format === 'garment' || part.materialClass === 'GarmentTint' ? 0 : 1));
    if (!Number.isSafeInteger(group) || group < 0) fail('NPC5_DRAW_GROUP');
    const draw = { maskId: r.maskId ?? part.maskTextureId ?? part.textureIds?.[0], lumaId: r.lumaId ?? part.lumaTextureId, patternId: r.patternId ?? part.patternTextureId, roughness: r.garmentRoughness, footRoughness: r.footRoughness, patternScale: r.patternScale, patternRect: r.patternRect, coverage: r.coverage };
    if (!draw.maskId || !part.textureIds.includes(draw.maskId)) fail('NPC5_DRAW_MASK');
    if ((r.format === 'garment' || part.materialClass === 'GarmentTint') && (!draw.lumaId || !part.textureIds.includes(draw.lumaId))) fail('NPC5_DRAW_LUMA');
    for (const id of [draw.lumaId, draw.patternId].filter(Boolean)) if (!part.textureIds.includes(id)) fail('NPC5_DRAW_DEPENDENCY');
    if (lease.look?.pattern && !['PT0', 'PT6'].includes(lease.look.pattern) && (r.format === 'garment' || part.materialClass === 'GarmentTint') && !draw.patternId) fail('NPC5_DRAW_PATTERN');
    if (draws.has(group) && JSON.stringify(draws.get(group)) !== JSON.stringify(draw)) fail('NPC5_DRAW_CONFLICT');
    draws.set(group, draw); records.push({ g, group, part });
  }
  const expected = lease.lod === 'l0' ? 2 : lease.lod === 'hero' ? null : 1;
  if (expected !== null && draws.size !== expected || lease.lod === 'hero' && (draws.size < 1 || draws.size > 8)) fail('NPC5_DRAW_COUNT');
  if (lease.lod === 'l0' && triangles > 8000 || lease.lod === 'l1' && triangles > 2000 || lease.lod === 'proxy' && triangles !== 4) fail('NPC5_TRIANGLE_BUDGET');
  records.sort((a, b) => a.group - b.group);
  const geometry = new THREE.BufferGeometry(), count = records.reduce((n, r) => n + r.g.attributes.position.count, 0);
  const attributeNames = Object.keys(records[0].g.attributes).sort();
  for (const r of records) if (Object.keys(r.g.attributes).sort().join() !== attributeNames.join()) fail('NPC5_ATTRIBUTE_DISCONTINUITY');
  for (const name of attributeNames) {
    const sample = records[0].g.attributes[name], size = sample.itemSize, output = name === 'skinIndex' ? new Uint16Array(count * size) : new Float32Array(count * size);
    let offset = 0;
    for (const { g } of records) {
      const a = g.attributes[name]; if (a.itemSize !== size) fail('NPC5_ATTRIBUTE_SIZE');
      for (let i = 0; i < a.count; i++) for (let c = 0; c < size; c++) output[offset++] = component(a, i, c);
    }
    geometry.setAttribute(name, new THREE.BufferAttribute(output, size));
  }
  const index = new Uint32Array(triangles * 3); let at = 0, offset = 0;
  const drawList = [], ranges = [];
  for (const { g, group, part } of records) {
    let d = drawList.findIndex(d => d.group === group);
    if (d < 0) { d = drawList.length; drawList.push({ group, ...draws.get(group) }); geometry.addGroup(at, 0, d); }
    for (let i = 0; i < g.index.count; i++) index[at + i] = g.index.getX(i) + offset;
    geometry.groups[d].count += g.index.count;
    ranges.push({ id: part.id, kind: part.kind, designId: part.designId, start: offset, count: g.attributes.position.count, indexStart: at, indexCount: g.index.count, runtime: part.runtime ?? {} });
    at += g.index.count; offset += g.attributes.position.count;
  }
  geometry.setIndex(new THREE.BufferAttribute(index, 1)); geometry.morphTargetsRelative = true;
  for (const kind of morphKinds) geometry.morphAttributes[kind] = morphNames.map((name, i) => {
    const size = records[0].g.attributes[kind].itemSize, data = new Float32Array(count * size); let at = 0;
    for (const { g } of records) { const a = g.morphAttributes[kind][i]; data.set(flat(a), at); at += a.array.length; }
    const a = new THREE.BufferAttribute(data, size); a.name = name; return a;
  });
  for (const { g } of records) g.dispose();
  geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  const morphStride = morphKinds.includes('color') ? 3 : morphKinds.includes('normal') ? 2 : 1;
  const morphWidth = Math.min(maxTextureSize, count * morphStride), morphHeight = Math.ceil(count * morphStride / morphWidth);
  return { geometry, draws: drawList, ranges, grips, triangles, lod: lease.lod, bytes: vertexBytes(geometry), skinned,
    // r186 packs float RGBA morph targets into a texture array on first draw.
    morphTextureBytes: morphNames.length ? morphWidth * morphHeight * 16 * morphNames.length : 0,
    morphNames, reference: first, jointOrder: refOrder, inverse, referenceRest,
    bindMatrix: ref?.bindMatrix?.clone() ?? new THREE.Matrix4(), meshMatrix: ref?.matrixWorld?.clone() ?? new THREE.Matrix4() };
}

function helmetVariant(visual, helmet, headIndex, maxTextureSize) {
  const tris = visual.merged.triangles + helmet.geometry.index.count / 3;
  const maxTris = visual.merged.lod === 'l1' ? 2000 : visual.merged.lod === 'l0' ? 8000 : Infinity;
  if (tris > maxTris) fail('NPC5_TRIANGLE_BUDGET');
  const geometry = visual.mesh.geometry.clone(), cover = helmet.geometry.clone();
  const bind = visual.merged.referenceRest[headIndex], p = new THREE.Vector3(), q = new THREE.Quaternion(), scale = new THREE.Vector3();
  bind.decompose(p, q, scale); p.add(new THREE.Vector3(0, .115, .005).applyQuaternion(q));
  const transform = new THREE.Matrix4().compose(p, q, new THREE.Vector3(.115, .112, .135));
  transform.premultiply(visual.merged.meshMatrix.clone().invert()); cover.applyMatrix4(transform);
  const oldCount = geometry.attributes.position.count, extraCount = cover.attributes.position.count;
  for (const [name, attr] of Object.entries(geometry.attributes)) {
    const input = cover.getAttribute(name), size = attr.itemSize, values = new attr.array.constructor((oldCount + extraCount) * size);
    values.set(attr.array);
    for (let i = 0; i < extraCount; i++) for (let c = 0; c < size; c++) {
      values[(oldCount + i) * size + c] = name === 'skinIndex' ? headIndex : name === 'skinWeight' ? (c === 0 ? 1 : 0) : input ? input.getComponent(i, c) : 0;
    }
    geometry.setAttribute(name, new THREE.BufferAttribute(values, size));
  }
  for (const [kind, targets] of Object.entries(geometry.morphAttributes)) geometry.morphAttributes[kind] = targets.map(attr => {
    const values = new Float32Array((oldCount + extraCount) * attr.itemSize); values.set(attr.array);
    const result = new THREE.BufferAttribute(values, attr.itemSize); result.name = attr.name; return result;
  });
  const addedIndices = cover.index?.count ?? extraCount, index = new Uint32Array(geometry.index.count + addedIndices);
  index.set(geometry.index.array);
  for (let i = 0; i < addedIndices; i++) index[geometry.index.count + i] = oldCount + (cover.index ? cover.index.getX(i) : i);
  geometry.setIndex(new THREE.BufferAttribute(index, 1)); geometry.groups.at(-1).count += addedIndices;
  cover.dispose();
  const kinds = Object.keys(geometry.morphAttributes), stride = kinds.includes('color') ? 3 : kinds.includes('normal') ? 2 : 1;
  const width = Math.min(maxTextureSize, (oldCount + extraCount) * stride), height = Math.ceil((oldCount + extraCount) * stride / width);
  return { geometry, morphBytes: visual.merged.morphNames.length * width * height * 16 };
}

/** Keep this rig for the actor lifetime. LOD meshes bind to its same skeleton. */
export function createNpc5Rig(merged, look, { holdFactory = createPlayerHold, reserveRuntime = () => () => {}, maxTextureSize = 4096 } = {}) {
  const source = merged.reference.gltf.scene, mapping = new Map();
  const reference = merged.reference.mesh, boneMap = new Map();
  const root = new THREE.Group(); root.name = 'npc5-rig';
  // Keep non-bone ancestors: N1 normalization lives on the armature parents.
  const needed = new Set();
  for (const bone of reference.skeleton.bones) for (let p = bone; p; p = p.parent) { needed.add(p); if (p === source) break; }
  function copyNode(node) {
    const out = node.isBone ? new THREE.Bone() : new THREE.Group(); out.name = node.name; out.position.copy(node.position); out.quaternion.copy(node.quaternion); out.scale.copy(node.scale); out.userData = structuredClone(node.userData);
    mapping.set(node, out); if (node.isBone) boneMap.set(out.name, out);
    for (const child of node.children) if (needed.has(child)) out.add(copyNode(child));
    return out;
  }
  root.add(copyNode(source));
  const bones = merged.jointOrder.map(i => mapping.get(reference.skeleton.bones[i]));
  if (bones.some(b => !b)) fail('NPC5_RIG_HIERARCHY');
  bones.forEach(b => boneMap.set(b.name, b));
  const skeleton = new THREE.Skeleton(bones, merged.inverse.map(m => m.clone()));
  root.updateMatrixWorld(true);
  const sockets = new Map(), inverseLinear = new THREE.Matrix3(), direction = new THREE.Vector3(), rotation = new THREE.Quaternion();
  for (const spec of NPC5_SOCKETS) {
    const bone = boneMap.get(spec.bone), socket = new THREE.Group(); socket.name = spec.id;
    direction.fromArray(spec.offset).applyQuaternion(bone.getWorldQuaternion(rotation));
    inverseLinear.setFromMatrix4(bone.matrixWorld).invert(); socket.position.copy(direction.applyMatrix3(inverseLinear));
    const scale = bone.getWorldScale(new THREE.Vector3()); socket.scale.set(1 / scale.x, 1 / scale.y, 1 / scale.z);
    socket.userData.gripDiameterM = spec.id === 'S_RH' || spec.id === 'S_LH' ? .023 : null;
    bone.add(socket); sockets.set(spec.id, socket);
  }
  const chains = ['Left', 'Right'].map((side, i) => ({ arm: boneMap.get(side + 'Arm'), fore: boneMap.get(side + 'ForeArm'), wrist: boneMap.get(side + 'Hand'), tip: sockets.get(i ? 'S_RH' : 'S_LH'), side: i ? -1 : 1 }));
  const hold = holdFactory(root, chains, { head: boneMap.get('Head'), neck: boneMap.get('neck'), torso: boneMap.get('Spine02') });
  const mixer = new THREE.AnimationMixer(root), clips = new Map(merged.reference.gltf.animations.map(c => [c.name, c]));
  // Retain only rig data after the initial asset lease ends. Keeping the merged
  // result in these closures would retain the first Hero GLB's entire scene.
  const sourceHeight = merged.reference.part.runtime?.sourceCrownHeightM ?? merged.reference.part.sourceCrownHeightM;
  const initialInverse = merged.inverse.map(m => m.clone()), initialRest = merged.referenceRest.map(m => m.clone());
  const saved = bones.map(b => ({ b, p: b.position.clone(), q: b.quaternion.clone(), s: b.scale.clone() }));
  const originalScale = root.scale.clone(); let applied = false, action = null, clipName = null, disposed = false, visual = null, currentLook = look;
  let helmet = null, helmetController = null, helmetPromise = null, epoch = 0, hairMode = 'compress', hair = null;
  const gripNodes = new Map();
  const restore = () => {
    hold.before();
    if (applied) for (const s of saved) { s.b.position.copy(s.p); s.b.quaternion.copy(s.q); s.b.scale.copy(s.s); }
    applied = false;
  };
  const save = () => { for (const s of saved) { s.p.copy(s.b.position); s.q.copy(s.b.quaternion); s.s.copy(s.b.scale); } applied = true; };
  function setLook(next) {
    currentLook = next;
    const height = next.runtime?.sourceCrownHeightM ?? sourceHeight ?? (next.heightM === undefined ? 1 : NaN);
    const target = next.heightM ?? height;
    if (!Number.isFinite(height) || !Number.isFinite(target) || !(height > 0) || !(target > 0)) fail('NPC5_CROWN_MEASUREMENT');
    root.scale.copy(originalScale).multiplyScalar(clamp(target / height, .9, 1.06));
  }
  setLook(look);
  function setVisual(next) {
    restoreHair();
    for (const node of gripNodes.values()) node.removeFromParent(); gripNodes.clear();
    if (!next) { visual?.mesh?.removeFromParent(); visual = null; return; }
    visual?.mesh?.removeFromParent(); visual = next;
    // The root and skeleton survive an LOD swap, but the replacement geometry
    // owns its own validated bind and mesh-space matrices.
    if (next.merged.skinned) {
      visual.mesh.bind(skeleton, next.merged.bindMatrix);
      visual.mesh.matrix.copy(next.merged.meshMatrix); visual.mesh.matrix.decompose(visual.mesh.position, visual.mesh.quaternion, visual.mesh.scale);
    }
    root.add(visual.mesh);
    for (const grip of next.merged.grips ?? []) {
      const node = new THREE.Group(); node.name = 'grip_L'; node.position.fromArray(grip.position);
      bones[grip.bone].add(node); gripNodes.set(grip.id, node);
    }
    if (helmet?.on) applyHair();
  }
  function update({ dt = 0, clip = clipName, hold: kin = null, walking = /^Walk|Run/.test(clip ?? ''), time = 0 } = {}) {
    if (disposed) return;
    restore();
    if (clip !== clipName) { action?.stop(); action = null; clipName = clip; if (clip) { const c = clips.get(clip); if (!c) fail(`NPC5_CLIP:${clip}`); action = mixer.clipAction(c).play(); } }
    const look = currentLook, elder = look.band === 'E', age80 = look.age >= 80 || look.extra?.age80;
    const gait = age80 ? .75 : elder ? .85 : look.band === 'M' ? .95 : 1;
    mixer.update(Math.max(0, dt) * gait); save();
    const rotate = (name, deg) => boneMap.get(name).rotateX(deg * Math.PI / 180);
    if (elder) { rotate('Spine', 4); rotate('Spine01', 3); rotate('neck', -6); rotate('LeftShoulder', 3); rotate('RightShoulder', 3); if (walking) { rotate('LeftLeg', 4); rotate('RightLeg', 4); } }
    else if (look.band === 'M') { rotate('Spine', 2); rotate('neck', -2); }
    if (age80) rotate('Spine02', 3);
    if (visual) {
      const weights = { ...(look.runtime?.faceMorphs ?? {}) }, build = { S: 'build_slim', H: 'build_heavy', A: 'build_athletic' }[look.build];
      if (build) weights[build] = .7;
      for (const [name, i] of Object.entries(visual.mesh.morphTargetDictionary ?? {})) visual.mesh.morphTargetInfluences[i] = clamp(weights[name] ?? 0, /^(eyeH|sag|build_)/.test(name) ? 0 : -.8, name.startsWith('build_') ? .7 : .8);
    }
    root.updateMatrixWorld(true);
    const grip = kin?.propId ? gripNodes.get(kin.propId) : kin?.twoHandProp?.getObjectByName('grip_L');
    if (kin?.propId || kin?.twoHandProp) {
      if (!grip) fail('NPC5_BH_GRIP_L');
      hold.apply({ ...kin, left: null, time }); // right hand drives first
      const target = root.worldToLocal(grip.getWorldPosition(new THREE.Vector3())).toArray();
      hold.before(); hold.apply({ ...kin, left: target, time });
    } else hold.apply(kin ? { ...kin, time } : null);
    root.updateMatrixWorld(true);
  }
  function restoreHair() {
    if (!hair) return;
    hair.mesh.geometry = hair.original; hair.geometry.dispose(); hair.release(); hair = null;
  }
  function applyHair() {
    restoreHair();
    if (!visual?.merged.skinned) return;
    const ranges = visual.merged.ranges.filter(r => r.kind === 'hair' || r.kind === 'headwear' && r.runtime.socket !== 'S_BACK');
    const original = visual.mesh.geometry, variant = helmetVariant(visual, helmet, NPC5_JOINTS.indexOf('Head'), maxTextureSize), geometry = variant.geometry;
    let release;
    try { release = reserveRuntime(variant.morphBytes); } catch (error) { geometry.dispose(); throw error; }
    const p = new THREE.Vector3(), into = new THREE.Matrix4().copy(visual.merged.referenceRest[NPC5_JOINTS.indexOf('Head')]);
    const position = new THREE.Vector3(), q = new THREE.Quaternion(), scale = new THREE.Vector3();
    into.decompose(position, q, scale); position.add(new THREE.Vector3(0, .115, .005).applyQuaternion(q));
    into.compose(position, q, new THREE.Vector3(1, 1, 1)).invert().multiply(visual.merged.meshMatrix);
    const out = into.clone().invert(); let changed = 0, hidden = 0;
    for (const r of ranges) {
      if (r.kind === 'headwear' && r.designId === 'W01') {
        const spec = NPC5_SOCKETS.find(s => s.id === 'S_BACK'), bone = NPC5_JOINTS.indexOf(spec.bone);
        const bp = new THREE.Vector3(), bq = new THREE.Quaternion(), bs = new THREE.Vector3();
        visual.merged.referenceRest[bone].decompose(bp, bq, bs); bp.add(new THREE.Vector3(...spec.offset).applyQuaternion(bq));
        const move = new THREE.Matrix4().compose(bp, bq, new THREE.Vector3(1, 1, 1));
        move.premultiply(visual.merged.meshMatrix.clone().invert()).multiply(into);
        const linear = new THREE.Matrix3().setFromMatrix4(move), normal = new THREE.Matrix3().getNormalMatrix(move);
        for (let i = r.start; i < r.start + r.count; i++) {
          p.fromBufferAttribute(geometry.attributes.position, i).applyMatrix4(move); geometry.attributes.position.setXYZ(i, p.x, p.y, p.z);
          p.fromBufferAttribute(geometry.attributes.normal, i).applyMatrix3(normal).normalize(); geometry.attributes.normal.setXYZ(i, p.x, p.y, p.z);
          geometry.attributes.skinIndex.setXYZW(i, bone, bone, bone, bone); geometry.attributes.skinWeight.setXYZW(i, 1, 0, 0, 0);
          for (const target of geometry.morphAttributes.position ?? []) { p.fromBufferAttribute(target, i).applyMatrix3(linear); target.setXYZ(i, p.x, p.y, p.z); }
        }
        continue;
      }
      if (r.kind === 'headwear' || hairMode === 'hide') {
        for (let i = r.indexStart; i < r.indexStart + r.indexCount; i++) geometry.index.setX(i, r.start);
        hidden += r.count; continue;
      }
      const a = geometry.attributes.position;
      for (let i = r.start; i < r.start + r.count; i++) {
        p.fromBufferAttribute(a, i).applyMatrix4(into);
        if (p.y < -.006) continue;
        const x = p.x / (.115 * .88), y = Math.max(0, p.y) / (.112 * .88), z = p.z / (.135 * .88), length = Math.hypot(x, y, z);
        if (length <= 1) continue;
        p.set(x / length * .115 * .88, y / length * .112 * .88, z / length * .135 * .88).applyMatrix4(out);
        a.setXYZ(i, p.x, p.y, p.z); changed++;
        // An authored hair morph must not push the covered vertex out again.
        for (const target of geometry.morphAttributes.position ?? []) target.setXYZ(i, 0, 0, 0);
      }
    }
    geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    visual.mesh.geometry = geometry; hair = { mesh: visual.mesh, original, geometry, release, changed, hidden, bytes: vertexBytes(geometry), morphBytes: variant.morphBytes };
  }
  async function setHelmet(on, { tier = 2, geometry: suppliedGeometry, material, hairMode: requestedHairMode = currentLook.runtime?.hairHelmet ?? 'compress' } = {}) {
    const token = ++epoch;
    if (disposed) return false;
    if (!on) { restoreHair(); helmetController?.(false); if (helmet) helmet.on = false; return true; }
    if (!['compress', 'hide'].includes(requestedHairMode)) fail('NPC5_HAIR_MODE');
    if (!helmet) {
      // Lazy import: helmet.js imports device/model code; never touch it during
      // NPC5 module import or until a caller explicitly requests a helmet.
      helmetPromise ??= suppliedGeometry ? Promise.resolve(suppliedGeometry) : import('../helmet.js').then(m => m.helmetGeometry(tier));
      const geometry = await helmetPromise;
      if (disposed || token !== epoch) return false;
      if (!material) fail('NPC5_HELMET_MATERIAL');
      helmet = { geometry: prepareNpc5Helmet(geometry), material, on: false };
    }
    if (token !== epoch) return false;
    hairMode = requestedHairMode;
    applyHair();
    helmet.on = true; helmetController?.(true, hairMode); return true;
  }
  function validate(nextMerged) {
    if (nextMerged.jointOrder.length !== 24 || nextMerged.jointOrder.some(i => !Number.isInteger(i) || i < 0 || i >= 24)) fail('NPC5_RIG_LOD_PALETTE');
    for (let i = 0; i < 24; i++) if (!nearMatrix(nextMerged.inverse[i], initialInverse[i]) || !nearMatrix(nextMerged.referenceRest[i], initialRest[i])) fail('NPC5_RIG_LOD_BIND');
    return true;
  }
  function applyMorphs() {
    if (!visual?.mesh?.morphTargetDictionary || !visual.mesh.morphTargetInfluences) return;
    const weights = { ...(currentLook.runtime?.faceMorphs ?? {}) }, build = { S: 'build_slim', H: 'build_heavy', A: 'build_athletic' }[currentLook.build];
    if (build) weights[build] = .7;
    for (const [name, i] of Object.entries(visual.mesh.morphTargetDictionary)) visual.mesh.morphTargetInfluences[i] = clamp(weights[name] ?? 0, /^(eyeH|sag|build_)/.test(name) ? 0 : -.8, name.startsWith('build_') ? .7 : .8);
  }
  return { root, skeleton, boneMap, sockets, clips, mixer, setLook, setVisual, update, validate, applyMorphs, setHelmet,
    setHelmetController(fn) { helmetController = fn; },
    info: () => ({ disposed, joints: bones.length, sockets: sockets.size, clip: clipName, scale: root.scale.toArray(), boneTextureBytes: skeleton.boneTexture?.image?.data?.byteLength ?? 0,
      helmet: !!helmet?.on, helmetTriangles: helmet?.on ? helmet.geometry.index.count / 3 : 0, helmetGeometryBytes: helmet ? vertexBytes(helmet.geometry) : 0,
      hair: hair ? { compressedVertices: hair.changed, hiddenVertices: hair.hidden, geometryBytes: hair.bytes, morphTextureBytes: hair.morphBytes } : null }),
    dispose() { if (disposed) return; disposed = true; ++epoch; restoreHair(); restore(); mixer.stopAllAction(); mixer.uncacheRoot(root); skeleton.dispose(); root.removeFromParent(); helmet?.geometry.dispose(); },
  };
}
