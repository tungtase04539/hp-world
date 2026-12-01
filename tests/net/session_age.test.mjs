// tests/net/session_age.test.mjs — Đợt 0 D0-8: API client của khai tuổi.
//   node --test --test-concurrency=1 tests/net/session_age.test.mjs
// Kiểm: session.guest(nick, invite, ageBand) gửi ĐÚNG nhóm tuổi trong body (không gửi ngày/năm sinh);
// session.setAgeBand(band) → POST /v1/account/age {accessToken, ageBand} → {ok, account} và LƯU account mới vào kho;
// lỗi máy chủ (age_change_denied / age_blocked / 401) trả nguyên mã để net.js hiển thị; chuỗi i18n D0-8/D0-9 có đủ
// ở cả vi lẫn en (D0-9 dùng chung từ điển).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSession } from '../../js/net/session.js';
import { t, tf, setLang } from '../../js/i18n.js';

const ORIGIN = 'https://hp.test';
const STORE = 'hp3d.mp.v1';

// i18n.setLang chạm DOM (documentElement.lang + [data-i18n]); test này chạy không cần register.mjs.
// (Chạy kèm --import ./tests/net/register.mjs thì document giả đã có nhưng có thể thiếu documentElement — bổ sung từng phần.)
if (!globalThis.document) globalThis.document = {};
if (!globalThis.document.documentElement) globalThis.document.documentElement = {};
if (typeof globalThis.document.querySelectorAll !== 'function') globalThis.document.querySelectorAll = () => [];

// ---- localStorage giả (đủ API session.js dùng) ----
const mem = new Map();
const storage = {
  getItem(k) { return mem.has(String(k)) ? mem.get(String(k)) : null; },
  setItem(k, v) { mem.set(String(k), String(v)); },
  removeItem(k) { mem.delete(String(k)); },
  clear() { mem.clear(); },
  key(i) { return [...mem.keys()][i] ?? null; },
  get length() { return mem.size; },
};
try {
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
} catch (e) {
  globalThis.localStorage = storage;
}

function account(ageBand) {
  return { id: 'acc-1', kind: 'guest', nickname: 'be-na', discriminator: '0001', displayName: 'Bé Na', ageBand };
}

// fetch giả: ghi lại {path, body} của mọi lần gọi; handler(path, body) → {status, body}
function installFetch(handler) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const path = String(url).replace(ORIGIN, '');
    const body = init && init.body ? JSON.parse(init.body) : null;
    calls.push({ path, body });
    const out = handler(path, body);
    return {
      ok: out.status >= 200 && out.status < 300,
      status: out.status,
      headers: { get: () => null },
      async json() { return out.body || {}; },
    };
  };
  return calls;
}

const stored = () => JSON.parse(mem.get(STORE) || '{}')[ORIGIN] || null;

test('guest gửi ageBand trong body, không gửi ngày/năm sinh, và lưu account mang ageBand', async () => {
  mem.clear();
  const calls = installFetch((path) => (path === '/v1/auth/guest'
    ? { status: 200, body: { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', recoveryCode: 'ABC123', account: account('14-15') } }
    : { status: 404, body: { error: 'not_found' } }));
  const s = createSession({ http: ORIGIN, origin: ORIGIN });
  const r = await s.guest('Bé Na', 'INV-01', '14-15');
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].path, '/v1/auth/guest');
  assert.equal(calls[0].body.nickname, 'Bé Na');
  assert.equal(calls[0].body.inviteCode, 'INV-01');
  assert.equal(calls[0].body.ageBand, '14-15', 'body phải mang đúng nhóm tuổi người chơi chọn');
  for (const k of ['birthYear', 'birthDate', 'birthday', 'age']) assert.equal(k in calls[0].body, false, `không được gửi ${k}`);
  assert.equal(s.account.ageBand, '14-15');
  assert.equal(s.hasAccount, true);
});

test('guest không có ageBand thì bỏ hẳn trường (máy chủ trả age_band_required)', async () => {
  mem.clear();
  const calls = installFetch(() => ({ status: 400, body: { error: 'age_band_required' } }));
  const s = createSession({ http: ORIGIN, origin: ORIGIN });
  const r = await s.guest('Bé Na', '');
  assert.equal(r.ok, false);
  assert.equal(r.error, 'age_band_required');
  assert.equal('ageBand' in calls[0].body, false);
});

test('setAgeBand: refresh trước, POST /v1/account/age {accessToken, ageBand}, lưu account mới vào kho', async () => {
  mem.clear();
  mem.set(STORE, JSON.stringify({ [ORIGIN]: { refreshToken: 'rt0', account: account(null) } }));
  const calls = installFetch((path, body) => {
    if (path === '/v1/auth/refresh') return { status: 200, body: { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: account(null) } };
    if (path === '/v1/account/age') {
      assert.equal(body.ageBand, '18+');
      return { status: 200, body: { account: account('18+') } };
    }
    return { status: 404, body: { error: 'not_found' } };
  });
  const s = createSession({ http: ORIGIN, origin: ORIGIN });
  const r = await s.setAgeBand('18+');
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.account.ageBand, '18+');
  assert.equal(s.account.ageBand, '18+', 'session.account phải mang nhóm mới ngay');
  const ageCall = calls.find((c) => c.path === '/v1/account/age');
  assert.ok(ageCall, 'phải gọi POST /v1/account/age');
  assert.equal(ageCall.body.accessToken, 'at1', 'gửi access token vừa làm mới');
  assert.equal(ageCall.body.ageBand, '18+');
  const st = stored();
  assert.equal(st.account.ageBand, '18+', 'kho trên máy phải nhận account mới');
  assert.equal(st.refreshToken, 'rt1', 'giữ refresh token đã xoay vòng');
});

test('setAgeBand: u12 bị 403 age_blocked — trả lỗi nguyên vẹn (máy chủ vẫn là nơi lưu)', async () => {
  mem.clear();
  mem.set(STORE, JSON.stringify({ [ORIGIN]: { refreshToken: 'rt0', account: account(null) } }));
  installFetch((path) => {
    if (path === '/v1/auth/refresh') return { status: 200, body: { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: account(null) } };
    if (path === '/v1/account/age') return { status: 403, body: { error: 'age_blocked' } };
    return { status: 404, body: { error: 'not_found' } };
  });
  const s = createSession({ http: ORIGIN, origin: ORIGIN });
  const r = await s.setAgeBand('u12');
  assert.equal(r.ok, false);
  assert.equal(r.error, 'age_blocked');
  assert.equal(r.status, 403);
});

test('setAgeBand: nâng nhóm khi đã khai → 403 age_change_denied, account trên máy không đổi', async () => {
  mem.clear();
  mem.set(STORE, JSON.stringify({ [ORIGIN]: { refreshToken: 'rt0', account: account('12-13') } }));
  installFetch((path) => {
    if (path === '/v1/auth/refresh') return { status: 200, body: { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: account('12-13') } };
    if (path === '/v1/account/age') return { status: 403, body: { error: 'age_change_denied' } };
    return { status: 404, body: { error: 'not_found' } };
  });
  const s = createSession({ http: ORIGIN, origin: ORIGIN });
  const r = await s.setAgeBand('18+');
  assert.equal(r.ok, false);
  assert.equal(r.error, 'age_change_denied');
  assert.equal(s.account.ageBand, '12-13');
});

test('setAgeBand: access hết hạn sớm (401) → làm mới một lần rồi thử lại', async () => {
  mem.clear();
  mem.set(STORE, JSON.stringify({ [ORIGIN]: { refreshToken: 'rt0', account: account(null) } }));
  let ageCalls = 0, refreshes = 0;
  installFetch((path, body) => {
    if (path === '/v1/auth/refresh') {
      refreshes++;
      return { status: 200, body: { accessToken: refreshes === 1 ? 'at-old' : 'at-new', accessExpiresIn: 900, refreshToken: 'rt' + refreshes, account: account(null) } };
    }
    if (path === '/v1/account/age') {
      ageCalls++;
      if (body.accessToken === 'at-old') return { status: 401, body: { error: 'unauthorized' } };
      assert.equal(body.accessToken, 'at-new');
      return { status: 200, body: { account: account('16-17') } };
    }
    return { status: 404, body: { error: 'not_found' } };
  });
  const s = createSession({ http: ORIGIN, origin: ORIGIN });
  const r = await s.setAgeBand('16-17');
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(ageCalls, 2, 'thử lại đúng một lần với token mới');
  assert.equal(r.account.ageBand, '16-17');
});

test('setAgeBand: tab khác xoay vòng token trong lúc gửi → giữ token MỚI của kho', async () => {
  mem.clear();
  mem.set(STORE, JSON.stringify({ [ORIGIN]: { refreshToken: 'rt0', account: account(null) } }));
  installFetch((path) => {
    if (path === '/v1/auth/refresh') return { status: 200, body: { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: account(null) } };
    if (path === '/v1/account/age') {
      // "tab khác" xoay vòng rt1 → rt2 và ghi kho đúng lúc POST của ta đang bay
      mem.set(STORE, JSON.stringify({ [ORIGIN]: { refreshToken: 'rt2', account: account(null) } }));
      return { status: 200, body: { account: account('16-17') } };
    }
    return { status: 404, body: { error: 'not_found' } };
  });
  const s = createSession({ http: ORIGIN, origin: ORIGIN });
  const r = await s.setAgeBand('16-17');
  assert.equal(r.ok, true, JSON.stringify(r));
  const st = stored();
  assert.equal(st.refreshToken, 'rt2', 'không được ghi đè token mới hơn bằng token cũ trong RAM');
  assert.equal(st.account.ageBand, '16-17');
  assert.equal(s.account.ageBand, '16-17');
});

// ---- chuỗi cho người chơi: có ĐỦ ở cả vi và en, giữ {M}/{R} ----
const D08_KEYS = ['ageTitle', 'ageNote', 'ageOpt_u12', 'ageOpt_12_13', 'ageOpt_14_15', 'ageOpt_16_17', 'ageOpt_18',
  'ageBlocked', 'mpErr_age_blocked', 'mpErr_age_band_required', 'mpErr_playtime_over', 'mpErr_nick_personal',
  'mpKick_8', 'ptReminder', 'ptReminderMinor', 'ptWarn', 'ptOver', 'ptSoloLocked', 'ptOk', 'chatRej_9', 'chatRej_10'];
const D09_KEYS = ['chatPresetTitle', 'chatGroup_1', 'chatGroup_2', 'chatGroup_3', 'chatGroup_4', 'chatGroup_5',
  'chatGroup_6', 'chatGroup_7', 'chatMode_1', 'chatMode_2', 'chatMode_3', 'chatMode_4', 'chatMode_5', 'chatMode_6'];

test('i18n: đủ chuỗi D0-8 + D0-9 ở vi và en', () => {
  for (const lng of ['vi', 'en']) {
    setLang(lng);
    for (const k of [...D08_KEYS, ...D09_KEYS]) assert.notEqual(t(k), k, `${lng} thiếu khoá ${k}`);
    assert.match(t('ptReminder'), /\{M\}/, `${lng}: ptReminder phải có {M}`);
    assert.match(t('ptReminderMinor'), /\{M\}/);
    assert.match(t('ptReminderMinor'), /\{R\}/);
    assert.match(t('ptWarn'), /\{R\}/);
    assert.match(t('chatMode_3'), /\{M\}/);
  }
  setLang('vi');
  assert.equal(t('ageTitle'), 'Bạn bao nhiêu tuổi?');
  assert.equal(t('ageOpt_u12'), 'Dưới 12 tuổi');
  assert.equal(t('ageOpt_18'), 'Từ 18 tuổi trở lên');
  assert.match(tf('ptReminderMinor', { M: 30, R: 30 }), /30 phút hôm nay, còn 30 phút/);
  assert.equal(t('mpErr_age_blocked'), t('ageBlocked'), 'mpErr_age_blocked phải bằng ageBlocked (D0-8)');
});
