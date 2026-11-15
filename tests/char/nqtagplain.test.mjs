await import('../net/register.mjs');
const {test, before} = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const fs = await import('node:fs/promises');
const path = await import('node:path');
const {execFileSync} = await import('node:child_process');
const {getSharp} = await import('../../tools/npc4_lite_rebuild.mjs');
const {ASSET_PARENT, SOURCE_HASHES, sha256, locatePatch, makePlain, auditPlain, replaceAlbedoExact, patchGutters, albedo} =
  await import('../../tools/char/nqtag/nqtagplain.mjs');
const {facts16} = await import('../../tools/char/nqocq2/bundle.mjs');
const {GLB_PART_BYTES, joinGlbParts} = await import('../../js/glbparts.js');
const rows = [];

before(async () => {
  for (const [name, hash] of Object.entries(SOURCE_HASHES)) {
    const source = execFileSync('git', ['show', ASSET_PARENT + ':' + name], {timeout: 60000, maxBuffer: 64 * 1048576});
    assert.equal(sha256(source), hash);
    const patch = await locatePatch(source);
    const candidate = process.env.NQTAG_CANDIDATE_ROOT
      ? await fs.readFile(path.join(process.env.NQTAG_CANDIDATE_ROOT, name)) : await makePlain(source, patch);
    rows.push({name, source, patch, candidate});
  }
});

for (const name of Object.keys(SOURCE_HASHES)) {
  test(name + ': candidate contains no lettering; diff is within the independent shipped patch mask', async () => {
    const r = rows.find(r => r.name === name), {report} = await auditPlain(r.source, r.candidate, r.patch);
    assert(report.letteringPixels > 100, 'control needs actual shipped lettering');
    assert.equal(report.remainingLettering, 0);
    assert.equal(report.outsideMask, 0); assert.equal(report.changedAlpha, 0); assert.equal(report.changedBorder, 0);
    assert.equal(report.maxPatchRgbDelta, 0); assert.equal(report.paddingDeviations, 0);
    assert(report.changedPixels >= report.letteringPixels);
    assert(report.bufferViews.filter(v => v.identical).length === r.patch.glb.json.bufferViews.length - 1);
    assert.equal(report.jsonBytesIdentical, true); assert.equal(report.allOtherBinBytesIdentical, true);
    assert.deepEqual(report.navy, [31, 42, 85]);
    assert(report.placement.bindMeanX > report.placement.torsoMidlineX, 'patch centre must be on wearer left');
    assert(report.placement.fractionOnWearersLeft > .8);
    const facts = facts16(r.candidate, name);
    assert.equal(facts.joints.length, 24); assert.equal(facts.actions.length, 8);
  });
}

test('shipped negative control is rejected for visible lettering in both tiers', async () => {
  for (const r of rows) await assert.rejects(auditPlain(r.source, r.source, r.patch), /lettering remains in candidate GLB/);
});

test('repainting is deterministic and the game part join reproduces exact full GLB bytes', async () => {
  for (const r of rows) {
    const a = await makePlain(r.source, r.patch), b = await makePlain(r.source, r.patch);
    assert(a.equals(b));
    const parts = [];
    for (let i = 0; i < a.length; i += GLB_PART_BYTES) parts.push(Uint8Array.from(a.subarray(i, i + GLB_PART_BYTES)).buffer);
    assert(Buffer.from(joinGlbParts(parts)).equals(a));
  }
});

test('acceptance rejects outside pixels, restored lettering and a contaminated 8 px gutter', async () => {
  const r = rows[1], sharp = getSharp(), raw = {width: r.patch.width, height: r.patch.height, channels: 4};
  const plain = await makePlain(r.source, r.patch);
  const {rgba: original} = await albedo(plain);
  for (const kind of ['outside', 'letter', 'gutter']) {
    const rgba = Buffer.from(original);
    const i = kind === 'outside' ? r.patch.mask.findIndex(v => !v) : kind === 'letter' ? r.patch.lettering.findIndex(Boolean) :
      r.patch.mask.findIndex((v, i) => v && !r.patch.core[i]);
    if (kind === 'outside') rgba[i * 4] ^= 1;
    else rgba.set([244, 245, 242], i * 4);
    const png = await sharp(rgba, {raw}).png().toBuffer(), corrupt = replaceAlbedoExact(plain, png);
    await assert.rejects(auditPlain(r.source, corrupt, r.patch), kind === 'outside' ? /outside patch mask/ : kind === 'letter' ? /lettering remains/ : /8 px patch gutter/);
  }
});

test('acceptance rejects changes to compressed geometry and to a JSON key', async () => {
  const r = rows[1], plain = await makePlain(r.source, r.patch), g = r.patch.glb.json;
  const compressed = g.bufferViews.find(v => v.extensions?.EXT_meshopt_compression).extensions.EXT_meshopt_compression;
  const corrupt = Buffer.from(plain), start = 20 + plain.readUInt32LE(12) + 8;
  corrupt[start + compressed.byteOffset] ^= 1;
  await assert.rejects(auditPlain(r.source, corrupt, r.patch), /non-albedo GLB bytes changed/);
  const alteredJson = Buffer.from(plain), offset = alteredJson.indexOf(Buffer.from('NQOCQ2'));
  assert(offset > 20); alteredJson[offset] = 'X'.charCodeAt(0);
  await assert.rejects(auditPlain(r.source, alteredJson, r.patch), /non-albedo GLB bytes changed/);
});

test('8 px dilation fills only empty texels owned by the patch island', () => {
  const width = 30, height = 5, island = new Uint8Array(width * height), core = new Uint8Array(island.length);
  island[2 * width + 1] = 1; core[2 * width + 1] = 1;
  island[2 * width + 5] = 1;
  const mask = patchGutters(island, core, width, height, 8);
  assert.equal(mask[2 * width + 5], 0, 'other occupied island was painted');
  assert.equal(mask[2 * width + 4], 0, 'nearest other chart must own its gutter');
  assert.equal(mask[2 * width + 2], 1);
  assert.equal(mask[2 * width + 10], 0, 'radius exceeded');
  const isolated = new Uint8Array(width * height); isolated[2 * width + 1] = 1;
  const grown = patchGutters(isolated, isolated, width, height, 8);
  assert.equal(grown[2 * width + 9], 1); assert.equal(grown[2 * width + 10], 0);
});
