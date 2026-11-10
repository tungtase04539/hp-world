import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { writeGlb } from '../../tools/lib/glb_io.mjs';

const moduleURL = new URL('../../tools/npc5/pilot.mjs', import.meta.url);
const hash = b => createHash('sha256').update(b).digest('hex');

// Tiny original source/body buffers. These test a minimum rejection witness;
// they are deliberately not a substitute for six assembled pilot assets.
function tinyHair({ remove = false, reverse = false, remap = false, secondMesh = false } = {}) {
  function make(body) {
    const json = { asset: { version: '2.0' }, buffers: [{ byteLength: 0 }], bufferViews: [], accessors: [], meshes: [] };
    let bin = Buffer.alloc(0);
    function array(values, type, componentType) {
      const data = Buffer.alloc(values.length * 4);
      values.forEach((v, i) => componentType === 5126 ? data.writeFloatLE(v, i * 4) : data.writeUInt32LE(v, i * 4));
      json.bufferViews.push({ buffer: 0, byteOffset: bin.length, byteLength: data.length });
      bin = Buffer.concat([bin, data]);
      json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType, type,
        count: values.length / ({ SCALAR: 1, VEC3: 3 }[type]) });
      return json.accessors.length - 1;
    }
    const points = [0, 1, 0, .1, 1, 0, 0, 1.1, 0, .1, 1.1, 0];
    const attributes = { POSITION: array(points, 'VEC3', 5126) };
    const mapping = remap && body ? [2, 0, 1, 3] : [0, 1, 2, 3];
    if (body) attributes._NPC5_SOURCE = array(mapping, 'SCALAR', 5125);
    const hair = body && remap ? [1, 2, 0] : [0, 1, 2];
    const triangles = body && remove ? [1, 3, 2] : [...(reverse && body ? hair.toReversed() : hair), 1, 3, 2];
    const primitive = { attributes, indices: array(triangles, 'SCALAR', 5125) };
    json.meshes = secondMesh && body ? [{ primitives: [{ ...primitive, indices: array([1, 3, 2], 'SCALAR', 5125) }] },
      { primitives: [primitive] }] : [{ primitives: [primitive] }];
    json.buffers[0].byteLength = bin.length;
    return writeGlb({ json, bin });
  }
  const source = make(false), body = make(true);
  return { source, body, witness: { sourceSha256: hash(source), sourceTriangle: 0, vertices: [0, 1, 2] } };
}

function tinyKTX() {
  // One RGBA8 texel plus a basic KTX2 data descriptor, entirely in memory.
  const b = Buffer.alloc(204); Buffer.from('ab4b5458203230bb0d0a1a0a', 'hex').copy(b);
  for (const [offset, value] of [[12, 37], [16, 1], [20, 1], [24, 1], [36, 1], [40, 1], [48, 104], [52, 92]]) b.writeUInt32LE(value, offset);
  b.writeBigUInt64LE(200n, 80); b.writeBigUInt64LE(4n, 88); b.writeBigUInt64LE(4n, 96);
  b.writeUInt32LE(92, 104); b.writeUInt16LE(2, 112); b.writeUInt16LE(88, 114);
  b[116] = 1; b[117] = 1; b[118] = 1; b[124] = 4;
  for (let i = 0; i < 4; i++) { const at = 132 + i * 16; b.writeUInt16LE(i * 8, at); b[at + 2] = 7; b[at + 3] = i === 3 ? 15 : i; b.writeUInt32LE(255, at + 12); }
  b[203] = 128; return b;
}

test('FEATURE: six D4 source plans and rejection of unverified pilot body inputs', async t => {
  assert.ok(existsSync(moduleURL), 'FEATURE: six-look pilot source planner and verified-body input gate are missing on BASE');
  const m = await import(moduleURL);
  const fixture = JSON.parse(await fs.readFile(new URL('./fixtures/nk1d/pilot.json', import.meta.url)));
  const plan = () => m.planPilot(structuredClone(fixture));
  await t.test('six exact rows preserve faces, hair, colour, build, height, skin, footwear and authored signatures', () => {
    const p = plan();
    assert.deepEqual(p.selected.map(p => [p.look.n, p.look.id]),
      [[5, 'coba'], [8, 'tour_minh'], [14, 'dieu_bt'], [37, 'captain'], [46, 'hue_nhanghi'], [51, 'sau_bien3']]);
    for (const actor of p.selected) assert.deepEqual(actor.look, fixture.looks.npcs.find(l => l.n === actor.look.n));
    assert.equal(new Set(p.selected.map(s => JSON.stringify(s.states.find(s => s.key === 'WORK').parts))).size, 6);
    assert.deepEqual(plan(), p, 'source planning is deterministic');
    assert.match(p.scope, /source plan only/);
  });
  await t.test('both class B inventories and all cold, rain and riding source states survive selection', () => {
    const p = plan();
    const actor = id => p.selected.find(a => a.look.id === id);
    const state = (id, key) => actor(id).states.find(s => s.key === key).parts;
    assert.ok(state('dieu_bt', 'WORK').some(p => p.kind === 'classB' && p.designId === 'G13'));
    assert.ok(state('hue_nhanghi', 'WORK').some(p => p.kind === 'classB' && p.designId === 'G15'));
    assert.ok(state('coba', 'WORK+RIDING').some(p => p.kind === 'headwear' && p.designId === 'W01'));
    assert.ok(state('coba', 'WORK+RIDING').some(p => p.kind === 'headwear' && p.designId === 'helmet'));
    assert.ok(!state('sau_bien3', 'WORK+RIDING').some(p => p.designId === 'W04'));
    assert.ok(state('sau_bien3', 'WORK+RAIN').some(p => p.designId === 'O07'));
    assert.ok(state('tour_minh', 'WORK+RAIN').some(p => p.designId === 'umbrella'));
    for (const a of p.selected) assert.ok(a.states.some(s => s.key === 'WORK+COLD'));
    assert.deepEqual(p.selected.map(a => a.states.length), [12, 24, 24, 24, 12, 24]);
  });
  await t.test('twelve unchanged sockets and the map second grip remain source requirements', () => {
    const p = plan(); assert.deepEqual(p.sockets, fixture.contract.sockets);
    const map = p.selected.find(a => a.look.id === 'tour_minh').propBindings.find(b => b.id === 'folded_map');
    assert.equal(map.twoHanded, true); assert.equal(map.secondGrip, 'grip_L');
    assert.deepEqual(map.sockets, ['S_RH', 'S_LH']);
  });
  await t.test('duplicate/misjoined rows, a changed signature and unresolved parts are rejected', () => {
    for (const change of [
      f => f.looks.npcs.push(structuredClone(f.looks.npcs[0])),
      f => { f.looks.npcs[0].id = 'tour_minh'; },
      f => { f.looks.npcs[0].signature = 'replacement'; },
      f => { f.kit.hair = []; },
      f => { f.contract.bindings[0].sex = 'M'; },
    ]) { const f = structuredClone(fixture); change(f); assert.throws(() => m.planPilot(f), /PILOT_|D4_/); }
  });
  await t.test('missing socket, two-hand grip and authored state cannot silently fall back', () => {
    const a = structuredClone(fixture); a.contract.sockets.pop(); assert.throws(() => m.planPilot(a), /D4_TWELVE_SOCKETS/);
    const b = structuredClone(fixture); delete b.contract.propBindings.find(p => p.id === 'folded_map').secondGrip;
    assert.throws(() => m.planPilot(b), /PILOT_SECOND_GRIP/);
    const c = structuredClone(fixture); c.contract.bindings[0].authoredStates.pop();
    assert.throws(() => m.planPilot(c), /PILOT_STATES/);
  });
  await t.test('actual rendered witness is detected in tiny GLBs, with reversed winding, reindexing and another mesh', () => {
    for (const options of [{}, { reverse: true }, { remap: true }, { secondMesh: true }]) {
      const b = tinyHair(options); const rows = m.remainingHair(b.source, b.body, b.witness);
      assert.equal(rows.length, 1); assert.equal(rows[0].sourceTriangle, 0);
    }
    const removed = tinyHair({ remove: true });
    assert.deepEqual(m.remainingHair(removed.source, removed.body, removed.witness), []);
  });
  await t.test('a changed source pin or topology cannot disable the known-hair witness', () => {
    const b = tinyHair();
    assert.throws(() => m.remainingHair(b.source, b.body, { ...b.witness, sourceSha256: '0'.repeat(64) }), /HAIR_WITNESS_SOURCE_HASH/);
    assert.throws(() => m.remainingHair(b.source, b.body, { ...b.witness, vertices: [0, 1, 3] }), /HAIR_WITNESS_SOURCE_TOPOLOGY/);
    assert.throws(() => m.remainingHair(b.source, b.body), /HAIR_WITNESS_SOURCE_HASH/);
  });
  await t.test('a structural receipt, missing twin and corrupt binary cannot certify body input', () => {
    assert.throws(() => m.auditPilotBodies({ manifest: { schema: 'npc5-bundle/1', family: 'pilot' } }), /UPSTREAM_BODY_SCHEMA/);
    assert.throws(() => m.auditPilotBodies({ manifest: { schema: 'npc5-bundle/1', family: 'body', parts: [], textures: [] } }), /UPSTREAM_BODY_TWINS/);
    const file = { path: 'assets/npc5/body.glb', bytes: 4, sha256: hash(Buffer.alloc(4)) };
    const parts = ['M', 'F'].flatMap(sex => ['full', 'lite'].map(variant => ({ sex, variant, lod: 'hero', file })));
    const manifest = { schema: 'npc5-bundle/1', family: 'body', textures: [], parts };
    assert.throws(() => m.auditPilotBodies({ manifest, files: new Map([[file.path, Buffer.from('bad!')]]), sources: {} }), /UPSTREAM_HASH/);
    const duplicate = structuredClone(manifest); duplicate.parts[3] = duplicate.parts[0];
    assert.throws(() => m.auditPilotBodies({ manifest: duplicate }), /UPSTREAM_BODY_TWINS/);
    const texture = tinyKTX(), textureFile = { path: 'textures/tiny.ktx2', bytes: texture.length, sha256: hash(texture) };
    manifest.textures = [{ file: textureFile }];
    const files = new Map([[textureFile.path, texture], [file.path, Buffer.from('bad!')]]);
    assert.throws(() => m.auditPilotBodies({ manifest, files, sources: {} }), /UPSTREAM_HASH: assets\/npc5\/body.glb/,
      'a hash-valid in-memory KTX passes the file gate before the corrupt body is rejected');
    const corruptTexture = Buffer.from(texture); corruptTexture[203] ^= 1; files.set(textureFile.path, corruptTexture);
    assert.throws(() => m.auditPilotBodies({ manifest, files, sources: {} }), /UPSTREAM_HASH: textures\/tiny.ktx2/);
  });
  await t.test('CLI refuses ambiguous commands and capture cannot launch tools or manufacture images', async () => {
    assert.deepEqual(m.parseArgs(['--build', '--sources', 's', '--d4', 'd', '--upstream', 'u', '--out', 'o']),
      { build: true, sources: 's', d4: 'd', upstream: 'u', out: 'o' });
    for (const args of [[], ['--build'], ['--build', '--build'], ['--capture', 'p', '--build', '--out', 'o'], ['--download', 'x']])
      assert.throws(() => m.parseArgs(args), /PILOT_CLI|Usage/);
    const io = new Proxy({}, { get() { assert.fail('capture refusal must precede any host IO'); } });
    await assert.rejects(() => m.runPilot({ capture: 'missing-pilot', out: 'unused' }, io), /STALL NK1d capture/);
  });
  await t.test('blocked receipt keeps owner disposition separate and does not attest emitted assets', async () => {
    const receipt = JSON.parse(await fs.readFile(new URL('../../content/v2/npc5/pilot_contract.json', import.meta.url)));
    assert.equal(receipt.schema, 'npc5-pilot/1'); assert.equal(receipt.status, 'blocked');
    assert.equal(receipt.ownerLook, 'pending'); assert.equal(receipt.automatedAssets, 'not-built');
    assert.equal(receipt.agentLook, 'not-reviewed'); assert.ok(receipt.missingDeliverables.length > 0);
    assert.equal(receipt.blockers[0].code, 'NK1B_VISIBLE_HAIR');
  });
});

// Exactly one declared host-evidence test. The guard precedes host paths,
// host-only imports, filesystem access and any real-tool action.
test('host-evidence: verified bodies and actual six-look pilot receipt', { timeout: 1150_000 }, async t => {
  if (process.env.NPC5_HOST !== '1') { t.skip('NPC5_HOST unset: host-only evidence'); return; }
  const m = await import(moduleURL), path = await import('node:path');
  const { NPC5_INPUT: input, NPC5_UPSTREAM: upstream, NPC5_E: evidence } = process.env;
  assert.ok(input && upstream && evidence, 'host run requires explicit NPC5_INPUT, NPC5_UPSTREAM and NPC5_E');
  const result = await m.preflightPilot({ sources: path.join(input, 'n1'), d4: path.join(input, 'D4'), upstream });
  await fs.writeFile(path.join(evidence, 'host-evidence.json'), JSON.stringify(result, null, 2) + '\n');
  assert.equal(result.ok, true, 'FEATURE: pilot requires verified NK1b bodies; pinned visible female hair card remains rendered');
  // No synthetic fixture or source-plan receipt may replace actual host assets.
  const manifest = JSON.parse(await fs.readFile(path.join(evidence, 'out/MANIFEST.json')));
  assert.equal(manifest.family, 'pilot'); assert.equal(manifest.looks.length, 6);
  assert.equal(manifest.evidence.pilot.status, 'validated'); assert.equal(manifest.evidence.pilot.ownerLook, 'pending');
});
