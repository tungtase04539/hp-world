import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { envSkip, pathHas } from './helpers/env_gate.mjs';
import { gunzipSync } from 'node:zlib';
await import('./net/register.mjs');
const THREE = await import('three');
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
const { makeN1Player } = await import('../js/n1_character.js');
const { configureN1Assets, n2OutfitURL, n2SharedBodyURL } = await import('../js/n1_assets.js');
const { PAID_OUTFITS } = await import('../js/shared/roleplay.js');
const { readModel, primitiveData, splitOutfit, sharedBody, paintedAlbedo, rasterUV, THEMES, sha256, sharp } = await import('../tools/n2_split.mjs');
const { readGlb, writeGlb, imageBytes, replaceImages } = await import('../tools/lib/glb_io.mjs');

// Missing external inputs produce a named ENV skip, not a silent pass.
// HP_TEST_STRICT=1 runs asset acceptance; A12_ALLOW_MISSING_FIXTURES=1 stays unit-only.
const sourceRoot = process.env.A12_SOURCE_ROOT || '/work/attach/A12-in/src';
const outputRoot = process.env.A12_OUTPUT_ROOT || '/work/evidence/out-assets';
const liteRoot = process.env.A12_LITE_SOURCE_ROOT || path.resolve('assets_lite');
const designRoot = process.env.A12_DESIGN_ROOT || '/work/attach/A12';
const evidenceRoot = process.env.A12_EVIDENCE_ROOT || '/work/evidence/a12';
const allowMissing = process.env.A12_ALLOW_MISSING_FIXTURES === '1';
const inputPaths = {
  source: ['A12_SOURCE_ROOT', sourceRoot],
  output: ['A12_OUTPUT_ROOT', outputRoot],
  lite: ['A12_LITE_SOURCE_ROOT', liteRoot],
  design: ['A12_DESIGN_ROOT', designRoot],
};
const a12Gate = (...inputs) => envSkip('A12 inputs', {
  missing: inputs.map(key => inputPaths[key]).filter(([, root]) => !pathHas(root)).map(([name, root]) => `${name} (${root})`),
  owner: 'A12F / A20', hint: 'supply the pinned source, split output and design roots read by this case',
});
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const baseName = gender => gender === 'male' ? 'N1_Nam.glb' : 'N1_Nu.glb';
async function output(rel) {
  try { return await fs.readFile(path.join(outputRoot, rel)); }
  catch (e) { if (e.code !== 'ENOENT') throw e; return gunzipSync(await fs.readFile(path.join(outputRoot, rel + '.gz'))); }
}
function geometryOnly(bytes) {
  const original = readGlb(bytes);
  // Node has no image decoder. Also remove the unused JPEG/PNG payloads from
  // fixture buffers: otherwise GLTFParser retains a 40 MB actor for every URL.
  // replaceImages relocates non-image and meshopt spans without changing bytes.
  const g = replaceImages(original, new Map((original.json.images || []).map((_, i) => [i, { bytes: Buffer.alloc(4), mimeType: 'image/png' }])));
  delete g.json.images; delete g.json.textures;
  for (const m of g.json.materials || []) {
    delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture;
    if (m.pbrMetallicRoughness) { delete m.pbrMetallicRoughness.baseColorTexture; delete m.pbrMetallicRoughness.metallicRoughnessTexture; }
  }
  const result = writeGlb(g); return result.buffer.slice(result.byteOffset, result.byteOffset + result.byteLength);
}
async function parse(bytes) { return loader.parseAsync(geometryOnly(bytes), ''); }
let serial = 0;
function fixture({ legacy = false, pending, invalid, missingBody = false } = {}) {
  const requests = [], suffix = `?a12=${++serial}`;
  configureN1Assets({ male: 'assets/N1_Nam.glb', female: 'assets/N1_Nu.glb' }, s => s + suffix, s => s.replace('assets/', 'assets_lite/') + suffix, async url => {
    requests.push(url); const rel = url.split('?')[0];
    if (rel.includes('/n2s/') && legacy) throw Object.assign(new Error('HTTP 404'), { status: 404 });
    if (rel.includes('/n2s/N1_body_') && missingBody) throw Object.assign(new Error('HTTP 404 shared body'), { status: 404 });
    if (pending && rel.includes('/n2s/') && !rel.includes('/N1_body_')) await pending.promise;
    let bytes = rel.includes('/n2s/') ? await output(rel) : await fs.readFile(rel.startsWith('assets_lite/') ? path.join(liteRoot, rel.slice(12)) : path.join(sourceRoot, rel));
    if (invalid && rel.includes('/n2s/') && !rel.includes('/N1_body_')) { const g = readGlb(bytes); invalid(g); bytes = writeGlb(g); }
    return geometryOnly(bytes);
  });
  return requests;
}
const outfit = key => PAID_OUTFITS.find(x => x.n2 === key).id;
const meshes = root => { const out = []; root.traverse(m => { if (m.isSkinnedMesh) out.push(m); }); return out; };
function positions(mesh) {
  const p = mesh.geometry.attributes.position, v = new THREE.Vector3(), out = new Float64Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { mesh.getVertexPosition(i, v); mesh.localToWorld(v); v.toArray(out, i * 3); }
  return out;
}
function pose(root, animations, name) {
  const mixer = new THREE.AnimationMixer(root), clip = animations.find(a => a.name === name);
  assert.ok(clip, `missing ${name}`); mixer.clipAction(clip).play(); mixer.setTime(name === 'Walk' ? .37 : name === 'Run' ? .24 : .53);
  root.updateMatrixWorld(true); return () => { mixer.stopAllAction(); mixer.uncacheRoot(root); };
}

// Small orthographic CPU z-buffer. Labels 1=identity, 2=cloth. This measures
// visibility, never timing or GPU performance. Every triangle is rasterised.
const depthCache = new Map(); let depthRequests = 0;
function depthRender(items, yaw, width = 160, height = 200) {
  // Themes change paint, not geometry. Reuse only bit-identical skinned input
  // arrays, including identity weights and indices; every variant is still
  // independently parsed, posed and compared against its own source actor.
  const signature = JSON.stringify([yaw, width, height, items.map(item => [item.label,
    ...[item.p, item.indices, item.regionWeight].map(a => a ? sha256(Buffer.from(a.buffer, a.byteOffset, a.byteLength)) : null)])]);
  depthRequests++;
  if (depthCache.has(signature)) return depthCache.get(signature);
  const depth = new Float64Array(width * height).fill(-Infinity), labels = new Uint8Array(depth.length);
  const identityWeight = new Float64Array(depth.length);
  const ca = Math.cos(yaw), sa = Math.sin(yaw), scale = 90;
  for (const { p, indices, label, regionWeight } of items) {
    const q = new Float64Array(p.length);
    for (let i = 0; i < p.length; i += 3) {
      q[i] = width / 2 + (p[i] * ca - p[i + 2] * sa) * scale;
      q[i + 1] = height / 2 - (p[i + 1] - .85) * scale;
      q[i + 2] = p[i] * sa + p[i + 2] * ca;
    }
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
      const den = (q[b + 1] - q[c + 1]) * (q[a] - q[c]) + (q[c] - q[b]) * (q[a + 1] - q[c + 1]);
      if (Math.abs(den) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(q[a], q[b], q[c]))), x1 = Math.min(width - 1, Math.ceil(Math.max(q[a], q[b], q[c])));
      const y0 = Math.max(0, Math.floor(Math.min(q[a + 1], q[b + 1], q[c + 1]))), y1 = Math.min(height - 1, Math.ceil(Math.max(q[a + 1], q[b + 1], q[c + 1])));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const u = ((q[b + 1] - q[c + 1]) * (x + .5 - q[c]) + (q[c] - q[b]) * (y + .5 - q[c + 1])) / den;
        const v = ((q[c + 1] - q[a + 1]) * (x + .5 - q[c]) + (q[a] - q[c]) * (y + .5 - q[c + 1])) / den, w = 1 - u - v;
        if (Math.min(u, v, w) < 0) continue;
        const z = u * q[a + 2] + v * q[b + 2] + w * q[c + 2], pixel = y * width + x;
        if (z > depth[pixel] + 1e-8) { depth[pixel] = z; labels[pixel] = label;
          identityWeight[pixel] = regionWeight ? u * regionWeight[a / 3] + v * regionWeight[b / 3] + w * regionWeight[c / 3] : 0; }
      }
    }
  }
  const result = { depth, labels, identityWeight, width, height };
  depthCache.set(signature, result); return result;
}
function drawItems(root, clothing) {
  root.updateMatrixWorld(true);
  return meshes(root).map(m => {
    const a = m.geometry.attributes, regionWeight = new Float64Array(a.position.count);
    for (let i = 0; i < regionWeight.length; i++) for (let c = 0; c < 4; c++) if (/^(Head|head_end|headfront|neck|LeftHand|RightHand)$/.test(m.skeleton.bones[a.skinIndex.getComponent(i, c)]?.name)) regionWeight[i] += a.skinWeight.getComponent(i, c);
    return { p: positions(m), indices: m.geometry.index.array, label: clothing(m) ? 2 : 1, regionWeight };
  });
}
function leakPixels(before, after) {
  let leaks = 0, boundaryLeaks = 0, exposedOverlaps = 0; const pixels = [];
  for (let i = 0; i < before.labels.length; i++) if (before.labels[i] === 2 && after.labels[i] === 1 && after.depth[i] >= before.depth[i] - .002) {
    // An exposed palm can legitimately occlude the shirt/trousers when sitting.
    // Lite/full hand silhouettes differ. Test covered regions, not those palms.
    if (after.identityWeight[i] > .3) { exposedOverlaps++; continue; }
    const x = i % before.width, y = Math.floor(i / before.width);
    let boundary = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (x + dx < 0 || x + dx >= before.width || y + dy < 0 || y + dy >= before.height || before.labels[i + dy * before.width + dx] !== 2) boundary = true;
    }
    if (boundary) boundaryLeaks++; else { leaks++; pixels.push([x, y, after.depth[i] - before.depth[i], after.identityWeight[i]]); }
  }
  return { leaks, boundaryLeaks, exposedOverlaps, pixels };
}

test('outfit-only URL respects the existing full/lite resolver', () => {
  configureN1Assets({ male: 'assets/N1_Nam.glb', female: 'assets/N1_Nu.glb' }, (s, full) => `${s}?full=${full}`, s => s.replace('assets/', 'assets_lite/'));
  assert.equal(n2OutfitURL('hai_dang', 'male', false), 'assets/n2s/hai_dang_male.glb?full=true');
  assert.equal(n2OutfitURL('hai_dang', 'female', true), 'assets_lite/n2s/hai_dang_female.glb');
  assert.equal(n2SharedBodyURL('male', false), 'assets/n2s/N1_body_male.glb?full=true');
  configureN1Assets({ male: 'custom-male', female: 'custom-female' }, s => s, s => s);
  assert.equal(n2SharedBodyURL('male', false), null, 'custom actors must retain their configured source/rig');
});

test('all 32 clothing GLBs: budgets, no identity meshes/maps, all clips, five poses and 12 CPU depth orbits', { skip: allowMissing || a12Gate('source', 'output', 'lite') }, async () => {
  const records = [];
  const selectedThemes = process.env.A12_TEST_THEME ? THEMES.filter(k => k === process.env.A12_TEST_THEME) : THEMES;
  assert.ok(selectedThemes.length, 'Unknown A12_TEST_THEME');
  for (const gender of ['male', 'female']) for (const key of selectedThemes) {
    const original = await readModel(path.join(sourceRoot, `assets/n2/${key}_${gender}.glb`));
    const oldGLTF = await parse(original.bytes), oldRoot = oldGLTF.scene;
    const oldCloth = meshes(oldRoot)[0], source = primitiveData(original), used = [...new Set(source.indices)].sort((a, b) => a - b);
    for (const lite of [false, true]) {
      const rel = `${lite ? 'assets_lite' : 'assets'}/n2s/${key}_${gender}.glb`, bytes = await output(rel), split = await readModel(bytes), s = split.json;
      assert.ok(bytes.length <= (lite ? 4 : 12) * 1e6, rel + ' byte budget');
      assert.equal(s.meshes.length, 1); assert.equal(s.meshes[0].primitives.length, 1); assert.equal(s.materials.length, 1); assert.equal(s.images.length, 3);
      const current = primitiveData(split); assert.equal(current.indices.length, source.indices.length);
      assert.equal(current.attributes.POSITION.length / 3, used.length, 'only referenced clothing vertices survive');
      for (const name of ['POSITION', 'NORMAL', 'TEXCOORD_0', 'TANGENT', 'WEIGHTS_0']) {
        const width = source.attributes[name].length / (source.attributes.POSITION.length / 3);
        for (let i = 0; i < used.length; i++) for (let k = 0; k < width; k++) assert.equal(current.attributes[name][i * width + k], source.attributes[name][used[i] * width + k], `${rel}/${name}`);
      }
      const requests = fixture(), rig = makeN1Player({ gender }); await rig.ready;
      if (lite) { rig.tickN1(.05, 40); await rig.ready; }
      const root = rig.group.getObjectByName('N1_' + gender), beforeRequests = requests.length;
      rig.setOutfit(outfit(key)); await rig.ready; assert.equal(rig.n1Status().error, null);
      assert.equal(root, rig.group.getObjectByName('N1_' + gender));
      assert.equal(requests.length - beforeRequests, lite ? 2 : 1, 'lite first wear acquires its seam body once, plus one outfit');
      assert.equal(requests.slice(beforeRequests).filter(u => !u.includes('/N1_body_')).length, 1, 'one clothing file per wardrobe switch');
      const cloth = meshes(root).find(m => m.userData.n2Garment), body = meshes(root).find(m => !m.userData.n2Garment);
      assert.equal(cloth.skeleton, body.skeleton, 'one skeleton/bone texture for both');
      const newGLTF = await parse(bytes), baseGLTF = await parse(await output(`${lite ? 'assets_lite' : 'assets'}/n2s/N1_body_${gender}.glb`));
      const combined = s.scenes[0].extras.n2Split.clips.map(n => newGLTF.animations.find(a => a.name === n) || baseGLTF.animations.find(a => a.name === n));
      assert.equal(combined.length, oldGLTF.animations.length);
      for (const oldClip of oldGLTF.animations) {
        const newer = combined.find(a => a.name === oldClip.name); assert.ok(newer);
        assert.deepEqual(newer.tracks.map(t => [t.name, [...t.times], [...t.values]]), oldClip.tracks.map(t => [t.name, [...t.times], [...t.values]]));
      }
      let maxError = 0, leaks = 0, boundaryLeaks = 0, exposedOverlaps = 0; const poseDetails = [];
      for (const name of ['Idle', 'Walk', 'Run', 'Sit', 'ride']) {
        let restoreOld, restoreNew, legacyRig;
        if (name === 'ride') {
          fixture({ legacy: true }); legacyRig = makeN1Player({ gender }); await legacyRig.ready;
          legacyRig.setOutfit(outfit(key)); await legacyRig.ready; assert.equal(legacyRig.n1Status().error, null);
          legacyRig.ride(true, { type: 'scooter', steer: .35 }); rig.ride(true, { type: 'scooter', steer: .35 });
        } else { restoreOld = pose(oldRoot, oldGLTF.animations, name); restoreNew = pose(root, combined, name); }
        const refRoot = legacyRig ? legacyRig.group.getObjectByName('N1_' + gender) : oldRoot;
        const refCloth = legacyRig ? meshes(refRoot)[0] : oldCloth;
        refRoot.updateMatrixWorld(true); root.updateMatrixWorld(true);
        const op = positions(refCloth), np = positions(cloth);
        for (let i = 0; i < used.length; i++) maxError = Math.max(maxError, Math.hypot(...[0, 1, 2].map(k => np[i * 3 + k] - op[used[i] * 3 + k])));
        const oldItems = drawItems(refRoot, m => m === refCloth), newItems = drawItems(root, m => m === cloth);
        let poseLeaks = 0, poseBoundary = 0, identityError = 0; const leakLocations = [];
        const oi = oldItems.find(m => m.label === 1), ni = newItems.find(m => m.label === 1);
        if (oi.p.length === ni.p.length) for (let i = 0; i < oi.p.length; i++) identityError = Math.max(identityError, Math.abs(oi.p[i] - ni.p[i]));
        for (let angle = 0; angle < 12; angle++) {
          const before = depthRender(oldItems, angle * Math.PI / 6), after = depthRender(newItems, angle * Math.PI / 6);
          const result = leakPixels(before, after);
          if (result.leaks && process.env.A12_DEBUG_DEPTH === '1') {
            const pixels = Buffer.alloc(before.width * 2 * before.height * 3);
            for (let side = 0; side < 2; side++) for (let i = 0; i < before.labels.length; i++) {
              const label = (side ? after : before).labels[i], x = i % before.width + side * before.width, y = Math.floor(i / before.width);
              const colour = side && before.labels[i] === 2 && label === 1 ? [255, 20, 20] : [[240, 240, 240], [211, 153, 116], [40, 94, 130]][label];
              pixels.set(colour, (y * before.width * 2 + x) * 3);
            }
            await sharp(pixels, { raw: { width: before.width * 2, height: before.height, channels: 3 } }).resize(640, 400, { kernel: 'nearest' })
              .png().toFile(path.join(evidenceRoot, `depth-${gender}-${lite}-${name}-${angle}.png`));
          }
          leaks += result.leaks; boundaryLeaks += result.boundaryLeaks;
          exposedOverlaps += result.exposedOverlaps;
          poseLeaks += result.leaks; poseBoundary += result.boundaryLeaks; if (result.leaks) leakLocations.push({angle,pixels:result.pixels});
        }
        poseDetails.push({ name, leaks: poseLeaks, boundary: poseBoundary, identityError, leakLocations });
        restoreOld?.(); restoreNew?.(); if (legacyRig) { legacyRig.disposeN1(); rig.ride(false); }
      }
      records.push({ path: rel, maxPositionErrorMetres: maxError, interiorLeakPixels: leaks, onePixelBoundaryChanges: boundaryLeaks, exposedHandNeckOverlaps: exposedOverlaps, poses: 5, orbitsPerPose: 12, switchRequests: requests.length - beforeRequests, poseDetails });
      await fs.mkdir(evidenceRoot, { recursive: true }); await fs.writeFile(path.join(evidenceRoot, 'pose-depth.json'), JSON.stringify(records, null, 2));
      rig.disposeN1();
    }
  }
  assert.deepEqual(records.filter(r => r.maxPositionErrorMetres > .01 || r.interiorLeakPixels > 0)
    .map(r => ({ path: r.path, error: r.maxPositionErrorMetres, leaks: r.interiorLeakPixels })), [], 'pose/depth acceptance failures');
  await fs.writeFile(path.join(evidenceRoot, 'raster-cache.json'), JSON.stringify({ requests: depthRequests, uniqueRenders: depthCache.size, reuse: 'SHA256 of exact skinned positions, indices, region weights, labels, camera angle and dimensions' }, null, 2));
});

test('same input gives identical GLB bytes in both tiers and supplied repaints are the texture source', { skip: allowMissing || a12Gate('source', 'output', 'design') }, async () => {
  for (const gender of ['male', 'female']) {
    const base = await readModel(path.join(sourceRoot, 'assets', baseName(gender))), actor = await readModel(path.join(sourceRoot, `assets/n2/hai_dang_${gender}.glb`));
    let painted;
    for (const lite of [false, true]) {
      const result = await splitOutfit({ base, actor, key: 'hai_dang', gender, lite, designRoot, painted }); painted = result.painted;
      assert.equal(sha256(result.bytes), sha256(await output(result.manifest.path)));
      assert.ok(result.manifest.vramBytes <= 64 * 1024 ** 2);
      if (gender === 'male') assert.equal(result.manifest.notes.repaints[0].sha256, sha256(await fs.readFile(path.join(designRoot, 'hai_dang_male/hai_dang_male_albedo_fixed.png'))));
    }
  }
});

test('pending outfit keeps body/mixer/hold, rapid selection is atomic, and 404 uses old actor', { skip: allowMissing || a12Gate('source', 'output') }, async () => {
  let resolve; const pending = { promise: new Promise(r => { resolve = r; }) };
  fixture({ pending }); const rig = makeN1Player(); await rig.ready;
  const root = rig.group.getObjectByName('N1_male'), original = meshes(root)[0].geometry;
  const spec = { right: [-.2, 1.15, .3], left: [.15, 1.35, .35], grip: .8 };
  rig.setHold(spec); rig.setOutfit(outfit('hai_dang')); const obsolete = rig.ready;
  assert.equal(root.visible, true); assert.equal(meshes(root)[0].geometry, original, 'pending does not expose a partially masked actor');
  rig.setOutfit(outfit('trung_thu')); resolve(); await Promise.all([obsolete, rig.ready]);
  assert.equal(rig.n1Status().error, null); assert.equal(root, rig.group.getObjectByName('N1_male'));
  assert.equal(meshes(root).filter(m => m.userData.n2Garment).length, 1);
  assert.equal(meshes(root).find(m => m.userData.n2Garment).name, 'N2_trung_thu');
  rig.tickN1(.05);
  for (const side of ['L', 'R']) assert.ok(rig.palmWorld(side, new THREE.Vector3()).distanceTo(new THREE.Vector3().fromArray(side === 'L' ? spec.left : spec.right)) < .03);
  rig.setOutfit(0); await rig.ready; assert.equal(meshes(root)[0].geometry, original); assert.equal(meshes(root).length, 1); rig.disposeN1();
  const requests = fixture({ legacy: true }), old = makeN1Player(); await old.ready; old.setOutfit(outfit('hai_dang')); await old.ready;
  assert.equal(old.n1Status().error, null); assert.ok(requests.some(u => u.includes('/n2s/')) && requests.some(u => u.includes('/n2/')));
  assert.equal(meshes(old.group.getObjectByName('N1_male')).length, 2); old.disposeN1();
});

test('invalid outfit leaves the previously visible actor intact', { skip: allowMissing || a12Gate('source', 'output') }, async () => {
  fixture({ invalid: g => { g.json.scenes[0].extras.n2Split.boneNames[0] = 'UnknownBone'; } });
  const rig = makeN1Player(); await rig.ready; const root = rig.group.getObjectByName('N1_male'), geometry = meshes(root)[0].geometry;
  rig.setOutfit(outfit('hai_dang')); await rig.ready;
  assert.match(rig.n1Status().error, /skeleton/); assert.equal(root, rig.group.getObjectByName('N1_male'));
  assert.equal(root.visible, true); assert.equal(meshes(root)[0].geometry, geometry); rig.disposeN1();
});

test('both shared body profiles preserve every N1 geometry/skin/clip accessor and adds no second lossy image encode', { skip: allowMissing || a12Gate('source', 'output') }, async () => {
  for (const gender of ['male', 'female']) for (const lite of [false, true]) {
    const base = await readModel(path.join(sourceRoot, 'assets', baseName(gender))), bytes = await output(`${lite ? 'assets_lite' : 'assets'}/n2s/N1_body_${gender}.glb`), body = await readModel(bytes);
    const material = base.json.materials[0], albedo = base.json.textures[material.pbrMetallicRoughness.baseColorTexture.index].source, normal = base.json.textures[material.normalTexture.index].source;
    assert.deepEqual(body.json.nodes, base.json.nodes); assert.deepEqual(body.json.skins, base.json.skins); assert.deepEqual(body.json.animations, base.json.animations);
    for (let i = 0; i < base.json.accessors.length; i++) assert.deepEqual(body.accessor(i), base.accessor(i));
    for (let i = 0; i < body.json.images.length; i++) {
      const meta = await sharp(imageBytes(body, i)).metadata(), size = lite ? 1024 : i === albedo ? 2048 : i === normal ? 1024 : 512;
      assert.equal(meta.width, size); assert.equal(meta.height, size);
      if (!lite && i === albedo) assert.equal(sha256(imageBytes(body, i)), sha256(imageBytes(base, i)));
      else assert.equal(meta.format, 'png');
    }
    assert.equal(sha256((await sharedBody(base, gender, lite)).bytes), sha256(bytes));
  }
});

test('Design repaints encode once; A12F trung_thu changes only forearms and preserves all hem accents', { skip: allowMissing || a12Gate('source', 'output', 'design') }, async () => {
  for (const key of ['hai_dang', 'phuong_do', 'trung_thu']) {
    let input = path.join(designRoot, `${key}_male/${key}_male_albedo_fixed.png`), options;
    if (key === 'trung_thu') {
      const base = await readModel(path.join(sourceRoot, 'assets/N1_Nam.glb')), actor = await readModel(path.join(sourceRoot, `assets/n2/${key}_male.glb`));
      const art = await paintedAlbedo(base, actor, key, 'male', designRoot), source = await sharp(input).removeAlpha().raw().toBuffer();
      const allowed = rasterUV(actor, actor.json.meshes[0].primitives[0], 4096, () => true,
        (i, p) => Math.abs(p[0]) > .27 && p[1] < 1.2 && p[1] > .85 ? undefined : false, 12);
      let changed = 0, outside = 0;
      for (let i = 0; i < allowed.length; i++) if ([0, 1, 2].some(c => source[i * 3 + c] !== art.data[i * 3 + c])) {
        changed++; if (allowed[i] < 0) outside++;
      }
      assert.ok(changed > 1000, 'remove actual stray forearm paint');
      assert.equal(outside, 0, 'jacket, intended lantern hem dots and other surfaces remain pixel-exact');
      assert.equal(art.notes[0].sha256, sha256(await fs.readFile(input)), 'keep Design source provenance');
      input = art.data; options = { raw: { width: 4096, height: 4096, channels: 3 } };
    }
    for (const lite of [false, true]) {
      const glb = await readModel(await output(`${lite ? 'assets_lite' : 'assets'}/n2s/${key}_male.glb`));
      const expected = await sharp(input, options).resize(lite ? 1024 : 2048, lite ? 1024 : 2048, { kernel: 'lanczos3' })
        .removeAlpha().jpeg({ quality: 90, chromaSubsampling: '4:4:4', quantisationTable: 0 }).toBuffer();
      assert.equal(sha256(imageBytes(glb, 0)), sha256(expected), `${key}/${lite}`);
    }
  }
});

test('two actors share outfit resources, retain independent bones and release only after the last wearer', { skip: allowMissing || a12Gate('source', 'output') }, async () => {
  const requests = fixture(), a = makeN1Player(), b = makeN1Player(); await Promise.all([a.ready, b.ready]);
  a.setOutfit(outfit('hai_dang')); b.setOutfit(outfit('hai_dang')); await Promise.all([a.ready, b.ready]);
  const am = meshes(a.group).find(m => m.userData.n2Garment), bm = meshes(b.group).find(m => m.userData.n2Garment);
  assert.equal(am.geometry, bm.geometry); assert.equal(am.material, bm.material); assert.notEqual(am.skeleton, bm.skeleton);
  assert.equal(requests.filter(u => u.includes('/n2s/hai_dang')).length, 1);
  let disposed = 0; am.material.addEventListener('dispose', () => disposed++);
  a.setOutfit(outfit('trung_thu')); await a.ready; assert.equal(disposed, 0); a.disposeN1(); assert.equal(disposed, 0);
  b.disposeN1(); assert.equal(disposed, 1);
});

test('rig B reserves a resolved outfit before rig A releases during its base await', { skip: allowMissing || a12Gate('source', 'output') }, async () => {
  fixture(); const a = makeN1Player(), b = makeN1Player(); await Promise.all([a.ready, b.ready]);
  a.setOutfit(outfit('hai_dang')); await a.ready;
  const garment = meshes(a.group).find(m => m.userData.n2Garment);
  let disposed = 0; garment.material.addEventListener('dispose', () => disposed++);
  b.setOutfit(outfit('hai_dang'));
  // B's resolved-template continuation runs first, then A releases while B
  // awaits its already cached base. A late refcount increment disposes here.
  await new Promise(resolve => queueMicrotask(() => { a.disposeN1(); resolve(); }));
  await b.ready;
  assert.equal(b.n1Status().error, null);
  assert.equal(meshes(b.group).find(m => m.userData.n2Garment).material, garment.material);
  assert.equal(disposed, 0); b.disposeN1(); assert.equal(disposed, 1);
});

test('failed base acquire releases its reservation without disposing the remaining wearer', { skip: allowMissing || a12Gate('source', 'output') }, async () => {
  const requests = fixture(), a = makeN1Player(), b = makeN1Player(); await Promise.all([a.ready, b.ready]);
  a.setOutfit(outfit('hai_dang')); await a.ready;
  const garment = meshes(a.group).find(m => m.userData.n2Garment), root = b.group.getObjectByName('N1_male');
  let disposed = 0; garment.material.addEventListener('dispose', () => disposed++);
  const suffix = '?' + requests[0].split('?')[1];
  const url = s => s + suffix + (s.includes('/N1_body_') ? '&fail=1' : '');
  configureN1Assets({ male: 'assets/N1_Nam.glb', female: 'assets/N1_Nu.glb' }, url, s => url(s.replace('assets/', 'assets_lite/')),
    async () => { throw new Error('base acquire unavailable'); });
  b.setOutfit(outfit('hai_dang')); await b.ready;
  assert.match(b.n1Status().error, /base acquire unavailable/); assert.equal(b.group.getObjectByName('N1_male'), root);
  assert.equal(disposed, 0); b.disposeN1(); assert.equal(disposed, 0); a.disposeN1(); assert.equal(disposed, 1);
});

test('bare lite keeps legacy body; wearing and removing clothes swaps surfaces on the live rig', { skip: allowMissing || a12Gate('source', 'output', 'lite') }, async () => {
  const records = [];
  for (const gender of ['male', 'female']) {
    const requests = fixture(), rig = makeN1Player({ gender }); await rig.ready;
    rig.tickN1(.05, 40); await rig.ready;
    const root = rig.group.getObjectByName('N1_' + gender), body = meshes(root)[0], skeleton = body.skeleton, geometry = body.geometry, material = body.material;
    assert.equal(body.geometry.index.count / 3, 14900);
    assert.ok(requests.some(u => u.startsWith('assets_lite/' + baseName(gender))));
    assert.ok(!requests.some(u => u.startsWith('assets_lite/n2s/')), 'bare lite never fetches a seam profile');
    rig.setHold({ right: [-.2, 1.15, .3], left: [.15, 1.35, .35], grip: .8 }); rig.tickN1(.05, 40);
    const bones = skeleton.bones.map(b => b.quaternion.toArray()), before = requests.length;
    rig.setOutfit(outfit('hai_dang')); await rig.ready;
    assert.equal(rig.n1Status().error, null); assert.equal(rig.group.getObjectByName('N1_' + gender), root);
    assert.equal(body.skeleton, skeleton); assert.equal(meshes(root).reduce((sum, m) => sum + m.geometry.index.count / 3, 0), 29900);
    assert.deepEqual(skeleton.bones.map(b => b.quaternion.toArray()), bones, 'acquire preserves the current hold/animation pose');
    assert.equal(requests.length - before, 2);
    const next = requests.length; rig.setOutfit(outfit('trung_thu')); await rig.ready;
    assert.equal(requests.length - next, 1, 'subsequent switches acquire one clothing GLB');
    rig.setOutfit(0); await rig.ready;
    assert.equal(body.geometry.index.count / 3, 14900); assert.equal(body.geometry, geometry); assert.equal(body.material, material);
    assert.equal(body.skeleton, skeleton); assert.equal(rig.group.getObjectByName('N1_' + gender), root);
    rig.tickN1(.05, 40);
    for (const [side, target] of [['L', [.15, 1.35, .35]], ['R', [-.2, 1.15, .3]]])
      assert.ok(rig.palmWorld(side, new THREE.Vector3()).distanceTo(new THREE.Vector3().fromArray(target)) < .03);
    const entry = JSON.parse(await fs.readFile(path.join(outputRoot, 'MANIFEST.json'))).find(m => m.path === `assets_lite/n2s/N1_body_${gender}.glb`);
    records.push({ gender, bareTriangles: body.geometry.index.count / 3, bareBytes: (await fs.stat(path.join(liteRoot, baseName(gender)))).size,
      wornTriangles: 29900, firstWearBodyBytes: entry.bytes, firstWearRequests: 2, laterWearRequests: 1, requests });
    rig.disposeN1();
  }
  await fs.mkdir(evidenceRoot, { recursive: true }); await fs.writeFile(path.join(evidenceRoot, 'lite-body-policy.json'), JSON.stringify(records, null, 2));
});

test('partial lite publication falls back atomically when its shared body has not arrived', { skip: allowMissing || a12Gate('source', 'output', 'lite') }, async () => {
  const requests = fixture({ missingBody: true }), rig = makeN1Player(); await rig.ready;
  rig.tickN1(.05, 40); await rig.ready; rig.setOutfit(outfit('hai_dang')); await rig.ready;
  assert.equal(rig.n1Status().error, null); assert.ok(requests.some(u => u.includes('assets_lite/n2/hai_dang')));
  assert.equal(meshes(rig.group).filter(m => m.userData.n2Garment).length, 0); rig.disposeN1();
});

test('a reordered garment joint palette binds by name, as required after host gltfpack', { skip: allowMissing || a12Gate('source', 'output') }, async () => {
  fixture({ invalid: g => {
    const j = g.json, skin = j.skins[0], n = skin.joints.length;
    skin.joints.reverse();
    const accessor = j.accessors[skin.inverseBindMatrices], view = j.bufferViews[accessor.bufferView], offset = (view.byteOffset || 0) + (accessor.byteOffset || 0);
    const previous = Buffer.from(g.bin.subarray(offset, offset + n * 64));
    for (let i = 0; i < n; i++) previous.copy(g.bin, offset + i * 64, (n - 1 - i) * 64, (n - i) * 64);
    const a = j.accessors[j.meshes[0].primitives[0].attributes.JOINTS_0], bv = j.bufferViews[a.bufferView], start = (bv.byteOffset || 0) + (a.byteOffset || 0);
    assert.equal(a.componentType, 5123);
    for (let i = 0; i < a.count * 4; i++) g.bin.writeUInt16LE(n - 1 - g.bin.readUInt16LE(start + i * 2), start + i * 2);
  } });
  const rig = makeN1Player(); await rig.ready; rig.setOutfit(outfit('hai_dang')); await rig.ready; assert.equal(rig.n1Status().error, null);
  const cloth = meshes(rig.group).find(m => m.userData.n2Garment), source = await readModel(await output('assets/n2s/hai_dang_male.glb'));
  assert.deepEqual([...cloth.geometry.attributes.skinIndex.array], [...primitiveData(source).attributes.JOINTS_0]); rig.disposeN1();
});

test('CPU visibility gate detects an accidentally restored covered body', { skip: allowMissing || a12Gate('source', 'output') }, async () => {
  fixture(); const rig = makeN1Player(); await rig.ready; rig.setOutfit(outfit('hai_dang')); await rig.ready;
  const root = rig.group.getObjectByName('N1_male'), cloth = meshes(root).find(m => m.userData.n2Garment), body = meshes(root).find(m => !m.userData.n2Garment);
  const correct = depthRender(drawItems(root, m => m === cloth), 0), masked = body.geometry;
  body.geometry = body.userData.n2OriginalGeometry;
  const broken = depthRender(drawItems(root, m => m === cloth), 0);
  assert.ok(leakPixels(correct, broken).leaks > 100, 'the z-buffer must detect a lost body mask');
  body.geometry = masked; rig.disposeN1();
});

test('the same selected outfit can be retried after a failed attachment', { skip: allowMissing || a12Gate('source', 'output') }, async () => {
  let fail = true; fixture({ invalid: g => { if (fail) g.json.scenes[0].extras.n2Split.boneNames[0] = 'UnknownBone'; fail = false; } });
  const rig = makeN1Player(); await rig.ready; const root = rig.group.getObjectByName('N1_male');
  rig.setOutfit(outfit('hai_dang')); await rig.ready; assert.match(rig.n1Status().error, /skeleton/);
  rig.setOutfit(outfit('hai_dang')); await rig.ready; assert.equal(rig.n1Status().error, null);
  assert.equal(rig.group.getObjectByName('N1_male'), root); assert.equal(meshes(root).filter(m => m.userData.n2Garment).length, 1); rig.disposeN1();
});

test('whole worn actor stays below 64 MiB at TIER 2, including retained base buffers and grip textures', { skip: allowMissing || a12Gate('source', 'output', 'lite') }, async () => {
  const manifest = JSON.parse(await fs.readFile(path.join(outputRoot, 'MANIFEST.json'))), records = [];
  for (const gender of ['male', 'female']) for (const lite of [false, true]) {
    fixture(); const rig = makeN1Player({ gender }); await rig.ready;
    if (lite) { rig.tickN1(.05, 40); await rig.ready; }
    // F4 leaves the rendered legacy lite template cached after the first wear.
    // Include those same-LOD buffers/maps even though they left the live mesh.
    const retainedLite = lite ? meshes(rig.group).map(m => m.geometry) : [];
    rig.setOutfit(outfit('hai_dang')); await rig.ready;
    const geometries = new Set(retainedLite), attributes = new Set(), skeletons = new Set();
    for (const m of meshes(rig.group.getObjectByName('N1_' + gender))) {
      for (const g of [m.geometry, m.userData.n2BaseGeometry, m.userData.n2OriginalGeometry].filter(Boolean)) geometries.add(g);
      skeletons.add(m.skeleton);
    }
    let morphTextureBytes = 0;
    for (const g of geometries) {
      for (const a of [g.index, ...Object.values(g.attributes), ...Object.values(g.morphAttributes).flat()].filter(Boolean)) attributes.add(a.isInterleavedBufferAttribute ? a.data : a);
      const morphs = g.morphAttributes.position || [];
      // Conservative WebGL2 allocation, including the original body geometry
      // rendered before the first outfit and its retained, masked variant.
      morphTextureBytes += Math.ceil(g.attributes.position.count / 4096) * 4096 * 16 * morphs.length;
    }
    const bufferBytes = [...attributes].reduce((s, a) => s + a.array.byteLength, 0);
    const boneTextureBytes = [...skeletons].reduce((s, sk) => s + (Math.ceil(Math.sqrt(sk.bones.length * 4) / 4) * 4) ** 2 * 16, 0);
    const profile = lite ? 'assets_lite' : 'assets';
    const entries = ['N1_body', 'hai_dang'].map(k => manifest.find(m => m.path === `${profile}/n2s/${k}_${gender}.glb`));
    let legacyTextures = [];
    if (lite) {
      const legacy = await readModel(path.join(liteRoot, baseName(gender))), mat = legacy.json.materials[0];
      const albedo = legacy.json.textures[mat.pbrMetallicRoughness.baseColorTexture.index].source;
      legacyTextures = await Promise.all(legacy.json.images.map(async (_, i) => {
        const meta = await sharp(imageBytes(legacy, i)).metadata();
        return { albedo: i === albedo, bytes: Math.ceil(meta.width * meta.height * 4 * 4 / 3) };
      }));
    }
    for (const tier of lite ? [0, 1, 2, 3] : [2, 3]) {
      const retainedLiteTextureBytes = legacyTextures.filter(t => tier >= 2 || t.albedo).reduce((s, t) => s + t.bytes, 0);
      const textureBytes = retainedLiteTextureBytes + entries.reduce((s, m) => s + m.textures.filter(t => tier >= 2 || t.kind === 'albedo').reduce((v, t) => v + t.rgba8MipBytes, 0), 0);
      const total = textureBytes + bufferBytes + morphTextureBytes + boneTextureBytes;
      records.push({ gender, lite, tier, textureBytes, retainedLiteTextureBytes, bufferBytes, morphTextureBytes, boneTextureBytes, total, MiB: total / 1048576 });
      assert.ok(total <= 64 * 1048576, `${gender}/${lite}/TIER ${tier}: ${total} bytes`);
    }
    rig.disposeN1();
  }
  await fs.mkdir(evidenceRoot, { recursive: true });
  await fs.writeFile(path.join(evidenceRoot, 'vram.json'), JSON.stringify({ method: 'RGBA8 mip budgets + actual runtime attribute byte lengths + padded float morph/bone textures; GPU driver overhead excluded', records }, null, 2));
});
