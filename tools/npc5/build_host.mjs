// NPC5 host entry point. Import is inert; filesystem/process tools load on use.
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readGlb } from '../lib/glb_io.mjs';

export const FAMILIES = Object.freeze(['body', 'pilot', 'garments', 'hair', 'overlays', 'headwear', 'props_a', 'props_b']);
export const FACE = Object.freeze('jawW faceL cheek noseW noseB browR eyeH eyeS lipF chin sag'.split(' '));
export const BUILD = Object.freeze(['build_slim', 'build_heavy', 'build_athletic']);
export const LIMIT_MM = Object.freeze({ jawW: 8, faceL: 6, cheek: 5, noseW: 4, noseB: 3, browR: 3, eyeH: 2.5, eyeS: 1.5, lipF: 2, chin: 4, sag: 5 });
export const JOINT_NAMES = Object.freeze(['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase', 'Spine02', 'Spine01', 'Spine', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'neck', 'Head', 'head_end', 'headfront', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand']);
const MULTIPLIERS = { build_slim: [.94, .97], build_heavy: [1.10, 1.03], build_athletic: [1.02, 1.05] };
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const requireValue = (condition, message) => { if (!condition) throw new Error(message); };
const COMPONENTS = { 5120: [1, 'getInt8'], 5121: [1, 'getUint8'], 5122: [2, 'getInt16'], 5123: [2, 'getUint16'], 5125: [4, 'getUint32'], 5126: [4, 'getFloat32'] };
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export function morphRange(name) {
  requireValue(FACE.includes(name) || BUILD.includes(name), `MORPH_UNKNOWN: ${name}`);
  return BUILD.includes(name) ? [0, .7] : [['eyeH', 'sag'].includes(name) ? 0 : -.8, .8];
}

export function validateMorphWeights(weights) {
  requireValue(weights && typeof weights === 'object' && !Array.isArray(weights), 'MORPH_WEIGHTS');
  for (const [name, value] of Object.entries(weights)) {
    const [min, max] = morphRange(name);
    requireValue(Number.isFinite(value) && value >= min && value <= max, `MORPH_RANGE: ${name}`);
  }
  return true;
}

export function heightScale(targetMetres, bindCrownMetres) {
  requireValue(Number.isFinite(targetMetres) && targetMetres > 0 && Number.isFinite(bindCrownMetres) && bindCrownMetres > 0, 'HEIGHT_MEASUREMENT');
  return Math.max(.90, Math.min(1.06, targetMetres / bindCrownMetres));
}

export function parseBody(bytes) {
  const model = readGlb(bytes), { json, bin } = model;
  requireValue(json.buffers?.length === 1 && !json.buffers[0].uri && !json.extensionsRequired?.length, 'BODY_EXTERNAL_OR_COMPRESSED');
  const cache = new Map();
  function data(index) {
    if (cache.has(index)) return cache.get(index);
    const a = json.accessors?.[index], v = json.bufferViews?.[a?.bufferView];
    const component = COMPONENTS[a?.componentType], width = WIDTH[a?.type];
    requireValue(a && v && !a.sparse && !v.extensions && v.buffer === 0 && component && width && Number.isSafeInteger(a.count) && a.count > 0, 'ACCESSOR_LAYOUT');
    const [size, getter] = component, stride = v.byteStride ?? size * width;
    const start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), end = start + (a.count - 1) * stride + size * width;
    requireValue(Number.isSafeInteger(start) && start >= 0 && stride >= size * width && end <= bin.length && end <= (v.byteOffset ?? 0) + v.byteLength, 'ACCESSOR_BOUNDS');
    const values = new Float64Array(a.count * width), raw = Buffer.alloc(a.count * width * size);
    const view = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < width; k++) {
      const offset = start + i * stride + k * size;
      let value = view[getter](offset, true);
      if (a.normalized) value = Math.max(-1, value / ({ 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType]));
      requireValue(Number.isFinite(value), 'NONFINITE_ATTRIBUTE');
      values[i * width + k] = value;
      bin.copy(raw, (i * width + k) * size, offset, offset + size);
    }
    const result = { a, width, values, raw }; cache.set(index, result); return result;
  }
  return { ...model, data };
}

export function auditRig(source, body) {
  const a = source.json, b = body.json, sa = a.skins?.[0], sb = b.skins?.[0];
  requireValue(a.skins?.length === 1 && b.skins?.length === 1, 'RIG_SKIN_COUNT');
  requireValue(same(sa, sb), 'RIG_PALETTE');
  const names = sb.joints.map(i => b.nodes[i]?.name);
  requireValue(same(names, JOINT_NAMES), 'RIG_JOINT_ORDER');
  requireValue(same(a.nodes, b.nodes), 'RIG_REST_OR_HIERARCHY');
  requireValue(source.data(sa.inverseBindMatrices).raw.equals(body.data(sb.inverseBindMatrices).raw), 'RIG_BIND');
  requireValue(same(a.animations, b.animations), 'RIG_CLIPS');
  for (const animation of a.animations ?? []) for (const sampler of animation.samplers) for (const key of ['input', 'output']) {
    requireValue(source.data(sampler[key]).raw.equals(body.data(sampler[key]).raw), 'RIG_CLIP_SAMPLES');
  }
  return { joints: names.length, inverseBindSha256: sha(body.data(sb.inverseBindMatrices).raw), clips: (b.animations ?? []).map(a => a.name), maxBindError: 0 };
}

export function seamSourceIds(model) {
  const p = model.json.meshes[0].primitives[0], pos = model.data(p.attributes.POSITION).values;
  const joints = model.data(p.attributes.JOINTS_0).values, weights = model.data(p.attributes.WEIGHTS_0).values;
  const identity = new Set(['Head', 'head_end', 'headfront', 'neck', 'LeftHand', 'RightHand'].map(n => JOINT_NAMES.indexOf(n)));
  const weld = [], table = new Map();
  for (let i = 0; i < pos.length; i += 3) {
    const key = [pos[i], pos[i + 1], pos[i + 2]].map(v => Math.round(v * 1e6)).join(',');
    if (!table.has(key)) table.set(key, table.size); weld.push(table.get(key));
  }
  const selected = Array.from({ length: pos.length / 3 }, (_, i) => {
    let weight = 0; for (let k = 0; k < 4; k++) if (identity.has(joints[i * 4 + k])) weight += weights[i * 4 + k]; return weight > .30;
  });
  const index = model.data(p.indices).values, edges = new Map();
  for (let at = 0; at < index.length; at += 3) {
    const tri = [...index.subarray(at, at + 3)], keep = tri.some(i => selected[i]);
    for (let k = 0; k < 3; k++) {
      const u = weld[tri[k]], v = weld[tri[(k + 1) % 3]], key = u < v ? `${u},${v}` : `${v},${u}`;
      edges.set(key, (edges.get(key) ?? 0) | (keep ? 1 : 2));
    }
  }
  const boundary = new Set();
  for (const [key, flags] of edges) if (flags === 3) for (const value of key.split(',')) boundary.add(+value);
  return { seams: selected.map((_, i) => i).filter(i => boundary.has(weld[i])), identity: selected.map((v, i) => v ? i : -1).filter(i => i >= 0) };
}

function sectionGirth(position, indices, height, torso) {
  const rows = [];
  for (let at = 0; at < indices.length; at += 3) {
    if (torso && ![0, 1, 2].every(k => torso[indices[at + k]])) continue;
    const q = [0, 1, 2].map(k => [...position.subarray(indices[at + k] * 3, indices[at + k] * 3 + 3)]);
    for (let k = 0; k < 3; k++) {
      const a = q[k], b = q[(k + 1) % 3];
      if (!(a[1] <= height && height < b[1] || b[1] <= height && height < a[1])) continue;
      const t = (height - a[1]) / (b[1] - a[1]), x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t;
      if (Math.abs(x) < .23) rows.push([x, z]);
    }
  }
  rows.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const chain = values => { const hull = []; for (const p of values) { while (hull.length > 1 && cross(hull.at(-2), hull.at(-1), p) <= 0) hull.pop(); hull.push(p); } return hull.slice(0, -1); };
  const hull = chain(rows).concat(chain([...rows].reverse()));
  requireValue(hull.length >= 3, 'GIRTH_EMPTY_SECTION');
  return hull.reduce((s, p, i) => s + Math.hypot(p[0] - hull[(i + 1) % hull.length][0], p[1] - hull[(i + 1) % hull.length][1]), 0);
}

export function measureBuilds(model, crown, identityIds = []) {
  const primitive = model.json.meshes[0].primitives[0], mesh = model.json.meshes[0];
  const pos = model.data(primitive.attributes.POSITION).values, indices = model.data(primitive.indices).values, identity = new Set(identityIds), measures = {};
  const js = model.data(primitive.attributes.JOINTS_0).values, ws = model.data(primitive.attributes.WEIGHTS_0).values;
  const torsoJoints = new Set(['Hips', 'Spine02', 'Spine01', 'Spine', 'LeftUpLeg', 'RightUpLeg'].map(n => JOINT_NAMES.indexOf(n)));
  const torso = Array.from({ length: pos.length / 3 }, (_, i) => { let w = 0; for (let k = 0; k < 4; k++) if (torsoJoints.has(js[i * 4 + k])) w += ws[i * 4 + k]; return w > .5; });
  const band = Array.from({ length: pos.length / 3 }, (_, i) => i).filter(i => pos[i * 3 + 1] > crown * .76 && pos[i * 3 + 1] < crown * .79 && !identity.has(i));
  const width = points => { let lo = Infinity, hi = -Infinity; for (const i of band) { lo = Math.min(lo, points[i * 3]); hi = Math.max(hi, points[i * 3]); } requireValue(hi > lo, 'SHOULDER_EMPTY'); return hi - lo; };
  for (const name of BUILD) {
    const delta = model.data(primitive.targets[mesh.extras.targetNames.indexOf(name)].POSITION).values;
    const moved = Float64Array.from(pos, (v, i) => v + .7 * delta[i]);
    measures[name] = {};
    for (const [label, t] of [['chest', .69], ['waist', .58], ['hip', .51]]) measures[name][label] = sectionGirth(moved, indices, crown * t, torso) / sectionGirth(pos, indices, crown * t, torso);
    measures[name].shoulder = width(moved) / width(pos);
  }
  return measures;
}

// Audit the welded source + cap union. A closed standalone shell is insufficient.
function auditScalpUnion(model, primitive, cap, seamPairs, source, removed) {
  const table = new Map();
  const weld = values => {
    const ids = [];
    for (let at = 0; at < values.length; at += 3) {
      const key = [0, 1, 2].map(k => Math.round(values[at + k] * 1e6)).join(',');
      if (!table.has(key)) table.set(key, table.size);
      ids.push(table.get(key));
    }
    return ids;
  };
  const sw = weld(model.data(primitive.attributes.POSITION).values), cw = weld(model.data(cap.attributes.POSITION).values);
  const edges = new Map(), sourceUse = new Map(), capUse = new Map(), sourceRows = [], capRows = [];
  const parent = cw.map((_, i) => i), root = i => parent[i] === i ? i : (parent[i] = root(parent[i]));
  const firstCap = new Map();
  for (const [i, v] of cw.entries()) { if (firstCap.has(v)) parent[root(i)] = root(firstCap.get(v)); else firstCap.set(v, i); }
  const use = (map, w, i) => { if (!map.has(w)) map.set(w, new Set()); map.get(w).add(i); };
  function scan(part, ids, kind, uses, rows) {
    const index = model.data(part.indices).values;
    for (let at = 0; at < index.length; at += 3) {
      const original = [...index.subarray(at, at + 3)], tri = original.map(i => ids[i]); rows.push(tri);
      if (kind === 1) for (let k = 1; k < 3; k++) parent[root(original[k])] = root(original[0]);
      for (let k = 0; k < 3; k++) {
        use(uses, tri[k], original[k]);
        const a = tri[k], b = tri[(k + 1) % 3], key = a < b ? a + ',' + b : b + ',' + a;
        if (!edges.has(key)) edges.set(key, { counts: [0, 0], directions: [0, 0], ends: [a, b] });
        const edge = edges.get(key); edge.counts[kind]++; edge.directions[kind] += a < b ? 1 : -1;
      }
    }
  }
  scan(primitive, sw, 0, sourceUse, sourceRows); scan(cap, cw, 1, capUse, capRows);
  const originalEdges = new Map();
  const originalPrimitive = source.json.meshes[0].primitives[0], originalIndex = source.data(originalPrimitive.indices).values;
  for (let at = 0; at < originalIndex.length; at += 3) for (let k = 0; k < 3; k++) {
    const a = sw[originalIndex[at + k]], b = sw[originalIndex[at + (k + 1) % 3]], key = a < b ? a + ',' + b : b + ',' + a;
    if (!originalEdges.has(key)) originalEdges.set(key, { count: 0, flags: 0, ends: [a, b] });
    const edge = originalEdges.get(key); edge.count++; edge.flags |= removed.has(at / 3) ? 2 : 1;
  }
  const cutEdges = [...originalEdges.entries()].filter(([key, e]) => e.flags === 3 && edges.get(key)?.counts[0] === 1);
  const unmatchedCutEdges = cutEdges.filter(([key]) => edges.get(key)?.counts[1] !== 1).length;
  let boundaryEdges = 0, nonManifoldEdges = 0, windingMismatchEdges = 0, joinedEdges = 0;
  let unionBoundaryEdges = 0, unionNonManifoldEdges = 0, unionWindingErrors = 0;
  const joinVertices = new Set(), attached = new Set(), examples = [];
  for (const [key, edge] of edges) {
    const [s, c] = edge.counts;
    if (s + c === 1) unionBoundaryEdges++;
    if (s + c > 2) unionNonManifoldEdges++;
    if (s + c === 2 && edge.directions[0] + edge.directions[1] !== 0) unionWindingErrors++;
    if (!c) continue;
    if (s + c === 1) boundaryEdges++;
    if (s + c > 2) nonManifoldEdges++;
    if (s + c === 2 && edge.directions[0] + edge.directions[1] !== 0) windingMismatchEdges++;
    if (s === 1 && c === 1) {
      joinedEdges++;
      for (const v of edge.ends) { joinVertices.add(v); for (const i of capUse.get(v)) attached.add(root(i)); }
    }
    if ((s + c !== 2 || edge.directions[0] + edge.directions[1] !== 0) && examples.length < 12) examples.push({ edge: key, source: s, cap: c });
  }
  let degenerateCapTriangles = 0, duplicateCapTriangles = 0;
  const capKeys = new Set(), capIndex = model.data(cap.indices).values, capPoints = model.data(cap.attributes.POSITION).values;
  for (let at = 0; at < capIndex.length; at += 3) {
    const ids = [...capIndex.subarray(at, at + 3)], key = ids.map(i => cw[i]).sort((a, b) => a - b).join(',');
    if (capKeys.has(key)) duplicateCapTriangles++; capKeys.add(key);
    const [a, b, c] = ids.map(i => [...capPoints.subarray(i * 3, i * 3 + 3)]);
    const u = b.map((v, k) => v - a[k]), v = c.map((value, k) => value - a[k]);
    const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (cross.reduce((sum, value) => sum + value * value, 0) <= 1e-16) degenerateCapTriangles++;
  }
  const components = new Set([...capUse.values()].flatMap(ids => [...ids].map(root)));
  const detachedComponents = [...components].filter(i => !attached.has(i)).length;
  const covered = new Set(seamPairs.map(([ci, si]) => cw[ci] === sw[si] ? sw[si] : -1));
  const missingSeamVertices = [...joinVertices].filter(i => !covered.has(i)).length;
  let maxNormalAngleRad = 0, maxSourceJoinNormalAngleRad = 0, nonManifoldJoinVertices = 0, unionNonManifoldVertices = 0;
  const sn = model.data(primitive.attributes.NORMAL).values, cn = model.data(cap.attributes.NORMAL).values;
  const links = new Map([...new Set([...sourceRows, ...capRows].flat())].map(v => [v, new Map()]));
  for (const tri of [...sourceRows, ...capRows]) for (let k = 0; k < 3; k++) {
    const link = links.get(tri[k]); if (!link) continue;
    const a = tri[(k + 1) % 3], b = tri[(k + 2) % 3];
    if (!link.has(a)) link.set(a, []); if (!link.has(b)) link.set(b, []);
    link.get(a).push(b); link.get(b).push(a);
  }
  for (const [v, link] of links) {
    const seen = new Set(), todo = [link.keys().next().value];
    while (todo.length) { const i = todo.pop(); if (seen.has(i)) continue; seen.add(i); for (const nb of link.get(i) ?? []) todo.push(nb); }
    if ([...link.values()].some(n => n.length !== 2) || seen.size !== link.size) {
      unionNonManifoldVertices++; if (joinVertices.has(v)) nonManifoldJoinVertices++;
    }
    if (!joinVertices.has(v)) continue;
    for (const si of sourceUse.get(v)) for (const sj of sourceUse.get(v)) {
      const a = [...sn.subarray(si * 3, si * 3 + 3)], b = [...sn.subarray(sj * 3, sj * 3 + 3)];
      const norm = Math.hypot(...a) * Math.hypot(...b);
      const cosine = norm > 0 ? a.reduce((sum, value, k) => sum + value * b[k], 0) / norm : -1;
      maxSourceJoinNormalAngleRad = Math.max(maxSourceJoinNormalAngleRad, Math.acos(Math.max(-1, Math.min(1, cosine))));
    }
    for (const si of sourceUse.get(v)) for (const ci of capUse.get(v)) {
      const a = [...sn.subarray(si * 3, si * 3 + 3)], b = [...cn.subarray(ci * 3, ci * 3 + 3)];
      const norm = Math.hypot(...a) * Math.hypot(...b);
      const cosine = norm > 0 ? a.reduce((sum, value, k) => sum + value * b[k], 0) / norm : -1;
      maxNormalAngleRad = Math.max(maxNormalAngleRad, Math.acos(Math.max(-1, Math.min(1, cosine))));
    }
  }
  const capBoundaryVertices = new Set([...edges.values()].filter(e => e.counts[1] === 1).flatMap(e => e.ends));
  const position = model.data(primitive.attributes.POSITION).values, capPosition = model.data(cap.attributes.POSITION).values;
  const capBoundaryPoints = [...capBoundaryVertices].map(v => [...capPosition.subarray(capUse.get(v).values().next().value * 3, capUse.get(v).values().next().value * 3 + 3)]);
  const cutVertices = new Set(cutEdges.flatMap(([, e]) => e.ends)); let maxBoundaryGapM = cutVertices.size && !capBoundaryPoints.length ? null : 0;
  for (const v of cutVertices) {
    if (maxBoundaryGapM === null) break;
    const i = sourceUse.get(v).values().next().value, p = [...position.subarray(i * 3, i * 3 + 3)];
    maxBoundaryGapM = Math.max(maxBoundaryGapM, Math.min(...capBoundaryPoints.map(q => Math.hypot(...q.map((value, k) => value - p[k])))));
  }
  return { weldedToleranceM: .000001, boundaryEdges, nonManifoldEdges, nonManifoldJoinVertices,
    cutEdges: cutEdges.length, unmatchedCutEdges, maxBoundaryGapM, degenerateCapTriangles, duplicateCapTriangles, unionBoundaryEdges, unionNonManifoldEdges, unionWindingErrors, unionNonManifoldVertices,
    sourceBoundaryEdges: [...originalEdges.values()].filter(e => e.count === 1).length,
    sourceNonManifoldEdges: [...originalEdges.values()].filter(e => e.count > 2).length,
    windingMismatchEdges, detachedComponents, joinedEdges, missingSeamVertices, maxNormalAngleRad, maxSourceJoinNormalAngleRad,
    manifold: degenerateCapTriangles === 0 && duplicateCapTriangles === 0 && unionBoundaryEdges === 0 && unionNonManifoldEdges === 0 && unionWindingErrors === 0 && unionNonManifoldVertices === 0 && unmatchedCutEdges === 0 && boundaryEdges === 0 && nonManifoldEdges === 0 && nonManifoldJoinVertices === 0 && windingMismatchEdges === 0 && detachedComponents === 0 && joinedEdges > 0 && missingSeamVertices === 0,
    normalsContinuous: unmatchedCutEdges === 0 && missingSeamVertices === 0 && maxNormalAngleRad <= .35, normalAngleLimitRad: .35, examples };
}

// Verify receipts against actual emitted bytes before treating an absent
// primitive-0 ordinal as present. A receipt alone never authorizes a removal.
function auditSourceRepair(source, body, audit) {
  const receipt = audit.sourceRepair, relocated = new Map(), deleted = new Map();
  if (!receipt) return { relocated, deleted, recorded: false };
  const s = source.json.meshes[0].primitives[0], p = body.json.meshes[0].primitives[0], cap = body.json.meshes[0].primitives[1];
  const si = source.data(s.indices).values, ci = body.data(cap.indices).values;
  const sp = source.data(s.attributes.POSITION), cp = body.data(cap.attributes.POSITION);
  const count = si.length / 3, labels = audit.sourceTriangleAudit?.triangles;
  const finiteVector = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
  const validId = i => Number.isSafeInteger(i) && i >= 0 && i < count;
  const validVertex = i => Number.isSafeInteger(i) && i >= 0 && i < sp.a.count;
  const capTriangle = i => Number.isSafeInteger(i) && i >= 0 && i * 3 + 2 < ci.length;
  const point = (values, i) => [...values.subarray(i * 3, i * 3 + 3)];
  const sub = (a, b) => a.map((v, k) => v - b[k]);
  const dot = (a, b) => a.reduce((sum, v, k) => sum + v * b[k], 0);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const key = p => p.map(v => Math.round(v * 1e6)).join(',');
  const slice = (accessor, i) => accessor.raw.subarray(i * accessor.raw.length / accessor.a.count, (i + 1) * accessor.raw.length / accessor.a.count);
  const byteEqual = (a, i, b, j) => a.a.componentType === b.a.componentType && a.a.type === b.a.type && !!a.a.normalized === !!b.a.normalized && slice(a, i).equals(slice(b, j));
  requireValue(receipt.schema === 'npc5-source-repair/1' && receipt.sourceSha256 === audit.sourceSha256 && Array.isArray(receipt.relocated) && Array.isArray(receipt.deleted) && Array.isArray(receipt.fills), 'SOURCE_REPAIR_RECEIPT');
  requireValue(receipt.relocated.length <= count * .10 && receipt.deleted.length <= 60, 'SOURCE_REPAIR_BUDGET');
  const claimed = new Set(), mask = new Set(audit.scalpEditMask?.triangleIds ?? []), removed = new Set(audit.removedTriangleIds);
  const seamPairs = new Set((audit.capSeamPairs ?? []).map(([a, b]) => `${a},${b}`));
  const sourceKeys = new Set(Array.from({ length: sp.a.count }, (_, i) => key(point(sp.values, i))));
  let maxSplitM = 0, maxSnapM = 0;
  function claim(row, map, previous) {
    requireValue(validId(row.ordinal) && row.ordinal > previous && !map.has(row.ordinal) && !mask.has(row.ordinal) && removed.has(row.ordinal) && typeof row.region === 'string' && row.region.length > 0, 'SOURCE_REPAIR_RECEIPT');
    requireValue(labels?.[row.ordinal]?.[1] !== 2, 'SOURCE_REPAIR_RECEIPT: relocated/deleted hair');
    map.set(row.ordinal, row);
  }
  for (const [i, row] of receipt.relocated.entries()) {
    claim(row, relocated, receipt.relocated[i - 1]?.ordinal ?? -1);
    requireValue(typeof row.windingFix === 'boolean' && typeof row.class === 'string' && Array.isArray(row.copies) && row.copies.length > 0 && row.capTriangle === row.copies[0].capTriangle && same(row.offsets, row.copies[0].corners.map(c => c.offsetM)), 'SOURCE_REPAIR_RECEIPT');
    const original = [...si.subarray(row.ordinal * 3, row.ordinal * 3 + 3)], originals = new Set(original);
    for (const copy of row.copies) {
      requireValue(capTriangle(copy.capTriangle) && !claimed.has(copy.capTriangle) && Array.isArray(copy.corners) && copy.corners.length === 3, 'SOURCE_REPAIR_RECEIPT');
      claimed.add(copy.capTriangle);
      for (const [k, corner] of copy.corners.entries()) {
        const v = ci[copy.capTriangle * 3 + k], old = corner.source;
        requireValue(validVertex(old) && originals.has(old) && ['copy', 'split', 'snap', 'tjunction'].includes(corner.mode) && finiteVector(corner.offsetM), 'SOURCE_REPAIR_COPY');
        const positionSource = corner.positionSource ?? corner.partner ?? old;
        const expectedPositionSource = corner.mode === 'tjunction' || corner.mode === 'split' && corner.interpolation ? corner.partner : old;
        requireValue(positionSource === expectedPositionSource && validVertex(positionSource), 'SOURCE_REPAIR_COPY: position source');
        const actual = point(cp.values, v), before = point(sp.values, positionSource), difference = sub(actual, before);
        requireValue(difference.every((value, axis) => value === corner.offsetM[axis]), 'SOURCE_REPAIR_COPY: offset receipt');
        const distance = Math.hypot(...difference);
        if (corner.mode === 'split') {
          requireValue(distance <= .000005 && !sourceKeys.has(key(actual)), 'SOURCE_REPAIR_COPY: split bound/weld'); maxSplitM = Math.max(maxSplitM, distance);
        } else if (corner.mode === 'snap') {
          requireValue(distance <= .0005, 'SOURCE_REPAIR_COPY: snap bound'); maxSnapM = Math.max(maxSnapM, distance);
        } else if (corner.mode === 'copy') requireValue(byteEqual(sp, old, cp, v), 'SOURCE_REPAIR_COPY: position');
        const partnerMode = corner.partner !== undefined;
        const partner = partnerMode ? corner.partner : old;
        requireValue(validVertex(partner), 'SOURCE_REPAIR_COPY: partner');
        if (partnerMode && corner.mode !== 'split') requireValue(byteEqual(sp, partner, cp, v) && seamPairs.has(`${v},${partner}`), 'SOURCE_REPAIR_COPY: partner seam');
        if (corner.mode === 'copy') requireValue(seamPairs.has(`${v},${old}`), 'SOURCE_REPAIR_COPY: missing seam');
        let interpolation = null;
        if (corner.interpolation !== undefined) {
          requireValue(partnerMode && (corner.mode === 'tjunction' || corner.mode === 'split' && row.class.includes('tjunction') && row.copies.length > 1), 'SOURCE_REPAIR_COPY: interpolation provenance');
          interpolation = corner.interpolation;
          requireValue(Array.isArray(interpolation) && interpolation.length === 3 && interpolation.slice(0, 2).every(id => originals.has(id)) && Number.isFinite(interpolation[2]) && interpolation[2] > 0 && interpolation[2] < 1, 'SOURCE_REPAIR_COPY: interpolation');
          const [a, b, t] = interpolation, A = point(sp.values, a), B = point(sp.values, b), projected = A.map((x, axis) => x + t * (B[axis] - x));
          requireValue(Math.hypot(...sub(point(sp.values, partner), projected)) <= .00005, 'SOURCE_REPAIR_COPY: T-junction distance');
        }
        for (const [name, id] of Object.entries(s.attributes)) {
          if (name === 'POSITION') continue;
          const a = source.data(id), b = body.data(cap.attributes[name]);
          if (interpolation && ['NORMAL', 'TANGENT', 'TEXCOORD_0'].includes(name)) {
            const [ia, ib, t] = interpolation;
            let expected = Array.from({ length: a.width }, (_, axis) => (1 - t) * a.values[ia * a.width + axis] + t * a.values[ib * a.width + axis]);
            if (name !== 'TEXCOORD_0') { const length = Math.hypot(...expected.slice(0, 3)); expected = expected.map((value, axis) => axis < 3 ? value / length : value); }
            requireValue(expected.every((value, axis) => Math.abs(value - b.values[v * b.width + axis]) <= 2e-7), `SOURCE_REPAIR_COPY: interpolated ${name}`);
          } else requireValue(byteEqual(a, ['JOINTS_0', 'WEIGHTS_0'].includes(name) ? partner : old, b, v), `SOURCE_REPAIR_COPY: ${name}`);
        }
        for (let target = 0; target < FACE.length + BUILD.length; target++) requireValue(byteEqual(body.data(p.targets[target].POSITION), partner, body.data(cap.targets[target].POSITION), v), 'SOURCE_REPAIR_COPY: morph');
      }
      if (row.copies.length === 1) {
        const order = row.windingFix ? [...original].reverse() : original;
        requireValue(same(copy.corners.map(c => c.source), order), 'SOURCE_REPAIR_COPY: corner order');
      }
    }
    // In source barycentric space the replacement must be the entire original
    // triangle, with disjoint consistently-oriented pieces and its exact rim.
    const boundary = new Map(), baryPoint = corner => {
      const bary = [0, 0, 0];
      if (corner.interpolation) {
        const [a, b, t] = corner.interpolation; bary[original.indexOf(a)] += 1 - t; bary[original.indexOf(b)] += t;
      } else bary[original.indexOf(corner.source)] = 1;
      return [bary[1], bary[2]];
    };
    let area = 0;
    for (const copy of row.copies) {
      const tri = copy.corners.map(baryPoint), [a, b, c] = tri;
      const signed = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      requireValue((row.windingFix ? -signed : signed) > 1e-14, 'SOURCE_REPAIR_COPY: replacement orientation'); area += Math.abs(signed) / 2;
      for (let k = 0; k < 3; k++) {
        const a = tri[k], b = tri[(k + 1) % 3], ak = JSON.stringify(a), bk = JSON.stringify(b), key = ak < bk ? `${ak}/${bk}` : `${bk}/${ak}`;
        if (!boundary.has(key)) boundary.set(key, { a, b, count: 0, direction: 0 });
        boundary.get(key).count++; boundary.get(key).direction += ak < bk ? 1 : -1;
      }
    }
    requireValue(Math.abs(area - .5) <= 1e-12, 'SOURCE_REPAIR_COPY: replacement coverage');
    const intervals = [[], [], []];
    for (const edge of boundary.values()) {
      requireValue(edge.count === 1 || edge.count === 2 && edge.direction === 0, 'SOURCE_REPAIR_COPY: replacement incidence');
      if (edge.count === 2) continue;
      const { a, b } = edge;
      const side = Math.abs(a[1]) < 1e-12 && Math.abs(b[1]) < 1e-12 ? 0 : Math.abs(a[0] + a[1] - 1) < 1e-12 && Math.abs(b[0] + b[1] - 1) < 1e-12 ? 1 : Math.abs(a[0]) < 1e-12 && Math.abs(b[0]) < 1e-12 ? 2 : -1;
      requireValue(side >= 0, 'SOURCE_REPAIR_COPY: replacement rim');
      const axis = side === 0 ? 0 : 1; intervals[side].push([Math.min(a[axis], b[axis]), Math.max(a[axis], b[axis])]);
    }
    for (const segments of intervals) {
      let end = 0;
      for (const [a, b] of segments.sort((a, b) => a[0] - b[0])) { requireValue(Math.abs(a - end) <= 1e-12 && b > a, 'SOURCE_REPAIR_COPY: replacement rim coverage'); end = b; }
      requireValue(Math.abs(end - 1) <= 1e-12, 'SOURCE_REPAIR_COPY: replacement rim coverage');
    }
  }
  for (const [i, row] of receipt.deleted.entries()) {
    claim(row, deleted, receipt.deleted[i - 1]?.ordinal ?? -1);
    requireValue(!relocated.has(row.ordinal) && ['lid', 'fin', 'debris'].includes(row.class) && Number.isFinite(row.coverageMaxM) && row.coverageMaxM >= 0 && row.coverageMaxM <= .0005, 'SOURCE_REPAIR_DELETE');
  }
  // Raycast against the actual kept surface, including byte-verified relocated
  // copies. Neither another deletion nor a new fill can cover a deleted lid.
  const surfaces = [];
  const keptIndex = body.data(p.indices).values, keptPos = body.data(p.attributes.POSITION).values;
  for (let at = 0; at < keptIndex.length; at += 3) surfaces.push([...keptIndex.subarray(at, at + 3)].map(v => point(keptPos, v)));
  for (const row of relocated.values()) for (const copy of row.copies) surfaces.push([...ci.subarray(copy.capTriangle * 3, copy.capTriangle * 3 + 3)].map(v => point(cp.values, v)));
  for (const row of deleted.values()) {
    const q = [...si.subarray(row.ordinal * 3, row.ordinal * 3 + 3)].map(v => point(sp.values, v));
    const n = cross(sub(q[1], q[0]), sub(q[2], q[0])), length = Math.hypot(...n); let maximum = 0;
    requireValue(length > 0, 'SOURCE_REPAIR_DELETE: degenerate coverage normal');
    const normal = n.map(v => v / length);
    const nearby = surfaces.filter(t => [0, 1, 2].every(axis => Math.min(...t.map(p => p[axis])) <= Math.max(...q.map(p => p[axis])) + .0005 && Math.max(...t.map(p => p[axis])) >= Math.min(...q.map(p => p[axis])) - .0005));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const u = Math.sqrt((i + .5) / 4), v = (j + .5) / 4, sample = q[0].map((x, axis) => (1 - u) * x + u * (1 - v) * q[1][axis] + u * v * q[2][axis]);
      let closest = Infinity;
      for (const t of nearby) {
        const e1 = sub(t[1], t[0]), e2 = sub(t[2], t[0]), h = cross(normal, e2), determinant = dot(e1, h);
        if (Math.abs(determinant) <= 1e-20) continue;
        const s = sub(sample, t[0]), b = dot(s, h) / determinant, c = dot(cross(s, e1), normal) / determinant;
        if (b >= -1e-8 && c >= -1e-8 && b + c <= 1 + 1e-8) closest = Math.min(closest, Math.abs(dot(e2, cross(s, e1)) / determinant));
      }
      maximum = Math.max(maximum, closest);
    }
    requireValue(maximum <= .0005 && maximum <= row.coverageMaxM + 1e-9, 'SOURCE_REPAIR_DELETE: uncovered');
  }
  for (const fill of receipt.fills) {
    requireValue(Array.isArray(fill.loop) && fill.loop.length >= 3 && Array.isArray(fill.capTriangles) && fill.capTriangles.length > 0 && ['liepa', 'biharmonic'].includes(fill.class) && Number.isFinite(fill.diameterM) && fill.diameterM > 0 && typeof fill.region === 'string', 'SOURCE_REPAIR_RECEIPT: fill');
    for (const id of fill.capTriangles) { requireValue(capTriangle(id) && !claimed.has(id), 'SOURCE_REPAIR_RECEIPT: fill triangle'); claimed.add(id); }
  }
  const hair = new Set((labels ?? []).filter(row => row[1] === 2).map(row => row[0]));
  requireValue(same([...removed].sort((a, b) => a - b), [...new Set([...hair, ...relocated.keys(), ...deleted.keys(), ...(audit.scalpEditMask?.editedTriangleIds ?? [])])].sort((a, b) => a - b)), 'SOURCE_REPAIR_RECEIPT: removal union');
  const used = new Set(keptIndex), initiallyUsed = new Set([...si].filter((_, i) => !hair.has(Math.floor(i / 3))));
  requireValue((audit.protectedSourceIds ?? []).every(v => !initiallyUsed.has(v) || used.has(v)), 'SOURCE_REPAIR_RECEIPT: SCALP_A12_BOUNDARY_UNRESOLVED');
  return { relocated, deleted, recorded: true, maxSplitM, maxSnapM, relocatedCount: relocated.size, deletedCount: deleted.size, fillCount: receipt.fills.length };
}

// Evidence partition only. The strict global audit above is unchanged and
// still decides requireScalpQuality; no zone is an exemption from that gate.
export function auditUnionZones({ body: bytes, audit }) {
  const model = parseBody(bytes), parts = model.json.meshes[0].primitives;
  const table = new Map(), positions = [], weld = values => {
    const result = [];
    for (let at = 0; at < values.length; at += 3) {
      const p = [...values.subarray(at, at + 3)], key = p.map(v => Math.round(v * 1e6)).join(',');
      if (!table.has(key)) { table.set(key, table.size); positions.push(p); } result.push(table.get(key));
    }
    return result;
  };
  const ids = parts.map(p => weld(model.data(p.attributes.POSITION).values));
  const zone = new Set(), scalpCount = audit.sourceRepair?.scalpTriangleCount ?? model.data(parts[1].indices).a.count / 3;
  const capIndex = model.data(parts[1].indices).values;
  for (let at = 0; at < scalpCount * 3; at++) zone.add(ids[1][capIndex[at]]);
  for (const i of audit.sourceRepair?.scalpRimSourceIds ?? []) zone.add(ids[0][i]);
  const rows = [], edges = new Map(), uses = [new Map(), new Map()], normals = parts.map(p => model.data(p.attributes.NORMAL).values);
  const removed = new Set(audit.removedTriangleIds), keptOrdinals = audit.sourceTriangleAudit.triangles.filter(row => !removed.has(row[0])).map(row => row[0]);
  const capOrdinals = new Map();
  for (const row of audit.sourceRepair?.relocated ?? []) for (const copy of row.copies) capOrdinals.set(copy.capTriangle, row.ordinal);
  const dominant = new Map();
  for (const [partId, part] of parts.entries()) {
    const index = model.data(part.indices).values, js = model.data(part.attributes.JOINTS_0).values, ws = model.data(part.attributes.WEIGHTS_0).values;
    for (let at = 0; at < index.length; at += 3) {
      const original = [...index.subarray(at, at + 3)], tri = original.map(i => ids[partId][i]);
      const row = { tri, original, partId, ordinal: partId === 0 ? keptOrdinals[at / 3] : capOrdinals.get(at / 3) ?? null, scalp: tri.some(v => zone.has(v)) };
      rows.push(row);
      for (let k = 0; k < 3; k++) {
        const v = tri[k], a = tri[(k + 1) % 3], key = v < a ? `${v},${a}` : `${a},${v}`;
        if (!edges.has(key)) edges.set(key, { ends: [v, a], rows: [], direction: 0 });
        edges.get(key).rows.push(row); edges.get(key).direction += v < a ? 1 : -1;
        if (!uses[partId].has(v)) uses[partId].set(v, new Set()); uses[partId].get(v).add(original[k]);
        if (!dominant.has(v)) {
          let joint = 0, weight = -1; for (let slot = 0; slot < 4; slot++) if (ws[original[k] * 4 + slot] > weight) { weight = ws[original[k] * 4 + slot]; joint = js[original[k] * 4 + slot]; }
          dominant.set(v, JOINT_NAMES[joint]);
        }
      }
    }
  }
  const empty = () => ({ boundary: 0, nonManifoldEdges: 0, nonManifoldVertices: 0, winding: 0, degenerate: 0, duplicate: 0, maxJoinNormalAngleRad: 0 });
  const full = empty(), outsideScalp = empty(), scalp = empty(), elements = [];
  const region = vertices => {
    const counts = new Map(); for (const v of vertices) counts.set(dominant.get(v), (counts.get(dominant.get(v)) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))[0]?.[0] ?? 'unknown';
  };
  const add = (name, vertices, ordinals = [], extra = {}) => {
    const inScalp = vertices.some(v => zone.has(v)); full[name]++; (inScalp ? scalp : outsideScalp)[name]++;
    const p = vertices.map(v => positions[v]);
    elements.push({ class: name, region: region(vertices), scalp: inScalp, ordinals: [...new Set(ordinals.filter(Number.isSafeInteger))].sort((a, b) => a - b),
      centroid: [0, 1, 2].map(k => p.reduce((sum, row) => sum + row[k], 0) / p.length),
      bbox: [[0, 1, 2].map(k => Math.min(...p.map(row => row[k]))), [0, 1, 2].map(k => Math.max(...p.map(row => row[k])))], ...extra });
  };
  for (const edge of edges.values()) {
    const n = edge.rows.length, ordinals = edge.rows.map(row => row.ordinal);
    if (n === 1) add('boundary', edge.ends, ordinals);
    if (n > 2) add('nonManifoldEdges', edge.ends, ordinals, { incidence: n });
    if (n === 2 && edge.direction !== 0) add('winding', edge.ends, ordinals);
  }
  const links = new Map(), keys = new Set();
  for (const row of rows) {
    const key = [...row.tri].sort((a, b) => a - b).join(','); if (keys.has(key)) add('duplicate', row.tri, [row.ordinal]); keys.add(key);
    const p = model.data(parts[row.partId].attributes.POSITION).values, [a, b, c] = row.original.map(i => [...p.subarray(i * 3, i * 3 + 3)]);
    const u = b.map((v, k) => v - a[k]), v = c.map((value, k) => value - a[k]), cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (cross.reduce((sum, x) => sum + x * x, 0) <= 1e-16) add('degenerate', row.tri, [row.ordinal]);
    for (let k = 0; k < 3; k++) {
      const v = row.tri[k], a = row.tri[(k + 1) % 3], b = row.tri[(k + 2) % 3];
      if (!links.has(v)) links.set(v, new Map()); const link = links.get(v);
      if (!link.has(a)) link.set(a, []); if (!link.has(b)) link.set(b, []); link.get(a).push(b); link.get(b).push(a);
    }
  }
  for (const [v, link] of links) {
    const todo = [link.keys().next().value], visited = new Set();
    while (todo.length) { const i = todo.pop(); if (!visited.has(i)) { visited.add(i); todo.push(...(link.get(i) ?? [])); } }
    if (visited.size !== link.size || [...link.values()].some(rows => rows.length !== 2)) add('nonManifoldVertices', [v]);
  }
  const joins = [];
  for (const [v, sourceIds] of uses[0]) if (uses[1].has(v)) {
    let angle = 0;
    for (const a of sourceIds) for (const b of uses[1].get(v)) {
      const sn = [...normals[0].subarray(a * 3, a * 3 + 3)], cn = [...normals[1].subarray(b * 3, b * 3 + 3)];
      const cosine = sn.reduce((sum, x, k) => sum + x * cn[k], 0) / (Math.hypot(...sn) * Math.hypot(...cn));
      angle = Math.max(angle, Math.acos(Math.max(-1, Math.min(1, cosine))));
    }
    const domain = zone.has(v) ? scalp : outsideScalp;
    domain.maxJoinNormalAngleRad = Math.max(domain.maxJoinNormalAngleRad, angle); full.maxJoinNormalAngleRad = Math.max(full.maxJoinNormalAngleRad, angle);
    if (angle > .30) joins.push({ region: region([v]), scalp: zone.has(v), position: positions[v], maxAngleRad: angle, sourceIds: [...sourceIds], capIds: [...uses[1].get(v)] });
  }
  return { schema: 'npc5-union-zones/1', weldM: .000001, definition: 'scalp vertices incident to the original R7 scalp triangles or the recorded scalp/nape cut rim; repair triangles never define the zone',
    scalpTriangleCount: scalpCount, scalpWeldedVertices: zone.size, full, outsideScalp, scalp, elements, joinsOverPoint30: joins };
}

function auditTriangleRegions(source, primitive, audit, removed, seams, used, repair) {
  const index = source.data(primitive.indices).values, rows = audit.sourceTriangleAudit?.triangles;
  if (!rows) return { complete: false, missing: true, unreviewed: index.length / 3 };
  requireValue(audit.sourceTriangleAudit.schema === 'npc5-source-triangle-audit/1' && audit.sourceTriangleAudit.sourceSha256 === audit.sourceSha256 && rows.length === index.length / 3, 'TRIANGLE_REGION_SOURCE');
  const canonical = Buffer.alloc(index.length * 4); index.forEach((v, i) => canonical.writeUInt32LE(v, i * 4));
  requireValue(audit.sourceTriangleAudit.sourceIndexSha256 === sha(canonical), 'TRIANGLE_REGION_INDEX');
  const counts = Array.from({ length: 4 }, () => ({ total: 0, kept: 0 })), incident = new Map();
  for (const [i, row] of rows.entries()) {
    const kept = !removed.has(i) || repair.relocated.has(i) || repair.deleted.has(i);
    requireValue(row.length === 3 && row[0] === i && Number.isInteger(row[1]) && row[1] >= 0 && row[1] < 4 && row[2] === kept, 'TRIANGLE_REGION_ROW');
    counts[row[1]].total++; if (row[2]) counts[row[1]].kept++;
    for (let k = 0; k < 3; k++) { const v = index[i * 3 + k]; incident.set(v, (incident.get(v) ?? 0) | (1 << row[1])); }
  }
  const boundaryRows = seams.map(i => [i, used.has(i), incident.get(i) ?? 0]);
  if (audit.a12Boundary) requireValue(same(boundaryRows, audit.a12Boundary.vertices), 'TRIANGLE_BOUNDARY_USAGE');
  const biologicalBoundary = boundaryRows.filter(r => r[2] & 2), unresolvedBoundary = boundaryRows.filter(r => r[2] & 1);
  return { complete: counts[0].total === 0 && counts[1].total > 0 && counts[2].total > 0 && audit.sourceTriangleAudit.reviewStatus === 'complete', sourceTriangles: rows.length, unreviewed: counts[0].total,
    biological: { ...counts[1], keptRatio: counts[1].total ? counts[1].kept / counts[1].total : 1 },
    hair: { ...counts[2], keptRatio: counts[2].total ? counts[2].kept / counts[2].total : 0 }, other: counts[3],
    boundary: { originalVertices: seams.length, retainedVertices: boundaryRows.filter(r => r[1]).length,
      biologicalVertices: biologicalBoundary.length, biologicalRetained: biologicalBoundary.filter(r => r[1]).length,
      unresolvedVertices: unresolvedBoundary.length } };
}

// Source ordinals are retained even after a reviewed hair deletion. Hash the
// original indices AND every original per-corner attribute, independently of
// whether the triangle is still indexed. Presence is reported separately.
export function auditSourceTriangles({ source: sourceBytes, body: bodyBytes, audit, includeRows = false }) {
  requireValue(audit?.sourceSha256 === sha(sourceBytes), 'SOURCE_TRIANGLE_SOURCE');
  const source = parseBody(sourceBytes), body = parseBody(bodyBytes);
  return sourceTriangleDiff(source, body, audit, includeRows, auditSourceRepair(source, body, audit));
}

function sourceTriangleDiff(source, body, audit, includeRows = false, repair = auditSourceRepair(source, body, audit)) {
  const s = source.json.meshes[0].primitives[0], p = body.json.meshes[0].primitives[0];
  const sourceIndex = source.data(s.indices).values, outputIndex = body.data(p.indices).values;
  const canonical = Buffer.alloc(sourceIndex.length * 4);
  sourceIndex.forEach((v, i) => canonical.writeUInt32LE(v, i * 4));
  const sourceHash = audit.sourceSha256, indexHash = sha(canonical), mask = audit.scalpEditMask;
  const count = sourceIndex.length / 3, ids = mask?.triangleIds ?? [];
  const orderedIds = list => Array.isArray(list) && list.every((v, i) => Number.isSafeInteger(v) && v >= 0 && v < count && (!i || list[i - 1] < v));
  requireValue(orderedIds(ids), 'SOURCE_SCALP_MASK_IDS');
  if (mask) requireValue(mask.schema === 'npc5-scalp-edit-mask/1' && mask.sourceSha256 === sourceHash && mask.sourceIndexSha256 === indexHash, 'SOURCE_SCALP_MASK_SOURCE');
  const region = new Set(ids), removed = new Set(audit.removedTriangleIds), labels = audit.sourceTriangleAudit?.triangles;
  const position = source.data(s.attributes.POSITION).values, joints = source.data(s.attributes.JOINTS_0).values, weights = source.data(s.attributes.WEIGHTS_0).values;
  const crown = Math.max(...position.filter((_, i) => i % 3 === 1));
  const sex = body.json.scenes?.[0]?.extras?.n2SharedBody?.gender ?? (crown > 1.7 ? 'male' : 'female');
  const eye = crown - (sex === 'male' ? .147 : .140), head = new Set([17, 18, 19]);
  const cap = body.json.meshes[0].primitives[1], capPosition = body.data(cap.attributes.POSITION).values, capIndex = body.data(cap.indices).values;
  const point = (values, i) => [...values.subarray(i * 3, i * 3 + 3)];
  // A deliberately conservative proof: one cap face must cover the ENTIRE
  // projected source triangle in each CPU camera, with nonnegative affine
  // depth at all three corners. Vertex sampling across unrelated cap faces
  // would miss holes and cannot authorize an edit.
  function coveredInCamera(triangle, axis, depthAxis) {
    for (let at = 0; at < capIndex.length; at += 3) {
      const q = [...capIndex.subarray(at, at + 3)].map(i => point(capPosition, i));
      const determinant = (q[1][axis] - q[0][axis]) * (q[2][1] - q[0][1]) - (q[2][axis] - q[0][axis]) * (q[1][1] - q[0][1]);
      if (Math.abs(determinant) < 1e-16) continue;
      if (triangle.every(v => {
        const b = ((v[axis] - q[0][axis]) * (q[2][1] - q[0][1]) - (v[1] - q[0][1]) * (q[2][axis] - q[0][axis])) / determinant;
        const c = ((v[1] - q[0][1]) * (q[1][axis] - q[0][axis]) - (v[axis] - q[0][axis]) * (q[1][1] - q[0][1])) / determinant;
        return b >= 0 && c >= 0 && b + c <= 1 && (1 - b - c) * q[0][depthAxis] + b * q[1][depthAxis] + c * q[2][depthAxis] >= v[depthAxis];
      })) return true;
    }
    return false;
  }
  for (const id of ids) {
    const vertices = [...sourceIndex.subarray(id * 3, id * 3 + 3)], triangle = vertices.map(i => point(position, i));
    const center = [0, 1, 2].map(k => triangle.reduce((sum, v) => sum + v[k], 0) / 3);
    const front = Math.sin(Math.atan2(center[2] - .014, center[0]));
    const line = eye + .048 + .032 * Math.max(front, 0) ** 2 - .105 * Math.max(-front, 0) ** 2;
    const headWeight = vertices.reduce((sum, v) => sum + [0, 1, 2, 3].reduce((s, k) => s + (head.has(joints[v * 4 + k]) ? weights[v * 4 + k] : 0), 0), 0) / 3;
    requireValue(headWeight > .30 && Math.abs(center[0]) < .13 && Math.abs(center[2]) < .15 && center[1] > line, 'SOURCE_SCALP_MASK_REGION');
    requireValue(coveredInCamera(triangle, 0, 2) && coveredInCamera(triangle, 2, 0), 'SOURCE_SCALP_MASK_NOT_COVERED');
  }
  const attributes = Object.keys(s.attributes).sort().map(name => {
    requireValue(p.attributes[name] !== undefined, `SOURCE_TRIANGLE_ATTRIBUTE: ${name}`);
    const before = source.data(s.attributes[name]), after = body.data(p.attributes[name]);
    requireValue(before.a.count === after.a.count && before.a.componentType === after.a.componentType && before.a.type === after.a.type && !!before.a.normalized === !!after.a.normalized, `SOURCE_TRIANGLE_LAYOUT: ${name}`);
    return { name, before: before.raw, after: after.raw, stride: before.raw.length / before.a.count };
  });
  const indexed = new Set();
  for (let at = 0; at < outputIndex.length; at += 3) indexed.add([...outputIndex.subarray(at, at + 3)].join(','));
  const expectedIndex = [];
  for (let id = 0; id < count; id++) if (!removed.has(id)) expectedIndex.push(...sourceIndex.subarray(id * 3, id * 3 + 3));
  requireValue(same(expectedIndex, [...outputIndex]), 'HAIR_INDICES');
  const rows = [], changes = [], edited = [], digest = createHash('sha256');
  let outsideScalpPayloadChanged = 0, outsideScalpNonHairPresenceChanged = 0, outsideScalpReviewedHairRemoved = 0;
  for (let id = 0; id < count; id++) {
    const vertices = [...sourceIndex.subarray(id * 3, id * 3 + 3)], indexBytes = canonical.subarray(id * 12, id * 12 + 12);
    const before = [indexBytes], after = [indexBytes];
    for (const a of attributes) for (const v of vertices) {
      before.push(a.before.subarray(v * a.stride, (v + 1) * a.stride));
      after.push(a.after.subarray(v * a.stride, (v + 1) * a.stride));
    }
    const beforeHash = sha(Buffer.concat(before)), afterHash = sha(Buffer.concat(after));
    // Equal source index rows can have different ordinals. HAIR_INDICES above
    // proves their ordered presence; a set alone cannot identify a deleted lid.
    const present = !removed.has(id) && indexed.has(vertices.join(',')), label = labels?.[id]?.[1] ?? 0, inMask = region.has(id);
    requireValue(present === !removed.has(id), 'SOURCE_TRIANGLE_PRESENCE');
    const presentByReceipt = repair.relocated.has(id) || repair.deleted.has(id);
    const payloadChanged = beforeHash !== afterHash, nonHairRemoved = !present && !presentByReceipt && label !== 2;
    if (payloadChanged || nonHairRemoved) edited.push(id);
    if (!inMask) {
      if (payloadChanged) outsideScalpPayloadChanged++;
      if (nonHairRemoved) outsideScalpNonHairPresenceChanged++;
      if (!present && label === 2) outsideScalpReviewedHairRemoved++;
    }
    if (payloadChanged || nonHairRemoved) changes.push({ ordinal: id, payloadChanged, present, label, inMask });
    const sourceClass = repair.relocated.has(id) ? 'relocated' : repair.deleted.has(id) ? 'repairDeleted' : inMask ? 'scalpEdited' : !present && label === 2 ? 'hairRemoved' : 'untouched';
    const row = [id, beforeHash, afterHash, inMask, present, label, sourceClass, presentByReceipt];
    digest.update(JSON.stringify(row) + '\n'); if (includeRows) rows.push(row);
  }
  if (mask) requireValue(orderedIds(mask.editedTriangleIds) && same(mask.editedTriangleIds, edited), 'SOURCE_SCALP_EDIT_RECEIPT');
  requireValue(outsideScalpPayloadChanged === 0, 'SOURCE_VERTEX_BYTES_OUTSIDE_SCALP');
  requireValue(outsideScalpNonHairPresenceChanged === 0, 'SOURCE_TRIANGLE_REMOVED_OUTSIDE_SCALP');
  return { schema: 'npc5-source-triangle-hash-diff/1', sourceSha256: sourceHash, sourceIndexSha256: indexHash,
    sourceTriangles: count, maskRecorded: !!mask, scalpMaskTriangleIds: ids, editedTriangleIds: edited, editedTriangles: edited.length,
    outsideScalpPayloadChanged, outsideScalpNonHairPresenceChanged, outsideScalpReviewedHairRemoved,
    hashContents: 'uint32 source vertex IDs, then raw per-corner bytes of each original attribute in sorted-name order; presence and partition label separate',
    attributes: attributes.map(a => a.name), coverageProof: 'whole-triangle affine-depth containment by one cap face in each front/side CPU camera',
    rowsSha256: digest.digest('hex'), changes, ...(includeRows ? { rowColumns: ['ordinal', 'sourceSha256', 'outputSha256', 'inScalpMask', 'primitive0Indexed', 'partitionLabel', 'sourceClass', 'presentByVerifiedReceipt'], triangles: rows } : {}) };
}

export function auditBody({ source: sourceBytes, body: bodyBytes, audit, weights = {}, measured = true, requireScalpQuality = false }) {
  validateMorphWeights(weights);
  const source = parseBody(sourceBytes), body = parseBody(bodyBytes), rig = auditRig(source, body);
  const profile = body.json.scenes?.[0]?.extras?.n2SharedBody;
  requireValue(profile?.version === 2 && profile.npcOnly === true && profile.sourceSha256 === sha(sourceBytes), 'NPC_ONLY_V2_PROFILE');
  const s = source.json.meshes[0].primitives[0], mesh = body.json.meshes[0], p = mesh.primitives[0], cap = mesh.primitives[1];
  requireValue(mesh.primitives.length === 2 && cap?.extras?.npc5Scalp && cap.extras.offsetM === 0, 'SCALP_CAP');
  const names = [...FACE, ...BUILD];
  requireValue(same(mesh.extras?.targetNames, names) && same(mesh.weights, names.map(() => 0)), 'MORPH_NAMES');
  requireValue(same(mesh.extras?.faceSculptLimitMm, LIMIT_MM), 'MORPH_LIMIT_RECEIPT');
  for (const name of names) requireValue(same(mesh.extras?.morphRanges?.[name], morphRange(name)), `MORPH_RANGE_RECEIPT: ${name}`);
  for (const [name, id] of Object.entries(s.attributes)) requireValue(source.data(id).raw.equals(body.data(p.attributes[name]).raw), `SOURCE_VERTEX_BYTES: ${name}`);
  const sourceMap = body.data(p.attributes._NPC5_SOURCE);
  requireValue(sourceMap.width === 1 && sourceMap.a.count === source.data(s.attributes.POSITION).a.count && sourceMap.values.every((v, i) => v === i), 'CLASS_A_SOURCE_MAP');
  const { seams, identity } = seamSourceIds(source);
  requireValue(audit && audit.sourceSha256 === sha(sourceBytes) && same(audit.protectedSourceIds, seams), 'SEAM_RECEIPT');
  const sourceIndex = source.data(s.indices).values, keptIndex = body.data(p.indices).values;
  const removed = new Set(audit.removedTriangleIds);
  requireValue(removed.size > 0 && removed.size === audit.removedTriangleIds.length && [...removed].every(i => Number.isSafeInteger(i) && i >= 0 && i < sourceIndex.length / 3), 'HAIR_REMOVAL_RECEIPT');
  const expected = [];
  for (let i = 0; i < sourceIndex.length; i += 3) if (!removed.has(i / 3)) expected.push(...sourceIndex.subarray(i, i + 3));
  requireValue(same(expected, [...keptIndex]), 'HAIR_INDICES');
  const used = new Set(keptIndex);
  // Some source identity-mask boundaries run through the baked ponytail.
  // Those old hair vertices remain in the exact source array but are unused.
  // Biological garment boundary positions and every delta remain protected.
  const joints = body.data(p.attributes.JOINTS_0).values, ws = body.data(p.attributes.WEIGHTS_0).values;
  const headJoints = new Set(['Head', 'head_end', 'headfront'].map(n => JOINT_NAMES.indexOf(n)));
  const headWeight = i => { let sum = 0; for (let k = 0; k < 4; k++) if (headJoints.has(joints[i * 4 + k])) sum += ws[i * 4 + k]; return sum; };
  let triangles = 0, capBoundaryError = 0;
  for (const primitive of mesh.primitives) {
    const count = body.data(primitive.attributes.POSITION).a.count;
    const js = body.data(primitive.attributes.JOINTS_0), weights = body.data(primitive.attributes.WEIGHTS_0);
    requireValue(js.width === 4 && weights.width === 4 && js.a.count === count && weights.a.count === count && primitive.attributes.JOINTS_1 === undefined && primitive.attributes.WEIGHTS_1 === undefined, 'FOUR_INFLUENCES');
    for (let i = 0; i < count; i++) {
      let sum = 0; for (let k = 0; k < 4; k++) { const j = js.values[i * 4 + k], w = weights.values[i * 4 + k]; requireValue(Number.isInteger(j) && j >= 0 && j < 24 && w >= 0 && w <= 1, 'SKIN_INFLUENCE'); sum += w; }
      requireValue(Math.abs(sum - 1) <= 1e-4, 'SKIN_WEIGHT_SUM');
    }
    requireValue(primitive.targets?.length === names.length && primitive.attributes._ASLOT !== undefined, 'MORPH_OR_ASLOT');
    const slots = body.data(primitive.attributes._ASLOT);
    requireValue(slots.width === 4 && slots.a.count === count && slots.values.every((v, i) => v === [10, 4, 11, 3][i % 4]), 'MATERIAL_ASLOT');
    for (const [ti, name] of names.entries()) {
      const delta = body.data(primitive.targets[ti].POSITION);
      requireValue(delta.width === 3 && delta.a.count === count, 'MORPH_LAYOUT');
      let support = 0;
      for (let i = 0; i < count; i++) {
        const norm = Math.hypot(...delta.values.subarray(i * 3, i * 3 + 3));
        if (norm > 1e-9 && (primitive !== p || used.has(i))) support++;
        if (FACE.includes(name)) requireValue(norm <= LIMIT_MM[name] / 1000 + 1e-7, `MORPH_SCULPT_LIMIT: ${name}`);
        if (primitive === p && norm > 1e-9 && FACE.includes(name)) requireValue(headWeight(i) > .30, `MORPH_HEAD_ONLY: ${name}`);
      }
      if (primitive === p) {
        requireValue(support > 0, `MORPH_EMPTY: ${name}`);
        for (const i of (BUILD.includes(name) ? [...new Set([...seams, ...identity])] : seams)) requireValue(delta.values.subarray(i * 3, i * 3 + 3).every(v => v === 0), `MORPH_PROTECTED_SEAM: ${name}`);
      }
    }
    const index = body.data(primitive.indices);
    requireValue(index.a.count % 3 === 0 && index.values.every(i => Number.isSafeInteger(i) && i >= 0 && i < count), 'TRIANGLE_INDICES');
    triangles += index.a.count / 3;
  }
  const position = body.data(p.attributes.POSITION).values, capPos = body.data(cap.attributes.POSITION).values;
  const sourceRepair = auditSourceRepair(source, body, audit);
  const closed = cap.extras.closedSkull, capIndex = body.data(cap.indices).values, edges = new Map();
  if (closed) {
  requireValue(Number.isSafeInteger(closed.vertices) && closed.vertices >= 4 && Number.isSafeInteger(closed.triangles) && closed.triangles >= 4 && closed.vertices <= capPos.length / 3 && closed.triangles * 3 <= capIndex.length, 'CAP_CLOSED_HEADER');
  for (let at = 0; at < closed.triangles * 3; at += 3) {
    const tri = [...capIndex.subarray(at, at + 3)];
    requireValue(new Set(tri).size === 3 && tri.every(i => i < closed.vertices), 'CAP_CLOSED_TRIANGLE');
    for (let k = 0; k < 3; k++) { const a = tri[k], b = tri[(k + 1) % 3], key = a < b ? `${a},${b}` : `${b},${a}`; edges.set(key, (edges.get(key) ?? 0) + 1); }
  }
  requireValue([...edges.values()].every(n => n === 2), 'CAP_CLOSED_TOPOLOGY');
  } else requireValue(cap.extras.sourceBoundaryPatch === true, 'CAP_PATCH_HEADER');
  for (const [ci, si] of audit.capSeamPairs ?? []) {
    requireValue(Number.isSafeInteger(ci) && ci >= 0 && ci < capPos.length / 3 && Number.isSafeInteger(si) && si >= 0 && si < position.length / 3, 'CAP_SEAM_INDEX');
    for (let k = 0; k < 3; k++) capBoundaryError = Math.max(capBoundaryError, Math.abs(capPos[ci * 3 + k] - position[si * 3 + k]));
    for (let n = 0; n < names.length; n++) {
      const a = body.data(p.targets[n].POSITION).values, b = body.data(cap.targets[n].POSITION).values;
      requireValue([0, 1, 2].every(k => a[si * 3 + k] === b[ci * 3 + k]), 'CAP_MORPH_SEAM');
    }
  }
  requireValue(audit.capSeamPairs?.length > 0 && capBoundaryError === 0, 'CAP_POSITION_SEAM');
  const scalpUnion = auditScalpUnion(body, p, cap, audit.capSeamPairs ?? [], source, removed);
  const sourcePreservation = sourceTriangleDiff(source, body, audit, false, sourceRepair);
  const sourceRegions = auditTriangleRegions(source, s, audit, removed, seams, used, sourceRepair);
  const qualityFailures = [];
  if (!scalpUnion.manifold) qualityFailures.push('SCALP_UNION_NOT_MANIFOLD');
  if (!sourcePreservation.maskRecorded) qualityFailures.push('SCALP_EDIT_MASK_MISSING');
  if (!scalpUnion.normalsContinuous) qualityFailures.push('SCALP_NORMAL_CONTINUITY_UNPROVED');
  if (scalpUnion.maxBoundaryGapM === null || scalpUnion.maxBoundaryGapM >= .0005) qualityFailures.push('SCALP_BOUNDARY_GAP');
  if (!sourceRegions.complete) qualityFailures.push('SCALP_TRIANGLE_REVIEW_INCOMPLETE');
  if (audit.sourceTriangleAudit?.visualReview?.status !== 'accepted') qualityFailures.push('SCALP_RENDER_REVIEW_REJECTED');
  if (sourceRegions.biological && sourceRegions.biological.kept !== sourceRegions.biological.total) qualityFailures.push('SCALP_BIOLOGICAL_TRIANGLE_REMOVED');
  if (sourceRegions.hair?.kept) qualityFailures.push('SCALP_VERIFIED_HAIR_INDEXED');
  if (sourceRegions.boundary?.unresolvedVertices || sourceRegions.boundary && sourceRegions.boundary.biologicalVertices !== sourceRegions.boundary.biologicalRetained) qualityFailures.push('SCALP_A12_BOUNDARY_UNRESOLVED');
  if (requireScalpQuality) requireValue(qualityFailures.length === 0, qualityFailures.join('; '));
  const crown = Math.max(...source.data(s.attributes.POSITION).values.filter((_, i) => i % 3 === 1));
  requireValue(Math.abs(crown - profile.crownHeightM) < 1e-7, 'CROWN_MEASUREMENT');
  const measures = measured ? measureBuilds(body, crown, identity) : null;
  if (measures) for (const [name, values] of Object.entries(measures)) for (const [region, value] of Object.entries(values)) requireValue(Math.abs(value - MULTIPLIERS[name][region === 'shoulder' ? 1 : 0]) < .002, `BUILD_MULTIPLIER: ${name}/${region}=${value}`);
  const semantic = sha(Buffer.concat(body.json.meshes.flatMap(m => m.primitives.flatMap(p => [body.data(p.indices).raw, ...Object.keys(p.attributes).sort().map(k => body.data(p.attributes[k]).raw), ...p.targets.map(t => body.data(t.POSITION).raw)])).concat([body.data(body.json.skins[0].inverseBindMatrices).raw, Buffer.from(JSON.stringify(body.json.nodes)), Buffer.from(JSON.stringify(body.json.animations))])));
  return { ...rig, sourceCrownHeightM: crown, sourceVertices: source.data(s.attributes.POSITION).a.count, triangles, removedHairTriangles: removed.size, protectedSeamVertices: seams.length, retainedProtectedSeamVertices: seams.filter(i => used.has(i)).length, closedScalpEdges: edges.size, capBoundaryError, scalpUnion, sourceRegions, sourcePreservation, scalpQuality: { accepted: qualityFailures.length === 0, failures: qualityFailures }, measures, semanticSha256: semantic };
}

export function parseArgs(args) {
  const options = {};
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    requireValue(['--family', '--sources', '--d4', '--upstream', '--out', '--resume'].includes(key) && !Object.hasOwn(options, key.slice(2)), `CLI_OPTION: ${key}`);
    if (key === '--resume') options.resume = true;
    else { requireValue(args[i + 1] && !args[i + 1].startsWith('--'), `CLI_VALUE: ${key}`); options[key.slice(2)] = args[++i]; }
  }
  requireValue(FAMILIES.includes(options.family) && options.sources && options.d4 && options.out, 'Usage: --family body|pilot|garments|hair|overlays|headwear|props_a|props_b --sources <root> --d4 <root> [--upstream <root>] --out <new-root> [--resume]');
  return options;
}

async function launchBlender(executable, args, { timeout, logFile, fs, signal }) {
  const { spawn } = await import('node:child_process');
  const output = await fs.open(logFile, 'w');
  try {
    await new Promise((resolve, reject) => {
      const child = spawn(executable, args, { windowsHide: true, stdio: ['ignore', output.fd, output.fd], timeout, killSignal: 'SIGKILL', signal,
        env: { ...process.env, OMP_NUM_THREADS: '4', OPENBLAS_NUM_THREADS: '4', MKL_NUM_THREADS: '4' } });
      child.once('error', reject);
      child.once('close', (code, signal) => code === 0 ? resolve() : reject(new Error(`BLENDER_EXIT: ${code}/${signal}; ${logFile}`)));
    });
  } finally { await output.close(); }
}

export async function buildHost(options, adapters = {}) {
  requireValue(FAMILIES.includes(options.family) && options.sources && options.d4 && options.out, 'BUILD_OPTIONS');
  const path = adapters.path ?? await import('node:path'), fs = adapters.fs ?? await import('node:fs/promises');
  const repo = options.repo ?? fileURLToPath(new URL('../../', import.meta.url));
  const read = adapters.read ?? (p => fs.readFile(p));
  const readJSON = async p => JSON.parse(await read(p));
  const sources = path.resolve(options.sources), d4 = path.resolve(options.d4), out = path.resolve(options.out);
  const inside = (parent, child) => { const rel = path.relative(parent, child); return rel === '' || rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel); };
  requireValue(!inside(repo, out) && !inside(sources, out) && !inside(d4, out) && !inside(out, sources) && !inside(out, d4), 'OUTPUT_MUST_BE_EXTERNAL_AND_DISJOINT');
  const receipt = await readJSON(path.join(repo, 'content/v2/npc5/body_contract.json'));
  const hairTableBytes = await read(path.join(repo, 'tests/npc5/fixtures/nk1b/hair_table.json'));
  const hairTable = JSON.parse(hairTableBytes);
  requireValue(hairTable.schema === 'npc5-hair-table/1', 'HAIR_TABLE_SCHEMA');
  const contract = await readJSON(path.join(repo, 'content/v2/npc5/source_contract.json'));
  requireValue(receipt.schema === 'npc5-body/2' && contract.schema === 'npc5-source/1' && same(receipt.rig.jointNames, JOINT_NAMES), 'SOURCE_CONTRACT_SCHEMA');
  const checkerPaths = [...new Set([...contract.ingestion.map(p => p.path), ...contract.references.map(p => p.path), 'content/v2/npc5/source_contract.json', 'content/v2/look_kit.json', 'content/v2/npc_looks.json', 'content/v2/player_outfits.json', 'content/v2/npc_index.json'])].sort();
  const inputs = [];
  for (const pin of receipt.sources) {
    const bytes = await read(path.join(sources, pin.path));
    requireValue(sha(bytes) === pin.sha256, `SOURCE_HASH: ${pin.path}`);
    inputs.push({ path: `n1/${pin.path}`, bytes: bytes.length, sha256: pin.sha256 });
  }
  for (const pin of contract.sources.filter(p => p.path.startsWith('D4/'))) {
    const bytes = await read(path.join(d4, pin.path.slice(3)));
    requireValue(sha(bytes) === pin.sha256, `D4_HASH: ${pin.path}`); inputs.push({ path: pin.path, bytes: bytes.length, sha256: sha(bytes) });
  }
  const tools = [];
  for (const relative of ['tools/npc5/build_host.mjs', 'tools/npc5/blender/core.py', 'tools/npc5/blender/body.py', 'content/v2/npc5/body_contract.json', 'tools/lib/glb_io.mjs', 'tests/npc5/fixtures/nk1b/hair_table.json']) {
    const bytes = relative === 'tests/npc5/fixtures/nk1b/hair_table.json' ? hairTableBytes : await read(path.join(repo, relative)); tools.push({ path: relative, sha256: sha(bytes) });
  }
  let upstream = null;
  if (options.upstream) {
    const file = path.join(path.resolve(options.upstream), 'MANIFEST.json'), bytes = await read(file), manifest = JSON.parse(bytes);
    requireValue(manifest.schema === 'npc5-bundle/1', 'UPSTREAM_SCHEMA');
    for (const entry of [...manifest.parts.map(p => p.file), ...manifest.textures.map(t => t.file)]) {
      requireValue(/^[A-Za-z0-9_./-]+$/.test(entry.path) && entry.path.split('/').every(v => v && v !== '.' && v !== '..'), 'UPSTREAM_PATH');
      const b = await read(path.join(path.resolve(options.upstream), entry.path));
      requireValue(b.length === entry.bytes && sha(b) === entry.sha256, `UPSTREAM_HASH: ${entry.path}`);
    }
    upstream = { schema: manifest.schema, sha256: sha(bytes) };
  }
  const executable = options.blender ?? process.env.NPC5_BLENDER ?? process.env.BLENDER_PATH ?? 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe';
  // Tool version is checked with an injected adapter in hermetic tests.
  const version = adapters.version ? await adapters.version(executable) : await (async () => {
    const { execFile } = await import('node:child_process');
    return new Promise((resolve, reject) => execFile(executable, ['--background', '--threads', '4', '--version'], { windowsHide: true, timeout: 60000, maxBuffer: 65536 }, (err, stdout) => err ? reject(err) : resolve(stdout.split(/\r?\n/)[0])));
  })();
  requireValue(/^Blender 5\.2\./.test(version), 'BLENDER_VERSION');
  const blenderSha256 = adapters.version ? (adapters.blenderSha256 ?? null) : sha(await read(executable));
  const provenance = { schema: 'npc5-build-input/2', family: options.family, seed: 0, roundDecimals: 9, inputs, tools,
    sourceContractSha256: sha(Buffer.from(JSON.stringify(contract))), upstream, blender: version, blenderSha256, node: process.version, pythonThreads: 4, gpu: 0 };
  const buildKey = sha(Buffer.from(JSON.stringify(provenance)));
  const checkpointPath = path.join(out, 'BUILD.json');
  const exists = async p => { try { await fs.access(p); return true; } catch (e) { if (e.code === 'ENOENT') return false; throw e; } };
  if (await exists(out)) {
    if (options.resume && await exists(checkpointPath)) {
      const checkpoint = await readJSON(checkpointPath);
      requireValue(checkpoint.buildKey === buildKey && checkpoint.status === 'complete', 'STALE_CHECKPOINT');
      requireValue(checkpoint.schema === 'npc5-checkpoint/2' && Array.isArray(checkpoint.outputs), 'RESUME_CHECKPOINT_SCHEMA');
      const manifestBytes = await read(path.join(out, 'MANIFEST.json'));
      requireValue(sha(manifestBytes) === checkpoint.manifestSha256, 'RESUME_MANIFEST_HASH');
      const manifest = JSON.parse(manifestBytes);
      requireValue(manifest.schema === 'npc5-bundle/1' && manifest.family === options.family && manifest.build?.buildKey === buildKey && manifest.sourceContractSha256 === provenance.sourceContractSha256 && Array.isArray(manifest.parts) && manifest.parts.length > 0 && Array.isArray(manifest.textures), 'RESUME_MANIFEST_CONTRACT');
      const references = [...manifest.parts.flatMap(p => [p.file, p.audit]), ...manifest.textures.map(t => t.file)];
      const validPath = relative => typeof relative === 'string' && /^[A-Za-z0-9_./-]+$/.test(relative) && relative.split('/').every(v => v && v !== '.' && v !== '..');
      const validEntry = entry => entry && validPath(entry.path) && Number.isSafeInteger(entry.bytes) && entry.bytes >= 0 && /^[a-f0-9]{64}$/.test(entry.sha256);
      requireValue(references.every(validEntry) && manifest.parts.every(p => validPath(p.blend)) && checkpoint.outputs.every(validEntry), 'RESUME_OUTPUT_ENTRY');
      const required = new Set(['FAMILY.json', 'BODY_AUDIT.json', ...checkerPaths, ...references.map(e => e.path), ...manifest.parts.map(p => p.blend)]);
      const recorded = new Map(checkpoint.outputs.map(e => [e.path, e]));
      requireValue(recorded.size === checkpoint.outputs.length && recorded.size === required.size && [...required].every(p => recorded.has(p)), 'RESUME_INCOMPLETE_OUTPUTS');
      for (const entry of references) requireValue(recorded.get(entry.path).bytes === entry.bytes && recorded.get(entry.path).sha256 === entry.sha256, `RESUME_REFERENCE_HASH: ${entry.path}`);
      for (const entry of checkpoint.outputs) { const bytes = await read(path.join(out, entry.path)); requireValue(bytes.length === entry.bytes && sha(bytes) === entry.sha256, `RESUME_OUTPUT_HASH: ${entry.path}`); }
      if (options.family === 'body') for (const part of manifest.parts.filter(p => p.variant === 'full')) auditBody({ source: await read(path.join(sources, part.sex === 'M' ? 'assets/N1_Nam.glb' : 'assets/N1_Nu.glb')), body: await read(path.join(out, part.file.path)), audit: await readJSON(path.join(out, part.audit.path)) });
      return { resumed: true, buildKey, manifest };
    }
    requireValue((await fs.readdir(out)).length === 0, options.resume ? 'STALE_OR_INCOMPLETE_CHECKPOINT_USE_NEW_OUTPUT' : 'OUTPUT_NOT_EMPTY');
  } else await fs.mkdir(out, { recursive: true });
  const configured = options.timeoutMs ?? Number(process.env.NPC5_CHILD_TIMEOUT_MS ?? 55 * 60 * 1000);
  const deadline = options.deadlineMs ?? Number(process.env.NPC5_DEADLINE_MS ?? Date.now() + configured + 20 * 60 * 1000);
  const timeout = Math.min(configured, deadline - Date.now() - 20 * 60 * 1000);
  requireValue(Number.isFinite(timeout) && timeout >= 1000, 'BUILD_DEADLINE_RESERVE');
  const contextPath = path.join(out, '.context.json');
  await fs.writeFile(contextPath, JSON.stringify({ bodyContract: receipt, sourceContract: contract, hairTable, provenance }));
  try {
    const args = ['--background', '--threads', '4', '--factory-startup', '--disable-autoexec', '--python-exit-code', '1', '--python', path.join(repo, 'tools/npc5/blender/core.py'), '--', '--family', options.family, '--sources', sources, '--d4', d4, '--out', out, '--context', contextPath];
    if (options.upstream) args.push('--upstream', path.resolve(options.upstream));
    const launch = adapters.launch ?? ((exe, args, opts) => launchBlender(exe, args, { ...opts, fs }));
    await launch(executable, args, { timeout, windowsHide: true, logFile: path.join(out, 'blender.log'), signal: options.signal });
    const family = await readJSON(path.join(out, 'FAMILY.json'));
    const manifest = { schema: 'npc5-bundle/1', family: options.family, sourceContractSha256: provenance.sourceContractSha256,
      build: { ...provenance, buildKey, pythonTools: family.toolVersions ?? null }, parts: family.parts, textures: family.textures, atlases: [], profiles: [], propIds: [], looks: [], evidence: family.evidence };
    const audits = {};
    if (options.family === 'body') for (const part of manifest.parts.filter(p => p.variant === 'full')) audits[part.sex] = auditBody({ source: await read(path.join(sources, part.sex === 'M' ? 'assets/N1_Nam.glb' : 'assets/N1_Nu.glb')), body: await read(path.join(out, part.file.path)), audit: await readJSON(path.join(out, part.audit.path)) });
    // A standalone checker workspace, outside code: its CLI resolves paths at cwd.
    const checkerFiles = [];
    for (const relative of checkerPaths) {
      const bytes = await read(path.join(repo, relative));
      const dest = path.join(out, relative); await fs.mkdir(path.dirname(dest), { recursive: true }); await fs.writeFile(dest, bytes);
      checkerFiles.push({ path: relative, bytes: bytes.length, sha256: sha(bytes) });
    }
    const manifestBytes = Buffer.from(JSON.stringify(manifest, null, 2) + '\n');
    await fs.writeFile(path.join(out, 'MANIFEST.json'), manifestBytes);
    await fs.writeFile(path.join(out, 'BODY_AUDIT.json'), JSON.stringify(audits, null, 2) + '\n');
    const outputs = [];
    for (const entry of [...manifest.parts.map(p => p.file), ...manifest.textures.map(t => t.file), ...manifest.parts.map(p => p.audit)]) {
      const bytes = await read(path.join(out, entry.path)); requireValue(bytes.length === entry.bytes && sha(bytes) === entry.sha256, `OUTPUT_HASH: ${entry.path}`);
      if (!outputs.some(o => o.path === entry.path)) outputs.push(entry);
    }
    for (const relative of ['FAMILY.json', 'BODY_AUDIT.json', ...new Set(manifest.parts.map(p => p.blend))]) {
      const bytes = await read(path.join(out, relative)); outputs.push({ path: relative, bytes: bytes.length, sha256: sha(bytes) });
    }
    outputs.push(...checkerFiles);
    await fs.writeFile(checkpointPath, JSON.stringify({ schema: 'npc5-checkpoint/2', status: 'complete', buildKey, manifestSha256: sha(manifestBytes), outputs }, null, 2) + '\n');
    return { resumed: false, buildKey, manifest, audits };
  } finally { await fs.unlink(contextPath).catch(() => {}); }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try { const result = await buildHost(parseArgs(process.argv.slice(2))); console.log(`NPC5_BUILD family=${result.manifest.family} parts=${result.manifest.parts.length} resumed=${result.resumed} key=${result.buildKey}`); }
  catch (error) { console.error(error.stack); process.exitCode = 1; }
}
