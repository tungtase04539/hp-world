import '../net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import * as THREE from '../../lib/three.module.js';
const { GLTFLoader } = await import('../../lib/jsm/loaders/GLTFLoader.js');
import { MeshoptDecoder } from '../../lib/jsm/libs/meshopt_decoder.module.js';
import { inspectGLB, encodeGLB, bindReceipt } from '../../tools/npcm/validate.mjs';
const { createNpcmRenderer } = await import('../../js/npcm/renderer.js');
const { createNpcmRegistry } = await import('../../js/npcm/registry.js');
const { NPCM_CANONICAL, restFromSkeleton } = await import('../../js/npcm/retarget.js');

const root = new URL('../../', import.meta.url);
const sha = b => createHash('sha256').update(b).digest('hex');
const read = async p => JSON.parse(await fs.readFile(new URL(p, root), 'utf8'));
const tokens = await read('content/v2/look_kit.json');
const shippedBodies = await read('content/v2/npcm/bodies.json');
let module;
async function feature() {
  assert.ok(await fs.stat(new URL('js/npcm/variants.js', root)).then(() => true, () => false),
    'FEATURE NPCM5: mounting, helmet swap, rain, tint and extras behavior must be published');
  return module ??= import('../../js/npcm/variants.js');
}
const policy = (id, rain = 'U:c-cream') => ({ schema: 'npcm-variants/1', rain: { [id]: rain }, headwear: [], props: [], extras: [], albedoCorrections: {} });
const descriptor = (id = 'hat', extra = {}) => ({ id, kind: 'headwear', socket: 'S_HEAD_TOP', file: null, hideWhenRiding: true, ...extra });
const partBytes = Buffer.from('verified rigid fixture');
const partFile = { path: 'fixture/hat.glb', bytes: partBytes.length, sha256: sha(partBytes) };
function partLoader({ bad = false, delayed = false } = {}) {
  let parses = 0, resolve;
  const gate = delayed ? new Promise(r => { resolve = r; }) : Promise.resolve();
  const load = async () => { await gate; return bad ? Buffer.from(partBytes.map((v, i) => i ? v : v ^ 1)) : partBytes; };
  load.parse = async () => { parses++; const group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.BoxGeometry(.12, .04, .12), new THREE.MeshStandardMaterial())); return { scene: group }; };
  return { load, get parses() { return parses; }, finish() { resolve?.(); } };
}
async function setup({ id = 'x_trial_f', named = false, rain = 'U:c-cream', config, loadPart, tier = 3, realHold = true } = {}) {
  const M = await feature();
  const bytes = await fs.readFile(new URL('tests/npcm/fixtures/export/trial_f/l1.glb', root));
  const manifest = await read('tests/npcm/fixtures/export/trial_f/manifest.json');
  await MeshoptDecoder.ready;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const parse = b => loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '');
  const source = await parse(bytes); let sourceMesh; source.scene.traverse(m => { if (m.isSkinnedMesh) sourceMesh = m; });
  // Real trial walk is reused, including the real bone rotations and bob.
  const walkBytes = await fs.readFile(new URL('tests/npcm/fixtures/clip_npcf_walk.glb', root));
  const walk = await parse(walkBytes);
  let donor; walk.scene.traverse(m => { if (m.isSkinnedMesh) donor = m; });
  const walkClip = walk.animations.find(c => /walk/i.test(c.name)) ?? walk.animations[0];
  assert.ok(walkClip, 'existing real walk fixture must have an animation');
  const clips = NPCM_CANONICAL.map(name => { const c = walkClip.clone(); c.name = name; return c; });
  const file = { path: 'trial/l1.glb', bytes: bytes.length, sha256: sha(bytes), tris: manifest.files.l1.tris, textures: [] };
  const tileBytes = Buffer.from('tile');
  const tile = { path: 'trial/tile.jpg', bytes: tileBytes.length, sha256: sha(tileBytes), textures: [{ w: 2, h: 2, gpuBytes: 20 }] };
  const row = { id, canonicalId: null, named, sex: 'F', age: 24, band: 'Y', heightM: manifest.heightM,
    crown: manifest.crown, clipClass: 'f_y', rigSha256: manifest.sourceSha256, status: 'ready',
    sockets: manifest.sockets, files: Object.fromEntries(['hero_t3', 'hero_t2', 'hero_lite', 'l0', 'l1'].map(l => [l, file])), restWorld: manifest.restWorld, tint: manifest.tint };
  row.files.tile128 = tile; row.files.tile256 = tile;
  const bodies = { schema: 'npcm-bodies/1', bodies: [row] };
  const variants = config ?? policy(id, rain);
  const ext = M.createNpcmVariants({ tier, bodies, variants, kitTokens: tokens, loadPart });
  const registry = createNpcmRegistry({ tier, bodies, resolveURL: p => p,
    fetch: async p => new Response(p.endsWith('.jpg') ? tileBytes : bytes),
    parse: async (b, ctx) => ctx.kind === 'texture' ? new THREE.Texture() : parse(b),
    packs: { f_y: { clips, donor: { rest: restFromSkeleton((donor ?? sourceMesh).skeleton) } } } });
  const contexts = [];
  const renderer = createNpcmRenderer({ registry, tier, scene: new THREE.Scene(), renderer: { info: { render: { calls: 0, triangles: 0 } } },
    ...(realHold ? {} : { holdFactory: () => ({ before() {}, apply() {} }) }),
    extensions: [ext, { attach: ctx => contexts.push(ctx) }] });
  const actor = renderer.bind('a', id, { distance: 40 });
  const ready = await actor.ready; assert.ok(!ready?.fallback, JSON.stringify(ready));
  const ctx = contexts.at(-1), mesh = ctx.meshes[0];
  return { M, ext, registry, renderer, actor, ctx, mesh, contexts, variants,
    async update(frame) { await renderer.update({ actors: { a: frame } }); await ext.ready(actor.root); },
    close() { renderer.dispose(); registry.dispose(); for (const g of [source, walk]) g.scene.traverse(m => { m.geometry?.dispose(); for (const mat of [m.material].flat()) mat?.dispose(); }); } };
}
function helmetVertexMetrics(f, original) {
  const helmet = f.actor.root.getObjectByName('traffic-helmet'), socket = helmet.parent;
  f.actor.root.updateMatrixWorld(true); f.ctx.rig.skeleton.update();
  const position = f.mesh.geometry.attributes.position, indices = f.mesh.geometry.attributes.skinIndex, weights = f.mesh.geometry.attributes.skinWeight;
  const head = f.mesh.skeleton.bones.indexOf(f.ctx.rig.byName.get('Head'));
  const p = new THREE.Vector3(), h = new THREE.Vector3(), inverse = socket.matrixWorld.clone().invert();
  let checked = 0, outside = 0, maxRadius = 0, changed = 0;
  const ray = new THREE.Raycaster(); helmet.scale.setScalar(1); helmet.updateMatrixWorld(true);
  for (let i = 0; i < position.count; i++) {
    let weight = 0; for (let c = 0; c < 4; c++) if (indices.getComponent(i, c) === head) weight += weights.getComponent(i, c);
    if (weight < .5) continue;
    p.fromBufferAttribute(position, i); f.mesh.applyBoneTransform(i, p); p.applyMatrix4(f.mesh.matrixWorld); h.copy(p).applyMatrix4(inverse);
    if (h.y < 0) continue;
    checked++; maxRadius = Math.max(maxRadius, h.length());
    assert.ok(h.length() <= 1.0001, 'every vertex above the rim is inside the ideal shell');
    const origin = socket.getWorldPosition(new THREE.Vector3()); const delta = p.clone().sub(origin); const distance = delta.length();
    ray.set(origin, delta.normalize());
    const old = helmet.material.side; helmet.material.side = THREE.DoubleSide;
    // HELMET1 §2/3: the source socket is layer-hidden for batching; test its same triangles directly.
    const hits = []; helmet.raycast(ray, hits); helmet.material.side = old;
    if (!hits.some(hit => hit.distance + 1e-5 >= distance)) outside++;
    if (original && [0, 1, 2].some(c => position.getComponent(i, c) !== original[i * 3 + c])) changed++;
  }
  return { checked, outside, maxRadius, changed };
}

test('FEATURE NPCM5: every Provides expression and inert extension contract', async () => {
  const M = await feature(); const provides = [
    ['js/npcm/variants.js', 'export function createNpcmVariants\\b'], ['js/npcm/variants.js', 'export function validateExtras\\b'],
    ['js/npcm/variants.js', 'export function npcmTint\\b'], ['js/npcm/variants.js', 'attachHelmet'],
    ['content/v2/npcm/variants.json', '"schema": "npcm-variants/1"'], ['content/v2/npcm/variants.json', '"tour_hong"'],
    ['content/v2/npcm/variants.json', '"tour_nu"'], ['tools/npcm/extras.mjs', 'NPCM_EXTRA_DUP_IN_ZONE'],
  ];
  for (const [file, re] of provides) assert.match(await fs.readFile(new URL(file, root), 'utf8'), new RegExp(re, 'm'), file);
  const shipped = await read('content/v2/npcm/variants.json');
  for (const id of ['tour_hong', 'tour_nu']) {
    const correction = shipped.albedoCorrections[id];
    for (const key of ['inputSha256', 'outputSha256', 'maskSha256', 'conceptSha256']) assert.match(correction[key], /^[a-f0-9]{64}$/);
    assert.equal(correction.inputSha256, shippedBodies.bodies.find(b => b.id === id).rigSha256);
    assert.ok(Number.isFinite(correction.dE2000Before) && correction.dE2000After <= 3); assert.equal(correction.tokenHex, '#E3D3B4');
  }
  for (const id of ['flower_bunch', 'folder', 'helmet_hand', 'chart_roll', 'clipboard'])
    assert.equal(shipped.props.find(p => p.d4Id === id).socket, 'S_LH', id + ' uses the authored D4 left-hand socket');
  const ext = M.createNpcmVariants({ tier: 3, bodies: shippedBodies, variants: shipped, kitTokens: tokens });
  for (const name of ['attach', 'update', 'detach', 'dispose']) assert.equal(typeof ext[name], 'function'); ext.dispose(); ext.dispose();
});

test('real trial_f L1 through NPCM4: helmet swaps hat, encloses weighted hair and reversibly restores exact positions', async t => {
  const config = policy('x_trial_f'); config.headwear.push(descriptor('hat', { file: partFile }));
  const parts = partLoader(), f = await setup({ config, loadPart: parts.load });
  try {
    await f.ext.ready(f.actor.root); const hat = f.actor.root.getObjectByName('npcm-part-hat'); assert.ok(hat);
    const original = f.mesh.geometry, positions = Array.from(original.attributes.position.array);
    for (const vehicle of ['scooter', 'bicycle']) {
      await f.update({ riding: true, vehicle });
      const helmet = f.actor.root.getObjectByName('traffic-helmet'); assert.equal(helmet.parent.visible, true); assert.equal(hat.visible, false);
      const metrics = helmetVertexMetrics(f, positions); assert.ok(metrics.checked > 10); assert.equal(metrics.outside, 0); assert.ok(metrics.changed > 0); t.diagnostic(JSON.stringify(metrics));
      await f.update({ riding: false }); assert.equal(hat.visible, true); assert.equal(helmet.parent.visible, false);
      assert.equal(f.mesh.geometry, original); assert.deepEqual(Array.from(f.mesh.geometry.attributes.position.array), positions);
    }
    await f.update({ riding: true, vehicle: 'car' }); assert.equal(hat.visible, true);
    await f.update({ riding: true, vehicle: 'scooter' }); f.renderer.dispose();
    assert.equal(f.mesh.geometry, original); assert.deepEqual(Array.from(f.mesh.geometry.attributes.position.array), positions);
  } finally { f.close(); }
});

test('helmet lifecycle on hero/l0/l1, LOD replacements and shared bodies isolates each actor', async () => {
  const f = await setup(); try {
    for (const distance of [3, 10, 40]) {
      await f.update({ distance, riding: true }); await f.update({ riding: true });
      const ctx = f.contexts.at(-1); assert.ok(['hero', 'l0', 'l1'].includes(ctx.lod));
      assert.equal(f.actor.root.getObjectByName('traffic-helmet').parent.visible, true);
    }
    const second = f.renderer.bind('b', 'x_trial_f', { distance: 40 }); await second.ready;
    await f.renderer.update({ actors: { a: { riding: true }, b: { riding: false } } });
    const a = f.contexts.findLast(c => c.root === f.actor.root), b = f.contexts.findLast(c => c.root === second.root);
    assert.notEqual(a.meshes[0].geometry, b.meshes[0].geometry);
    f.renderer.release('a'); assert.equal(second.root.getObjectByName('traffic-helmet').parent.visible, false);
  } finally { f.close(); }
});

test('rain U/P umbrella on S_RH: eight panels, 1m diameter, upright and above the head throughout 1s real Walk', async t => {
  for (const rain of ['U:c-cream', 'P:c-sand']) {
    const f = await setup({ rain }); try {
      let minClearance = Infinity, maxHorizontal = 0, maxTilt = 0, holdFrames = 0;
      const originalUpdate = f.ctx.rig.update;
      f.ctx.rig.update = frame => { if (frame.hold?.right) { assert.equal(frame.dt, 0); holdFrames++; } return originalUpdate(frame); };
      for (let i = 0; i <= 30; i++) {
        await f.update({ raining: true, riding: false, sheltered: false, clip: 'Walk', dt: i ? 1 / 30 : 0 });
        const umbrella = f.actor.root.getObjectByName('npcm-umbrella'), canopy = umbrella?.getObjectByName('npcm-umbrella-canopy');
        assert.ok(umbrella?.visible); assert.equal(umbrella.parent, f.ctx.sockets.get('S_RH'));
        canopy.geometry.computeBoundingBox(); const bounds = canopy.geometry.boundingBox;
        assert.ok(Math.abs(bounds.max.x - bounds.min.x - 1) < 1e-6); assert.equal(canopy.geometry.userData.panels, 8);
        assert.equal(canopy.material.color.getHexString().toUpperCase(), (rain.startsWith('U') ? 'E3D3B4' : 'CDB892'));
        f.actor.root.updateMatrixWorld(true); f.ctx.rig.skeleton.update();
        f.mesh.computeBoundingBox();
        const top = new THREE.Box3().setFromObject(f.mesh).max.y, canopyBox = new THREE.Box3().setFromObject(canopy), centre = canopyBox.getCenter(new THREE.Vector3());
        const head = f.ctx.rig.byName.get('Head').getWorldPosition(new THREE.Vector3());
        minClearance = Math.min(minClearance, canopyBox.min.y - top);
        maxHorizontal = Math.max(maxHorizontal, Math.hypot(centre.x - head.x, centre.z - head.z));
        maxTilt = Math.max(maxTilt, new THREE.Vector3(0, 1, 0).applyQuaternion(umbrella.getWorldQuaternion(new THREE.Quaternion())).angleTo(new THREE.Vector3(0, 1, 0)));
      }
      assert.equal(holdFrames, 31);
      assert.ok(minClearance >= .12 - 1e-5, 'canopy clearance ' + minClearance); assert.ok(maxHorizontal <= .25, 'canopy horizontal drift ' + maxHorizontal); assert.ok(maxTilt < 1e-5);
      t.diagnostic(JSON.stringify({ rain, minClearance, maxHorizontal, maxTilt }));
      for (const frame of [{ riding: true }, { riding: false, sheltered: true }, { sheltered: false, raining: false }]) {
        await f.update(frame); assert.equal(f.actor.root.getObjectByName('npcm-umbrella').visible, false);
      }
    } finally { f.close(); }
  }
});

test('R rows never receive an umbrella; geometry per tier and canopy material per colour are shared', async () => {
  const r = await setup({ rain: 'R' }); try { await r.update({ raining: true }); assert.equal(r.actor.root.getObjectByName('npcm-umbrella'), undefined); } finally { r.close(); }
  const f = await setup(); try {
    const b = f.renderer.bind('b', 'x_trial_f', { distance: 40 }); await b.ready;
    await f.renderer.update({ raining: true });
    const aCanopy = f.actor.root.getObjectByName('npcm-umbrella-canopy'), bCanopy = b.root.getObjectByName('npcm-umbrella-canopy');
    assert.equal(aCanopy.geometry, bCanopy.geometry); assert.equal(aCanopy.material, bCanopy.material);
    const geometry = aCanopy.geometry; let disposals = 0; geometry.addEventListener('dispose', () => disposals++);
    f.renderer.release('a'); assert.equal(disposals, 0); f.renderer.dispose(); assert.equal(disposals, 1);
  } finally { f.close(); }
});

test('missing art skips with a reason; bytes/SHA are checked before rigid parse; late results cannot mount after detach', async () => {
  for (const mode of ['missing', 'hash', 'late']) {
    const parts = partLoader({ bad: mode === 'hash', delayed: mode === 'late' }); const config = policy('x_trial_f');
    config.headwear = [descriptor('hat', { file: mode === 'missing' ? null : partFile })];
    const f = await setup({ config, loadPart: parts.load }); try {
      if (mode === 'late') { f.renderer.release('a'); parts.finish(); }
      await f.ext.ready(f.actor.root);
      assert.equal(parts.parses, mode === 'late' ? 1 : 0); assert.equal(f.actor.root.getObjectByName('npcm-part-hat'), undefined);
      if (mode !== 'late') assert.match(f.ext.info(f.actor.root).skipped[0].reason, mode === 'missing' ? /PENDING/ : /HASH/);
    } finally { f.close(); }
  }
});

test('rain replaces either hand prop and restores visibility afterward', async () => {
  const config = policy('x_trial_f'); config.props = ['S_RH', 'S_LH'].map((socket, i) => descriptor('prop' + i, { kind: 'prop', socket, file: partFile, hideWhenRiding: false }));
  const f = await setup({ config, loadPart: partLoader().load }); try {
    await f.ext.ready(f.actor.root); const props = [0, 1].map(i => f.actor.root.getObjectByName('npcm-part-prop' + i)); assert.ok(props.every(p => p.visible));
    await f.update({ raining: true }); assert.ok(props.every(p => !p.visible));
    await f.update({ raining: false }); assert.ok(props.every(p => p.visible));
  } finally { f.close(); }
});

test('npcmTint has one shared program key and mask/region uniforms; untinted materials stay byte-for-byte untouched', async () => {
  const { npcmTint } = await feature(); const plain = new THREE.MeshStandardMaterial(), before = plain.onBeforeCompile, key = plain.customProgramCacheKey, version = plain.version;
  assert.equal(npcmTint(plain, null, {}), plain); assert.equal(plain.onBeforeCompile, before); assert.equal(plain.customProgramCacheKey, key); assert.equal(plain.version, version);
  const mask = { texture: new THREE.DataTexture(new Uint8Array([1, 2, 0, 0]), 2, 2, THREE.RedFormat), regions: [{ id: 'shirt', value: 1 }, { id: 'trousers', value: 2 }] };
  const a = npcmTint(new THREE.MeshStandardMaterial(), mask, { shirt: [1, .8, .7] }), uploaded = mask.texture.version;
  const b = npcmTint(new THREE.MeshStandardMaterial(), mask, { trousers: [.5, 1, 1] });
  assert.equal(mask.texture.version, uploaded, 'another wearer must not re-upload an immutable mask');
  npcmTint(a, mask, { shirt: [1, .8, .7] });
  assert.equal(mask.texture.version, uploaded, 'per-frame tint updates must not re-upload an immutable mask');
  assert.equal(a.customProgramCacheKey(), b.customProgramCacheKey());
  const shader = () => ({ uniforms: {}, vertexShader: '#include <common>\n#include <uv_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>' });
  const sa = shader(), sb = shader(); a.onBeforeCompile(sa); b.onBeforeCompile(sb);
  assert.equal(sa.vertexShader, sb.vertexShader); assert.equal(sa.fragmentShader, sb.fragmentShader);
  assert.equal(sa.uniforms.npcmTintMask.value, mask.texture); assert.match(sa.fragmentShader, /diffuseColor\.rgb/);
  assert.notDeepEqual(sa.uniforms.npcmTintMul.value, sb.uniforms.npcmTintMul.value);
  a.dispose(); b.dispose(); plain.dispose(); mask.texture.dispose();
});

test('validateExtras labelled controls: named identity, duplicate base in zone, height, tint token and correction pin are rejected', async t => {
  const { validateExtras } = await feature(); const green = await read('content/v2/npcm/variants.json');
  assert.deepEqual(validateExtras(green, shippedBodies, tokens).errors, []); assert.equal(green.extras.length, 4);
  for (const [label, code, mutate] of [
    ['named base', 'NPCM_EXTRA_NAMED_IDENTITY', v => { v.extras[0].base = 'guide'; }],
    ['duplicate base/zone', 'NPCM_EXTRA_DUP_IN_ZONE', v => { v.extras[1].base = v.extras[0].base; v.extras[1].zone = v.extras[0].zone; }],
    ['height outside range', 'NPCM_EXTRA_HEIGHT', v => { v.extras[0].heightScale = 1.061; }],
    ['unknown tint token', 'NPCM_EXTRA_TINT_TOKEN', v => { v.extras[0].tint = { shirt: 'c-unknown' }; }],
  ]) {
    const red = structuredClone(green); mutate(red); const result = validateExtras(red, shippedBodies, tokens);
    assert.equal(result.ok, false); assert.ok(result.errors.some(e => e.code === code), label); t.diagnostic('CONTROL ' + label + ' -> ' + code);
  }
  const pinned = structuredClone(shippedBodies); Object.assign(pinned.bodies.find(b => b.id === 'tour_hong'), { status: 'ready', sourceSha256: '0'.repeat(64) });
  assert.ok(validateExtras(green, pinned, tokens).errors.some(e => e.code === 'NPCM_CORRECTION_PIN'));
  const cli = spawnSync(process.execPath, ['--import', './tests/net/register.mjs', 'tools/npcm/extras.mjs', 'check', 'content/v2/npcm/variants.json', 'content/v2/npcm/bodies.json'], { cwd: root, timeout: 20000, encoding: 'utf8' });
  assert.equal(cli.status, 0, cli.stdout + cli.stderr);
});

test('extras use crown * heightScale, clone tinted materials at hero/l0 and leave named rows and l1 materials intact', async () => {
  const config = policy('x_trial_f'); config.extras = [{ id: 'helper', base: 'x_trial_f', zone: 'K1', heightScale: 1.04, tint: { shirt: 'c-cream' } }];
  const f = await setup({ config }); try {
    const look = f.ext.lookFor('helper'); assert.equal(look.heightM, f.ctx.row.crown * 1.04);
    const original = f.mesh.material; await f.update({ extra: 'helper' }); assert.equal(f.mesh.material, original);
    assert.equal(f.ext.info(f.actor.root).look.heightM, look.heightM);
    const mask = { texture: new THREE.DataTexture(new Uint8Array([1]), 1, 1, THREE.RedFormat), regions: [{ id: 'shirt', value: 1 }] };
    await f.update({ distance: 3, extra: 'helper', tintMask: mask }); await f.update({ extra: 'helper', tintMask: mask });
    const current = f.contexts.at(-1); assert.notEqual(current.meshes[0].material, original); assert.ok(current.meshes[0].material.userData.npcmTint);
    mask.texture.dispose();
  } finally { f.close(); }
  const namedConfig = policy('guide'); namedConfig.extras = config.extras;
  const n = await setup({ id: 'guide', named: true, config: namedConfig }); try {
    const scale = n.ctx.rig.clone.scale.clone(); await n.update({ extra: 'helper' }); assert.deepEqual(n.ctx.rig.clone.scale, scale);
  } finally { n.close(); }
});

test('wearGift waits for WORK, mounts rigid hats in the gift colour, hides when riding, and refuses baked scarf/other gifts', async () => {
  const config = policy('x_trial_f'); config.headwear = [descriptor('hat', { file: partFile })];
  const f = await setup({ config, loadPart: partLoader().load }); try {
    await f.update({ stateKey: 'COMMUTE' }); const gift = { type: 'hat', descriptor: 'hat', color: 'c-sand' };
    assert.deepEqual(f.M.wearGift(f.actor.root, gift), { applied: false, reason: 'NPCM_WEARGIFT_WORK_ONLY' });
    await f.update({ stateKey: 'WORK' }); assert.equal((await f.M.wearGift(f.actor.root, gift)).applied, true); await f.ext.ready(f.actor.root);
    const hat = f.actor.root.getObjectByName('npcm-gift-hat'); assert.ok(hat); assert.equal(hat.parent, f.ctx.sockets.get('S_HEAD_TOP'));
    assert.equal(hat.children[0].material.color.getHexString(), 'cdb892'); await f.update({ riding: true }); assert.equal(hat.visible, false);
    for (const type of ['scarf', 'other']) assert.deepEqual(f.M.wearGift(f.actor.root, { type }), { applied: false, reason: 'NPCM_WEARGIFT_BAKED' });
  } finally { f.close(); }
});

test('image splice preserves every unrelated JSON token/BIN byte, image alignment, joints and bindReceipt (synthetic)', async () => {
  await feature(); assert.ok(await fs.stat(new URL('tools/npcm/albedo.mjs', root)).then(() => true, () => false), 'FEATURE NPCM5: lossless image-only GLB splice');
  const { spliceAlbedo } = await import('../../tools/npcm/albedo.mjs');
  const fixture = await fs.readFile(new URL('tests/npcm/fixtures/export/trial_f/l1.glb', root)), model = inspectGLB(fixture);
  const g = structuredClone(model.json), data = Buffer.concat([model.bin, Buffer.from([9, 8, 7, 6])]);
  g.images = [{ name: 'synthetic base', bufferView: g.bufferViews.length, mimeType: 'image/jpeg' }];
  g.bufferViews.push({ buffer: 0, byteOffset: model.bin.length, byteLength: 4 });
  g.textures = [{ source: 0 }]; g.materials[0].pbrMetallicRoughness.baseColorTexture = { index: 0 };
  const input = encodeGLB(g, data), png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==', 'base64');
  const result = spliceAlbedo(input, png), output = inspectGLB(result), before = inspectGLB(input);
  assert.deepEqual(bindReceipt(output), bindReceipt(before)); assert.deepEqual(output.json.skins, before.json.skins); assert.deepEqual(output.json.nodes, before.json.nodes);
  assert.deepEqual(output.bin.subarray(0, before.bin.length), before.bin);
  const image = output.json.images[0], view = output.json.bufferViews[image.bufferView]; assert.equal(view.byteOffset % 4, 0); assert.equal(image.mimeType, 'image/png');
  assert.deepEqual(Buffer.from(output.view(image.bufferView)), png);
  const expected = structuredClone(before.json); expected.images[0].bufferView = image.bufferView; expected.images[0].mimeType = 'image/png';
  expected.bufferViews.push(view); expected.buffers[0].byteLength = output.json.buffers[0].byteLength;
  assert.deepEqual(output.json, expected);
  // Exact original JSON spelling/order survives; only the allowed numeric/image tokens and append differ.
  const jsonLength = input.readUInt32LE(12), raw = input.subarray(20, 20 + jsonLength).toString().trimEnd();
  const decorated = raw.replace('"asset":', '"asset" : ').replace('"version":"2.0"', '"version" : "2.0"');
  const rawBytes = Buffer.from(decorated), padded = Buffer.concat([rawBytes, Buffer.alloc((-rawBytes.length) & 3, 32)]);
  const custom = Buffer.concat([input.subarray(0, 12), Buffer.alloc(8), padded, input.subarray(20 + jsonLength)]);
  custom.writeUInt32LE(custom.length, 8); custom.writeUInt32LE(padded.length, 12); custom.writeUInt32LE(0x4e4f534a, 16);
  const customOut = spliceAlbedo(custom, png), rawOut = customOut.subarray(20, 20 + customOut.readUInt32LE(12)).toString();
  assert.ok(rawOut.includes('"asset" : ')); assert.ok(rawOut.includes('"version" : "2.0"'));
});

test('CPU offline controls: UV orientation/islands, skin subtraction, R8, concept paper/2000px, CIEDE2000 and exact protected texels', async t => {
  await feature();
  const blender = process.env.BLENDER_PATH ?? 'blender';
  if (spawnSync(blender, ['--version'], { timeout: 30000 }).status !== 0) return t.skip('Blender không chạy được (đặt BLENDER_PATH)');
  const child = spawnSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1',
    '--python', 'tests/npcm/fixtures/variants/offline_checks.py'], { cwd: root, timeout: 120000, encoding: 'utf8', maxBuffer: 1024 * 1024 });
  assert.equal(child.status, 0, child.stdout + child.stderr); assert.match(child.stdout, /NPCM_OFFLINE_CONTROLS/);
  t.diagnostic(child.stdout.split('\n').find(line => line.startsWith('NPCM_OFFLINE_CONTROLS')));
});

test('frame state, gift and extra survive LOD changes; explicit extra removal restores scale/material and gift fails closed', async () => {
  const config = policy('x_trial_f'); config.headwear = [descriptor('hat', { file: partFile })];
  config.extras = [{ id: 'helper', base: 'x_trial_f', zone: 'K1', heightScale: 1.04, tint: { shirt: 'c-cream' } }];
  const f = await setup({ config, loadPart: partLoader().load }); try {
    await f.update({ state: 'COMMUTE' }); assert.equal(f.M.wearGift(f.actor.root, { type: 'hat', descriptor: 'hat', color: 'c-cream' }).applied, false);
    await f.update({ state: 'WORK', extra: 'helper', riding: true });
    assert.equal((await f.M.wearGift(f.actor.root, { type: 'hat', descriptor: 'hat', color: 'c-sand' })).applied, true);
    const scale = f.ctx.rig.clone.scale.clone();
    for (const distance of [3, 10, 40]) {
      await f.update({ distance }); assert.equal(f.actor.root.getObjectByName('traffic-helmet').parent.visible, true);
      assert.deepEqual(f.contexts.at(-1).rig.clone.scale, scale);
      const hat = f.actor.root.getObjectByName('npcm-gift-hat'); assert.ok(hat); assert.equal(hat.visible, false);
    }
    await f.update({ riding: false, clip: 'Idle', dt: 0 });
    const mesh = f.contexts.at(-1).meshes[0]; mesh.computeBoundingBox();
    const box = mesh.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    assert.ok(Math.abs(box.max.y - box.min.y - f.ctx.row.crown * 1.04) < .01, 'actual extra height ' + (box.max.y - box.min.y));
    await f.update({ extra: null }); assert.equal(f.ext.info(f.actor.root).look, null);
  } finally { f.close(); }
  const bad = await setup({ config, loadPart: partLoader({ bad: true }).load }); try {
    await bad.update({ stateKey: 'WORK' });
    const result = await bad.M.wearGift(bad.actor.root, { type: 'hat', descriptor: 'hat', color: 'c-cream' });
    assert.equal(result.applied, false); assert.match(result.reason, /UNAVAILABLE/);
  } finally { bad.close(); }
});

test('each TIER encloses the baked head above the rim with its real detailed/simple shell and restores on release', async t => {
  for (const tier of [0, 1, 2, 3]) {
    const f = await setup({ tier }); try {
      const original = f.mesh.geometry, positions = Array.from(original.attributes.position.array);
      await f.update({ riding: true }); const metrics = helmetVertexMetrics(f, positions);
      assert.ok(metrics.checked > 100); assert.equal(metrics.outside, 0);
      f.renderer.release('a'); assert.equal(f.mesh.geometry, original); assert.deepEqual(Array.from(original.attributes.position.array), positions);
      t.diagnostic(JSON.stringify({ tier, ...metrics }));
    } finally { f.close(); }
  }
});
