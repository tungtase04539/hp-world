// tests/net/account_ui.test.mjs — D2-4 (DOT2_SPEC §D2-4, §2.8, §2.11).
//   node --import ./tests/net/register.mjs --test tests/net/account_ui.test.mjs
// Kiểm: hàm THUẦN accountmath (nagDue/formatRecovery/inAppView), các hàm session.js mới (đúng route/body/Bearer, 401 →
// làm mới MỘT lần, googleLogin lưu token như recover), và giao diện account.js trên DOM giả + fetch giả: KHÔNG nạp GIS
// lúc khởi động, nạp ĐÚNG MỘT LẦN sau khi bấm + đồng ý, đăng nhập/liên kết/gỡ, mã khôi phục, huy hiệu, nhắc 20 phút.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeDocument, makeStorage, El } from './dom_stub.mjs';
import { nagDue, formatRecovery, inAppView, isIosSafari, NAG_LATER_MS } from '../../js/ui/accountmath.js';
import { createSession } from '../../js/net/session.js';
import { t, tf } from '../../js/i18n.js';

const ORIGIN = 'https://hp.test';
const STORE = 'hp3d.mp.v1';
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

// ---- localStorage/sessionStorage giả ----
const mem = new Map();
const storage = makeStorage(mem);
try { Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true }); }
catch (e) { globalThis.localStorage = storage; }
try { globalThis.sessionStorage = makeStorage(new Map()); } catch (e) { }

// ======================= 1. Hàm THUẦN =======================
test('nagDue: đủ 1200 s, chưa liên kết/chưa lưu mã, tối đa 3 lần, tôn trọng "Để sau"', () => {
  const now = 1_000_000;
  assert.equal(nagDue(null, now, {}), false);
  assert.equal(nagDue({ s: 1199, shown: 0, until: 0 }, now, {}), false);
  assert.equal(nagDue({ s: 1200, shown: 0, until: 0 }, now, {}), true);
  assert.equal(nagDue({ s: 5000, shown: 0, until: 0 }, now, {}), true);
  assert.equal(nagDue({ s: 5000, shown: 0, until: 0 }, now, { linked: true }), false, 'đã gắn Google → không nhắc');
  assert.equal(nagDue({ s: 5000, shown: 0, until: 0 }, now, { saved: true }), false, 'đã lưu mã → không nhắc');
  assert.equal(nagDue({ s: 5000, shown: 3, until: 0 }, now, {}), false, 'tối đa 3 lần/tài khoản');
  assert.equal(nagDue({ s: 5000, shown: 0, until: now + 1 }, now, {}), false, '"Để sau" còn hiệu lực');
  assert.equal(nagDue({ s: 5000, shown: 0, until: now }, now, {}), true);
  // dữ liệu hỏng không ném
  assert.equal(nagDue({ s: 'x', shown: null, until: 'y' }, now, null), false);
  assert.equal(nagDue({ s: 1300 }, 'không-phải-số', {}), false);
  assert.equal(nagDue({ s: 1300, shown: 0, until: 0 }, now, 'x'), true);
});

test('formatRecovery: làm sạch + IN HOA + nhóm 4-4-4 khi đúng 12 ký tự', () => {
  assert.equal(formatRecovery('abcdefghijkl'), 'ABCD-EFGH-IJKL');
  assert.equal(formatRecovery('abcd-efgh-ijkl'), 'ABCD-EFGH-IJKL');
  assert.equal(formatRecovery(' ABCD efgh IJKL '), 'ABCD-EFGH-IJKL');
  assert.equal(formatRecovery('abc123'), 'ABC123', 'khác 12 → trả nguyên chuỗi đã làm sạch');
  assert.equal(formatRecovery('abcd-efgh-ijklm'), 'ABCDEFGHIJKLM');
  assert.equal(formatRecovery(''), '');
  assert.equal(formatRecovery(null), '');
  assert.equal(formatRecovery(undefined), '');
});

test('inAppView: Zalo/Facebook/Messenger/TikTok, Android có intent https, iOS không intent', () => {
  const zalo = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 ZaloTheme/1.0 ZaloLanguage/vi';
  const r = inAppView(zalo, 5, 'https://hp.test/play?a=1#x');
  assert.equal(r.app, 'zalo');
  assert.equal(r.platform, 'android');
  assert.equal(r.intent, 'intent://hp.test/play?a=1#x#Intent;scheme=https;package=com.android.chrome;end');
  assert.equal(inAppView(zalo, 5, 'http://hp.test/').intent, null, 'chỉ https mới có intent');
  const ios = inAppView('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Zalo iOS/23', 5, 'https://hp.test/');
  assert.deepEqual([ios.app, ios.platform, ios.intent], ['zalo', 'ios', null]);
  assert.equal(inAppView('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) FB_IAB/MESSENGER', 5, 'https://x/').app, 'messenger');
  assert.equal(inAppView('Mozilla/5.0 (Linux; Android 13) FBAN/FB4A', 5, 'https://x/').app, 'facebook');
  assert.equal(inAppView('Mozilla/5.0 (Linux; Android 13) musical_ly', 5, 'https://x/').app, 'tiktok');
  assert.equal(inAppView('Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile Safari/537.36 wv', 5, 'https://x/'), null,
    'WebView không rõ app → không đoán');
  assert.equal(inAppView('', 0, 'https://x/'), null);
  assert.equal(inAppView(null, 0, 'https://x/'), null);
  // iPadOS báo Macintosh + chạm > 1
  assert.equal(inAppView('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Instagram', 5, 'https://x/').platform, 'ios');
});

test('isIosSafari: iOS Safari không cài như app; Chrome iOS / đã cài → false', () => {
  assert.equal(isIosSafari('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Version/17.0 Mobile/15E148 Safari/604.1', 5, false), true);
  assert.equal(isIosSafari('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) CriOS/120', 5, false), false);
  assert.equal(isIosSafari('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604.1', 5, true), false, 'đã cài như app');
  assert.equal(isIosSafari('Mozilla/5.0 (Linux; Android 13) Chrome/120', 5, false), false);
});

// ======================= 2. session.js: route mới =======================
let fetchCalls = [];
function installFetch(handler) {
  const calls = [];
  fetchCalls = calls;
  globalThis.fetch = async (url, init) => {
    const path = String(url).replace(ORIGIN, '');
    const headers = (init && init.headers) || {};
    const body = init && init.body ? JSON.parse(init.body) : null;
    const c = { path, method: (init && init.method) || 'GET', headers, body };
    calls.push(c);
    const out = handler(path, body, c);
    // SESS1: fabricated successful refreshes must rotate, including a second API retry.
    if (path === '/v1/auth/refresh' && out.status === 200 && out.body?.refreshToken === body?.refreshToken) out.body.refreshToken += '-next';
    return {
      ok: out.status >= 200 && out.status < 300,
      status: out.status,
      headers: { get: () => null },
      async json() { return out.body || {}; },
    };
  };
  return calls;
}
const account = { id: 'acc-1', kind: 'guest', nickname: 'be-na', discriminator: '0001', displayName: 'Bé Na', ageBand: '16-17' };
const sessionBody = (rt, at) => ({ accessToken: at, accessExpiresIn: 900, refreshToken: rt, account });
const putStore = (rt) => mem.set(STORE, JSON.stringify({ [ORIGIN]: { refreshToken: rt, account: JSON.parse(JSON.stringify(account)) } }));
const getStore = () => JSON.parse(mem.get(STORE) || '{}')[ORIGIN] || null;
const mk = () => createSession({ http: ORIGIN, origin: ORIGIN });

test('authOptions: GET công khai, KHÔNG làm mới access, trả {google}', async () => {
  mem.clear();
  const calls = installFetch((path) => path === '/v1/auth/options' ? { status: 200, body: { google: 'client-abc' } } : { status: 404, body: { error: 'not_found' } });
  const s = mk();
  const r = await s.authOptions();
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.google, 'client-abc');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, 'GET');
  assert.equal('authorization' in calls[0].headers, false, 'options không gửi token');
  assert.equal(calls[0].body, null, 'GET không có thân');
  // máy chủ tắt Google
  installFetch(() => ({ status: 200, body: { google: null } }));
  const r2 = await mk().authOptions();
  assert.equal(r2.ok, true);
  assert.equal(r2.google, null);
});

test('authOptions: mất mạng → {ok:false, error:"network"}, không ném', async () => {
  installFetch(() => { throw new Error('offline'); });
  const r = await mk().authOptions();
  assert.equal(r.ok, false);
  assert.equal(r.error, 'network');
});

test('googleLink: refresh rồi POST /v1/auth/google/link {accessToken, idToken}; 401 → làm mới MỘT lần', async () => {
  mem.clear(); putStore('rt0');
  let refreshes = 0, linkCalls = 0;
  const calls = installFetch((path, body) => {
    if (path === '/v1/auth/refresh') { refreshes++; return { status: 200, body: sessionBody('rt' + refreshes, 'at' + refreshes) }; }
    if (path === '/v1/auth/google/link') {
      linkCalls++;
      if (body.accessToken === 'at1') return { status: 401, body: { error: 'unauthorized' } };
      return { status: 200, body: { linked: true } };
    }
    return { status: 404, body: { error: 'not_found' } };
  });
  const s = mk();
  const r = await s.googleLink('OLD');
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.linked, true);
  assert.equal(linkCalls, 2, 'thử lại đúng một lần sau 401');
  assert.equal(refreshes, 2, 'làm mới access một lần nữa');
  const link = calls.filter((c) => c.path === '/v1/auth/google/link');
  assert.equal(link[0].body.accessToken, 'at1');
  assert.equal(link[0].body.idToken, 'OLD');
  assert.equal(link[1].body.accessToken, 'at2');
  assert.equal('authorization' in link[1].headers, false, '/v1/auth/* nhận accessToken trong BODY');
});

test('googleLink: 409 google_conflict / google_already_linked giữ nguyên mã lỗi', async () => {
  mem.clear(); putStore('rt0');
  installFetch((path) => {
    if (path === '/v1/auth/refresh') return { status: 200, body: sessionBody('rt1', 'at1') };
    if (path === '/v1/auth/google/link') return { status: 409, body: { error: 'google_conflict' } };
    return { status: 404, body: {} };
  });
  const r = await mk().googleLink('IDT');
  assert.equal(r.ok, false);
  assert.equal(r.error, 'google_conflict');
  assert.equal(r.status, 409);
  installFetch((path) => {
    if (path === '/v1/auth/refresh') return { status: 200, body: sessionBody('rt1', 'at1') };
    if (path === '/v1/auth/google/link') return { status: 409, body: { error: 'google_already_linked' } };
    return { status: 404, body: {} };
  });
  const r2 = await mk().googleLink('IDT');
  assert.equal(r2.error, 'google_already_linked');
});

test('googleLogin: POST {idToken, deviceId}, KHÔNG cần tài khoản cũ, lưu token y như recover', async () => {
  mem.clear();
  const calls = installFetch((path) => path === '/v1/auth/google/login'
    ? { status: 200, body: sessionBody('rt-login', 'at-login') }
    : { status: 404, body: { error: 'not_found' } });
  const s = mk();
  assert.equal(s.hasAccount, false);
  const r = await s.googleLogin('IDT');
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.account.id, 'acc-1');
  assert.equal(calls.length, 1, 'không refresh trước khi đăng nhập');
  assert.equal(calls[0].body.idToken, 'IDT');
  assert.match(calls[0].body.deviceId, /^[A-Za-z0-9_-]{8,64}$/);
  assert.equal(getStore().refreshToken, 'rt-login', 'lưu refresh token như /v1/auth/recover');
  assert.equal(s.hasAccount, true);
  assert.equal(s.account.displayName, 'Bé Na');
  assert.ok(s.hasAccess, 'access token dùng được ngay');
  // 404 google_not_linked không tạo tài khoản
  installFetch(() => ({ status: 404, body: { error: 'google_not_linked' } }));
  mem.clear();
  const r2 = await mk().googleLogin('IDT');
  assert.equal(r2.ok, false);
  assert.equal(r2.error, 'google_not_linked');
  assert.equal(getStore(), null);
});

test('googleUnlink + rotateRecovery: POST {accessToken} → {linked:false} / {recoveryCode}', async () => {
  mem.clear(); putStore('rt0');
  const calls = installFetch((path) => {
    if (path === '/v1/auth/refresh') return { status: 200, body: sessionBody('rt1', 'at1') };
    if (path === '/v1/auth/google/unlink') return { status: 200, body: { linked: false } };
    if (path === '/v1/auth/recovery/rotate') return { status: 200, body: { recoveryCode: 'ABCDEFGHIJKL' } };
    return { status: 404, body: {} };
  });
  const s = mk();
  const u = await s.googleUnlink();
  assert.equal(u.ok, true);
  assert.equal(u.linked, false);
  assert.equal(calls.find((c) => c.path === '/v1/auth/google/unlink').body.accessToken, 'at1');
  const r = await s.rotateRecovery();
  assert.equal(r.ok, true);
  assert.equal(r.recoveryCode, 'ABCDEFGHIJKL');
  assert.equal(calls.find((c) => c.path === '/v1/auth/recovery/rotate').body.accessToken, 'at1');
});

test('importBadges + badges: Bearer cho /v1/account/*, body {progress}, 401 → làm mới MỘT lần', async () => {
  mem.clear(); putStore('rt0');
  let imp = 0;
  const calls = installFetch((path, body, c) => {
    if (path === '/v1/auth/refresh') return { status: 200, body: sessionBody('rt1', 'at1') };
    if (path === '/v1/account/badges/import') {
      imp++;
      if (imp === 1) return { status: 401, body: { error: 'unauthorized' } };
      return { status: 200, body: { badges: ['hoa_5', 'an_ngon'], imported: true } };
    }
    if (path === '/v1/account/badges') return { status: 200, body: { badges: [{ id: 'hoa_5', at: '2026-10-01T00:00:00.000Z' }], importedAt: '2026-10-01T00:00:00.000Z' } };
    return { status: 404, body: {} };
  });
  const s = mk();
  const progress = { flowerIdx: [0, 1, 2, 3, 4], food: true };
  const r = await s.importBadges(progress);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(r.badges, ['hoa_5', 'an_ngon']);
  assert.equal(r.imported, true);
  const imps = calls.filter((c) => c.path === '/v1/account/badges/import');
  assert.equal(imps.length, 2);
  assert.equal(imps[1].headers.authorization, 'Bearer at1', 'Bearer, không nhét accessToken vào body');
  assert.equal('accessToken' in imps[1].body, false);
  assert.deepEqual(imps[1].body.progress, progress);
  const b = await s.badges();
  assert.equal(b.ok, true);
  assert.deepEqual(b.badges, [{ id: 'hoa_5', at: '2026-10-01T00:00:00.000Z' }]);
  assert.equal(b.importedAt, '2026-10-01T00:00:00.000Z');
  const g = calls.filter((c) => c.path === '/v1/account/badges').pop();
  assert.equal(g.method, 'GET');
  assert.equal(g.headers.authorization, 'Bearer at1');
});

test('importBadges: 409 badges_done / 403 giữ nguyên mã lỗi', async () => {
  mem.clear(); putStore('rt0');
  installFetch((path) => {
    if (path === '/v1/auth/refresh') return { status: 200, body: sessionBody('rt1', 'at1') };
    if (path === '/v1/account/badges/import') return { status: 409, body: { error: 'badges_done' } };
    return { status: 404, body: {} };
  });
  const r = await mk().importBadges({});
  assert.equal(r.ok, false);
  assert.equal(r.error, 'badges_done');
  installFetch((path) => {
    if (path === '/v1/auth/refresh') return { status: 200, body: sessionBody('rt1', 'at1') };
    if (path === '/v1/account/badges/import') return { status: 403, body: { error: 'forbidden' } };
    return { status: 404, body: {} };
  });
  const r2 = await mk().importBadges({});
  assert.equal(r2.error, 'forbidden');
});

// ======================= 3. Giao diện account.js =======================
const doc = makeDocument();
doc.head = new El('head');
doc.body.appendChild(doc.head);
doc.visibilityState = 'visible';
globalThis.document = doc;
globalThis.window = globalThis;
function add(parent, tag, id, cls) { const e = new El(tag); if (id) e.id = id; if (cls) e.className = cls; parent.appendChild(e); return e; }
const titleScreen = doc.getElementById('titleScreen');
const inner = add(titleScreen, 'div', null, 'title-inner');
const mpPanel = add(inner, 'div', 'mpPanel');
add(mpPanel, 'input', 'mpNick'); add(mpPanel, 'input', 'mpInvite');
const recLink = add(mpPanel, 'button', 'mpRecLink'); recLink.type = 'button';
add(mpPanel, 'div', 'mpRecBox');
add(mpPanel, 'div', 'mpWho', 'hidden'); add(mpPanel, 'div', 'mpForm');
add(doc.body, 'button', 'startBtn');
const chatForm = add(doc.getElementById('hud'), 'form', 'chatForm');
const peopleBtn = add(chatForm, 'button', 'chatPeopleBtn');
const chatInput = add(chatForm, 'input', 'chatInput');

const toasts = [];
const net = { cfg: { http: ORIGIN, origin: ORIGIN }, mode: 'online', conn: 'live' };
const ctx = { net, ui: { toast: (m) => toasts.push(String(m)) } };

let gsiCb = null, renderHosts = [];
function fakeGoogle() {
  return { accounts: { id: {
    initialize(o) { gsiCb = o.callback; },
    renderButton(host) { renderHosts.push(host); },
    prompt() { },
  } } };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const turn = () => new Promise((r) => setTimeout(r, 0));

test('account.js: early() KHÔNG nạp GIS, chỉ hiện nút Google ở màn tiêu đề; bấm → đồng ý mới nạp ĐÚNG MỘT LẦN', async () => {
  mem.clear();
  mem.set(STORE, JSON.stringify({ [ORIGIN]: { refreshToken: 'rt0', account: JSON.parse(JSON.stringify(account)) } }));
  mem.set('hp3d.progress.v1', JSON.stringify({ flowerIdx: [0, 1, 2, 3, 4], food: true }));
  const calls = installFetch((path) => {
    if (path === '/v1/auth/options') return { status: 200, body: { google: 'client-abc' } };
    if (path === '/v1/auth/refresh') return { status: 200, body: sessionBody('rt1', 'at1') };
    if (path === '/v1/account/badges/import') return { status: 200, body: { badges: ['hoa_5', 'an_ngon'], imported: true } };
    if (path === '/v1/account/badges') return { status: 200, body: { badges: [{ id: 'hoa_5', at: '2026-10-01T00:00:00.000Z' }], importedAt: null } };
    if (path === '/v1/auth/recovery/rotate') return { status: 200, body: { recoveryCode: 'ABCDEFGHIJKL' } };
    if (path === '/v1/auth/google/login') return { status: 200, body: sessionBody('rt-login', 'at-login') };
    if (path === '/v1/auth/google/link') return { status: 200, body: { linked: true } };
    if (path === '/v1/auth/google/unlink') return { status: 200, body: { linked: false } };
    return { status: 404, body: { error: 'not_found' } };
  });
  const accountUi = await import('../../js/ui/account.js');
  accountUi.early(ctx);
  await sleep(30);
  assert.equal(doc.head.children.length, 0, 'GIS KHÔNG được nạp lúc khởi động');
  const gBtn = doc.getElementById('acctGidTitle');
  assert.ok(gBtn, 'thiếu nút "Đăng nhập bằng Google" ở màn tiêu đề');
  assert.equal(gBtn.textContent, t('acctGoogleLogin'));
  assert.equal(gBtn.type, 'button');
  assert.ok(mpPanel.children.indexOf(gBtn) > mpPanel.children.indexOf(recLink), 'nút Google nằm cạnh "Có mã khôi phục?"');

  gBtn.click();                                    // → hộp đồng ý (chưa nạp GIS)
  await turn();
  assert.equal(doc.head.children.length, 0, 'chưa đồng ý thì CHƯA nạp GIS');
  const notice = doc.getElementById('acctNotice');
  assert.ok(notice, 'thiếu hộp acctGoogleNotice');
  assert.ok(notice.textContent.includes(t('acctGoogleNotice')), 'hộp phải nêu acctGoogleNotice');
  const yes = notice.querySelectorAll('.acct-btn')[0];
  assert.ok(yes, 'thiếu nút đồng ý');
  yes.click();
  await sleep(20);
  const scripts = doc.head.children.filter((e) => e.tagName === 'SCRIPT');
  assert.equal(scripts.length, 1, 'nạp GIS đúng một lần sau khi đồng ý');
  assert.equal(scripts[0].src, 'https://accounts.google.com/gsi/client');
  assert.equal(scripts[0].async, true);

  // lần bấm thứ hai (đồng ý lại) KHÔNG chèn script thứ hai
  gBtn.click(); await turn();
  doc.getElementById('acctNotice').querySelectorAll('.acct-btn')[0].click();
  await sleep(20);
  assert.equal(doc.head.children.filter((e) => e.tagName === 'SCRIPT').length, 1, 'GIS chỉ được chèn MỘT lần');

  // giả lập Google trả credential → googleLogin (lưu token y như recover)
  globalThis.google = fakeGoogle();
  scripts[0].onload();
  await sleep(20);
  assert.ok(gsiCb, 'phải initialize accounts.id với callback');
  gsiCb({ credential: 'IDT-token' });
  await sleep(30);
  const login = calls.find((c) => c.path === '/v1/auth/google/login');
  assert.ok(login, 'phải gọi /v1/auth/google/login');
  assert.equal(login.body.idToken, 'IDT-token');
  assert.equal(mem.get('hp3d.gl.acc-1'), '1', 'nhớ trạng thái đã liên kết trên máy này');
  assert.ok(toasts.some((x) => x.includes('Bé Na')), 'phải báo đã lấy lại tài khoản: ' + JSON.stringify(toasts));

  // init: nút 👤 cạnh 👥 trong ô chat (≥ 48 px do CSS) + nhập huy hiệu một lần
  accountUi.init(ctx);
  const accBtn = doc.getElementById('accountBtn');
  assert.ok(accBtn, 'thiếu nút 👤 trong #chatForm');
  assert.equal(accBtn.type, 'button');
  assert.equal(chatForm.children.indexOf(accBtn), chatForm.children.indexOf(peopleBtn) + 1, '👤 phải nằm NGAY SAU 👥');
  await sleep(1200);                                // tick 1 s: nhập huy hiệu (phiên live) + bộ đếm
  const imp = calls.filter((c) => c.path === '/v1/account/badges/import');
  assert.equal(imp.length, 1, 'nhập huy hiệu đúng MỘT lần');
  assert.match(imp[0].headers.authorization, /^Bearer \S+$/, 'dùng Authorization: Bearer cho /v1/account/*');
  assert.deepEqual(imp[0].body.progress, { flowerIdx: [0, 1, 2, 3, 4], food: true });
  assert.equal(mem.get('hp3d.badgesTried.acc-1'), '1');
  assert.ok(mem.get('hp3d.progress.v1'), 'KHÔNG được xoá hp3d.progress.v1');
  assert.ok(toasts.some((x) => x === tf('acctBadgesImported', { N: 2 })), 'thiếu toast acctBadgesImported {N}: ' + JSON.stringify(toasts));
});

test('account.js: bảng Tài khoản — gỡ/liên kết Google, mã khôi phục một lần, huy hiệu', async () => {
  doc.getElementById('accountBtn').click();
  await sleep(30);
  const panel = doc.getElementById('acctPanel');
  assert.ok(panel, 'bấm 👤 phải mở bảng Tài khoản');
  assert.ok(panel.textContent.includes(t('acctTitle')));
  assert.ok(panel.textContent.includes('Bé Na'));
  assert.ok(panel.textContent.includes(t('acctGoogleLinked')), 'đã liên kết (nhớ trên máy) → hiện trạng thái');
  const unlink = panel.querySelectorAll('.acct-btn').find((b) => b.textContent === t('acctGoogleUnlink'));
  assert.ok(unlink, 'thiếu nút Gỡ liên kết');
  unlink.click();
  await sleep(30);
  assert.equal(mem.get('hp3d.gl.acc-1'), undefined, 'gỡ xong phải quên trạng thái trên máy');
  await sleep(30);
  const panel2 = doc.getElementById('acctPanel');
  const linkBtn = panel2.querySelectorAll('.acct-btn').find((b) => b.textContent === t('acctGoogleLink'));
  assert.ok(linkBtn, 'sau khi gỡ phải có nút Liên kết Google');
  // liên kết: hộp đồng ý → GIS đã nạp sẵn (một lần) → credential → googleLink
  linkBtn.click(); await turn();
  doc.getElementById('acctNotice').querySelectorAll('.acct-btn')[0].click();
  await sleep(20);
  assert.ok(gsiCb, 'initialize lại cho luồng liên kết');
  gsiCb({ credential: 'IDT-link' });
  await sleep(30);
  const link = fetchCalls.find((c) => c.path === '/v1/auth/google/link');
  assert.ok(link, 'phải gọi /v1/auth/google/link');
  assert.equal(link.body.idToken, 'IDT-link');
  assert.ok(typeof link.body.accessToken === 'string' && link.body.accessToken.length > 0,
    'route /v1/auth/* nhận accessToken trong BODY');
  assert.equal(mem.get('hp3d.gl.acc-1'), '1', 'liên kết xong phải nhớ trạng thái');

  // mã khôi phục: tạo mới có xác nhận acctRecoveryNewWarn, hiện MỘT lần, "Tôi đã lưu mã" ghi mốc
  const panel3 = doc.getElementById('acctPanel');
  assert.ok(panel3, 'bảng mở lại sau khi liên kết');
  const makeNew = panel3.querySelectorAll('.acct-btn').find((b) => b.textContent === t('acctRecoveryNew'));
  assert.ok(makeNew, 'thiếu nút Tạo mã mới');
  makeNew.click(); await turn();
  assert.ok(panel3.textContent.includes(t('acctRecoveryNewWarn')), 'phải cảnh báo mã cũ hết hiệu lực');
  const confirm = panel3.querySelectorAll('.acct-btn').filter((b) => b.textContent === t('acctRecoveryNew')).pop();
  confirm.click(); await sleep(30);
  const code = panel3.querySelector('.acct-code');
  assert.ok(code, 'phải hiện mã khôi phục MỘT lần');
  assert.equal(code.textContent, 'ABCD-EFGH-IJKL', 'mã hiển thị nhóm 4-4-4');
  const saved = panel3.querySelectorAll('.acct-btn').find((b) => b.textContent === t('acctRecoverySaved'));
  assert.ok(saved, 'thiếu nút Tôi đã lưu mã');
  saved.click();
  assert.equal(mem.get('hp3d.recoverySaved.acc-1'), '1');

  // huy hiệu: GET /v1/account/badges
  assert.ok(panel3.textContent.includes(t('acctBadges')));
  assert.ok(panel3.textContent.includes('Người nhặt hoa phượng'), 'phải hiện tên huy hiệu: ' + panel3.textContent);
});

test('account.js: nhắc 20 phút — đủ 1200 s thì hiện, "Để sau" hoãn 3 ngày', async () => {
  mem.delete('hp3d.recoverySaved.acc-1');           // chưa bấm "Tôi đã lưu mã"
  mem.delete('hp3d.gl.acc-1');                  // chưa liên kết Google
  mem.set('hp3d.nag.acc-1', JSON.stringify({ s: 1199, shown: 0, until: 0 }));
  await sleep(1200);                                // tick kế tiếp: s = 1200 → hiện thẻ
  const nag = doc.getElementById('acctNag');
  assert.ok(nag, 'đủ 20 phút phải hiện thẻ nhắc');
  assert.ok(nag.textContent.includes(t('nagTitle')) && nag.textContent.includes(t('nagBody')));
  const later = nag.querySelectorAll('.acct-btn').find((b) => b.textContent === t('nagLater'));
  assert.ok(later, 'thiếu nút Để sau');
  const before = Date.now();
  later.click();
  const st = JSON.parse(mem.get('hp3d.nag.acc-1'));
  assert.ok(st.until >= before + NAG_LATER_MS - 1000, '"Để sau" phải hoãn 3 ngày');
  assert.ok(st.shown >= 1, 'phải đếm số lần đã nhắc');
  assert.equal(doc.getElementById('acctNag'), null, 'bấm Để sau phải đóng thẻ');
});

test('tệp: account.js chỉ nạp động, accountmath thuần, index.html có css/account.css, nút 👤 ≥ 48 px', () => {
  const dot2 = read('../../js/dot2.js');
  assert.ok(dot2.includes("import('./ui/account.js')"), 'js/dot2.js phải import ĐỘNG ui/account.js');
  assert.equal(/^\s*import .*ui\/account\.js/m.test(dot2), false, 'không được import TĨNH ui/account.js');
  const src = read('../../js/ui/account.js');
  assert.equal(/from '[^']*net\/net\.js'/.test(src), false, 'account.js không được kéo js/net/net.js');
  assert.ok(src.includes('https://accounts.google.com/gsi/client'), 'phải dùng đúng thư viện GIS');
  const mathSrc = read('../../js/ui/accountmath.js');
  assert.equal(/from '[^']*net\//.test(mathSrc), false, 'accountmath.js không được import js/net');
  assert.equal(/document|localStorage|fetch\(/.test(mathSrc.split('\n').slice(3).join('\n')), false, 'accountmath.js phải THUẦN (không DOM/mạng)');
  const html = read('../../index.html');
  assert.match(html, /<link[^>]+href="css\/account\.css"/, 'index.html thiếu link css/account.css');
  const css = read('../../css/account.css');
  const m = /#chatForm > #accountBtn\s*\{([^}]*)\}/.exec(css);
  assert.ok(m, 'css/account.css thiếu luật #accountBtn');
  assert.match(m[1], /min-width:\s*48px/);
  assert.match(m[1], /min-height:\s*48px/);
});
