import '../net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const { NPC5_JOINTS } = await import('../../js/npc5/rig.js');
const root = new URL('../../', import.meta.url);
const fixtureRoot = new URL('./fixtures/', import.meta.url);
const names = ['trial_m_l1.glb', 'trial_f_l1.glb', 'clip_n1nam_walk.glb', 'clip_n1nu_walk.glb',
  'clip_npcm_walk.glb', 'clip_npcf_walk.glb', 'rest_n1nam.json', 'rest_n1nu.json',
  'rest_npcm.json', 'rest_npcf.json', 'PROVENANCE.json'];
const json = url => JSON.parse(fs.readFileSync(url, 'utf8'));
const decision = () => json(new URL('docs/npcm/NPCM0_DECISION.json', root));
const finite = n => assert.ok(Number.isFinite(n), `finite number: ${n}`);
const angle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.reduce((s, v, i) => s + v * b[i], 0)) /
  (Math.hypot(...a) * Math.hypot(...b)))) * 180 / Math.PI;

test('NPCM0 deliverables exist: decision, tools and shared fixtures', () => {
  for (const p of ['docs/npcm/NPCM0_DECISION.json', ...['glb.mjs', 'retarget.mjs', 'rest_clips.mjs',
    'decimate.py', 'render.py', 'decide.mjs'].map(n => `tools/npcm/feasibility/${n}`)]) {
    assert.ok(fs.existsSync(new URL(p, root)), `missing NPCM0 product ${p}`);
  }
  for (const name of names) assert.ok(fs.existsSync(new URL(name, fixtureRoot)), `missing NPCM0 fixture ${name}`);
});

test('decision is finite, complete and follows the cost levers', () => {
  const d = decision();
  assert.equal(d.schema, 'npcm0-decision/1');
  assert.equal(d.snapshot, 'c1d08989dc68556188ede56d7ba1d6ac28c4b01b');
  assert.equal(typeof d.clipShare.ok, 'boolean');
  assert.equal(d.clipShare.method, 'world-rest-compensated');
  finite(d.clipShare.maxDeg); finite(d.clipShare.footSlideMm);
  assert.ok(['ok', 'no'].includes(d.remesh.local));
  assert.equal(d.recommend.remeshCredits, d.remesh.local === 'ok' ? 0 : 5);
  assert.equal(d.recommend.perBody, 40 + d.recommend.remeshCredits);
  assert.equal(d.recommend.clipBankCredits, d.clipShare.ok ? 100 : 148);
  assert.equal(d.clipShare.pairs.length, 48);
  for (const row of d.clipShare.pairs) {
    for (const k of ['maxDeg', 'offsetDeg', 'footSlideMm', 'sourceFootSlideMm', 'hipScale']) finite(row[k]);
    assert.ok(['naive', 'compensated'].includes(row.method));
  }
  assert.equal(d.clipShare.ok, d.clipShare.pairs.filter(r => r.method === 'compensated')
    .every(r => r.maxDeg <= 3 && r.footSlideMm < 30));
  for (const level of ['12000', '6000', '1500']) assert.equal(typeof d.skinnedDecimate[level].ok, 'boolean');
  function visit(v) {
    if (typeof v === 'number') finite(v);
    else if (v && typeof v === 'object') for (const x of Object.values(v)) visit(x);
  }
  visit(d);
});

test('top-level NPCM0 fixture caps, provenance, skeletons and four normalized weights', async () => {
  const { readGlb, readAccessor } = await import('../../tools/npcm/feasibility/glb.mjs');
  const provenance = json(new URL('PROVENANCE.json', fixtureRoot));
  let total = 0;
  // Only this job's explicit files: downstream NPCM2/NPCM3 may add subdirectories.
  for (const name of names) {
    const url = new URL(name, fixtureRoot), size = fs.statSync(url).size;
    total += size; assert.ok(size <= 256 * 1024, `${name}: ${size}`);
    if (name === 'PROVENANCE.json') continue;
    assert.match(provenance.fixtures[name].inputSha256, /^[a-f0-9]{64}$/);
    assert.ok(provenance.fixtures[name].transform && provenance.fixtures[name].tool);
    if (!name.endsWith('.glb')) continue;
    const glb = readGlb(url), g = glb.json;
    assert.equal(g.images?.length ?? 0, 0); assert.equal(g.textures?.length ?? 0, 0);
    for (const n of NPC5_JOINTS) assert.equal(g.nodes.filter(x => x.name === n).length, 1, `${name} ${n}`);
    for (const skin of g.skins ?? []) assert.deepEqual(skin.joints.map(i => g.nodes[i].name).sort(), [...NPC5_JOINTS].sort());
    if (name.startsWith('clip_')) {
      assert.equal(g.meshes?.length ?? 0, 0);
      assert.deepEqual(g.animations.map(a => a.name), ['Walk']);
      continue;
    }
    assert.ok(g.skins.length > 0);
    let tris = 0;
    for (const m of g.meshes) for (const p of m.primitives) {
      tris += (p.indices === undefined ? g.accessors[p.attributes.POSITION].count : g.accessors[p.indices].count) / 3;
      const w = readAccessor(glb, p.attributes.WEIGHTS_0), j = readAccessor(glb, p.attributes.JOINTS_0);
      assert.equal(g.accessors[p.attributes.WEIGHTS_0].type, 'VEC4');
      assert.equal(p.attributes.WEIGHTS_1, undefined);
      for (let i = 0; i < w.length; i += 4) {
        const weights = w.slice(i, i + 4); weights.forEach(finite);
        assert.ok(weights.every(x => x >= 0));
        assert.ok(Math.abs(weights.reduce((a, b) => a + b, 0) - 1) <= 1e-3);
        assert.ok(j.slice(i, i + 4).every(x => Number.isInteger(x) && x >= 0 && x < 24));
      }
    }
    assert.ok(tris > 0 && tris <= 1500, `${name} ${tris} tris`);
  }
  assert.ok(total <= 1024 * 1024, `total ${total}`);
});

test('rest npcF~N1_Nu rotation maximum agrees with the measured decision', () => {
  const a = json(new URL('rest_npcf.json', fixtureRoot)), b = json(new URL('rest_n1nu.json', fixtureRoot));
  for (const rest of [a, b]) {
    assert.deepEqual(Object.keys(rest.joints).sort(), [...NPC5_JOINTS].sort());
    for (const joint of Object.values(rest.joints)) {
      for (const [key, length] of [['translation', 3], ['rotation', 4], ['scale', 3], ['worldQuaternion', 4], ['worldPosition', 3]]) {
        assert.equal(joint[key].length, length); joint[key].forEach(finite);
      }
    }
  }
  const max = Math.max(...NPC5_JOINTS.map(n => angle(a.joints[n].worldQuaternion, b.joints[n].worldQuaternion)));
  assert.ok(Math.abs(max - decision().rest.pairs['npcF~N1_Nu'].maxDeg) < .01);
});

test('compensated N1 female Walk cross-play is finite and within 3 degrees; naive secondary offset exceeds 3', async () => {
  const { readGlb, extractRest, extractClip } = await import('../../tools/npcm/feasibility/glb.mjs');
  const { retargetCompensated, retargetNaive, boneDirError } = await import('../../tools/npcm/feasibility/retarget.mjs');
  const glb = readGlb(new URL('clip_n1nu_walk.glb', fixtureRoot));
  const source = extractRest(glb), target = json(new URL('rest_npcf.json', fixtureRoot));
  const clip = extractClip(glb, 'Walk');
  const c = retargetCompensated(source, target, clip), n = retargetNaive(source, target, clip);
  assert.ok(c.frames.length >= 3);
  for (const f of c.frames) for (const j of Object.values(f.joints)) {
    assert.equal(j.matrix.length, 16); j.matrix.forEach(finite);
  }
  assert.ok(boneDirError(c.sourceFrames, c.frames, source, target).maxDeg <= 3);
  // Shared primary axes make the name-only primary error small.
  // Use secondary UpLeg/Shoulder/headfront offsets as the >3-degree control.
  const naiveError = boneDirError(n.sourceFrames, n.frames, source, target);
  const naiveDeg = naiveError.maxDeg;
  assert.ok(Number.isFinite(naiveDeg), 'labelled naive control');
  finite(naiveError.offsetDeg);
  assert.ok(naiveError.offsetDeg > 3, 'name-only copy secondary offset exceeds 3 degrees');
});

test('footSlide removes constant velocity and detects nonlinear stance residuals in metres', async () => {
  const { footSlide } = await import('../../tools/npcm/feasibility/retarget.mjs');
  const frames = Array.from({ length: 9 }, (_, i) => ({ time: i / 30, joints: Object.fromEntries(
    ['LeftToeBase', 'RightToeBase'].map(n => [n, { worldPosition: [i * .02, 0, i * .01] }])) }));
  assert.ok(footSlide(frames) < 1e-6);
  frames[4].joints.LeftToeBase.worldPosition[0] += .09;
  assert.ok(footSlide(frames) > 70 && footSlide(frames) < 100);
});

test('Float32 clip duration does not create a duplicate final stance frame', async () => {
  const { sampleClip } = await import('../../tools/npcm/feasibility/retarget.mjs');
  const rest = json(new URL('rest_npcf.json', fixtureRoot));
  const frames = sampleClip(rest, { name: 'Idle', duration: 1.00000002, channels: [] });
  assert.equal(frames.length, 31);
  frames.forEach((f, i) => assert.equal(f.time, i / 30));
});

test('GLB reader/writer roundtrip strided and normalized data and reject malformed chunks', async () => {
  const { readGlb, writeGlb, readAccessor } = await import('../../tools/npcm/feasibility/glb.mjs');
  const bin = Buffer.alloc(32);
  for (const [offset, value] of [[0, 1], [4, 2], [8, 3], [16, 4], [20, 5], [24, 6]]) bin.writeFloatLE(value, offset);
  bin[12] = 255; bin[13] = 128;
  const g = { asset: { version: '2.0' }, bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 32, byteStride: 16 },
    { buffer: 0, byteOffset: 12, byteLength: 2 }], accessors: [
    { bufferView: 0, componentType: 5126, type: 'VEC3', count: 2 },
    { bufferView: 1, componentType: 5121, type: 'VEC2', count: 1, normalized: true }] };
  const bytes = writeGlb(null, g, bin), glb = readGlb(bytes);
  assert.deepEqual(readAccessor(glb, 0), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(readAccessor(glb, 1), [1, 128 / 255]);
  assert.deepEqual(writeGlb(null, glb.json, glb.bin), bytes);
  const broken = Buffer.from(bytes); broken.writeUInt32LE(bytes.length + 4, 12);
  assert.throws(() => readGlb(broken), /chunk/);
});

test('all seven Provides patterns are present in real deliverables', () => {
  for (const [file, pattern] of [
    ['docs/npcm/NPCM0_DECISION.json', /"schema":\s*"npcm0-decision\/1"/],
    ['docs/npcm/NPCM0_DECISION.json', /"clipShare":\s*\{/],
    ['docs/npcm/NPCM0_DECISION.json', /"local":\s*"(?:ok|no)"/],
    ['tools/npcm/feasibility/retarget.mjs', /export function retargetCompensated\b/],
    ['tools/npcm/feasibility/retarget.mjs', /export function footSlide\b/],
    ['tools/npcm/feasibility/glb.mjs', /export function readGlb\b/],
    ['tests/npcm/fixtures/PROVENANCE.json', /"trial_f_l1\.glb"/],
  ]) assert.match(fs.readFileSync(new URL(file, root), 'utf8'), pattern, file);
});
