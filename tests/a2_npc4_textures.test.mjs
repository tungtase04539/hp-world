import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { readGlb, writeGlb, replaceImages, viewBytes, imageBytes } from '../tools/lib/glb_io.mjs';
import { VARIANTS, PALETTE, getSharp, deltaE2000, rgbToLab, labToRgb, dilateIslands, resizeRgba, recolourShirt, shirtMask, uvMasks, meanLab, triangles, rebuildVariant, sha256 } from '../tools/npc4_lite_rebuild.mjs';

const root = path.resolve(import.meta.dirname, '..');
await import('./net/register.mjs');
const sourceDir = process.env.A2_SOURCE_DIR ?? '/work/attach/A2-in/src/assets';
const liteDir = process.env.A2_LITE_SOURCE_DIR ?? '/work/evidence/a2/baseline-lite';
const outputDir = process.env.A2_OUTPUT_DIR ?? '/work/evidence/out-assets';
const hasOutputs = fs.existsSync(outputDir);
const blob = p => fs.existsSync(p) ? fs.readFileSync(p) : gunzipSync(fs.readFileSync(p + '.gz'));
const imageViews = g => new Set(g.json.images.map(i => i.bufferView));

function immutableGeometry(before, after, label) {
  for (const key of ['nodes', 'meshes', 'accessors', 'skins', 'animations', 'materials', 'textures', 'samplers', 'scenes', 'extensionsUsed', 'extensionsRequired'])
    assert.deepEqual(after.json[key], before.json[key], `${label}: ${key}`);
  assert.equal(triangles(after.json), triangles(before.json), label + ': triangles');
  assert.equal(after.json.bufferViews.length, before.json.bufferViews.length);
  const images = imageViews(before);
  for (const [i, view] of before.json.bufferViews.entries()) {
    if (images.has(i)) continue;
    if (view.buffer === 0) assert.deepEqual(viewBytes(after, i), viewBytes(before, i), `${label}: bufferView ${i}`);
    const ext = view.extensions?.EXT_meshopt_compression;
    if (ext) {
      const a = after.json.bufferViews[i].extensions.EXT_meshopt_compression;
      assert.deepEqual(after.bin.subarray(a.byteOffset ?? 0, (a.byteOffset ?? 0) + a.byteLength), before.bin.subarray(ext.byteOffset ?? 0, (ext.byteOffset ?? 0) + ext.byteLength), `${label}: encoded geometry ${i}`);
    }
  }
}

test('GLB image swap aligns chunks and preserves ordinary/meshopt/animation payloads', () => {
  const json = { asset: { version: '2.0' }, buffers: [{ byteLength: 36 }], bufferViews: [
    { buffer: 0, byteOffset: 0, byteLength: 8 }, { buffer: 0, byteOffset: 8, byteLength: 5 },
    { buffer: 0, byteOffset: 16, byteLength: 8, extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: 24, byteLength: 8, count: 2, byteStride: 4, mode: 'ATTRIBUTES' } } },
    { buffer: 0, byteOffset: 32, byteLength: 4 },
  ], images: [{ bufferView: 1, mimeType: 'image/png' }], accessors: [{ bufferView: 0 }, { bufferView: 3 }], animations: [{ samplers: [{ input: 0, output: 1 }] }] };
  const g = readGlb(writeGlb({ json, bin: Buffer.from(Array.from({ length: 36 }, (_, i) => i)) }));
  const out = readGlb(writeGlb(replaceImages(g, new Map([[0, { bytes: Buffer.from([5, 6, 7, 8, 9, 10, 11, 12, 13]), mimeType: 'image/jpeg' }]]))));
  assert.deepEqual(imageBytes(out, 0), Buffer.from([5, 6, 7, 8, 9, 10, 11, 12, 13]));
  for (const i of [0, 2, 3]) assert.deepEqual(viewBytes(out, i), viewBytes(g, i));
  const ext = out.json.bufferViews[2].extensions.EXT_meshopt_compression;
  assert.equal(ext.byteOffset, 28); assert.deepEqual(out.bin.subarray(28, 36), g.bin.subarray(24, 32));
  assert.deepEqual(out.json.animations, g.json.animations);
  assert.ok(out.json.bufferViews.every(v => v.byteOffset % 4 === 0));
  assert.deepEqual(writeGlb(out), writeGlb(readGlb(writeGlb(out))));
});

test('GLB refuses truncated data and image ranges that alias geometry', () => {
  assert.throws(() => readGlb(Buffer.alloc(24)), /Invalid GLB/);
  const g = { json: { buffers: [{ byteLength: 8 }], images: [{ bufferView: 0 }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 8 }, { buffer: 0, byteOffset: 4, byteLength: 4 }], accessors: [] }, bin: Buffer.alloc(8) };
  assert.throws(() => replaceImages(g, new Map([[0, { bytes: Buffer.alloc(4), mimeType: 'image/png' }]])), /aliases/);
  const b = writeGlb(g); assert.throws(() => readGlb(b.subarray(0, b.length - 1)), /length/);
});

test('dilation at 256 removes source background within four pixels, including corners and holes', () => {
  const width = 256, mask = new Uint8Array(width * width), data = Buffer.alloc(width * width * 4);
  for (let i = 0; i < mask.length; i++) { data.set([255, 0, 255, 255], 4 * i); }
  for (let y = 60; y <= 110; y++) for (let x = 60; x <= 110; x++) if (!(x > 76 && x < 90 && y > 76 && y < 90)) { const i = y * width + x; mask[i] = 1; data.set([17, 90, 120, 255], 4 * i); }
  mask[0] = 1; data.set([17, 90, 120, 255], 0);
  const padded = dilateIslands(data, width, width, mask);
  for (let i = 0; i < mask.length; i++) if (mask[i]) {
    assert.deepEqual(padded.subarray(4 * i, 4 * i + 4), data.subarray(4 * i, 4 * i + 4));
    const x = i % width, y = Math.floor(i / width);
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (x + dx >= 0 && x + dx < width && y + dy >= 0 && y + dy < width) {
      const n = 4 * ((y + dy) * width + x + dx); assert.equal(padded[n], 17); assert.equal(padded[n + 1], 90);
    }
  }
  assert.deepEqual(padded.subarray(4 * 250, 4 * 251), Buffer.from([255, 0, 255, 255]));
});

test('resize uses premultiplied alpha and dilation does not grow cutout coverage', async () => {
  const data = Buffer.alloc(32 * 32 * 4), mask = new Uint8Array(32 * 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const i = y * 32 + x; data.set(x < 16 ? [0, 200, 0, 255] : [255, 0, 255, 0], 4 * i); mask[i] = x < 16 ? 1 : 0; }
  const filled = dilateIslands(data, 32, 32, mask, 4);
  for (let i = 0; i < mask.length; i++) assert.equal(filled[4 * i + 3], data[4 * i + 3]);
  const { data: resized } = await resizeRgba(data, 32, 32, 8);
  for (let i = 0; i < resized.length; i += 4) if (resized[i + 3] > 12) { assert.ok(resized[i] < 3); assert.ok(resized[i + 2] < 3); assert.ok(resized[i + 1] >= 190); }
});

test('CIEDE2000 matches published pairs; palette differs in hue and lightness', () => {
  for (const [a, b, expected] of [
    [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
    [[50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615],
    [[50, 0, 0], [50, -1, 2], 2.3669],
  ]) assert.ok(Math.abs(deltaE2000(a, b) - expected) < .0001);
  for (const [i, a] of PALETTE.entries()) for (const b of PALETTE.slice(i + 1)) assert.ok(deltaE2000(a.lab, b.lab) >= 15);
  assert.equal(new Set(PALETTE.map(p => p.lab[0])).size, 8);
  assert.ok(PALETTE[6].lab[0] >= 32 && PALETTE[6].lab[0] <= 36, 'P7 remains readable charcoal');
  for (const rgb of [[0, 0, 0], [255, 255, 255], [80, 121, 170]]) assert.deepEqual(labToRgb(...rgbToLab(...rgb)), rgb);
});

test('shirt recolour excludes exposed skin and preserves fabric lightness differences', () => {
  const data = Buffer.from([184, 107, 56, 255, 161, 90, 42, 255, 220, 165, 131, 255, 184, 107, 56, 255]);
  const mask = shirtMask(data, Uint8Array.from([1, 1, 1, 0])); assert.deepEqual([...mask], [1, 1, 0, 0]);
  const out = recolourShirt(data, mask, PALETTE[2].lab);
  assert.deepEqual(out.subarray(8), data.subarray(8));
  const oldDelta = rgbToLab(...data.subarray(0, 3))[0] - rgbToLab(...data.subarray(4, 7))[0];
  const newDelta = rgbToLab(...out.subarray(0, 3))[0] - rgbToLab(...out.subarray(4, 7))[0];
  assert.ok(Math.abs(oldDelta - newDelta) < .7);
});

test('hair cutout only affects named hair and follows actual MSAA target and TIER', () => {
  const runtime = fs.readFileSync(path.join(root, 'js/npc4.js'), 'utf8');
  const helper = runtime.slice(runtime.indexOf('  function configureNpc4HairMaterial('), runtime.indexOf('  function setModel('));
  for (const tier of [0, 1, 2, 3]) {
    const configure = new Function('TIER', helper + ';return configureNpc4HairMaterial;')(tier);
    let calls = 0;
    const body = { name: 'BakedMaterial.002', alphaTest: 0, alphaToCoverage: false, onBeforeRender() { calls++; } };
    const original = body.onBeforeRender; configure(body); assert.equal(body.alphaTest, 0); assert.equal(body.onBeforeRender, original);
    const hair = { name: 'Hair.002', onBeforeRender() { calls++; } }; configure(hair); assert.equal(hair.alphaTest, .5);
    hair.onBeforeRender({ getRenderTarget: () => ({ samples: 4 }) }); assert.equal(hair.alphaToCoverage, tier >= 2);
    hair.onBeforeRender({ getRenderTarget: () => ({ samples: 0 }) }); assert.equal(hair.alphaToCoverage, false);
    hair.onBeforeRender({ getRenderTarget: () => null, getContext: () => ({ getContextAttributes: () => ({ antialias: true }) }) }); assert.equal(hair.alphaToCoverage, tier >= 2);
    hair.onBeforeRender({ getRenderTarget: () => null, getContext: () => ({ getContextAttributes: () => ({ antialias: false }) }) }); assert.equal(hair.alphaToCoverage, false);
    assert.equal(calls, 4);
  }
});

test('root catalog aliases existing l0_f0 variants and fallback uses role base, not cache key', () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'content/npc4/expand.json')));
  for (const [base, entry] of Object.entries(catalog.assets)) {
    assert.equal(entry.full, `assets/npc4_${base}_l0_f0.glb`);
    assert.equal(entry.lite, `assets_lite/npc4_${base}_l0_f0.glb`);
    assert.ok(entry.variants.some(v => v.full === entry.full && v.lite === entry.lite));
  }
  const runtime = fs.readFileSync(path.join(root, 'js/npc4.js'), 'utf8');
  assert.ok(runtime.includes('assets/npc4_${a.role.base}_l0_f0.glb'));
  assert.ok(!/npc4_P[1-8]\.glb/.test(JSON.stringify(catalog)));
});

test('all 96 deliverables preserve tier geometry/animation, dimensions, bytes and manifest hashes', { skip: !hasOutputs && 'Run asset rebuild or set A2_SOURCE_DIR / A2_LITE_SOURCE_DIR / A2_OUTPUT_DIR for integration' }, async t => {
  const sharp = getSharp(), manifest = JSON.parse(fs.readFileSync(path.join(outputDir, 'MANIFEST.json')));
  assert.equal(manifest.length, 96); assert.equal(new Set(manifest.map(m => m.path)).size, 96);
  let beforeLite = 0, afterLite = 0, memoryBefore = 0, memoryAfter = 0;
  for (const name of VARIANTS) {
    for (const tier of ['assets', 'assets_lite']) {
      const source = blob(path.join(tier === 'assets' ? sourceDir : liteDir, name)), output = blob(path.join(outputDir, tier, name));
      const g = readGlb(source), result = readGlb(output); immutableGeometry(g, result, `${tier}/${name}`);
      const m = manifest.find(m => m.path === `${tier}/${name}`);
      assert.equal(m.bytes, output.length); assert.equal(m.sha256, sha256(output)); assert.equal(m.notes.geometry_sha256, sha256(source));
      assert.equal(m.source_sha256, sha256(blob(path.join(sourceDir, name))));
      for (let i = 0; i < g.json.images.length; i++) {
        const old = await sharp(imageBytes(g, i)).metadata(), newer = await sharp(imageBytes(result, i)).metadata();
        assert.ok(Math.max(newer.width, newer.height) <= (tier === 'assets' ? 2048 : 1024));
        assert.ok(newer.width <= old.width && newer.height <= old.height);
        if (tier === 'assets_lite') { memoryBefore += old.width * old.height * 4 * 1.33; memoryAfter += newer.width * newer.height * 4 * 1.33; }
        if (i !== 1) assert.deepEqual(imageBytes(g, i), imageBytes(result, i), 'normal/ORM map must be unchanged');
      }
      if (tier === 'assets_lite') { beforeLite += source.length; afterLite += output.length; }
    }
  }
  assert.ok(afterLite <= beforeLite, `lite bytes ${afterLite} > ${beforeLite}`); assert.ok(memoryAfter <= memoryBefore);
  t.diagnostic(`lite ${beforeLite} → ${afterLite} bytes; RGBA+mips ${memoryBefore} → ${memoryAfter}`);
});

test('encoded l2 shirt means satisfy pairwise ΔE2000 ≥15 at both tiers and both faces', { skip: !hasOutputs }, async t => {
  const sharp = getSharp();
  for (const tier of ['assets', 'assets_lite']) for (const face of [0, 1]) {
    const means = [];
    for (const p of PALETTE) {
      const name = `npc4_${p.base}_l2_f${face}.glb`, source = readGlb(blob(path.join(sourceDir, name))), output = readGlb(blob(path.join(outputDir, tier, name)));
      const image = imageBytes(source, 1), meta = await sharp(image).metadata(), rgba = await sharp(image).ensureAlpha().raw().toBuffer();
      const masks = await uvMasks(source, 1, meta.width, meta.height), shirt = shirtMask(rgba, masks.island, meta.width, meta.height, masks.skin, masks.exposed);
      assert.ok(shirt.reduce((n, v) => n + v, 0) > 1000, 'meaningful cloth area');
      const out = await sharp(imageBytes(output, 1)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const scaledMask = await sharp(shirt, { raw: { width: meta.width, height: meta.height, channels: 1 } }).resize(out.info.width, out.info.height, { kernel: 'nearest' }).toColourspace('b-w').raw().toBuffer();
      means.push(meanLab(out.data, scaledMask));
      if (p.base === 'P7') assert.ok(means.at(-1)[0] >= 32 && means.at(-1)[0] <= 36, `${tier} f${face}: encoded P7 L*`);
      // Recolour itself is bit-exact outside the accepted garment mask.
      const recoloured = recolourShirt(rgba, shirt, p.lab);
      for (let i = 0; i < shirt.length; i++) if (!shirt[i]) for (let k = 0; k < 4; k++) assert.equal(recoloured[4 * i + k], rgba[4 * i + k]);
    }
    let min = Infinity;
    for (const [i, a] of means.entries()) for (const b of means.slice(i + 1)) { const d = deltaE2000(a, b); min = Math.min(min, d); assert.ok(d >= 15, `${tier} f${face}: ΔE ${d}`); }
    const spread = Math.max(...means.map(m => m[0])) - Math.min(...means.map(m => m[0])); assert.ok(spread >= 25);
    t.diagnostic(`${tier} f${face}: min ΔE ${min.toFixed(3)}; L* spread ${spread.toFixed(3)}`);
  }
});

// Independent output oracle: learn the old orange hue band from the donor's
// saturated garment pixels, not from shirtMask or the recoloured result. Warm
// earth-yellow and brick-brown are intentional palette colours, not old orange.
function hsvAt(rgba, i) {
  const r = rgba[4 * i], g = rgba[4 * i + 1], b = rgba[4 * i + 2];
  const v = Math.max(r, g, b), d = v - Math.min(r, g, b);
  const h = !d ? 0 : v === r ? 60 * ((g - b) / d % 6) : v === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return [(h + 360) % 360, v ? d / v : 0, v / 255];
}

// Independent anatomical oracle: retain the original UVs and weights, but
// classify only the requested bones as head for the existing UV rasterizer.
// Skin colour comes from the source texture, never from the recolour mask.
async function sourceSkinRegion(source, width, height, bonePattern, rgba) {
  const json = structuredClone(source.json);
  for (const node of json.nodes) node.name = bonePattern.test(node.name || '') ? 'head' : 'other';
  const weighted = (await uvMasks({...source, json}, 1, width, height)).skin;
  return Uint8Array.from(weighted, (v, i) => {
    const [h, s, value] = hsvAt(rgba, i);
    return v && h >= 12 && h <= 42 && s >= .15 && s <= .5 && value >= .2 ? 1 : 0;
  });
}
function tealRegion(rgba, region, width) {
  const teal = Uint8Array.from(region, (v, i) => {
    if (!v) return 0;
    const [, a, b] = rgbToLab(...rgba.subarray(4 * i, 4 * i + 3)), hue = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
    return hue >= 150 && hue <= 170 ? 1 : 0;
  });
  const visited = new Uint8Array(region.length), islands = [], height = region.length / width;
  for (let i = 0; i < teal.length; i++) if (teal[i] && !visited[i]) {
    const queue = [i]; visited[i] = 1;
    for (let at = 0; at < queue.length; at++) {
      const p = queue[at], x = p % width, y = Math.floor(p / width);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const n = p + dy * width + dx;
        if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height || !teal[n] || visited[n]) continue;
        visited[n] = 1; queue.push(n);
      }
    }
    islands.push(queue.length);
  }
  const total = region.reduce((s, n) => s + n, 0), count = teal.reduce((s, n) => s + n, 0);
  return {total, count, percent: 100 * count / total, islands, mask: teal};
}

test('ASSET1 P2 source chest/neck skin has <=0.05% teal and face has no teal islands >=4 pixels', {skip: !hasOutputs}, async t => {
  const sharp = getSharp(), results = [], failures = [];
  const evidence = process.env.A2_REGION_DIR; if (evidence) fs.mkdirSync(evidence, {recursive: true});
  for (const tier of ['assets', 'assets_lite']) for (const face of [0, 1]) {
    const name = `npc4_P2_l2_f${face}.glb`, source = readGlb(blob(path.join(sourceDir, name))), output = readGlb(blob(path.join(outputDir, tier, name)));
    const decoded = await sharp(imageBytes(output, 1)).ensureAlpha().raw().toBuffer({resolveWithObject: true});
    const {width, height} = decoded.info;
    const original = await sharp(imageBytes(source, 1)).resize(width, height, {kernel: 'lanczos3'}).ensureAlpha().raw().toBuffer();
    for (const [region, bones] of [['chest-neck', /spine|chest|neck/i], ['face', /head/i]]) {
      const mask = await sourceSkinRegion(source, width, height, bones, original), metric = tealRegion(decoded.data, mask, width);
      assert.ok(metric.total > (region === 'face' ? 1000 : 200), `${tier} f${face} ${region}: meaningful source region`);
      const row = {tier, face, region, width, height, ...metric}; delete row.mask; results.push(row); t.diagnostic(JSON.stringify(row));
      if (region === 'chest-neck' && metric.percent > .05) failures.push(row);
      if (region === 'face' && metric.islands.some(n => n >= 4)) failures.push(row);
      if (evidence) {
        const image = data => sharp(Buffer.from(data), {raw: {width, height, channels: 1}}).png();
        await image(Uint8Array.from(mask, v => v * 255)).toFile(path.join(evidence, `${tier}-f${face}-${region}.png`));
        await image(Uint8Array.from(metric.mask, v => v * 255)).toFile(path.join(evidence, `${tier}-f${face}-${region}-teal.png`));
      }
    }
  }
  if (evidence) fs.writeFileSync(path.join(evidence, 'metrics.json'), JSON.stringify(results, null, 2));
  assert.deepEqual(failures, []);
});

test('l2 outputs leave ≤0.2% residual source-orange and preserve skin at mean ΔE2000 ≤1', { skip: !hasOutputs }, async t => {
  const sharp = getSharp(), failures = [];
  for (const name of VARIANTS.filter(n => n.includes('_l2_'))) {
    const source = readGlb(blob(path.join(sourceDir, name)));
    const input = await sharp(imageBytes(source, 1)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const { width, height } = input.info, masks = await uvMasks(source, 1, width, height);
    const hues = [], saturations = [];
    for (let i = 0; i < masks.garment.length; i++) if (masks.garment[i]) {
      const [h, s, v] = hsvAt(input.data, i);
      if (h >= 15 && h <= 40 && s >= .6 && v >= .3) { hues.push(h); saturations.push(s); }
    }
    assert.ok(hues.length > 1000, `${name}: meaningful source orange cluster`);
    hues.sort((a, b) => a - b); saturations.sort((a, b) => a - b);
    const quantile = (a, p) => a[Math.floor((a.length - 1) * p)];
    const lo = Math.max(15, quantile(hues, .01) - 2), hi = Math.min(40, quantile(hues, .99) + 2);
    const minSaturation = Math.max(.5, quantile(saturations, .1) - .1);
    const orange = (rgba, i) => { const [h, s, v] = hsvAt(rgba, i); return h >= lo && h <= hi && s >= minSaturation && v >= .25; };
    // Same padding, resampling and codec without recolour: isolates its effect
    // on skin from the pre-existing source/lite JPEG compression differences.
    const padded = dilateIslands(input.data, width, height, masks.island);
    for (const tier of ['assets', 'assets_lite']) {
      const output = readGlb(blob(path.join(outputDir, tier, name)));
      const decoded = await sharp(imageBytes(output, 1)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const w = decoded.info.width, h = decoded.info.height, coverage = await uvMasks(output, 1, w, h);
      const resized = await resizeRgba(padded, width, height, Math.max(w, h));
      const controlBytes = await sharp(resized.data, { raw: { width: w, height: h, channels: 4 } }).removeAlpha()
        .jpeg({ quality: 90, chromaSubsampling: '4:4:4', progressive: false, mozjpeg: false }).toBuffer();
      const control = await sharp(controlBytes).ensureAlpha().raw().toBuffer();
      let garment = 0, residual = 0, originalOrange = 0, skin = 0, skinDelta = 0;
      for (let i = 0; i < coverage.island.length; i++) {
        if (!coverage.island[i]) continue;
        const sourceOrange = orange(control, i);
        // Count all garment UV coverage, without the old height/triangle cap.
        // Skin-weighted face/hands are excluded: their natural warm colours
        // overlap the orange hue band (particularly P2 and P8).
        if (coverage.garment[i]) {
          garment++; if (sourceOrange) originalOrange++; if (orange(decoded.data, i)) residual++;
        }
        const [hue, saturation, value] = hsvAt(control, i);
        if (coverage.exposed[i] && hue >= 12 && hue <= 42 && saturation >= .15 && saturation <= .5 && value >= .2) {
          skin++;
          skinDelta += deltaE2000(rgbToLab(...control.subarray(4 * i, 4 * i + 3)), rgbToLab(...decoded.data.subarray(4 * i, 4 * i + 3)));
        }
      }
      assert.ok(garment > 10000 && originalOrange / garment > .01, `${tier}/${name}: oracle detects unrecoloured garments`);
      assert.ok(skin > 1000, `${tier}/${name}: meaningful face/hand/neck skin sample`);
      const percent = 100 * residual / garment, meanSkinDelta = skinDelta / skin;
      t.diagnostic(`${tier}/${name}: old orange ${residual}/${garment} = ${percent.toFixed(4)}%; source hue ${lo.toFixed(2)}–${hi.toFixed(2)}°, S≥${minSaturation.toFixed(3)}; skin ${skin} texels mean ΔE2000 ${meanSkinDelta.toFixed(4)}`);
      if (percent > .2) failures.push(`${tier}/${name}: orange ${percent.toFixed(4)}% > 0.2%`);
      if (meanSkinDelta > 1) failures.push(`${tier}/${name}: skin ΔE2000 ${meanSkinDelta.toFixed(4)} > 1`);
    }
  }
  assert.deepEqual(failures, []);
});

test('rebuild is byte-identical for the same full and lite inputs', { skip: !hasOutputs }, async () => {
  const name = 'npc4_P1_l2_f0.glb', full = blob(path.join(sourceDir, name)), lite = blob(path.join(liteDir, name));
  const first = await rebuildVariant(full, lite, name), second = await rebuildVariant(full, lite, name);
  for (const tier of ['full', 'lite']) {
    assert.deepEqual(first[tier], second[tier]);
    assert.deepEqual(first[tier], blob(path.join(outputDir, tier === 'full' ? 'assets' : 'assets_lite', name)));
  }
});
