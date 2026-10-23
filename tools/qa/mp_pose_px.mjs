// tools/qa/mp_pose_px.mjs — D1-24 "giao thông KHÔNG đổi điểm ảnh": trong game THẬT (cùng renderer, cùng vật liệu kit đã cache —
// 'traffic_walk' của traffic.js, 'path' của props, 'veh'), dựng lưới người kit với dữ liệu instance KIỂU GIAO THÔNG (aWalk ∈ [0, 1],
// pha, bit SIT/nón/mũ/khẩu trang/túi…, uKitTime cố định) → vẽ vào render target cố định → đọc điểm ảnh. Chạy trên 2 bản (gốc /
// sau D1-24), so: tools/qa/mp_pose_px.mjs --cmp a.bin b.bin. Ra <out>/px_<tag>_<quality>.bin + .png (xem bằng mắt).
//   HPW_GPU=dgpu node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/mp_pose_px.mjs --port 9221 --out <thư mục> --tag new
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { args } from './launch.mjs';

const A = args();
const W = 960, H = 540;
function png(file, rgba, w, h) {   // PNG RGBA tối giản (lật dọc: readPixels gốc dưới-trái)
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, (h - 1 - y) * w * 4, (h - y) * w * 4); }
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
if (A.get('cmp', '')) {
  const a = fs.readFileSync(A.get('cmp')), b = fs.readFileSync(process.argv[process.argv.length - 1]);
  let diff = 0, maxd = 0, lit = 0;
  for (let i = 0; i < a.length; i += 4) {
    const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
    if (a[i + 3] || b[i + 3]) lit++;
    if (d > 0) { diff++; if (d > maxd) maxd = d; }
  }
  const n = a.length / 4;
  console.log(JSON.stringify({ pixels: n, covered: lit, differ: diff, pct: +(100 * diff / n).toFixed(4), maxDelta: maxd, same: a.length === b.length }));
  process.exit(0);
}
const { openGame } = await import('./launch.mjs');
const PORT = +A.get('port', 9221), OUT = A.get('out', 'C:/Users/Admin/hp-world-work/w2/d124_out/px'), TAG = A.get('tag', 'new'), Q = A.get('quality', 'full');
fs.mkdirSync(OUT, { recursive: true });
const g = await openGame({ port: PORT, quality: Q });
const R = { tag: TAG, quality: Q, tier: g.tier, gpu: g.gpu };
try {
  if (!g.hpReadyMs) throw new Error('game không lên');
  await g.pg.waitForTimeout(2000);
  const res = await g.pg.evaluate(async ([W, H]) => {
    const hp = window.__hp, THREE = hp.THREE, r = hp.renderer;
    const K = await import('/js/models_kit.js');
    const STD = hp.tier >= 2;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x6a5a48, 1.1));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(3, 8, 6); scene.add(sun);
    const cam = new THREE.PerspectiveCamera(40, W / H, 0.5, 200);
    cam.position.set(0, 9, 19); cam.lookAt(0, 0.6, 0); cam.updateMatrixWorld();
    const O = K.OPT, n = 72;
    const optSets = [[], [O.NONLA], [O.CAP, O.MASK_A], [O.HAIR_A, O.BAG], [O.SLEEVE_A, O.SHORTS_A], [O.NONLA, O.MASK_A, O.BAG], [O.SIT], [O.SIT, O.CAP, O.HAIR_A]];
    function grid(geo, mat, kind, z0) {
      const m = new THREE.InstancedMesh(geo, mat, n);
      const ph = new Float32Array(n), wk = new Float32Array(n), opt = new Float32Array(n), s1 = new Float32Array(n * 3), s2 = new Float32Array(n * 3), pa = new Float32Array(n * 4);
      const M = new THREE.Matrix4(), C = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const cx = (i % 18) - 8.5, cz = z0 + Math.floor(i / 18) * 1.6;
        M.makeRotationY(i * 0.7).setPosition(cx * 1.05, 0, cz); m.setMatrixAt(i, M);
        C.setHex(K.SHIRT[i % K.SHIRT.length]); m.setColorAt(i, C); C.toArray(s1, i * 3);
        C.setHex(K.JACKET[i % K.JACKET.length]).toArray(s2, i * 3);
        ph[i] = (i * 0.731) % 6.2832; wk[i] = (i % 9) / 8;            // biên độ 0..1 như traffic.js (a.wamp)
        opt[i] = K.optWord(optSets[i % optSets.length], (i * 29) & 255);
        pa.set([4 + (i % 5), 0.6 + (i % 4) * 0.4, (i % 7) / 7, 1 + (i % 3)], i * 4);
      }
      geo.setAttribute('aShirt', new THREE.InstancedBufferAttribute(s1, 3)); geo.setAttribute('aShirt2', new THREE.InstancedBufferAttribute(s2, 3));
      geo.setAttribute('aOpt', new THREE.InstancedBufferAttribute(opt, 1));
      if (kind === 'cpu') { geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(ph, 1)); geo.setAttribute('aWalk', new THREE.InstancedBufferAttribute(wk, 1)); }
      if (kind === 'path') geo.setAttribute('aPath', new THREE.InstancedBufferAttribute(pa, 4));
      m.frustumCulled = false;
      scene.add(m);
      return m;
    }
    const walkMat = K.kitMaterial({ name: 'traffic_walk', shirts: true, walk: 'cpu', std: STD });
    const pathMat = K.kitMaterial({ name: 'props_walk', shirts: true, walk: 'path', std: STD });
    const vehMat = K.kitMaterial({ name: 'veh', shirts: true, std: STD });
    grid(K.shared('ped', K.pedestrianGeometry), walkMat, 'cpu', -6);
    grid(K.pedestrianGeometry({ lo: true }), pathMat, 'path', -0.5);
    grid(K.shared('ride_scooter', () => K.motorbikeGeometry('scooter', { rider: 'ride' })), vehMat, 'veh', 5);
    const rt = new THREE.WebGLRenderTarget(W, H, { samples: 0 });
    const t0 = K.KIT_U.uKitTime.value, nt = K.KIT_U.uNight.value;
    K.KIT_U.uKitTime.value = 12.345; K.KIT_U.uNight.value = 0;
    const p0 = r.info.programs.length;
    const prevT = r.getRenderTarget(), at = r.autoClear;
    r.setRenderTarget(rt); r.autoClear = true; r.render(scene, cam);
    const buf = new Uint8Array(W * H * 4);
    r.readRenderTargetPixels(rt, 0, 0, W, H, buf);
    r.setRenderTarget(prevT); r.autoClear = at;
    K.KIT_U.uKitTime.value = t0; K.KIT_U.uNight.value = nt;
    const p1 = r.info.programs.length;
    let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return { b64: btoa(s), programsBefore: p0, programsAfter: p1 };
  }, [W, H]);
  const buf = Buffer.from(res.b64, 'base64');
  fs.writeFileSync(path.join(OUT, `px_${TAG}_${Q}.bin`), buf);
  png(path.join(OUT, `px_${TAG}_${Q}.png`), buf, W, H);
  R.programsBefore = res.programsBefore; R.programsAfter = res.programsAfter;
} catch (e) { R.exception = String(e && e.stack || e); } finally { R.errors = g.errors.slice(0, 20); await g.close(); }
console.log(JSON.stringify(R));
