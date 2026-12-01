// tools/qa/xe2_shots.mjs — XE V2: ảnh kiểm mắt xe đạp, ô tô 4 người, xích lô có khách, thuyền 4 người, cua xe máy.
// Chơi một mình (không máy chủ): khách là hình người khác giả (js/net/remote_avatars.js dựng trong trang, trạng thái
// PILLION + số ghế trong cờ như máy chủ gửi) ngồi lên xe MÌNH đang lái (setLocalCarrier) — đúng đường vẽ online.
//   node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/xe2_shots.mjs --port 9601 --out <thư mục> [--quality full]
import { PW_URL } from './pw.mjs';
import fs from 'fs';
import path from 'path';
import { args } from './launch.mjs';
import { gpuChromeArgs } from './gpulock.mjs';

const A = args();
const PORT = +A.get('port', 9601);
const Q = A.get('quality', 'full');
const OUT = A.get('out', 'C:/Users/Admin/hp-world-work/xe2/shots');
fs.mkdirSync(OUT, { recursive: true });
const { chromium } = await import(PW_URL);
const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', ...gpuChromeArgs()] });
const errors = [];
const res = { quality: Q, shots: [] };
try {
  const pg = await (await br.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  pg.on('pageerror', (e) => errors.push(String(e && e.message || e)));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto(`http://127.0.0.1:${PORT}/index.html?quality=${Q}&qa=1&time=14&timefreeze=1`, { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => window.__hp && window.__hp.teleport, null, { timeout: 300000 });
  await pg.waitForFunction(() => !document.getElementById('startBtn').classList.contains('loading'), null, { timeout: 120000 });
  await pg.click('#startBtn');
  await pg.waitForTimeout(3000);
  // bảng hướng dẫn / hộp thoại đầu game đang mở = "modal" → main.js không lái xe: đóng bằng Escape
  for (let i = 0; i < 3; i++) {
    await pg.evaluate(() => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Escape', key: 'Escape' })); });
    await pg.waitForTimeout(300);
  }
  res.tier = await pg.evaluate(() => window.__hp.tier);
  res.gpu = await pg.evaluate(() => window.__hp.gpu);
  res.counts = await pg.evaluate(() => {
    const c = { dbg: window.__hp.world && window.__hp.world._rideDbg };
    for (const v of window.__hp.vehicles) c[v.type] = (c[v.type] || 0) + 1;
    return c;
  });
  // giàn khách giả: remote_avatars trong trang + vòng frame riêng
  await pg.evaluate(async () => {
    const m = await import('/js/net/remote_avatars.js');
    const q = await import('/js/shared/quant.js');
    const C = await import('/js/shared/constants.js');
    const H = window.__hp;
    const ra = m.createRemoteAvatars({ scene: H.scene, camera: H.camera, declutter: false });
    window.__xe2 = { ra, q, C, t: 1000, n: 0 };
    const loop = () => {
      const X = window.__xe2, v = H.vehicle();
      X.t += 16.7;
      if (v) {
        ra.setLocalCarrier({ kind: v.type, x: v.pos.x, y: v.pos.y, z: v.pos.z, yaw: v.heading });
        for (let k = 0; k < X.n; k++) {
          ra.update(100 + k, { x: v.pos.x, z: v.pos.z, y: v.pos.y + 0.3, yaw: v.heading, spd: 0,
            state: q.packState(C.MODE.PILLION, C.seatFlags(k)) }, X.t);
        }
      } else ra.setLocalCarrier(null);
      ra.frame(1 / 60, X.t - 150, H.camera.position);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  async function ride(type, pax, shot, { drive = 0, steer = '', steerAfter = 0, at = null, camYaw = 2.4, dist = 7, pitch = 0.32 } = {}) {
    const ok = await pg.evaluate(({ type, pax, camYaw, dist, pitch, at }) => {
      const H = window.__hp, X = window.__xe2;
      const v0 = H.vehicle(); if (v0) { v0.mounted = false; }
      const v = H.vehicles.find((u) => u.type === type);
      if (!v) return false;
      if (at) { v.pos.x = at[0]; v.pos.z = at[1]; v.heading = at[2]; v.mesh.position.copy(v.pos); v.mesh.rotation.y = at[2]; }
      X.ra.names([0, 1, 2, 3].map((k) => ({ netId: 100 + k, name: 'Khách ' + (k + 1), badge: 0 })));
      H.teleport(v.pos.x + 3, v.pos.z + 3, camYaw, pitch, dist);
      H.mount(v);
      for (let k = 0; k < 4; k++) X.ra.leave(100 + k);
      X.n = pax;
      for (let k = 0; k < pax; k++) {
        X.ra.enter(100 + k, { x: v.pos.x, z: v.pos.z, y: v.pos.y + 0.3, yaw: v.heading, spd: 0,
          state: X.q.packState(X.C.MODE.PILLION, X.C.seatFlags(k)) }, Uint8Array.from([k * 37, 0, (k * 5) % 15, 1, 0, 128, 0, 0]), X.t);
      }
      return true;
    }, { type, pax, camYaw, dist, pitch, at });
    if (!ok) { res.shots.push({ shot, error: 'no ' + type }); return; }
    await pg.waitForTimeout(1200);
    if (drive) {
      const key = (c, t) => pg.evaluate(([c, t]) => window.dispatchEvent(new KeyboardEvent(t, { code: c })), [c, t]);
      await key('KeyW', 'keydown');
      if (steer && !steerAfter) await key(steer, 'keydown');
      await pg.waitForTimeout(steerAfter || drive);
      if (steer && steerAfter) { await key(steer, 'keydown'); await pg.waitForTimeout(drive - steerAfter); }
    }
    const file = path.join(OUT, `${shot}_${Q}.png`);
    await pg.screenshot({ path: file });
    if (drive) await pg.evaluate((st) => { for (const c of ['KeyW', st]) if (c) window.dispatchEvent(new KeyboardEvent('keyup', { code: c })); }, steer);
    const st = await pg.evaluate(() => { const v = window.__hp.vehicle(); return v ? { type: v.type, vel: +v.vel.toFixed(2), lean: +v.lean.toFixed(3), x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1) } : null; });
    res.shots.push({ shot, file, st, ra: await pg.evaluate(() => { const s = window.__xe2.ra.stats(); return { drawn: s.drawn, peds: s.peds, calls: s.drawCalls }; }) });
  }
  await ride('bike', 0, 'xe_dap', { drive: 2500 });
  await ride('car', 3, 'oto_4nguoi', { camYaw: 1.2, dist: 7, pitch: 0.22 });
  await ride('cyclo', 1, 'xichlo_khach', { at: [-60, 40, Math.PI / 2], camYaw: -2.2, dist: 5, pitch: 0.45 });
  await ride('boat', 3, 'thuyen_4nguoi', { camYaw: 2.3, dist: 10, pitch: 0.4 });
  // quảng trường Nhà hát lớn (trống, phẳng): chạy thẳng 3 s rồi bẻ phải hết lái 1,2 s
  await ride('motorbike', 0, 'xemay_cua', { drive: 4200, steer: 'KeyD', steerAfter: 3000, at: [-60, 40, Math.PI / 2], camYaw: -1.2, dist: 8 });
} catch (e) { errors.push('harness: ' + (e && e.stack || e)); } finally { await br.close(); }
res.errors = errors;
fs.writeFileSync(path.join(OUT, `xe2_${Q}.json`), JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));
