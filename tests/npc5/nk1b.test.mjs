import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { writeGlb } from '../../tools/lib/glb_io.mjs';

const moduleURL = new URL('../../tools/npc5/build_host.mjs', import.meta.url);
const hash = b => createHash('sha256').update(b).digest('hex');

// Construct a tiny, complete GLB in memory. No binary fixture, source blob,
// Blender install, jobs-out path or dependency outside the checkout is needed.
function tinyPair(m, fixture, { closedOverlap = false, inheritedNonManifold = false, repairInherited = false } = {}) {
  const j = { asset: { version: '2.0' }, buffers: [{ byteLength: 0 }], bufferViews: [], accessors: [],
    nodes: m.JOINT_NAMES.map((name, i) => ({ name, translation: [0, i ? 5 : 90, 0], children: [] })),
    meshes: [], skins: [], scenes: [{ nodes: [24, 25] }], scene: 0, animations: [] };
  fixture.parents.forEach((parent, i) => { if (parent !== null) j.nodes[parent].children.push(i); });
  j.nodes.push({ name: 'Armature', scale: [.01, .01, .01], children: [0] }, { name: 'body', mesh: 0, skin: 0 });
  let bin = Buffer.alloc(0);
  function array(values, type = 'VEC3', componentType = 5126) {
    const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type], flat = values.flat(Infinity);
    const size = componentType === 5121 ? 1 : 4, data = Buffer.alloc(flat.length * size);
    flat.forEach((v, i) => componentType === 5121 ? data.writeUInt8(v, i) : componentType === 5125 ? data.writeUInt32LE(v, i * 4) : data.writeFloatLE(v, i * 4));
    const offset = Math.ceil(bin.length / 4) * 4; bin = Buffer.concat([bin, Buffer.alloc(offset - bin.length), data]);
    j.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: data.length });
    const accessor = { bufferView: j.bufferViews.length - 1, componentType, type, count: flat.length / width };
    if (type === 'VEC3') { accessor.min = [0, 1, 2].map(k => Math.min(...flat.filter((_, i) => i % 3 === k))); accessor.max = [0, 1, 2].map(k => Math.max(...flat.filter((_, i) => i % 3 === k))); }
    j.accessors.push(accessor); return j.accessors.length - 1;
  }
  const points = [], joints = [], weights = [], uv = [], triangles = [], n = fixture.segments;
  for (const [ri, ring] of fixture.rings.entries()) for (let k = 0; k < n; k++) {
    const a = k / n * Math.PI * 2; points.push([Math.cos(a) * ring.radiusX, ring.y, Math.sin(a) * ring.radiusZ]);
    joints.push([m.JOINT_NAMES.indexOf(ring.joint), 0, 0, 0]); weights.push([1, 0, 0, 0]); uv.push([k / n, ri / fixture.rings.length]);
    if (ri) { const a = (ri - 1) * n + k, b = (ri - 1) * n + (k + 1) % n, c = ri * n + k, d = ri * n + (k + 1) % n; triangles.push([a, b, d], [a, d, c]); }
  }
  // Close the synthetic source at both ends. Global union topology must be
  // tested against a complete source, without exempting inherited open edges.
  const stripTriangles = triangles.length, sourceBottom = points.length, sourceTop = points.length + 1;
  points.push([0, fixture.rings[0].y, 0], [0, fixture.crownM, 0]);
  joints.push([0, 0, 0, 0], [17, 0, 0, 0]); weights.push([1, 0, 0, 0], [1, 0, 0, 0]); uv.push([.5, 0], [.5, 1]);
  for (let k = 0; k < n; k++) {
    triangles.push([sourceBottom, (k + 1) % n, k]);
    const topRing = (fixture.rings.length - 1) * n;
    triangles.push([topRing + k, topRing + (k + 1) % n, sourceTop]);
  }
  if (inheritedNonManifold) triangles.push([...triangles[n * 12]]);
  const identity = Array.from({ length: 24 }, () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const p = { attributes: { POSITION: array(points), NORMAL: array(points.map(() => [0, 0, 1])), TEXCOORD_0: array(uv, 'VEC2'), JOINTS_0: array(joints, 'VEC4', 5121), WEIGHTS_0: array(weights, 'VEC4') }, indices: array(triangles, 'SCALAR', 5125) };
  j.skins.push({ joints: m.JOINT_NAMES.map((_, i) => i), inverseBindMatrices: array(identity, 'MAT4') });
  const time = array([0, 1], 'SCALAR'), output = array([[0, 90, 0], [0, 90, 0]]);
  j.animations.push({ name: 'Idle', channels: [{ sampler: 0, target: { node: 0, path: 'translation' } }], samplers: [{ input: time, output }] });
  j.meshes.push({ primitives: [structuredClone(p)] });
  j.buffers[0].byteLength = bin.length;
  const source = writeGlb({ json: structuredClone(j), bin });
  const { seams, identity: identityIds } = m.seamSourceIds(m.parseBody(source));
  const boundaryRing = fixture.rings.length - 2, removed = triangles.map((_, i) => i).filter(i => i >= (fixture.rings.length - 2) * n * 2 && i < stripTriangles || triangles[i].includes(sourceTop));
  const hairRemoved = new Set(removed);
  const bodyFields = {}, names = [...m.FACE, ...m.BUILD];
  for (const [ti, name] of names.entries()) bodyFields[name] = points.map((p, i) => {
    if (m.FACE.includes(name)) return joints[i][0] === 17 ? [0, 0, m.LIMIT_MM[name] / 2000] : [0, 0, 0];
    if (seams.includes(i) || identityIds.includes(i)) return [0, 0, 0];
    const [g, s] = { build_slim: [.94, .97], build_heavy: [1.10, 1.03], build_athletic: [1.02, 1.05] }[name];
    return [p[0] * ((p[1] > 1.3 ? s : g) - 1) / .7, 0, p[2] * (g - 1) / .7];
  });
  const capPoints = points.slice(boundaryRing * n, (boundaryRing + 1) * n).concat(closedOverlap ? [[0, 1.734, 0], [0, 1.56, 0]] : [[0, 1.734, 0]]), capPairs = Array.from({ length: n }, (_, i) => [i, boundaryRing * n + i]);
  const cap = { attributes: { POSITION: array(capPoints), NORMAL: array(capPoints.map((_, i) => i < n ? [0, 0, 1] : [0, 1, 0])), TEXCOORD_0: array(capPoints.map(() => [.5, .5]), 'VEC2'), JOINTS_0: array(capPoints.map(() => [17, 0, 0, 0]), 'VEC4', 5121), WEIGHTS_0: array(capPoints.map(() => [1, 0, 0, 0]), 'VEC4'), _ASLOT: array(capPoints.map(() => [10, 4, 11, 3]), 'VEC4') }, indices: array(Array.from({ length: n }, (_, i) => closedOverlap ? [[i, (i + 1) % n, n], [(i + 1) % n, i, n + 1]] : [[i, (i + 1) % n, n]]), 'SCALAR', 5125), extras: { npc5Scalp: true, offsetM: 0, ...(closedOverlap ? { closedSkull: { vertices: n + 2, triangles: n * 2 } } : { sourceBoundaryPatch: true }) } };
  let sourceRepair;
  const repairCornerSources = new Map();
  if (repairInherited) {
    assert.equal(inheritedNonManifold, true);
    const ordinal = n * 4, dropped = triangles.length - 1, original = triangles[ordinal];
    const start = capPoints.length;
    original.forEach((old, k) => { capPoints.push(points[old]); capPairs.push([start + k, old]); repairCornerSources.set(start + k, old); });
    const vertices = Array.from({ length: capPoints.length }, (_, i) => i);
    cap.attributes.POSITION = array(capPoints);
    cap.attributes.NORMAL = array(vertices.map(i => i === n ? [0, 1, 0] : [0, 0, 1]));
    cap.attributes.TEXCOORD_0 = array(vertices.map(i => repairCornerSources.has(i) ? uv[repairCornerSources.get(i)] : [.5, .5]), 'VEC2');
    cap.attributes.JOINTS_0 = array(vertices.map(i => repairCornerSources.has(i) ? joints[repairCornerSources.get(i)] : [17, 0, 0, 0]), 'VEC4', 5121);
    cap.attributes.WEIGHTS_0 = array(vertices.map(() => [1, 0, 0, 0]), 'VEC4');
    cap.attributes._ASLOT = array(vertices.map(() => [10, 4, 11, 3]), 'VEC4');
    const initialTriangles = Array.from({ length: n }, (_, i) => closedOverlap ? [[i, (i + 1) % n, n], [(i + 1) % n, i, n + 1]] : [[i, (i + 1) % n, n]]).flat();
    cap.indices = array([...initialTriangles, [start, start + 1, start + 2]], 'SCALAR', 5125);
    const copyTriangle = initialTriangles.length;
    const corners = original.map(source => ({ source, mode: 'copy', offsetM: [0, 0, 0] }));
    sourceRepair = { schema: 'npc5-source-repair/1', sourceSha256: hash(source),
      relocated: [{ ordinal, capTriangle: copyTriangle, offsets: corners.map(c => c.offsetM), windingFix: false, class: 'join-normal-ring', region: 'Spine02', copies: [{ capTriangle: copyTriangle, corners }] }],
      deleted: [{ ordinal: dropped, class: 'lid', coverageMaxM: 0, region: 'Head' }], fills: [] };
    removed.push(ordinal, dropped); removed.sort((a, b) => a - b);
  }
  p.indices = array(triangles.filter((_, i) => !removed.includes(i)), 'SCALAR', 5125);
  p.attributes._ASLOT = array(points.map(() => [10, 4, 11, 3]), 'VEC4');
  p.attributes._NPC5_SOURCE = array(points.map((_, i) => i), 'SCALAR', 5125);
  p.targets = names.map(name => ({ POSITION: array(bodyFields[name]) }));
  cap.targets = names.map(name => ({ POSITION: array(capPoints.map((_, i) => repairCornerSources.has(i) ? bodyFields[name][repairCornerSources.get(i)] : i < n ? bodyFields[name][boundaryRing * n + i] : [0, 0, 0])) }));
  j.meshes[0] = { primitives: [p, cap], weights: names.map(() => 0), extras: { targetNames: names, morphRanges: Object.fromEntries(names.map(name => [name, m.morphRange(name)])), faceSculptLimitMm: m.LIMIT_MM } };
  j.scenes[0].extras = { n2SharedBody: { version: 2, npcOnly: true, sourceSha256: hash(source), crownHeightM: 1.75 } };
  j.buffers[0].byteLength = bin.length;
  const body = writeGlb({ json: j, bin });
  const sourceTriangleAudit = { schema: 'npc5-source-triangle-audit/1', reviewStatus: 'complete', visualReview: { status: 'accepted', synthetic: true }, sourceSha256: hash(source), sourceIndexSha256: hash(m.parseBody(source).data(m.parseBody(source).json.meshes[0].primitives[0].indices).raw),
    triangles: triangles.map((tri, i) => [i, hairRemoved.has(i) ? 2 : tri.some(v => identityIds.includes(v)) ? 1 : 3, !hairRemoved.has(i)]) };
  return { source, body, audit: { sourceSha256: hash(source), protectedSourceIds: seams, removedTriangleIds: removed, capSeamPairs: capPairs, sourceTriangleAudit, ...(sourceRepair ? { sourceRepair } : {}), scalpEditMask: { schema: 'npc5-scalp-edit-mask/1', sourceSha256: hash(source), sourceIndexSha256: sourceTriangleAudit.sourceIndexSha256, triangleIds: [], editedTriangleIds: [] } }, fixture, points };
}

function mutate(m, bytes, accessorId, offset, value) {
  const model = m.parseBody(bytes), j = structuredClone(model.json), bin = Buffer.from(model.bin);
  const a = j.accessors[accessorId], v = j.bufferViews[a.bufferView];
  bin.writeFloatLE(value, (v.byteOffset ?? 0) + (a.byteOffset ?? 0) + offset * 4);
  return writeGlb({ json: j, bin });
}

function memoryHost(m, pair) {
  const files = new Map(), dirs = new Set(['/repo', '/sources', '/d4']), launches = [];
  const put = (file, value) => files.set(file, Buffer.isBuffer(value) ? value : Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)));
  const missing = p => Object.assign(new Error(`missing ${p}`), { code: 'ENOENT' });
  const read = async p => { if (!files.has(p)) throw missing(p); return files.get(p); };
  const pins = ['assets/N1_Nam.glb', 'assets/N1_Nu.glb', 'assets/n2s/N1_body_male.glb', 'assets/n2s/N1_body_female.glb'].map(p => ({ path: p, sha256: hash(pair.source) }));
  const receipt = { schema: 'npc5-body/2', rig: { jointNames: m.JOINT_NAMES }, sources: pins };
  const spec = Buffer.from('D4 fixture'), contract = { schema: 'npc5-source/1', sources: [{ path: 'D4/SPEC.md', sha256: hash(spec) }], ingestion: [], references: [] };
  put('/repo/tests/npc5/fixtures/nk1b/hair_table.json', { schema: 'npc5-hair-table/1', sources: {} });
  put('/repo/content/v2/npc5/body_contract.json', receipt); put('/repo/content/v2/npc5/source_contract.json', contract); put('/d4/SPEC.md', spec);
  for (const pin of pins) put('/sources/' + pin.path, pair.source);
  for (const p of ['tools/npc5/build_host.mjs', 'tools/npc5/blender/core.py', 'tools/npc5/blender/body.py', 'tools/lib/glb_io.mjs']) put('/repo/' + p, 'tool fixture');
  for (const p of ['look_kit', 'npc_looks', 'player_outfits', 'npc_index']) put(`/repo/content/v2/${p}.json`, {});
  const fakeFS = { readFile: read, access: async p => { if (!files.has(p) && !dirs.has(p)) throw missing(p); },
    mkdir: async p => { dirs.add(p); }, readdir: async p => [...files.keys()].filter(f => f.startsWith(p + '/')).map(f => f.slice(p.length + 1)),
    writeFile: async (p, v) => { put(p, v); }, unlink: async p => { if (!files.delete(p)) throw missing(p); } };
  const adapters = { fs: fakeFS, path: path.posix, read, version: async () => 'Blender 5.2.3 LTS',
    launch: async (exe, args, opts) => {
      launches.push({ exe, args, opts }); const root = args[args.indexOf('--out') + 1], parts = [];
      const auditFile = { path: 'audits/body.json', bytes: Buffer.byteLength(JSON.stringify(pair.audit)), sha256: hash(Buffer.from(JSON.stringify(pair.audit))) };
      put(root + '/' + auditFile.path, pair.audit); put(root + '/blends/body.blend', 'fixture blend');
      for (const sex of ['M', 'F']) for (const variant of ['full', 'lite']) {
        const name = sex === 'M' ? 'male' : 'female', relative = `${variant === 'full' ? 'assets' : 'assets_lite'}/npc5/N1_body_${name}.glb`;
        put(root + '/' + relative, pair.body); parts.push({ id: `${sex}_${variant}`, sex, variant, lod: 'hero', file: { path: relative, bytes: pair.body.length, sha256: hash(pair.body) }, audit: auditFile, blend: 'blends/body.blend' });
      }
      put(root + '/FAMILY.json', { parts, textures: [], evidence: {} });
    } };
  return { files, launches, adapters, options: { repo: '/repo', family: 'body', sources: '/sources', d4: '/d4', out: '/out', timeoutMs: 10000, deadlineMs: Date.now() + 25 * 60_000 } };
}

function tinyKTX() {
  // Uncompressed 1x1 RGBA8 KTX2, including the basic RGBA data descriptor.
  const b = Buffer.alloc(204); Buffer.from('ab4b5458203230bb0d0a1a0a', 'hex').copy(b);
  for (const [offset, value] of [[12, 37], [16, 1], [20, 1], [24, 1], [36, 1], [40, 1], [48, 104], [52, 92]]) b.writeUInt32LE(value, offset);
  b.writeBigUInt64LE(200n, 80); b.writeBigUInt64LE(4n, 88); b.writeBigUInt64LE(4n, 96);
  b.writeUInt32LE(92, 104); b.writeUInt16LE(2, 112); b.writeUInt16LE(88, 114); b[116] = 1; b[117] = 1; b[118] = 1; b[124] = 4;
  for (let i = 0; i < 4; i++) { const at = 132 + i * 16; b.writeUInt16LE(i * 8, at); b[at + 2] = 7; b[at + 3] = i === 3 ? 15 : i; b.writeUInt32LE(255, at + 12); }
  b[203] = 128; return b;
}

test('FEATURE: NPC-only scalp v2, exact N1 rig and bounded shared morph foundation', async t => {
  assert.ok(existsSync(moduleURL), 'FEATURE: NPC-only scalp v2/morph builder is missing on BASE');
  const m = await import(moduleURL), fixture = JSON.parse(await fs.readFile(new URL('./fixtures/nk1b/body.json', import.meta.url))), pair = tinyPair(m, fixture);
  const audit = () => m.auditBody(pair);
  await t.test('exports actual v2 cap, preserved source/seam bytes, 24-joint rig, clips and all 14 targets', () => {
    const result = audit(); assert.equal(result.joints, 24); assert.equal(result.maxBindError, 0); assert.ok(result.removedHairTriangles > 0); assert.ok(result.protectedSeamVertices > 0); assert.equal(result.capBoundaryError, 0);
    assert.equal(m.auditBody({ ...pair, requireScalpQuality: true }).scalpUnion.manifold, true);
    assert.equal(result.sourceRegions.biological.keptRatio, 1); assert.equal(result.sourceRegions.hair.keptRatio, 0);
    const diff = m.auditSourceTriangles({ ...pair, includeRows: true });
    assert.equal(diff.outsideScalpPayloadChanged, 0); assert.equal(diff.outsideScalpNonHairPresenceChanged, 0);
    assert.equal(diff.triangles.length, diff.sourceTriangles);
    assert.ok(diff.triangles.every(row => row[1] === row[2]));
    assert.throws(() => m.auditSourceTriangles({ ...pair, audit: { ...pair.audit, sourceSha256: '0'.repeat(64) } }), /SOURCE_TRIANGLE_SOURCE/);
    assert.equal(m.parseBody(pair.body).json.meshes[0].primitives.length, 2); assert.deepEqual(result.clips, ['Idle']);
    for (const [name, regions] of Object.entries(result.measures)) for (const [region, value] of Object.entries(regions)) assert.ok(Math.abs(value - ({ build_slim: [.94, .97], build_heavy: [1.10, 1.03], build_athletic: [1.02, 1.05] }[name][region === 'shoulder' ? 1 : 0])) < .002);
  });
  await t.test('identical clean in-memory exports have byte and semantic identity', () => {
    const second = tinyPair(m, fixture); assert.ok(pair.body.equals(second.body)); assert.equal(audit().semanticSha256, m.auditBody(second).semanticSha256);
  });
  await t.test('corrupt inverse bind is rejected', () => {
    const p = m.parseBody(pair.body); assert.throws(() => m.auditBody({ ...pair, body: mutate(m, pair.body, p.json.skins[0].inverseBindMatrices, 0, .99) }), /RIG_BIND/);
  });
  await t.test('an open scalp cannot masquerade as a closed cap', () => {
    // Regression: BASE accepts this closed overlapping shell, although each
    // shared ring edge has source+cap incidence three. A positional pair alone
    // and a standalone closed-cap check cannot establish a sewn skin surface.
    const overlapping = tinyPair(m, fixture, { closedOverlap: true });
    const forgedMask = structuredClone(overlapping.audit); forgedMask.scalpEditMask.triangleIds = [0];
    assert.throws(() => m.auditBody({ ...overlapping, audit: forgedMask }), /SOURCE_SCALP_MASK_REGION/,
      'FEATURE: a scalp mask cannot authorize editing a non-scalp source triangle');
    const uncoveredMask = structuredClone(pair.audit);
    uncoveredMask.scalpEditMask.triangleIds = [pair.audit.sourceTriangleAudit.triangles.length - 1];
    assert.throws(() => m.auditBody({ ...pair, audit: uncoveredMask }), /SOURCE_SCALP_MASK_NOT_COVERED/,
      'FEATURE: being above the hairline alone does not authorize an uncovered scalp edit');
    assert.throws(() => m.auditBody({ ...overlapping, requireScalpQuality: true }), /SCALP_UNION_NOT_MANIFOLD/,
      'FEATURE: closed overlapping cap must fail the source+cap union audit');
    const inherited = tinyPair(m, fixture, { inheritedNonManifold: true });
    assert.ok(m.auditBody(inherited).scalpUnion.sourceNonManifoldEdges > 0);
    assert.throws(() => m.auditBody({ ...inherited, requireScalpQuality: true }), /SCALP_UNION_NOT_MANIFOLD/,
      'FEATURE: inherited biological defects must not be exempted from the global union gate');
    const repaired = tinyPair(m, fixture, { inheritedNonManifold: true, repairInherited: true });
    const fixed = m.auditBody({ ...repaired, requireScalpQuality: true });
    assert.equal(fixed.scalpUnion.manifold, true, 'FEATURE: checked relocation and covered deletion repair the inherited defect');
    assert.equal(fixed.sourceRegions.biological.keptRatio, 1);
    const closedReceipt = tinyPair(m, fixture, { closedOverlap: true, inheritedNonManifold: true, repairInherited: true });
    const closedModel = m.parseBody(closedReceipt.body), closedCap = closedModel.json.meshes[0].primitives[1];
    const closedVertex = closedModel.data(closedCap.indices).values[closedReceipt.audit.sourceRepair.relocated[0].capTriangle * 3];
    assert.throws(() => m.auditBody({ ...closedReceipt, body: mutate(m, closedReceipt.body, closedCap.attributes.TEXCOORD_0, closedVertex * 2, .123) }), /SOURCE_REPAIR_COPY/,
      'FEATURE: source repair UV receipts are checked even without the union quality flag');
    const repairedModel = m.parseBody(repaired.body), repairedCap = repairedModel.json.meshes[0].primitives[1];
    const relocatedVertex = repairedModel.data(repairedCap.indices).values[fixture.segments * 3];
    assert.throws(() => m.auditBody({ ...repaired, body: mutate(m, repaired.body, repairedCap.attributes.TEXCOORD_0, relocatedVertex * 2, .123) }), /SOURCE_REPAIR_COPY/,
      'FEATURE: a receipt cannot authorize a changed UV byte');
    const offsetReceipt = structuredClone(repaired.audit);
    offsetReceipt.sourceRepair.relocated[0].copies[0].corners[0].mode = 'split';
    const oldX = repairedModel.data(repairedCap.attributes.POSITION).values[relocatedVertex * 3], movedX = Math.fround(oldX + .001);
    offsetReceipt.sourceRepair.relocated[0].copies[0].corners[0].offsetM[0] = movedX - oldX;
    assert.throws(() => m.auditBody({ ...repaired, body: mutate(m, repaired.body, repairedCap.attributes.POSITION, relocatedVertex * 3, movedX), audit: offsetReceipt }), /SOURCE_REPAIR_COPY/,
      'FEATURE: a byte-consistent one-millimetre split receipt still violates the five-micrometre bound');
    const hairReceipt = structuredClone(repaired.audit);
    hairReceipt.sourceRepair.relocated[0].ordinal = hairReceipt.sourceTriangleAudit.triangles.find(row => row[1] === 2)[0];
    assert.throws(() => m.auditBody({ ...repaired, audit: hairReceipt }), /SOURCE_REPAIR_RECEIPT/);
    const uncoveredReceipt = structuredClone(repaired.audit);
    uncoveredReceipt.sourceRepair.deleted[0].ordinal = 0;
    uncoveredReceipt.removedTriangleIds.push(0); uncoveredReceipt.removedTriangleIds.sort((a, b) => a - b);
    const uncoveredJSON = structuredClone(repairedModel.json), indexAccessor = uncoveredJSON.accessors[uncoveredJSON.meshes[0].primitives[0].indices];
    indexAccessor.byteOffset = (indexAccessor.byteOffset ?? 0) + 12; indexAccessor.count -= 3;
    assert.throws(() => m.auditBody({ ...repaired, body: writeGlb({ json: uncoveredJSON, bin: repairedModel.bin }), audit: uncoveredReceipt }), /SOURCE_REPAIR_DELETE/);
    assert.throws(() => m.auditBody({ ...repaired, body: mutate(m, repaired.body, repairedCap.targets[0].POSITION, relocatedVertex * 3, .00001) }), /SOURCE_REPAIR_COPY|CAP_MORPH_SEAM/,
      'FEATURE: every relocated seam delta is checked against primitive 0');
    const old = m.parseBody(overlapping.body), oldJSON = structuredClone(old.json); oldJSON.meshes[0].primitives[1].extras.closedSkull.triangles--;
    assert.throws(() => m.auditBody({ ...overlapping, body: writeGlb({ json: oldJSON, bin: old.bin }) }), /CAP_CLOSED_TOPOLOGY/);
    const p = m.parseBody(pair.body), json = structuredClone(p.json); json.accessors[json.meshes[0].primitives[1].indices].count -= 3;
    assert.throws(() => m.auditBody({ ...pair, body: writeGlb({ json, bin: p.bin }), requireScalpQuality: true }), /SCALP_UNION_NOT_MANIFOLD/);
    const capNormal = p.json.meshes[0].primitives[1].attributes.NORMAL;
    assert.throws(() => m.auditBody({ ...pair, body: mutate(m, pair.body, capNormal, 0, .5), requireScalpQuality: true }), /SCALP_NORMAL_CONTINUITY_UNPROVED/);
    const missingPair = structuredClone(pair.audit); missingPair.capSeamPairs.pop();
    assert.throws(() => m.auditBody({ ...pair, audit: missingPair, requireScalpQuality: true }), /SCALP_UNION_NOT_MANIFOLD/);
    const capPosition = p.json.meshes[0].primitives[1].attributes.POSITION, coordinates = p.data(capPosition).values;
    let collapsed = pair.body;
    for (let k = 0; k < 3; k++) collapsed = mutate(m, collapsed, capPosition, fixture.segments * 3 + k, (coordinates[k] + coordinates[3 + k]) / 2);
    assert.throws(() => m.auditBody({ ...pair, body: collapsed, requireScalpQuality: true }), /SCALP_UNION_NOT_MANIFOLD/);
    const rejectedReview = structuredClone(pair.audit); rejectedReview.sourceTriangleAudit.visualReview.status = 'rejected';
    assert.throws(() => m.auditBody({ ...pair, audit: rejectedReview, requireScalpQuality: true }), /SCALP_RENDER_REVIEW_REJECTED/,
      'FEATURE: full ordinal coverage cannot override rejected rendered partition views');
  });
  await t.test('moved neck/seam vertex is rejected', () => {
    const p = m.parseBody(pair.body), neckRing = fixture.rings.findIndex(r => r.joint === 'neck'), at = neckRing * fixture.segments * 3;
    assert.throws(() => m.auditBody({ ...pair, body: mutate(m, pair.body, p.json.meshes[0].primitives[0].attributes.POSITION, at, .123) }), /SOURCE_VERTEX_BYTES/);
  });
  await t.test('rest normalization, palette order and clip mutations are rejected', () => {
    for (const change of [j => { j.nodes[24].scale[0] *= .01; }, j => { j.skins[0].joints.reverse(); }, j => { j.animations[0].name = 'Changed'; }]) {
      const p = m.parseBody(pair.body), json = structuredClone(p.json); change(json); assert.throws(() => m.auditBody({ ...pair, body: writeGlb({ json, bin: p.bin }) }), /RIG_/);
    }
    const p = m.parseBody(pair.body); assert.throws(() => m.auditBody({ ...pair, body: mutate(m, pair.body, p.json.animations[0].samplers[0].output, 1, 89) }), /RIG_CLIP_SAMPLES/);
  });
  await t.test('out-of-range sag, negative eye hood and unknown/nonfinite weights are rejected', () => {
    for (const weights of [{ sag: -.001 }, { sag: .801 }, { eyeH: -.01 }, { build_heavy: .701 }, { jawW: -.801 }, { jawW: NaN }, { extra: 0 }]) assert.throws(() => m.auditBody({ ...pair, weights }), /MORPH_/);
    assert.equal(m.validateMorphWeights({ sag: .8, eyeH: 0, jawW: -.8, build_heavy: .7 }), true);
  });
  await t.test('oversculpt sag, moved garment seam and head key leaking to torso are rejected', () => {
    const p = m.parseBody(pair.body), pr = p.json.meshes[0].primitives[0], names = p.json.meshes[0].extras.targetNames;
    assert.throws(() => m.auditBody({ ...pair, body: mutate(m, pair.body, pr.targets[names.indexOf('sag')].POSITION, 64 * 3, .006) }), /MORPH_SCULPT_LIMIT/);
    assert.throws(() => m.auditBody({ ...pair, body: mutate(m, pair.body, pr.targets[names.indexOf('build_heavy')].POSITION, pair.audit.protectedSourceIds[0] * 3, .001) }), /MORPH_PROTECTED_SEAM/);
    assert.throws(() => m.auditBody({ ...pair, body: mutate(m, pair.body, pr.targets[0].POSITION, 0, .001) }), /MORPH_HEAD_ONLY/);
  });
  await t.test('four finite normalized influence slots reject malformed skin data', () => {
    const p = m.parseBody(pair.body), pr = p.json.meshes[0].primitives[0];
    assert.throws(() => m.auditBody({ ...pair, body: mutate(m, pair.body, pr.attributes.WEIGHTS_0, 0, .5) }), /SOURCE_VERTEX_BYTES|SKIN_WEIGHT_SUM/);
    const capWeights = p.json.meshes[0].primitives[1].attributes.WEIGHTS_0;
    assert.throws(() => m.auditBody({ ...pair, body: mutate(m, pair.body, capWeights, 0, .5) }), /SKIN_WEIGHT_SUM/);
    assert.throws(() => m.auditBody({ ...pair, body: mutate(m, pair.body, capWeights, 0, -.1) }), /SKIN_INFLUENCE/);
    assert.throws(() => m.auditBody({ ...pair, body: mutate(m, pair.body, capWeights, 0, NaN) }), /NONFINITE_ATTRIBUTE/);
    const json = structuredClone(p.json); json.meshes[0].primitives[0].attributes.JOINTS_1 = 0;
    assert.throws(() => m.auditBody({ ...pair, body: writeGlb({ json, bin: p.bin }) }), /FOUR_INFLUENCES/);
  });
  await t.test('class A source mapping and material slots are audited from emitted accessors', () => {
    const p = m.parseBody(pair.body), pr = p.json.meshes[0].primitives[0];
    assert.throws(() => m.auditBody({ ...pair, body: mutate(m, pair.body, pr.attributes._NPC5_SOURCE, 0, 1) }), /CLASS_A_SOURCE_MAP/);
    assert.throws(() => m.auditBody({ ...pair, body: mutate(m, pair.body, pr.attributes._ASLOT, 0, 9) }), /MATERIAL_ASLOT/);
    const wrong = structuredClone(pair.audit); wrong.sourceTriangleAudit.triangles[0][2] = false;
    assert.throws(() => m.auditBody({ ...pair, audit: wrong }), /TRIANGLE_REGION_ROW/);
    const unknown = structuredClone(pair.audit); unknown.sourceTriangleAudit.triangles[0][1] = 0;
    assert.throws(() => m.auditBody({ ...pair, audit: unknown, requireScalpQuality: true }), /SCALP_TRIANGLE_REVIEW_INCOMPLETE/);
    const lostSkin = structuredClone(pair.audit); lostSkin.sourceTriangleAudit.triangles.find(row => !row[2])[1] = 1;
    assert.throws(() => m.auditBody({ ...pair, audit: lostSkin, requireScalpQuality: true }), /SCALP_BIOLOGICAL_TRIANGLE_REMOVED|SOURCE_SCALP_EDIT_RECEIPT/);
    const retainedHair = structuredClone(pair.audit); retainedHair.sourceTriangleAudit.triangles.find(row => row[2])[1] = 2;
    assert.throws(() => m.auditBody({ ...pair, audit: retainedHair, requireScalpQuality: true }), /SCALP_VERIFIED_HAIR_INDEXED/);
  });
  await t.test('root-only height uses measured per-sex crown and clamps .90..1.06', () => {
    assert.equal(m.heightScale(1.7, 1.75), 1.7 / 1.75); assert.equal(m.heightScale(1.61, 1.63), 1.61 / 1.63);
    assert.equal(m.heightScale(1, 1.75), .9); assert.equal(m.heightScale(2, 1.63), 1.06);
    for (const args of [[NaN, 1.75], [1.7, 0], [-1, 1.75]]) assert.throws(() => m.heightScale(...args), /HEIGHT_MEASUREMENT/);
  });
  await t.test('CLI accepts exactly eight families and validates arguments without IO', () => {
    for (const family of m.FAMILIES) assert.deepEqual(m.parseArgs(['--family', family, '--sources', 's', '--d4', 'd', '--upstream', 'u', '--out', 'o', '--resume']), { family, sources: 's', d4: 'd', upstream: 'u', out: 'o', resume: true });
    for (const args of [[], ['--family', 'body'], ['--other', 'x'], ['--family', 'body', '--family', 'body'], ['--resume', '--resume']]) assert.throws(() => m.parseArgs(args));
  });
  await t.test('injected host launch is CPU-only, bounded, hidden and resumable only with verified hashes', async () => {
    const h = memoryHost(m, pair), first = await m.buildHost(h.options, h.adapters);
    assert.equal(first.resumed, false); assert.equal(first.manifest.parts.length, 4); assert.equal(h.launches.length, 1);
    const launch = h.launches[0]; assert.equal(launch.opts.windowsHide, true); assert.ok(launch.opts.timeout <= 10000 && launch.opts.timeout >= 1000);
    assert.ok(launch.args.includes('--background')); assert.equal(launch.args[launch.args.indexOf('--threads') + 1], '4'); assert.ok(launch.args.includes('--python-exit-code'));
    assert.equal((await m.buildHost({ ...h.options, resume: true }, h.adapters)).resumed, true); assert.equal(h.launches.length, 1);
    await assert.rejects(() => m.buildHost(h.options, h.adapters), /OUTPUT_NOT_EMPTY/);
    const sourcePath = '/sources/assets/N1_Nam.glb', original = h.files.get(sourcePath); h.files.set(sourcePath, Buffer.from('wrong source'));
    await assert.rejects(() => m.buildHost({ ...h.options, resume: true }, h.adapters), /SOURCE_HASH/); h.files.set(sourcePath, original);
    const toolPath = '/repo/tools/npc5/blender/body.py', tool = h.files.get(toolPath); h.files.set(toolPath, Buffer.from('tool change'));
    await assert.rejects(() => m.buildHost({ ...h.options, resume: true }, h.adapters), /STALE_CHECKPOINT/); h.files.set(toolPath, tool);
    const annotationPath = '/repo/tests/npc5/fixtures/nk1b/hair_table.json', annotation = h.files.get(annotationPath);
    h.files.set(annotationPath, Buffer.from(JSON.stringify({ schema: 'npc5-hair-table/1', sources: {}, changed: true })));
    await assert.rejects(() => m.buildHost({ ...h.options, resume: true }, h.adapters), /STALE_CHECKPOINT/); h.files.set(annotationPath, annotation);
    const bodyPath = '/out/assets/npc5/N1_body_male.glb', body = h.files.get(bodyPath); h.files.set(bodyPath, Buffer.from('corrupted output'));
    await assert.rejects(() => m.buildHost({ ...h.options, resume: true }, h.adapters), /RESUME_OUTPUT_HASH/); h.files.set(bodyPath, body);
    const checkerPath = '/out/content/v2/npc5/source_contract.json', checker = h.files.get(checkerPath); h.files.set(checkerPath, Buffer.from('{}'));
    await assert.rejects(() => m.buildHost({ ...h.options, resume: true }, h.adapters), /RESUME_OUTPUT_HASH/); h.files.set(checkerPath, checker);
    const checkpointPath = '/out/BUILD.json', checkpoint = h.files.get(checkpointPath);
    const mutateCheckpoint = change => { const value = JSON.parse(checkpoint); change(value); h.files.set(checkpointPath, Buffer.from(JSON.stringify(value))); };
    mutateCheckpoint(value => { value.outputs.pop(); });
    await assert.rejects(() => m.buildHost({ ...h.options, resume: true }, h.adapters), /RESUME_INCOMPLETE_OUTPUTS/);
    mutateCheckpoint(value => { value.outputs.push(value.outputs[0]); });
    await assert.rejects(() => m.buildHost({ ...h.options, resume: true }, h.adapters), /RESUME_INCOMPLETE_OUTPUTS/);
    mutateCheckpoint(value => { value.outputs[0].path = '../escape.glb'; });
    await assert.rejects(() => m.buildHost({ ...h.options, resume: true }, h.adapters), /RESUME_OUTPUT_ENTRY/);
    mutateCheckpoint(value => { value.outputs.find(entry => entry.path === 'assets/npc5/N1_body_male.glb').sha256 = '0'.repeat(64); });
    await assert.rejects(() => m.buildHost({ ...h.options, resume: true }, h.adapters), /RESUME_REFERENCE_HASH/);
    const manifestPath = '/out/MANIFEST.json', manifest = h.files.get(manifestPath), wrongManifest = JSON.parse(manifest);
    wrongManifest.family = 'pilot'; const wrongBytes = Buffer.from(JSON.stringify(wrongManifest)); h.files.set(manifestPath, wrongBytes);
    mutateCheckpoint(value => { value.manifestSha256 = hash(wrongBytes); });
    await assert.rejects(() => m.buildHost({ ...h.options, resume: true }, h.adapters), /RESUME_MANIFEST_CONTRACT/);
    h.files.set(manifestPath, manifest); h.files.set(checkpointPath, checkpoint);
    await assert.rejects(() => m.buildHost({ ...h.options, out: '/repo/assets/output' }, h.adapters), /OUTPUT_MUST_BE_EXTERNAL/);
    await assert.rejects(() => m.buildHost({ ...h.options, out: '/late', deadlineMs: Date.now() + 1000 }, h.adapters), /BUILD_DEADLINE_RESERVE/);
    assert.equal(h.launches.length, 1);
  });
  await t.test('tiny in-memory KTX mask is decoded by the real family checker; corrupt levels fail', async () => {
    const { validateBundle } = await import('../../tools/npc5/check_kit.mjs');
    const root = new URL('../../', import.meta.url), readJSON = async p => JSON.parse(await fs.readFile(new URL(p, root)));
    const contract = await readJSON('content/v2/npc5/source_contract.json'), files = new Map();
    for (const entry of [...contract.ingestion, ...contract.references]) files.set(entry.path, await fs.readFile(new URL(entry.path, root)));
    const bytes = tinyKTX(), relative = 'fixture/mask.ktx2'; files.set(relative, bytes);
    const inputs = { mode: 'family', contract, files, kit: await readJSON('content/v2/look_kit.json'), looks: await readJSON('content/v2/npc_looks.json'), outfits: await readJSON('content/v2/player_outfits.json'), index: await readJSON('content/v2/npc_index.json') };
    const texture = { id: 'fixture_mask', role: 'mask', width: 1, height: 1, format: 'rgba8', encoding: 'ktx2', allocationId: 'fixture_mask', mips: [{ width: 1, height: 1, bytes: 4 }], contentSha256: hash(bytes), file: { path: relative, bytes: bytes.length, sha256: hash(bytes) } };
    const manifest = { schema: 'npc5-bundle/1', sourceContractSha256: hash(Buffer.from(JSON.stringify(contract))), parts: [], textures: [texture], atlases: [], profiles: [], propIds: [], looks: [] };
    assert.equal(validateBundle(manifest, inputs).ok, true);
    const corrupt = Buffer.from(bytes); corrupt.writeBigUInt64LE(1000n, 80); files.set(relative, corrupt);
    const mutant = structuredClone(manifest); mutant.textures[0].file.sha256 = hash(corrupt); mutant.textures[0].contentSha256 = hash(corrupt);
    assert.ok(validateBundle(mutant, inputs).errors.some(e => e.code === 'KTX2_LEVEL'));
  });
  await t.test('imports are inert and Python APIs expose the shared fields/export kernel', async () => {
    const root = new URL('../../', import.meta.url), code = await fs.readFile(moduleURL, 'utf8');
    assert.match(code, /export async function buildHost\b/);
    for (const [file, symbol] of [['tools/npc5/blender/core.py', 'export_family'], ['tools/npc5/blender/body.py', 'build_body']]) assert.match(await fs.readFile(new URL(file, root), 'utf8'), new RegExp(`def ${symbol}\\(`));
    const receipt = JSON.parse(await fs.readFile(new URL('content/v2/npc5/body_contract.json', root)));
    assert.equal(receipt.schema, 'npc5-body/2'); assert.deepEqual(receipt.rig.jointNames, m.JOINT_NAMES); assert.deepEqual(receipt.morphs.face, m.FACE); assert.deepEqual(receipt.morphs.limitMm, m.LIMIT_MM);
    assert.ok(receipt.sources.every(s => /^[a-f0-9]{64}$/.test(s.sha256) && !s.path.includes(':')));
    const tableBytes = await fs.readFile(new URL('./fixtures/nk1b/hair_table.json', import.meta.url));
    const references = JSON.parse(tableBytes);
    assert.equal(references.schema, 'npc5-hair-table/1');
    assert.equal(hash(tableBytes), '279e887a473ac495d1240688835087bc91f84062a2d095f29513169f897e95ff');
    for (const [sex, entry] of Object.entries(references.sources)) {
      assert.equal(entry.sourceSha256, receipt.sources.find(row => row.sex === sex && /N1_(Nam|Nu)\.glb$/.test(row.path)).sha256);
      const labels = entry.runs.flatMap(([count, label]) => {
        assert.ok(Number.isSafeInteger(count) && count > 0 && [0, 1].includes(label));
        return Array(count).fill(label);
      });
      assert.equal(labels.length, 29900); assert.equal(hash(Buffer.from(labels)), entry.labelsSha256);
      assert.ok(Object.values(entry.guardVolumeTrianglesDeleted).every(count => count === 0));
      assert.equal(new Set(entry.overrides.map(row => row.ordinal)).size, entry.overrides.length);
      for (const row of entry.overrides) { assert.equal(labels[row.ordinal], row.label); assert.ok(row.reason.length > 0); }
      if (sex === 'female') assert.equal(labels[19733], 1);
    }
  });
});

test('host-evidence: small CPU Blender fixture and both actual twice-built bodies', { timeout: 1150_000 }, async t => {
  if (process.env.NPC5_HOST !== '1') { t.skip('NPC5_HOST unset: host-only evidence'); return; }
  // No host path, IO or launch occurs before the guard above.
  const m = await import(moduleURL), { execFile } = await import('node:child_process');
  const { inflateSync } = await import('node:zlib');
  const pngPixels = bytes => {
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
    const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20), chunks = [];
    assert.equal(bytes[24], 8); assert.equal(bytes[25], 6);
    for (let at = 8; at < bytes.length;) { const length = bytes.readUInt32BE(at); if (bytes.toString('ascii', at + 4, at + 8) === 'IDAT') chunks.push(bytes.subarray(at + 8, at + 8 + length)); at += 12 + length; }
    const raw = inflateSync(Buffer.concat(chunks)), pixels = Buffer.alloc(width * height * 4), stride = width * 4;
    assert.equal(raw.length, (stride + 1) * height);
    for (let row = 0; row < height; row++) { assert.equal(raw[row * (stride + 1)], 0); raw.copy(pixels, row * stride, row * (stride + 1) + 1, (row + 1) * (stride + 1)); }
    return pixels;
  };
  const E = process.env.NPC5_E ?? 'C:/Users/Admin/hp-world-work/jobs-out/NK1b';
  const roots = [path.join(E, 'out'), path.join(E, 'out-repeat')], manifests = [];
  const execute = (exe, args, opts = {}) => new Promise((resolve, reject) => execFile(exe, args, { timeout: 180_000, windowsHide: true, maxBuffer: 2 * 1024 ** 2, ...opts }, (err, stdout, stderr) => err ? reject(Object.assign(err, { stdout, stderr })) : resolve({ stdout, stderr })));
  const metrics = {};
  const hairWitness = JSON.parse(await fs.readFile(new URL('./fixtures/nk1b/hair_samples.json', import.meta.url)));
  const remainingHair = [], qualityFailures = [], partitions = {}, unions = {}, preservation = {}, scalpMasks = {};
  const references = JSON.parse(await fs.readFile(new URL('./fixtures/nk1b/hair_table.json', import.meta.url)));
  const sourceReview = {};
  for (const [run, root] of roots.entries()) {
    const manifest = JSON.parse(await fs.readFile(path.join(root, 'MANIFEST.json'))); manifests.push(manifest);
    assert.equal(manifest.family, 'body'); assert.equal(manifest.parts.length, 4); assert.equal(manifest.build.gpu, 0); assert.equal(manifest.build.pythonThreads, 4);
    for (const part of manifest.parts) {
      assert.equal(part.file.path, `${part.variant === 'full' ? 'assets' : 'assets_lite'}/npc5/N1_body_${part.sex === 'M' ? 'male' : 'female'}.glb`); assert.equal(part.lod, 'hero');
      const bytes = await fs.readFile(path.join(root, part.file.path)); assert.equal(hash(bytes), part.file.sha256);
      const source = await fs.readFile(path.join(E, 'source/n1/assets', part.sex === 'M' ? 'N1_Nam.glb' : 'N1_Nu.glb'));
      const audit = JSON.parse(await fs.readFile(path.join(root, part.audit.path))), result = m.auditBody({ source, body: bytes, audit });
      assert.equal(result.joints, 24); assert.ok(result.removedHairTriangles > 100); assert.equal(result.capBoundaryError, 0); assert.equal(result.sourceVertices, part.sex === 'M' ? 32450 : 47590);
      assert.ok(audit.headRebake.paintedPixels > 0 && audit.headRebake.protectedPixels > 0);
      assert.equal(audit.headRebake.protectedOriginalSha256, audit.headRebake.protectedRebakedSha256, 'actual eye/brow/mouth/ear pixel union is preserved');
      const reference = references.sources[part.sex === 'M' ? 'male' : 'female'];
      assert.equal(reference.sourceSha256, hash(source));
      const partition = audit.sourceTriangleAudit, labels = partition.triangles.map(row => row[1]);
      assert.equal(partition.method.id, 'nk1b-reviewed-hair-table/1');
      assert.equal(labels.length, reference.sourceTriangles);
      assert.equal(labels.filter(label => label === 0).length, 0, 'full source partition has no unreviewed triangles');
      assert.equal(hash(Buffer.from(labels)), partition.method.labelsSha256);
      assert.equal(partition.method.pinnedTableChecked, true);
      assert.equal(partition.method.hairTableLabelsSha256, reference.labelsSha256);
      assert.equal(partition.counts.hair.total, reference.counts.deleteHair);
      for (const region of reference.biologicalWitnesses) for (const id of region.triangles) assert.notEqual(labels[id], 2, `kept ${region.region} witness ${id}`);
      assert.equal(result.sourceRegions.complete, true);
      assert.equal(result.sourceRegions.biological.keptRatio, 1, 'every biological triangle stays indexed');
      assert.equal(result.sourceRegions.hair.keptRatio, 0, 'every hair triangle is removed');
      assert.equal(result.sourceRegions.boundary.unresolvedVertices, 0);
      assert.equal(result.sourceRegions.boundary.biologicalVertices, result.sourceRegions.boundary.biologicalRetained, 'every boundary vertex of a kept biological part is indexed');
      partitions[part.sex] = { ...partition, jsonSha256: hash(Buffer.from(JSON.stringify(partition))) };
      if (run === 0 && part.variant === 'full') {
        const diff = m.auditSourceTriangles({ source, body: bytes, audit, includeRows: true });
        assert.equal(diff.outsideScalpPayloadChanged, 0, 'zero per-triangle attribute hash changes outside the exact scalp mask');
        assert.equal(diff.outsideScalpNonHairPresenceChanged, 0, 'no non-scalp biological/clothing source triangle is deleted');
        assert.deepEqual(diff.editedTriangleIds, audit.scalpEditMask.editedTriangleIds);
        preservation[part.sex] = diff; scalpMasks[part.sex] = audit.scalpEditMask;
      }
      unions[`${run}/${part.id}`] = { ...result.scalpUnion, zones: m.auditUnionZones({ body: bytes, audit }) };
      try { m.auditBody({ source, body: bytes, audit, requireScalpQuality: true }); }
      catch (error) { result.strictScalpQualityError = String(error.message); }
      assert.equal(audit.headRebake.legacyProtectedOriginalSha256, reference.legacyProtectedPixelSha256);
      assert.equal(audit.headRebake.legacyProtectedRebakedSha256, reference.legacyProtectedPixelSha256);
      sourceReview[part.sex] = result.sourceRegions;
      for (const failure of result.scalpQuality.failures) qualityFailures.push(`${run}/${part.id}/${failure}`);
      metrics[`${run}/${part.id}`] = result;
      const parsed = m.parseBody(bytes), bindId = parsed.json.skins[0].inverseBindMatrices;
      const albedo = parsed.json.materials[0].pbrMetallicRoughness.baseColorTexture.index;
      const image = parsed.json.images[parsed.json.textures[albedo].source], view = parsed.json.bufferViews[image.bufferView];
      const embeddedPixels = pngPixels(parsed.bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength));
      assert.equal(hash(embeddedPixels), audit.headRebake.rebakedPixelSha256, 'actual embedded albedo pixels equal the guarded lossless rebake');
      const scalpMaterial = parsed.json.materials[parsed.json.meshes[0].primitives[1].material];
      const scalpImage = parsed.json.images[parsed.json.textures[scalpMaterial.pbrMetallicRoughness.baseColorTexture.index].source];
      const scalpView = parsed.json.bufferViews[scalpImage.bufferView];
      const scalpPixels = pngPixels(parsed.bin.subarray(scalpView.byteOffset ?? 0, (scalpView.byteOffset ?? 0) + scalpView.byteLength));
      assert.equal(audit.headRebake.skinSample.region, 'forehead'); assert.ok(audit.headRebake.skinSample.sampleCount > 0);
      const scalpWidth = parsed.bin.readUInt32BE((scalpView.byteOffset ?? 0) + 16);
      const [tx, ty, tw, th] = audit.headRebake.repairAtlasTiles.find(row => row.class === 'scalp').rect;
      for (let channel = 0; channel < 3; channel++) {
        for (let y = ty; y < ty + th; y++) for (let x = tx; x < tx + tw; x++) assert.ok(Math.abs(scalpPixels[(y * scalpWidth + x) * 4 + channel] - audit.headRebake.skinSampleRgb[channel]) <= 1, 'actual scalp atlas texels match the original forehead swatch');
      }
      if (part.sex === 'F') {
        assert.equal(hash(source), hairWitness.sourceSha256);
        const original = m.parseBody(source), sourceTriangles = original.data(original.json.meshes[0].primitives[0].indices).values;
        const rendered = parsed.data(parsed.json.meshes[0].primitives[0].indices).values, renderedRows = new Set();
        for (let i = 0; i < rendered.length; i += 3) renderedRows.add([...rendered.subarray(i, i + 3)].join(','));
        const capPart = parsed.json.meshes[0].primitives[1], capPoints = parsed.data(capPart.attributes.POSITION).values, capIndices = parsed.data(capPart.indices).values;
        const sourcePoints = original.data(original.json.meshes[0].primitives[0].attributes.POSITION).values;
        const weldKey = (points, id) => [0, 1, 2].map(k => Math.round(points[id * 3 + k] * 1e6)).join(',');
        const capRows = new Set();
        for (let at = 0; at < capIndices.length; at += 3) capRows.add([...capIndices.subarray(at, at + 3)].map(id => weldKey(capPoints, id)).sort().join('/'));
        for (const sample of hairWitness.samples) {
          assert.deepEqual([...sourceTriangles.subarray(sample.sourceTriangle * 3, sample.sourceTriangle * 3 + 3)], sample.vertices, 'pinned visible-hair witness matches source topology');
          if (renderedRows.has(sample.vertices.join(','))) remainingHair.push(`${run}/${part.id}/sourceTriangle=${sample.sourceTriangle}`);
          if (capRows.has(sample.vertices.map(id => weldKey(sourcePoints, id)).sort().join('/'))) remainingHair.push(`${run}/${part.id}/primitive1/sourceTriangle=${sample.sourceTriangle}`);
        }
      }
      assert.throws(() => m.auditBody({ source, body: mutate(m, bytes, bindId, 0, .99), audit }), /RIG_BIND/);
      const primitive = parsed.json.meshes[0].primitives[0], skinJoints = parsed.data(primitive.attributes.JOINTS_0).values, skinWeights = parsed.data(primitive.attributes.WEIGHTS_0).values;
      const neck = Array.from({ length: skinJoints.length / 4 }, (_, i) => i).find(i => [0, 1, 2, 3].some(k => skinJoints[i * 4 + k] === 16 && skinWeights[i * 4 + k] > .5));
      assert.ok(neck !== undefined, 'actual source contains a neck vertex');
      assert.throws(() => m.auditBody({ source, body: mutate(m, bytes, primitive.attributes.POSITION, neck * 3, .4), audit }), /SOURCE_VERTEX_BYTES/);
      assert.throws(() => m.auditBody({ source, body: bytes, audit, weights: { sag: .801 } }), /MORPH_RANGE/);
    }
    for (const texture of manifest.textures) assert.equal(hash(await fs.readFile(path.join(root, texture.file.path))), texture.file.sha256);
  }
  assert.deepEqual(manifests[0], manifests[1]);
  for (const part of manifests[0].parts) assert.equal(metrics[`0/${part.id}`].semanticSha256, metrics[`1/${part.id}`].semanticSha256);
  const originals = JSON.parse(await fs.readFile(new URL('../../content/v2/npc5/body_contract.json', import.meta.url)));
  for (const pin of originals.sources) assert.equal(hash(await fs.readFile(path.join(E, 'source/n1', pin.path))), pin.sha256, `v1/player source unchanged: ${pin.path}`);
  const temp = await fs.mkdtemp(path.join(E, 'small-fixture-')), fixturePath = fileURLToPath(new URL('./fixtures/nk1b/body.json', import.meta.url));
  const coreDir = fileURLToPath(new URL('../../tools/npc5/blender/', import.meta.url));
  const script = `import sys,json,pathlib,hashlib\nsys.dont_write_bytecode=True\nsys.path.insert(0,${JSON.stringify(coreDir)})\nimport numpy as np\nimport bpy\nfrom core import GLB,write_immutable,export_family,save_blend,stable_json\nfrom body import morph_field,FACE,BUILD,LIMIT_MM\nf=json.loads(pathlib.Path(${JSON.stringify(fixturePath)}).read_text())\nroot=pathlib.Path(${JSON.stringify(temp)})\npoints=np.array(f['coincidentSubparts']+[[.1,1.02,.08],[-.1,1.02,-.08],[0,1.4,.04]],dtype=np.float64)\nhead=np.array([1,1,1,1,0,0,0.])\nprotected=np.array([False,False,False,False,False,False,True])\nd=morph_field(points,'male',f['crownM'],head,protected)\nfor name in FACE:\n assert np.array_equal(d[name][0],d[name][1]) and np.array_equal(d[name][2],d[name][3]),name\n assert np.linalg.norm(d[name],axis=1).max()<=LIMIT_MM[name]/1000+1e-7,name\n assert np.any(d[name]!=0),name\nfor name in FACE+BUILD: assert np.all(d[name][-1]==0),name\ndef build(**kw):\n w=GLB();j=w.document\n attributes={'POSITION':w.array(points,bounds=True),'NORMAL':w.array(np.tile([0,0,1],(len(points),1)))}\n primitive={'attributes':attributes,'indices':w.array([0,2,4,1,3,5],'SCALAR',5125),'targets':[{'POSITION':w.array(d[n],bounds=True)} for n in FACE+BUILD]}\n j['meshes']=[{'primitives':[primitive],'weights':[0]*14,'extras':{'targetNames':FACE+BUILD}}];j['nodes']=[{'mesh':0,'name':'tiny'}];j['scenes']=[{'nodes':[0]}];j['scene']=0\n data=w.finish();file=write_immutable(kw['out'],'tiny.glb',data);save_blend(kw['out']/'tiny.glb',kw['out']/'tiny.blend',{n:([0,.8] if n in ['sag','eyeH'] else [-.8,.8]) for n in FACE})\n return {'parts':[{'id':'tiny','sex':'M','lod':'hero','file':file}],'textures':[],'evidence':{'cpu':True,'eyesMouthCoherent':True}}\nfor run in ['a','b']: export_family('body',None,None,None,root/run,{},builders={'body':build})\nassert (root/'a/tiny.glb').read_bytes()==(root/'b/tiny.glb').read_bytes()\n# Decode both .blend containers; compare geometry, shape keys and rest bones.\ndef signature(file):\n bpy.ops.wm.open_mainfile(filepath=str(file));objects=[]\n for ob in sorted(bpy.data.objects,key=lambda o:o.name):\n  if ob.type=='MESH': objects.append([ob.name,[[round(float(v),7) for v in p.co] for p in ob.data.vertices],[[k.name,[[round(float(v),7) for v in p.co] for p in k.data]] for k in ob.data.shape_keys.key_blocks] if ob.data.shape_keys else []])\n  if ob.type=='ARMATURE': objects.append([ob.name,[[b.name,b.parent.name if b.parent else None,[[round(float(v),7) for v in row] for row in b.matrix_local]] for b in ob.data.bones]])\n return hashlib.sha256(stable_json(objects)).hexdigest()\nblends={}\nfor sex in ['male','female']:\n a=signature(pathlib.Path(${JSON.stringify(roots[0])})/'blends'/('N1_body_'+sex+'.blend'));b=signature(pathlib.Path(${JSON.stringify(roots[1])})/'blends'/('N1_body_'+sex+'.blend'));assert a==b,sex;blends[sex]=a\n(root/'fixture-result.json').write_bytes(stable_json({'eyesMouthCoherent':True,'cpuThreads':4,'gpu':0,'blendSemanticSha256':blends})+b'\\n')\nprint('NPC5_SMALL_FIXTURE_PASS')\n`;
  const socketFixture = `
from core import socket_anchors
socket_doc={'nodes':[{'name':'root','scale':[.01,.01,.01],'rotation':[0,0,.7071067811865476,.7071067811865476],'children':[1]},{'name':'Head','translation':[0,100,0]}]}
anchor=socket_anchors(socket_doc,[{'id':'test','bone':'Head','offset':[0,.115,0]}])[0]
assert np.allclose(anchor['local'],[0,11.5,0],atol=1e-5),anchor
assert np.allclose(anchor['worldM'],[-1.115,0,0],atol=1e-5),anchor
try: write_immutable(root,'../escape.glb',b'x');raise AssertionError('unsafe output accepted')
except ValueError: pass
try: write_immutable(root/'a','tiny.glb',b'changed');raise AssertionError('mutable output accepted')
except ValueError: pass
print('NPC5_SOCKET_UNITS_PASS')
from body import rebake_head_pixels
eye=f['crownM']-.147
patch_points=np.array([[.030,eye-.001,.1],[.038,eye-.001,.1],[.033,eye+.004,.1],[.020,eye+.060,.1],[.050,eye+.060,.1],[.030,eye+.080,.1]])
patch_uv=np.array([[.1,.1],[.4,.1],[.1,.4],[.6,.6],[.9,.6],[.6,.9]])
original=np.tile(np.array([30,20,15,255],dtype=np.uint8),(16,16,1));frozen=original.copy()
rebaked,pixel_audit=rebake_head_pixels(patch_points,np.array([[0,1,2],[3,4,5]]),patch_uv,original,np.ones(6),'male',f['crownM'])
assert np.array_equal(original,frozen),'rebake modified its source'
assert np.array_equal(rebaked[:8,:8],original[:8,:8]),'eye pixels changed'
assert pixel_audit['paintedPixels']>0 and (rebaked[:,:,0]>150).any(),'forehead fringe was not rebaked'
# A deleted eye triangle must still protect its original overlapping UV pixels.
overlap_uv=patch_uv.copy();overlap_uv[3:]=overlap_uv[:3]
protected_rebake,protected_receipt=rebake_head_pixels(patch_points,np.array([[3,4,5]]),overlap_uv,original,np.ones(6),'male',f['crownM'],protection_triangles=np.array([[0,1,2],[3,4,5]]))
assert np.array_equal(protected_rebake,original),'removal shrank the original eye protection footprint'
assert protected_receipt['legacyProtectedOriginalSha256']==protected_receipt['legacyProtectedRebakedSha256']
from body import load_hair_table
sample_triangles=np.array([[0,1,2],[1,2,3],[2,3,4]],dtype=np.int32)
entry={'sourceSha256':'1'*64,'sourceIndexSha256':hashlib.sha256(sample_triangles.astype('<u4').tobytes()).hexdigest(),'sourceTriangles':3,'runs':[[1,0],[1,1],[1,0]],'labelsSha256':hashlib.sha256(bytes([0,1,0])).hexdigest(),'overrides':[{'ordinal':2,'label':0,'reason':'keep skin'}]}
mask,index_hash=load_hair_table(sample_triangles,entry,'1'*64,{'status':'accepted'})
assert mask.tolist()==[False,True,False]
entry['overrides'][0]['label']=1
try: load_hair_table(sample_triangles,entry,'1'*64,{});raise AssertionError('forged override accepted')
except ValueError: pass
print('NPC5_REBAKE_FEATURE_GUARD_PASS')
def detailed_signature(file):
 bpy.ops.wm.open_mainfile(filepath=str(file));rows=[]
 for ob in sorted(bpy.data.objects,key=lambda item:item.name):
  if ob.type!='MESH': continue
  mesh=ob.data
  rows.append({'name':ob.name,'world':[[round(float(v),7) for v in row] for row in ob.matrix_world],
   'polygons':[list(p.vertices) for p in mesh.polygons],
   'normals':[[round(float(v),7) for v in point.normal] for point in mesh.vertices],
   'uv':[[layer.name,[[round(float(v),7) for v in item.uv] for item in layer.data]] for layer in mesh.uv_layers],
   'groups':[group.name for group in ob.vertex_groups],
   'weights':[[[g.group,round(float(g.weight),7)] for g in vertex.groups] for vertex in mesh.vertices]})
 return hashlib.sha256(stable_json(rows)).hexdigest()
detailed={}
for sex in ['male','female']:
 a=detailed_signature(pathlib.Path(${JSON.stringify(roots[0])})/'blends'/('N1_body_'+sex+'.blend'))
 b=detailed_signature(pathlib.Path(${JSON.stringify(roots[1])})/'blends'/('N1_body_'+sex+'.blend'))
 assert a==b,('decoded topology/UV/normals/weights mismatch',sex)
 detailed[sex]=a
result=json.loads((root/'fixture-result.json').read_text());result['blendDetailedSemanticSha256']=detailed
(root/'fixture-result.json').write_bytes(stable_json(result)+bytes([10]))
print('NPC5_DECODED_BLEND_ATTRIBUTES_PASS')
`;
  const scriptPath = path.join(temp, 'fixture.py'); await fs.writeFile(scriptPath, script + socketFixture);
  const result = await execute(process.env.NPC5_BLENDER ?? process.env.BLENDER_PATH ?? 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe', ['--background', '--threads', '4', '--factory-startup', '--disable-autoexec', '--python-exit-code', '1', '--python', scriptPath], { env: { ...process.env, OMP_NUM_THREADS: '4', OPENBLAS_NUM_THREADS: '4' } });
  await fs.writeFile(path.join(E, 'small-fixture.log'), result.stdout + result.stderr);
  assert.match(result.stdout, /NPC5_SMALL_FIXTURE_PASS/);
  assert.match(result.stdout, /NPC5_SOCKET_UNITS_PASS/);
  assert.match(result.stdout, /NPC5_REBAKE_FEATURE_GUARD_PASS/);
  assert.match(result.stdout, /NPC5_DECODED_BLEND_ATTRIBUTES_PASS/);
  metrics.fixture = JSON.parse(await fs.readFile(path.join(temp, 'fixture-result.json')));
  await fs.writeFile(path.join(E, 'host-evidence.json'), JSON.stringify(metrics, null, 2) + '\n');
  await fs.writeFile(path.join(E, 'source-partition.json'), JSON.stringify({ schema: 'npc5-total-source-partition/1', sources: partitions }, null, 2) + '\n');
  await fs.writeFile(path.join(E, 'union-audit.json'), JSON.stringify(unions, null, 2) + '\n');
  await fs.writeFile(path.join(E, 'source-triangle-hash-diff.json'), JSON.stringify({ schema: 'npc5-source-triangle-hash-diffs/1', sources: preservation }, null, 2) + '\n');
  await fs.writeFile(path.join(E, 'scalp-mask.json'), JSON.stringify({ schema: 'npc5-scalp-edit-masks/1', sources: scalpMasks }, null, 2) + '\n');
  await fs.writeFile(path.join(E, 'scalp-quality.json'), JSON.stringify({ schema: 'npc5-scalp-quality/2', remainingHair, qualityFailures, sourceReview, coverage: 'Every source ordinal classified by the documented UV-component/anatomical method, constrained by independent sparse witnesses. Strict global union and visual acceptance remain separate gates.' }, null, 2) + '\n');
  assert.deepEqual(remainingHair, [], 'FEATURE: scalp still renders the pinned visible hair card beside the female eye');
  assert.deepEqual(qualityFailures, [], 'FEATURE: scalp needs complete source classification, a resolved biological boundary and a manifold source+cap union with continuous normals');
});
