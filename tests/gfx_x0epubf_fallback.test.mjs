import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { BoxGeometry, CompressedTexture, Mesh, BatchedMesh, BufferAttribute, ShaderLib } from 'three';
import { createMaterialLibrary, poolPlan } from '../js/gfx/materials/library.js';
import { createPool } from '../js/gfx/materials/pool.js';
import { createTokens, paintLinear } from '../js/gfx/materials/tokens.js';
import { levelBytes, predictFormat } from '../js/gfx/tex_formats.js';

const sourceCatalog = JSON.parse(fs.readFileSync(new URL('../content/gfx/materials.json', import.meta.url)));
const publishedId = 'wall_plaster_white_a';
const unpublishedId = 'wall_plaster_white_b';
const selected = sourceCatalog.materials.filter(row => [publishedId, unpublishedId].includes(row.id));
const catalog = { ...sourceCatalog, materials: selected, decals: [] };
const profile = 'T3';
const caps = { bptc: true, s3tc: true };
const renderer = { initTexture() {}, copies: [], copyTextureToTexture(src, dst, region, position, srcLevel, dstLevel) { this.copies.push({ dst, layer: position.z, srcLevel, dstLevel }); } };
const tokens = createTokens(catalog);
const rgb = (attribute, i) => [attribute.getX(i), attribute.getY(i), attribute.getZ(i)];
const close = (actual, expected) => actual.forEach((n, i) => assert.ok(Math.abs(n - expected[i]) < 1e-6, `${actual} != ${expected}`));
function shaderFor(material) {
  const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
  material.onBeforeCompile(shader);
  return shader;
}
const at = (table, layer, y, x) => table.image.data[(y * table.image.width + layer) * 4 + x];

function sourceFor(row, map) {
  const plan = poolPlan(row, profile, catalog, 0);
  const target = predictFormat(map === 'nrao' ? 'nrao' : plan.sourceKind, caps);
  const mips = Array.from({ length: plan.levels }, (_, i) => {
    const w = Math.max(1, plan.w >> i), h = Math.max(1, plan.h >> i);
    return { width: w, height: h, data: new Uint8Array(levelBytes(w, h, target)).fill(i + 1) };
  });
  return new CompressedTexture(mips, plan.w, plan.h, target.format);
}

function manifestForPublished() {
  const row = selected.find(item => item.id === publishedId);
  const published = { ...row, maps: { albedo: { full: 'published.albedo.ktx2' }, nrao: { full: 'published.nrao.ktx2' } } };
  return { rows: [published], files: [{ path: 'published.albedo.ktx2' }, { path: 'published.nrao.ktx2' }] };
}

function texturesFor(calls) {
  return {
    ready: Promise.resolve(),
    info: () => ({ caps }),
    async load(row, map) { calls.push(`${row.uid}/${map}`); return sourceFor(row, map); },
    dispose() {},
  };
}

const publishedMaskId = 'XD5/mask_puddle_drain';
const unpublishedMaskId = 'XD5/mask_puddle_round';
const maskRows = sourceCatalog.decals.filter(row => [publishedMaskId, unpublishedMaskId].includes(row.uid));
const maskCatalog = { ...catalog, decals: maskRows };

function manifestForPublishedMask() {
  const row = maskRows.find(item => item.uid === publishedMaskId);
  return { rows: [{ ...row, maps: { mask: { full: 'published.mask.ktx2' } } }], files: [{ path: 'published.mask.ktx2' }] };
}

function maskTexturesFor(calls) {
  return {
    ready: Promise.resolve(),
    info: () => ({ caps }),
    async load(row, map) { calls.push(`${row.uid}/${map}`); return sourceFor(row, map); },
    dispose() {},
  };
}

test('X0ePUBF mixed pool keeps compressed storage live, token row stays table-only, and lease uses one program', async () => {
  renderer.copies.length = 0;
  const calls = [], lib = createMaterialLibrary({ renderer, profile, catalog, capacities: 4, texManifest: manifestForPublished(), textures: texturesFor(calls) });
  try {
    await lib.ready;
    const lease = await lib.acquire([selected[0].uid, selected[1].uid]);
    try {
      const live = lib.place(selected[0].uid), token = lib.place(selected[1].uid);
      assert.equal(live.poolKey, token.poolKey);
      assert.equal(live.kind, token.kind);
      assert.notEqual(live.layer, null);
      assert.notEqual(token.layer, null);
      assert.deepEqual(calls, [`${selected[0].uid}/albedo`, `${selected[0].uid}/nrao`]);

      const pool = lib.stats().pools.find(item => item.key === live.poolKey && item.mapKind === 'albedo');
      assert.equal(pool.fallback, false);
      assert.equal(lib.info().fallbackPools.includes(live.poolKey), false);
      const material = lib.material(live.poolKey, live.kind);
      const table = material.userData.gfx.uniforms.gfxTable.value;
      const width = table.image.width;
      const noTex = table.image.data[(3 * width + token.layer) * 4 + 3];
      const publishedNoTex = table.image.data[(3 * width + live.layer) * 4 + 3];
      assert.equal(noTex, 2);
      assert.equal(publishedNoTex, 0);
      assert.equal(material.userData.gfx.uniforms.gfxAlbedo.value.isCompressedArrayTexture, true);
      assert.deepEqual(lease.slots.map(({ poolKey, layer, kind }) => ({ poolKey, layer, kind })), [live, token]);
      close([0, 1, 2].map(i => at(table, token.layer, 5, i)), tokens.layerParams(selected[1], profile).typ);
      assert.equal(lib.tick(), 1);
      assert.ok(renderer.copies.length > 0);
      assert.ok(renderer.copies.every(copy => copy.layer === live.layer));
      assert.equal(lib.stats().pendingUploads, 0);

      const mesh = new Mesh(new BoxGeometry(1, 1, 1), material);
      lib.setInstance(mesh, 0, selected[0].uid);
      lib.setInstance(mesh, 1, selected[1].uid, { paintHex: '#A0C0B0' });
      assert.equal(mesh.geometry.getAttribute('gfxLayer').getX(1), token.layer);
      close(rgb(mesh.geometry.getAttribute('gfxTint'), 1), tokens.tintFor('#A0C0B0', selected[1]));
      mesh.geometry.dispose(); mesh.dispose();
    } finally { lib.release(lease); }
  } finally { lib.dispose(); }
});

test('X0ePUBF fully unpublished pool remains token-backed and makes no texture request', async () => {
  const calls = [], lib = createMaterialLibrary({ profile, catalog, capacities: 4, texManifest: { rows: [], files: [] }, textures: texturesFor(calls) });
  try {
    await lib.ready;
    const lease = await lib.acquire([selected[0].uid]);
    try {
      const placement = lib.place(selected[0].uid), pool = lib.stats().pools.find(item => item.key === placement.poolKey && item.mapKind === 'albedo');
      assert.equal(calls.length, 0);
      assert.equal(pool.fallback, true);
      assert.equal(lib.info().fallbackPools.includes(placement.poolKey), true);
      const material = lib.material(placement.poolKey, placement.kind);
      assert.equal(material.userData.gfx.uniforms.gfxAlbedo.value.isDataArrayTexture, true);
    } finally { lib.release(lease); }
  } finally { lib.dispose(); }
});

const raw = value => value ? Buffer.from(value.buffer, value.byteOffset, value.byteLength).toString('base64') : null;
function textureState(texture) {
  if (!texture) return null;
  const fields = ['format', 'type', 'colorSpace', 'wrapS', 'wrapT', 'wrapR', 'magFilter', 'minFilter', 'anisotropy', 'generateMipmaps', 'flipY', 'premultiplyAlpha', 'unpackAlignment', 'version'];
  return { type: texture.constructor.name, ...Object.fromEntries(fields.map(k => [k, texture[k]])),
    image: { width: texture.image.width, height: texture.image.height, depth: texture.image.depth, data: raw(texture.image.data) },
    layerUpdates: [...(texture.layerUpdates ?? [])], mipmaps: texture.mipmaps };
}
async function tokenSnapshot(profile, caps, texManifest) {
  const initialized = [], calls = [], renderer = { initTexture: texture => initialized.push(texture) };
  const lib = createMaterialLibrary({ profile, catalog: maskCatalog, capacities: 4, renderer, texManifest,
    textures: { ready: Promise.resolve(), info: () => ({ caps }), load() { calls.push('unexpected'); throw Error('No KTX2 without a manifest'); } } });
  try {
    await lib.ready;
    const lease = await lib.acquire([...selected.map(r => r.uid), ...maskRows.map(r => r.uid), 'flat:glass', 'flat:metal']);
    const p = lib.place(selected[0].uid), m = lib.material(p.poolKey, p.kind), mesh = new Mesh(new BoxGeometry(1, 1, 1), m);
    lib.setInstance(mesh, 0, selected[0].uid, { paintHex: '#A0C0B0', shelter: .5, mode: 2 });
    lib.setInstance(mesh, 1, 'flat:glass', { paintHex: '#804020' });
    const shader = shaderFor(m), uniformValues = Object.fromEntries(Object.entries(m.userData.gfx.uniforms).map(([k, u]) => [k, u.value?.isTexture ? textureState(u.value) : u.value]));
    const result = { info: lib.info(), stats: lib.stats(), slots: lease.slots, initialized: initialized.map(textureState),
      masks: lib.maskArray().map(p => ({ poolKey: p.poolKey, texture: textureState(p.texture) })),
      shader: { vertex: shader.vertexShader, fragment: shader.fragmentShader }, uniformValues, key: m.customProgramCacheKey(),
      state: Object.fromEntries(['defines', 'vertexColors', 'side', 'shadowSide', 'flatShading', 'transparent', 'alphaTest', 'alphaToCoverage', 'premultipliedAlpha', 'fog', 'toneMapped', 'depthWrite', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'forceSinglePass'].map(k => [k, m[k]])),
      attributes: Object.fromEntries(['gfxLayer', 'gfxTint', 'gfxAux', 'color'].map(k => [k, raw(mesh.geometry.getAttribute(k).array)])) };
    lib.release(lease); result.released = lib.stats(); mesh.geometry.dispose(); mesh.dispose();
    assert.deepEqual(calls, []);
    return result;
  } finally { lib.dispose(); }
}

test('X0ePUBF absent/null/404 manifest preserves BASE texture bytes, uniforms, shader and state at every tier/caps', async t => {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async url => { requests.push(String(url)); return { ok: false, status: 404 }; });
  const baseline = [];
  for (const tier of ['T3', 'T2', 'T2M', 'T1', 'T0']) for (const caps of [{ bptc: true, s3tc: true }, { astc: true, etc2: true }]) {
    const absent = await tokenSnapshot(tier, caps, undefined);
    assert.deepEqual(await tokenSnapshot(tier, caps, null), absent);
    assert.deepEqual(await tokenSnapshot(tier, caps, 'content/gfx/absent.json'), absent);
    baseline.push(absent);
  }
  assert.equal(requests.length, 10);
  assert.ok(requests.every(url => url.endsWith('/content/gfx/absent.json')));
  // Frozen against the unmodified box base library (116ff19 / supplied 934292f6).
  assert.equal(createHash('sha256').update(JSON.stringify(baseline)).digest('hex'), 'd81f890cdf8e8e6c669486baeb2df9f05c38ee1539c2f0bab06631844cd729d0');
});

test('X0ePUBF unpublished row never writes tokenFill into compressed array', async () => {
  renderer.copies.length = 0;
  const calls = [], lib = createMaterialLibrary({ renderer, profile, catalog, capacities: 4, texManifest: manifestForPublished(), textures: texturesFor(calls) });
  try {
    await lib.ready;
    const placement = lib.place(selected[1].uid), material = lib.material(placement.poolKey, placement.kind);
    const compressed = material.userData.gfx.uniforms.gfxAlbedo.value, version = compressed.version;
    const lease = await lib.acquire([selected[1].uid]);
    try {
      assert.equal(calls.length, 0);
      assert.equal(renderer.copies.length, 0);
      assert.equal(compressed.version, version);
      assert.equal(compressed.isCompressedArrayTexture, true);
      assert.ok(compressed.mipmaps.every(mip => !mip.data));
      assert.equal(lib.stats().pendingUploads, 0);
      assert.equal(lib.tick(), 0);
      const normal = material.userData.gfx.uniforms.gfxNrao.value;
      assert.equal(normal.isCompressedArrayTexture, true);
      assert.ok(normal.mipmaps.every(mip => !mip.data));
    } finally { lib.release(lease); }
  } finally { lib.dispose(); }
});

test('X0ePUBF mock compressed pool rejects tokenFill', () => {
  const target = predictFormat('albedo', caps);
  const pool = createPool({ key: 'albedo:4x4', capacity: 1, profile, renderer, target });
  try {
    assert.equal(pool.fallback, false);
    assert.throws(() => pool.fill(0, [1, 2, 3, 255]), /Only token pools accept fill/);
    assert.equal(pool.texture.isCompressedArrayTexture, true);
    assert.ok(pool.texture.mipmaps.every(mip => !mip.data));
  } finally { pool.dispose(); }
});

test('X0ePUBF mixed mask pool keeps published KTX2 separate from token mask storage', async () => {
  const calls = [], lib = createMaterialLibrary({ renderer, profile, catalog: maskCatalog, capacities: 4, texManifest: manifestForPublishedMask(), textures: maskTexturesFor(calls) });
  try {
    await lib.ready;
    const published = lib.place(publishedMaskId), unpublished = lib.place(unpublishedMaskId);
    assert.equal(published.poolKey, unpublished.poolKey);
    const before = lib.maskArray().find(item => item.poolKey === published.poolKey).texture;
    assert.equal(before.isCompressedArrayTexture, true);
    const compressedVersion = before.version;

    const publishedLease = await lib.acquire([publishedMaskId]);
    try {
      assert.deepEqual(calls, [`${publishedMaskId}/mask`]);
      assert.equal(lib.maskArray().find(item => item.poolKey === published.poolKey).texture, before);
      assert.notEqual(lib.place(publishedMaskId).layer, null);
      await assert.rejects(lib.acquire([unpublishedMaskId]), /Mask leases must use one acquired array/);
      assert.equal(lib.stats().pools.find(p => p.key === published.poolKey).used, 1);
      assert.equal(lib.tick(), 1);
    } finally { lib.release(publishedLease); }

    const tokenLease = await lib.acquire([unpublishedMaskId]);
    try {
      assert.deepEqual(calls, [`${publishedMaskId}/mask`]);
      const token = lib.maskArray().find(item => item.poolKey === unpublished.poolKey).texture;
      assert.equal(token.isDataArrayTexture, true);
      assert.notEqual(token, before);
      assert.equal(before.version, compressedVersion);
      const layer = lib.place(unpublishedMaskId).layer;
      assert.deepEqual(Array.from(token.image.data.slice(layer * 64, (layer + 1) * 64)), Array.from({ length: 16 }, () => [0, 0, 0, 255]).flat());
      const stats = lib.stats(), pool = stats.pools.find(p => p.key === published.poolKey);
      assert.equal(pool.capacity, 4);
      assert.equal(pool.tokenMaskBytes, 4 * 4 * 4 * 4);
      assert.equal(pool.allocated, pool.textureBytes + pool.tableBytes);
      assert.equal(stats.cpuRetainedBytes, stats.cpuBytes + stats.cpuTableBytes + stats.cpuPendingBytes);
      await assert.rejects(lib.acquire([publishedMaskId]), /Mask leases must use one acquired array/);
    } finally { lib.release(tokenLease); }

    await assert.rejects(() => lib.acquire([publishedMaskId, unpublishedMaskId]), /Mask leases must use one acquired array/);
    assert.deepEqual(calls, [`${publishedMaskId}/mask`]);
    assert.equal(lib.stats().pools.find(p => p.key === published.poolKey).used, 0);
  } finally { lib.dispose(); }
});

test('X0ePUBF missing map or unpublished file falls back only its row before I/O', async () => {
  for (const missing of ['map', 'file']) {
    const manifest = manifestForPublished(), row = selected[1];
    manifest.rows.push({ ...row, maps: { albedo: { full: 'missing.albedo.ktx2' }, ...(missing === 'file' ? { nrao: { full: 'missing.nrao.ktx2' } } : {}) } });
    manifest.files.push({ path: 'missing.albedo.ktx2' });
    const calls = [], lib = createMaterialLibrary({ renderer, profile, catalog, capacities: 4, texManifest: manifest, textures: texturesFor(calls) });
    try {
      const lease = await lib.acquire(selected.map(r => r.uid));
      assert.deepEqual(calls, [`${selected[0].uid}/albedo`, `${selected[0].uid}/nrao`]);
      const p = lib.place(row.uid), m = lib.material(p.poolKey, p.kind);
      assert.equal(at(m.userData.gfx.uniforms.gfxTable.value, p.layer, 3, 3), 2);
      assert.equal(lib.info().fallbackPools.includes(p.poolKey), false);
      lib.release(lease);
    } finally { lib.dispose(); }
  }
});

test('X0ePUBF worker, instance and batch tints share the existing ratio contract and flat paint stays absolute', async () => {
  const lib = createMaterialLibrary({ renderer, profile, catalog, capacities: 4, texManifest: manifestForPublished(), textures: texturesFor([]) });
  try {
    const lease = await lib.acquire([...selected.map(r => r.uid), 'flat:glass']);
    const p = lib.place(selected[1].uid), m = lib.material(p.poolKey, p.kind), shader = shaderFor(m), paint = '#A0C0B0';
    assert.match(shader.vertexShader, /if\(vGfx3\.w>1\.5\)vGfxTint\*=max\(vGfx5\.rgb,vec3\(0\.000001\)\);/);
    assert.ok(shader.vertexShader.indexOf('vGfxTint*=') > shader.vertexShader.indexOf('vGfxTint=gfxBatch0.yzw'));
    assert.match(shader.fragmentShader, /if\(vGfx3\.w<0\.5\)gfxColour=textureGrad/);
    const typ = tokens.layerParams(selected[1], profile).typ, ratio = tokens.tintFor(paint, selected[1]);
    close(ratio.map((v, i) => v * Math.max(1e-6, typ[i])), paintLinear(paint));
    const g = new BoxGeometry(1, 1, 1), count = g.getAttribute('position').count;
    g.setAttribute('gfxLayer', new BufferAttribute(new Float32Array(count).fill(p.layer), 1));
    g.setAttribute('gfxTint', new BufferAttribute(new Float32Array(Array.from({ length: count }, () => ratio).flat()), 3));
    const input = g.getAttribute('gfxTint').array.slice();
    lib.prepare(g); // XB9's bare geometry path, with no material/pool metadata.
    const mesh = new Mesh(g, m); lib.prepare(mesh);
    assert.deepEqual(g.getAttribute('gfxTint').array, input);
    lib.setInstance(mesh, 0, selected[1].uid, { paintHex: paint });
    close(rgb(g.getAttribute('gfxTint'), 0), ratio);
    lib.setInstance(mesh, 1, 'flat:glass', { paintHex: paint });
    close(rgb(g.getAttribute('gfxTint'), 1), paintLinear(paint));
    assert.equal(at(m.userData.gfx.uniforms.gfxTable.value, lib.place('flat:glass').layer, 3, 3), 1);
    const batch = new BatchedMesh(2, count, g.index.count, m), gid = batch.addGeometry(g), iid = batch.addInstance(gid), feed = lib.batchParams(batch);
    feed.set(iid, selected[1].uid, { paintHex: paint });
    const start = feed.texture.image.width ** 2 * 4 + iid * 8;
    close(Array.from(feed.texture.image.data.slice(start + 1, start + 4)), ratio);
    assert.throws(() => m.onBeforeRender(null, null, null, g, { instanceColor: {} }), /instanceColor/);
    batch.dispose(); g.dispose(); mesh.dispose(); lib.release(lease);
  } finally { lib.dispose(); }
});

test('X0ePUBF a real residency mismatch still replaces the whole pool and preserves existing leases/tints', async () => {
  const calls = [], textures = texturesFor(calls);
  textures.load = async () => { throw Error('KTX2 missing selected mip: test'); };
  const lib = createMaterialLibrary({ renderer, profile, catalog, capacities: 4, texManifest: manifestForPublished(), textures });
  try {
    const tokenLease = await lib.acquire([selected[1].uid]), p = lib.place(selected[1].uid), m = lib.material(p.poolKey, p.kind), g = new BoxGeometry(1, 1, 1), mesh = new Mesh(g, m);
    lib.setInstance(mesh, 0, selected[1].uid, { paintHex: '#A0C0B0' });
    const tint = g.getAttribute('gfxTint').array.slice(), table = m.userData.gfx.uniforms.gfxTable.value, keys = lib.programKeys();
    const liveLease = await lib.acquire([selected[0].uid]);
    assert.equal(lib.info().fallbackPools.includes(p.poolKey), true);
    assert.equal(m.userData.gfx.uniforms.gfxAlbedo.value.isDataArrayTexture, true);
    assert.equal(m.userData.gfx.uniforms.gfxNrao.value.isDataArrayTexture, true);
    assert.equal(m.userData.gfx.uniforms.gfxTable.value, table);
    assert.equal(at(table, p.layer, 3, 3), 0);
    assert.deepEqual(g.getAttribute('gfxTint').array, tint);
    assert.deepEqual(lib.place(selected[1].uid), p);
    assert.equal(lib.tick(), 0);
    assert.deepEqual(lib.programKeys(), keys);
    const next = await lib.acquire([selected[1].uid]);
    assert.equal(at(table, p.layer, 3, 3), 0);
    lib.release(next); lib.release(liveLease); lib.release(tokenLease); g.dispose(); mesh.dispose();
  } finally { lib.dispose(); }
});

test('X0ePUBF gfx2 off entry points touch no renderer, material inputs or network', async t => {
  const { initGfx2 } = await import('../js/gfx/index.js');
  const { landmarkMaterialPass } = await import('../js/gfx/lm/index.js');
  const calls = [];
  t.mock.method(globalThis, 'fetch', () => { calls.push('fetch'); throw Error('Off must not fetch'); });
  const untouched = new Proxy({}, { get() { throw Error('Off must not read GPU/device state'); }, set() { throw Error('Off must not mutate GPU/device state'); } });
  const previous = globalThis.location.search;
  try {
    for (const search of ['', '?gfx2=0']) {
      globalThis.location.search = search;
      const gfx = initGfx2({ params: new URLSearchParams(search), device: untouched, graphics: untouched, bootLite: untouched });
      assert.equal(gfx.core, false); assert.equal(gfx.profile, null);
      for (const fn of ['rendererOpts', 'canvasPixelRatio', 'sceneOpts', 'createFinalPass']) assert.equal(gfx[fn](untouched), untouched);
      for (const fn of ['install', 'resize', 'frameBegin', 'frameEnd', 'look']) gfx[fn](untouched);
      await gfx.warm(untouched);
      assert.equal(await landmarkMaterialPass({ scene: untouched, world: untouched, state: untouched, THREE: untouched, scheduler: untouched }), null);
    }
    assert.deepEqual(calls, []);
  } finally { globalThis.location.search = previous; }
});
