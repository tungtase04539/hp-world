// tests/net/delete_request.test.mjs — Đợt 0 D0-15C: yêu cầu xoá tài khoản phía CLIENT.
//   node --test --test-concurrency=1 tests/net/delete_request.test.mjs
// Kiểm: session.requestDeletion() gửi ĐÚNG {accessToken} tới /v1/account/delete-request (không email/điện thoại/lý do),
// 401 → làm mới access MỘT lần rồi thử lại; already true/false đi qua nguyên vẹn; lỗi trả đối tượng chuẩn của post()
// (không ném); yêu cầu KHÔNG đăng xuất (kho tài khoản trên máy còn nguyên); ánh xạ lỗi → khoá chữ; mốc {AT} theo
// giờ máy; đủ khoá i18n vi (có dấu) + en.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSession, deletionErrorKey, formatRequestedAt, deletionGone, readDeletionMarker, clearDeletionMarker, DEL_REQUESTED_KEY } from '../../js/net/session.js';
import { t, tf, setLang } from '../../js/i18n.js';

const ORIGIN = 'https://hp.test';
const STORE = 'hp3d.mp.v1';

// i18n.setLang chạm DOM nhẹ (documentElement.lang + [data-i18n]); chạy không cần register.mjs.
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

function account() {
  return { id: 'acc-1', kind: 'guest', nickname: 'be-na', discriminator: '0001', displayName: 'Bé Na', ageBand: '14-15' };
}

// fetch giả: ghi lại {path, body}; handler(path, body) → {status, body}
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
const seed = () => mem.set(STORE, JSON.stringify({ [ORIGIN]: { refreshToken: 'rt0', account: account() } }));
const refreshOk = (n) => ({ status: 200, body: { accessToken: 'at' + n, accessExpiresIn: 900, refreshToken: 'rt' + n, account: account() } });
const REQUEST = { id: 7, status: 'pending', requestedAt: '2026-10-22T05:07:00.000Z' };

test('requestDeletion gửi ĐÚNG {accessToken} tới /v1/account/delete-request (không trường nào khác)', async () => {
  mem.clear(); seed();
  const calls = installFetch((path) => {
    if (path === '/v1/auth/refresh') return refreshOk(1);
    if (path === '/v1/account/delete-request') return { status: 200, body: { request: REQUEST, already: false } };
    return { status: 404, body: { error: 'not_found' } };
  });
  const s = createSession({ http: ORIGIN, origin: ORIGIN });
  const r = await s.requestDeletion();
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.already, false);
  assert.deepEqual(r.request, REQUEST, 'request của máy chủ phải đi qua nguyên vẹn');
  const del = calls.filter((c) => c.path === '/v1/account/delete-request');
  assert.equal(del.length, 1);
  assert.deepEqual(Object.keys(del[0].body).sort(), ['accessToken'], 'body chỉ được có accessToken');
  assert.equal(del[0].body.accessToken, 'at1');
  // Yêu cầu KHÔNG phải đăng xuất: tài khoản trên máy còn nguyên.
  assert.equal(s.hasAccount, true);
  assert.equal(stored().refreshToken, 'rt1');
});

test('already = true (đã có yêu cầu đang chờ) đi qua cùng request, không tạo gì thêm', async () => {
  mem.clear(); seed();
  installFetch((path) => {
    if (path === '/v1/auth/refresh') return refreshOk(1);
    if (path === '/v1/account/delete-request') return { status: 200, body: { request: REQUEST, already: true } };
    return { status: 404, body: { error: 'not_found' } };
  });
  const s = createSession({ http: ORIGIN, origin: ORIGIN });
  const r = await s.requestDeletion();
  assert.equal(r.ok, true);
  assert.equal(r.already, true);
  assert.equal(r.request.id, 7);
  assert.equal(r.request.requestedAt, REQUEST.requestedAt);
  assert.equal(s.hasAccount, true, 'gửi lại yêu cầu không được xoá kho trên máy');
});

test('access hết hạn sớm (401) → làm mới MỘT lần rồi thử lại với token mới (đúng hai lần gọi)', async () => {
  mem.clear(); seed();
  let refreshes = 0, dels = 0;
  installFetch((path, body) => {
    if (path === '/v1/auth/refresh') { refreshes++; return refreshOk(refreshes); }
    if (path === '/v1/account/delete-request') {
      dels++;
      if (body.accessToken === 'at1') return { status: 401, body: { error: 'unauthorized' } };
      assert.equal(body.accessToken, 'at2');
      return { status: 200, body: { request: REQUEST, already: false } };
    }
    return { status: 404, body: { error: 'not_found' } };
  });
  const s = createSession({ http: ORIGIN, origin: ORIGIN });
  const r = await s.requestDeletion();
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(dels, 2, 'thử lại đúng một lần');
  assert.equal(refreshes, 2, 'làm mới đúng một lần giữa hai lần gửi');
});

test('429 rate_limited → trả lỗi chuẩn (không ném, không thử lại)', async () => {
  mem.clear(); seed();
  let dels = 0;
  installFetch((path) => {
    if (path === '/v1/auth/refresh') return refreshOk(1);
    if (path === '/v1/account/delete-request') { dels++; return { status: 429, body: { error: 'rate_limited', retryAfterS: 120 } }; }
    return { status: 404, body: { error: 'not_found' } };
  });
  const s = createSession({ http: ORIGIN, origin: ORIGIN });
  const r = await s.requestDeletion();
  assert.equal(r.ok, false);
  assert.equal(r.error, 'rate_limited');
  assert.equal(r.status, 429);
  assert.equal(r.retryAfterS, 120);
  assert.equal(dels, 1, '429 không phải lỗi token → không thử lại');
  assert.equal(s.hasAccount, true);
});

test('mất mạng → lỗi network của post() (không ném)', async () => {
  mem.clear(); seed();
  let first = true;
  globalThis.fetch = async (url) => {
    const path = String(url).replace(ORIGIN, '');
    if (path === '/v1/auth/refresh' && first) { first = false; return { ok: true, status: 200, headers: { get: () => null }, async json() { return refreshOk(1).body; } }; }
    throw new Error('mất mạng');
  };
  const s = createSession({ http: ORIGIN, origin: ORIGIN });
  const r = await s.requestDeletion();
  assert.equal(r.ok, false);
  assert.equal(r.error, 'network');
  assert.equal(deletionErrorKey(r), 'delErr_network');
});

test('deletionErrorKey ánh xạ đúng lỗi → khoá chữ', () => {
  assert.equal(deletionErrorKey({ error: 'network' }), 'delErr_network');
  assert.equal(deletionErrorKey({ error: 'timeout' }), 'delErr_network');
  assert.equal(deletionErrorKey({ error: 'rate_limited' }), 'delErr_rate_limited');
  assert.equal(deletionErrorKey({ error: 'http_429', status: 429 }), 'delErr_rate_limited');
  assert.equal(deletionErrorKey({ error: 'unauthorized', status: 401 }), 'delErr_unauthorized');
  assert.equal(deletionErrorKey({ error: 'no_account' }), 'delErr_unauthorized');
  assert.equal(deletionErrorKey({ error: 'refresh_reused', status: 401 }), 'delErr_unauthorized');
  assert.equal(deletionErrorKey({ status: 401 }), 'delErr_unauthorized');
  assert.equal(deletionErrorKey({ error: 'http_500', status: 500 }), 'delErr');
  assert.equal(deletionErrorKey({ error: 'bad_request', status: 400 }), 'delErr');
  assert.equal(deletionErrorKey(null), 'delErr');
  assert.equal(deletionErrorKey(undefined), 'delErr');
  // C-9: tài khoản bị cấm — refresh trả 403 banned, thử lại không bao giờ thành công → nói đúng lý do.
  assert.equal(deletionErrorKey({ error: 'banned', status: 403 }), 'delErr_banned');
  assert.equal(deletionErrorKey({ error: 'banned' }), 'delErr_banned');
  assert.equal(deletionErrorKey({ status: 403 }), 'delErr_banned');
  assert.equal(deletionErrorKey({ error: 'forbidden', status: 403 }), 'delErr_banned');
});

// ---- C-6: mốc "đã gửi yêu cầu xoá" trên máy ---------------------------------------------------------------------
test('C-6: requestDeletion thành công ghi mốc hp3d.delRequested {accountId, at}', async () => {
  mem.clear(); seed();
  installFetch((path) => {
    if (path === '/v1/auth/refresh') return refreshOk(1);
    if (path === '/v1/account/delete-request') return { status: 200, body: { request: REQUEST, already: false } };
    return { status: 404, body: { error: 'not_found' } };
  });
  const s = createSession({ http: ORIGIN, origin: ORIGIN });
  const before = Date.now();
  const r = await s.requestDeletion();
  assert.equal(r.ok, true);
  const raw = JSON.parse(mem.get(DEL_REQUESTED_KEY));
  assert.deepEqual(Object.keys(raw).sort(), ['accountId', 'at'], 'mốc chỉ gồm accountId + at');
  assert.equal(raw.accountId, 'acc-1');
  assert.ok(raw.at >= before && raw.at <= Date.now());
  const m = readDeletionMarker();
  assert.deepEqual(m, raw);
});

test('C-6: deletionGone chỉ đúng với 401/unauthorized/no_account VÀ có mốc', () => {
  const marker = { accountId: 'acc-1', at: Date.now() };
  assert.equal(deletionGone({ status: 401, error: 'unauthorized' }, marker), true);
  assert.equal(deletionGone({ error: 'unauthorized' }, marker), true);
  assert.equal(deletionGone({ error: 'no_account' }, marker), true);
  assert.equal(deletionGone({ status: 401 }, marker), true);
  assert.equal(deletionGone({ status: 403, error: 'banned' }, marker), false, 'bị cấm không phải bị xoá');
  assert.equal(deletionGone({ status: 500 }, marker), false);
  assert.equal(deletionGone({ status: 401, error: 'unauthorized' }, null), false, 'không có mốc → luồng cũ');
  assert.equal(deletionGone(null, marker), false);
});

test('C-6: mốc hỏng/thiếu at → readDeletionMarker trả null (rơi về luồng "phiên hết hạn" cũ)', () => {
  mem.delete(DEL_REQUESTED_KEY);
  assert.equal(readDeletionMarker(), null);
  for (const bad of ['garbage', '{}', 'null', JSON.stringify({ accountId: 'x' }), JSON.stringify({ accountId: 'x', at: 'no' }), JSON.stringify({ accountId: 'x', at: 0 })]) {
    mem.set(DEL_REQUESTED_KEY, bad);
    assert.equal(readDeletionMarker(), null, `mốc ${bad} phải bị bỏ`);
  }
  mem.set(DEL_REQUESTED_KEY, JSON.stringify({ accountId: 'acc-1', at: 123 }));
  assert.deepEqual(readDeletionMarker(), { accountId: 'acc-1', at: 123 });
  clearDeletionMarker();
  assert.equal(mem.has(DEL_REQUESTED_KEY), false);
});

test('C-6: khôi phục tài khoản (recover) thành công xoá mốc yêu cầu xoá cũ', async () => {
  mem.clear(); seed();
  mem.set(DEL_REQUESTED_KEY, JSON.stringify({ accountId: 'acc-1', at: Date.now() }));
  installFetch((path) => {
    if (path === '/v1/auth/recover') return refreshOk(1);
    return { status: 404, body: { error: 'not_found' } };
  });
  const s = createSession({ http: ORIGIN, origin: ORIGIN });
  const r = await s.recover('CODE-123');
  assert.equal(r.ok, true);
  assert.equal(mem.has(DEL_REQUESTED_KEY), false, 'máy này đã về tài khoản cũ → mốc không còn nghĩa');
});

test('formatRequestedAt: HH:MM DD/MM/YYYY theo giờ máy, hỏng/thiếu → chuỗi rỗng', () => {
  const d = new Date(2026, 9, 22, 5, 7, 0);          // giờ ĐỊA PHƯƠNG của máy chạy test
  assert.equal(formatRequestedAt(d.toISOString()), '05:07 22/10/2026');
  const e = new Date(2026, 0, 3, 9, 4, 0);
  assert.equal(formatRequestedAt(e.toISOString()), '09:04 03/01/2026', 'phải đệm 0 cho giờ/phút/ngày/tháng');
  assert.match(formatRequestedAt(REQUEST.requestedAt), /^\d\d:\d\d \d\d\/\d\d\/\d{4}$/);
  for (const bad of ['', 'garbage', 'not-a-date', null, undefined]) assert.equal(formatRequestedAt(bad), '', `"${bad}" phải trả ''`);
});

// ---- chuỗi cho người chơi: ĐỦ ở cả vi và en, bản vi đúng nguyên văn + có dấu ----
const DEL_KEYS = ['delBtn', 'delTitle', 'delBody', 'delNote', 'delConfirm', 'delCancel', 'delSending', 'delDone',
  'delAlready', 'delOk', 'delErr', 'delErr_network', 'delErr_rate_limited', 'delErr_unauthorized', 'delErr_banned', 'delGone', 'mpKick_9'];
const VI = {
  delBtn: 'Yêu cầu xoá tài khoản',
  delTitle: 'Yêu cầu xoá tài khoản',
  delBody: 'Tài khoản {NAME} cùng biệt danh, nhân vật, nhóm tuổi, giờ chơi, mã khôi phục và nhật ký chat sẽ bị xoá vĩnh viễn, không lấy lại được, kể cả bằng mã khôi phục.',
  delNote: 'Không cần email hay số điện thoại. Cha mẹ có thể bấm nút này trên máy của con. Trong lúc chờ xử lý, bạn vẫn chơi bình thường.',
  delConfirm: 'Gửi yêu cầu xoá',
  delCancel: 'Thôi, giữ tài khoản',
  delSending: 'Đang gửi…',
  delDone: 'Đã gửi yêu cầu xoá tài khoản. Chủ dự án sẽ xử lý sớm; khi xoá xong, bạn sẽ được đưa ra khỏi thành phố và tài khoản này không vào lại được nữa.',
  delAlready: 'Bạn đã gửi yêu cầu xoá lúc {AT}. Yêu cầu đang chờ chủ dự án xử lý, không cần gửi lại.',
  delOk: 'Đã hiểu',
  delErr: 'Chưa gửi được yêu cầu. Hãy thử lại sau.',
  delErr_network: 'Không gửi được yêu cầu. Hãy kiểm tra mạng rồi thử lại.',
  delErr_rate_limited: 'Bạn vừa gửi nhiều lần. Hãy thử lại sau ít phút.',
  delErr_unauthorized: 'Máy chủ không còn tài khoản này (có thể đã được xoá).',
  delErr_banned: 'Tài khoản này đang bị cấm chơi nên hiện chưa gửi được yêu cầu xoá từ trong game.',
  delGone: 'Tài khoản của bạn đã được xoá theo yêu cầu. Cảm ơn bạn đã chơi Hải Phòng 3D!',
  mpKick_9: ' (tài khoản đã được xoá theo yêu cầu)',
};
const CO_Dau = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;

test('i18n: đủ khoá D0-15C ở CẢ vi và en; bản vi đúng nguyên văn, có dấu', () => {
  const src = readFileSync(new URL('../../js/i18n.js', import.meta.url), 'utf8');
  const viAt = src.indexOf('\n  vi: {');
  const enAt = src.indexOf('\n  en: {');
  assert.ok(viAt >= 0, 'không thấy từ điển vi trong js/i18n.js');
  assert.ok(enAt > viAt, 'không thấy từ điển en trong js/i18n.js');
  const viSrc = src.slice(viAt, enAt);
  const enSrc = src.slice(enAt);
  const has = (part, key) => new RegExp('(^|[\\s{,])' + key + '\\s*:').test(part);
  for (const k of DEL_KEYS) {
    assert.ok(has(viSrc, k), `thiếu khoá ${k} trong từ điển vi`);
    assert.ok(has(enSrc, k), `thiếu khoá ${k} trong từ điển en`);
  }
  setLang('vi');
  for (const k of DEL_KEYS) {
    assert.notEqual(t(k), k, `t('${k}') phải có bản tiếng Việt`);
    assert.equal(t(k), VI[k], `bản vi của ${k} phải đúng nguyên văn`);
    assert.match(VI[k], CO_Dau, `bản vi của ${k} phải có dấu tiếng Việt`);
  }
  assert.match(t('delBody'), /\{NAME\}/);
  assert.match(tf('delBody', { NAME: 'Bé Na' }), /Bé Na/);
  assert.match(t('delAlready'), /\{AT\}/);
  assert.match(tf('delAlready', { AT: '05:07 22/10/2026' }), /05:07 22\/10\/2026/);
  setLang('en');
  for (const k of DEL_KEYS) assert.notEqual(t(k), k, `en thiếu khoá ${k}`);
  assert.match(t('delBody'), /\{NAME\}/);
  assert.match(t('delAlready'), /\{AT\}/);
  assert.equal(t('mpKick_9'), ' (account deleted on request)');
  assert.equal(t('delOk'), 'Got it');
  assert.equal(t('delErr_banned'), 'This account is banned, so the deletion request cannot be sent from the game for now.');
  setLang('vi');
});
