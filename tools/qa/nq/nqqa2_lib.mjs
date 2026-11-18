// tools/qa/nq/nqqa2_lib.mjs — thư viện kiểm đầu-cuối phần TRỰC TUYẾN của THPT Ngô Quyền trên máy chủ CỤC BỘ (NQQA2, 18/11/2026).
// KHÔNG BAO GIỜ trỏ vào máy chủ thật: máy chủ thử tự bật ở cổng 9310/9311, PGlite trong thư mục --out, cờ NQ đúng như production
// (BOARD/LOOK/FLOWERS/CLASSPHOTO bật, ID tắt). Cần `python -m http.server 8877` ở gốc worktree.
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath, pathToFileURL } from 'url';
import { openGame } from '../launch.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '../../..');
export const STATIC = +(process.env.NQQA_STATIC || 8877);
export const GAME = +(process.env.NQQA_GAME || 9310);
export const HTTP = `http://127.0.0.1:${GAME}`;
export const OUT = path.resolve(process.env.NQQA_OUT || 'C:/Users/Admin/hp-world-work/jobs-out/NQQA2');
export const DATA = path.join(OUT, 'data');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const NQ_ENV = { NQ_BOARD_ENABLED: 'true', NQ_LOOK_ENABLED: 'true', NQ_FLOWERS_ENABLED: 'true', NQ_CLASSPHOTO_ENABLED: 'true', NQ_ID_ENABLED: 'false' };
fs.mkdirSync(DATA, { recursive: true });

const T0 = Date.now();
export const lines = [];
export function L(...a) { const s = `[${((Date.now() - T0) / 1000).toFixed(1)}s] ` + a.map((v) => (typeof v === 'string' ? v : JSON.stringify(v))).join(' '); console.log(s); lines.push(s); }
export const steps = [];
export function step(name, ok, data = {}) { steps.push({ name, ok: !!ok, ...data }); L(ok ? 'OK  ' : 'FAIL', name, JSON.stringify(data).slice(0, 600)); return !!ok; }
export function saveReport(name, extra = {}) {
  const file = path.join(OUT, name + '.json');
  fs.writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), steps, ...extra }, null, 1));
  fs.writeFileSync(path.join(OUT, name + '.log'), lines.join('\n'));
  L(`REPORT ${name}: ${steps.filter((s) => s.ok).length}/${steps.length} ok`, steps.filter((s) => !s.ok).map((s) => s.name).join(' | '));
}

// ---- máy chủ thử ---------------------------------------------------------------------------------------------------
let srv = null;
export function startServer(tag = 'a', extraEnv = {}) {
  const log = fs.openSync(path.join(OUT, `server_${tag}.log`), 'a');
  srv = spawn(process.execPath, ['src/main.js'], { cwd: path.join(ROOT, 'server'), stdio: ['ignore', log, log],
    env: { ...process.env, NODE_ENV: 'test', INVITE_REQUIRED: 'false', DB_DRIVER: 'pglite', DB_URL: '', DB_URL_FILE: '', DB_SCHEMA: 'public', DEMO_PUBLIC: 'false',
      GAME_PORT: String(GAME), ADMIN_PORT: String(GAME + 1), PGLITE_DIR: path.join(DATA, 'pglite'), DATA_DIR: DATA, LOG_LEVEL: 'info', ...NQ_ENV, ...extraEnv } });
  srv.on('exit', (c, s) => L('server exit', c, s || ''));
  return srv;
}
export async function waitHealth(ms = 60000) {
  const t = Date.now();
  while (Date.now() - t < ms) { try { const r = await fetch(HTTP + '/healthz'); if (r.ok) return await r.json(); } catch { /* not yet */ } await sleep(300); }
  throw new Error('server did not come up');
}
export function killServer() { return new Promise((res) => { if (!srv || srv.exitCode != null) return res(); srv.once('exit', () => res()); srv.kill(); }); }
export async function serverUp() { try { return (await fetch(HTTP + '/healthz', { signal: AbortSignal.timeout(1500) })).ok; } catch { return false; } }

// ---- REST ----------------------------------------------------------------------------------------------------------
export async function http(method, p, token, body) {
  const r = await fetch(HTTP + p, { method, headers: { ...(token ? { authorization: 'Bearer ' + token } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json' }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  let data = null; try { data = await r.json(); } catch { /* non json */ }
  return { status: r.status, data };
}

// ---- người chơi "rối" điều khiển qua API (bot thật của server/bots + REST NQ) -------------------------------------------
let botCtx = null, botTimer = null;
export const puppets = [];
async function ctx() {
  if (botCtx) return botCtx;
  const { Bot } = await import(pathToFileURL(path.join(ROOT, 'server/bots/lib/bot.mjs')).href);
  const { buildRoadGraph } = await import(pathToFileURL(path.join(ROOT, 'server/bots/lib/roadgraph.mjs')).href);
  const { LogHist, LinHist, rng } = await import(pathToFileURL(path.join(ROOT, 'server/bots/lib/stats.mjs')).href);
  const W = { c: new Proxy({}, { get: (o, k) => o[k] || 0, set: (o, k, v) => { o[k] = v; return true; } }),
    rtt: new LogHist(), rttNetem: new LogHist(), connectMs: new LogHist(), authMs: new LogHist(), joinMs: new LogHist(), httpMs: new LogHist(),
    resumeMs: new LogHist(), resumeHsMs: new LogHist(), queuePos: new LinHist(100000), snapBytes: new LinHist(8192), snapRecords: new LinHist(512),
    opsIn: {}, http: {}, closes: {}, system: {}, correctReasons: {}, chatRejected: {}, decodeErr: {}, errors: {},
    bump(map, k, v = 1) { map[k] = (map[k] || 0) + v; }, err(k) { this.errors[k] = (this.errors[k] || 0) + 1; } };
  botCtx = { Bot, W, ctx: { W, graph: buildRoadGraph(), pool: {}, rand: rng(11) } };
  botTimer = setInterval(() => { const now = performance.now(); for (const p of puppets) { try { p.bot.tick(now); p.pin?.(); } catch { W.err('tick'); } } }, 20);
  return botCtx;
}
// target {x,z,r}: bot cưỡi xe tới gần rồi đi bộ quanh điểm. hold(x,z): đứng yên đúng điểm (đi bộ tới, không dịch chuyển tức thời).
export async function makePuppet(nick, { band = '18+', target, travelMode = 4, idx = puppets.length, hold = null } = {}) {
  const { Bot, ctx: c } = await ctx();
  const dev = `nqqa2-${String(idx).padStart(3, '0')}-${Date.now() % 1000000}`;
  const g = await http('POST', '/v1/auth/guest', null, { nickname: nick, deviceId: dev, ageBand: band });
  if (g.status !== 200) throw new Error('guest ' + g.status + ' ' + JSON.stringify(g.data));
  const spec = { idx, behavior: 'plaza', target: { ...target }, travelMode, chat: false, dropPerMin: 0, mode: 'full', httpUrl: HTTP, wsUrl: HTTP.replace('http', 'ws') + '/play',
    origin: null, tier: 2, deviceId: dev, place: 'opera', creds: { refreshToken: g.data.refreshToken } };
  const bot = new Bot(spec, c);
  const p = { nick, band, bot, account: g.data.account, pin: null,
    get token() { return bot.access?.token ?? null; }, get netId() { return bot.r.netId; }, get pos() { return { x: bot.x, z: bot.z }; },
    async api(method, pth, body) { const tok = typeof bot._ensureAccess === 'function' ? await bot._ensureAccess() : bot.access?.token; return http(method, pth, tok, body); },
    // đi bộ thẳng tới (x,z) rồi đứng yên (plaza bán kính ~0)
    holdAt(x, z) { p.pin = () => { if (bot.plaza) { bot.plaza.x = x; bot.plaza.z = z; bot.plaza.r = 0.01; if (Math.hypot(bot.plaza.tx - x, bot.plaza.tz - z) > 0.05) { bot.plaza.tx = x; bot.plaza.tz = z; } bot.plaza.pauseUntil = 0; } }; },
    async arrive(x, z, r = 1.5, ms = 240000) { const t = Date.now(); while (Date.now() - t < ms) { if (Math.hypot(bot.x - x, bot.z - z) <= r && bot.state === 'live') return true; await sleep(250); } return false; },
    stop() { try { bot.stop(); } catch { /* ignore */ } const i = puppets.indexOf(p); if (i >= 0) puppets.splice(i, 1); } };
  if (hold) p.holdAt(hold.x, hold.z);
  puppets.push(p);
  bot.start();
  return p;
}
export function stopPuppets() { clearInterval(botTimer); botTimer = null; for (const p of [...puppets]) p.stop(); }
export function botStats() { return botCtx ? { errors: botCtx.W.errors, closes: botCtx.W.closes, correct: botCtx.W.correctReasons, system: botCtx.W.system, decodeErr: botCtx.W.decodeErr } : null; }

// ---- trình duyệt thật ----------------------------------------------------------------------------------------------
export const PHONE = { width: 932, height: 430 };
const storeFile = (name) => path.join(DATA, `storage_${name}.json`);
// role: {role:'student'|'alumni'|'guest', name, khoa, share?}
export async function openClient({ name, nick, band = '18+', role = null, software = false, mobile = false, viewport, quality = 'full', extra = '', fresh = false, uniform = null, dpr } = {}) {
  const initial = {};
  if (!fresh && fs.existsSync(storeFile(name))) Object.assign(initial, JSON.parse(fs.readFileSync(storeFile(name), 'utf8')));
  if (role && !initial['hp3d.nq.role.v1']) initial['hp3d.nq.role.v1'] = JSON.stringify({ ...role, at: Date.now() });
  if (uniform && !initial['hp3d.nq.uniform.v1']) initial['hp3d.nq.uniform.v1'] = JSON.stringify(uniform);
  const g = await openGame({ port: STATIC, quality, start: false, software, mobile, ...(dpr ? { deviceScaleFactor: dpr } : {}), viewport: viewport || (mobile ? PHONE : { width: 1280, height: 720 }),
    extra: `&server=ws://127.0.0.1:${GAME}&nq2011sync=1&weather=clear${extra}${initial['hp3d.mp.v1'] ? '' : '#khu=opera'}`, initialStorage: initial });
  const pg = g.pg;
  if (!g.hpReadyMs) throw new Error('game did not boot: ' + g.errors.slice(-3).join(' | '));
  await pg.evaluate(() => document.querySelectorAll('dialog.demo-dialog[open]').forEach((d) => d.close()));
  await pg.locator('#appearanceChoice [data-gender="male"]').click().catch(() => {});
  await pg.waitForSelector('#mpPanel', { timeout: 30000 });
  await pg.waitForFunction(() => !document.getElementById('startBtn').classList.contains('loading'), null, { timeout: 240000 });
  const known = await pg.evaluate(() => { const w = document.getElementById('mpWho'); return !!w && !w.classList.contains('hidden'); });
  if (!known) {
    await pg.fill('#mpNick', nick);
    await pg.click('#startBtn');
    await pg.locator(`#mpAge .mpAgeBtn[data-band="${band}"]`).click();
    await pg.waitForSelector('#mpCode .mpOk', { timeout: 20000 });
    await pg.click('#mpCode .mpOk');
  } else await pg.click('#startBtn');
  await pg.waitForFunction(() => { const s = window.__hp.net && window.__hp.net.status(); return s && s.conn === 'live' && s.started; }, null, { timeout: 60000 });
  await sleep(1200);
  for (let i = 0; i < 3; i++) { await pg.keyboard.press('Escape'); await sleep(150); }
  await pg.evaluate(() => window.__hp.pinQuality && window.__hp.pinQuality(true));
  const c = { name, nick, g, pg, errors: g.errors,
    st: () => pg.evaluate(() => window.__hp.net.status()),
    pos: () => pg.evaluate(() => ({ x: window.__hp.pState.pos.x, z: window.__hp.pState.pos.z })),
    async saveStorage() { const o = await pg.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]))); fs.writeFileSync(storeFile(name), JSON.stringify(o)); return Object.keys(o).length; },
    async shot(file) { const f = path.join(OUT, file.replace(/\.png$/, '.jpg')); await pg.screenshot({ path: f, type: 'jpeg', quality: 72 }); return f; },
    async close() { try { await c.saveStorage(); } catch { /* ignore */ } await g.close(); } };
  return c;
}
// Đi "hợp lệ" tới (x,z): giữ Shift+W (máy khách báo MODE.RUN, trần 7 m/s) và MỖI KHUNG HÌNH trong trang đặt vị trí lên
// đường thẳng với tốc độ `speed` (dt kẹp 50 ms như game) — máy chủ chấp nhận như chạy bộ; không nhảy xa (bị CORRECT).
// Bị máy chủ kéo về (lệch > 3 m so với điểm vừa đặt) thì neo lại từ vị trí thật. fast=false → đi bộ 2,5 m/s, không giữ phím.
export async function travel(c, x, z, { speed = 6.2, yaw = null, fast = true } = {}) {
  const pg = c.pg;
  if (!fast) speed = Math.min(speed, 2.5);
  const corr0 = (await c.st()).correct?.count ?? 0;
  const p0 = await c.pos(), total = Math.hypot(x - p0.x, z - p0.z);
  if (total > 0.05) {
    if (fast) { await pg.keyboard.down('ShiftLeft'); await pg.keyboard.down('KeyW'); }
    try {
      await pg.evaluate(({ x, z, speed, yaw }) => new Promise((res) => {
        const h = window.__hp; let last = performance.now(), sx = h.pState.pos.x, sz = h.pState.pos.z, yy = yaw ?? 0; const t0 = last;
        function f(now) {
          const dt = Math.min(1.5, (now - last) / 1000); last = now;   // thời gian THẬT (máy khách phần mềm < 1 khung/giây): bước ≤ 9,3 m < ngưỡng nhảy 12 m
          const p = h.pState.pos;
          if (Math.hypot(p.x - sx, p.z - sz) > 3) { sx = p.x; sz = p.z; }
          const dx = x - sx, dz = z - sz, L = Math.hypot(dx, dz);
          if (L < 0.02 || now - t0 > 400000) { h.teleport(x, z, yy, 0.32, 9); res(true); return; }
          const s = Math.min(L, speed * dt); sx += dx / L * s; sz += dz / L * s;
          yy = yaw ?? Math.atan2(-dx, -dz); h.teleport(sx, sz, yy, 0.32, 9);
          requestAnimationFrame(f);
        }
        requestAnimationFrame(f);
      }), { x, z, speed, yaw });
    } finally { if (fast) { await pg.keyboard.up('KeyW'); await pg.keyboard.up('ShiftLeft'); } }
  }
  await sleep(800);
  const p = await c.pos(), s = await c.st();
  return { d: +Math.hypot(p.x - x, p.z - z).toFixed(2), corrects: (s.correct?.count ?? 0) - corr0, m: +total.toFixed(0) };
}
export async function waitFor(pg, fn, arg, ms, label) {
  const t = Date.now();
  while (Date.now() - t < ms) { const v = await pg.evaluate(fn, arg).catch((e) => ({ __err: String(e) })); if (v && !v.__err) return v; await sleep(250); }
  L('timeout:', label); return null;
}
export async function until(fn, ms, every = 250) { const t = Date.now(); while (Date.now() - t < ms) { const v = await fn(); if (v) return v; await sleep(every); } return null; }
