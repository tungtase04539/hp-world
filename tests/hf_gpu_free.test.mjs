// Hotfix 18/11 (điện thoại bị WebKit giết tab vì bộ nhớ): js/gpu_free.js nhả ảnh/mảng CPU của thứ TĨNH sau upload GPU.
// Chủ dự án: "trên máy tính vẫn giữ nguyên" ⇒ TIER ≥ 2 phải là NO-OP từng byte; TIER ≤ 1 nhả đúng loại, bỏ qua loại cấm.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../lib/three.core.js';
import { createGpuFree, textureKind, sweepScene, installGpuFree, gpuFreeStats } from '../js/gpu_free.js';

class FakeBitmap { constructor(w, h) { this.width = w; this.height = h; this.closed = 0; } close() { this.closed++; } }
globalThis.ImageBitmap ??= FakeBitmap;
const bitmap = (w = 64, h = 32) => {
  if (globalThis.ImageBitmap === FakeBitmap) return new FakeBitmap(w, h);
  return Object.assign(Object.create(globalThis.ImageBitmap.prototype), { width: w, height: h, closed: 0, close() { this.closed++; } });
};
const quiet = { onWarn: () => {} };

// Ảnh chụp TOÀN BỘ trạng thái three đọc khi upload: thuộc tính riêng + source + attribute (mảng giữ nguyên danh tính).
function snapTexture(t) {
  return { keys: Object.keys(t).sort().join(), onUpdate: t.onUpdate, version: t.version, data: t.source.data, ready: t.source.dataReady,
    dataDesc: Object.getOwnPropertyDescriptor(t.source, 'data'), user: JSON.stringify(t.userData) };
}
function snapGeometry(g) {
  const at = [...Object.values(g.attributes), g.index].filter(Boolean);
  return { keys: Object.keys(g).sort().join(), bbox: g.boundingBox, bsphere: g.boundingSphere, user: JSON.stringify(g.userData),
    attrs: at.map((a) => ({ a, array: a.array, len: a.array.length, cb: a.onUploadCallback, ver: a.version, own: Object.keys(a).sort().join() })) };
}
function sampleGeometry() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(0.5), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1));
  return g;
}
// three r186 WebGLTextures.uploadTexture gọi texture.onUpdate(texture) SAU khi đẩy điểm ảnh; WebGLAttributes gọi
// attribute.onUploadCallback() sau bufferData/bufferSubData. Mô phỏng đúng hai móc đó.
const upload = (t) => { if (t.onUpdate) t.onUpdate(t); };
const uploadGeo = (g) => { for (const a of [...Object.values(g.attributes), g.index].filter(Boolean)) (a.isInterleavedBufferAttribute ? a.data : a).onUploadCallback(); };

// Cảnh giống game: GLB địa danh (gốc userData.lodKey), atlas nhà ô, mặt tiền khu, địa danh lmp_ (ImageBitmap), mrg gộp tĩnh,
// cộng các thứ KHÔNG được đụng (nhãn atlas vẽ lại, canvas lẻ, GLB nhân vật không lodKey, mesh động tên mrg, roads).
function gameScene() {
  const scene = new THREE.Scene(), add = (o, name) => { o.name = name; scene.add(o); return o; };
  const glbRoot = new THREE.Group(); glbRoot.userData.lodKey = 'assets/nhahat.glb'; scene.add(glbRoot);
  const glbMap = new THREE.Texture(bitmap(512, 512)), glbRough = glbMap.clone(); glbRough.wrapS = THREE.RepeatWrapping;
  glbRoot.add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ map: glbMap, roughnessMap: glbRough })));
  const atlas = new THREE.CanvasTexture({ width: 2048, height: 2048 }); atlas.name = 'cellAtlas0';
  add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ map: atlas })), 'mrgm1_0,-3').matrixAutoUpdate = false;
  const facade = new THREE.CanvasTexture({ width: 512, height: 512 });
  add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ name: 'general_facade|10|12', map: facade })), 'general_I036_1_mass');
  const lmpBitmap = bitmap(1024, 768), lmp = new THREE.CanvasTexture(lmpBitmap);
  add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ map: lmp, emissiveMap: lmp })), 'lmp_svd_lachtray_stadium_seats');
  const label = new THREE.CanvasTexture({ width: 2048, height: 2048 }); label.name = 'hp_world_label_atlas';
  add(new THREE.Sprite(new THREE.SpriteMaterial({ map: label })), 'labels');
  const loose = new THREE.CanvasTexture({ width: 512, height: 512 });
  add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: loose })), 'Mesh');
  const lmpCanvas = new THREE.CanvasTexture({ width: 256, height: 256, getContext() {} });
  add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ map: lmpCanvas })), 'lmp_school_signs');
  const npcMap = new THREE.Texture(bitmap(256, 256));
  add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ map: npcMap })), 'npc_body');
  const merged = add(new THREE.Mesh(sampleGeometry(), new THREE.MeshLambertMaterial()), 'mrg10_0,-2'); merged.matrixAutoUpdate = false;
  const dynMrg = add(new THREE.Mesh(sampleGeometry(), new THREE.MeshLambertMaterial()), 'mrg10_1,1');   // matrixAutoUpdate vẫn true
  const roads = add(new THREE.Mesh(sampleGeometry(), new THREE.MeshLambertMaterial()), 'roads_0,0'); roads.matrixAutoUpdate = false;
  return { scene, glbMap, glbRough, atlas, facade, lmp, lmpBitmap, label, loose, lmpCanvas, npcMap, merged, dynMrg, roads };
}
const allTextures = (s) => [s.glbMap, s.glbRough, s.atlas, s.facade, s.lmp, s.label, s.loose, s.lmpCanvas, s.npcMap];
const allGeometries = (s) => [s.merged.geometry, s.dynMrg.geometry, s.roads.geometry];

for (const tier of [2, 3]) {
  test(`TIER ${tier}: installGpuFree trả null, không gắn listener/timer, cảnh giữ nguyên từng byte`, () => {
    const s = gameScene(), gf = createGpuFree(quiet);
    const before = [...allTextures(s).map(snapTexture), ...allGeometries(s).map(snapGeometry)];
    let listeners = 0, timers = 0; const realSet = globalThis.setInterval;
    globalThis.setInterval = (...a) => { timers++; return realSet(...a); };
    const hp = {};
    try {
      const r = installGpuFree({ tier, renderer: { properties: { get: () => ({}) }, domElement: { addEventListener: () => listeners++ } }, scene: s.scene, hp, gf });
      assert.equal(r, null);
    } finally { globalThis.setInterval = realSet; }
    assert.equal(gf.on, false); assert.equal(listeners, 0); assert.equal(timers, 0); assert.deepEqual(Object.keys(hp), []);
    assert.deepEqual(sweepScene(gf, s.scene, () => true), { tex: 0, geo: 0 });
    for (const t of allTextures(s)) upload(t);
    for (const g of allGeometries(s)) uploadGeo(g);
    const after = [...allTextures(s).map(snapTexture), ...allGeometries(s).map(snapGeometry)];
    assert.deepEqual(after, before);
    for (const g of allGeometries(s)) for (const a of [...Object.values(g.attributes), g.index]) assert.equal(a.onUploadCallback, THREE.BufferAttribute.prototype.onUploadCallback);
    assert.equal(s.merged.geometry.boundingBox, null, 'không tính trước gì ở PC');
    assert.equal(s.lmpBitmap.closed, 0);
    assert.equal(gf.stats.texMarked + gf.stats.geoMarked + gf.stats.sweeps, 0);
    // trực tiếp: mọi API đánh dấu là no-op
    assert.equal(gf.markStaticTexture(s.glbMap), false);
    assert.equal(gf.markStaticGeometry(s.merged.geometry, { reupload: true }), false);
    assert.equal(s.merged.geometry.attributes.position.version, 0);
  });
}

test('bản dùng chung chưa cài = tắt; main.js gọi installGpuFree ở CUỐI tệp (không xê dịch dòng đã ghim)', () => {
  assert.equal(gpuFreeStats().on, false);
  const src = fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8').trimEnd().split('\n');
  assert.match(src.at(-1), /^installGpuFree\(\{ tier: TIER, renderer, scene, hp: window\.__hp \}\);$/);
  assert.match(src.at(-2), /^import \{ installGpuFree \} from '\.\/gpu_free\.js';$/);
});

test('TIER 1: quét nhả đúng ứng viên đã upload, bỏ qua loại cấm; texture chưa upload thì nhả khi three upload', () => {
  const s = gameScene(), gf = createGpuFree({ tier: 1, ...quiet });
  const uploaded = new Set([s.glbMap, s.atlas, s.facade, s.lmp, s.label, s.loose, s.lmpCanvas, s.npcMap]);   // glbRough chưa
  const keep = [s.label, s.loose, s.lmpCanvas, s.npcMap].map((t) => [t, snapTexture(t)]);
  const r = sweepScene(gf, s.scene, (t) => uploaded.has(t));
  assert.equal(r.tex, 5); assert.equal(r.geo, 1);
  // nguồn GLB còn bản roughness (sampler khác) chưa upload ⇒ giữ ảnh
  assert.equal(s.glbMap.image.width, 512); assert.ok(!s.glbMap.image.__gpuFreed);
  for (const t of [s.atlas, s.facade, s.lmp]) { assert.equal(t.image.__gpuFreed, true); assert.equal(t.source.dataReady, false); assert.equal(t.userData.gpuFreed, true); }
  assert.deepEqual([s.atlas.image.width, s.atlas.image.height], [2048, 2048], 'giữ kích thước');
  assert.equal(s.lmpBitmap.closed, 1, 'ImageBitmap đóng ngay');
  upload(s.glbRough);   // three upload bản thứ hai
  assert.equal(s.glbMap.image.__gpuFreed, true); assert.equal(s.glbRough.image, s.glbMap.image);
  for (const [t, snap] of keep) assert.deepEqual(snapTexture(t), snap, 'không phải ứng viên: ' + t.name);
  // geometry: mrg tĩnh đánh dấu + needsUpdate (có thể đã upload); mrg động và roads không đụng
  const g = s.merged.geometry;
  assert.ok(g.boundingBox && g.boundingSphere);
  assert.equal(g.attributes.position.version, 1, 'needsUpdate để three gọi lại onUploadCallback');
  const counts = [g.attributes.position.count, g.index.count];
  uploadGeo(g);
  assert.equal(g.attributes.position.array.length, 0); assert.ok(g.attributes.position.array instanceof Float32Array);
  assert.equal(g.index.array.length, 0); assert.ok(g.index.array instanceof Uint16Array);
  assert.deepEqual([g.attributes.position.count, g.index.count], counts, 'three vẽ theo count');
  for (const o of [s.dynMrg, s.roads]) { uploadGeo(o.geometry); assert.equal(o.geometry.attributes.position.array.length, 12); }
  // quét lại: không đánh dấu lại, không lỗi
  sweepScene(gf, s.scene, () => true);
  assert.equal(gf.stats.attrFreed, 3); assert.equal(gf.stats.lateUploads, 0);
  assert.equal(gf.stats.bytesTex, 2048 * 2048 * 4 + 512 * 512 * 4 + 1024 * 768 * 4 + 512 * 512 * 4);
});

test('TIER 1: nguồn dùng chung với texture KHÔNG phải ứng viên thì giữ nguyên', () => {
  const s = gameScene(), gf = createGpuFree({ tier: 1, ...quiet });
  const shared = s.atlas.clone(); shared.name = 'shop_board';   // cùng nguồn, tên khác, gắn lên mesh thường
  const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: shared })); m.name = 'Mesh'; s.scene.add(m);
  sweepScene(gf, s.scene, () => true);
  assert.ok(!s.atlas.image.__gpuFreed); assert.equal(s.atlas.onUpdate, null);
});

test('TIER 1: sau khi nhả, needsUpdate không đẩy ảnh; gán ảnh mới thì upload lại bình thường; upload lại bị đếm', () => {
  let warns = 0;
  const gf = createGpuFree({ tier: 1, onWarn: () => warns++ });
  const im = bitmap(256, 128), t = new THREE.Texture(im);
  assert.equal(gf.markStaticTexture(t), true);
  assert.equal(t.image, im, 'chưa upload thì chưa nhả');
  upload(t);
  assert.equal(im.closed, 1); assert.equal(t.image.width, 256); assert.equal(t.source.dataReady, false);
  upload(t);
  assert.equal(gf.stats.lateUploads, 1); assert.equal(warns, 1);
  const im2 = bitmap(8, 8); t.image = im2; t.needsUpdate = true;
  assert.equal(t.image, im2); assert.equal(t.source.dataReady, true);
  const img = { width: 10, height: 10, complete: false }, ti = new THREE.Texture(img);
  gf.markStaticTexture(ti); upload(ti);
  assert.equal(ti.image, img, 'ảnh chưa tải xong → giữ, chờ upload thật');
  img.complete = true; upload(ti);
  assert.notEqual(ti.image, img);
});

test('TIER 1: loại cấm không bao giờ bị nhả (render target, depth, video, data, compressed, canvas không khẳng định)', () => {
  const gf = createGpuFree({ tier: 1, ...quiet });
  const rt = new THREE.RenderTarget(4, 4);
  const vid = new THREE.VideoTexture({ width: 4, height: 4, addEventListener() {}, requestVideoFrameCallback() {} });
  const list = [rt.texture, new THREE.DepthTexture(4, 4), vid, new THREE.DataTexture(new Uint8Array(16), 2, 2),
    new THREE.DataArrayTexture(new Uint8Array(16), 1, 1, 4), new THREE.CompressedTexture([{ data: new Uint8Array(8), width: 4, height: 4 }], 4, 4)];
  for (const t of list) {
    const before = snapTexture(t);
    assert.equal(gf.markStaticTexture(t, { canvas: true }), false, textureKind(t));
    upload(t);
    assert.deepEqual(snapTexture(t), before, textureKind(t));
  }
  const c = new THREE.CanvasTexture({ width: 4, height: 4 }), cs = snapTexture(c);
  assert.equal(gf.markStaticTexture(c), false); assert.deepEqual(snapTexture(c), cs);
  assert.deepEqual(list.map(textureKind), ['target', 'target', 'video', 'data', 'data', 'compressed']);
  assert.equal(gf.stats.texFreed, 0);
});

test('TIER 1: geometry bỏ qua attribute instanced/interleaved/động và morph; installGpuFree gắn listener + __hp.gpuFree', () => {
  const gf = createGpuFree({ tier: 1, ...quiet });
  const g = sampleGeometry();
  const dyn = new THREE.BufferAttribute(new Float32Array(8), 2); dyn.setUsage(THREE.DynamicDrawUsage); g.setAttribute('uv', dyn);
  const inter = new THREE.InterleavedBuffer(new Float32Array(16), 4); g.setAttribute('aInter', new THREE.InterleavedBufferAttribute(inter, 2, 0));
  const inst = new THREE.InstancedBufferAttribute(new Float32Array(4), 1); g.setAttribute('aInst', inst);
  assert.equal(gf.markStaticGeometry(g), true);
  uploadGeo(g);
  assert.equal(g.attributes.position.array.length, 0);
  assert.equal(dyn.array.length, 8); assert.equal(inter.array.length, 16); assert.equal(inst.array.length, 4);
  assert.equal(gf.stats.bytesGeo, 48 + 48 + 12);
  const morph = sampleGeometry(); morph.morphAttributes.position = [new THREE.BufferAttribute(new Float32Array(12), 3)];
  assert.equal(gf.markStaticGeometry(morph), false);
  let listeners = 0; const hp = {}, gf2 = createGpuFree(quiet);
  const api = installGpuFree({ tier: 1, renderer: { properties: { get: () => ({}) }, domElement: { addEventListener: () => listeners++ } }, scene: new THREE.Scene(), hp, gf: gf2, everyMs: 1e9 });
  try { assert.ok(api); assert.equal(listeners, 1); assert.equal(hp.gpuFree, api); assert.equal(api.stats().sweeps, 1); }
  finally { api.stop(); }
});
