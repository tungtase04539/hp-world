import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { collectGlbUrls } from '../../tools/asset_urls.mjs';
import { gitHas } from '../helpers/env_gate.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const json = p => JSON.parse(read(p));
const hash = b => createHash('sha256').update(b).digest('hex');
async function feature() {
  assert.ok(fs.existsSync(path.join(root, 'tools/npcm/ingest.mjs')), 'FEATURE NPCM8: ingest tool is required');
  return import('../../tools/npcm/ingest.mjs');
}

test('NPCM8F: every body carries decoded dark-island measurements and fixed bleed limits', async () => {
  const { validateBaseDownscale } = await feature();
  const assets = json('content/v2/npcm/assets.json');
  assert.equal(Object.keys(assets.bodies).length, 12);
  for (const body of Object.values(assets.bodies)) assert.equal(validateBaseDownscale(body.baseDownscale), true);
});

test('NPCM8F: bleed receipt fixture refuses missing data, bright contamination and weakened thresholds', async () => {
  const { validateBaseDownscale } = await feature();
  const receipt = json('tests/npcm/fixtures/ingest/bleed.json');
  assert.equal(validateBaseDownscale(receipt), true);
  for (const mutate of [r => r.lods.hero_t3.maxLuminanceOutlier = .4, r => r.lods.hero_t2.p999Delta = .2,
    r => r.lods.hero_lite.darkPixels = 0, r => delete r.lods.hero_t3, r => r.limits.p999Delta = 1,
    r => r.lods.hero_t2.maxLuminanceOutlier = NaN, r => r.lods.hero_t3.decodedJpeg = false]) {
    const bad = structuredClone(receipt); mutate(bad);
    assert.throws(() => validateBaseDownscale(bad), /BASE_BLEED|base downscale/);
  }
});

test('FEATURE NPCM8: scanner sees every body, page and class-pack GLB', async () => {
  const { collectNpcmFiles } = await feature();
  assert.ok(/export const NPCM_FILES = Object\.freeze\(\['assets\/npcm\//.test(read('js/assets.js')), 'FEATURE NPCM8: scanner-visible NPCM_FILES is required');
  const bodies = json('content/v2/npcm/bodies.json'), assets = json('content/v2/npcm/assets.json');
  const listed = collectGlbUrls(read).filter(p => p.startsWith('assets/npcm/'));
  const expected = collectNpcmFiles(bodies, assets).filter(d => d.path.endsWith('.glb')).map(d => d.path).sort();
  assert.deepEqual(listed, expected);
  assert.equal(listed.filter(p => /\/hero_t3\.glb$/.test(p)).length, 12);
  assert.equal(listed.filter(p => /\/clips\//.test(p)).length, 4);
});

test('FEATURE NPCM8: real content has 12 ready D4 bindings, two cream receipts and bounded T0-T3 plans', async () => {
  const { validateRoster } = await feature();
  assert.ok(fs.existsSync(path.join(root, 'content/v2/npcm/assets.json')), 'FEATURE NPCM8: accepted 12-body assets manifest is required');
  const input = {
    bodies: json('content/v2/npcm/bodies.json'), assets: json('content/v2/npcm/assets.json'),
    expected: json('tests/npcm/fixtures/ingest/roster.json'), variants: json('content/v2/npcm/variants.json'),
    bindings: json('content/v2/npc5/source_contract.json').bindings, looks: json('content/v2/npc_looks.json').npcs,
  };
  const result = validateRoster(input);
  assert.equal(result.ready, 12);
  assert.equal(result.tiers.length, 4);
  for (const t of result.tiers) { assert.equal(t.first.ok, true); assert.equal(t.resident.ok, true); }
  assert.deepEqual(result.startZone, ['coba', 'guide', 'thao_hoa', 'tour_minh', 'tour_nu']);
  for (const [name, mutate, error] of [
    ['height', x => x.bodies.bodies[0].heightM += .02, /height|binding/i],
    ['class', x => x.bodies.bodies[0].clipClass = 'm_e', /class/i],
    ['pending', x => x.bodies.bodies[0].status = 'pending-export', /ready/i],
    ['identity', x => x.bodies.bodies[0].canonicalId = 'npc.n99_unknown', /binding|identity/i],
    ['correction', x => delete x.assets.bodies.tour_nu.albedoCorrection, /correction/i],
    ['third correction', x => x.assets.bodies.guide.albedoCorrection = x.assets.bodies.tour_nu.albedoCorrection, /correction/i],
    ['payload', x => x.assets.payload[0].first.bytes++, /payload/i],
    ['resident', x => x.assets.resident[3].bytes++, /resident/i],
  ]) {
    const bad = structuredClone(input); mutate(bad);
    assert.throws(() => validateRoster(bad), error, name);
  }
});

test('FEATURE NPCM8: source gate rejects pin drift, missing normals and fifth or unnormalized influences', async () => {
  const { gateInputs } = await feature();
  const { encodeGLB, JOINTS } = await import('../../tools/npcm/validate.mjs');
  const dir = fs.mkdtempSync(path.join(root, 'tests/npcm/fixtures/ingest/.scratch-'));
  try {
    function fixture({ normal = true, fifth = false, normalized = true } = {}) {
      const chunks = [], bufferViews = [], accessors = []; let length = 0;
      const view = data => { const bytes = Buffer.from(data.buffer ?? data, data.byteOffset ?? 0, data.byteLength); const id = bufferViews.length;
        const pad = (-length) & 3; chunks.push(Buffer.alloc(pad), bytes); length += pad;
        bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length }); length += bytes.length; return id; };
      const accessor = (array, type, componentType, count) => { const id = accessors.length; accessors.push({ bufferView: view(array), type, componentType, count }); return id; };
      const weights = new Float32Array([normalized ? 1 : .5,0,0,0, 1,0,0,0, 1,0,0,0]);
      if (fifth) weights.set([.2,.2,.2,.2],0);
      const attributes = { POSITION: accessor(new Float32Array([0,0,0, 1,0,0, 0,1,0]), 'VEC3', 5126, 3),
        WEIGHTS_0: accessor(weights, 'VEC4', 5126, 3), JOINTS_0: accessor(new Uint16Array(12), 'VEC4', 5123, 3) };
      if (fifth) { attributes.WEIGHTS_1 = accessor(new Float32Array([.2,0,0,0, 0,0,0,0, 0,0,0,0]), 'VEC4', 5126, 3); attributes.JOINTS_1 = accessor(new Uint16Array(12), 'VEC4', 5123, 3); }
      const ibm = new Float32Array(24*16);for(let i=0;i<24;i++)for(const j of [0,5,10,15])ibm[i*16+j]=1;
      const inverseBindMatrices = accessor(ibm,'MAT4',5126,24), imageView = view(Buffer.from('test image'));
      return encodeGLB({ asset: { version: '2.0' }, buffers: [{ byteLength: length }], bufferViews, accessors,
        nodes: [...JOINTS.map(name => ({ name })), { mesh: 0, skin: 0 }], skins: [{ joints: JOINTS.map((_,i)=>i), inverseBindMatrices }],
        meshes: [{ primitives: [{ attributes, material: 0 }] }], materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } }, ...(normal ? { normalTexture: { index: 1 } } : {}) }],
        textures: [{ source: 0 }, { source: 0 }], images: [{ bufferView: imageView, mimeType: 'image/png' }] }, Buffer.concat(chunks));
    }
    const bodies = { bodies: Array.from({length:12},(_,i)=>({id:'fixture_'+i,named:true})) };
    const writeInputs = bytes => {
      const expected = {};
      for (const b of bodies.bodies) { fs.writeFileSync(path.join(dir,b.id+'_rigged.glb'),bytes); b.rigSha256=hash(bytes); expected[b.id]={sha256:hash(bytes),bytes:bytes.length}; }
      return { expected, bodies, glb: dir };
    };
    assert.equal(gateInputs(writeInputs(fixture())).length,12);
    const pin = writeInputs(fixture());pin.bodies.bodies[0].rigSha256='0'.repeat(64);
    assert.throws(()=>gateInputs(pin),/NPCM4 source SHA/);
    assert.throws(()=>gateInputs(writeInputs(fixture({normal:false}))),/base \+ normal/);
    assert.throws(()=>gateInputs(writeInputs(fixture({fifth:true}))),/four normalized weights/);
    assert.throws(()=>gateInputs(writeInputs(fixture({normalized:false}))),/four normalized weights/);
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});

test('FEATURE NPCM8: hermetic storage Git fixture rejects missing twins, corrupt descriptors, extras and drift', async () => {
  const { validateStorage, storageFiles } = await feature();
  const dir = fs.mkdtempSync(path.join(root, 'tests/npcm/fixtures/ingest/.scratch-'));
  const git = (...args) => execFileSync('git', ['-C', dir, ...args], {
    encoding: 'utf8', timeout: 15000, stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_AUTHOR_NAME: 'npcm8', GIT_AUTHOR_EMAIL: 'npcm8@localhost', GIT_COMMITTER_NAME: 'npcm8', GIT_COMMITTER_EMAIL: 'npcm8@localhost',
      GIT_AUTHOR_DATE: '2026-11-12T12:00:00+07:00', GIT_COMMITTER_DATE: '2026-11-12T12:00:00+07:00' },
  }).trim();
  const put = (p, bytes) => { const dest = path.join(dir, p); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, bytes); };
  try {
    git('init', '--quiet');
    put('assets/old.glb', 'old full'); put('assets_lite/old.glb', 'old lite'); git('add', '.'); git('commit', '-qm', 'Gốc');
    const currentPin = git('rev-parse', 'HEAD');
    assert.equal(gitHas(currentPin, dir), true, 'the hermetic fixture owns its base Git input');
    const data = new Map([
      ['assets/npcm/guide/hero_t3.glb', 'full hero'], ['assets/npcm/guide/hero_t2.glb', 'medium hero'],
      ['assets/npcm/guide/hero_lite.glb', 'lite hero'], ['assets/npcm/guide/l1.glb', 'mesh'],
      ['assets/npcm/guide/tile128.jpg', 'tile'], ['assets/npcm/clips/f_y.glb', 'animation'],
      ['assets/npcm/impostor_t0.glb', 'impostor'],
    ]);
    const full = [...data].map(([p, b]) => ({ path: p, bytes: Buffer.byteLength(b), sha256: hash(b) }));
    const files = storageFiles(full);
    for (const f of files) put(f.path, data.get(f.source));
    git('add', '.'); git('commit', '-qm', 'Thêm NPC'); const commit = git('rev-parse', 'HEAD');
    assert.equal(gitHas(commit + ':assets/npcm/guide/hero_lite.glb', dir), true, 'the fixture owns its pinned asset input');
    const input = { repo: dir, currentPin, commit, files };
    assert.equal(validateStorage(input).ok, true);
    assert.equal(git('rev-parse', `${commit}:assets_lite/npcm/guide/hero_t3.glb`), git('rev-parse', `${commit}:assets/npcm/guide/hero_lite.glb`));
    for (const suffix of ['guide/l1.glb', 'guide/tile128.jpg']) {
      const twin = 'assets_lite/npcm/' + suffix;
      git('rm', '--quiet', twin); git('commit', '-qm', 'Thiếu bản nhẹ');
      assert.throws(() => validateStorage({ ...input, commit: git('rev-parse', 'HEAD') }), /missing|twin/i);
      git('reset', '--hard', commit);
    }
    for (const key of ['bytes', 'sha256']) {
      const wrong = structuredClone(files); wrong[0][key] = key === 'bytes' ? wrong[0].bytes + 1 : '0'.repeat(64);
      assert.throws(() => validateStorage({ ...input, files: wrong }), new RegExp(key, 'i'));
    }
    put('assets/npcm/unlisted.jpg', 'extra'); git('add', '.'); git('commit', '-qm', 'Thừa tệp');
    assert.throws(() => validateStorage({ ...input, commit: git('rev-parse', 'HEAD') }), /unlisted/i);
    git('reset', '--hard', commit);
    put('assets/old.glb', 'changed'); git('add', '.'); git('commit', '-qm', 'Lệch kho');
    assert.throws(() => validateStorage({ ...input, commit: git('rev-parse', 'HEAD') }), /storage drift, ASSET1 owner/);
    assert.throws(() => storageFiles([{ path: 'assets/npcm/../escape.glb', bytes: 1, sha256: hash('x') }]), /path/i);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('FEATURE NPCM8: synthetic content exercises every content refusal without external assets', async () => {
  const { validateRoster, collectNpcmFiles } = await feature();
  const { npcmFirstPayload, npcmResident, npcmPagePlan } = await import('../../js/npcm/payload.js');
  const { buildRects } = await import('../../tools/npcm/pack.mjs');
  const bodies = json('content/v2/npcm/bodies.json'), variants = json('content/v2/npcm/variants.json');
  const expected = json('tests/npcm/fixtures/ingest/roster.json');
  const list = [];
  for (const b of bodies.bodies.filter(b => b.named)) {
    const m = json(`tests/npcm/fixtures/export/trial_${b.sex.toLowerCase()}/manifest.json`);
    Object.assign(b, { status: 'ready', crown: m.crown, sockets: m.sockets, restWorld: m.restWorld, tint: m.tint,
      files: Object.fromEntries(Object.entries(m.files).map(([k, d]) => [k, { ...d, path: `assets/npcm/${b.id}/${d.path}` }])) });
    if (['tour_hong', 'tour_nu'].includes(b.id)) b.sourceOverride = variants.albedoCorrections[b.id].outputSha256;
    list.push({ ...m, id: b.id, zone: b.zone });
  }
  list.sort((a, b) => a.id.localeCompare(b.id, 'en'));
  const assets = { schema: 'npcm-assets/1', version: 'npcm-payload/1', bodies: {}, packs: {}, impostor: {}, payload: {}, resident: {},
    proxyCount: 12, proxies: list.map(b => ({ id: b.id, representative: b.id })), startZone: list.filter(b => b.zone === 'K1').map(b => b.id) };
  for (const b of list) assets.bodies[b.id] = { proxy: b.id, manifestSha256: hash(b.id), impostorRects: {}, impostorTint: { top: [.8,.7,.6], bottom: [.1,.1,.1], skin: [.4,.2,.1] },
    ...(['tour_hong', 'tour_nu'].includes(b.id) ? { albedoCorrection: variants.albedoCorrections[b.id] } : {}) };
  for (const cls of ['f_me', 'f_y', 'm_e', 'm_y']) assets.packs[cls] = { path: `assets/npcm/clips/${cls}.glb`, bytes: 10, sha256: hash(cls), donorRest: { joints: Array(24).fill('joint') }, clips: Array(9).fill('clip') };
  for (let tier = 0; tier < 4; tier++) {
    const plan = npcmPagePlan(12, tier), rects = buildRects(plan);
    assets.impostor[tier] = { ...plan.items[0], path: `assets/npcm/impostor_t${tier}.glb`, bytes: 200000, sha256: hash(String(tier)), encoding: 'jpeg' };
    list.forEach((b, i) => assets.bodies[b.id].impostorRects[tier] = { body: rects.body.slice(i * 16, (i + 1) * 16), head: rects.head });
    const first = npcmFirstPayload({ tier, bodies: list, assets, startZone: assets.startZone }), resident = npcmResident({ tier, bodies: list, assets });
    assets.payload[tier] = { first: { bytes: first.bytes, limit: first.limit, files: first.items.map(i => i.path.startsWith('assets/') ? i.path : 'assets/npcm/' + i.path) } };
    assets.resident[tier] = { bytes: resident.bytes, limit: resident.limit, heroBytes: resident.heroBytes, heroLimit: resident.heroLimit };
  }
  const input = { bodies, assets, expected, variants, bindings: json('content/v2/npc5/source_contract.json').bindings, looks: json('content/v2/npc_looks.json').npcs };
  assert.equal(validateRoster(input).ready, 12);
  assert.equal(collectNpcmFiles(bodies, assets).filter(d => d.path.endsWith('.glb')).length, 68);
  for (const [mutate, re] of [
    [x => x.bodies.bodies[0].heightM++, /height/], [x => x.bodies.bodies[0].clipClass = 'm_e', /class/],
    [x => x.bodies.bodies[0].status = 'pending-export', /ready/], [x => x.bodies.bodies[0].canonicalId = 'bad', /binding/],
    [x => delete x.assets.bodies.tour_nu.albedoCorrection, /correction/],
    [x => x.assets.bodies.guide.albedoCorrection = x.variants.albedoCorrections.tour_nu, /correction/],
    [x => x.assets.payload[0].first.bytes++, /payload/], [x => x.assets.resident[3].bytes++, /resident/],
  ]) { const bad = structuredClone(input); mutate(bad); assert.throws(() => validateRoster(bad), re); }
  const urls = collectGlbUrls(p => p === 'js/assets.js' ? `export const NPCM_FILES = Object.freeze(${JSON.stringify(collectNpcmFiles(bodies, assets).filter(d => d.path.endsWith('.glb')).map(d => d.path))});` : '');
  assert.equal(urls.length, 68);
});

test('FEATURE NPCM8: every Provides pattern remains a concrete artifact', async () => {
  await feature();
  for (const [p, re] of [
    ['js/assets.js', /export const NPCM_FILES = Object\.freeze\(\['assets\/npcm\//],
    ['content/v2/npcm/assets.json', /"schema":\s*"npcm-assets\/1"/],
    ['content/v2/npcm/assets.json', /"albedoCorrection"/], ['content/v2/npcm/assets.json', /"packs"/],
    ['content/v2/npcm/bodies.json', /"status": "ready"/], ['content/v2/npcm/bodies.json', /"assets\/npcm\/captain\//],
    ['tools/npcm/ingest.mjs', /storage\.bundle/],
  ]) assert.ok(re.test(read(p)), 'FEATURE NPCM8: missing Provides ' + p + ' :: ' + re);
});
