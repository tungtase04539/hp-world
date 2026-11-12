import '../net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { encodeGLB } from '../../tools/npcm/validate.mjs';
import { NPC5_LIMITS } from '../../js/npc5/lod.js';
import { npc4Budget } from '../../js/npc4_policy.js';

let payload, impostor, pack, featureError;
try {
  payload = await import('../../js/npcm/payload.js');
  impostor = await import('../../js/npcm/impostor.js');
  pack = await import('../../tools/npcm/pack.mjs');
} catch (error) { featureError = error; }

test('FEATURE NPCM6: payload planner, impostors and packer exist', () => {
  assert.ifError(featureError);
  assert.equal(payload.NPCM_PAYLOAD_VERSION, 'npcm-payload/1');
});

if (!featureError) {
  const seeds = JSON.parse(fs.readFileSync(new URL('./fixtures/pack/rosters.json', import.meta.url)));
  const measurements = JSON.parse(fs.readFileSync(new URL('./fixtures/pack/measurements.json', import.meta.url)));
  const trial = sex => JSON.parse(fs.readFileSync(new URL(`./fixtures/export/trial_${sex}/manifest.json`, import.meta.url)));
  function roster(count) {
    if (count === 12) return seeds.phase1.map(row => ({ ...structuredClone(trial(row.trial.at(-1))), ...row }));
    return Array.from({ length: count }, (_, i) => {
      const id = `n${String(i + 1).padStart(2, '0')}`;
      return { ...structuredClone(trial(i % 2 ? 'm' : 'f')), id,
        zone: seeds.synthetic.startIds.includes(id) ? 'K1' : `K${2 + i % 7}` };
    });
  }
  function assetsFor(bodies) {
    const assets = { schema: 'npcm-assets/1', version: 'npcm-payload/1', impostor: {}, bodies: {}, packs: {} };
    for (let tier = 0; tier < 4; tier++) {
      const plan = payload.npcmPagePlan(bodies.length, tier), p = plan.items.find(x => x.kind === 'impostor');
      assets.impostor[tier] = { ...p, ...structuredClone(measurements.cases[bodies.length].impostor[tier]) };
    }
    return assets;
  }

  for (const count of [12, 80]) test(`${count} trial-sized rows fit first payload and resident at every tier cap`, () => {
    const bodies = roster(count), assets = assetsFor(bodies);
    for (let tier = 0; tier < 4; tier++) {
      const first = payload.npcmFirstPayload({ tier, bodies, assets, startZone: 'K1' });
      assert.equal(first.limit, NPC5_LIMITS.payload[tier]);
      assert.ok(first.ok, JSON.stringify(first));
      assert.equal(first.items.filter(x => x.kind === 'l1').length, 5);
      assert.equal(first.items.filter(x => x.kind === 'tile128').length, 5);
      assert.ok(first.items.filter(x => x.body).every(x => bodies.find(b => b.id === x.body).zone === 'K1'));
      const resident = payload.npcmResident({ tier, bodies, assets });
      assert.equal(resident.limit, NPC5_LIMITS.resident[tier]);
      assert.ok(resident.ok, JSON.stringify(resident));
      assert.equal(resident.counts.near, Math.min(count, npc4Budget(tier).near));
      assert.equal(resident.counts.mid, Math.min(count, npc4Budget(tier).mid));
      assert.equal(resident.counts.heroes, Math.min(count, NPC5_LIMITS.heroes[tier]));
      if (tier <= 1) assert.equal(resident.items.filter(i => i.kind === 'geometry' && i.lod === 'l1').length,
        Math.min(count, npc4Budget(tier).near + npc4Budget(tier).mid), 'default plan must fill distinct near and mid L1 allocations');
      assert.ok(resident.items.some(x => x.kind === 'geometry' && x.bytes > 24000));
      if (tier <= 1) assert.ok(!resident.items.some(x => x.lod === 'l0'));
      if (tier === 0) assert.ok(!resident.items.some(x => x.lod?.startsWith('hero')));
      assert.equal(resident.bytes, resident.items.reduce((sum, item) => sum + item.bytes, 0));
    }
  });

  test('12/80-row planner matches CPU-packed measurements and both atlas alternatives', () => {
    for (const count of [12, 80]) for (let tier = 0; tier < 4; tier++) {
      const bodies = roster(count), assets = assetsFor(bodies), measured = measurements.cases[count];
      const first = payload.npcmFirstPayload({ tier, bodies, assets, startZone: 'K1' });
      const resident = payload.npcmResident({ tier, bodies, assets });
      assert.equal(first.bytes, measured.atlasComparison[tier].tiles.first);
      assert.equal(resident.bytes, measured.atlasComparison[tier].tiles.resident);
      assets.atlas = { [tier]: { ...measured.atlasComparison[tier].candidate, selected: true } };
      const atlasFirst = payload.npcmFirstPayload({ tier, bodies, assets, startZone: 'K1' });
      const atlasResident = payload.npcmResident({ tier, bodies, assets });
      assert.equal(atlasFirst.bytes, measured.atlasComparison[tier].atlas.first);
      assert.equal(atlasResident.bytes, measured.atlasComparison[tier].atlas.resident);
      assert.equal(pack.chooseAtlas({ tiles: { first: first.bytes, resident: resident.bytes },
        atlas: { first: atlasFirst.bytes, resident: atlasResident.bytes } }), measured.atlasComparison[tier].selected);
      assert.ok(first.ok && resident.ok);
      if (measured.atlasComparison[tier].selected) assert.ok(atlasFirst.ok && atlasResident.ok);
      else assert.equal(Object.hasOwn(measured.atlas, tier), false);
      if (!atlasFirst.ok || !atlasResident.ok) assert.equal(measured.atlasComparison[tier].selected, false);
    }
  });

  test('explicit loaded LODs share allocations and never mutate body manifests', () => {
    const bodies = roster(12), before = JSON.stringify(bodies), assets = assetsFor(bodies);
    const resident = payload.npcmResident({ tier: 1, bodies, assets, near: ['n01', 'n08'], mid: ['n01'], heroes: ['n08'] });
    assert.equal(resident.items.filter(i => i.kind === 'geometry' && i.lod === 'l1').length, 2);
    assert.equal(resident.items.filter(i => i.kind === 'tile128').length, 2);
    assert.equal(resident.items.filter(i => i.kind === 'geometry' && i.lod === 'hero_lite').length, 1);
    assert.equal(JSON.stringify(bodies), before);
  });

  test('page sizes, largest fitting tiles, clustered 80 rows and half-texel rectangles', () => {
    for (const count of [2, 12, 16, 17, 80]) for (let tier = 0; tier < 4; tier++) {
      const plan = payload.npcmPagePlan(count, tier);
      assert.ok(plan.ok);
      assert.equal(plan.proxyCount, count > 16 ? 12 : count);
      const p = plan.items.find(x => x.kind === 'impostor'), c = plan.items.find(x => x.kind === 'atlas');
      assert.equal(p.w, tier ? 1024 : 512); assert.equal(p.h, p.w);
      assert.equal(c.tileW, tier % 2 ? 128 : 64);
      assert.equal(c.w, 2 ** Math.ceil(Math.log2(Math.ceil(Math.sqrt(count)) * c.tileW)));
      assert.ok(c.w <= (tier % 2 ? 2048 : 1024));
      const rects = pack.buildRects(plan);
      assert.equal(rects.body.length, plan.proxyCount * 16);
      pack.validateRects(rects, p);
      const first = rects.body[0];
      assert.equal(first[0], .5 / p.w); assert.equal(first[1], .5 / p.h);
      assert.equal(first[2], (p.tileW - 1) / p.w); assert.equal(first[3], (p.tileH - 1) / p.h);
      const overlap = structuredClone(rects); overlap.body[1] = [...overlap.body[0]];
      assert.throws(() => pack.validateRects(overlap, p), /overlap/i);
    }
    assert.equal(payload.npcmPagePlan(12, 1).items[0].tileW, 48);
    assert.equal(payload.npcmPagePlan(12, 0).items[0].tileW, 24);
    assert.throws(() => payload.npcmPagePlan(0, 0));
    assert.throws(() => payload.npcmPagePlan(12, 4));
  });

  test('red controls: duplicate id, excess first zone, and non-zone payload contamination', () => {
    const bodies = roster(12), assets = assetsFor(bodies);
    assert.throws(() => payload.npcmFirstPayload({ tier: 1, bodies: [...bodies, bodies[0]], assets, startZone: 'K1' }), /duplicate/i);
    assert.throws(() => payload.npcmFirstPayload({ tier: 1, bodies, assets, startZone: bodies.map(b => b.id) }), /10|zone/i);
    const first = payload.npcmFirstPayload({ tier: 1, bodies, assets, startZone: 'K1' });
    assert.ok(!first.items.some(x => x.body === 'n12'));
    const contaminated = { ...first, items: [...first.items, { body: 'n12', kind: 'l1', bytes: 1 }] };
    assert.throws(() => pack.validateFirstPayload(contaminated, bodies.filter(b => b.zone === 'K1').map(b => b.id)), /zone/i);
    const huge = structuredClone(assets); huge.impostor[1].bytes = 3 * 1048576;
    assert.equal(payload.npcmFirstPayload({ tier: 1, bodies, assets: huge, startZone: 'K1' }).ok, false);
  });

  test('CLI initial zone uses catalogue identities and rejects an unresolved large roster', () => {
    const bodies = roster(12).map(b => { const copy = structuredClone(b); delete copy.zone; return copy; });
    const catalogue = seeds.phase1.map(b => ({ canonicalId: `npc.${b.id}_fixture`, zone: b.zone }));
    assert.deepEqual(pack.resolveStartZone(bodies, catalogue), ['n01', 'n02', 'n05', 'n08', 'n09']);
    const unknown = bodies.map((b, i) => ({ ...b, id: `body_${i}` }));
    assert.throws(() => pack.resolveStartZone(unknown, catalogue), /zone|catalogue/i);
    assert.deepEqual(pack.resolveStartZone([trial('f'), trial('m')], catalogue), ['trial_f', 'trial_m']);
  });

  test('red controls: T1 full hero, hero texture cap and decoded geometry are accounted', () => {
    const bodies = roster(80), assets = assetsFor(bodies);
    assert.throws(() => payload.npcmResident({ tier: 1, bodies, assets, heroes: [{ id: 'n01', lod: 'hero_t3' }] }), /hero|tier/i);
    assert.throws(() => payload.npcmResident({ tier: 0, bodies, assets, heroes: 1 }), /hero|cap/i);
    assert.throws(() => payload.npcmResident({ tier: 1, bodies, assets, near: 7 }), /near|cap/i);
    const bloated = structuredClone(bodies); bloated[0].files.hero_lite.textures[0].w = 2048;
    bloated[0].files.hero_lite.textures[0].h = 2048;
    assert.equal(payload.npcmResident({ tier: 1, bodies: bloated, assets }).ok, false);
    const d = structuredClone(bodies); d[0].files.l1.geometryBytes = 40 * 1048576;
    assert.equal(payload.npcmResident({ tier: 0, bodies: d, assets }).ok, false);
  });

  test('17 rows require generic clustering; assignment is stable under input permutation', () => {
    const bodies = roster(80);
    bodies.forEach((b, i) => {
      b.sex = i % 12 < 6 ? 'F' : 'M';
      b.measurements.proxyShape = { width: .36 + i % 3 * .14, height: 1.6, hemRatio: Math.floor(i / 3) % 2 ? .9 : 1.5 };
    });
    const a = pack.assignProxies(bodies), b = pack.assignProxies([...bodies].reverse());
    assert.deepEqual(a, b); assert.equal(a.proxies.length, 12);
    assert.deepEqual(new Set(Object.values(a.bodies)), new Set(a.proxies.map(p => p.id)));
    assert.throws(() => pack.validateProxyCount(17, 17), /cluster/i);
    assert.doesNotThrow(() => pack.validateProxyCount(80, 12));
  });

  test('texture-only envelope is deterministic, preserves RGBA coverage and rejects mesh/hash corruption', () => {
    // A structurally valid JPEG SOF header is sufficient for the offline envelope reader.
    const jpeg = Buffer.from([255,216,255,192,0,17,8,0,2,0,2,3,1,17,0,2,17,0,3,17,0,255,217]);
    const alpha = Uint8Array.from([0,255,255,0]);
    const a = pack.textureEnvelope(jpeg, { w: 2, h: 2, coverage: alpha });
    assert.deepEqual(a, pack.textureEnvelope(jpeg, { w: 2, h: 2, coverage: alpha }));
    const descriptor = { bytes: a.length, sha256: createHash('sha256').update(a).digest('hex'), w: 2, h: 2 };
    const read = pack.inspectTextureEnvelope(a, descriptor);
    assert.equal(read.json.images.length, 1); assert.equal(read.json.textures.length, 1);
    assert.equal(read.json.samplers.length, 1); assert.deepEqual(read.coverage, alpha);
    assert.throws(() => pack.inspectTextureEnvelope(a, { ...descriptor, sha256: '0'.repeat(64) }), /sha/i);
    const mesh = encodeGLB({ ...read.json, meshes: [{ primitives: [] }] }, read.bin);
    assert.throws(() => pack.inspectTextureEnvelope(mesh), /mesh/i);
  });

  test('pack boundary is strict and rejects a corrupt body SHA before rendering', () => {
    const manifest = trial('f');
    const l1 = fs.readFileSync(new URL('./fixtures/export/trial_f/l1.glb', import.meta.url));
    manifest.files.l1.sha256 = '0'.repeat(64);
    assert.throws(() => pack.validatePackBody({ manifest, files: new Map([[manifest.files.l1.path, l1]]) }), /SHA256/);
    const validPartial = trial('f');
    assert.throws(() => pack.validatePackBody({ manifest: validPartial, files: new Map([[validPartial.files.l1.path, l1]]) }), /FILE_MISSING/);
  });

  test('atlas is selected only when both first payload and resident decrease', () => {
    assert.equal(pack.chooseAtlas({ tiles: { first: 20, resident: 20 }, atlas: { first: 10, resident: 10 } }), true);
    for (const atlas of [{ first: 21, resident: 10 }, { first: 10, resident: 21 }, { first: 20, resident: 10 }])
      assert.equal(pack.chooseAtlas({ tiles: { first: 20, resident: 20 }, atlas }), false);
  });

  test('four triangles, one group and symmetric eight-direction frame mapping', () => {
    const geometry = impostor.npcmImpostorGeometry();
    assert.equal(geometry.index.count / 3, 4); assert.equal(geometry.groups.length, 1);
    assert.equal(geometry.groups[0].count, 12);
    assert.equal(geometry.attributes.position.count, 8);
    for (let dir = 0; dir < 8; dir++) {
      const yaw = dir * Math.PI / 4;
      assert.equal(impostor.npcmImpostorFrame(yaw, 0, 0).dir, dir);
      assert.equal(impostor.npcmImpostorFrame(yaw + 2 * Math.PI, 0, 0).dir, dir);
      assert.equal(impostor.npcmImpostorFrame(0, -yaw, 0).dir, dir);
      assert.equal(impostor.npcmImpostorFrame(-yaw, 0, 0).dir, (8 - dir) % 8);
    }
    assert.equal(impostor.npcmImpostorFrame(0, 0, .5).frame, 1);
    assert.equal(impostor.npcmImpostorFrame(0, 0, 1).frame, 0);
    assert.equal(impostor.npcmImpostorFrame(Math.PI / 8, 0, 0).dir, 1);
    assert.equal(impostor.npcmImpostorFrame(-Math.PI / 8, 0, 0).dir, 7);
    assert.equal(impostor.npcmImpostorFrame(Math.PI / 8 + Math.PI * 2, 0, 0).dir, 1);
    assert.throws(() => impostor.npcmImpostorFrame(NaN, 0, 0));
    geometry.dispose();
  });

  test('committed two-trial asset manifest, uniforms, relative paths, provides and size limits', () => {
    const file = new URL('./fixtures/pack/assets.json', import.meta.url), raw = fs.readFileSync(file);
    assert.ok(raw.length <= 65536);
    const assets = JSON.parse(raw); pack.validateAssets(assets);
    assert.equal(assets.schema, 'npcm-assets/1'); assert.deepEqual(Object.keys(assets.bodies), ['trial_f', 'trial_m']);
    const entry = assets.bodies.trial_f;
    const uniforms = impostor.npcmImpostorUniforms(assets.impostor[1], entry, { top: '#ffffff' });
    assert.equal(uniforms.bodyRects.value.length, 16);
    assert.deepEqual(uniforms.uvRect.value.toArray(), entry.impostorRects[1].body[0]);
    assert.deepEqual(uniforms.headRect.value.toArray(), entry.impostorRects[1].head.none[0]);
    assert.equal(uniforms.tintTop.value.r, 1);
    assert.ok(uniforms.tintSkin.value.r > 0);
    const source = fs.readFileSync(new URL('../../js/npcm/payload.js', import.meta.url), 'utf8');
    assert.ok(source.includes("import { npc5TextureBytes } from '../npc5/assets.js'"));
    const provides = [
      ['js/npcm/payload.js', "export const NPCM_PAYLOAD_VERSION\\s*=\\s*'npcm-payload/1'"],
      ...['npcmFirstPayload', 'npcmResident', 'npcmPagePlan'].map(name => ['js/npcm/payload.js', `export function ${name}\\b`]),
      ...['npcmImpostorFrame', 'npcmImpostorGeometry', 'npcmImpostorUniforms'].map(name => ['js/npcm/impostor.js', `export function ${name}\\b`]),
      ['tools/npcm/pack.mjs', 'npcm-assets/1'], ['tools/npcm/pack.mjs', 'impostorTint'],
      ['tests/npcm/fixtures/pack/assets.json', '"schema":\\s*"npcm-assets/1"'],
    ];
    for (const [file, pattern] of provides) assert.match(fs.readFileSync(new URL('../../' + file, import.meta.url), 'utf8'), new RegExp(pattern));
    const broken = structuredClone(assets); broken.bodies.trial_m.impostorRects[1].body[0] = [...broken.bodies.trial_f.impostorRects[1].body[0]];
    assert.throws(() => pack.validateAssets(broken), /overlap/i);
    const weakened = structuredClone(assets); weakened.payload[1].first.limit *= 2;
    assert.throws(() => pack.validateAssets(weakened), /budget/i);
    const contaminated = structuredClone(assets); contaminated.startZone = ['trial_f'];
    assert.throws(() => pack.validateAssets(contaminated), /zone/i);
  });
}
