import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inflateSync, crc32 } from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { writeGlb } from '../../tools/lib/glb_io.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const bakerUrl = new URL('../../tools/npc5/bake_masks.mjs', import.meta.url);
const faceUrl = new URL('../../tools/npc5/face_layers.mjs', import.meta.url);
const capability = fs.existsSync(bakerUrl) && fs.existsSync(faceUrl);
await test('NK1c FEATURE: D4 sleeve/hem/skin masks and procedural face baker exist', () => {
  assert.ok(capability, 'FEATURE NK1c: base cannot generate D4 sleeve/hem/skin GarmentTint masks or procedural face layers');
});

if (capability) {
  const api = await import(bakerUrl.href), faces = await import(faceUrl.href);
  const read = u => JSON.parse(fs.readFileSync(new URL(u, import.meta.url), 'utf8'));
  const kit = read('../../content/v2/look_kit.json'), contract = read('../../content/v2/npc5/source_contract.json');
  const fixtures = [read('./fixtures/nk1c/male.json'), read('./fixtures/nk1c/female.json')];
  const proof = read('./fixtures/nk1c/partition.json');
  const close = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} != ${b} (tolerance ${e})`);
  const lin = n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4;
  function glb(f, { badBounds = false } = {}) {
    const chunks = [], bufferViews = [], accessors = []; let offset = 0;
    const view = (bytes, extra = {}) => {
      const padding = (4 - offset % 4) % 4; chunks.push(Buffer.alloc(padding)); offset += padding;
      const id = bufferViews.length; bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, ...extra }); chunks.push(bytes); offset += bytes.length; return id;
    };
    const acc = (bufferView, componentType, type, count, extra = {}) => accessors.push({ bufferView, componentType, type, count, ...extra }) - 1;
    const count = f.patches.length * 4, raw = Buffer.alloc(8 + count * 36), joints = Buffer.alloc(count * 8), weights = Buffer.alloc(4 + count * 4), indices = Buffer.alloc(4 + f.patches.length * 12);
    for (let t = 0; t < f.patches.length; t++) {
      const p = f.patches[t];
      for (let v = 0; v < 4; v++) {
        const vertex = t * 4 + v, at = 8 + vertex * 36;
        [...p.positions[v], ...(p.normals?.[v] ?? p.normal), ...p.uv[v], 99].forEach((n, k) => raw.writeFloatLE(n, at + k * 4));
        if (p.joints) {
          const w = p.weights[v].map(n => Math.round(n * 255)), largest = w.indexOf(Math.max(...w)); w[largest] += 255 - w.reduce((a, b) => a + b, 0);
          for (let k = 0; k < 4; k++) { joints.writeUInt16LE(p.joints[v][k], vertex * 8 + k * 2); weights[4 + vertex * 4 + k] = w[k]; }
        } else { joints.writeUInt16LE(f.jointNames.indexOf(p.joint), vertex * 8); weights[4 + vertex * 4] = 255; }
      }
      [0, 1, 2, 0, 2, 3].forEach((v, k) => indices.writeUInt16LE(t * 4 + v, 4 + t * 12 + k * 2));
    }
    const interleaved = view(raw, { byteStride: 36 }), jv = view(joints), wv = view(weights), iv = view(indices), bind = Buffer.alloc(f.inverseBindMatrices.length * 4);
    f.inverseBindMatrices.forEach((n, i) => bind.writeFloatLE(n, i * 4)); const bv = view(bind);
    const attributes = { POSITION: acc(interleaved, 5126, 'VEC3', count, { byteOffset: badBounds ? 900000 : 8 }),
      NORMAL: acc(interleaved, 5126, 'VEC3', count, { byteOffset: 20 }), TEXCOORD_0: acc(interleaved, 5126, 'VEC2', count, { byteOffset: 32 }),
      JOINTS_0: acc(jv, 5123, 'VEC4', count), WEIGHTS_0: acc(wv, 5121, 'VEC4', count, { normalized: true, byteOffset: 4 }) };
    const index = acc(iv, 5123, 'SCALAR', f.patches.length * 6, { byteOffset: 4 }), ib = acc(bv, 5126, 'MAT4', f.jointNames.length);
    const bin = Buffer.concat(chunks), json = { asset: { version: '2.0' }, buffers: [{ byteLength: bin.length }], bufferViews, accessors,
      nodes: [{ mesh: 0, skin: 0 }, ...f.jointNames.map(name => ({ name }))], skins: [{ joints: f.jointNames.map((_, i) => i + 1), inverseBindMatrices: ib }],
      meshes: [{ primitives: [{ attributes, indices: index }] }], scenes: [{ nodes: [0] }], scene: 0 };
    return writeGlb({ json, bin });
  }
  const models = await Promise.all(fixtures.map(f => api.readModel(glb(f))));
  const surfaces = models.map(m => api.rasterSurface(m, 128));
  const rule = (id, sex, variant = '') => api.garmentRule(kit.garments.find(g => g.id === id), sex, variant);
  const plain = (frame, h, extra = {}) => ({ point: [.1, frame.floor + frame.H * h, .08], normal: [0, 0, 1], h, arm: .2, luma: .5, front: true, side: 'Left',
    groups: { head: 0, hand: 0, arm: 0, leg: 0, foot: 0 }, ...extra });
  const channel = r => r.weights.findIndex(v => v > .5);
  function portableModule(source) {
    return source.replace("'../lib/glb_io.mjs'", JSON.stringify(new URL('../../tools/lib/glb_io.mjs', import.meta.url).href))
      .replace("'./face_layers.mjs'", JSON.stringify(faceUrl.href));
  }

  await test('owned exports are inert, use only pure codecs and make no host calls at import', () => {
    assert.equal(typeof api.bakeMasks, 'function'); assert.equal(typeof faces.faceLayers, 'function');
    const source = portableModule(fs.readFileSync(bakerUrl, 'utf8'));
    const script = `import fs from 'node:fs'; import fsp from 'node:fs/promises'; import cp from 'node:child_process'; await import(${JSON.stringify(new URL('../../tools/lib/glb_io.mjs', import.meta.url).href)}); await import(${JSON.stringify(faceUrl.href)}); const no=()=>{throw Error('host action at import')};for(const k of ['readFileSync','writeFileSync','mkdirSync'])fs[k]=no;for(const k of ['readFile','writeFile','mkdir'])fsp[k]=no;for(const k of ['spawn','spawnSync','exec','execSync','execFile','execFileSync'])cp[k]=no;globalThis.fetch=no;await import('data:text/javascript;base64,${Buffer.from(source).toString('base64')}');`;
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', script], { cwd: root, timeout: 15000, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(source, /from\s*['"][^'"]*n2_split|require\s*\(/);
  });

  await test('real GLB accessors decode LE offsets, byteStride, normalized weights and U16 joints', async () => {
    await Promise.all(models.map(async (m, sex) => {
      const p = api.primitiveData(m), f = fixtures[sex], frame = api.bodyFrame(m);
      p.attributes.POSITION.subarray(0, 3).forEach((v, i) => close(v, f.patches[0].positions[0][i]));
      p.attributes.TEXCOORD_0.subarray(0, 2).forEach((v, i) => close(v, f.patches[0].uv[0][i]));
      assert.deepEqual([...p.attributes.WEIGHTS_0.subarray(0, 4)], [1, 0, 0, 0]);
      close(frame.H, f.heightM); assert.equal(frame.names.length, 24);
      const malformed = glb(f, { badBounds: true });
      return api.readModel(malformed).then(b => assert.throws(() => b.accessor(b.json.meshes[0].primitives[0].attributes.POSITION), /Accessor bounds/));
    }));
  });

  function checkSleeve(implementation) {
    for (let j = 0; j < models.length; j++) {
      const model = models[j], fixture = fixtures[j], frame = surfaces[j].frame;
      const garment = kit.garments.find(g => g.id === 'G01'), r = implementation.garmentRule(garment, fixture.sex); let below = 0, above = 0;
      api.rasterUV(model, model.json.meshes[0].primitives[0], 128, tri => Math.floor(tri[0] / 4) === 0, (i, point, tri, bary) => {
        const expectedT = tri.reduce((n, vertex, k) => n + ([.35, .35, .49, .49][vertex % 4]) * bary[k], 0);
        const s = api.surfacePoint(model, frame, tri, bary, point), result = implementation.garmentSample(s, r, frame);
        if (expectedT > .405 && expectedT < .418) { assert.equal(result.weights[0], 1, 'D4 short sleeve covers up to .42 of shoulder/elbow/wrist chain'); below++; }
        if (expectedT > .425 && expectedT < .442) { assert.equal(result.weights.reduce((a, b) => a + b, 0), 0, 'D4 short sleeve exposes skin after .42'); above++; }
      });
      assert.ok(below > 0 && above > 0, 'both sides rasterized in different male/female UV layouts');
    }
  }
  await test('both sexes rasterize the .42 sleeve boundary in actual inverse-bind metres', () => checkSleeve(api));
  await test('tiny pinned N1 male/female triangle samples retain original UVs at sleeve/boot/shorts boundaries', async () => {
    for (let j = 0; j < fixtures.length; j++) {
      const original = read(`./fixtures/nk1c/pinned-${j ? 'female' : 'male'}.json`), fixture = structuredClone(fixtures[j]), first = fixture.patches.length;
      assert.equal(original.sourceSha256, fixture.sourceSha256);
      for (const patch of original.patches) {
        const a = patch.attributes, quad = values => [...values, values[2]];
        fixture.patches.push({ id: patch.id, positions: quad(a.POSITION), normals: quad(a.NORMAL), uv: quad(a.TEXCOORD_0), joints: quad(a.JOINTS_0), weights: quad(a.WEIGHTS_0) });
      }
      const model = await api.readModel(glb(fixture)), frame = api.bodyFrame(model), counts = new Map();
      api.rasterUV(model, model.json.meshes[0].primitives[0], 1024, tri => Math.floor(tri[0] / 4) >= first, (i, p, tri, bary) => {
        if (Math.min(...bary) < .20) return;
        const patch = original.patches[Math.floor(tri[0] / 4) - first], s = api.surfacePoint(model, frame, tri, bary, p);
        const r = rule('G01', fixture.sex);
        if (patch.id.startsWith('sleeve_') && Math.abs(s.arm - patch.centroid.arm) < .003) {
          assert.equal(api.garmentSample(s, r, frame).weights[0], +(patch.id === 'sleeve_in')); counts.set(patch.id, 1);
        }
        const hFromFixtureMetres = p[1] / fixture.heightM;
        if (patch.id.startsWith('boot_') && Math.abs(hFromFixtureMetres - .16) > .002) {
          const inside = hFromFixtureMetres < .16;
          assert.equal(api.footwearSample(s, 'F05', frame), +inside); counts.set(inside ? 'boot_in' : 'boot_out', 1);
        }
        if (patch.id.startsWith('shorts_') && Math.abs(hFromFixtureMetres - .29) > .003) {
          const inside = hFromFixtureMetres > .29;
          assert.equal(api.garmentSample(s, rule('G02', fixture.sex), frame).weights[1], +inside); counts.set(inside ? 'shorts_in' : 'shorts_out', 1);
        }
      });
      assert.equal(counts.size, 6, 'actual pinned UV triangles rasterized on both sides of all three boundaries');
    }
  });
  await test('a changed sleeve-end source mutant fails the same independent boundary oracle', async () => {
    const source = portableModule(fs.readFileSync(bakerUrl, 'utf8')); assert.ok(source.includes("/short/.test(sleeve) ? .42 : .05"));
    const mutant = await import('data:text/javascript;base64,' + Buffer.from(source.replace('/short/.test(sleeve) ? .42 : .05', '/short/.test(sleeve) ? .46 : .05')).toString('base64'));
    assert.throws(() => checkSleeve(mutant), /D4 short sleeve exposes skin/);
  });

  await test('G01..G19 sex variants, G06 sleeves, G04 untucked, G09 tied and G14 base paint', () => {
    for (const [index, f] of fixtures.entries()) {
      const frame = surfaces[index].frame, sex = f.sex;
      for (const g of kit.garments.filter(g => g.sexes.includes(sex))) {
        const r = rule(g.id, sex);
        for (const h of [0, .10, .29, .5, .72, .95]) {
          const result = api.garmentSample(plain(frame, h), r, frame);
          assert.ok(result.weights.every(v => v >= 0)); assert.ok(result.weights.reduce((a, b) => a + b, 0) <= 1);
        }
      }
      const arm = plain(frame, .7, { arm: .80, groups: { head: 0, hand: 0, arm: 1, leg: 0, foot: 0 } });
      assert.equal(channel(api.garmentSample(arm, rule('G06', sex), frame)), sex === 'F' ? 0 : -1);
      const hem = plain(frame, .485); assert.equal(channel(api.garmentSample(hem, rule('G04', sex), frame)), 1);
      assert.equal(channel(api.garmentSample(hem, rule('G04', sex, 'untucked'), frame)), 0);
      const tee = plain(frame, .7); assert.equal(channel(api.garmentSample(tee, rule('G09', sex, 'tied'), frame)), 2);
      assert.equal(channel(api.garmentSample(plain(frame, .54), rule('G09', sex, 'tied'), frame)), 2, 'G01 under-tee extends below the coverall waist');
      assert.equal(channel(api.garmentSample(plain(frame, .51), rule('G09', sex, 'tied'), frame)), 1, 'tied coverall trousers start below the G01 hem');
      const officeArm = { ...arm, arm: .3 }; assert.equal(channel(api.garmentSample(officeArm, rule('G14', sex), frame)), sex === 'M' ? 2 : 0);
      const lower = plain(frame, .20, { groups: { head: 0, hand: 0, arm: 0, leg: 1, foot: 0 } });
      assert.equal(channel(api.garmentSample(lower, rule('G14', sex), frame)), sex === 'M' ? 1 : -1);
      assert.equal(api.garmentRule(kit.garments[16], sex).sleeveEnd, .72);
      assert.equal(rule('G04', sex).sleeveEnd, .68);
      assert.equal(channel(api.garmentSample(plain(frame, .14), rule('G06', sex, 'rolled'), frame)), 2);
      if (sex === 'F') {
        assert.equal(channel(api.garmentSample(plain(frame, .35), rule('G13', sex), frame)), 1);
        assert.equal(channel(api.garmentSample(plain(frame, .35), rule('G15', sex), frame)), 0);
      } else assert.equal(channel(api.garmentSample(plain(frame, .35), rule('G19', sex), frame)), 1);
    }
    assert.throws(() => rule('G13', 'M'), /sex mismatch/);
  });

  await test('collar, sleeve cuffs, piping and buttons use physical D4 trim widths', () => {
    for (let j = 0; j < fixtures.length; j++) {
      const frame = surfaces[j].frame, sex = fixtures[j].sex;
      const torso = (belowNeck, x) => {
        const point = frame.joints.neck.map((v, i) => v + frame.right[i] * x); point[1] -= belowNeck;
        return plain(frame, (point[1] - frame.floor) / frame.H, { point });
      };
      assert.equal(channel(api.garmentSample(torso(.024, .060), rule('G05', sex), frame)), 2, 'inside 25mm collar');
      assert.equal(channel(api.garmentSample(torso(.026, .060), rule('G05', sex), frame)), 0, 'outside 25mm collar');
      assert.equal(channel(api.garmentSample(torso(-.005, .060), rule('G05', sex), frame)), 0, 'collar is below the neck, not a symmetric 50mm band');
      for (const [id, width, jointA, jointB] of [['G05', .030, 'LeftArm', 'LeftForeArm'], ['G04', .035, 'LeftForeArm', 'LeftHand']]) {
        const r = rule(id, sex), length = Math.hypot(...frame.joints[jointA].map((v, i) => frame.joints[jointB][i] - v));
        for (const offset of [-.001, .001]) {
          const arm = r.sleeveEnd - (width + offset) / (2 * length), sample = plain(frame, .7, { arm, groups: { head: 0, hand: 0, arm: 1, leg: 0, foot: 0 } });
          assert.equal(channel(api.garmentSample(sample, r, frame)) === 2, offset < 0, `${id} ${width * 1000}mm cuff on the actual bone segment`);
        }
      }
      for (const [id, x, expected] of [['G03', .010, 2], ['G03', .012, 0], ['G07', .003, 2], ['G07', .005, 0]]) {
        const point = frame.joints.Hips.map((v, i) => v + frame.right[i] * x); point[1] = frame.floor + .7 * frame.H;
        assert.equal(channel(api.garmentSample(plain(frame, .7, { point }), rule(id, sex), frame)), expected, `${id} physical placket/piping`);
      }
      for (const x of [-.044, .044]) for (let row = 0; row < 4; row++) {
        const h = .60 + row * .036, point = frame.joints.Hips.map((v, i) => v + frame.right[i] * x); point[1] = frame.floor + h * frame.H;
        assert.equal(channel(api.garmentSample(plain(frame, h, { point }), rule('G17', sex), frame)), 2, '2x4 cook buttons map to trim');
      }
    }
  });

  await test('rasterized boot and shorts hems preserve skin, footwear alpha and exact physical trim widths', () => {
    for (let j = 0; j < models.length; j++) {
      const model = models[j], frame = surfaces[j].frame, sex = fixtures[j].sex, count = [0, 0, 0, 0];
      api.rasterUV(model, model.json.meshes[0].primitives[0], 128, tri => [3, 6, 7].includes(Math.floor(tri[0] / 4)), (i, p, tri, bary) => {
        const s = api.surfacePoint(model, frame, tri, bary, p), patch = Math.floor(tri[0] / 4);
        if (patch === 3 && s.h < .157) { assert.equal(api.footwearSample(s, 'F05', frame), 1); count[0]++; }
        if (patch === 3 && s.h > .163) { assert.equal(api.footwearSample(s, 'F05', frame), 0); count[1]++; }
        if (patch === 6 && s.h < .285) { assert.equal(channel(api.garmentSample(s, rule('G02', sex), frame)), -1); count[2]++; }
        if (patch === 6 && s.h > .295) { assert.equal(channel(api.garmentSample(s, rule('G02', sex), frame)), 1); count[3]++; }
      });
      assert.ok(count.every(n => n > 0));
      for (const id of ['F03', 'F04', 'F07', 'F09']) {
        assert.equal(api.footwearSample(plain(frame, .034), id, frame), 1); assert.equal(api.footwearSample(plain(frame, .036), id, frame), 0);
      }
      assert.equal(api.footwearSample(plain(frame, .069), 'F06', frame), 1); assert.equal(api.footwearSample(plain(frame, .071), 'F06', frame), 0);
      for (const mm of [-17, 17]) assert.equal(channel(api.garmentSample(plain(frame, .56 + mm / 1000 / frame.H), rule('G03', sex), frame)), 2);
      for (const mm of [-19, 19]) assert.notEqual(channel(api.garmentSample(plain(frame, .56 + mm / 1000 / frame.H), rule('G03', sex), frame)), 2);
      for (const y of [.72, .18, .10]) for (const mm of [24, 26]) {
        const s = plain(frame, y + mm / 1000 / frame.H, { groups: { head: 0, hand: 0, arm: 0, leg: y < .3 ? 1 : 0, foot: 0 } });
        assert.equal(channel(api.garmentSample(s, rule('G08', sex), frame)) === 2, mm === 24);
      }
      const b = api.bakeGarment(surfaces[j], rule('G02', sex), 'F05');
      assert.equal(b.metrics.maxChannelSum, 255); assert.ok(b.metrics.skinWeightBytes > 0);
      assert.ok(b.mask.some((v, i) => i % 4 === 3 && v === 255), 'alpha holds footwear weights');
    }
  });

  await test('F01/F02/F08 paint distinct straps with exposed skin toes, never solid shoes', () => {
    const frame = surfaces[0].frame, images = new Map();
    for (const id of ['F01', 'F02', 'F08']) {
      const values = [];
      for (let y = 0; y < 30; y++) for (let x = 0; x < 30; x++) {
        const f = frame.feet.Left, along = f.min + (f.max - f.min) * (y + .5) / 30, across = (x / 30 - .5) * .12;
        const point = frame.joints.LeftFoot.map((v, k) => v + f.forward[k] * along + frame.right[k] * across);
        values.push(api.footwearSample(plain(frame, .02, { point, groups: { head: 0, hand: 0, arm: 0, leg: 0, foot: 1 } }), id, frame));
      }
      assert.ok(values.includes(0) && values.includes(1), `${id} has strap and skin`); images.set(id, values.join(''));
    }
    assert.equal(new Set(images.values()).size, 3);
  });

  await test('PT1..PT5 physical pitches, six-tile page, PT0 bypass and PT6 luma behavior', () => {
    for (const [id, pitch] of Object.entries({ PT1: .018, PT2: .012, PT3: .025, PT4: .020, PT5: .008 })) {
      close(api.PATTERNS[id], pitch, 0);
      for (const n of [1, 2, 13]) {
        const p = [.00373, .00591, .00713], axis = id === 'PT5' ? 1 : 0, q = [...p]; q[axis] += n * pitch;
        close(api.patternSample(id, p), api.patternSample(id, q), 0);
        close(api.patternSample(id, [p[2], p[1], p[0]], [1, 0, 0]), api.patternSample(id, p), 0);
      }
    }
    assert.equal(api.patternSample('PT0', [1, 2, 3]), 0);
    for (const scale of [.90, 1.06]) {
      const p = [.00373, .00591, .00713], q = p.map(v => v / scale);
      assert.equal(api.patternSample('PT2', q, [0, 0, 1], scale), api.patternSample('PT2', p));
      q[0] += .012 / scale;
      assert.equal(api.patternSample('PT2', q, [0, 0, 1], scale), api.patternSample('PT2', p), '12mm world pitch survives actor root height scale');
    }
    const pal = Array.from({ length: 16 }, (_, i) => [i / 16, .3, .2]);
    const m0 = api.reconstructGarment([1, 0, 0, 0], .5, pal, .2, true), m1 = api.reconstructGarment([1, 0, 0, 0], .5, pal, .8, true);
    assert.ok(m1[1] > m0[1]); const changed = structuredClone(pal); changed[12] = [1, 0, 1]; assert.deepEqual(api.reconstructGarment([1, 0, 0, 0], .5, changed, .2, true), m0);
    const page = api.patternPage(); assert.equal(page.tiles.length, 6); assert.equal(page.maxMip, 4);
    for (const [level, image] of page.levels.entries()) for (const tile of page.tiles) {
      const r = tile.mips[level]; assert.ok(r.gutter >= 1); assert.ok(r.x + r.width + r.gutter <= image.width);
      assert.ok(r.y + r.height + r.gutter <= image.height);
    }
  });

  await test('linear GarmentTint reconstruction, neutral .5, separate alpha and R8 luma', async () => {
    const palette = Array.from({ length: 16 }, () => [0, 0, 0]); palette[0] = [1, 0, 0]; palette[3] = [0, 0, 1]; palette[8] = [0, 1, 0];
    const oracle = implementation => assert.deepEqual(implementation.reconstructGarment([.5, 0, 0, 0], .5, palette), [.5, 0, .5], 'linear weights mix top and skin equally');
    oracle(api); assert.deepEqual(api.reconstructGarment([0, 0, 0, 1], .5, palette), [0, 1, 0]);
    const source = portableModule(fs.readFileSync(bakerUrl, 'utf8'));
    const mutantSource = source.replace('const skin = Math.max(0, 1 - weights.reduce', 'weights = weights.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); const skin = Math.max(0, 1 - weights.reduce');
    assert.notEqual(mutantSource, source); const mutant = await import('data:text/javascript;base64,' + Buffer.from(mutantSource).toString('base64'));
    assert.throws(() => oracle(mutant), /linear weights mix top and skin equally/);
    close(128 / 255 * 2 - 1, 1 / 255, 1e-14);
    assert.throws(() => api.reconstructGarment([.7, .4, 0, 0], .5, palette), /simplex/);
    assert.ok(lin(.5) < .22);
  });

  await test('lossless deterministic PNG/zlib handles literal/match boundaries without colour metadata', () => {
    for (const n of [0, 1, 2, 3, 258, 32768, 65537]) {
      const bytes = Buffer.from(Array.from({ length: n }, (_, i) => (i * i * 391 + 23) & 255));
      const encoded = api.deterministicZlib(bytes); assert.deepEqual(inflateSync(encoded), bytes); assert.deepEqual(api.deterministicZlib(bytes), encoded);
    }
    for (const channels of [1, 4]) {
      const bytes = Buffer.from(Array.from({ length: 32 * 32 * channels }, (_, i) => i % 256)), png = api.encodePNG(32, 32, bytes, channels), types = [], idat = [];
      for (let at = 8; at < png.length;) { const n = png.readUInt32BE(at), name = png.toString('ascii', at + 4, at + 8); types.push(name); assert.equal(crc32(png.subarray(at + 4, at + 8 + n)), png.readUInt32BE(at + 8 + n)); if (name === 'IDAT') idat.push(png.subarray(at + 8, at + 8 + n)); at += 12 + n; }
      assert.deepEqual(types, ['IHDR', 'IDAT', 'IEND']); const inflated = inflateSync(Buffer.concat(idat)), recovered = Buffer.alloc(bytes.length), stride = 32 * channels;
      for (let y = 0; y < 32; y++) { assert.equal(inflated[y * (stride + 1)], 0); inflated.copy(recovered, y * stride, y * (stride + 1) + 1, (y + 1) * (stride + 1)); }
      assert.deepEqual(recovered, bytes);
    }
  });

  await test('slot-isolated mips and gutters do not mix adjacent palette mappings', () => {
    const width = 64, pixels = Buffer.alloc(width * 32 * 4), slots = [{ x: 8, y: 8, width: 16, height: 16, gutter: 8 }, { x: 40, y: 8, width: 16, height: 16, gutter: 8 }];
    slots.forEach((r, i) => { for (let y = r.y; y < r.y + r.height; y++) for (let x = r.x; x < r.x + r.width; x++) { pixels[(y * width + x) * 4 + i] = 255; pixels[(y * width + x) * 4 + 3] = 128; } });
    const levels = api.mipTiles({ pixels, width, height: 32, slots, maxMip: 3 });
    for (const level of levels) level.slots.forEach((r, i) => { for (let y = r.y - r.gutter; y < r.y + r.height + r.gutter; y++) for (let x = r.x - r.gutter; x < r.x + r.width + r.gutter; x++) {
      const pixel = (y * level.width + x) * 4; assert.equal(level.pixels[pixel + i], 255); assert.equal(level.pixels[pixel + (1 - i)], 0); assert.equal(level.pixels[pixel + 3], 128);
    } });
    assert.throws(() => api.mipTiles({ pixels, width, height: 32, slots, maxMip: 4 }), /gutter vanishes/);
  });

  await test('five garment channels plus pattern reconstruct through constant-aSlot PartTint partitions', () => {
    const plan = api.partitionTint(proof.cells); assert.ok(plan.parts.length >= 2); assert.equal(plan.resident.separateLumaPages, 0);
    const palette = Array.from({ length: 16 }, (_, i) => [((i * 37) % 101) / 100, ((i * 19) % 103) / 102, ((i * 61) % 107) / 106]);
    const seen = new Set(plan.parts.flatMap(p => p.support)); for (const slot of [0, 1, 2, 3, 8, 12]) assert.ok(seen.has(slot));
    for (const cell of proof.cells) {
      const patch = plan.patches.find(p => p.id === cell.id), part = plan.parts[patch.part]; assert.equal(part.aSlot.length, 4);
      const original = api.reconstructGarment(cell.weights, cell.luma, palette, cell.pattern), packed = api.reconstructPart(patch.rgb, patch.luma, part.aSlot, palette);
      original.forEach((v, i) => close(v, packed[i], 1e-12));
      const poly = api.clipTriangleToRect([[0, 0], [1, 0], [0, 1]], cell.rect);
      for (const vertex of poly) {
        close(vertex.bary.reduce((a, b) => a + b, 0), 1, 1e-12);
        vertex.uv.forEach((v, i) => close(v, vertex.bary[i + 1], 1e-12));
        assert.ok(vertex.uv[0] >= cell.rect[0] - 1e-12 && vertex.uv[0] <= cell.rect[2] + 1e-12);
      }
    }
    assert.throws(() => api.partitionTint([{ id: 'unpartitioned', weights: [.2, .2, .2, .2], pattern: .5, luma: .5 }]), /PARTITION_SUPPORT_GT4/);
  });

  await test('L0/L1 shared PartTint recipes retain pattern/skin/foot and fit the page-A reservation', () => {
    const palette = Array.from({ length: 16 }, (_, i) => [i / 16, (16 - i) / 16, i % 2]);
    for (const surface of surfaces) {
      const solid = api.packedSurface(surface), patterned = api.packedSurface(surface, 'PT2'), scaled = api.packedSurface(surface, 'PT2', .93);
      let compared = 0, inkPixels = 0;
      for (let i = 0; i < surface.painted.length; i++) {
        if (surface.painted[i] !== i) continue;
        const o = i * 18, point = [...surface.data.subarray(o, o + 3)], normal = [...surface.data.subarray(o + 3, o + 6)];
        assert.equal(solid[i * 4], 0); assert.equal(solid[i * 4 + 1], 0); assert.equal(solid[i * 4 + 2], 0);
        for (const slot of [1, 2, 3, 8]) {
          const result = api.reconstructPart([0, 0, 0], solid[i * 4 + 3] / 255, [slot, slot, slot, slot], palette);
          const target = palette[slot].map(c => c * surface.data[o + 8] * 2); result.forEach((v, c) => close(v, target[c], 1 / 255));
        }
        const p = api.patternSample('PT2', point, normal), rgb = [...patterned.subarray(i * 4, i * 4 + 3)].map(v => v / 255);
        const horizontalM = (Math.abs(normal[0]) > Math.abs(normal[2]) ? point[2] : point[0]) * .93;
        const stripePosition = horizontalM / .012 - Math.floor(horizontalM / .012);
        assert.equal(scaled[i * 4 + 1], stripePosition < .20 ? 255 : 0, 'emitted PartTint ink has 12mm world pitch after actor root scale');
        const original = api.reconstructGarment([1, 0, 0, 0], patterned[i * 4 + 3] / 255, palette, p);
        api.reconstructPart(rgb, patterned[i * 4 + 3] / 255, [0, 12, 0, 0], palette).forEach((v, c) => close(v, original[c], 1e-12));
        inkPixels += p > 0; compared++;
      }
      assert.ok(compared && inkPixels);
    }
    const plan = api.atlasFeasibility(); assert.equal(plan.slotsRequired, 46); assert.equal(plan.slotCapacity, 64); assert.equal(plan.freeSlots, 18);
    assert.equal(plan.separateLumaPages, 0); assert.equal(plan.rgba8FullMipBytes, 22369620);
    const levels = api.mipTiles({ pixels: Buffer.alloc(2048 * 2048 * 4), width: 2048, height: 2048, slots: plan.entries, maxMip: 4 });
    assert.equal(levels.length, 5); assert.ok(levels[4].slots.every(s => s.gutter === 1));
  });

  await test('BR/FH/MK are original procedural layers, palette10/4/11/3, no facial hair on F', () => {
    for (const sex of ['M', 'F']) for (const preset of kit.faces.filter(f => f.id.startsWith('F' + sex))) {
      for (const uv of [[.36, .675], [0, .305], [.36, .585], [.55, .44], [0, .13]]) {
        const r = faces.faceLayers({ sex, preset, uv }); assert.deepEqual(r.slots, [10, 4, 11, 3]);
        assert.ok(r.weights.reduce((a, b) => a + b, 0) <= 1); assert.ok(r.luma >= .2 && r.luma <= .8);
      }
    }
    const preset = kit.faces.find(f => f.id === 'FM05');
    assert.ok(faces.faceLayers({ sex: 'M', preset, uv: [0, .305], overrides: { facialHair: 'FH0' } }).weights[0] > .8);
    assert.ok(faces.faceLayers({ sex: 'M', preset, uv: [.36, .585], overrides: { facialHair: 'FH0' } }).weights[2] > .8);
    const female = kit.faces.find(f => f.id === 'FF01'); assert.throws(() => faces.faceLayers({ sex: 'F', preset: female, overrides: { facialHair: 'FH2' } }), /forbidden on F/);
    assert.ok(faces.faceLayers({ sex: 'M', preset, uv: [0, .365], overrides: { facialHair: 'FH2' } }).weights[1] > .8);
  });

  await test('AG4 visibly ages rasterized hands of both sexes and exceeds AG1/AG0', () => {
    for (let j = 0; j < fixtures.length; j++) {
      const sex = fixtures[j].sex, preset = kit.faces.find(f => f.id === (sex === 'M' ? 'FM01' : 'FF01'));
      const young = api.bakeFace(surfaces[j], sex, preset, { age: 'AG0', facialHair: 'FH0' }), old = api.bakeFace(surfaces[j], sex, preset, { age: 'AG4', facialHair: 'FH0' });
      assert.ok(old.metrics.handPixels > 0); assert.ok(old.metrics.agedHandPixels > 0); assert.equal(young.metrics.agedHandPixels, 0);
      let darker = 0;
      for (let i = 0; i < old.mask.length; i += 4) if (old.mask[i + 3] < young.mask[i + 3]) darker++;
      assert.ok(darker > 0);
      const p = { sex, preset, uv: [.1, .53], region: 'hand' };
      assert.ok(faces.faceLayers({ ...p, overrides: { age: 'AG4' } }).luma < faces.faceLayers({ ...p, overrides: { age: 'AG1' } }).luma);
    }
  });

  await test('HC5 has the authored 45 percent strands and explicitly reports the scalar-colour limit', () => {
    const texture = api.partTexture({ kind: 'hair', id: 'HM01', size: 512, grey: true });
    assert.equal(texture.greyPixels, Math.round(512 * 512 * .45));
    assert.equal(texture.totalPixels, 512 * 512);
    const ratio = [154 / 255, 149 / 255, 144 / 255].map((v, i) => lin(v) / lin([85, 80, 76][i] / 255));
    assert.ok(ratio.every(v => v > 1.6), 'D4 target cannot be hidden behind a claim that the 1.6 scalar limit passed');
  });

  await test('bakeMasks generates the full rule catalogue twice, byte-identical with injected IO', async () => {
    const looks = { npcs: fixtures.flatMap((f, i) => [{ n: i + 1, sex: f.sex, age: 82, heightM: i ? 1.54 : 1.66, pattern: 'PT2', face: f.sex === 'M' ? 'FM15' : 'FF16', facialHair: 'FH0', garment: 'G06', extra: { age80: true, trousers: 'rolled' } }]) };
    const input = { sources: { M: glb(fixtures[0]), F: glb(fixtures[1]) }, d4: { kit, looks, contract, toolHashes: { hermeticFixture: '0'.repeat(64) } }, out: 'memory', sizes: { garment: 32, lite: 16, face: 32, prop: 16 } };
    const build = async () => { const files = new Map(); const result = await api.bakeMasks({ ...input, io: { readFile: () => { throw Error('unexpected host IO'); }, writeFile: async (p, b) => files.set(p, Buffer.from(b)) } }); return { files, result }; };
    const a = await build(), b = await build(); assert.deepEqual([...a.files.keys()], [...b.files.keys()]);
    for (const [p, bytes] of a.files) assert.deepEqual(bytes, b.files.get(p), p);
    for (const garment of kit.garments) for (const sex of garment.sexes) assert.ok(a.result.catalogue.garments.some(g => g.designId === garment.id && g.sex === sex));
    for (const g of a.result.catalogue.garments) assert.equal(g.footwear.length, 9);
    assert.equal(a.result.catalogue.faces.length, 2); assert.ok(a.result.catalogue.faces.every(f => f.overrides.age === 'AG4' && f.metrics.agedHandPixels > 0));
    assert.equal(a.result.catalogue.tokens.skin.SK6[0], '#8C5C3C'); assert.equal(Object.keys(a.result.catalogue.tokens.skin).length, 6);
    assert.ok(a.result.catalogue.partitions.length > 300); assert.ok(a.result.catalogue.parts.every(p => p.geometryAttestation === false));
    assert.ok(a.result.catalogue.limitations.some(s => /HC5/.test(s)));
    const heightRecipes = a.result.catalogue.packed.filter(p => p.heightM);
    assert.equal(heightRecipes.length, 2); assert.deepEqual(heightRecipes.map(p => p.heightM), [1.66, 1.54]);
    for (const p of heightRecipes) { close(p.physicalScale * p.sourceHeightM, p.heightM, 1e-12); assert.ok(a.files.has(`packed/${p.id}.png`)); }
    const atlas = JSON.parse(a.files.get('partition/ATLAS_PLAN.json'));
    assert.equal(atlas.slotsRequired, 36); assert.equal(atlas.packedRecipes, 4); assert.equal(atlas.heightSpecific, true);
    const partition = JSON.parse(inflateSync(a.files.get('partition/G06_M_base_F03.json.zlib')));
    const top = partition.parts.find(p => p.support.includes(0));
    assert.equal(top.textureByLook[1], 'packed_M_PT2_H1660'); assert.deepEqual(top.aSlotByLook[1], [0, 12, 0, 0]);
    for (const texture of a.result.catalogue.textures) assert.equal(texture.colourSpace, 'linear');
    assert.equal(a.result.catalogue.sizes.liteMax, 16);
  });

  await test('NK1c HOST evidence: actual pinned UVs and generated full-size products', async t => {
    if (process.env.NPC5_HOST !== '1') { t.skip('NPC5_HOST unset: host-only evidence'); return; }
    assert.ok(process.env.NPC5_EVIDENCE_ADAPTER, 'Host acceptance requires its explicit evidence adapter');
    const adapter = await import(pathToFileURL(process.env.NPC5_EVIDENCE_ADAPTER).href);
    await adapter.audit({ api, assert });
  });
}
