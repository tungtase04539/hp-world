import { inspectGLB } from '../../npcm/validate.mjs';
import { writeGlb } from '../../lib/glb_io.mjs';
import { prepareSkin, posedVertices } from '../../npc4_skin_check.mjs';
import { sha256, jsonBytes } from '../nqocq2/bundle.mjs';

const length = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]));
const point = (positions, i) => Array.from(positions.slice(i * 3, i * 3 + 3));
const identity = (position, uv) => [...position, ...uv].map(v => Object.is(v, -0) ? 0 : v).join(',');

export function bodyData(glb) {
  const model = inspectGLB(writeGlb(glb)), g = model.json, p = g.meshes[0].primitives[0];
  return {
    positions: Array.from(model.accessor(p.attributes.POSITION)),
    uv: Array.from(model.accessor(p.attributes.TEXCOORD_0)),
    joints: Array.from(model.accessor(p.attributes.JOINTS_0)),
    weights: Array.from(model.accessor(p.attributes.WEIGHTS_0)),
    indices: Array.from(model.accessor(p.indices)),
    names: g.skins[0].joints.map(i => g.nodes[i].name),
  };
}

// This selection is called on R1 only. The resulting identities, including
// their original bind lengths, are the population for subsequent evaluation.
export function freezeWinterEdges(glb, { assetSha256 } = {}) {
  const data = bodyData(glb), { positions, uv, joints, weights, indices, names } = data;
  const count = positions.length / 3;
  let height = -Infinity;
  for (let i = 1; i < positions.length; i += 3) height = Math.max(height, positions[i]);
  const masks = { hem: new Uint8Array(count), sleeves: new Uint8Array(count) };
  for (let i = 0; i < count; i++) {
    let torso = 0, arm = 0, hand = 0, leg = 0;
    for (let k = 0; k < 4; k++) {
      const name = names[joints[i * 4 + k]], w = weights[i * 4 + k];
      if (/Hips|Spine/.test(name)) torso += w;
      if (/Arm/.test(name)) arm += w;
      if (/Hand/.test(name)) hand += w;
      if (/Leg/.test(name)) leg += w;
    }
    const y = positions[i * 3 + 1] / height;
    masks.hem[i] = Number(y >= .56 && y <= .63 && torso > .25 && arm < .25 && leg < .5);
    masks.sleeves[i] = Number(y >= .45 && y <= .90 && arm > .5 && hand < .25);
  }
  const vertices = new Map(), edges = [];
  for (const [region, mask] of Object.entries(masks)) {
    const seen = new Set();
    for (let t = 0; t < indices.length; t += 3) for (let k = 0; k < 3; k++) {
      const a = indices[t + k], b = indices[t + (k + 1) % 3];
      if (!mask[a] || !mask[b]) continue;
      const ids = [a, b].sort((x, y) => x - y), key = ids.join(',');
      const bindLengthM = length(point(positions, a), point(positions, b));
      if (seen.has(key) || bindLengthM <= 1e-6) continue;
      seen.add(key);
      for (const i of ids) if (!vertices.has(i)) vertices.set(i, {
        id: i, position: point(positions, i), uv: uv.slice(i * 2, i * 2 + 2),
        joints: joints.slice(i * 4, i * 4 + 4), weights: weights.slice(i * 4, i * 4 + 4),
      });
      edges.push({ id: region + ':' + key, region, vertices: ids, bindLengthM, triangle: t / 3 });
    }
    if (!seen.size) throw Error('NQOCQ3 empty frozen winter region ' + region);
  }
  const result = {
    schema: 'hp.nqocq3-winter-identities/1', assetSha256, vertexCount: count,
    selection: 'R1 legacy hem/sleeve population; never recomputed from candidate weights',
    vertices: [...vertices.values()].sort((a, b) => a.id - b.id), edges,
    poses: ['Walk', 'Run', 'SitDown', 'Sit'].flatMap(clip => [0, .25, .5, .75, 1].map(fraction => ({ clip, fraction }))),
  };
  return { ...result, identitiesSha256: sha256(jsonBytes(result)) };
}

export function verifyFrozenIdentities(frozen) {
  if (frozen?.schema !== 'hp.nqocq3-winter-identities/1' || !frozen.edges?.length || !frozen.vertices?.length)
    throw Error('NQOCQ3 missing frozen winter identities');
  const { identitiesSha256, ...payload } = frozen;
  if (sha256(jsonBytes(payload)) !== identitiesSha256) throw Error('NQOCQ3 frozen winter identity hash mismatch');
  const vertices = new Map(frozen.vertices.map(v => [v.id, v]));
  if (vertices.size !== frozen.vertices.length || new Set(frozen.edges.map(e => e.id)).size !== frozen.edges.length)
    throw Error('NQOCQ3 duplicate frozen winter identities');
  for (const e of frozen.edges) {
    const [a, b] = e.vertices.map(i => vertices.get(i));
    if (!a || !b || !Number.isFinite(e.bindLengthM) || e.bindLengthM <= 1e-6 || Math.abs(length(a.position, b.position) - e.bindLengthM) > 1e-12)
      throw Error('NQOCQ3 invalid frozen bind edge');
  }
  return vertices;
}

// Position/UV correspondence does not depend on candidate influences. Removing
// an original edge, including during remeshing, is an explicit coverage failure.
export function mapFrozenEdges(frozen, candidate) {
  verifyFrozenIdentities(frozen);
  const keys = new Map(), byId = new Map();
  for (let i = 0; i < candidate.positions.length / 3; i++) {
    const key = identity(point(candidate.positions, i), candidate.uv.slice(i * 2, i * 2 + 2));
    if (!keys.has(key)) keys.set(key, []);
    keys.get(key).push(i);
  }
  for (const v of frozen.vertices) {
    const matches = keys.get(identity(v.position, v.uv)) ?? [];
    // Preserve the original index when duplicate UV wedges are indistinguishable.
    if (matches.includes(v.id)) byId.set(v.id, v.id);
    else if (matches.length === 1) byId.set(v.id, matches[0]);
  }
  const actualEdges = new Set();
  for (let i = 0; i < candidate.indices.length; i += 3) for (let k = 0; k < 3; k++)
    actualEdges.add([candidate.indices[i + k], candidate.indices[i + (k + 1) % 3]].sort((a, b) => a - b).join(','));
  const missing = [], mapped = [];
  for (const edge of frozen.edges) {
    const ids = edge.vertices.map(i => byId.get(i));
    if (ids.some(i => i === undefined) || !actualEdges.has([...ids].sort((a, b) => a - b).join(','))) missing.push(edge.id);
    else mapped.push({ ...edge, candidateVertices: ids });
  }
  return { pass: missing.length === 0, coverage: mapped.length / frozen.edges.length, expected: frozen.edges.length, mapped, missing };
}

export function measureFrozenPose(frozen, candidate, positions) {
  const coverage = mapFrozenEdges(frozen, candidate);
  if (positions.length !== candidate.positions.length || positions.some(v => !Number.isFinite(v)))
    throw Error('NQOCQ3 nonfinite or missing posed vertices');
  const rows = Object.fromEntries(['hem', 'sleeves'].map(region => {
    const ratios = coverage.mapped.filter(e => e.region === region).map(e => ({
      id: e.id, ratio: length(...e.candidateVertices.map(i => point(positions, i))) / e.bindLengthM,
    })).sort((a, b) => a.ratio - b.ratio);
    return [region, { edges: ratios.length, p99: ratios[Math.ceil(ratios.length * .99) - 1]?.ratio ?? null,
      maximum: ratios.at(-1)?.ratio ?? null, worst: ratios.slice(-5) }];
  }));
  return { pass: coverage.pass && Object.values(rows).every(r => r.p99 !== null && r.p99 <= 2),
    coverage: coverage.coverage, expectedEdges: coverage.expected, missing: coverage.missing, regions: rows };
}

export async function measureFrozenWinter(glb, frozen) {
  const candidate = bodyData(glb), body = { json: structuredClone(glb.json), bin: glb.bin };
  body.json.meshes[0].primitives = body.json.meshes[0].primitives.slice(0, 1);
  const skin = await prepareSkin(body), rows = [];
  for (const pose of frozen.poses) {
    const clip = skin.animations.find(c => c.name === pose.clip);
    if (!clip) throw Error('NQOCQ3 missing frozen pose ' + pose.clip);
    const duration = Math.max(...clip.channels.map(c => c.times.at(-1)));
    rows.push({ ...pose, seconds: duration * pose.fraction,
      ...measureFrozenPose(frozen, candidate, posedVertices(skin, clip, duration * pose.fraction)) });
  }
  return {
    pass: rows.every(r => r.pass), coverage: Math.min(...rows.map(r => r.coverage)),
    p99: Math.max(...rows.flatMap(r => Object.values(r.regions).map(v => v.p99 ?? Infinity))),
    maximum: Math.max(...rows.flatMap(r => Object.values(r.regions).map(v => v.maximum ?? Infinity))),
    target: 1.5, hardMaximum: 2, rows,
  };
}
