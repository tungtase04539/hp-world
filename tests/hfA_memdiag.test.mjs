// hotfix phone-A (18/11/2026): chẩn đoán bộ nhớ trên điện thoại + vụn bánh mì trước khi văng.
// TIER >= 2 (máy tính) không có ?memdiag phải giữ NGUYÊN: không bọc GL, không DOM, không ghi storage, không hẹn giờ.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const modURL = new URL('../js/memdiag.js', import.meta.url);
const md = fs.existsSync(modURL) ? await import(modURL) : null;
const need = () => assert.ok(md, 'js/memdiag.js chưa có (bản gốc 9e86c4f06)');
const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

function memStorage(init = {}) {
  const data = new Map(Object.entries(init)), log = [];
  return {
    log, data,
    getItem(k) { return data.has(k) ? data.get(k) : null; },
    setItem(k, v) { log.push(['set', k]); data.set(k, String(v)); },
    removeItem(k) { log.push(['remove', k]); data.delete(k); },
  };
}

// Context WebGL giả: chỉ những hàm meter bọc. Mỗi hàm là 1 hàm riêng để kiểm tra danh tính sau khi gỡ.
function fakeGl() {
  const gl = {};
  for (const n of ['activeTexture', 'bindTexture', 'texImage2D', 'texImage3D', 'compressedTexImage2D', 'compressedTexImage3D',
    'texStorage2D', 'texStorage3D', 'generateMipmap', 'deleteTexture', 'bindBuffer', 'bufferData', 'deleteBuffer',
    'bindRenderbuffer', 'renderbufferStorage', 'renderbufferStorageMultisample', 'deleteRenderbuffer']) gl[n] = function () { };
  return gl;
}
const fakeRenderer = (gl = fakeGl()) => ({ getContext: () => gl, info: { memory: { textures: 7, geometries: 11 }, render: { calls: 42, triangles: 12345 } } });

function fakeDoc() {
  const created = [];
  return {
    created, documentElement: { lang: 'vi' }, body: { append() { } }, visibilityState: 'visible',
    addEventListener() { },
    createElement(tag) { const el = { tag, style: {}, attrs: {}, textContent: '', setAttribute(k, v) { this.attrs[k] = v; }, remove() { this.removed = true; } }; created.push(el); return el; },
  };
}
const fakeWin = () => ({ listeners: [], addEventListener(t) { this.listeners.push(t); } });

function withTimers(fn) {
  const real = globalThis.setInterval, realClear = globalThis.clearInterval, made = [];
  globalThis.setInterval = (f, ms) => { made.push(ms); return made.length; };
  globalThis.clearInterval = () => { };
  try { return fn(made); } finally { globalThis.setInterval = real; globalThis.clearInterval = realClear; }
}

test('memdiag: ?memdiag=1 ghi nhớ, ?memdiag=0 xoá, không cờ thì đọc localStorage', () => {
  need();
  const s = memStorage();
  assert.equal(md.memdiagWanted({ search: '?memdiag=1', storage: s }), true);
  assert.equal(s.getItem('hp3d.memdiag'), '1');
  assert.equal(md.memdiagWanted({ search: '', storage: s }), true);
  assert.equal(md.memdiagWanted({ search: '?memdiag=0', storage: s }), false);
  assert.equal(s.getItem('hp3d.memdiag'), null);
  assert.equal(md.memdiagWanted({ search: '', storage: s }), false);
  assert.equal(md.memdiagWanted({ search: '', storage: { getItem() { throw new Error('blocked'); } } }), false);
});

test('memdiag: crumb gọn + dòng thông báo vi/en', () => {
  need();
  const c = md.makeCrumb({ t: 1000.4, step: 'play', pos: { x: 120.4, z: -339.6 }, texBytes: 300 * 1048576, geoBytes: 88.14 * 1048576,
    info: { memory: { textures: 245, geometries: 1320 }, render: { calls: 312 } } });
  assert.deepEqual(c, { t: 1000, step: 'play', x: 120, z: -340, texMB: 300, geoMB: 88.1, tex: 245, geo: 1320, calls: 312 });
  assert.deepEqual(md.parseCrumb(JSON.stringify(c)), c);
  assert.equal(md.parseCrumb('{bad'), null);
  assert.equal(md.parseCrumb('{"t":1,"step":"x"}'), null);
  assert.equal(md.crashLine(c, 'vi'), 'Trước khi văng: play @120,-340, ~388.1 MB (ảnh 300, hình 88.1)');
  assert.equal(md.crashLine(c, 'en'), 'Before the crash: play @120,-340, ~388.1 MB (textures 300, geometry 88.1)');
  assert.equal(md.crashLine({ ...c, area: 'Tam Bạc' }, 'vi').startsWith('Trước khi văng: play/Tam Bạc, '), true);
  const boot = md.makeCrumb({ t: 5, step: 'freeze', texBytes: 0, geoBytes: 0 });
  assert.equal(md.crashLine(boot, 'vi'), 'Trước khi văng: freeze, ~0 MB (ảnh 0, hình 0)');
  assert.equal(md.crashLine(null, 'vi'), '');
});

test('memdiag: thông báo phục hồi chỉ dùng vụn còn mới và giữ lại cho memdiag', () => {
  need();
  const crumb = { t: 100000, step: 'actors', texMB: 210.5, geoMB: 40, tex: 3, geo: 4, calls: 0 };
  const s = memStorage({ 'hp3d.memcrumb': JSON.stringify(crumb) });
  assert.equal(md.recoveryCrashLine({ storage: s, now: 160000, lang: 'vi' }), 'Trước khi văng: actors, ~250.5 MB (ảnh 210.5, hình 40)');
  assert.deepEqual(JSON.parse(s.getItem('hp3d.memcrumb.kill')), crumb);
  assert.equal(md.recoveryCrashLine({ storage: s, now: 160000, lang: 'en' }), 'Before the crash: actors, ~250.5 MB (textures 210.5, geometry 40)');
  // Đọc sẵn chuỗi (brand.js đọc đồng bộ trước khi game mới ghi vụn mới).
  assert.equal(md.recoveryCrashLine({ raw: JSON.stringify(crumb), storage: memStorage(), now: 160000, lang: 'vi' }).startsWith('Trước khi văng: actors'), true);
  const stale = memStorage({ 'hp3d.memcrumb': JSON.stringify(crumb) });
  assert.equal(md.recoveryCrashLine({ storage: stale, now: 100000 + 181000 }), '');
  assert.equal(stale.getItem('hp3d.memcrumb.kill'), null);
  assert.equal(md.recoveryCrashLine({ storage: memStorage(), now: 1 }), '');
});

test('memdiag: đếm byte GPU ở tầng WebGL (ảnh, mipmap, nén, buffer, renderbuffer, xoá)', () => {
  need();
  const gl = fakeGl(), originals = { ...gl };
  const m = md.createGlMeter(gl);
  const t1 = {}, t2 = {}, t3 = {}, b1 = {}, rb = {};
  gl.activeTexture(0x84C0);
  gl.bindTexture(0x0DE1, t1);
  gl.texImage2D(0x0DE1, 0, 0x1908, 256, 256, 0, 0x1908, 0x1401, null);     // RGBA8 256² = 256 KiB
  assert.equal(m.tex, 262144);
  gl.generateMipmap(0x0DE1);
  assert.equal(m.tex, 262144 + Math.round(262144 / 3));
  gl.texImage2D(0x0DE1, 0, 0x1908, 0x1908, 0x1401, { width: 128, height: 64 });   // dạng 6 tham số (ảnh): thay level 0
  assert.equal(m.tex, 32768 + Math.round(262144 / 3));
  gl.bindTexture(0x0DE1, t2);
  gl.texStorage2D(0x0DE1, 2, 0x93B0, 512, 512);                               // ASTC 4x4 = 1 B/px, 2 level
  assert.equal(m.tex, 32768 + Math.round(262144 / 3) + 512 * 512 + 256 * 256);
  gl.bindTexture(0x0DE1, t3);
  gl.compressedTexImage2D(0x0DE1, 0, 0x9278, 64, 64, 0, new Uint8Array(4096));
  const before = m.tex;
  gl.deleteTexture(t2);
  assert.equal(m.tex, before - (512 * 512 + 256 * 256));
  gl.bindBuffer(0x8892, b1);
  gl.bufferData(0x8892, new Float32Array(1000), 0x88E4);
  assert.equal(m.geo, 4000);
  gl.bufferData(0x8892, 100, 0x88E4);
  assert.equal(m.geo, 100);
  gl.deleteBuffer(b1);
  assert.equal(m.geo, 0);
  const texNow = m.tex;
  gl.bindRenderbuffer(0x8D41, rb);
  gl.renderbufferStorageMultisample(0x8D41, 4, 0x81A6, 100, 100);
  assert.equal(m.tex, texNow + 100 * 100 * 4 * 4);
  gl.deleteRenderbuffer(rb);
  assert.equal(m.tex, texNow);
  m.uninstall();
  for (const k of Object.keys(originals)) assert.equal(gl[k], originals[k], `gỡ bọc ${k}`);
});

test('memdiag: TIER 3 không ?memdiag → null, không bọc GL, không DOM, không ghi, không hẹn giờ', () => {
  need();
  for (const tier of [2, 3]) {
    const gl = fakeGl(), originals = { ...gl }, s = memStorage(), doc = fakeDoc(), win = fakeWin();
    const api = withTimers((made) => {
      const r = md.installMemdiag({ renderer: fakeRenderer(gl), scene: null, tier, search: '', storage: s, doc, win });
      assert.equal(made.length, 0, 'không setInterval');
      return r;
    });
    assert.equal(api, null);
    assert.deepEqual(s.log, [], 'không ghi localStorage');
    assert.equal(doc.created.length, 0, 'không tạo DOM');
    assert.deepEqual(win.listeners, [], 'không nghe sự kiện');
    for (const k of Object.keys(originals)) assert.equal(gl[k], originals[k], `TIER ${tier} giữ nguyên gl.${k}`);
    assert.equal(Object.keys(gl).length, Object.keys(originals).length);
  }
});

test('memdiag: TIER 1 luôn ghi vụn (khởi động + từng bước) nhưng không có khung nếu không ?memdiag', () => {
  need();
  const gl = fakeGl(), originals = { ...gl }, s = memStorage(), doc = fakeDoc(), win = fakeWin();
  let clock = 50000;
  const api = withTimers((made) => {
    const r = md.installMemdiag({ renderer: fakeRenderer(gl), tier: 1, search: '', storage: s, doc, win, now: () => clock });
    assert.deepEqual(made, [5000], 'chỉ hẹn giờ vụn 5 s');
    return r;
  });
  assert.ok(api);
  assert.equal(doc.created.length, 0);
  assert.equal(JSON.parse(s.getItem('hp3d.memcrumb')).step, 'renderer');
  gl.bindTexture(0x0DE1, {});
  gl.texImage2D(0x0DE1, 0, 0x1908, 1024, 1024, 0, 0x1908, 0x1401, null);
  clock = 61000;
  api.track({ pos: () => ({ x: 15, z: 80 }) });
  api.step('freeze');
  assert.deepEqual(JSON.parse(s.getItem('hp3d.memcrumb')), { t: 61000, step: 'freeze', x: 15, z: 80, texMB: 4, geoMB: 0, tex: 7, geo: 11, calls: 42 });
  assert.ok(win.listeners.includes('hp3d:boot-ready') && win.listeners.includes('hp3d:world-started') && win.listeners.includes('pagehide'));
  api.stop();
  for (const k of Object.keys(originals)) assert.equal(gl[k], originals[k]);
});

test('memdiag: ?memdiag=1 hiện khung (cả TIER 3) với nhãn tiếng Việt, không chặn chạm', () => {
  need();
  const s = memStorage(), doc = fakeDoc();
  const prev = { t: 1, step: 'play', x: 3, z: 4, texMB: 500, geoMB: 100, tex: 1, geo: 1, calls: 1 };
  s.data.set('hp3d.memcrumb', JSON.stringify(prev));
  const api = withTimers((made) => {
    const r = md.installMemdiag({ renderer: fakeRenderer(), scene: { traverse(f) { f({ isMesh: true }); f({}); f({ isMesh: true }); } },
      tier: 3, quality: 'FULL', search: '?memdiag=1', storage: s, doc, win: fakeWin(), now: () => 125000 });
    assert.deepEqual(made.sort(), [2000, 5000]);
    return r;
  });
  assert.equal(doc.created.length, 1);
  const el = api.overlay;
  assert.equal(el.style.pointerEvents, 'none');
  assert.match(el.style.top, /safe-area-inset-top/);
  const text = el.textContent;
  assert.match(text, /^Bộ nhớ · T3 FULL · 0:00/);
  assert.match(text, /Ảnh GPU: 0 MB · 7 tex/);
  assert.match(text, /Hình GPU: 0 MB · 11 geo/);
  assert.match(text, /Vẽ: 42 lệnh · 12k tam giác/);
  assert.match(text, /Mesh: 2/);
  assert.match(text, /Lần trước: play @3,4 ~600 MB/);
  assert.equal(api.prev.texMB, 500);
  const en = md.overlayLines({ tier: 1, quality: 'LITE', uptime: 61000, crumb: prev, triangles: 2.5e6, meshes: 9, heapMB: 120 }, 'en');
  assert.deepEqual(en.slice(0, 2), ['Memory · T1 LITE · 1:01', 'Step: play @3,4']);
  assert.ok(en.includes('Draw: 1 calls · 2.5M tris'));
  assert.ok(en.includes('Meshes: 9 · JS heap 120 MB'));
});

test('memdiag: main.js gắn sau renderer, bọc boot.step chỉ khi có memdiag; brand.js chỉ thêm dòng khi bị giết', () => {
  const main = read('../js/main.js');
  assert.match(main, /import \{ installMemdiag \} from '\.\/memdiag\.js';/);
  const installAt = main.indexOf('installMemdiag({'), rendererAt = main.indexOf('new THREE.WebGLRenderer('), bootAt = main.indexOf('const boot = createBoot();');
  assert.ok(rendererAt > 0 && installAt > rendererAt && installAt < bootAt, 'cài ngay sau renderer, trước chuỗi khởi động');
  assert.match(main, /if \(_memdiag\) \{ const _bootStep = boot\.step; boot\.step = /);
  assert.ok(main.includes('if (_memdiag) { _memdiag.track({ pos: () => pState.pos }); window.__hp.memdiag = _memdiag; }'), 'x/z + __hp.memdiag chỉ khi có memdiag');
  const brand = read('../js/brand.js');
  const block = brand.slice(brand.indexOf('if(bootRecovery.killed&&!hasIdentityCallback){'));
  const crumbAt = brand.indexOf("'hp3d.memcrumb'");
  assert.ok(crumbAt > brand.indexOf('if(bootRecovery.killed&&!hasIdentityCallback){'), 'chỉ đọc vụn trong nhánh bị giết');
  assert.match(block, /import\('\.\/memdiag\.js'\)/);
  assert.doesNotMatch(brand.slice(0, brand.indexOf('if(bootRecovery.killed&&!hasIdentityCallback){')), /memdiag/, 'trang chào thường không tải memdiag');
});
