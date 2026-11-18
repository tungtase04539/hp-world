// tools/qa/phone_mem_probe.mjs — đo bộ nhớ phía CPU của texture + BufferAttribute trên đường điện thoại (TIER 1).
// Giả lập iPhone (UA iOS 18, 430×932, isMobile, hasTouch) → device.js tự chọn TIER 1 (IS_IOS) như máy thật.
// Đo sau khởi động + N giây chơi: CDP Performance.getMetrics (JSHeapUsedSize) + Runtime.getHeapUsage (backingStorageSize =
// ArrayBuffer ngoài heap) + điều tra texture (ảnh còn giữ ở CPU) + attribute (mảng còn giữ) + __hp.gpuFree (nếu có).
// Dùng: node tools/qa/phone_mem_probe.mjs --port 8291 --play 60 [--desktop [--quality full]] [--detail] [--out file.json]
// Giữ khoá GPU qua openGame (tools/qa/gpulock.mjs) — tối đa 1 Chrome/lần chạy.
import fs from 'fs';
import { openGame, args } from './launch.mjs';

const a = args();
const port = +a.get('port', 8291), play = +a.get('play', 60), desktop = a.has('desktop');
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const g = await openGame(desktop
  ? { port, quality: a.get('quality', 'full'), viewport: { width: 1280, height: 720 } }
  : { port, quality: '', extra: a.get('extra', ''), mobile: true, viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, chromeArgs: ['--user-agent=' + IPHONE_UA] });
const out = { tier: g.tier, gpu: g.gpu, hpReadyMs: g.hpReadyMs, startReadyMs: g.startReadyMs, navigations: 0 };
g.pg.on('framenavigated', (f) => { if (f === g.pg.mainFrame()) out.navigations++; });
try {
  const cdp = await g.ctx.newCDPSession(g.pg);
  await cdp.send('Performance.enable');
  const heap = async () => {
    await cdp.send('HeapProfiler.collectGarbage').catch(() => {});
    const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    const u = await cdp.send('Runtime.getHeapUsage').catch(() => ({}));
    return { JSHeapUsedSize: m.JSHeapUsedSize, JSHeapTotalSize: m.JSHeapTotalSize, backingStorageSize: u.backingStorageSize ?? null };
  };
  out.heapAfterBoot = await heap();
  // Chơi: đi bộ liên tục + xoay camera (giống ?bench thô) để luồng tải/LOD/cityx chạy như người chơi.
  const t0 = Date.now();
  await g.pg.keyboard.down('w').catch(() => {});
  while (Date.now() - t0 < play * 1000) {
    await g.pg.waitForTimeout(5000);
    await g.pg.evaluate(() => { try { window.__hp.camYaw && window.__hp.camYaw((window.__hp._probeYaw = (window.__hp._probeYaw || 0) + 0.6)); } catch (e) { } }).catch(() => {});
  }
  await g.pg.keyboard.up('w').catch(() => {});
  out.heapAfterPlay = await heap();
  out.census = await g.pg.evaluate(() => {
    const hp = window.__hp, scene = hp.scene, seenT = new Set(), seenA = new Set();
    const tex = { n: 0, cpuBytes: 0, freed: 0, byKind: {} };
    const geo = { attrs: 0, cpuBytes: 0, freedAttrs: 0 };
    const kindOf = (im) => !im ? 'none' : (typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap) ? 'bitmap'
      : (im instanceof HTMLCanvasElement) ? 'canvas' : (im instanceof HTMLImageElement) ? 'img' : im.data ? 'data' : 'other';
    const addT = (t) => {
      if (!t || !t.isTexture || seenT.has(t)) return; seenT.add(t); tex.n++;
      if (t.userData && t.userData.gpuFreed) { tex.freed++; return; }
      const im = t.image, k = kindOf(im);
      let b = 0;
      if (t.isCompressedTexture) { for (const mm of t.mipmaps || []) b += mm.data ? mm.data.byteLength : 0; }
      else if (im && im.data && im.data.byteLength) b = im.data.byteLength;
      else if (im && im.width) b = im.width * im.height * 4;
      const e = tex.byKind[k] || (tex.byKind[k] = { n: 0, bytes: 0 }); e.n++; e.bytes += b; tex.cpuBytes += b;
    };
    scene.traverse((o) => {
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of mats) {
        for (const k in m) { const v = m[k]; if (v && v.isTexture) addT(v); }
        if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) addT(v); }
      }
      const g = o.geometry; if (!g) return;
      const list = [...Object.values(g.attributes || {}), g.index].filter(Boolean);
      for (const at of list) {
        const arr = at.isInterleavedBufferAttribute ? at.data.array : at.array;
        const key = at.isInterleavedBufferAttribute ? at.data : at;
        if (seenA.has(key)) continue; seenA.add(key); geo.attrs++;
        if (!arr || !arr.byteLength) { geo.freedAttrs++; continue; }
        geo.cpuBytes += arr.byteLength;
      }
      if (o.isInstancedMesh && o.instanceMatrix && !seenA.has(o.instanceMatrix)) { seenA.add(o.instanceMatrix); geo.cpuBytes += o.instanceMatrix.array.byteLength; }
    });
    return { tex, geo, gpuFree: hp.gpuFree ? hp.gpuFree.stats() : null, info: { geometries: hp.renderer.info.memory.geometries, textures: hp.renderer.info.memory.textures } };
  });
  if (a.has('detail')) out.detail = await g.pg.evaluate(() => {
    // Top texture + geometry theo tên mesh (tiền tố) — để chọn chỗ đánh dấu tĩnh.
    const scene = window.__hp.scene, T = new Map(), G = new Map(), seenA = new Set();
    scene.traverse((o) => {
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of mats) for (const k in m) {
        const t = m[k]; if (!t || !t.isTexture) continue;
        let e = T.get(t); if (!e) T.set(t, e = { name: t.name, ctor: t.constructor.name, img: t.image && t.image.constructor && t.image.constructor.name,
          w: t.image && t.image.width, h: t.image && t.image.height, ver: t.version, freed: !!(t.userData && t.userData.gpuFreed), slot: k, meshes: new Set() });
        if (e.meshes.size < 4) e.meshes.add(o.name || o.type);
      }
      const g = o.geometry; if (!g) return;
      const pre = (o.name || o.type).replace(/[_-]?-?\d+(,-?\d+)?$/, '').slice(0, 40);
      for (const at of [...Object.values(g.attributes || {}), g.index].filter(Boolean)) {
        const key = at.isInterleavedBufferAttribute ? at.data : at; if (seenA.has(key)) continue; seenA.add(key);
        const arr = key.array; if (!arr || !arr.byteLength) continue;
        const e = G.get(pre) || { n: 0, bytes: 0 }; e.n++; e.bytes += arr.byteLength; G.set(pre, e);
      }
    });
    const tex = [...T.values()].map((e) => ({ ...e, meshes: [...e.meshes].join('|'), mb: +((e.w || 0) * (e.h || 0) * 4 / 1048576).toFixed(2) }))
      .sort((x, y) => y.mb - x.mb).slice(0, 80);
    const geo = [...G.entries()].map(([k, v]) => ({ k, n: v.n, mb: +(v.bytes / 1048576).toFixed(2) })).sort((x, y) => y.mb - x.mb).slice(0, 50);
    return { tex, geo };
  });
  out.errors = g.errors.slice(0, 40);
  out.tierAfter = await g.pg.evaluate(() => window.__hp.tier);
  out.contextLost = await g.pg.evaluate(() => { const gl = window.__hp.renderer.getContext(); return gl.isContextLost(); });
} finally {
  await g.close();
}
const s = JSON.stringify(out, null, 1);
if (a.get('out')) fs.writeFileSync(a.get('out'), s);
console.log(s);
