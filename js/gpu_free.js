// ============ NHẢ BẢN CPU SAU KHI ĐÃ UPLOAD GPU — CHỈ ĐIỆN THOẠI (TIER ≤ 1) ============
// VÌ SAO (hotfix 18/11, iOS 15 Pro Max bị WebKit giết tab vì bộ nhớ, lúc tải và sau ~2 phút chơi): sau khi three upload,
// ảnh đã giải mã (ImageBitmap/HTMLImage/canvas) sau mỗi Texture và mảng typed sau mỗi BufferAttribute VẪN nằm ở RAM CPU —
// trên điện thoại (bộ nhớ hợp nhất, trần bộ nhớ mỗi tab) tức là ~gấp đôi. Module này nhả bản CPU của những thứ TĨNH.
// Chủ dự án 18/11: "trên máy tính vẫn giữ nguyên" ⇒ TIER ≥ 2 installGpuFree trả null, không gắn gì, không chạm thuộc tính
// nào (tests/hf_gpu_free.test.mjs kiểm từng byte). Module THUẦN (không import device.js/three) — test chạy trong node.
//
// TÍCH HỢP = 1 chỗ ở CUỐI js/main.js (installGpuFree). KHÔNG sửa nơi tạo texture/geometry: world.js, lm/index.js, npc4.js…
// bị test ghim byte/hash (b_court/opsq băm world.js, i1_offgraph băm lm/index.js, NPCIDLE3/4 so byte npc4.js). Thay vào đó
// QUÉT scene (ngay khi cài + mỗi 15 s, bắt địa danh/GLB đến muộn) và nhận diện thứ tĩnh theo dấu đã có sẵn trong mã:
//   • texture GLB địa danh: mesh nằm dưới gốc có userData.lodKey (assets.js gắn cho mọi GLB qua registerModel);
//   • atlas nhà ô 'cellAtlas<n>' (cellsink.js vẽ 1 lần);
//   • mặt tiền/biển khu 'general_facade|…'/'general_sign|…' (lm/general_compound.js vẽ 1 lần, cache theo khoá);
//   • texture địa danh tự dựng lmp_* có ảnh là ImageBitmap (worker idle_build — bitmap không bao giờ vẽ lại được);
//   • geometry gộp tĩnh mrg* của freezeStatic (world.js). Mọi bước đọc đỉnh mrg* (diet, kits, D13, vũng đèn daynight,
//     occlusion) chạy ĐỒNG BỘ ngay sau freeze — trước khi main.js chạy tới dòng cuối; khi chơi không ai đọc lại (raycast
//     __hp.pick chỉ QA → không trúng, không ném vì mảng rỗng cùng kiểu).
//
// TEXTURE: một nguồn ảnh (TextureSource) có thể dùng chung bởi nhiều Texture khác tham số (GLTFLoader clone theo sampler) —
// mỗi cache key là 1 lần upload riêng từ CÙNG ảnh ⇒ chỉ nhả khi MỌI texture của nguồn trong scene đều là ứng viên và đã
// upload (đã upload → nhả ngay; chưa → móc texture.onUpdate, three gọi SAU khi đẩy điểm ảnh). Nhả = thay source.data bằng vật
// giữ chỗ {width,height} + source.dataReady=false (+ ImageBitmap.close()). Sau đó nếu ai đặt needsUpdate, three r186
// uploadTexture chỉ đặt lại tham số, KHÔNG đẩy điểm ảnh ⇒ nội dung GPU cũ giữ nguyên, không ném lỗi; gán ảnh MỚI
// (tex.image = …) trả lại dataReady. Rủi ro còn lại: texture MỚI (cache key mới) dùng nguồn đã nhả → đen (đếm lateUploads
// nếu đi qua texture đã đánh dấu); mất ngữ cảnh WebGL ⇒ tải lại trang (nếu đã nhả gì).
// LOẠI TRỪ cứng: render target, video, depth, framebuffer, Data*/Compressed*/Cube, CanvasTexture không có opts.canvas.
// GEOMETRY: bao hộp/cầu tính TRƯỚC; onUploadCallback thay .array bằng mảng rỗng CÙNG KIỂU (count giữ — three vẽ theo count);
// geometry có thể ĐÃ upload trước khi quét ⇒ needsUpdate một lần để three gọi lại onUploadCallback (bufferSubData 1 lần,
// dưới màn chờ). Bỏ qua attribute interleaved/instanced/động và geometry có morph.

const STATIC_DRAW = 35044;   // THREE.StaticDrawUsage

export function textureKind(t) {
  if (!t || !t.isTexture) return 'none';
  if (t.isRenderTargetTexture || t.isFramebufferTexture || t.isDepthTexture) return 'target';
  if (t.isVideoTexture) return 'video';
  if (t.isCompressedTexture || t.isCompressedArrayTexture) return 'compressed';
  if (t.isDataTexture || t.isDataArrayTexture || t.isData3DTexture || t.isCubeTexture) return 'data';
  if (t.isCanvasTexture) return 'canvas';
  return 'image';
}

export function createGpuFree({ tier, onWarn = (m) => console.warn(m) } = {}) {
  let on = false;
  const stats = { on: false, texMarked: 0, texFreed: 0, texSkipped: 0, bytesTex: 0, geoMarked: 0, attrFreed: 0, bytesGeo: 0, lateUploads: 0, sweeps: 0 };
  const sources = new WeakMap();      // TextureSource → { textures:Set, uploaded:Set, freed }
  const imageUsers = new WeakMap();   // ảnh → Set(rec) các nguồn đánh dấu chưa nhả dùng chung ảnh đó
  let warned = false;
  // Chỉ TIER số ≤ 1 bật; mọi giá trị khác (2, 3, undefined…) = tắt hẳn.
  function setTier(t) { on = typeof t === 'number' && t <= 1; stats.on = on; }
  setTier(tier);
  const warnOnce = (m) => { if (!warned) { warned = true; onWarn(m); } };

  function release(rec, source) {
    if (rec.freed) return;
    const im = source.data;
    if (!im || im.__gpuFreed) { rec.freed = true; return; }
    if (im.complete === false) return;   // HTMLImage chưa tải xong: chưa có gì để nhả
    const w = im.width || im.naturalWidth || 0, h = im.height || im.naturalHeight || 0;
    rec.freed = true;
    stats.texFreed += rec.textures.size;
    stats.bytesTex += w * h * 4;
    let data = { width: w, height: h, __gpuFreed: true };
    Object.defineProperty(source, 'data', { configurable: true, enumerable: true, get: () => data,
      set: (v) => { data = v; if (!(v && v.__gpuFreed)) source.dataReady = true; } });
    source.dataReady = false;
    for (const t of rec.textures) if (t.userData) t.userData.gpuFreed = true;
    // ImageBitmap: close() nhả NGAY — chỉ khi không còn nguồn đánh dấu nào khác chưa nhả dùng chính bitmap này.
    // HTMLImage/canvas: chỉ bỏ tham chiếu (canvas có thể còn được mã khác giữ — không thu nhỏ).
    const users = imageUsers.get(im);
    if (users) users.delete(rec);
    if ((!users || !users.size) && typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap) {
      try { im.close(); } catch (e) { /* đã đóng */ }
    }
  }
  const settled = (rec) => { for (const x of rec.textures) if (!rec.uploaded.has(x)) return false; return true; };

  // opts.canvas: người gọi khẳng định CanvasTexture này không bao giờ vẽ lại. opts.uploaded: đã upload xong (quét muộn).
  // Không tự nhả ở đây (các texture cùng nguồn có thể chưa được đánh dấu) — settleTexture/onUpdate nhả.
  function markStaticTexture(t, opts = {}) {
    if (!on || !t || !t.isTexture) return false;
    const kind = textureKind(t);
    if (kind !== 'image' && !(kind === 'canvas' && opts.canvas === true)) { stats.texSkipped++; return false; }
    const source = t.source;
    if (!source) { stats.texSkipped++; return false; }
    let rec = sources.get(source);
    if (!rec) {
      sources.set(source, rec = { textures: new Set(), uploaded: new Set(), freed: false });
      const im = source.data;
      if (im && typeof im === 'object') { let u = imageUsers.get(im); if (!u) imageUsers.set(im, u = new Set()); u.add(rec); }
    }
    if (rec.textures.has(t)) { if (opts.uploaded) rec.uploaded.add(t); return true; }
    if (rec.freed) { stats.lateUploads++; warnOnce('[gpuFree] texture bound to an already released image source: ' + (t.name || t.uuid)); return false; }
    rec.textures.add(t);
    if (opts.uploaded) rec.uploaded.add(t);
    stats.texMarked++;
    const prev = t.onUpdate;
    t.onUpdate = function (tex) {
      if (prev) prev.call(this, tex);
      if (rec.freed) { stats.lateUploads++; warnOnce('[gpuFree] re-upload of a texture whose image was released: ' + (tex.name || tex.uuid)); return; }
      rec.uploaded.add(tex);
      if (settled(rec)) release(rec, tex.source || source);
    };
    return true;
  }
  function settleTexture(t) {
    const rec = on && t && t.source && sources.get(t.source);
    if (!rec || rec.freed || !settled(rec)) return false;
    release(rec, t.source);
    return rec.freed;
  }

  function freeAttr() {
    const a = this;
    if (!a.array || !a.array.length) return;
    stats.attrFreed++;
    stats.bytesGeo += a.array.byteLength;
    a.array = new a.array.constructor(0);   // count giữ nguyên (thuộc tính lưu sẵn) — three vẽ theo count
    a.onUploadCallback = noop;
  }
  // opts.reupload: geometry có thể đã upload trước khi đánh dấu → needsUpdate để three gọi lại onUploadCallback.
  function markStaticGeometry(g, opts = {}) {
    if (!on || !g || !g.isBufferGeometry || (g.userData && g.userData.gpuFreeMarked)) return false;
    if (g.morphAttributes && Object.keys(g.morphAttributes).length) return false;
    if (!g.attributes.position || !g.attributes.position.count) return false;
    if (!g.boundingBox) g.computeBoundingBox();
    if (!g.boundingSphere) g.computeBoundingSphere();
    const list = [...Object.values(g.attributes)];
    if (g.index) list.push(g.index);
    let marked = 0;
    for (const a of list) {
      if (!a || a.isInterleavedBufferAttribute || a.isInstancedBufferAttribute || a.isGLBufferAttribute) continue;
      if (a.usage !== undefined && a.usage !== STATIC_DRAW) continue;
      if (!a.array || !a.array.length) continue;
      a.onUploadCallback = freeAttr;
      if (opts.reupload) a.needsUpdate = true;
      marked++;
    }
    if (g.userData) g.userData.gpuFreeMarked = true;
    if (marked) stats.geoMarked++;
    return marked > 0;
  }

  return { get on() { return on; }, setTier, stats, markStaticTexture, settleTexture, markStaticGeometry };
}
function noop() {}

// ---- nhận diện thứ tĩnh trong scene của game (xem đầu file) ----
const MRG = /^mrg(?:m[01]|[01][0-2])_-?\d+,-?\d+$/;
const GENERAL = /^general_(?:facade|sign)\|/;
function underGlb(o) { for (let p = o; p; p = p.parent) if (p.userData && p.userData.lodKey) return true; return false; }
function texCandidate(t, o, m) {
  const kind = textureKind(t);
  if (kind === 'image') return underGlb(o) ? {} : null;
  if (kind !== 'canvas') return null;
  if (/^cellAtlas\d+$/.test(t.name || '')) return { canvas: true };
  if (m && GENERAL.test(m.name || '')) return { canvas: true };
  if (/^lmp_/.test(o.name || '') && typeof ImageBitmap !== 'undefined' && t.image instanceof ImageBitmap) return { canvas: true };
  return null;
}

// Một lượt quét: trả số texture/geometry mới đánh dấu.
export function sweepScene(gf, scene, isUploaded) {
  if (!gf.on || !scene) return { tex: 0, geo: 0 };
  gf.stats.sweeps++;
  const bySource = new Map();   // source → { all:Set<Texture>, cand:Map<Texture,opts> }
  const geos = [];
  const visit = (t, o, m) => {
    if (!t || !t.isTexture || !t.source) return;
    let e = bySource.get(t.source);
    if (!e) bySource.set(t.source, e = { all: new Set(), cand: new Map() });
    e.all.add(t);
    if (e.cand.has(t)) return;
    const c = texCandidate(t, o, m);
    if (c) e.cand.set(t, c);
  };
  scene.traverse((o) => {
    const mat = o.material;
    if (mat) for (const m of (Array.isArray(mat) ? mat : [mat])) {
      if (!m) continue;
      for (const k in m) { const v = m[k]; if (v && v.isTexture) visit(v, o, m); }
      if (m.uniforms) for (const k in m.uniforms) { const u = m.uniforms[k]; const v = u && u.value; if (v && v.isTexture) visit(v, o, m); }
    }
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.matrixAutoUpdate === false && MRG.test(o.name || '')
      && o.geometry && !(o.geometry.userData && o.geometry.userData.gpuFreeMarked)) geos.push(o.geometry);
  });
  let tex = 0, geo = 0;
  for (const [, e] of bySource) {
    if (e.cand.size !== e.all.size) continue;   // nguồn còn dùng bởi texture không phải ứng viên → giữ nguyên
    let first = null;
    for (const [t, opts] of e.cand) {
      if (t.userData && t.userData.gpuFreed) continue;
      if (gf.markStaticTexture(t, { ...opts, uploaded: isUploaded(t) })) { tex++; first = first || t; }
    }
    if (first) gf.settleTexture(first);
  }
  for (const g of geos) if (gf.markStaticGeometry(g, { reupload: true })) geo++;
  return { tex, geo };
}

// ---- bản dùng chung của game: gọi 1 lần ở CUỐI js/main.js ----
const GF = createGpuFree();
export const gpuFreeStats = () => ({ ...GF.stats });
export function installGpuFree({ tier, renderer, scene, hp, everyMs = 15000, gf = GF } = {}) {
  // ?gpufree=0: công tắc tắt (đo A/B trên điện thoại thật, hoặc cứu nhanh nếu có vấn đề) — chỉ có nghĩa ở TIER ≤ 1.
  const off = typeof location !== 'undefined' && new URLSearchParams(location.search || '').get('gpufree') === '0';
  gf.setTier(off ? undefined : tier);
  if (!gf.on || !renderer || !scene) return null;   // TIER ≥ 2: không gắn gì, không chạm gì (PC giữ nguyên)
  const props = renderer.properties;
  // Đã upload xong và đang khớp phiên bản (three r186: properties của texture + của TextureSource).
  const isUploaded = (t) => {
    try {
      const p = props.get(t), s = props.get(t.source);
      return t.version > 0 && !!p.__webglTexture && p.__version === t.version && s.__version === t.source.version;
    } catch (e) { return false; }
  };
  const sweep = () => { try { return sweepScene(gf, scene, isUploaded); } catch (e) { console.warn('[gpuFree] sweep failed', e); return null; } };
  sweep();
  const timer = setInterval(sweep, everyMs);
  // Mất ngữ cảnh WebGL: three dựng lại buffer/texture từ bản CPU — bản đã nhả không còn ⇒ cảnh đen/rỗng. Trên điện thoại
  // mất ngữ cảnh gần như luôn đi kèm áp lực bộ nhớ; tải lại trang (boot_session.js ghi nhận) đúng hơn một cảnh hỏng.
  const cv = renderer.domElement;
  if (cv && cv.addEventListener) cv.addEventListener('webglcontextrestored', () => {
    if (gf.stats.texFreed + gf.stats.attrFreed > 0) location.reload();
  }, false);
  const api = { stats: () => ({ ...gf.stats }), sweep, stop: () => clearInterval(timer) };
  if (hp) hp.gpuFree = api;
  return api;
}
