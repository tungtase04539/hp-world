import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { crc32, deflateSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import '../net/register.mjs';
import * as THREE from '../../lib/three.module.js';
import { accessorBuilder, writeGlb } from '../../tools/npcm/feasibility/glb.mjs';

// Register the browser import map before resolving the runtime's bare imports.
const { NPC5_JOINTS, NPC5_SOCKETS, createNpc5Rig } = await import('../../js/npc5/rig.js');

const root = fileURLToPath(new URL('../../', import.meta.url));
const sha = b => createHash('sha256').update(b).digest('hex');

function blenderFixture(script) {
  return execFileSync(process.env.BLENDER_PATH || 'blender', [
    '--background', '--factory-startup', '--disable-autoexec', '--threads', '2', '--python-exit-code', '1',
    '--python', path.join(root, 'tests/npcm/fixtures/export', script),
  ], { cwd: root, encoding: 'utf8', timeout: 120000, maxBuffer: 4 * 1048576 });
}
test('NPCM8F: chart weld preserves duplicate-face and short-edge corner UVs', async () => {
  const output = await blenderFixture('weld-corners.py');
  assert.equal((output.match(/NPCM8F_WELD/g) ?? []).length, 3, output);
});

test('NPCM8F: masked island downscale and numeric gate reject cream bleed', async () => {
  const output = await blenderFixture('bleed.py');
  assert.match(output, /NPCM8F_BLEED/, output);
});
let api;
async function capability() {
  for (const name of ['export.py', 'build.mjs', 'validate.mjs'])
    assert.ok(fs.existsSync(path.join(root, 'tools/npcm', name)), 'FEATURE NPCM2: missing tools/npcm/' + name);
  return api ??= await import('../../tools/npcm/validate.mjs');
}

function fixture() {
  const crown = 1.6;
  const g = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [...Array(25).keys()] }],
    nodes: NPC5_JOINTS.map(name => ({ name, ...(name === 'Hips' ? { translation: [0, .8, 0] } : {}) })),
    meshes: [], skins: [], materials: [{ pbrMetallicRoughness: { roughnessFactor: .8, metallicFactor: 0 } }] };
  const b = accessorBuilder(g);
  const pos = [-.3, 0, -.2, .3, 0, -.2, .3, crown, .2, -.3, crown, .2];
  const p = { mode: 4, material: 0, extras: { npc5Crown: crown }, attributes: {
    POSITION: b.add(pos, 'VEC3'), NORMAL: b.add([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 'VEC3'),
    TEXCOORD_0: b.add([0, 0, 1, 0, 1, 1, 0, 1], 'VEC2'),
    JOINTS_0: b.add(Array.from({ length: 4 }, () => [17, 0, 0, 0]).flat(), 'VEC4', 5121),
    WEIGHTS_0: b.add(Array.from({ length: 4 }, () => [1, 0, 0, 0]).flat(), 'VEC4') },
    indices: b.add([0, 1, 2, 0, 2, 3], 'SCALAR', 5123) };
  g.accessors[p.attributes.POSITION].min = [-.3, 0, -.2]; g.accessors[p.attributes.POSITION].max = [.3, crown, .2];
  g.nodes.push({ name: 'body', mesh: 0, skin: 0 }); g.meshes.push({ primitives: [p] });
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const ibm = NPC5_JOINTS.flatMap((_, i) => { const m = [...identity]; if (!i) m[13] = -.8; return m; });
  g.skins.push({ joints: [...Array(24).keys()], inverseBindMatrices: b.add(ibm, 'MAT4') });
  const manifest = { schema: 'npcm-body/1', id: 'control', sex: 'F', heightM: crown, crown,
    joints: [...NPC5_JOINTS], restWorld: { quaternions: NPC5_JOINTS.map(() => [0, 0, 0, 1]), hipsY: .8 },
    sockets: NPC5_SOCKETS.map(([id, joint]) => [id, joint, [0, joint === 'Hips' ? 0 : .8, 0], false]),
    tint: { top: '#345678', bottom: '#234567', skin: '#987654' }, files: {} };
  const ctx = { g, b, p, manifest, files: new Map() };
  return ctx;
}
function finish(f, key = 'l1') {
  const bytes = writeGlb(null, f.g, f.b.finish());
  f.files.set(key + '.glb', bytes);
  f.manifest.files[key] = { path: key + '.glb', bytes: bytes.length, sha256: sha(bytes),
    tris: f.g.accessors[f.p.indices].count / 3, textures: [] };
  return { manifest: f.manifest, files: f.files };
}
async function validateControl(edit, code, key = 'l1') {
  const { validateBody } = await capability(); const f = fixture(); edit(f);
  const body = finish(f, key), result = validateBody(body, { strict: false, lods: [key] });
  assert.equal(result.ok, false, 'red control must fail: ' + code);
  assert.ok(result.errors.some(e => e.code === code), JSON.stringify(result.errors));
  for (const e of result.errors) for (const k of ['file', 'code', 'value', 'cap']) assert.ok(k in e, k);
  return result;
}

test('NPCM2 Provides and committed body fixtures validate with canonical skin and actual height', async () => {
  const { validateBody } = await capability();
  const { JOINTS, SOCKET_DEFAULTS } = await capability();
  assert.deepEqual(JOINTS, [...NPC5_JOINTS]); assert.deepEqual(SOCKET_DEFAULTS, NPC5_SOCKETS);
  const { npc5TextureBytes } = await import('../../js/npc5/assets.js');
  const { NPC5_LIMITS } = await import('../../js/npc5/lod.js');
  assert.deepEqual(NPC5_LIMITS.heroes, [0, 1, 2, 4]);
  const checks = [['tools/npcm/build.mjs', /npcm-body\/1/], ['tools/npcm/validate.mjs', /export function validateBody\b/],
    ['tools/npcm/validate.mjs', /npc5Crown/], ['tools/npcm/export.py', /hero_t3/], ['tools/npcm/export.py', /tile128/],
    ['tests/npcm/fixtures/export/trial_f/manifest.json', /"crown":\s*1\.\d+/]];
  for (const [file, re] of checks) {
    assert.ok(fs.existsSync(path.join(root, file)), 'FEATURE NPCM2: missing ' + file);
    assert.match(fs.readFileSync(path.join(root, file), 'utf8'), re, file);
  }
  let total = 0;
  for (const id of ['trial_f', 'trial_m']) {
    const dir = path.join(root, 'tests/npcm/fixtures/export', id);
    assert.deepEqual(fs.readdirSync(dir).sort(), ['l1.glb', 'manifest.json']);
    for (const file of fs.readdirSync(dir)) { const n = fs.statSync(path.join(dir, file)).size; assert.ok(n <= 65536); total += n; }
    const result = validateBody(dir, { strict: false, lods: ['l1'] });
    assert.equal(result.ok, true, JSON.stringify(result.errors));
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json')));
    assert.deepEqual(manifest.joints, [...NPC5_JOINTS]);
    assert.equal(manifest.files.hero_t0, undefined, 'T0 has no hero');
    for (const [tier, key] of [[1, 'hero_lite'], [2, 'hero_t2'], [3, 'hero_t3']]) {
      let total = 0;
      for (const t of manifest.files[key].textures) {
        const mips = []; let width = t.w, height = t.h;
        for (;;) { mips.push({ width, height, bytes: width * height * 4 }); if (width === 1 && height === 1) break; width = Math.max(1, width >> 1); height = Math.max(1, height >> 1); }
        const n = npc5TextureBytes({ width: t.w, height: t.h, format: t.format, mips });
        assert.equal(t.gpuBytes, n); total += n;
      }
      assert.ok(NPC5_LIMITS.heroes[tier] * total <= NPC5_LIMITS.heroBytes[tier]);
    }
  }
  assert.ok(total <= 262144);
});

test('control baseline has a valid skin, sockets and measured height', async () => {
  const { validateBody } = await capability();
  const result = validateBody(finish(fixture()), { strict: false, lods: ['l1'] });
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  const bad = finish(fixture());
  bad.manifest.sockets = bad.manifest.sockets.map(s => Object.fromEntries(s.map((v, i) => [i, v])));
  const malformed = validateBody(bad, { strict: false, lods: ['l1'] });
  assert.equal(malformed.ok, false); assert.ok(malformed.errors.some(e => e.code === 'SOCKETS'));
});
test('red: L1 over 1500 triangles', () => validateControl(f => {
  f.p.indices = f.b.add(Array.from({ length: 1501 }, () => [0, 1, 2]).flat(), 'SCALAR', 5123);
}, 'TRI_CAP'));
test('NPCM8F: byte-cap fixtures reject oversized hero_t2 and L1 without changing limits', async () => {
  const { CAPS, validateBody, encodeGLB, inspectGLB } = await capability();
  const caps = JSON.parse(fs.readFileSync(path.join(root, 'tests/npcm/fixtures/export/caps.json')));
  assert.deepEqual(Object.fromEntries(Object.entries(CAPS).map(([k, v]) => [k, v.bytes])), caps);
  for (const key of ['hero_t2', 'l1']) {
    const body = finish(fixture(), key), file = key + '.glb', model = inspectGLB(body.files.get(file));
    const bytes = encodeGLB(model.json, Buffer.concat([model.bin, Buffer.alloc(caps[key])]));
    body.files.set(file, bytes); Object.assign(body.manifest.files[key], { bytes: bytes.length, sha256: sha(bytes) });
    const result = validateBody(body, { strict: false, lods: [key] });
    assert.ok(result.errors.some(e => e.code === 'BYTE_CAP' && e.cap === caps[key] && e.value === bytes.length), JSON.stringify(result.errors));
  }
});
test('red: weight sum 0.9', () => validateControl(f => {
  f.p.attributes.WEIGHTS_0 = f.b.add(Array.from({ length: 4 }, () => [.9, 0, 0, 0]).flat(), 'VEC4');
}, 'WEIGHT_SUM'));
test('red: five positive influences across both glTF sets', () => validateControl(f => {
  f.p.attributes.WEIGHTS_0 = f.b.add(Array.from({ length: 4 }, () => [.2, .2, .2, .2]).flat(), 'VEC4');
  f.p.attributes.JOINTS_0 = f.b.add(Array.from({ length: 4 }, () => [0, 1, 2, 3]).flat(), 'VEC4', 5121);
  f.p.attributes.WEIGHTS_1 = f.b.add(Array.from({ length: 4 }, () => [.2, 0, 0, 0]).flat(), 'VEC4');
  f.p.attributes.JOINTS_1 = f.b.add(Array.from({ length: 4 }, () => [4, 0, 0, 0]).flat(), 'VEC4', 5121);
}, 'INFLUENCES'));
test('red: a 25th joint', () => validateControl(f => {
  f.g.nodes.push({ name: 'extra' }); f.g.skins[0].joints.push(25);
}, 'JOINTS'));
test('red: socket 20 cm outside bind-pose AABB', () => validateControl(f => {
  f.manifest.sockets[0][2] = [.5, .8, 0];
}, 'SOCKET_BOUNDS'));
test('red: missing crown reproduces the 1.52 F -> about 1.42 m runtime trap', async () => {
  const r = await validateControl(f => {
    delete f.p.extras.npc5Crown; f.manifest.heightM = 1.52; f.manifest.crown = 1.52;
    f.p.attributes.POSITION = f.b.add([-.3, 0, -.2, .3, 0, -.2, .3, 1.52, .2, -.3, 1.52, .2], 'VEC3');
  }, 'CROWN_MISSING');
  const e = r.errors.find(e => e.code === 'HEIGHT'); assert.ok(e); assert.ok(Math.abs(e.value - 1.417423) < .001, JSON.stringify(e));
});
test('red: hero_t3 normal texture makes four heroes exceed 24 MiB', async () => {
  const { validateBody } = await capability(), f = fixture();
  function png(w, h) {
    const chunk = (name, data) => { const b = Buffer.alloc(data.length + 12); b.writeUInt32BE(data.length); b.write(name, 4); b.set(data, 8); b.writeUInt32BE(crc32(b.subarray(4, -4)), b.length - 4); return b; };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.alloc((w * 4 + 1) * h))), chunk('IEND', Buffer.alloc(0))]);
  }
  f.g.images = []; f.g.textures = [];
  for (const [i, size] of [1024, 512].entries()) {
    const p = png(size, size), view = f.g.bufferViews.length;
    f.b.add([...p], 'SCALAR', 5121); f.g.images.push({ bufferView: view, mimeType: 'image/png' }); f.g.textures.push({ source: i });
  }
  f.g.materials[0].pbrMetallicRoughness.baseColorTexture = { index: 0 }; f.g.materials[0].normalTexture = { index: 1 };
  const body = finish(f, 'hero_t3'), r = validateBody(body, { strict: false, lods: ['hero_t3'] });
  assert.equal(r.ok, false); assert.ok(r.errors.some(e => e.code === 'TIER_GPU' && e.value > 24 * 1048576), JSON.stringify(r.errors));
});
test('red: sha mismatch', async () => {
  const { validateBody } = await capability(), body = finish(fixture()); body.manifest.files.l1.sha256 = '0'.repeat(64);
  const r = validateBody(body, { strict: false, lods: ['l1'] }); assert.ok(r.errors.some(e => e.code === 'SHA256'));
});
test('strict mode refuses a partial fixture manifest', async () => {
  const { validateBody } = await capability(), r = validateBody(finish(fixture()), { strict: true });
  assert.equal(r.ok, false); assert.ok(r.errors.some(e => e.code === 'FILE_MISSING'));
});

test('runtime createNpc5Rig uses primitive crown exactly as the validator predicts', async () => {
  await capability();
  for (const [sex, crown, height] of [['F', 1.52, 1.52], ['M', 1.72, 1.72]]) {
    const scene = new THREE.Group(), bones = NPC5_JOINTS.map(name => { const b = new THREE.Bone(); b.name = name; scene.add(b); return b; });
    const geometry = new THREE.BufferGeometry(); geometry.userData.npc5Crown = crown;
    const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshBasicMaterial()); scene.add(mesh); scene.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
    const rig = createNpc5Rig({ source: { scene, animations: [] }, root: new THREE.Group(), look: { sex, heightM: height }, holdFactory: () => ({ before() {}, apply() {} }) });
    assert.equal(rig.info().scale, 1); rig.dispose(); mesh.skeleton.dispose(); mesh.material.dispose(); geometry.dispose();
  }
});

test('real L1 GLTFLoader skin and createNpc5Rig agree with the offline height calculation', async () => {
  const { validateBody } = await capability();
  const { GLTFLoader } = await import('../../lib/jsm/loaders/GLTFLoader.js');
  const { MeshoptDecoder } = await import('../../lib/jsm/libs/meshopt_decoder.module.js');
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  for (const id of ['trial_f', 'trial_m']) {
    const dir = path.join(root, 'tests/npcm/fixtures/export', id);
    assert.ok(fs.existsSync(path.join(dir, 'manifest.json')), 'FEATURE NPCM2: real L1 fixture missing');
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'))), bytes = fs.readFileSync(path.join(dir, 'l1.glb'));
    const source = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
    source.scene.updateMatrixWorld(true); let mesh; source.scene.traverse(o => { if (o.isSkinnedMesh) mesh = o; });
    assert.ok(mesh); mesh.skeleton.update();
    assert.ok(Number.isFinite(mesh.geometry.userData.npc5Crown), 'GLTFLoader must copy primitive extras into geometry.userData');
    const indices = new Set(mesh.geometry.index.array), p = new THREE.Vector3(); let top = -Infinity;
    for (const i of indices) { mesh.getVertexPosition(i, p); p.applyMatrix4(mesh.matrixWorld); top = Math.max(top, p.y); }
    const offline = validateBody(dir, { strict: false, lods: ['l1'] }); assert.equal(offline.ok, true, JSON.stringify(offline.errors));
    assert.ok(Math.abs(top - offline.metrics.l1.aabb.max[1]) < 1e-5);
    const rig = createNpc5Rig({ source, root: new THREE.Group(), look: { sex: manifest.sex, heightM: manifest.heightM }, holdFactory: () => ({ before() {}, apply() {} }) });
    assert.ok(Math.abs(top * rig.info().scale - manifest.heightM) <= .01);
    assert.ok(Math.abs(top * rig.info().scale - offline.metrics.l1.heightM) < 1e-5);
    rig.dispose(); mesh.skeleton.dispose(); mesh.geometry.dispose(); for (const m of [mesh.material].flat()) m.dispose();
  }
});
