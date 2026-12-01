// ============ CHẨN ĐOÁN BỘ NHỚ TRÊN ĐIỆN THOẠI (hotfix phone-A, 18/11/2026) ============
// Điện thoại (iOS và Android) giết tab vì hết bộ nhớ (lúc tải và sau ~2 phút chơi). Chủ dự án đọc được TRÊN MÁY THẬT, không cáp:
//  - ?memdiag=1 (ghi nhớ ở localStorage 'hp3d.memdiag'; ?memdiag=0 xoá): khung nhỏ góc trên-trái, 2 s/lần.
//  - "Vụn bánh mì" (crumb): LUÔN bật ở TIER <= 1, 5 s/lần + mỗi bước khởi động ghi 1 bản tóm tắt vào
//    localStorage 'hp3d.memcrumb'. Lượt tải sau, nếu boot_session nói tab bị giết, brand.js thêm 1 dòng vào thông báo.
// TIER >= 2 không có ?memdiag: installMemdiag trả null — không bọc hàm GL, không DOM, không ghi gì (máy tính giữ nguyên).
//
// Ước lượng MB đếm ở TẦNG WebGL (bọc texImage*/texStorage*/compressedTex*/bufferData/renderbufferStorage* + delete*
// của context renderer): đúng thứ GPU đang giữ, gồm cả render target / KTX2 / mipmap, không phải duyệt scene.
// Module này KHÔNG import gì: brand.js (trang chào nhẹ) dùng được phần thuần.

export const MEMDIAG_KEY = 'hp3d.memdiag';
export const CRUMB_KEY = 'hp3d.memcrumb';
export const KILL_CRUMB_KEY = 'hp3d.memcrumb.kill';
export const CRUMB_MS = 5000;
export const OVERLAY_MS = 2000;
export const CRUMB_FRESH_MS = 180000;   // = RELOAD_LOOP.WINDOW_MS: cùng cửa sổ boot_session dùng để kết luận "bị giết"

// ---------- phần thuần ----------
export function memdiagWanted({ search = '', storage } = {}) {
  let q = null;
  try { q = new URLSearchParams(search).get('memdiag'); } catch { }
  if (q === '1') { try { storage?.setItem(MEMDIAG_KEY, '1'); } catch { } return true; }
  if (q === '0') { try { storage?.removeItem(MEMDIAG_KEY); } catch { } return false; }
  try { return storage?.getItem(MEMDIAG_KEY) === '1'; } catch { return false; }
}

export const toMB = (bytes) => Math.round((Number(bytes) || 0) / 104857.6) / 10;   // 1 chữ số thập phân

export function makeCrumb({ t, step, area, pos, texBytes = 0, geoBytes = 0, info } = {}) {
  const c = { t: Math.round(Number(t) || 0), step: String(step || '?').slice(0, 24) };
  if (area) c.area = String(area).slice(0, 32);
  if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.z)) { c.x = Math.round(pos.x); c.z = Math.round(pos.z); }
  c.texMB = toMB(texBytes); c.geoMB = toMB(geoBytes);
  c.tex = info?.memory?.textures | 0; c.geo = info?.memory?.geometries | 0; c.calls = info?.render?.calls | 0;
  return c;
}

export function parseCrumb(raw) {
  let c; try { c = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return null; }
  if (!c || typeof c !== 'object' || !Number.isFinite(c.t) || typeof c.step !== 'string') return null;
  if (!Number.isFinite(c.texMB) || !Number.isFinite(c.geoMB)) return null;
  return c;
}

export function crumbWhere(c) {
  if (!c) return '';
  if (c.area) return `${c.step}/${c.area}`;
  if (Number.isFinite(c.x) && Number.isFinite(c.z)) return `${c.step} @${c.x},${c.z}`;
  return c.step;
}

const fmt1 = (n) => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, '');

// Dòng thứ 2 của thông báo phục hồi (brand.js). '' khi không có vụn hợp lệ.
const CRASH = { vi: 'Trước khi văng: {where}, ~{total} MB (ảnh {tex}, hình {geo})', en: 'Before the crash: {where}, ~{total} MB (textures {tex}, geometry {geo})' };
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k]);
export function crashLine(c, lang = 'vi') {
  if (!c) return '';
  return fill(CRASH[lang === 'en' ? 'en' : 'vi'], { where: crumbWhere(c), total: fmt1(c.texMB + c.geoMB), tex: fmt1(c.texMB), geo: fmt1(c.geoMB) });
}

// Gọi CHỈ khi boot_session.recover().killed: đọc vụn cuối của lượt bị giết (raw: chuỗi đã đọc sẵn đồng bộ trước khi
// game mới kịp ghi vụn mới), giữ lại ở KILL_CRUMB_KEY cho memdiag, trả dòng chữ ('' nếu không có vụn còn mới).
export function recoveryCrashLine({ raw, storage, now = Date.now(), lang = 'vi' } = {}) {
  if (storage === undefined) { try { storage = globalThis.localStorage; } catch { storage = null; } }
  if (raw === undefined) { try { raw = storage?.getItem(CRUMB_KEY); } catch { raw = null; } }
  const c = parseCrumb(raw);
  if (!c || c.t > now + 5000 || now - c.t > CRUMB_FRESH_MS) return '';
  try { storage?.setItem(KILL_CRUMB_KEY, JSON.stringify(c)); } catch { }
  return crashLine(c, lang);
}

// ---------- đếm byte ở tầng WebGL ----------
const ASTC_BLOCKS = [[4, 4], [5, 4], [5, 5], [6, 5], [6, 6], [8, 5], [8, 6], [8, 8], [10, 5], [10, 6], [10, 8], [10, 10], [12, 10], [12, 12]];
const SIZED = {
  0x8058: 4, 0x8C43: 4, 0x8051: 4, 0x8C41: 4, 0x8059: 4, 0x8C3A: 4, 0x8C3D: 4, 0x881A: 8, 0x881B: 8, 0x8814: 16, 0x8815: 16,
  0x8229: 1, 0x822B: 2, 0x822D: 2, 0x822E: 4, 0x822F: 4, 0x8230: 8, 0x8D62: 2, 0x8056: 2, 0x8057: 2,
  0x81A5: 2, 0x81A6: 4, 0x8CAC: 4, 0x88F0: 4, 0x8CAD: 8, 0x8D48: 1,
};
const COMPRESSED = {
  0x83F0: 0.5, 0x83F1: 0.5, 0x83F2: 1, 0x83F3: 1, 0x8C4C: 0.5, 0x8C4D: 0.5, 0x8C4E: 1, 0x8C4F: 1,
  0x8E8C: 1, 0x8E8D: 1, 0x8E8E: 1, 0x8E8F: 1, 0x8DBB: 0.5, 0x8DBC: 0.5, 0x8DBD: 1, 0x8DBE: 1,
  0x9270: 0.5, 0x9271: 0.5, 0x9272: 1, 0x9273: 1, 0x9274: 0.5, 0x9275: 0.5, 0x9276: 0.5, 0x9277: 0.5, 0x9278: 1, 0x9279: 1,
  0x8D64: 0.5, 0x8C00: 0.5, 0x8C01: 0.25, 0x8C02: 0.5, 0x8C03: 0.25,
};
const CHANNELS = { 0x1908: 4, 0x1907: 3, 0x190A: 2, 0x1909: 1, 0x1906: 1, 0x1903: 1, 0x8227: 2, 0x8228: 2, 0x8D94: 1, 0x8D98: 3, 0x8D99: 4, 0x1902: 1, 0x84F9: 1, 0x8C40: 3, 0x8C42: 4 };
const TYPE_BYTES = { 0x1400: 1, 0x1401: 1, 0x1402: 2, 0x1403: 2, 0x1404: 4, 0x1405: 4, 0x1406: 4, 0x140B: 2, 0x8D61: 2 };
const PACKED = { 0x8033: 2, 0x8034: 2, 0x8363: 2, 0x84FA: 4, 0x8DAD: 8, 0x8C3B: 4, 0x8C3E: 4, 0x8368: 4 };

export function bytesPerPixel(internalformat, format, type) {
  if (SIZED[internalformat]) return SIZED[internalformat];
  if (COMPRESSED[internalformat]) return COMPRESSED[internalformat];
  const astc = internalformat >= 0x93D0 ? internalformat - 0x93D0 : internalformat - 0x93B0;
  if (astc >= 0 && astc < ASTC_BLOCKS.length) return 16 / (ASTC_BLOCKS[astc][0] * ASTC_BLOCKS[astc][1]);
  if (PACKED[type]) return PACKED[type];
  const ch = CHANNELS[format] || CHANNELS[internalformat] || 4;
  return ch * (TYPE_BYTES[type] || 1);
}

const CUBE_X = 0x8515, CUBE_MAP = 0x8513, TEX0 = 0x84C0;
const srcSize = (s) => [s?.videoWidth || s?.naturalWidth || s?.displayWidth || s?.width || 0, s?.videoHeight || s?.naturalHeight || s?.displayHeight || s?.height || 0];

// Bọc các hàm cấp phát của 1 context. Trả { tex, geo } (byte) + uninstall(). Mọi phép đếm nằm trong try/catch:
// lỗi đếm không bao giờ làm hỏng lệnh GL thật.
export function createGlMeter(gl) {
  const totals = { tex: 0, geo: 0 };
  const texSizes = new WeakMap(), bufSizes = new WeakMap(), rbSizes = new WeakMap();
  const bound = new Map();   // (unit<<16 | target) → WebGLTexture
  const bufBound = new Map(), saved = [];
  let unit = 0, rb = null;
  const put = (name, fn) => { const orig = gl[name]; if (typeof orig !== 'function') return; saved.push([name, Object.prototype.hasOwnProperty.call(gl, name) ? orig : undefined]); gl[name] = fn(orig); };
  const texFor = (target) => bound.get((unit << 16) | (target >= CUBE_X && target <= CUBE_X + 5 ? CUBE_MAP : target));
  const setTex = (target, key, bytes) => {
    const tex = texFor(target); if (!tex) return;
    let m = texSizes.get(tex); if (!m) texSizes.set(tex, m = new Map());
    const face = target >= CUBE_X && target <= CUBE_X + 5 ? target - CUBE_X : 0;
    const k = typeof key === 'string' ? key : face * 64 + key;
    totals.tex += bytes - (m.get(k) || 0); m.set(k, bytes);
  };
  const storage = (target, levels, ifmt, w, h, d) => {
    const bpp = bytesPerPixel(ifmt), faces = target === CUBE_MAP ? 6 : 1; let b = 0;
    for (let l = 0; l < levels; l++) b += Math.max(1, w >> l) * Math.max(1, h >> l) * bpp;
    const tex = texFor(target); if (!tex) return;
    let m = texSizes.get(tex); if (!m) texSizes.set(tex, m = new Map());
    totals.tex -= [...m.values()].reduce((s, v) => s + v, 0); m.clear();
    const bytes = b * faces * (d || 1); m.set('S', bytes); totals.tex += bytes;
  };
  put('activeTexture', (o) => function (u) { unit = u - TEX0; return o.call(this, u); });
  put('bindTexture', (o) => function (t, x) { if (x) bound.set((unit << 16) | t, x); else bound.delete((unit << 16) | t); return o.call(this, t, x); });
  put('texImage2D', (o) => function (...a) {
    const r = o.apply(this, a);
    try { if (a.length === 6) { const [w, h] = srcSize(a[5]); setTex(a[0], a[1], w * h * bytesPerPixel(a[2], a[3], a[4])); } else setTex(a[0], a[1], a[3] * a[4] * bytesPerPixel(a[2], a[6], a[7])); } catch { }
    return r;
  });
  put('texImage3D', (o) => function (...a) { const r = o.apply(this, a); try { setTex(a[0], a[1], a[3] * a[4] * a[5] * bytesPerPixel(a[2], a[7], a[8])); } catch { } return r; });
  put('compressedTexImage2D', (o) => function (...a) { const r = o.apply(this, a); try { setTex(a[0], a[1], typeof a[6] === 'number' ? a[6] : a[6]?.byteLength || a[3] * a[4] * bytesPerPixel(a[2])); } catch { } return r; });
  put('compressedTexImage3D', (o) => function (...a) { const r = o.apply(this, a); try { setTex(a[0], a[1], typeof a[7] === 'number' ? a[7] : a[7]?.byteLength || a[3] * a[4] * a[5] * bytesPerPixel(a[2])); } catch { } return r; });
  put('texStorage2D', (o) => function (t, l, f, w, h) { const r = o.call(this, t, l, f, w, h); try { storage(t, l, f, w, h, 1); } catch { } return r; });
  put('texStorage3D', (o) => function (t, l, f, w, h, d) { const r = o.call(this, t, l, f, w, h, d); try { storage(t, l, f, w, h, d); } catch { } return r; });
  put('generateMipmap', (o) => function (t) {
    const r = o.call(this, t);
    try { const m = texSizes.get(texFor(t)); if (m && !m.has('S')) setTex(t, 'M', Math.round((m.get(0) || 0) / 3) * (t === CUBE_MAP ? 6 : 1)); } catch { }
    return r;
  });
  put('deleteTexture', (o) => function (x) { try { const m = texSizes.get(x); if (m) { for (const v of m.values()) totals.tex -= v; texSizes.delete(x); } } catch { } return o.call(this, x); });
  put('bindBuffer', (o) => function (t, b) { bufBound.set(t, b); return o.call(this, t, b); });
  put('bufferData', (o) => function (...a) {
    const r = o.apply(this, a);
    try {
      const b = bufBound.get(a[0]), d = a[1];
      if (b) {
        const bytes = typeof d === 'number' ? d : a[4] ? a[4] * (d.BYTES_PER_ELEMENT || 1) : Math.max(0, (d?.byteLength || 0) - (a[3] || 0) * (d?.BYTES_PER_ELEMENT || 1));
        totals.geo += bytes - (bufSizes.get(b) || 0); bufSizes.set(b, bytes);
      }
    } catch { }
    return r;
  });
  put('deleteBuffer', (o) => function (b) { try { const v = bufSizes.get(b); if (v) { totals.geo -= v; bufSizes.delete(b); } } catch { } return o.call(this, b); });
  put('bindRenderbuffer', (o) => function (t, x) { rb = x; return o.call(this, t, x); });
  const rbSet = (bytes) => { if (!rb) return; totals.tex += bytes - (rbSizes.get(rb) || 0); rbSizes.set(rb, bytes); };
  put('renderbufferStorage', (o) => function (t, f, w, h) { const r = o.call(this, t, f, w, h); try { rbSet(w * h * bytesPerPixel(f)); } catch { } return r; });
  put('renderbufferStorageMultisample', (o) => function (t, s, f, w, h) { const r = o.call(this, t, s, f, w, h); try { rbSet(w * h * bytesPerPixel(f) * Math.max(1, s)); } catch { } return r; });
  put('deleteRenderbuffer', (o) => function (x) { try { const v = rbSizes.get(x); if (v) { totals.tex -= v; rbSizes.delete(x); } } catch { } return o.call(this, x); });
  return {
    get tex() { return Math.max(0, totals.tex); },
    get geo() { return Math.max(0, totals.geo); },
    uninstall() { for (const [name, own] of saved.reverse()) { if (own === undefined) delete gl[name]; else gl[name] = own; } saved.length = 0; },
  };
}

// ---------- gắn vào game ----------
const L = {
  title: { vi: 'Bộ nhớ', en: 'Memory' }, step: { vi: 'Bước', en: 'Step' }, tex: { vi: 'Ảnh GPU', en: 'GPU textures' },
  geo: { vi: 'Hình GPU', en: 'GPU geometry' }, draw: { vi: 'Vẽ', en: 'Draw' }, calls: { vi: 'lệnh', en: 'calls' },
  tris: { vi: 'tam giác', en: 'tris' }, mesh: { vi: 'Mesh', en: 'Meshes' }, heap: { vi: 'JS heap', en: 'JS heap' },
  prev: { vi: 'Lần trước', en: 'Last run' }, kill: { vi: 'Lần văng', en: 'Last crash' }, total: { vi: 'Tổng', en: 'Total' },
};
const clock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const kTris = (n) => n >= 1e6 ? fmt1(n / 1e6) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n);

export function overlayLines(s, lang = 'vi') {
  const k = lang === 'en' ? 'en' : 'vi', T = Object.fromEntries(Object.entries(L).map(([key, v]) => [key, v[k]])), lines = [];
  lines.push(`${T.title} · T${s.tier}${s.quality ? ' ' + s.quality : ''} · ${clock(s.uptime)}`);
  lines.push(`${T.step}: ${crumbWhere(s.crumb)}`);
  lines.push(`${T.tex}: ${fmt1(s.crumb.texMB)} MB · ${s.crumb.tex} tex`);
  lines.push(`${T.geo}: ${fmt1(s.crumb.geoMB)} MB · ${s.crumb.geo} geo`);
  lines.push(`${T.total}: ~${fmt1(s.crumb.texMB + s.crumb.geoMB)} MB`);
  lines.push(`${T.draw}: ${s.crumb.calls} ${T.calls} · ${kTris(s.triangles | 0)} ${T.tris}`);
  lines.push(`${T.mesh}: ${s.meshes | 0}${Number.isFinite(s.heapMB) ? ` · ${T.heap} ${fmt1(s.heapMB)} MB` : ''}`);
  if (s.kill) lines.push(`${T.kill}: ${crumbWhere(s.kill)} ~${fmt1(s.kill.texMB + s.kill.geoMB)} MB`);
  else if (s.prev) lines.push(`${T.prev}: ${crumbWhere(s.prev)} ~${fmt1(s.prev.texMB + s.prev.geoMB)} MB`);
  return lines;
}

// TIER >= 2 và không ?memdiag → null, KHÔNG chạm gì (không bọc GL, không DOM, không ghi storage, không hẹn giờ).
export function installMemdiag({
  renderer, scene = null, tier, quality = '', search = globalThis.location?.search || '', storage,
  doc = globalThis.document, win = globalThis, now = () => Date.now(), lang = () => doc?.documentElement?.lang === 'en' ? 'en' : 'vi',
} = {}) {
  if (storage === undefined) { try { storage = globalThis.localStorage; } catch { storage = null; } }
  const overlayOn = memdiagWanted({ search, storage });
  const crumbsOn = tier <= 1 || overlayOn;
  if (!crumbsOn) return null;
  const t0 = now();
  const prev = parseCrumb((() => { try { return storage?.getItem(CRUMB_KEY); } catch { return null; } })());
  const kill = parseCrumb((() => { try { return storage?.getItem(KILL_CRUMB_KEY); } catch { return null; } })());
  let gl = null; try { gl = renderer?.getContext?.(); } catch { }
  const meter = gl ? createGlMeter(gl) : { tex: 0, geo: 0, uninstall() { } };
  let step = 'renderer', getPos = null, getArea = null, el = null;
  const timers = [];
  const snapshot = () => {
    let pos = null, area = null;
    try { pos = getPos?.() || null; } catch { }
    try { area = getArea?.() || null; } catch { }
    return makeCrumb({ t: now(), step, area, pos, texBytes: meter.tex, geoBytes: meter.geo, info: renderer?.info });
  };
  const writeCrumb = () => { const c = snapshot(); try { storage?.setItem(CRUMB_KEY, JSON.stringify(c)); } catch { } return c; };
  const paint = () => {
    if (!el) return;
    const crumb = snapshot();
    let meshes = 0; try { scene?.traverse?.((o) => { if (o.isMesh) meshes++; }); } catch { }
    let heapMB; try { const m = win.performance?.memory; if (m && m.usedJSHeapSize) heapMB = m.usedJSHeapSize / 1048576; } catch { }
    el.textContent = overlayLines({ tier, quality, uptime: now() - t0, crumb, triangles: renderer?.info?.render?.triangles, meshes, heapMB, prev, kill }, lang()).join('\n');
  };
  const on = (type, fn) => { try { win.addEventListener?.(type, fn); } catch { } };
  const api = {
    step(key) { step = String(key || step); writeCrumb(); },
    setScene(s) { scene = s; },
    track({ pos, area } = {}) { if (pos) getPos = pos; if (area) getArea = area; },
    snapshot, writeCrumb,
    get overlay() { return el; },
    get prev() { return prev; }, get kill() { return kill; },
    meter,
    stop() { for (const t of timers) clearInterval(t); timers.length = 0; el?.remove?.(); el = null; meter.uninstall(); },
  };
  writeCrumb();
  timers.push(setInterval(writeCrumb, CRUMB_MS));
  on('hp3d:boot-ready', () => api.step('ready'));
  on('hp3d:world-started', () => api.step('play'));
  on('pagehide', writeCrumb);
  try { doc?.addEventListener?.('visibilitychange', () => { if (doc.visibilityState === 'hidden') writeCrumb(); }); } catch { }
  if (overlayOn && doc?.createElement) {
    el = doc.createElement('pre');
    el.id = 'hpMemdiag';
    el.setAttribute('aria-hidden', 'true');
    Object.assign(el.style, {
      position: 'fixed', left: 'calc(env(safe-area-inset-left, 0px) + 4px)', top: 'calc(env(safe-area-inset-top, 0px) + 4px)',
      zIndex: '2147483000', pointerEvents: 'none', margin: '0', padding: '3px 5px', maxWidth: '60vw', whiteSpace: 'pre',
      font: '10px/1.3 ui-monospace,Menlo,Consolas,monospace', color: '#e8ffe8', background: 'rgba(0,0,0,.55)', borderRadius: '4px',
    });
    (doc.body || doc.documentElement)?.append?.(el);
    paint();
    timers.push(setInterval(paint, OVERLAY_MS));
  }
  return api;
}
