import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { deflateSync, crc32 } from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const moduleUrl = new URL('../../tools/npc5/check_kit.mjs', import.meta.url);
const contractUrl = new URL('../../content/v2/npc5/source_contract.json', import.meta.url);
const exists = fs.existsSync(moduleUrl) && fs.existsSync(contractUrl);

await test('NK1a FEATURE: canonical D4 contract resolves all 80 row/sex/id bindings', () => {
  assert.ok(exists, 'FEATURE NK1a: D4 source contract and 80 canonical row/sex/id look bindings must exist');
});

if (exists) {
  const api = await import(moduleUrl.href);
  const { validateKit, validateBundle, residentBytes, expandPalette, authoredStates } = api;
  const read = p => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
  const digest = b => createHash('sha256').update(b).digest('hex');
  const clone = x => structuredClone(x);
  const contract = read('content/v2/npc5/source_contract.json');
  const pins = read('tests/npc5/fixtures/nk1a/source_pins.json');
  const source = { contract, kit: read('content/v2/look_kit.json'), looks: read('content/v2/npc_looks.json'),
    outfits: read('content/v2/player_outfits.json'), index: read('content/v2/npc_index.json'), files: new Map() };
  for (const f of [...contract.ingestion, ...contract.references]) source.files.set(f.path, fs.readFileSync(path.join(root, f.path)));
  const resultHas = (result, code) => assert.ok(!result.ok && result.errors.some(e => e.code === code), `${code}: ${JSON.stringify(result.errors.slice(0, 12))}`);
  const sourceMutation = (fn, code) => { const s = clone(source); fn(s); resultHas(validateKit(s.contract, s), code); };
  const sourceHash = digest(Buffer.from(JSON.stringify(contract)));
  const names = ['Hips', 'Spine', 'Spine01', 'Spine02', 'neck', 'Head', 'head_end', 'headfront', ...['Left', 'Right'].flatMap(s => ['Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase'].map(n => s + n))];
  const faceMorphs = contract.morphs.face.map(m => m.name), builds = contract.morphs.build.map(m => m.name);

  function glb({ triangles = 1, skin = false, weightSum = 1, morphNames = [], missingJoint = false, secondGrip = false } = {}) {
    const chunks = [], views = [], accessors = []; let size = 0;
    function add(array, componentType, type, count) {
      while (size % 4) { chunks.push(Buffer.alloc(1)); size++; }
      const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
      const view = views.push({ buffer: 0, byteOffset: size, byteLength: bytes.length }) - 1;
      chunks.push(bytes); size += bytes.length;
      return accessors.push({ bufferView: view, componentType, type, count }) - 1;
    }
    const position = add(new Float32Array([0, 0, 0, .02, 0, 0, 0, .02, 0]), 5126, 'VEC3', 3);
    const indices = add(new Uint16Array(Array.from({ length: triangles * 3 }, (_, i) => i % 3)), 5123, 'SCALAR', triangles * 3);
    const primitive = { attributes: { POSITION: position }, indices };
    let bindHash;
    if (skin) {
      primitive.attributes.JOINTS_0 = add(new Uint8Array(12), 5121, 'VEC4', 3);
      primitive.attributes.WEIGHTS_0 = add(new Float32Array([weightSum, 0, 0, 0, weightSum, 0, 0, 0, weightSum, 0, 0, 0]), 5126, 'VEC4', 3);
    }
    primitive.targets = morphNames.map(() => ({ POSITION: add(new Float32Array(9), 5126, 'VEC3', 3) }));
    const mesh = { primitives: [primitive], extras: { targetNames: morphNames }, weights: morphNames.map(() => 0) };
    const nodes = [{ mesh: 0 }], skins = [];
    if (skin) {
      const matrices = new Float32Array(24 * 16);
      for (let i = 0; i < 24; i++) for (const at of [0, 5, 10, 15]) matrices[i * 16 + at] = 1;
      bindHash = digest(Buffer.from(matrices.buffer));
      const bind = add(matrices, 5126, 'MAT4', 24);
      nodes[0].skin = 0;
      nodes.push(...names.map(name => ({ name })));
      if (missingJoint) nodes[24].name = 'UnknownJoint';
      skins.push({ joints: Array.from({ length: 24 }, (_, i) => i + 1), inverseBindMatrices: bind });
    }
    while (size % 4) { chunks.push(Buffer.alloc(1)); size++; }
    if (secondGrip) nodes.push({ name: 'grip_L', translation: [.01, 0, 0] });
    const data = { asset: { version: '2.0' }, buffers: [{ byteLength: size }], bufferViews: views, accessors, meshes: [mesh], nodes, skins,
      scenes: [{ nodes: [0] }], scene: 0 };
    let json = Buffer.from(JSON.stringify(data));
    json = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]);
    const bin = Buffer.concat(chunks), header = Buffer.alloc(12), jHeader = Buffer.alloc(8), bHeader = Buffer.alloc(8);
    header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + json.length + 8 + bin.length, 8);
    jHeader.writeUInt32LE(json.length, 0); jHeader.writeUInt32LE(0x4e4f534a, 4); bHeader.writeUInt32LE(bin.length, 0); bHeader.writeUInt32LE(0x004e4942, 4);
    return { bytes: Buffer.concat([header, jHeader, json, bHeader, bin]), bindHash };
  }
  const file = (files, p, bytes) => { files.set(p, bytes); return { path: p, bytes: bytes.length, sha256: digest(bytes) }; };
  function mips(width, height, bytesPerPixel = 4, layers = 1) {
    const rows = [];
    do { rows.push({ width, height, bytes: width * height * bytesPerPixel * layers }); if (width === 1 && height === 1) break;
      width = Math.max(1, Math.floor(width / 2)); height = Math.max(1, Math.floor(height / 2));
    } while (true);
    return rows;
  }
  function texture(ctx, id, width = 1, height = 1, role = 'mask', format = 'rgba8', layers = 1) {
    const levels = mips(width, height, { r8: 1, rg8: 2, rgb8: 3, rgba8: 4 }[format], layers);
    const bytes = Buffer.alloc(levels.reduce((n, m) => n + m.bytes, 0), 0);
    const t = { id, allocationId: id, width, height, layers, format, role, mips: levels, encoding: 'raw-mips', contentSha256: digest(bytes),
      file: file(ctx.files, `fixtures/nk1a/${id}.raw`, bytes) };
    ctx.manifest.textures.push(t); return t;
  }
  function png(width, height, colourType = 6, raw = Buffer.alloc(width * height * 4)) {
    const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[colourType], stride = width * channels;
    const scanlines = Buffer.alloc((stride + 1) * height);
    for (let y = 0; y < height; y++) raw.copy(scanlines, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
    const header = Buffer.alloc(13); header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = colourType;
    const chunk = (type, data) => { const t = Buffer.from(type), head = Buffer.alloc(4), tail = Buffer.alloc(4); head.writeUInt32BE(data.length); tail.writeUInt32BE(crc32(Buffer.concat([t, data]))); return Buffer.concat([head, t, data, tail]); };
    return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header), chunk('IDAT', deflateSync(scanlines)), chunk('IEND', Buffer.alloc(0))]);
  }
  function context() {
    const ctx = { files: new Map(source.files), manifest: { schema: 'npc5-bundle/1', sourceContractSha256: sourceHash,
      propIds: [], parts: [], textures: [], atlases: [], looks: [], profiles: [] } };
    texture(ctx, 'mask'); texture(ctx, 'luma', 1, 1, 'luma', 'r8'); texture(ctx, 'pattern', 1, 1, 'pattern', 'r8'); texture(ctx, 'impostor', 1, 1, 'impostor');
    return ctx;
  }
  function partPair(ctx, kind, designId, lod = 'l0', triangles = 1, sex = 'MF', extra = {}) {
    const ids = {};
    const skin = ['body', 'face', 'garment', 'classB', 'hair', 'overlay'].includes(kind);
    const morphNames = kind === 'face' ? faceMorphs : ['body', 'garment', 'classB', 'overlay'].includes(kind) ? builds : [];
    if (skin && sex === 'MF') sex = designId.startsWith('FF') || designId.startsWith('HF') || ['G13', 'G14', 'G15', 'N1_body_female'].includes(designId) ? 'F' : 'M';
    for (const variant of ['full', 'lite']) {
      const id = `${kind}_${designId}_${sex}_${lod}_${variant}`;
      const data = glb({ triangles, skin, morphNames, secondGrip: kind === 'prop' && contract.propBindings.find(b => b.id === designId)?.twoHanded, ...extra });
      const p = { id, kind, designId, lod, variant, sex, triangles, sockets: kind === 'prop' ? contract.propBindings.find(b => b.id === designId)?.sockets ?? ['S_RH'] : ['headwear', 'faceAccessory'].includes(kind) ? [kind === 'headwear' ? 'S_HEAD_TOP' : 'S_FACE'] : [],
        textureIds: kind === 'garment' ? ['mask', 'luma'] : ['mask'], morphs: {}, morphNames, ...(skin ? { skin: { inverseBindSha256: data.bindHash, jointNames: names } } : {}),
        twinId: `${kind}_${designId}_${sex}_${lod}_${variant === 'full' ? 'lite' : 'full'}`, file: file(ctx.files, `fixtures/nk1a/${id}.glb`, data.bytes) };
      ctx.manifest.parts.push(p); ids[variant] = id;
    }
    if (kind === 'prop' && !ctx.manifest.propIds.includes(designId)) ctx.manifest.propIds.push(designId);
    return ids;
  }
  function profile(ctx, tier = 0) {
    const textureIds = ctx.manifest.textures.map(t => t.id), payload = [...ctx.manifest.parts.map(p => p.file), ...ctx.manifest.textures.map(t => t.file)];
    return { id: `T${tier}`, tier, textureIds, heroTextureIds: [], transitionTextureIds: [], heroCount: 0,
      heroLruReserveBytes: contract.textureProfiles.heroLruMaxBytes[tier], heroInstances: [], partIds: ctx.manifest.parts.map(p => p.id), payloadFiles: payload };
  }
  function run(ctx, mode = 'family') { return validateBundle(ctx.manifest, { ...source, files: ctx.files, mode }); }
  function family(kind = 'prop', designId = 'kettle', lod = 'l0', triangles = 1, sex = 'MF', extra) {
    const ctx = context(); partPair(ctx, kind, designId, lod, triangles, sex, extra); ctx.manifest.profiles.push(profile(ctx)); return ctx;
  }
  function withLook(row = 1, triangles = 0) {
    const ctx = context(), l = source.looks.npcs.find(l => l.n === row), by = new Map();
    const states = authoredStates(l, source.kit).map(state => {
      const parts = { full: { l0: [], l1: [] }, lite: { l0: [], l1: [] } };
      for (const lod of ['l0', 'l1']) for (const r of state.parts) {
        const key = `${r.kind}/${r.designId}/${lod}`;
        if (!by.has(key)) by.set(key, partPair(ctx, r.kind, r.designId, lod, triangles, l.sex));
        const ids = by.get(key); for (const variant of ['full', 'lite']) parts[variant][lod].push(ids[variant]);
      }
      return { key: state.key, parts };
    });
    ctx.manifest.looks.push({ id: contract.bindings.find(b => b.row === row).canonicalId, d4Id: l.id, states });
    ctx.manifest.profiles.push(profile(ctx)); return ctx;
  }
  function rewriteTriangles(ctx, p, triangles, extra = {}) {
    p.triangles = triangles;
    const data = glb({ triangles, skin: !!p.skin, morphNames: p.morphNames, secondGrip: p.kind === 'prop' && contract.propBindings.find(b => b.id === p.designId)?.twoHanded, ...extra });
    p.file = file(ctx.files, p.file.path, data.bytes); if (p.skin) p.skin.inverseBindSha256 = data.bindHash;
    for (const profile of ctx.manifest.profiles) profile.payloadFiles = profile.payloadFiles.map(f => f.path === p.file.path ? p.file : f);
  }
  function setDesignTriangles(ctx, kind, id, lod, triangles) {
    for (const p of ctx.manifest.parts.filter(p => p.kind === kind && p.designId === id && p.lod === lod)) rewriteTriangles(ctx, p, triangles);
  }

  await test('source exports are pure, inert and behaviorally valid', () => {
    for (const name of ['validateKit', 'validateBundle', 'residentBytes']) assert.equal(typeof api[name], 'function', name);
    assert.equal(validateKit(contract, source).ok, true, JSON.stringify(validateKit(contract, source).errors));
    assert.deepEqual(validateKit(contract, source), validateKit(contract, source));
    assert.equal(residentBytes([]), 0);
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', `import fs from 'node:fs'; import fsp from 'node:fs/promises'; import cp from 'node:child_process'; const code=fs.readFileSync(new URL(${JSON.stringify(moduleUrl.href)}),'utf8'); const no=()=>{throw Error('import-side-effect')}; for(const k of ['readFileSync','writeFileSync','mkdirSync'])fs[k]=no;for(const k of ['readFile','writeFile','mkdir'])fsp[k]=no;for(const k of ['spawn','spawnSync','exec','execSync','execFile','execFileSync'])cp[k]=no;globalThis.fetch=no;await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));`], { cwd: root, encoding: 'utf8', timeout: 10000 });
    assert.equal(r.status, 0, r.stderr);
  });

  await test('all 80 joins use numeric row, canonical id, sex, zone, legacyIds and D4 aliases', () => {
    assert.equal(contract.bindings.length, 80);
    for (const b of contract.bindings) {
      const row = source.index.rows.find(r => r.row === b.row), l = source.looks.npcs.find(l => l.n === b.row);
      assert.equal(b.canonicalId, row.id); assert.equal(b.d4Id, l.id); assert.equal(row.gender, l.sex.toLowerCase());
      assert.equal(b.sex, l.sex); assert.equal(b.zone, row.zone); assert.equal(b.zone, l.zone);
      assert.deepEqual(b.aliases, l.extra.alias ?? []); assert.deepEqual(b.legacyIds, row.legacyIds); assert.deepEqual(b.legacyRefs, row.legacyRefs);
    }
    assert.deepEqual(contract.bindings[0].aliases, ['linh_sang', 'linh_toi']);
    assert.equal(contract.bindings[39].d4Id, 'florist'); assert.deepEqual(contract.bindings[39].legacyIds, ['39']);
    const renamed = clone(source); renamed.index.rows.forEach(r => { r.name = { vi: 'changed', en: 'changed' }; });
    const changedIndex = Buffer.from(JSON.stringify(renamed.index)); renamed.files.set('content/v2/npc_index.json', changedIndex);
    Object.assign(renamed.contract.references.find(f => f.path === 'content/v2/npc_index.json'), { sha256: digest(changedIndex), bytes: changedIndex.length });
    assert.equal(validateKit(renamed.contract, renamed).ok, true, 'names must not be join keys');
    for (const n of Array.from({ length: 80 }, (_, i) => i)) {
      sourceMutation(s => { s.contract.bindings[n].canonicalId = 'npc.n00_wrong'; }, 'ROW_BINDING');
      sourceMutation(s => { s.contract.bindings[n].sex = 'wrong'; }, 'ROW_BINDING');
    }
    sourceMutation(s => { s.index.rows[0].gender = 'm'; }, 'ROW_BINDING');
    sourceMutation(s => { s.index.rows[0].zone = 'K8'; }, 'ROW_BINDING');
    sourceMutation(s => { s.looks.npcs[0].extra.alias = ['unknown']; }, 'LEGACY_ALIAS');
    sourceMutation(s => { s.contract.bindings[1].row = 1; }, 'ROW_BINDING');
  });

  await test('original three JSON, SPEC and all 19 SVG bytes equal immutable input pins; generator identities pinned', () => {
    assert.equal(contract.base, 'db4c65342915a201f57719c45085fccb9be826f1', 'initial BOX BASE remains pinned across contract rebuilds');
    assert.deepEqual(contract.sources, pins.sources); assert.deepEqual(contract.ingestion, pins.ingestion);
    assert.equal(contract.sources.length, 27); assert.equal(contract.generator.sources.length, 3); assert.equal(contract.generator.outputs.length, 24);
    assert.deepEqual(contract.generator.sources, pins.sources.filter(p => p.path.startsWith('D4/src/')).map(p => p.path));
    assert.deepEqual(contract.generator.outputs, pins.sources.filter(p => !p.path.startsWith('D4/src/')).map(p => p.path));
    for (const pin of pins.ingestion) {
      const bytes = fs.readFileSync(path.join(root, pin.path)); assert.equal(digest(bytes), pin.sha256, pin.path); assert.equal(bytes.length, pin.bytes, pin.path);
      const original = pins.sources.find(p => p.path === pin.source); assert.equal(digest(bytes.toString('utf8').replaceAll('\r\n', '\n')), original.lfSha256, pin.path);
    }
    assert.equal(pins.ingestion.filter(p => p.path.endsWith('.svg')).length, 19);
    sourceMutation(s => { s.files.set(s.contract.ingestion[0].path, Buffer.from('changed')); }, 'HASH_MISMATCH');
    sourceMutation(s => { s.contract.sources[0].sha256 = '0'.repeat(64); }, 'SOURCE_HASH');
  });

  await test('catalogue, exact sockets, morph ranges and 16 shader slots include prop material slots 13..15', () => {
    assert.equal(contract.propCount, 69); assert.deepEqual(contract.propIds, source.kit.props.map(p => p.id));
    for (const [table, expected] of Object.entries({ faces: 32, hair: 26, garments: 19, overlays: 26, foot: 9, head: 16, faceAcc: 5, props: 69 })) assert.equal(contract.catalogue[table].length, expected);
    assert.equal(source.looks.slots.length, 13); assert.equal(contract.palette.slots.length, 16);
    assert.deepEqual(contract.palette.slots.map(s => s.index), Array.from({ length: 16 }, (_, i) => i));
    assert.equal(contract.sockets.length, 12); assert.deepEqual(contract.sockets[0], { id: 'S_HEAD_TOP', bone: 'Head', offset: [0, .115, .005] });
    for (const l of source.looks.npcs) {
      const expanded = expandPalette(l, source.kit); assert.equal(expanded.length, 16); assert.ok(expanded.every(h => /^#[A-Fa-f0-9]{6}$/.test(h)));
      assert.deepEqual(contract.palette.looks.find(p => p.row === l.n).hex, expanded);
      if (l.prop) assert.deepEqual(expanded.slice(13), source.kit.props.find(p => p.id === l.prop).slots13to15);
    }
    const two = source.looks.npcs.find(l => l.prop2); assert.equal(two.n, 78);
    assert.deepEqual(expandPalette(two, source.kit, two.prop2).slice(13), source.kit.props.find(p => p.id === two.prop2).slots13to15);
    sourceMutation(s => { s.contract.sockets[0].offset[0] += .001; }, 'SOCKET_CONTRACT');
    sourceMutation(s => { s.contract.sockets.push(clone(s.contract.sockets[0])); }, 'DUPLICATE_OR_INVALID_ID');
    sourceMutation(s => { s.contract.propBindings[0].sockets = ['S_UNKNOWN']; }, 'PROP_SOCKET_BINDINGS');
    sourceMutation(s => { s.kit.faces[0].morphs.jawW = .8001; }, 'MORPH_RANGE');
    sourceMutation(s => { s.kit.faces[0].morphs.eyeH = -.01; }, 'MORPH_RANGE');
    sourceMutation(s => { s.contract.morphs.faceSculptLimitMm.jawW = 80; }, 'MORPH_CONTRACT');
    sourceMutation(s => { s.contract.textureProfiles.hero.garmentMask = 1; }, 'TEXTURE_PROFILE_TABLES');
    sourceMutation(s => { s.contract.textureProfiles.formats.PartTint.slots.prop = [0, 1, 2, 3]; }, 'TEXTURE_PROFILE_TABLES');
    sourceMutation(s => { s.contract.palette.looks[0].hex.pop(); }, 'PALETTE_VALUES');
  });

  await test('section 10 rule 1: each zone has unique face, hair+colour, signature prop, garment+top', () => {
    sourceMutation(s => { s.looks.npcs[1].face = s.looks.npcs[0].face; }, 'ZONE_FACE');
    sourceMutation(s => { Object.assign(s.looks.npcs[1], { hair: s.looks.npcs[0].hair, hairColour: s.looks.npcs[0].hairColour }); }, 'ZONE_HAIR_COLOUR');
    sourceMutation(s => { s.looks.npcs[1].prop = s.looks.npcs[0].prop; }, 'ZONE_PROP');
    sourceMutation(s => { s.looks.npcs[1].garment = s.looks.npcs[0].garment; s.looks.npcs[1].palette.top = s.looks.npcs[0].palette.top; }, 'ZONE_GARMENT_TOP');
  });
  await test('section 10 rule 2: global sex/face/hair/hairColour/skin identity is unique', () => {
    sourceMutation(s => { for (const k of ['sex', 'face', 'hair', 'hairColour', 'skin']) s.looks.npcs[10][k] = s.looks.npcs[0][k]; }, 'GLOBAL_IDENTITY');
  });
  await test('section 10 rule 3: authored silhouette+colour at 30m/390px is required', () => {
    sourceMutation(s => { s.looks.npcs[0].signature = ''; }, 'SIGNATURE');
    sourceMutation(s => { s.contract.recognition[0].silhouette = { kind: 'prop', designId: 'unknown' }; }, 'SIGNATURE');
    sourceMutation(s => { s.contract.recognition[0].colour = 'unknown'; }, 'SIGNATURE');
    sourceMutation(s => { s.contract.recognition[0].distanceM = 29; }, 'SIGNATURE');
    sourceMutation(s => { s.contract.recognition[0].phoneWidthPx = 391; }, 'SIGNATURE');
  });
  await test('section 10 rule 4: recalculate max(top/overlays/headwear/half trim) >=0.08 or valid authored cue', () => {
    const dark = s => { const l = s.looks.npcs[0]; l.palette.top = 'c-black-soft'; l.palette.trim = 'c-black-soft'; l.overlays.forEach(o => { o.colour = 'c-black-soft'; }); l.head = { id: 'W03', colour: 'c-black-soft' }; l.nightL = 1; };
    sourceMutation(dark, 'NIGHT_LUMINANCE');
    sourceMutation(s => { dark(s); s.contract.recognition[0].nightCues = [{ type: 'lit', partId: 'phone', authored: true }]; }, 'NIGHT_LUMINANCE');
    const s = clone(source); dark(s); s.looks.npcs[0].extra.nightProp = 'flashlight'; s.contract.recognition[0].nightCues = [{ type: 'lit', partId: 'flashlight', authored: true }];
    assert.ok(!validateKit(s.contract, s).errors.some(e => e.code === 'NIGHT_LUMINANCE'));
    const trim = clone(source); dark(trim); trim.looks.npcs[0].palette.trim = 'c-sun';
    assert.ok(!validateKit(trim.contract, trim).errors.some(e => e.code === 'NIGHT_LUMINANCE'), 'half-weight trim contributes');
  });
  await test('section 10 rule 5: 20 player cosmetics preserve player identity, empty gameplay modifiers, advisory ranges', () => {
    assert.deepEqual(source.outfits.gameplay_modifiers, {}); assert.equal(source.outfits.cosmetic_only, true); assert.equal(source.outfits.outfits.length, 20);
    assert.equal(contract.consumer.G2.lookIdRanges.status, 'advisory; G0 allocation required');
    assert.equal(contract.consumer.G18.originCosmetics.length, 6);
    for (const field of ['face', 'hair', 'skin', 'identityFromNpc']) sourceMutation(s => { s.outfits.outfits[0][field] = source.looks.npcs[0].face; }, 'PLAYER_IDENTITY_COPY');
    sourceMutation(s => { s.outfits.outfits[0].thoCa.identity = { skin: 'SK1' }; }, 'PLAYER_IDENTITY_COPY');
    sourceMutation(s => { s.outfits.gameplay_modifiers.speed = 1; }, 'COSMETIC_ONLY');
    sourceMutation(s => { s.outfits.outfits[0].gameplay_modifiers = { speed: 1 }; }, 'COSMETIC_ONLY');
    sourceMutation(s => { s.contract.consumer.G2.gameplay_modifiers.speed = 1; }, 'CONSUMER_CONTRACT');
    sourceMutation(s => { s.contract.units.skinJoints = 55; }, 'UNITS');
  });

  await test('all authored state combinations include cold/rain/riding/ceremony/night and both props', () => {
    for (const l of source.looks.npcs) assert.deepEqual(contract.bindings.find(b => b.row === l.n).authoredStates, authoredStates(l, source.kit).map(s => s.key));
    const tri = authoredStates(source.looks.npcs[77], source.kit).find(s => s.key === 'WORK'); assert.deepEqual(tri.parts.filter(p => p.kind === 'prop').map(p => p.designId), ['helmet_hand', 'booklet']);
    assert.ok(authoredStates(source.looks.npcs[61], source.kit).some(s => s.key.includes('CEREMONY') && s.parts.some(p => p.kind === 'classB' && p.designId === 'G19')));
    assert.ok(authoredStates(source.looks.npcs[51], source.kit).some(s => s.key.includes('NIGHT') && s.parts.some(p => p.designId === 'flashlight')));
    assert.ok(authoredStates(source.looks.npcs[0], source.kit).some(s => s.key.includes('COLD+RAIN+RIDING')));
    const ctx = withLook(78); assert.equal(run(ctx).ok, true, JSON.stringify(run(ctx).errors));
    ctx.manifest.looks[0].states.pop(); resultHas(run(ctx), 'STATE_COVERAGE');
  });

  await test('valid family manifest measures GLB geometry, skin and texture bytes; only subset attestation', () => {
    const ctx = family(); const r = run(ctx); assert.equal(r.ok, true, JSON.stringify(r.errors)); assert.equal(r.attestation, 'family-subset');
    const rig = family('garment', 'G01'); assert.equal(run(rig).ok, true, JSON.stringify(run(rig).errors));
    resultHas(run(ctx, 'bundle'), 'BUNDLE_LOOK_COVERAGE');
    resultHas(run(ctx, 'pilot'), 'PILOT_COVERAGE'); resultHas(run(ctx, 'world'), 'WORLD_EVIDENCE');
  });

  await test('NK1aFU family minimum: texture-only families pass without tier profiles', () => {
    const ctx = context(), r = run(ctx);
    assert.equal(r.ok, true, JSON.stringify(r.errors));
    assert.equal(r.attestation, 'family-subset');
    assert.deepEqual(r.metrics, { looks: [], profiles: 0, declaredTextureBytes: 10 });
    const omitted = context(); delete omitted.manifest.profiles;
    assert.deepEqual(run(omitted), r, 'family profiles may be omitted or empty');
    const withProfile = context(); withProfile.manifest.profiles.push(profile(withProfile));
    assert.equal(run(withProfile).ok, true, JSON.stringify(run(withProfile).errors));
    assert.equal(run(withProfile).metrics.profiles[0].residentBytes, 10);
  });

  await test('NK1aFU family minimum: part-only families pass without tier profiles', async t => {
    for (const [kind, id] of [['prop', 'kettle'], ['garment', 'G01']]) await t.test(kind, () => {
      const ctx = context(); partPair(ctx, kind, id);
      const r = run(ctx);
      assert.equal(r.ok, true, JSON.stringify(r.errors));
      assert.equal(r.attestation, 'family-subset');
      assert.deepEqual(r.metrics, { looks: [], profiles: 0, declaredTextureBytes: 10 });
      assert.ok(ctx.manifest.parts.length, 'parts retain their required tint textures');
    });
  });

  await test('NK1aFU family minimum: empty parts and textures still fail EMPTY_FAMILY', () => {
    const ctx = context(); ctx.manifest.textures = [];
    const r = run(ctx); resultHas(r, 'EMPTY_FAMILY');
    assert.deepEqual(r.errors.map(e => e.code), ['EMPTY_FAMILY']);
    assert.deepEqual(r.metrics, { looks: [], profiles: 0, declaredTextureBytes: 0 });
    assert.equal(r.attestation, null);
  });

  await test('NK1aFU family minimum: texture checks still reject every violation without parts or profiles', async t => {
    const mutations = [
      ['missing mip', ctx => { texture(ctx, 'mipped', 4, 4).mips.pop(); }, 'MIP_CHAIN'],
      ['overlapping atlas', ctx => {
        const atlas = texture(ctx, 'atlas', 16, 16); atlas.samplerMaxLevel = 1;
        ctx.manifest.atlases.push({ id: 'A', textureId: atlas.id, maxMip: 1, tiles: [
          { id: 'one', mips: [{ x: 1, y: 1, width: 4, height: 4, gutter: 1 }, { x: 1, y: 1, width: 2, height: 2, gutter: 1 }] },
          { id: 'two', mips: [{ x: 9, y: 1, width: 4, height: 4, gutter: 1 }, { x: 3, y: 1, width: 2, height: 2, gutter: 1 }] },
        ] });
      }, 'ATLAS_OVERLAP'],
      ['missing gutter', ctx => {
        const atlas = texture(ctx, 'atlas', 4, 4); atlas.samplerMaxLevel = 0;
        ctx.manifest.atlases.push({ id: 'A', textureId: atlas.id, maxMip: 0,
          tiles: [{ id: 'one', mips: [{ x: 1, y: 1, width: 1, height: 1, gutter: 0 }] }] });
      }, 'ATLAS_GUTTER_OR_MIP'],
      ['file hash', ctx => { ctx.manifest.textures[0].file.sha256 = '0'.repeat(64); }, 'HASH_MISMATCH'],
      ['content hash', ctx => { ctx.manifest.textures[0].contentSha256 = '0'.repeat(64); }, 'TEXTURE_HASH'],
      ['file bytes', ctx => { ctx.manifest.textures[0].file.bytes++; }, 'HASH_MISMATCH'],
      ['unsafe path', ctx => { ctx.manifest.textures[0].file.path = '../escape.raw'; }, 'UNSAFE_PATH'],
      ['duplicate id', ctx => { ctx.manifest.textures.push(clone(ctx.manifest.textures[0])); }, 'DUPLICATE_OR_INVALID_ID'],
      ['conflicting allocation', ctx => {
        const copy = texture(ctx, 'mask_copy', 2, 2); copy.allocationId = 'mask';
      }, 'ALLOCATION_CONFLICT'],
    ];
    for (const [label, mutate, code] of mutations) await t.test(label, () => {
      const ctx = context(); mutate(ctx);
      const r = run(ctx); resultHas(r, code);
      assert.equal(r.attestation, null);
      assert.ok(r.errors.every(e => !['EMPTY_FAMILY', 'PROFILE_COVERAGE'].includes(e.code)), JSON.stringify(r.errors));
      resultHas(run(ctx, 'bundle'), 'BUNDLE_LOOK_COVERAGE');
    });
  });

  await test('NK1aFU family minimum: parts keep geometry, skin, morph, hash, twin and triangle checks', async t => {
    const cases = [
      ['part hash', () => { const ctx = family(); ctx.manifest.parts[0].file.sha256 = '0'.repeat(64); return ctx; }, 'HASH_MISMATCH'],
      ['skin', () => family('garment', 'G01', 'l0', 1, 'M', { weightSum: .99 }), 'SKIN_WEIGHT_SUM'],
      ['morph', () => { const ctx = family('garment', 'G01'); ctx.manifest.parts[0].morphs.build_slim = .71; return ctx; }, 'MORPH_RANGE'],
      ['measured triangles', () => { const ctx = family(); ctx.manifest.parts[0].triangles++; return ctx; }, 'TRIANGLE_MEASUREMENT'],
      ['kit row cap', () => family('prop', 'kettle', 'l0', 10000), 'PART_TRIANGLE_CAP'],
      ['category cap', () => family('garment', 'G01', 'l0', 3001), 'CATEGORY_TRIANGLE_CAP'],
      ['missing twin', () => { const ctx = family(); ctx.manifest.parts.pop(); return ctx; }, 'MISSING_TWIN'],
    ];
    for (const [label, make, code] of cases) await t.test(label, () => {
      const ctx = make(); ctx.manifest.profiles = [];
      const r = run(ctx); resultHas(r, code);
      assert.ok(r.errors.every(e => e.code !== 'PROFILE_COVERAGE'), JSON.stringify(r.errors));
    });
  });

  await test('NK1aFU family minimum: allocation identity counts shared textures once and separate copies over 96 MiB', () => {
    const ctx = context(), cap = 96 * 1048576;
    ctx.manifest.textures = [];
    // One compact PNG has a 1 MiB base plus its mip chain; declarations share
    // the same encoded buffer so the regression needs no large binary fixture.
    const t = texture(ctx, 'large', 512, 512), encoded = png(512, 512);
    t.encoding = 'png'; t.mipGeneration = 'complete-gpu-chain';
    t.file = file(ctx.files, 'fixtures/nk1a/large.png', encoded); t.contentSha256 = digest(encoded);
    const size = 1398100; assert.equal(residentBytes([t]), size);
    for (let i = 1; i < 72; i++) ctx.manifest.textures.push({ ...t, id: `copy_${i}`, allocationId: `copy_${i}` });
    texture(ctx, 'cap_tail', 1, 1, 'other', 'r8', cap - size * 72);
    ctx.manifest.textures.push({ ...t, id: 'shared_alias' });
    const valid = run(ctx);
    assert.equal(valid.ok, true, JSON.stringify(valid.errors));
    assert.deepEqual(valid.metrics, { looks: [], profiles: 0, declaredTextureBytes: cap });
    ctx.manifest.textures.push({ ...t, id: 'extra_allocation', allocationId: 'extra_allocation' });
    const r = run(ctx); resultHas(r, 'RESIDENT_TEXTURE_CAP');
    assert.deepEqual(r.errors, [{ code: 'RESIDENT_TEXTURE_CAP', path: 'textures', detail: { actual: cap + size, cap } }]);
    assert.equal(r.metrics.declaredTextureBytes, cap + size);
    resultHas(run(ctx, 'bundle'), 'PROFILE_COVERAGE');
  });

  await test('NK1aFU family minimum: declared texture budget rejects exactly T3 cap +1 byte', () => {
    const ctx = context(), cap = 96 * 1048576;
    texture(ctx, 'resident_extra', 1, 1, 'other', 'r8', cap - 10 + 1);
    const r = run(ctx); resultHas(r, 'RESIDENT_TEXTURE_CAP');
    assert.deepEqual(r.errors, [{ code: 'RESIDENT_TEXTURE_CAP', path: 'textures', detail: { actual: cap + 1, cap } }]);
    assert.equal(r.metrics.declaredTextureBytes, cap + 1);
  });

  await test('NK1aFU family minimum: bundle, pilot and world retain mandatory profiles and coverage', async t => {
    for (const parts of [false, true]) for (const mode of ['bundle', 'pilot', 'world']) await t.test(`${mode}/${parts ? 'parts' : 'textures'}`, () => {
      const ctx = context(); if (parts) partPair(ctx, 'prop', 'kettle');
      ctx.manifest.worldEvidence = { renderer: 'fixture-renderer' };
      const r = run(ctx, mode); resultHas(r, 'PROFILE_COVERAGE');
      assert.equal(r.attestation, null);
      if (mode === 'pilot') resultHas(r, 'PILOT_COVERAGE');
      if (mode === 'bundle') for (const code of ['BUNDLE_LOOK_COVERAGE', 'BUNDLE_PART_COVERAGE', 'MISSING_PROP']) resultHas(r, code);
    });
    for (const mode of ['family', 'bundle', 'pilot', 'world']) await t.test(`${mode}/invalid profiles`, () => {
      const ctx = context(); ctx.manifest.profiles = null; resultHas(run(ctx, mode), 'BUNDLE_ARRAYS');
    });
    const ctx = family(); ctx.manifest.profiles[0].payloadFiles = [];
    resultHas(run(ctx), 'UNCOUNTED_PAYLOAD');
  });

  await test('NK1aFU family minimum: CLI preserves receipt shape and exits 0 or 1 for family manifests', async t => {
    const cases = [
      ['texture-only', context, 0],
      ['part-only', () => { const ctx = context(); partPair(ctx, 'prop', 'kettle'); return ctx; }, 0],
      ['empty', () => { const ctx = context(); ctx.manifest.textures = []; return ctx; }, 1, 'EMPTY_FAMILY'],
      ['bad hash', () => { const ctx = context(); ctx.manifest.textures[0].file.sha256 = '0'.repeat(64); return ctx; }, 1, 'HASH_MISMATCH'],
    ];
    for (const [label, make, status, code] of cases) await t.test(label, () => {
      const ctx = make();
      // Supply fixture buffers to the CLI reader in memory and capture its
      // writes, keeping all synthetic GLB/texture bytes off disk and Git.
      const script = `import fs from 'node:fs/promises'; import { pathToFileURL } from 'node:url'; import { syncBuiltinESMExports } from 'node:module';
        const { manifest, entries, modulePath } = JSON.parse(process.argv[1]);
        const files = new Map(entries.map(([p, b]) => [p, Buffer.from(b, 'base64')]));
        const readFile = fs.readFile.bind(fs), lstat = fs.lstat.bind(fs);
        fs.readFile = async (p, ...args) => p === 'MANIFEST.json' || p.endsWith('/MANIFEST.json') ? JSON.stringify(manifest) : files.has(p) ? files.get(p) : readFile(p, ...args);
        fs.lstat = async p => [...files.keys()].some(f => f === p || f.startsWith(p + '/')) ? { isSymbolicLink: () => false } : lstat(p);
        fs.mkdir = async () => {};
        fs.writeFile = async (_p, data) => process.stderr.write('RECEIPT:' + data);
        syncBuiltinESMExports();
        process.argv = [process.execPath, modulePath, '--mode', 'family', '--input', 'MANIFEST.json', '--out', 'RECEIPT.json'];
        await import(pathToFileURL(modulePath).href);`;
      const entries = [...ctx.files].filter(([p]) => p.startsWith('fixtures/nk1a/')).map(([p, bytes]) => [path.join(root, p), Buffer.from(bytes).toString('base64')]);
      const r = spawnSync(process.execPath, ['--input-type=module', '-e', script,
        JSON.stringify({ manifest: ctx.manifest, entries, modulePath: fileURLToPath(moduleUrl) })], { cwd: root, encoding: 'utf8', timeout: 15000 });
      assert.equal(r.status, status, r.stderr);
      assert.match(r.stderr, /^RECEIPT:/);
      const receipt = JSON.parse(r.stderr.slice('RECEIPT:'.length));
      assert.deepEqual(Object.keys(receipt), ['ok', 'errors', 'metrics', 'attestation']);
      assert.deepEqual(JSON.parse(r.stdout), { ok: status === 0, mode: 'family', errors: receipt.errors.length, attestation: status === 0 ? 'family-subset' : null });
      if (code) resultHas(receipt, code);
      else assert.deepEqual(receipt.metrics, { looks: [], profiles: 0, declaredTextureBytes: 10 });
    });
  });

  await test('every numeric lower kit-row cap rejects +1 triangle, including hero and class B', async t => {
    const rows = contract.partBudgets.filter(p => p.cap !== null);
    assert.ok(rows.length > 350);
    for (const row of rows) {
      await t.test(`${row.kind}/${row.designId}/${row.lod} cap=${row.cap}`, () => {
        const ctx = family(row.kind, row.designId, row.lod, row.cap + 1, row.designId.startsWith('FF') || row.designId.startsWith('HF') || ['G13', 'G14', 'G15'].includes(row.designId) ? 'F' : 'MF');
        resultHas(run(ctx), 'PART_TRIANGLE_CAP');
      });
    }
  });

  await test('each section 8 category rejects +1 triangle; footwear/face accessories/second prop share totals', async t => {
    const rows = [{ row: 1, category: 'bodyHead', parts: [['body', 'N1_body_female', 2001]], lod: 'l0' },
      { row: 1, category: 'garment', parts: [['garment', 'G05', 3000], ['footwear', 'F07', 1]], lod: 'l0' },
      { row: 14, category: 'classB', parts: [['classB', 'G13', 601]], lod: 'l0' },
      { row: 1, category: 'hair', parts: [['hair', 'HF12', 1201]], lod: 'l0' },
      { row: 1, category: 'overlays', parts: [['overlay', 'O17', 501], ['overlay', 'O20', 500]], lod: 'l0' },
      { row: 20, category: 'headwearFace', parts: [['headwear', 'helmet', 300], ['faceAccessory', 'E03', 1]], lod: 'l0' },
      { row: 78, category: 'props', parts: [['prop', 'helmet_hand', 400], ['prop', 'booklet', 1]], lod: 'l0' },
      { row: 1, category: 'bodyHead', parts: [['body', 'N1_body_female', 501]], lod: 'l1' },
      { row: 1, category: 'garment', parts: [['garment', 'G05', 800], ['footwear', 'F07', 1]], lod: 'l1' },
      { row: 1, category: 'hair', parts: [['hair', 'HF12', 201]], lod: 'l1' },
      { row: 1, category: 'overlays', parts: [['overlay', 'O17', 126], ['overlay', 'O20', 125]], lod: 'l1' },
      { row: 20, category: 'headwearFace', parts: [['headwear', 'helmet', 150], ['faceAccessory', 'E03', 1]], lod: 'l1' },
      { row: 78, category: 'props', parts: [['prop', 'helmet_hand', 100], ['prop', 'booklet', 1]], lod: 'l1' }];
    for (const row of rows) await t.test(`${row.lod}/${row.category}`, () => {
      const ctx = withLook(row.row); for (const [kind, id, count] of row.parts) setDesignTriangles(ctx, kind, id, row.lod, count);
      const r = run(ctx); assert.ok(r.errors.some(e => e.code === 'CATEGORY_TRIANGLE_CAP' && e.detail.category === row.category && e.detail.actual === e.detail.cap + 1), JSON.stringify(r.errors));
    });
    for (const [lod, cap] of Object.entries(contract.budgets.assembled)) await t.test(`${lod} assembled ${cap}+1`, () => {
      const ctx = withLook(14); setDesignTriangles(ctx, 'body', 'N1_body_female', lod, cap + 1); resultHas(run(ctx), 'ASSEMBLED_TRIANGLE_CAP');
    });
    assert.equal(contract.partBudgets.find(r => r.kind === 'faceAccessory' && r.lod === 'l0').cap, null);
    assert.equal(contract.budgets.categories.l1.classB, null);
    assert.equal(contract.partBudgets.find(r => r.kind === 'prop' && r.designId === 'phone' && r.lod === 'l1').cap, 0, 'D4 section8 drops props <0.3m');
    assert.equal(contract.partBudgets.find(r => r.kind === 'prop' && r.designId === 'helmet_hand' && r.lod === 'l1').cap, null, 'external geometry size must not be invented');
    const ctx = withLook(20); setDesignTriangles(ctx, 'faceAccessory', 'E03', 'l0', 301); resultHas(run(ctx), 'CATEGORY_TRIANGLE_CAP');
  });


  await test('complete synthetic bundle resolves every catalogue design, sex, twin, state and tier', () => {
    // Tiny in-memory geometry proves validation behavior, never real NPC assets.
    const ctx = context(), keys = new Map();
    function ensure(kind, id, sex, lod) {
      const key = `${kind}/${id}/${sex}/${lod}`;
      if (!keys.has(key)) {
        const dropped = contract.partBudgets.find(p => p.kind === kind && p.designId === id && p.lod === lod)?.cap === 0;
        const ids = partPair(ctx, kind, id, lod, dropped ? 0 : 1, sex);
        if (dropped) for (const p of ctx.manifest.parts.filter(p => Object.values(ids).includes(p.id))) p.representation = 'dropped';
        keys.set(key, ids);
      }
      return keys.get(key);
    }
    const tableKinds = { faces: 'face', hair: 'hair', garments: 'garment', overlays: 'overlay', foot: 'footwear', head: 'headwear', faceAcc: 'faceAccessory', props: 'prop' };
    for (const [table, kind] of Object.entries(tableKinds)) for (const design of source.kit[table]) {
      const sexes = kind === 'face' ? [design.id[1]] : kind === 'hair' ? [design.sex] : kind === 'garment' ? [...design.sexes] : ['M', 'F'];
      for (const sex of sexes) for (const lod of ['hero', 'l0', 'l1']) ensure(kind, design.id, sex, lod);
    }
    for (const sex of ['M', 'F']) for (const lod of ['hero', 'l0', 'l1']) { ensure('body', `N1_body_${sex === 'M' ? 'male' : 'female'}`, sex, lod); ensure('headwear', 'helmet', sex, lod); }
    for (const id of ['G13', 'G14', 'G15', 'G19', 'G09_tied']) for (const sex of ['G13', 'G14', 'G15'].includes(id) ? ['F'] : id === 'G19' ? ['M'] : ['M', 'F']) for (const lod of ['hero', 'l0', 'l1']) ensure('classB', id, sex, lod);
    for (const l of source.looks.npcs) {
      const states = authoredStates(l, source.kit).map(state => {
        const parts = { full: { l0: [], l1: [] }, lite: { l0: [], l1: [] } };
        for (const r of state.parts) for (const lod of ['l0', 'l1']) {
          const ids = ensure(r.kind, r.designId, l.sex, lod);
          for (const variant of ['full', 'lite']) parts[variant][lod].push(ids[variant]);
        }
        return { key: state.key, parts };
      });
      ctx.manifest.looks.push({ id: contract.bindings.find(b => b.row === l.n).canonicalId, d4Id: l.id, states });
    }
    const pages = new Map();
    for (const table of contract.textureProfiles.tables) for (const width of new Set(table.widthByTier.filter(Boolean))) {
      const id = `${table.name}_${width}`, t = texture(ctx, id, width, width, table.name === 'impostor' ? 'impostor' : 'mask');
      const encoded = png(width, width, 6, Buffer.alloc(width * width * 4));
      t.encoding = 'png'; t.mipGeneration = 'complete-gpu-chain'; t.contentSha256 = digest(encoded); t.file = file(ctx.files, `fixtures/nk1a/${id}.png`, encoded);
      t.samplerMaxLevel = 0; pages.set(id, t);
      if (table.name !== 'impostor') ctx.manifest.atlases.push({ id, textureId: id, maxMip: 0, tiles: [{ id: 'fixture', mips: [{ x: 1, y: 1, width: 1, height: 1, gutter: 1 }] }] });
    }
    ctx.manifest.profiles = Array.from({ length: 4 }, (_, tier) => {
      const pages = Object.fromEntries(contract.textureProfiles.tables.filter(t => t.widthByTier[tier]).map(t => [t.name, `${t.name}_${t.widthByTier[tier]}`]));
      return { ...profile(ctx, tier), initialLookId: contract.bindings[0].canonicalId, pages, textureIds: ['mask', 'luma', 'pattern', 'impostor', ...Object.values(pages)] };
    });
    // Each profile's payload is its first named look plus the shared atlas files.
    for (const p of ctx.manifest.profiles) {
      const variant = p.tier <= 1 ? 'lite' : 'full', lod = p.tier <= 1 ? 'l1' : 'l0';
      const ids = ctx.manifest.looks[0].states.find(s => s.key === 'WORK').parts[variant][lod];
      p.payloadFiles = [...ids.map(id => ctx.manifest.parts.find(a => a.id === id).file), ...p.textureIds.map(id => ctx.manifest.textures.find(t => t.id === id).file)];
    }
    const valid = run(ctx, 'bundle'); assert.equal(valid.ok, true, JSON.stringify(valid.errors.slice(0, 20))); assert.equal(valid.attestation, 'full-bundle');
    assert.equal(valid.metrics.profiles.length, 4); assert.ok(valid.metrics.looks.length > 5000);
    const missing = clone(ctx); missing.manifest.parts = missing.manifest.parts.filter(p => p.kind !== 'prop' || p.designId !== 'thermos'); resultHas(run(missing, 'bundle'), 'BUNDLE_PART_COVERAGE');
    const wrongSex = clone(ctx); wrongSex.manifest.parts[0].sex = 'F'; resultHas(run(wrongSex, 'bundle'), 'PART_SEX');
    const placeholder = clone(ctx), body = placeholder.manifest.parts.find(p => p.kind === 'body');
    rewriteTriangles(placeholder, body, 0); resultHas(run(placeholder, 'bundle'), 'PLACEHOLDER_PART');
  });

  await test('negative geometry matrix: duplicate/unresolved part, bad hash/skin/morph, twins and sockets', () => {
    const mutations = [
      [ctx => { ctx.manifest.parts.push(clone(ctx.manifest.parts[0])); }, 'DUPLICATE_OR_INVALID_ID'],
      [ctx => { ctx.manifest.parts[0].file.sha256 = '0'.repeat(64); }, 'HASH_MISMATCH'],
      [ctx => { ctx.manifest.parts[0].file.path = '../escape.glb'; }, 'UNSAFE_PATH'],
      [ctx => { ctx.manifest.parts[0].twinId = 'missing'; }, 'MISSING_TWIN'],
      [ctx => { ctx.manifest.parts[0].sockets = ['S_UNKNOWN']; }, 'UNMAPPED_SOCKET'],
      [ctx => { ctx.manifest.parts[0].sockets = ['S_RH', 'S_RH']; }, 'UNMAPPED_SOCKET'],
      [ctx => { ctx.manifest.parts[0].morphs.jawW = .800001; }, 'MORPH_RANGE'],
      [ctx => { ctx.manifest.parts[0].triangles++; }, 'TRIANGLE_MEASUREMENT'],
      [ctx => { ctx.manifest.parts[0].textureIds = []; }, 'MISSING_TINT_TEXTURE'],
      [ctx => { ctx.manifest.parts[0].textureIds.push('absent'); }, 'UNRESOLVED_TEXTURE'],
    ];
    for (const [mutate, code] of mutations) { const ctx = family(); mutate(ctx); resultHas(run(ctx), code); }
    const badSkin = family('garment', 'G01', 'l0', 1, 'MF', { weightSum: .99 }); resultHas(run(badSkin), 'SKIN_WEIGHT_SUM');
    const badJoints = family('garment', 'G01', 'l0', 1, 'MF', { missingJoint: true }); resultHas(run(badJoints), 'SKIN_JOINTS');
    const badMorph = family('garment', 'G01'); badMorph.manifest.parts[0].morphNames.pop(); resultHas(run(badMorph), 'MORPH_DECLARATION');
    const badBind = family('garment', 'G01'); badBind.manifest.parts[0].skin.inverseBindSha256 = '0'.repeat(64); resultHas(run(badBind), 'SKIN_BIND_HASH');
    const missing = withLook(); missing.manifest.looks[0].states[0].parts.full.l0.pop(); resultHas(run(missing), 'STATE_DESIGN_COVERAGE');
    const duplicate = withLook(); duplicate.manifest.looks[0].states[0].parts.full.l0.push(duplicate.manifest.looks[0].states[0].parts.full.l0[0]); resultHas(run(duplicate), 'DUPLICATE_PART');
    const unresolved = withLook(); unresolved.manifest.looks[0].states[0].parts.full.l0[0] = 'unresolved'; resultHas(run(unresolved), 'UNRESOLVED_PART');
    const oneHand = family('prop', 'oar'); oneHand.manifest.parts[0].sockets = ['S_RH']; resultHas(run(oneHand), 'MISSING_SOCKET');
    const carrier = withLook(); carrier.manifest.parts.find(p => p.kind === 'footwear').integratedInto = 'not-in-state'; resultHas(run(carrier), 'INTEGRATED_CARRIER_MISSING');
    const duplicateProfile = family(); duplicateProfile.manifest.profiles[0].partIds.push(duplicateProfile.manifest.parts[0].id); resultHas(run(duplicateProfile), 'DUPLICATE_PART');
    const uncountedStates = withLook(); uncountedStates.manifest.profiles[0].partIds = []; resultHas(run(uncountedStates), 'PROFILE_STATE_COVERAGE');
  });


  await test('GarmentTint skin remainder and PartTint RGB reject weight sums above one in actual pixels', () => {
    const ctx = family('garment', 'G01');
    const mask = ctx.manifest.textures.find(t => t.id === 'mask');
    const bad = Buffer.from([100, 100, 55, 1]);
    mask.file = file(ctx.files, mask.file.path, bad); mask.contentSha256 = digest(bad);
    ctx.manifest.profiles[0].payloadFiles = ctx.manifest.profiles[0].payloadFiles.map(f => f.path === mask.file.path ? mask.file : f);
    resultHas(run(ctx), 'TINT_SKIN_SUM');
    const part = family(), t = part.manifest.textures.find(t => t.id === 'mask'), rgb = Buffer.from([255, 1, 0, 127]);
    t.file = file(part.files, t.file.path, rgb); t.contentSha256 = digest(rgb);
    part.manifest.profiles[0].payloadFiles = part.manifest.profiles[0].payloadFiles.map(f => f.path === t.file.path ? t.file : f);
    resultHas(run(part), 'TINT_SKIN_SUM');
    const good = family(), g = good.manifest.textures.find(t => t.id === 'mask'), pixel = Buffer.from([255, 0, 0, 255]);
    g.file = file(good.files, g.file.path, pixel); g.contentSha256 = digest(pixel);
    good.manifest.profiles[0].payloadFiles = good.manifest.profiles[0].payloadFiles.map(f => f.path === g.file.path ? g.file : f);
    assert.equal(run(good).ok, true, 'PartTint alpha is luma, not a fourth mask weight');
  });

  await test('PNG and KTX2 layout measurements reject missing mip levels or corrupt image bytes', () => {
    const ctx = family(), t = ctx.manifest.textures.find(t => t.id === 'mask'), encoded = png(1, 1);
    t.encoding = 'png'; t.mipGeneration = 'complete-gpu-chain'; t.file = file(ctx.files, 'fixtures/nk1a/mask.png', encoded); t.contentSha256 = digest(encoded);
    ctx.manifest.profiles[0].payloadFiles = ctx.manifest.profiles[0].payloadFiles.filter(f => f.path !== 'fixtures/nk1a/mask.raw'); ctx.manifest.profiles[0].payloadFiles.push(t.file);
    assert.equal(run(ctx).ok, true, JSON.stringify(run(ctx).errors));
    const corrupt = clone(ctx), ct = corrupt.manifest.textures[0], cb = Buffer.from(corrupt.files.get(ct.file.path)); cb[cb.length - 1] ^= 1;
    ct.file = file(corrupt.files, ct.file.path, cb); ct.contentSha256 = digest(cb); resultHas(run(corrupt), 'PNG_CRC');
    const ktx = family(), kt = ktx.manifest.textures[0], header = Buffer.alloc(104 + 4);
    Buffer.from('ab4b5458203230bb0d0a1a0a', 'hex').copy(header); header.writeUInt32LE(37, 12); header.writeUInt32LE(1, 16); header.writeUInt32LE(1, 20); header.writeUInt32LE(1, 24); header.writeUInt32LE(1, 36); header.writeUInt32LE(1, 40); header.writeBigUInt64LE(104n, 80); header.writeBigUInt64LE(4n, 88); header.writeBigUInt64LE(4n, 96);
    kt.encoding = 'ktx2'; kt.file = file(ktx.files, 'fixtures/nk1a/mask.ktx2', header); kt.contentSha256 = digest(header);
    ktx.manifest.profiles[0].payloadFiles = ktx.manifest.profiles[0].payloadFiles.filter(f => f.path !== 'fixtures/nk1a/mask.raw'); ktx.manifest.profiles[0].payloadFiles.push(kt.file);
    const r = run(ktx); assert.equal(r.ok, true, JSON.stringify(r.errors));
    const badLength = clone(ktx), bl = badLength.manifest.textures[0], changed = Buffer.from(header); changed.writeBigUInt64LE(5n, 96);
    bl.file = file(badLength.files, bl.file.path, changed); bl.contentSha256 = digest(changed); resultHas(run(badLength), 'KTX2_LEVEL_BYTES');
    const basis = clone(ktx), bt = basis.manifest.textures[0], bc = Buffer.from(header); bc.writeUInt32LE(0, 12);
    bt.file = file(basis.files, bt.file.path, bc); bt.contentSha256 = digest(bc); resultHas(run(basis), 'KTX2_UNSUPPORTED_ENCODING');
    header.writeUInt32LE(0, 40); kt.file = file(ktx.files, kt.file.path, header); kt.contentSha256 = digest(header); resultHas(run(ktx), 'KTX2_LAYOUT');
  });

  await test('bundle mode rejects each missing one of 69 prop IDs, every unknown/duplicate; family subsets allowed', () => {
    const ctx = family(); ctx.manifest.propIds = [...contract.propIds];
    for (const id of contract.propIds) {
      const m = clone(ctx.manifest); m.propIds = m.propIds.filter(p => p !== id);
      resultHas(validateBundle(m, { ...source, files: ctx.files, mode: 'bundle' }), 'MISSING_PROP');
    }
    const unknown = family(); unknown.manifest.propIds.push('new_design'); resultHas(run(unknown, 'bundle'), 'UNKNOWN_PROP');
    const duplicate = family(); duplicate.manifest.propIds.push('kettle'); resultHas(run(duplicate, 'bundle'), 'DUPLICATE_PROP');
    const unresolved = family(); unresolved.manifest.propIds.push('iced_tea'); resultHas(run(unresolved), 'UNRESOLVED_PROP');
    assert.equal(run(family()).ok, true);
  });

  await test('residentBytes counts all channels and mips once per allocation identity, including shared and transition', () => {
    const ctx = context(), t = texture(ctx, 'sample', 4, 2, 'mask');
    assert.equal(residentBytes([t]), 44); assert.equal(residentBytes([t, clone(t)]), 44);
    const copy = clone(t); copy.id = 'other'; copy.allocationId = 'other'; assert.equal(residentBytes([t, copy]), 88);
    const conflict = clone(t); conflict.contentSha256 = '0'.repeat(64); assert.throws(() => residentBytes([t, conflict]), /ALLOCATION_CONFLICT/);
    const missing = clone(t); missing.mips.pop(); assert.throws(() => residentBytes([missing]), /MIP_CHAIN/);
    const m = family(); texture(m, 'transition', 2, 2, 'luma', 'r8'); const p = m.manifest.profiles[0]; p.transitionTextureIds.push('transition');
    const r = run(m); assert.equal(r.ok, true, JSON.stringify(r.errors)); assert.equal(r.metrics.profiles[0].residentBytes, 15);
  });

  await test('atlas padded regions do not overlap at any sampled mip; full tail mip chain remains allocated', () => {
    const ctx = family(), t = texture(ctx, 'atlas', 16, 16); t.samplerMaxLevel = 1;
    ctx.manifest.atlases.push({ id: 'A', textureId: t.id, maxMip: 1, tiles: [
      { id: 'one', mips: [{ x: 1, y: 1, width: 4, height: 4, gutter: 1 }, { x: 1, y: 1, width: 2, height: 2, gutter: 1 }] },
      { id: 'two', mips: [{ x: 9, y: 1, width: 4, height: 4, gutter: 1 }, { x: 5, y: 1, width: 2, height: 2, gutter: 1 }] },
    ] });
    const r = run(ctx); assert.equal(r.ok, true, JSON.stringify(r.errors));
    const overlap = clone(ctx); overlap.manifest.atlases[0].tiles[1].mips[1].x = 3; resultHas(run(overlap), 'ATLAS_OVERLAP');
    const gutter = clone(ctx); gutter.manifest.atlases[0].tiles[0].mips[0].gutter = 0; resultHas(run(gutter), 'ATLAS_GUTTER_OR_MIP');
    const mip = clone(ctx); mip.manifest.textures.at(-1).mips.pop(); resultHas(run(mip), 'MIP_CHAIN');
    const clamp = clone(ctx); delete clamp.manifest.textures.at(-1).samplerMaxLevel; resultHas(run(clamp), 'ATLAS_MIP_CLAMP');
  });

  await test('T0/1/2/3 texture cap +1 byte, hero LRU +1 byte and 5th hero T3 fail', async t => {
    for (let tier = 0; tier < 4; tier++) await t.test(`T${tier} resident and LRU`, () => {
      const ctx = family(); ctx.manifest.profiles = [profile(ctx, tier)];
      const base = ctx.manifest.textures.reduce((n, t) => n + residentBytes([t]), 0), reserve = contract.textureProfiles.heroLruMaxBytes[tier], cap = contract.textureProfiles.residentMaxBytes[tier];
      texture(ctx, 'resident_extra', 1, 1, 'other', 'r8', cap - reserve - base + 1);
      ctx.manifest.profiles[0].transitionTextureIds = ['resident_extra']; resultHas(run(ctx), 'RESIDENT_TEXTURE_CAP');
      const lru = family(); lru.manifest.profiles = [profile(lru, tier)]; lru.manifest.profiles[0].heroLruReserveBytes++; resultHas(run(lru), 'HERO_LRU_CAP');
    });
    const ctx = family(); ctx.manifest.profiles = [profile(ctx, 3)]; ctx.manifest.profiles[0].heroCount = 5; resultHas(run(ctx), 'HERO_CAP');
  });

  await test('T<=1 2097152 and T>=2 4194304 payload byte caps reject exactly +1; omission cannot hide bytes', async t => {
    for (let tier = 0; tier < 4; tier++) await t.test(`T${tier} payload`, () => {
      const ctx = family(); ctx.manifest.profiles = [profile(ctx, tier)];
      const p = ctx.manifest.profiles[0], current = p.payloadFiles.reduce((n, f) => n + f.bytes, 0), cap = contract.textureProfiles.payloadMaxBytes[tier];
      p.payloadFiles.push(file(ctx.files, 'fixtures/nk1a/payload-padding.bin', Buffer.alloc(cap - current)));
      assert.equal(run(ctx).ok, true, JSON.stringify(run(ctx).errors));
      p.payloadFiles[p.payloadFiles.length - 1] = file(ctx.files, 'fixtures/nk1a/payload-padding.bin', Buffer.alloc(cap - current + 1));
      const r = run(ctx); resultHas(r, 'PAYLOAD_CAP'); assert.equal(r.errors.find(e => e.code === 'PAYLOAD_CAP').detail.actual, cap + 1);
    });
    const ctx = family(); ctx.manifest.profiles[0].payloadFiles.shift(); resultHas(run(ctx), 'UNCOUNTED_PAYLOAD');
    const texture = family(); texture.manifest.profiles[0].textureIds = []; resultHas(run(texture), 'UNCOUNTED_TEXTURE');
  });

  await test('safe paths and source SVG import whitelist reject escapes and active/non-ASCII text', () => {
    for (const p of ['../a', '/a', 'a\\b', 'https://host/a', 'a//b', '.git/config', 'node_modules/a', 'a/.npmrc', 'a/AGENTS.md', String.fromCharCode(67, 58, 47, 97), 'a/aux']) assert.equal(api.safePath(p), false, p);
    assert.equal(api.safePath('assets/npc5/body_male.glb'), true);
    for (const xml of ['<svg><script/></svg>', '<svg><text>á</text></svg>', '<svg><use href="https://example.invalid/x"/></svg>']) {
      const s = clone(source), f = s.contract.ingestion.find(f => f.path.endsWith('sockets.svg'));
      s.files.set(f.path, Buffer.from(xml)); const r = validateKit(s.contract, s); assert.ok(r.errors.some(e => ['SVG_IMPORT', 'SVG_TEXT'].includes(e.code)));
    }
  });

  await test('source CLI writes JSON and nonzero exit for violations; malformed arguments fail closed', () => {
    // stdout/stderr stay in memory. Output /dev/null is used only as an IO sink.
    const valid = spawnSync(process.execPath, [fileURLToPath(moduleUrl), '--mode', 'source', '--input', 'content/v2/npc5/source_contract.json', '--out', '/dev/null'], { cwd: root, encoding: 'utf8', timeout: 15000 });
    assert.equal(valid.status, 0, valid.stderr); assert.equal(JSON.parse(valid.stdout).ok, true);
    const absolute = spawnSync(process.execPath, [fileURLToPath(moduleUrl), '--mode', 'source', '--input', fileURLToPath(contractUrl), '--out', '/dev/null'], { cwd: root, encoding: 'utf8', timeout: 15000 });
    assert.equal(absolute.status, 0, absolute.stderr); assert.equal(JSON.parse(absolute.stdout).ok, true);
    const invalid = spawnSync(process.execPath, [fileURLToPath(moduleUrl), '--mode', 'bundle', '--input', 'content/v2/npc5/source_contract.json', '--out', '/dev/null'], { cwd: root, encoding: 'utf8', timeout: 15000 });
    assert.equal(invalid.status, 1); assert.equal(JSON.parse(invalid.stdout).ok, false);
    const args = spawnSync(process.execPath, [fileURLToPath(moduleUrl), '--mode', 'wrong'], { cwd: root, encoding: 'utf8', timeout: 15000 });
    assert.equal(args.status, 1); assert.match(args.stderr, /CLI_INPUT/);
  });

  await test('NK1a declared host evidence: two real D4 generator replays match all pinned source outputs', t => {
    if (process.env.NPC5_HOST !== '1') { t.skip('NPC5_HOST unset: host-only evidence'); return; }
    assert.ok(process.env.NPC5_HOST_EVIDENCE, 'NPC5_HOST_EVIDENCE directory required');
    const r = JSON.parse(fs.readFileSync(path.join(process.env.NPC5_HOST_EVIDENCE, 'generator-replay.json'), 'utf8'));
    assert.equal(r.outputs, 24); assert.equal(r.runs.length, 2);
    for (const run of r.runs) { assert.equal(run.exit, 0); assert.deepEqual(run.mismatches, []);
      for (const f of pins.sources.filter(f => !f.path.startsWith('D4/src/'))) assert.equal(run.hashes[f.path.slice(3)].lfSha256, f.lfSha256, f.path);
    }
    assert.deepEqual(r.runs[0].hashes, r.runs[1].hashes);
    const clean = JSON.parse(fs.readFileSync(path.join(process.env.NPC5_HOST_EVIDENCE, 'clean-replay.json'), 'utf8'));
    assert.equal(clean.byteEqual, true); assert.equal(clean.runs.length, 2);
    for (const run of clean.runs) {
      assert.equal(run.exit, 0); assert.equal(run.hashes.length, 24);
      assert.deepEqual(run.GLB, []); assert.deepEqual(run.PNG, []); assert.deepEqual(run.KTX, []);
      for (const f of run.hashes) assert.equal(f.lfSha256, pins.sources.find(s => s.path === f.path).lfSha256, f.path);
    }
    const measured = [];
    for (const label of ['A', 'B']) {
      const directory = path.join(process.env.NPC5_HOST_EVIDENCE, `clean-${label}`);
      const command = [path.join(directory, 'D4/src/build.mjs')];
      const replay = spawnSync(process.execPath, command, { cwd: directory, encoding: 'utf8', timeout: 120000 });
      fs.writeFileSync(path.join(process.env.NPC5_HOST_EVIDENCE, `host-replay-${label}.log`), replay.stdout + replay.stderr);
      assert.equal(replay.status, 0, replay.stderr);
      const hashes = pins.sources.filter(f => !f.path.startsWith('D4/src/')).map(f => {
        const bytes = fs.readFileSync(path.join(directory, f.path));
        assert.equal(digest(bytes.toString('utf8').replaceAll('\r\n', '\n')), f.lfSha256, f.path);
        return { path: f.path, sha256: digest(bytes) };
      });
      measured.push({ label, exit: replay.status, hashes });
    }
    assert.deepEqual(measured[0].hashes, measured[1].hashes);
    fs.writeFileSync(path.join(process.env.NPC5_HOST_EVIDENCE, 'host-direct-replay.json'), JSON.stringify(measured, null, 2) + '\n');
  });
}
