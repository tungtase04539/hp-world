// GPU residency for phones (TIER <= 1 only; TIER 2/3 never create an evictor).
// BÀI HỌC 18/11/2026 (hotfix điện thoại): iOS/WebKit giết tab vì bộ nhớ tăng dần khi chơi. Đo (máy iOS giả lập, vòng
// dịch chuyển spawn → Nhà hát → cổng NQ → chợ): JS heap phẳng sau lượt đầu, nhưng VRAM bậc thang theo mỗi khu MỚI
// đến (three upload geometry/texture lần đầu vẽ và KHÔNG BAO GIỜ trả lại khi người chơi đi xa).
// Cơ chế: ghi nhận lần vẽ cuối của từng object (onAfterRender), định kỳ gọi geometry.dispose()/texture.dispose()
// cho tài nguyên mà MỌI người dùng đều xa > radiusM và đã không được vẽ ≥ idleMs. dispose() chỉ trả bộ nhớ GPU;
// mảng CPU/ảnh vẫn còn, three tự upload lại khi object được vẽ lại (đi lại gần) — đúng hành vi chuẩn của three.
// Chỉ đụng tài nguyên CHẮC CHẮN upload lại được: listener 'dispose' duy nhất là của renderer (không có dọn dẹp riêng
// của game), mảng/ảnh còn nguyên (không phải loại thả bản CPU sau upload: fab_*, onUpdate, data = null, bitmap đã đóng),
// thuộc tính không dùng chung giữa các geometry, không động (DynamicDraw), không skin/morph.
const STATIC_DRAW = 35044;
export const GPU_EVICT_CFG = Object.freeze({ maxTier: 1, radiusM: 600, idleMs: 30000, scanMs: 3000, maxPerScan: 64 });
export const gpuEvictEnabled = (tier, cfg = GPU_EVICT_CFG) => Number.isFinite(tier) && tier <= cfg.maxTier;

const SEEN = Symbol('gpuEvictSeen');
const onlyRenderer = (obj, name) => {
  const list = obj?._listeners?.dispose;
  return !!list && list.length === 1 && list[0].name === name;
};
const arrayOf = (a) => (a?.isInterleavedBufferAttribute ? a.data?.array : a?.array);

/** True when three can rebuild every GPU buffer of `g` from its CPU arrays after dispose(). */
export function geometryEvictable(g) {
  if (!g?.isBufferGeometry || !onlyRenderer(g, 'onGeometryDispose')) return false;
  if (Object.keys(g.morphAttributes || {}).length) return false;
  const attrs = Object.values(g.attributes || {});
  if (!attrs.length) return false;
  for (const a of [...attrs, ...(g.index ? [g.index] : [])]) {
    const owner = a.isInterleavedBufferAttribute ? a.data : a;
    const arr = arrayOf(a);
    // Own onUploadCallback = game frees/reshapes CPU data after upload (citygen freeArr…): never re-uploadable.
    if (!owner || !arr || !arr.length || owner.usage !== STATIC_DRAW || Object.hasOwn(owner, 'onUploadCallback')) return false;
  }
  return true;
}

/** True when three can upload `t` again from data still held by the texture. */
export function textureEvictable(t) {
  if (!t?.isTexture || !onlyRenderer(t, 'onTextureDispose') || t.onUpdate) return false;
  if (t.isRenderTargetTexture || t.isVideoTexture || t.isDepthTexture || t.isFramebufferTexture || t.isCubeTexture
    || t.isExternalTexture || t.isHTMLTexture || t.pmremVersion > 0) return false;
  if (t.isCompressedTexture) return Array.isArray(t.mipmaps) && t.mipmaps.length > 0 && t.mipmaps.every((m) => m?.data?.length);
  const im = t.image;
  if (!im) return false;
  if (t.isDataTexture || t.isDataArrayTexture || t.isData3DTexture) return !!im.data?.length;
  if (typeof im.complete === 'boolean' && !im.complete) return false;
  const w = im.width ?? im.videoWidth ?? 0, h = im.height ?? im.videoHeight ?? 0;
  return w > 0 && h > 0;   // ImageBitmap đã close() báo 0×0
}

function textureBytes(t) {
  if (t.isCompressedTexture) return t.mipmaps.reduce((s, m) => s + (m.data?.byteLength || 0), 0);
  const im = t.image || {};
  const w = im.width || 0, h = im.height || 0, d = im.depth || 1;
  return Math.round(w * h * d * 4 * (t.generateMipmaps ? 4 / 3 : 1));
}
function geometryBytes(g) {
  let n = 0;
  const seen = new Set();
  for (const a of [...Object.values(g.attributes), ...(g.index ? [g.index] : [])]) {
    const arr = arrayOf(a);
    if (arr && !seen.has(arr)) { seen.add(arr); n += arr.byteLength; }
  }
  return n;
}
function texturesOf(material, out) {
  for (const key in material) {
    const v = material[key];
    if (v?.isTexture) out.add(v);
  }
  const u = material.uniforms;
  if (u) for (const key in u) {
    const v = u[key]?.value;
    if (v?.isTexture) out.add(v);
    else if (Array.isArray(v)) for (const x of v) if (x?.isTexture) out.add(x);
  }
  return out;
}

/**
 * createGpuEvictor({scene, camera, tier}) → null for tier > cfg.maxTier (PC unchanged), else {tick, scan, stats}.
 * tick() once per frame (cheap: clock + scan every cfg.scanMs). paused(): skip while e.g. the QA aerial camera renders.
 */
export function createGpuEvictor({ scene, camera, tier, cfg = GPU_EVICT_CFG, now = () => performance.now(), paused = () => false }) {
  if (!gpuEvictEnabled(tier, cfg) || !scene || !camera) return null;
  const proto = Object.getPrototypeOf(scene);   // Object3D chain: default onAfterRender is a no-op on the prototype
  let clock = now(), lastScan = clock;
  const stats = { scans: 0, geometries: 0, textures: 0, geometryMiB: 0, textureMiB: 0, lastScanMs: 0 };
  function stamp() { this[SEEN] = clock; }
  const sphere = { x: 0, y: 0, z: 0, r: 0 };
  const matTex = new WeakMap();
  function worldSphere(o) {
    let s = null;
    if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); s = o.boundingSphere; }
    else { const g = o.geometry; if (!g.boundingSphere) { try { g.computeBoundingSphere(); } catch { return null; } } s = g.boundingSphere; }
    if (!s || !Number.isFinite(s.radius)) return null;
    const e = o.matrixWorld.elements, c = s.center;
    sphere.x = e[0] * c.x + e[4] * c.y + e[8] * c.z + e[12];
    sphere.y = e[1] * c.x + e[5] * c.y + e[9] * c.z + e[13];
    sphere.z = e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14];
    sphere.r = s.radius * Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
    return sphere;
  }
  function scan() {
    const t0 = performance.now();
    stats.scans++;
    const cam = camera.position;
    const geoState = new Map(), texState = new Map();
    // far = every user is beyond radius and unseen for idleMs; any near/recent/unstampable user pins the resource.
    const mark = (map, key, far) => { const s = map.get(key); if (s) s.far = s.far && far; else map.set(key, { far }); };
    scene.traverse((o) => {
      const g = o.geometry;
      if (!g || !(o.isMesh || o.isLine || o.isPoints)) return;
      const stampable = o.onAfterRender === proto.onAfterRender || o.onAfterRender === stamp;
      if (stampable && o.onAfterRender !== stamp) { o.onAfterRender = stamp; o[SEEN] = clock; }
      let far = stampable && !o.isSkinnedMesh && !o.isBatchedMesh && clock - (o[SEEN] ?? clock) >= cfg.idleMs;
      if (far && o.isInstancedMesh && o.instanceMatrix?.usage !== STATIC_DRAW) far = false;
      if (far) {
        const s = worldSphere(o);
        far = !!s && Math.hypot(s.x - cam.x, s.y - cam.y, s.z - cam.z) - s.r > cfg.radiusM;
      }
      mark(geoState, g, far);
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats) {
        // Cached per material version; a stale list only ever pins textures or misses a swapped-in one (both safe).
        let c = matTex.get(m);
        if (!c || c.v !== m.version) matTex.set(m, c = { v: m.version, list: [...texturesOf(m, new Set())] });
        for (const t of c.list) mark(texState, t, far);
      }
    });
    // An attribute (or interleaved buffer) owned by two geometries must keep its GPU buffer: disposing one geometry
    // would delete the buffer under the other geometry's cached VAO.
    const attrOwner = new Map(), sharedAttr = new Set();
    const eachKey = (g, fn) => {
      for (const name in g.attributes) { const a = g.attributes[name]; fn(a.isInterleavedBufferAttribute ? a.data : a); }
      if (g.index) fn(g.index);
    };
    for (const g of geoState.keys()) eachKey(g, (k) => {
      const owner = attrOwner.get(k);
      if (owner === undefined) attrOwner.set(k, g); else if (owner !== g) sharedAttr.add(k);
    });
    let budget = cfg.maxPerScan;
    for (const [g, s] of geoState) {
      if (budget <= 0) break;
      if (!s.far || !geometryEvictable(g)) continue;
      let shared = false;
      eachKey(g, (k) => { if (sharedAttr.has(k)) shared = true; });
      if (shared) continue;
      stats.geometryMiB += geometryBytes(g) / 1048576; stats.geometries++; budget--;
      g.dispose();
    }
    for (const [t, s] of texState) {
      if (budget <= 0) break;
      if (!s.far || !textureEvictable(t)) continue;
      stats.textureMiB += textureBytes(t) / 1048576; stats.textures++; budget--;
      t.dispose();
    }
    stats.lastScanMs = +(performance.now() - t0).toFixed(2);
  }
  return {
    tick() {
      clock = now();
      if (clock - lastScan < cfg.scanMs || paused()) return false;
      lastScan = clock; scan(); return true;
    },
    scan() { clock = now(); scan(); },
    stats() { return { ...stats, geometryMiB: +stats.geometryMiB.toFixed(1), textureMiB: +stats.textureMiB.toFixed(1), cfg }; },
  };
}
