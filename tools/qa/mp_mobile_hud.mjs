// tools/qa/mp_mobile_hud.mjs — HUD cảm ứng khi ONLINE không tự đè lên nhau (vòng sửa 1 MP-2b, MOBILE-PORTRAIT-HUD;
// mở rộng G6 19/10/2026: máy tính bảng cảm ứng + chạm tên trong chat + so với bản nền).
// MỘT Chrome (khoá GPU, launch.mjs; DPR 2) + máy chủ game THỬ (HPMP_TEST=1, cổng riêng, PGlite trong --out).
// (Máy chủ là ws://127.0.0.1 — tin cậy sẵn; ws:// tới tên lạ bị config.js từ chối, nên lớp "Máy chủ lạ" ở bước 1 được dựng
// bằng ĐÚNG id/class của net.js để kiểm luật CSS xếp lớp.)
// Cấu hình (--only doc,ipad,… để chạy một phần):
//   doc 375×812 · ngang 812×375 (điện thoại, cảm ứng) · ipad 1024×768 · ipadpro 1180×820 (máy tính bảng, cảm ứng — khoảng
//   trống giữa các media query theo bề rộng, UI-CHAT-UNDER-JOYSTICK-TABLET) · desk 1280×720 (KHÔNG cảm ứng)
// Kiểm, mỗi cấu hình:
//   1. hộp "Máy chủ lạ" (#mpTrust) nằm TRÊN lời gợi ý xoay ngang (điểm giữa nút "tin" thuộc #mpTrust)
//   2. trong game: bảng nhiệm vụ không giao thanh trên / bản đồ nhỏ; cảm ứng ⇒ cần điều khiển (#joystick) HIỆN, không cảm ứng ⇒ ẩn
//   3. chat mở (gõ + gửi): ô nhập / nút Gửi / 👥 / dòng chat không giao bản đồ nhỏ đang HIỆN, bảng nhiệm vụ, thanh trên,
//      cần điều khiển (#joystick), nút cảm ứng (#touchButtons); nằm trong màn hình
//   4. tên người chơi trong chat (nút .chatLine.say .chatName — lối vào Báo cáo/Chặn): cảm ứng ⇒ cao ≥ 32 px
//      (UI-CHATNAME-TAP-TARGET); các dòng chat không chồng nhau. (Dòng "say" của người khác được dựng bằng ĐÚNG cấu trúc DOM
//      của js/ui/chat.js addLine — chỉ để đo CSS, như hộp "Máy chủ lạ".)
//   5. chat đóng: dòng chat còn hiện không đè bản đồ nhỏ / bảng nhiệm vụ / cần điều khiển
//   6. 0 lỗi JS (pageerror)
//   7. (khi có --baseline <report.json cũ>) doc / ngang / desk: hộp khung chat (trái, phải, đáy) và cỡ tên chat trên máy
//      tính để bàn KHÔNG đổi so với bản nền (±2 px) — giữ nguyên bố cục điện thoại MP-2b
// Ảnh: <out>/<cấu hình>_*.png để xem bằng mắt.
//   node tools/qa/gpulock.mjs run -- node tools/qa/mp_mobile_hud.mjs --port 8826 --game 9360 --out C:/Users/Admin/hp-world-work/mp2b/fix1/hud [--baseline <report.json>]
// (cần server tĩnh `python -m http.server <port>` ở gốc repo/worktree)
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { args, openGame } from './launch.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const A = args();
const PORT = +A.get('port', 8826), GAME = +A.get('game', 9360);
const OUT = path.resolve(A.get('out', 'C:/Users/Admin/hp-world-work/mp2b/hud'));
const BASE = A.get('baseline', '') ? JSON.parse(fs.readFileSync(path.resolve(A.get('baseline')), 'utf8')) : null;
const DATA = path.join(OUT, 'data');
fs.mkdirSync(DATA, { recursive: true });
const HTTP = `http://127.0.0.1:${GAME}`, ADMIN = `http://127.0.0.1:${GAME + 1}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { steps: [], startedAt: new Date().toISOString(), boxes: {} };
const step = (name, ok, data = {}) => { report.steps.push({ name, ok: !!ok, ...data }); console.log(ok ? 'ĐẠT ' : 'TRƯỢT', name, JSON.stringify(data).slice(0, 400)); };

const ALL = [
  { w: 375, h: 812, tag: 'doc', nick: 'Lan Lê Chân', touch: true },
  { w: 812, h: 375, tag: 'ngang', nick: 'Minh Đồ Sơn', touch: true },
  { w: 1024, h: 768, tag: 'ipad', nick: 'Hà Cát Bi', touch: true },
  { w: 1180, h: 820, tag: 'ipadpro', nick: 'Tú Kiến An', touch: true },
  { w: 1280, h: 720, tag: 'desk', nick: 'Bình Hồng Bàng', touch: false },
];
const ONLY = A.get('only', '') ? A.get('only').split(',') : null;
const CONFIGS = ALL.filter((c) => !ONLY || ONLY.includes(c.tag));
// so với bản nền: các cấu hình đã ĐÚNG trước G6 (bố cục không được đổi)
const CMP_TAGS = ['doc', 'ngang', 'desk'];
const CMP_SELS = ['#chatBox', '#chatInput', '#chatSendBtn', '#chatPeopleBtn', '#chatLog'];
let expected = 0;

// hộp hiện (display/visibility) của các phần HUD, trong toạ độ CSS px
const boxes = (pg, sels) => pg.evaluate((sels) => {
  const out = {};
  for (const s of sels) {
    const e = document.querySelector(s);
    if (!e) continue;
    const cs = getComputedStyle(e);
    let vis = cs.display !== 'none' && cs.visibility !== 'hidden' && !e.classList.contains('hidden');
    for (let p = e.parentElement; p && vis; p = p.parentElement) { const c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden' || p.classList.contains('hidden')) vis = false; }
    const r = e.getBoundingClientRect();
    if (vis && r.width > 0 && r.height > 0) out[s] = { x: Math.round(r.left), y: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) };
  }
  return out;
}, sels);
const hit = (a, b) => a && b && a.x < b.r - 1 && b.x < a.r - 1 && a.y < b.b - 1 && b.y < a.b - 1;
function overlaps(bx, groupA, groupB) {
  const out = [];
  for (const a of groupA) for (const b of groupB) if (a !== b && hit(bx[a], bx[b])) out.push(`${a} × ${b}`);
  return out;
}

const log = fs.openSync(path.join(OUT, 'server.log'), 'a');
const srv = spawn(process.execPath, ['src/main.js'], { cwd: path.join(ROOT, 'server'), stdio: ['ignore', log, log],
  env: { ...process.env, HPMP_TEST: '1', GAME_PORT: String(GAME), ADMIN_PORT: String(GAME + 1), PGLITE_DIR: path.join(DATA, 'pglite'), DATA_DIR: DATA, LOG_LEVEL: 'info' } });
let g = null;
try {
  for (let i = 0; i < 150; i++) { try { if ((await fetch(HTTP + '/healthz')).ok) break; } catch { /* chưa lên */ } await sleep(300); }
  const tok = fs.readFileSync(path.join(ROOT, 'server', '.env'), 'utf8').match(/^ADMIN_TOKEN=(.+)$/m)[1].trim();
  const codes = ((await (await fetch(ADMIN + '/admin/api/invites', { method: 'POST', headers: { authorization: 'Bearer ' + tok, 'content-type': 'application/json' },
    body: JSON.stringify({ count: CONFIGS.length, uses: 1, days: 1, note: 'mobile-hud' }) })).json()).codes || []);
  const first = CONFIGS[0];
  g = await openGame({ port: PORT, quality: '', viewport: { width: first.w, height: first.h }, mobile: first.touch, start: false, qa: true,
    extra: `&server=ws://127.0.0.1:${GAME}` });
  const br = g.br;
  for (let ci = 0; ci < CONFIGS.length; ci++) {
    const { w, h, tag, nick, touch } = CONFIGS[ci];
    const code = codes[ci];
    let pg = ci === 0 ? g.pg : null, ctx = null;
    const errs = [];
    if (!pg) {
      ctx = await br.newContext(touch ? { viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }
        : { viewport: { width: w, height: h }, deviceScaleFactor: 2 });
      pg = await ctx.newPage();
      pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
      await pg.goto(`http://127.0.0.1:${PORT}/index.html?qa=1&server=ws://127.0.0.1:${GAME}`, { waitUntil: 'domcontentloaded' });
    }
    const press = (sel) => (touch ? pg.tap(sel) : pg.click(sel));
    const shot = (n) => pg.screenshot({ path: path.join(OUT, `${tag}_${n}.png`) });
    const rec = report.boxes[tag] = { w, h, touch };
    expected += 6 + (BASE && CMP_TAGS.includes(tag) && BASE.boxes && BASE.boxes[tag] ? 1 : 0);
    await pg.waitForFunction(() => !!document.getElementById('mpPanel'), null, { timeout: 200000 });
    const rotateShown = await pg.evaluate(() => !document.getElementById('rotateHint').classList.contains('hidden'));
    const trustTop = await pg.evaluate(() => {
      const ov = document.createElement('div'); ov.id = 'mpTrust';
      ov.innerHTML = '<div class="mpCodeCard"><h3>⚠️ Máy chủ lạ</h3><div class="mpTrustHost">ab-cd-ef.trycloudflare.com</div><div class="mpCodeBtns"><button class="mpOk">Tôi tin máy chủ này — vào</button></div></div>';
      document.body.appendChild(ov);
      const b = ov.querySelector('.mpOk'); const r = b.getBoundingClientRect();
      const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { ok: !!e && !!e.closest('#mpTrust'), top: e ? (e.id || String(e.className) || e.tagName) : null };
    });
    await sleep(300);
    await shot('01_may_chu_la');
    await pg.evaluate(() => document.getElementById('mpTrust').remove());
    step(`${tag} ${w}×${h}: hộp "Máy chủ lạ" nằm trên cùng (gợi ý xoay ngang ${rotateShown ? 'đang hiện' : 'không hiện'} không che)`, trustTop.ok, { ...trustTop, rotateShown });
    await sleep(300);
    if (await pg.evaluate(() => !document.getElementById('rotateHint').classList.contains('hidden'))) await press('#rotateDismiss').catch(() => {});
    await pg.waitForFunction(() => !document.getElementById('startBtn').classList.contains('loading'), null, { timeout: 200000 });
    await pg.fill('#mpNick', nick);
    await pg.fill('#mpInvite', code);
    await press('#startBtn');
    await pg.waitForSelector('#mpCode .mpOk', { timeout: 30000 });
    await press('#mpCode .mpOk');
    await pg.waitForFunction(() => { const s = window.__hp.net && window.__hp.net.status(); return s && s.conn === 'live' && s.started; }, null, { timeout: 40000 });
    await sleep(1500);
    for (let i = 0; i < 5; i++) {
      if (!(await pg.evaluate(() => !document.getElementById('dialogue').classList.contains('hidden')))) break;
      await press('#dialogue').catch(() => {}); await sleep(350);
    }
    // máy cảm ứng mà con trỏ chính không "coarse" (laptop/tablet giả lập): điều khiển cảm ứng chỉ hiện sau touchstart THẬT
    // (js/input.js) — chạm 1 lần vào giữa màn hình như người dùng
    if (touch && await pg.evaluate(() => document.getElementById('touchControls').classList.contains('hidden'))) {
      await pg.touchscreen.tap(Math.round(w / 2), Math.round(h / 2)).catch(() => {});
      await sleep(400);
    }
    await pg.evaluate(() => { window.__hp.setTime && window.__hp.setTime(0.42); });
    await sleep(1200);
    await shot('02_trong_game');
    const TOP = ['#netStatus', '#clock', '#btnChat', '#btnMoto', '#btnLang', '#btnSound', '#btnHelp'];
    const TOUCH = ['#joystick', '#touchButtons'];
    const bx = await boxes(pg, ['#questPanel', '#minimap', ...TOP, '#chatBox', '#chatLog', ...TOUCH]);
    const o1 = overlaps(bx, ['#questPanel'], [...TOP, '#minimap']);
    const inside = Object.entries(bx).filter(([, r]) => r.x < 0 || r.r > w || r.y < 0 || r.b > h).map(([k]) => k);
    const joyOk = touch ? !!bx['#joystick'] : !bx['#joystick'];
    step(`${tag} ${w}×${h}: trong game — bảng nhiệm vụ không đè thanh trên / bản đồ nhỏ, mọi phần trong màn hình, cần điều khiển ${touch ? 'HIỆN' : 'ẩn'}`,
      o1.length === 0 && inside.length === 0 && !!bx['#questPanel'] && !!bx['#netStatus'] && joyOk,
      { overlaps: o1, outside: inside, joystick: bx['#joystick'] || null, boxes: bx });
    // chat: mở → gõ → gửi; giữ khung mở để đo
    await press('#btnChat'); await sleep(500);
    await press('#chatInput').catch(() => {});
    await pg.keyboard.type('Chào cả nhà, mình vào bằng điện thoại', { delay: 5 });
    await press('#chatSendBtn'); await sleep(900);
    if (!(await pg.evaluate(() => document.getElementById('chatBox').classList.contains('open')))) { await press('#btnChat'); await sleep(500); }
    // 2 dòng của người KHÁC (đúng cấu trúc DOM addLine kind 'say' của js/ui/chat.js) — đo CSS của nút tên
    await pg.evaluate(() => {
      const log = document.getElementById('chatLog');
      for (const [name, text] of [['Thu Hà#2041', 'Chiều nay ra bến Bính không?'], ['Quang Huy#3307', 'Đi luôn, gặp ở cầu nhé']]) {
        const row = document.createElement('div'); row.className = 'chatLine say'; row.dataset.from = '9';
        const nm = document.createElement('button'); nm.className = 'chatName'; nm.type = 'button'; nm.textContent = name + ':';
        row.appendChild(nm); row.appendChild(document.createTextNode(' '));
        const sp = document.createElement('span'); sp.className = 'chatText'; sp.textContent = text; row.appendChild(sp);
        log.appendChild(row);
      }
      log.scrollTop = log.scrollHeight;
    });
    await sleep(300);
    await shot('03_chat_mo');
    const CH = ['#chatInput', '#chatSendBtn', '#chatPeopleBtn', '#chatLog'];
    const bc = await boxes(pg, ['#questPanel', '#minimap', ...CH, ...TOP, ...TOUCH, '#chatBox']);
    rec.open = bc;
    const o2 = overlaps(bc, CH, ['#minimap', '#questPanel', ...TOP, ...TOUCH]);
    const out2 = CH.filter((k) => bc[k] && (bc[k].x < 0 || bc[k].r > w || bc[k].b > h));
    step(`${tag} ${w}×${h}: chat mở — ô nhập / Gửi / 👥 / dòng chat không đè bản đồ nhỏ / bảng nhiệm vụ / thanh trên / cần điều khiển / nút cảm ứng, trong màn hình`,
      o2.length === 0 && out2.length === 0 && !!bc['#chatInput'] && !!bc['#chatSendBtn'], { overlaps: o2, outside: out2, boxes: bc });
    // tên trong chat: vùng chạm + dòng không chồng nhau
    const nm = await pg.evaluate(() => {
      const names = [...document.querySelectorAll('#chatLog .chatLine.say .chatName')].map((e) => { const r = e.getBoundingClientRect(); return { h: +r.height.toFixed(1), w: +r.width.toFixed(1), top: +r.top.toFixed(1) }; });
      const lines = [...document.querySelectorAll('#chatLog .chatLine')].map((e) => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
      let lineOverlap = 0;
      for (let i = 1; i < lines.length; i++) if (lines[i].top < lines[i - 1].bottom - 1) lineOverlap++;
      // điểm chạm 14 px trên/dưới tâm chữ của tên phải trúng chính nút tên (vùng chạm thật, không chỉ hộp vẽ)
      const e = document.querySelectorAll('#chatLog .chatLine.say .chatName');
      const last = e[e.length - 1];
      let tapHit = null;
      if (last) {
        const r = last.getBoundingClientRect(), cx = r.left + Math.min(20, r.width / 2), cy = r.top + r.height / 2;
        const up = document.elementFromPoint(cx, cy - 14), dn = document.elementFromPoint(cx, cy + 14);
        tapHit = { up: !!up && up === last, down: !!dn && dn === last };
      }
      // chat-name-tap-target-wrong-player: MỌI tên i — chạm ở mép trên, tâm và mép dưới hộp của nó phải trúng CHÍNH tên i
      // (trước đây hộp chạm 32 px của tên i chồng sang tên i+1 khi nhịp dòng ~20 px → mở Báo cáo/Chặn nhầm người)
      const wrongHit = [];
      e.forEach((el, i) => {
        const r = el.getBoundingClientRect(), cx = r.left + Math.min(20, r.width / 2);
        for (const [tag, y] of [['top', r.top + 2], ['mid', r.top + r.height / 2], ['bottom', r.bottom - 2]]) {
          const hit = document.elementFromPoint(cx, y);
          if (!hit || (hit !== el && !el.contains(hit))) wrongHit.push({ i, tag, y: +y.toFixed(1), got: hit ? (hit.className || hit.tagName) : null });
        }
      });
      return { names, lineOverlap, lineH: lines.map((l) => +(l.bottom - l.top).toFixed(1)), tapHit, wrongHit };
    });
    rec.chatName = nm;
    const minH = nm.names.length ? Math.min(...nm.names.map((n) => n.h)) : 0;
    const tapOk = !touch || (minH >= 32 && nm.tapHit && nm.tapHit.up && nm.tapHit.down && nm.wrongHit.length === 0);
    step(`${tag} ${w}×${h}: tên người chơi trong chat ${touch ? 'cao ≥ 32 px (chạm được)' : '(máy để bàn — chỉ ghi số đo)'}, dòng chat không chồng nhau`,
      nm.names.length === 2 && tapOk && nm.lineOverlap === 0, { minH, ...nm });
    await pg.evaluate(() => window.__hp.net.closeChat());
    await sleep(600);
    await shot('04_chat_dong');
    const bd = await boxes(pg, ['#minimap', '#chatLog', '#questPanel', '#chatBox', ...TOUCH]);
    rec.closed = bd;
    const o3 = overlaps(bd, ['#chatLog'], ['#minimap', '#questPanel', ...TOUCH]);
    step(`${tag} ${w}×${h}: chat đóng — dòng chat còn hiện không đè bản đồ nhỏ / bảng nhiệm vụ / cần điều khiển`, o3.length === 0, { overlaps: o3, boxes: bd });
    const all = ctx ? errs : g.errors;
    step(`${tag}: 0 lỗi JS (pageerror)`, !all.some((e) => e.startsWith('pageerror')), { sample: all.slice(0, 5) });
    // so với bản nền (bố cục đã đúng trước G6 không được đổi)
    const bb = BASE && CMP_TAGS.includes(tag) && BASE.boxes && BASE.boxes[tag];
    if (bb) {
      const diffs = [];
      for (const st of ['open', 'closed']) {
        for (const s of CMP_SELS) {
          const a = bb[st] && bb[st][s], b = rec[st] && rec[st][s];
          if (!a && !b) continue;
          if (!a || !b) { diffs.push(`${st} ${s}: ${a ? 'mất' : 'mới hiện'}`); continue; }
          for (const k of ['x', 'r', 'b']) if (Math.abs(a[k] - b[k]) > 2) diffs.push(`${st} ${s}.${k}: ${a[k]} → ${b[k]}`);
        }
      }
      if (!touch && bb.chatName && bb.chatName.names) {
        bb.chatName.names.forEach((n, i) => { const m = nm.names[i]; if (!m || Math.abs(m.h - n.h) > 1 || Math.abs(m.w - n.w) > 1) diffs.push(`tên chat #${i}: ${n.w}×${n.h} → ${m ? m.w + '×' + m.h : '—'}`); });
      }
      step(`${tag} ${w}×${h}: khung chat${touch ? '' : ' + tên chat'} không đổi so với bản nền (±2 px)`, diffs.length === 0, { diffs });
    }
    if (ctx) await ctx.close();
  }
} catch (e) {
  report.error = String(e && e.stack || e); console.log('LỖI', report.error);
  try { if (g) await g.pg.screenshot({ path: path.join(OUT, 'zz_loi.png') }); } catch { /* */ }
} finally {
  if (g) await g.close().catch(() => {});
  await new Promise((res) => { if (srv.exitCode != null) return res(); srv.once('exit', res); srv.kill(); });
  report.pass = !report.error && expected > 0 && report.steps.length === expected && report.steps.every((s) => s.ok);
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  console.log(report.pass ? 'ĐẠT' : 'TRƯỢT', `${report.steps.filter((s) => s.ok).length}/${expected}`);
  process.exit(report.pass ? 0 : 1);
}
