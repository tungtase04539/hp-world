// tools/qa/shoot.mjs — chụp game headless Chrome (GPU thật d3d11 qua ANGLE) + đo perf + gom lỗi JS.
// Server tĩnh: python -m http.server <port> (chạy ở gốc repo/worktree). Mỗi agent dùng 1 cổng riêng.
// usage: node shoot.mjs --port 8177 --out <dir> --views <views.json> [--quality full] [--w 1280 --h 720] [--perf] [--swiftshader]
//        [--traffic on|off] [--gl1] [--args "--flag1 --flag2"] [--qs "&time=21"]
//        [--resume] [--chunk N] [--wait ms] [--hwait ms] [--stable on|off] [--pin audit/pano_gpu_pin_v1.json]
//        --gl1 = getContext('webgl2') trả null (init script; cờ Chrome --disable-es3-apis KHÔNG có tác dụng ở headless
//        mới — đo 2026-10-04) → three r160 lùi WebGL1: kiểm nhánh dự phòng shader, kết quả ghi webgl2:false;
//        --args = cờ Chrome thêm; --qs = query thêm vào URL game
//        --traffic: giao thông WP8 phụ thuộc nhịp khung → ảnh KHÔNG tất định; chấm pano/so A/B ảnh dùng off,
//        đo perf giữ on = chi phí thật; view có thể ghi "traffic": "on"|"off" riêng
//        LƯỢT CHỤP LỚN (pano_full 4.408 view, 2026-10-19):
//        --resume  = bỏ qua view đã có PNG (>0 byte) trong --out → chạy lại lệnh y nguyên là chạy tiếp sau khi đứt.
//        --chunk N = mỗi phiên Chrome chụp tối đa N VỊ TRÍ rồi đóng Chrome + NHẢ khoá GPU (agent khác chen vào được; Chrome
//                    mới mỗi chunk = không tích rò bộ nhớ qua hàng nghìn teleport). Mặc định: tất cả trong 1 phiên.
//        GOM HƯỚNG: các view liên tiếp cùng vị trí (cùng `pos`, hoặc cùng X,Z) chỉ settle DÀI 1 lần — view đầu của vị trí
//        chờ --wait (mặc định 1500 GPU) rồi (--stable on, mặc định) chờ tiếp tới khi renderer.info.memory (geometries,
//        textures) + số GLB đã tải đứng yên 2 mẫu liền (cách 400 ms, trần 8 s) = streaming/LOD xong; các hướng sau chỉ
//        chờ --hwait (mặc định 600 ms — đo 2026-10-19 trong KNOWLEDGE §8: khác biệt so với settle dài ≈ 0).
// Tự chờ khoá GPU toàn máy (có thể phải đợi agent khác chụp xong). Giữ mỗi lần chụp NGẮN (ít góc / --chunk) để không chiếm khoá lâu.
// views.json = [{id, kind:'pano', X, Z, h, pitch?, pos?}, {id, kind:'aerial', x, z, half}, {id, kind:'cam', x, z, yaw, pitch, dist}]
// In ra JSON: {errors, buildMs, tier, gpu, perf:{...}, shots:[...]}
// playwright-core: tools/qa/pw.mjs (PW_PATH → tools/qa/node_modules; cài: cd tools/qa && npm ci)
const PW = PW_URL;
const { chromium } = await import(PW);
import { PW_URL } from './pw.mjs';
import fs from 'fs';
const A = process.argv.slice(2);
const arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const PORT = arg('port', '8177');
const OUT = arg('out', 'shots');
let ALL_VIEWS = JSON.parse(fs.readFileSync(arg('views'), 'utf8'));
// --pin <manifest {id: 'dgpu'|'igpu'}> (phản biện Đợt 6 MEASUREMENT-GPU-CONFOUND): chỉ chụp view GHIM vào GPU của tiến trình này
// (env HPW_GPU) — chạy 2 tiến trình (HPW_GPU=dgpu / igpu) cùng --views đủ + cùng --pin ⇒ mỗi view chụp trên ĐÚNG GPU của bản nền.
// RTX 4060 cho mặt nhà nhiều lốm đốm hơn 890M (đo: view đổi GPU 890M→RTX −0,40 điểm giám khảo) ⇒ so trước/sau PHẢI cùng GPU.
// Bản nền pano_full (19/10): audit/pano_gpu_pin_v1.json (2.288 dgpu / 2.120 igpu, suy từ thứ tự chụp + _chunks.jsonl, kiểm bằng độ lốm đốm).
if (arg('pin')) {
  const PIN = JSON.parse(fs.readFileSync(arg('pin'), 'utf8')), me = String(process.env.HPW_GPU || '').toLowerCase() === 'dgpu' ? 'dgpu' : 'igpu';
  const n0 = ALL_VIEWS.length; ALL_VIEWS = ALL_VIEWS.filter((v) => (PIN[v.id] || 'igpu') === me);
  console.error(`[shoot] --pin ${me}: ${ALL_VIEWS.length}/${n0} view ghim vào GPU này`);
}
const Q = arg('quality', 'full');
const W = +arg('w', 1280), H = +arg('h', 720);
const PERF = A.includes('--perf');
const HOST = arg('host', '127.0.0.1');
const TRAFFIC = arg('traffic', 'on');
const EXTRA_ARGS = [...(A.includes('--gl1') ? ['--disable-es3-apis'] : []), ...String(arg('args', '')).split(/\s+/).filter(Boolean)];
const QS = arg('qs', '');
const RESUME = A.includes('--resume');
const CHUNK = +arg('chunk', '0');
const STABLE = arg('stable', 'on') !== 'off';
fs.mkdirSync(OUT, { recursive: true });
process.setMaxListeners(0);   // mỗi chunk acquireGpu gắn thêm handler exit/SIGINT
// GPU THẬT + KHOÁ TOÀN MÁY (tools/qa/gpulock.mjs): 8 Chrome GPU song song từng làm máy BSOD 0x133 ba lần (2026-10-04)
// → mọi lần chụp xếp hàng, 1 Chrome GPU tại một thời điểm. --swiftshader = render CPU (rất chậm: >30 s/khung ở 1280×720,
// chỉ dùng độ phân giải nhỏ, perf vô nghĩa).
const USE_GPU = !A.includes('--swiftshader');
const WAIT = +arg('wait', USE_GPU ? '1500' : '3500');
const HWAIT = +arg('hwait', USE_GPU ? '600' : '2000');
const posKey = (v) => v.pos || (v.kind === 'pano' ? `${v.X},${v.Z}` : v.kind === 'aerial' ? null : `${v.x},${v.z}`);

// ---- danh sách việc: bỏ view đã có PNG (--resume), chia chunk theo VỊ TRÍ (không cắt đôi 8 hướng của 1 vị trí) ----
const done = (v) => { try { return fs.statSync(`${OUT}/${v.id}.png`).size > 0; } catch { return false; } };
const TODO = RESUME ? ALL_VIEWS.filter((v) => !done(v)) : ALL_VIEWS;
const chunks = [];
{
  let cur = [], npos = 0, last;
  for (const v of TODO) {
    const k = posKey(v);
    if (k === null || k !== last) { npos++; last = k; if (CHUNK && npos > CHUNK && cur.length) { chunks.push(cur); cur = []; npos = 1; } }
    cur.push(v);
  }
  if (cur.length) chunks.push(cur);
}
if (RESUME) console.error(`[shoot] resume: ${ALL_VIEWS.length - TODO.length}/${ALL_VIEWS.length} đã có, còn ${TODO.length} view / ${chunks.length} phiên`);

async function session(VIEWS, ci) {
  let releaseGpu = () => {};
  let GPU_ARGS = [];   // HPW_GPU=dgpu → RTX 4060, mặc định Radeon 890M (gpulock.mjs: mỗi GPU một khoá)
  if (USE_GPU) { const g = await import('./gpulock.mjs'); releaseGpu = await g.acquireGpu('shoot ' + OUT + (chunks.length > 1 ? ` #${ci + 1}/${chunks.length}` : '')); GPU_ARGS = g.gpuChromeArgs(); }
  const br = await chromium.launch({
    executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',   // hộp hp-box:2: /usr/bin/chromium (--swiftshader)
    headless: true,
    args: [...(USE_GPU ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', ...GPU_ARGS] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']),
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...EXTRA_ARGS],
  });
  try {
    const pg = await br.newPage({ viewport: { width: W, height: H } });
    if (A.includes('--gl1')) await pg.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return t === 'webgl2' ? null : g.call(this, t, o); }; });
    const errors = [];
    pg.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    pg.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
    const t0 = Date.now();
    await pg.goto(`http://${HOST}:${PORT}/index.html?quality=${Q}&qa=1${QS}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    let hpAt = 0;
    for (let i = 0; i < 400; i++) {
      const ok = await pg.evaluate(() => !!(window.__hp && window.__hp.teleport)).catch(() => false);
      if (ok) { hpAt = Date.now() - t0; break; }
      await pg.waitForTimeout(500);
    }
    if (!hpAt) {   // game không khởi động được (lỗi module/shader…) → in lỗi thay vì văng TypeError khó hiểu
      return { fatal: true, errors: ['TIMEOUT: window.__hp không xuất hiện', ...errors.slice(0, 20)], shots: [] };
    }
    await pg.evaluate(() => { const sb = document.getElementById('startBtn'); if (sb) sb.click(); }).catch(() => {});
    // Đợt 3 (WP8): nút Bắt đầu khoá (class 'loading') tới khi thế giới dựng xong + khung đầu đã vẽ; cú bấm sớm được
    // ghi nhận và game tự vào khi xong. startReadyMs = lúc nút mở (thời điểm người chơi thật vào được game).
    let startAt = 0;
    for (let i = 0; i < 240; i++) {
      const ok = await pg.evaluate(() => { const sb = document.getElementById('startBtn'); return !sb || !sb.classList.contains('loading'); }).catch(() => false);
      if (ok) { startAt = Date.now() - t0; break; }
      await pg.waitForTimeout(250);
    }
    const bootProfile = await pg.evaluate(() => window.__hp && window.__hp.bootProfile).catch(() => null);
    // Khoá autoQuality (mặc định; --nopin để tắt): máy chạy nhiều agent làm fps headless tụt → autoQuality nhảy nấc 3
    // (sương gần, không hoàn tác) → ảnh vệ tinh trắng xoá + số đo không so được giữa các lượt. Bản game chưa có
    // __hp.pinQuality thì bỏ qua (null).
    const pinned = A.includes('--nopin') ? null
      : await pg.evaluate(() => (window.__hp && window.__hp.pinQuality ? window.__hp.pinQuality(true) : null)).catch(() => null);
    await pg.waitForTimeout(+arg('settle', '15000'));
    const info = await pg.evaluate(() => ({ tier: window.__hp.tier, gpu: window.__hp.gpu, webgl2: window.__hp.renderer.capabilities.isWebGL2 }));
    await pg.evaluate(() => {
      for (const id of ['titleScreen', 'hud', 'dialogue', 'prompt', 'toast', 'banner', 'touchControls', 'gpuWarn']) {
        const el = document.getElementById(id); if (el) el.style.display = 'none';
      }
      document.querySelectorAll('.toast,.gpu-toast,.notice').forEach((e) => (e.style.display = 'none'));
      window.__hp.scene.traverse((o) => { if (o.isInstancedMesh && !o.frustumCulled && o.count >= 150 && o.count <= 220) o.count = 0; });
      window.__hp.setTime(0.35);
      window.__hp.player.group.visible = false;
    });
    const shots = [];
    let first = true, lastPos;
    const memSig = () => pg.evaluate(() => { const r = window.__hp.renderer.info.memory; const l = window.__hp.assetFetchLog ? window.__hp.assetFetchLog() : null; return `${r.geometries}/${r.textures}/${l ? l.length : 0}`; });
    for (const v of VIEWS) {
      const f = `${OUT}/${v.id}.png`;
      const k = posKey(v);
      const samePos = k !== null && k === lastPos;
      lastPos = k;
      try {
        await pg.evaluate((v) => {
          const hp = window.__hp;
          hp.setTime(v.time ?? 0.35);
          // cần boom chống xuyên tường (main.js, Đợt 3 WP8) là hành vi GAMEPLAY — góc QA giữ đúng toạ độ đã khai báo
          // (so sánh được với baseline), trừ khi view ghi "occlude": true
          if (hp.camOcclusion) hp.camOcclusion(!!v.occlude);
          if (hp.traffic && hp.traffic.setEnabled) hp.traffic.setEnabled(v._traffic !== 'off');
          if (v.kind === 'aerial') { hp.aerial(v.x, v.z, v.half || 400, v.alt || 1200); }
          else {
            hp.aerialOff();
            if (v.kind === 'pano') hp.teleport(v.X, v.Z, -v.h * Math.PI / 180, v.pitch ?? 0.02, 0.1);
            else hp.teleport(v.x, v.z, v.yaw ?? 0, v.pitch ?? 0.1, v.dist ?? 8);
          }
          hp.player.group.visible = false;
        }, { ...v, _traffic: v.traffic || TRAFFIC });
        const t1 = Date.now();
        if (v.wait) await pg.waitForTimeout(+v.wait);
        else if (samePos) await pg.waitForTimeout(HWAIT);
        else {
          await pg.waitForTimeout(first ? (USE_GPU ? 4000 : 9000) : WAIT);
          if (STABLE) {   // streaming GLB / LOD / texture: chờ bộ nhớ renderer đứng yên 2 mẫu liền (trần 8 s)
            let prev = await memSig(), same = 0;
            for (let i = 0; i < 20 && same < 2; i++) { await pg.waitForTimeout(400); const s = await memSig(); same = s === prev ? same + 1 : 0; prev = s; }
          }
        }
        const settleMs = Date.now() - t1;
        first = false;
        let perf = null;
        if (PERF) {
          perf = await pg.evaluate(async (NF) => {
            const r = window.__hp.renderer; const ts = [];
            let last = performance.now();
            for (let i = 0; i < NF; i++) { await new Promise((res) => requestAnimationFrame(res)); const n = performance.now(); ts.push(n - last); last = n; }
            ts.sort((a, b) => a - b);
            r.info.autoReset = false; r.info.reset();
            await new Promise((res) => requestAnimationFrame(res));
            const calls = r.info.render.calls, tris = r.info.render.triangles;
            r.info.autoReset = true;
            return { fps: +(1000 / (ts.reduce((a, b) => a + b, 0) / ts.length)).toFixed(1), p50: +ts[Math.floor(NF / 2)].toFixed(1), p95: +ts[Math.floor(NF * 0.95)].toFixed(1), calls, tris };
          }, USE_GPU ? 90 : 8);
        }
        // ghi tạm rồi đổi tên: --resume không bao giờ coi một PNG ghi dở là xong
        await pg.screenshot({ path: f + '.tmp.png', timeout: USE_GPU ? 30000 : 240000 });
        fs.renameSync(f + '.tmp.png', f);
        shots.push({ id: v.id, file: f, settleMs, perf });
      } catch (e) {
        errors.push(`shot ${v.id}: ${String(e.message || e).slice(0, 200)}`);
        if (pg.isClosed() || /Target (page, context or browser )?closed|crash/i.test(String(e.message))) break;   // phiên hỏng → chunk sau mở Chrome mới
      }
    }
    const mem = await pg.evaluate(() => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null)).catch(() => null);
    return { errors, hpReadyMs: hpAt, startReadyMs: startAt, bootProfile, pinned, traffic: TRAFFIC, ...info, heapMB: mem, gpuMode: USE_GPU ? 'gpu' : 'swiftshader', shots };
  } finally {
    await br.close().catch(() => {});
    releaseGpu();
  }
}

const T0 = Date.now();
let res = null;
const allShots = [], allErrors = [];
for (let ci = 0; ci < chunks.length; ci++) {
  const r = await session(chunks[ci], ci);
  allShots.push(...r.shots); allErrors.push(...r.errors);
  res = r;
  if (chunks.length > 1) {
    fs.appendFileSync(`${OUT}/_chunks.jsonl`, JSON.stringify({ chunk: ci + 1, of: chunks.length, at: new Date().toISOString(), n: r.shots.length, errors: r.errors.slice(0, 20), tier: r.tier, gpu: r.gpu, startReadyMs: r.startReadyMs }) + '\n');
    const el = (Date.now() - T0) / 1000;
    console.error(`[shoot] phiên ${ci + 1}/${chunks.length}: ${r.shots.length} ảnh, ${r.errors.length} lỗi; tổng ${allShots.length}/${TODO.length} view, ${(el / Math.max(1, allShots.length)).toFixed(2)} s/view`);
  }
  if (r.fatal && ci === 0) { console.log(JSON.stringify({ errors: r.errors }, null, 1)); process.exit(1); }
}
if (!res) { console.log(JSON.stringify({ errors: [], n: 0, note: 'không còn view nào cần chụp' })); process.exit(0); }
const out = { ...res, errors: allErrors, shots: allShots, wallS: +((Date.now() - T0) / 1000).toFixed(1), secPerView: +((Date.now() - T0) / 1000 / Math.max(1, allShots.length)).toFixed(2) };
fs.writeFileSync(`${OUT}/_result.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ errors: allErrors.slice(0, 20), hpReadyMs: res.hpReadyMs, startReadyMs: res.startReadyMs, bootProfile: res.bootProfile, tier: res.tier, gpu: res.gpu, webgl2: res.webgl2, heapMB: res.heapMB, n: allShots.length, wallS: out.wallS, secPerView: out.secPerView, perf: allShots.filter((s) => s.perf).map((s) => [s.id, s.perf]) }, null, 1));
