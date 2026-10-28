// tests/net/age_playtime_ui.test.mjs — Đợt 0 D0-8: hộp khai tuổi + giờ chơi trên màn tiêu đề/HUD.
//   node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/age_playtime_ui.test.mjs
// Kiểm: 5 nút tuổi nhỏ → lớn, không chọn sẵn; "Dưới 12" KHÔNG gửi tạo tài khoản mà ghi hp3d.ageGate 24 giờ;
// tài khoản mới gửi đúng ageBand trong body; tài khoản cũ (ageBand null) hỏi một lần rồi setAgeBand;
// EVENT PLAYTIME REMINDER/WARN/OVER; /v1/join 403 playtime_over / age_blocked → không thử lại.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { t, tf, setLang, onLangChange } from '../../js/i18n.js';

globalThis.Worker = class {
  constructor() { this.onmessage = null; this.onerror = null; }
  postMessage() { }
  terminate() { }
};

// ---- DOM tối thiểu (đủ cho net.js; cùng khuôn với tests/net/join_error_title.test.mjs) ----------------------------
const idMap = new Map();
const kids = (el) => { const out = []; const walk = (n) => { for (const c of n.children || []) { out.push(c); walk(c); } }; walk(el); return out; };
class ClassList {
  constructor() { this.s = new Set(); }
  add(...c) { for (const x of c) if (x) this.s.add(x); }
  remove(...c) { for (const x of c) this.s.delete(x); }
  contains(c) { return this.s.has(c); }
  toggle(c, on) { const v = on === undefined ? !this.s.has(c) : !!on; if (v) this.s.add(c); else this.s.delete(c); return v; }
}
class El {
  constructor(tag = 'div') {
    this.tagName = String(tag).toUpperCase(); this.nodeType = 1; this.id = '';
    this.classList = new ClassList(); this.style = {}; this.dataset = {}; this.children = [];
    this.parentNode = null; this._text = ''; this._listeners = new Map(); this.value = '';
  }
  get className() { return [...this.classList.s].join(' '); }
  set className(v) { this.classList.s = new Set(String(v ?? '').split(/\s+/).filter(Boolean)); }
  get textContent() { return this._text + this.children.map((c) => c.textContent ?? '').join(''); }
  set textContent(v) { this._text = String(v ?? ''); this.children = []; }
  get innerHTML() { return this._html || ''; }
  set innerHTML(v) {
    this._html = String(v ?? ''); this.children = [];
    const re = /<(\w+)([^>]*)>/g; let m;
    while ((m = re.exec(this._html))) {
      const el = new El(m[1]); const attrs = m[2] || '';
      const idm = /\bid="([^"]*)"/.exec(attrs); if (idm) el.id = idm[1];
      const clm = /\bclass="([^"]*)"/.exec(attrs); if (clm) el.className = clm[1];
      this.appendChild(el);
    }
  }
  appendChild(el) { el.parentNode = this; this.children.push(el); if (el.id) idMap.set(el.id, el); return el; }
  insertBefore(el, ref) {
    el.parentNode = this;
    const i = ref ? this.children.indexOf(ref) : -1;
    if (i >= 0) this.children.splice(i, 0, el); else this.children.push(el);
    if (el.id) idMap.set(el.id, el);
    return el;
  }
  removeChild(el) {
    const i = this.children.indexOf(el);
    if (i >= 0) this.children.splice(i, 1);
    el.parentNode = null;
    if (el.id && idMap.get(el.id) === el) idMap.delete(el.id);   // như DOM thật: getElementById thôi thấy nút đã gỡ
    return el;
  }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  append(...nodes) { for (const node of nodes) this.appendChild(typeof node === 'string' ? Object.assign(new El('span'), { textContent: node }) : node); }
  get firstChild() { return this.children[0] || null; }
  matches(sel) {
    if (!sel) return false;
    if (sel[0] === '#') return this.id === sel.slice(1);
    if (sel[0] === '.') return this.classList.contains(sel.slice(1));
    return this.tagName === sel.toUpperCase();
  }
  querySelector(sel) { return kids(this).find((e) => e.matches && e.matches(sel)) || null; }
  querySelectorAll(sel) { return kids(this).filter((e) => e.matches && e.matches(sel)); }
  closest(sel) { let n = this; while (n) { if (n.matches && n.matches(sel)) return n; n = n.parentNode; } return null; }
  addEventListener(type, fn) { if (!this._listeners.has(type)) this._listeners.set(type, []); this._listeners.get(type).push(fn); }
  contains(node) { return node === this || kids(this).includes(node); }
  click() { for (const fn of this._listeners.get('click') || []) fn({ target: this, currentTarget: this, stopPropagation() { }, preventDefault() { } }); }
  setAttribute(k, v) { this[k === 'class' ? 'className' : k] = String(v); if (k === 'id') idMap.set(String(v), this); }
  getAttribute(k) { return this[k] ?? null; }
  focus() { } blur() { }
  getBoundingClientRect() { return { left: 0, right: 0, top: 0, bottom: 0 }; }
}
function makeDocument() {
  idMap.clear();
  const body = new El('body');
  const doc = {
    body, documentElement: new El('html'),
    createElement: (tag) => new El(tag),
    createElementNS: (namespaceURI, tag) => Object.assign(new El(tag), { namespaceURI }),
    createTextNode: (text) => ({ nodeType: 3, textContent: String(text ?? '') }),
    getElementById: (id) => idMap.get(id) || null,
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() { }, removeEventListener() { },
  };
  const title = new El('div'); title.id = 'titleScreen'; body.appendChild(title);
  const start = new El('button'); start.id = 'startBtn'; title.appendChild(start);
  const topRight = new El('div'); topRight.id = 'topRight'; body.appendChild(topRight);
  const moto = new El('button'); moto.id = 'btnMoto'; topRight.appendChild(moto);
  const hud = new El('div'); hud.id = 'hud'; body.appendChild(hud);
  return doc;
}

globalThis.document = makeDocument();
globalThis.window = { addEventListener() { }, removeEventListener() { }, innerWidth: 1280, innerHeight: 720 };
// DECISIONS C-2: "Đã hiểu" của hộp hết giờ gọi location.reload() — đếm lại để test.
let reloads = 0;
globalThis.location = { search: '', hostname: 'localhost', reload() { reloads++; } };
register('./loader.mjs', import.meta.url);
const { createNet } = await import('../../js/net/net.js');

// ---- môi trường giả ----------------------------------------------------------------------------------------------
const ORIGIN = 'http://test.local';
const STORE = 'hp3d.mp.v1';
const AGE_GATE = 'hp3d.ageGate';
const PT_OVER = 'hp3d.playtimeOver';
const tick = () => new Promise((r) => setTimeout(r, 0));
async function waitFor(fn, ms = 2000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (fn()) return true; await tick(); }
  return false;
}
function respond(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body, headers: { get: () => null } };
}
const account = (ageBand) => ({ id: 'acc-1', kind: 'guest', nickname: 'be', discriminator: '0001', displayName: 'Bé Na', ageBand });

let mem;
function setup(opts = {}) {
  const doc = makeDocument();
  globalThis.document = doc;
  mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(String(k)) ? mem.get(String(k)) : null),
    setItem: (k, v) => mem.set(String(k), String(v)),
    removeItem: (k) => mem.delete(String(k)),
  };
  const acc = Object.prototype.hasOwnProperty.call(opts, 'account') ? opts.account : account('18+');
  if (acc) mem.set(STORE, JSON.stringify({ [ORIGIN]: { refreshToken: 'rt0', account: acc } }));

  const calls = [];
  const handler = opts.handle || ((path) => (path === '/v1/auth/refresh'
    ? respond(200, { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: acc })
    : respond(404, { error: 'not_found' })));
  globalThis.fetch = async (url, init) => {
    const path = String(url).replace(ORIGIN, '');
    const body = init && init.body ? JSON.parse(init.body) : null;
    calls.push({ path, body });
    return handler(path, body);
  };

  const ui = {
    toasts: [], banners: [],
    toast(msg, ms) { this.toasts.push({ msg, ms }); },
    banner(msg, ms) { this.banners.push({ msg, ms }); },
    registerModal() { }, isAnyModalOpen() { return false; },
  };
  const cfg = { label: 'test.local', http: ORIGIN, origin: ORIGIN, ws: 'ws://test.local/play', untrusted: false };
  const net = createNet({
    cfg, ui, tier: 0,
    i18n: { t, tf, onLangChange },
    input: { input: { isTouch: false, run: false, forward: 0, right: 0 }, releaseKeys() { }, onChatKey() { } },
    audioGesture() { },
  });
  return { doc, net, ui, calls, handler };
}
async function clickStart(doc) {
  const title = doc.getElementById('titleScreen');
  const btn = doc.getElementById('startBtn');
  const ev = { target: btn, currentTarget: btn, stopPropagation() { }, preventDefault() { } };
  for (const fn of title._listeners.get('click') || []) fn(ev);
  await tick(); // D3 first discovers registration policy before showing the age form.
}
const ageButtons = (doc) => { const ov = doc.getElementById('mpAge'); return ov ? ov.querySelectorAll('.mpAgeBtn') : []; };
const clickBand = (doc, band) => {
  const b = ageButtons(doc).find((x) => x.dataset.band === band);
  assert.ok(b, `phải có nút nhóm tuổi "${band}"`);
  b.click();
};

// ---- hộp khai tuổi ----
test('qa.showAgeBox: 5 nút nhỏ → lớn, không nút nào chọn sẵn, đủ nhãn tiếng Việt', () => {
  const { doc, net } = setup();
  assert.ok(net && net.qa, 'QA phải bật trên localhost');
  assert.equal(net.qa.showAgeBox(), true);
  const ov = doc.getElementById('mpAge');
  assert.ok(ov, 'phải có hộp #mpAge');
  const bs = ageButtons(doc);
  assert.deepEqual(bs.map((b) => b.dataset.band), ['u12', '12-13', '14-15', '16-17', '18+']);
  assert.deepEqual(bs.map((b) => b.textContent), ['Dưới 12 tuổi', '12–13 tuổi', '14–15 tuổi', '16–17 tuổi', 'Từ 18 tuổi trở lên']);
  for (const b of bs) assert.equal(b.classList.contains('selected'), false, 'không được chọn sẵn nhóm nào');
  assert.ok(ov.textContent.includes(t('ageTitle')));
  assert.ok(ov.textContent.includes(t('ageNote')));
});

test('C-7: hộp khai tuổi có liên kết Chính sách dữ liệu (privacy.html, tab mới, noopener) và đổi được ngôn ngữ', () => {
  const { doc, net } = setup();
  assert.equal(net.qa.showAgeBox(), true);
  const a = doc.getElementById('mpAge').querySelector('.mpAgePrivacy');
  assert.ok(a, 'hộp khai tuổi phải có liên kết .mpAgePrivacy (D0-12)');
  assert.equal(a.href, 'privacy.html');
  assert.equal(a.target, '_blank');
  assert.equal(a.rel, 'noopener');
  assert.equal(a.textContent, t('privacyLink'));
  setLang('en');
  assert.equal(a.textContent, 'Privacy & data', 'đổi ngôn ngữ phải cập nhật liên kết');
  assert.equal(doc.getElementById('mpAge').querySelector('.mpAgeNote').textContent, t('ageNote'), 'lời ghi chú cũng theo ngôn ngữ mới');
  setLang('vi');
  assert.equal(a.textContent, 'Chính sách dữ liệu');
});

test('tài khoản mới chọn "Dưới 12": KHÔNG gửi tạo tài khoản, hiện lời chặn + ghi hp3d.ageGate 24 giờ', async () => {
  const { doc, net, calls } = setup({ account: null });
  doc.getElementById('mpNick').value = 'Bé Na';
  await clickStart(doc);
  assert.ok(doc.getElementById('mpAge'), 'bấm "Vào thành phố" khi chưa có tài khoản phải hiện hộp khai tuổi');
  clickBand(doc, 'u12');
  await tick();
  assert.equal(calls.filter((c) => c.path === '/v1/auth/guest').length, 0, 'dưới 12 không được gửi tạo tài khoản');
  const gate = JSON.parse(mem.get(AGE_GATE));
  assert.equal(typeof gate.blockedAt, 'number');
  assert.ok(Math.abs(Date.now() - gate.blockedAt) < 5000);
  const blocked = doc.getElementById('mpBlocked');
  assert.ok(blocked && !blocked.classList.contains('hidden'), 'phải hiện lời chặn tuổi');
  assert.equal(blocked.textContent, t('ageBlocked'));
  assert.ok(doc.getElementById('mpPanel').classList.contains('hidden'), 'panel biệt danh phải ẩn');
  assert.ok(doc.getElementById('startBtn').classList.contains('hidden'), '"Vào thành phố" phải ẩn');
  assert.equal(doc.getElementById('mpAge'), null, 'hộp khai tuổi phải đóng');
  // bấm lại "Vào thành phố" cũng không gửi gì
  await clickStart(doc);
  await tick();
  assert.equal(calls.filter((c) => c.path === '/v1/auth/guest' || c.path === '/v1/join').length, 0);
});

test('hộp khai tuổi có nút "Quay lại": đóng hộp, không gửi gì, không ghi chặn; bấm lại "Vào thành phố" thì hỏi lại', async () => {
  const { doc, calls } = setup({ account: null });
  doc.getElementById('mpNick').value = 'Bé Na';
  await clickStart(doc);
  const back = doc.getElementById('mpAge').querySelectorAll('.mpAgeBack')[0];
  assert.ok(back, 'phải có nút Quay lại');
  assert.equal(back.textContent, t('ageBack'));
  back.click();
  await tick();
  assert.equal(doc.getElementById('mpAge'), null, 'hộp phải đóng');
  assert.equal(calls.filter((c) => c.path === '/v1/auth/guest').length, 0);
  assert.equal(mem.get(AGE_GATE), undefined, 'quay lại không phải là khai dưới 12');
  assert.ok(!doc.getElementById('startBtn').classList.contains('hidden'));
  await clickStart(doc);
  assert.ok(doc.getElementById('mpAge'), 'bấm lại thì hộp hiện lại');
});

test('hp3d.ageGate còn hạn: mở trang đã thấy lời chặn, không panel, không hỏi lại', async () => {
  setup({ account: null });
  mem.set(AGE_GATE, JSON.stringify({ blockedAt: Date.now() - 1000 }));
  const doc2 = makeDocument();
  globalThis.document = doc2;
  // tạo net mới trên cùng localStorage (mô phỏng tải lại trang)
  const net2 = createNet({
    cfg: { label: 'test.local', http: ORIGIN, origin: ORIGIN, ws: 'ws://test.local/play', untrusted: false },
    ui: { toast() { }, banner() { }, registerModal() { }, isAnyModalOpen() { return false; } }, tier: 0,
    i18n: { t, tf, onLangChange },
    input: { input: { isTouch: false }, releaseKeys() { }, onChatKey() { } },
    audioGesture() { },
  });
  assert.ok(net2);
  const blocked = doc2.getElementById('mpBlocked');
  assert.ok(blocked && !blocked.classList.contains('hidden'));
  assert.equal(blocked.textContent, t('ageBlocked'));
  assert.ok(doc2.getElementById('mpPanel').classList.contains('hidden'));
  await clickStart(doc2);
  assert.equal(doc2.getElementById('mpAge'), null, 'đang trong 24 giờ chặn thì không mở lại hộp khai tuổi');
});

test('hp3d.ageGate quá 24 giờ: bỏ khoá, hiện lại panel và hộp khai tuổi', async () => {
  setup({ account: null });
  mem.set(AGE_GATE, JSON.stringify({ blockedAt: Date.now() - 25 * 3600 * 1000 }));
  const doc2 = makeDocument();
  globalThis.document = doc2;
  const net2 = createNet({
    cfg: { label: 'test.local', http: ORIGIN, origin: ORIGIN, ws: 'ws://test.local/play', untrusted: false },
    ui: { toast() { }, banner() { }, registerModal() { }, isAnyModalOpen() { return false; } }, tier: 0,
    i18n: { t, tf, onLangChange },
    input: { input: { isTouch: false }, releaseKeys() { }, onChatKey() { } },
    audioGesture() { },
  });
  assert.ok(net2);
  assert.equal(mem.has(AGE_GATE), false, 'khoá cũ phải bị xoá');
  assert.equal(doc2.getElementById('mpBlocked').classList.contains('hidden'), true);
  assert.equal(doc2.getElementById('mpPanel').classList.contains('hidden'), false);
  doc2.getElementById('mpNick').value = 'Bé Na';
  await clickStart(doc2);
  assert.ok(doc2.getElementById('mpAge'), 'hết 24 giờ thì hỏi lại khi vào');
});

test('tài khoản mới chọn 14–15: body guest mang ageBand, hiện mã khôi phục', async () => {
  let guestBody = null;
  const { doc, calls } = setup({
    account: null,
    handle: (path, body) => {
      if (path === '/v1/auth/guest') {
        guestBody = body;
        return respond(200, { accessToken: 'at', accessExpiresIn: 900, refreshToken: 'rt', recoveryCode: 'ABC-123', account: account('14-15') });
      }
      return respond(404, { error: 'not_found' });
    },
  });
  doc.getElementById('mpNick').value = 'Bé Na';
  doc.getElementById('mpInvite').value = 'INV-1';
  await clickStart(doc);
  clickBand(doc, '14-15');
  assert.ok(await waitFor(() => guestBody), 'phải gọi /v1/auth/guest');
  assert.equal(guestBody.ageBand, '14-15');
  assert.equal(guestBody.inviteCode, 'INV-1');
  assert.equal('birthYear' in guestBody, false);
  assert.ok(await waitFor(() => doc.getElementById('mpCode')), 'phải hiện mã khôi phục một lần');
  assert.equal(calls.filter((c) => c.path === '/v1/join').length, 0, 'chưa bấm "đã lưu mã" thì chưa vào thành phố');
});

test('tài khoản cũ (ageBand null): refresh trước, vẫn null thì hỏi rồi gọi setAgeBand, sau đó mới vào', async () => {
  let ageBody = null;
  const { doc, calls } = setup({
    account: account(null),
    handle: (path, body) => {
      if (path === '/v1/auth/refresh') return respond(200, { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: account(null) });
      if (path === '/v1/account/age') { ageBody = body; return respond(200, { account: account('16-17') }); }
      if (path === '/v1/join') return respond(403, { error: 'banned' });   // chặn ngay để không hẹn giờ nối lại
      return respond(404, { error: 'not_found' });
    },
  });
  await clickStart(doc);
  assert.ok(await waitFor(() => doc.getElementById('mpAge')), 'tài khoản cũ chưa khai tuổi phải thấy hộp khai tuổi');
  clickBand(doc, '16-17');
  assert.ok(await waitFor(() => ageBody), 'phải gọi POST /v1/account/age');
  assert.equal(ageBody.ageBand, '16-17');
  assert.equal(ageBody.accessToken, 'at1');
  assert.ok(await waitFor(() => calls.some((c) => c.path === '/v1/join')), 'khai xong phải vào thành phố');
});

test('tài khoản cũ: setAgeBand trả age_change_denied (máy chủ đã có nhóm) → vẫn vào thành phố', async () => {
  const { doc, calls } = setup({
    account: account(null),
    handle: (path) => {
      if (path === '/v1/auth/refresh') return respond(200, { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: account(null) });
      if (path === '/v1/account/age') return respond(403, { error: 'age_change_denied' });
      if (path === '/v1/join') return respond(403, { error: 'banned' });
      return respond(404, { error: 'not_found' });
    },
  });
  await clickStart(doc);
  assert.ok(await waitFor(() => doc.getElementById('mpAge')));
  clickBand(doc, '18+');
  assert.ok(await waitFor(() => calls.some((c) => c.path === '/v1/join')), 'máy chủ đã có nhóm thì cứ để máy chủ quyết, vẫn vào');
});

test('tài khoản cũ đã có nhóm sau refresh: KHÔNG hỏi lại, vào thẳng', async () => {
  const { doc, calls } = setup({
    account: account(null),
    handle: (path) => {
      if (path === '/v1/auth/refresh') return respond(200, { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: account('18+') });
      if (path === '/v1/join') return respond(403, { error: 'banned' });
      return respond(404, { error: 'not_found' });
    },
  });
  await clickStart(doc);
  assert.ok(await waitFor(() => calls.some((c) => c.path === '/v1/join')));
  assert.equal(doc.getElementById('mpAge'), null, 'refresh mang nhóm về thì không hỏi');
});

// ---- giờ chơi ----
test('EVENT PLAYTIME: REMINDER người lớn → toast 6 s + dòng chat; REMINDER trẻ em có {M}/{R}', async () => {
  const { doc, net, ui } = setup();
  await waitFor(() => net.qa);
  net.qa.playtimeEvent(1, 30, 0, 90);
  assert.equal(ui.toasts.length, 1);
  assert.equal(ui.toasts[0].msg, tf('ptReminder', { M: 30 }));
  assert.equal(ui.toasts[0].ms, 6000);
  net.qa.playtimeEvent(1, 30, 60, 30);
  assert.equal(ui.toasts[1].msg, tf('ptReminderMinor', { M: 30, R: 30 }));
  assert.ok(ui.toasts[1].msg.includes('30 phút hôm nay, còn 30 phút'));
  assert.ok(doc.getElementById('mpOver') == null);
});

test('EVENT PLAYTIME WARN → banner 8 s với số phút còn lại', () => {
  const { net, ui } = setup();
  net.qa.playtimeEvent(2, 50, 60, 10);
  assert.equal(ui.banners.length, 1);
  assert.equal(ui.banners[0].msg, tf('ptWarn', { R: 10 }));
  assert.equal(ui.banners[0].ms, 8000);
});

test('EVENT PLAYTIME OVER → hộp phủ ptOver + "Đã hiểu", lưu hp3d.playtimeOver, khoá "Chơi một mình"', () => {
  const { doc, net } = setup();
  const before = Date.now();
  net.qa.playtimeEvent(3, 60, 60, 120);
  const ov = doc.getElementById('mpOver');
  assert.ok(ov, 'phải hiện hộp phủ hết giờ');
  assert.ok(ov.textContent.includes(t('ptOver')));
  const ok = ov.querySelector('.mpOk');
  assert.equal(ok.textContent, t('ptOk'));
  const until = Number(mem.get(PT_OVER));
  assert.ok(until >= before + 119 * 60000 && until <= Date.now() + 121 * 60000, 'mốc lưu = đồng hồ máy + số phút máy chủ cho');
  assert.equal(doc.getElementById('mpSolo').disabled, true, 'nút "Chơi một mình" phải bị khoá');
  assert.equal(doc.getElementById('mpSoloLock').classList.contains('hidden'), false);
  assert.equal(doc.getElementById('mpSoloLock').textContent, t('ptSoloLocked'));
  // DECISIONS C-2 (đổi hành vi cũ "gỡ hộp"): "Đã hiểu" TẢI LẠI TRANG — màn tiêu đề trở lại với nút
  // "Chơi một mình" đã bị khoá bởi hp3d.playtimeOver. Hộp phủ vẫn còn cho tới lúc trang nạp lại.
  const beforeReload = reloads;
  ok.click();
  assert.equal(reloads, beforeReload + 1, 'bấm "Đã hiểu" phải gọi location.reload()');
  assert.ok(doc.getElementById('mpOver'), 'hộp phủ còn nguyên cho tới khi trang tải lại');
});

test('hp3d.playtimeOver đã qua mốc: mở trang lại thì nút "Chơi một mình" mở, khoá bị xoá', () => {
  setup({ account: account('18+') });
  mem.set(PT_OVER, String(Date.now() - 1000));
  const doc2 = makeDocument();
  globalThis.document = doc2;
  const net2 = createNet({
    cfg: { label: 'test.local', http: ORIGIN, origin: ORIGIN, ws: 'ws://test.local/play', untrusted: false },
    ui: { toast() { }, banner() { }, registerModal() { }, isAnyModalOpen() { return false; } }, tier: 0,
    i18n: { t, tf, onLangChange },
    input: { input: { isTouch: false }, releaseKeys() { }, onChatKey() { } },
    audioGesture() { },
  });
  assert.ok(net2);
  assert.equal(doc2.getElementById('mpSolo').disabled, false);
  assert.equal(mem.has(PT_OVER), false);
});

// ---- /v1/join bị máy chủ chặn ----
test('/v1/join 403 playtime_over: hiện lời, lưu mốc, KHÔNG tự thử lại', async () => {
  const { doc, net, calls } = setup({
    account: account('18+'),
    handle: (path) => {
      if (path === '/v1/auth/refresh') return respond(200, { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: account('18+') });
      if (path === '/v1/join') return respond(403, { error: 'playtime_over', retryAfterS: 3600, resetAt: new Date(Date.now() + 3600e3).toISOString() });
      return respond(404, { error: 'not_found' });
    },
  });
  await clickStart(doc);
  const txt = t('mpErr_playtime_over');
  assert.ok(await waitFor(() => doc.getElementById('mpErr').textContent === txt), 'ô lỗi tiêu đề phải nói hết giờ');
  assert.equal(net.conn, 'closed');
  assert.equal(net.qa.status().mode, 'online');
  const until = Number(mem.get(PT_OVER));
  assert.ok(until > Date.now() + 3500e3, 'phải lưu mốc ~1 giờ tới');
  assert.equal(doc.getElementById('mpSolo').disabled, true);
  assert.ok(doc.getElementById('mpSoloLock').textContent === t('ptSoloLocked'));
  const n = calls.filter((c) => c.path === '/v1/join').length;
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(calls.filter((c) => c.path === '/v1/join').length, n, 'không được tự thử lại');
});

test('/v1/join 403 age_blocked: lời chặn tuổi + hp3d.ageGate, KHÔNG thử lại', async () => {
  const { doc, net, calls } = setup({
    account: account('18+'),
    handle: (path) => {
      if (path === '/v1/auth/refresh') return respond(200, { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: account('18+') });
      if (path === '/v1/join') return respond(403, { error: 'age_blocked' });
      return respond(404, { error: 'not_found' });
    },
  });
  await clickStart(doc);
  assert.ok(await waitFor(() => !doc.getElementById('mpBlocked').classList.contains('hidden')));
  assert.equal(doc.getElementById('mpBlocked').textContent, t('ageBlocked'));
  assert.equal(net.conn, 'closed');
  const gate = JSON.parse(mem.get(AGE_GATE));
  assert.equal(typeof gate.blockedAt, 'number');
  const n = calls.filter((c) => c.path === '/v1/join').length;
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(calls.filter((c) => c.path === '/v1/join').length, n);
});
