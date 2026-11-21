// SITE1 (21/11/2026): hộp Góp ý tưởng — kiểm dữ liệu nhập, dạng gói gửi, xử lý lỗi (fetch giả), thời gian chờ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, validateIdea, buildPayload, sendIdea, loadIdeaConfig, cooldownLeft, markSent, COOLDOWN_MS, charLength, uaClass } from '../js/site/ideas.js';

const ok = (extra = {}) => validateIdea({ category: 'feature', body: 'Thêm thuyền dạo hồ Tam Bạc nhé', nickname: 'An Cảng', ...extra });

test('SITE1 idea validation: category, 10–2000 chars, nickname ≤ 40, personal data, honeypot', () => {
  assert.deepEqual(CATEGORIES, ['feature', 'bug', 'graphics', 'other']);
  const good = ok();
  assert.equal(good.ok, true); assert.equal(good.bot, false);
  assert.deepEqual(good.value, { category: 'feature', body: 'Thêm thuyền dạo hồ Tam Bạc nhé', nickname: 'An Cảng' });
  assert.deepEqual(ok({ category: 'spam' }).errors, { category: 'category' });
  assert.deepEqual(ok({ body: '   ngắn   ' }).errors, { body: 'short' });
  assert.deepEqual(ok({ body: '\u0001\u0002\u0003 abc \u0007' }).errors, { body: 'short' }, 'control chars do not count');
  assert.equal(ok({ body: 'x'.repeat(2000) }).ok, true);
  assert.deepEqual(ok({ body: 'x'.repeat(2001) }).errors, { body: 'long' });
  assert.equal(charLength('🌸'.repeat(10)), 10); assert.equal(ok({ body: '🌸'.repeat(2000) }).ok, true, 'counted like Postgres char_length');
  assert.deepEqual(ok({ body: 'gọi mình số 0912 345 678 nhé bạn' }).errors, { body: 'personal' });
  assert.deepEqual(ok({ body: 'mail mình ban@example.com nhé' }).errors, { body: 'personal' });
  assert.equal(ok({ body: 'Năm 2026 phố có 12 cây cầu thì vui' }).ok, true, 'ordinary numbers are fine');
  assert.deepEqual(ok({ nickname: 'n'.repeat(41) }).errors, { nickname: 'long' });
  assert.equal(ok({ nickname: '   ' }).value.nickname, null);
  assert.equal(ok({ body: 'dòng một\r\ndòng hai\u0000 nữa' }).value.body, 'dòng một\ndòng hai nữa');
  assert.equal(ok({ website: 'http://spam.example' }).bot, true);
});

test('SITE1 idea payload shape matches public.idea_box insert columns', () => {
  const phone = { userAgent: 'Mozilla/5.0 (Linux; Android 14) Mobile', maxTouchPoints: 5 };
  const payload = buildPayload(ok().value, { lang: 'en', nav: phone });
  assert.deepEqual(Object.keys(payload).sort(), ['body', 'category', 'lang', 'nickname', 'page', 'ua_class']);
  assert.deepEqual(payload, { category: 'feature', body: 'Thêm thuyền dạo hồ Tam Bạc nhé', nickname: 'An Cảng', lang: 'en', page: 'gop-y', ua_class: 'phone' });
  assert.equal(buildPayload(ok().value, { lang: 'xx', nav: phone }).lang, 'vi');
  assert.equal(uaClass({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', maxTouchPoints: 0 }), 'pc');
  assert.equal(uaClass({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Tab)', maxTouchPoints: 5 }), 'tablet');
  assert.equal(uaClass({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 5 }), 'tablet');
  assert.equal(uaClass({}), 'other');
});

const config = { url: 'https://abcdefgh.supabase.co', anonKey: 'anon-key-for-tests-0123456789' };
function mockFetch(respond) {
  const calls = [];
  const fn = async (url, init = {}) => { calls.push({ url, init }); return respond(url, init); };
  fn.calls = calls; return fn;
}
const res = (status, body = '') => ({ status, ok: status >= 200 && status < 300, text: async () => body, json: async () => JSON.parse(body) });

test('SITE1 idea POST goes to /rest/v1/idea_box with anon headers and return=minimal', async () => {
  const fetchImpl = mockFetch(() => res(201));
  const payload = buildPayload(ok().value, { lang: 'vi', nav: {} });
  assert.deepEqual(await sendIdea(config, payload, { fetchImpl, online: true }), { ok: true });
  const [{ url, init }] = fetchImpl.calls;
  assert.equal(url, 'https://abcdefgh.supabase.co/rest/v1/idea_box');
  assert.equal(init.method, 'POST');
  assert.deepEqual(init.headers, { apikey: config.anonKey, Authorization: 'Bearer ' + config.anonKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' });
  assert.deepEqual(JSON.parse(init.body), payload);
});

test('SITE1 idea errors: offline, rate-limited (429 or trigger message), server error', async () => {
  const payload = buildPayload(ok().value, { nav: {} });
  assert.deepEqual(await sendIdea(config, payload, { fetchImpl: mockFetch(() => res(201)), online: false }), { ok: false, kind: 'offline' });
  assert.deepEqual(await sendIdea(config, payload, { fetchImpl: mockFetch(() => { throw new TypeError('Failed to fetch'); }), online: true }), { ok: false, kind: 'offline' });
  assert.deepEqual(await sendIdea(config, payload, { fetchImpl: mockFetch(() => res(429, '{"message":"rate_limited"}')), online: true }), { ok: false, kind: 'rate', status: 429 });
  assert.deepEqual(await sendIdea(config, payload, { fetchImpl: mockFetch(() => res(400, '{"code":"PT429","message":"rate_limited_global"}')), online: true }), { ok: false, kind: 'rate', status: 400 });
  assert.deepEqual(await sendIdea(config, payload, { fetchImpl: mockFetch(() => res(500, 'boom')), online: true }), { ok: false, kind: 'server', status: 500 });
  assert.deepEqual(await sendIdea(config, payload, { fetchImpl: mockFetch(() => res(401, '{"message":"Invalid API key"}')), online: true }), { ok: false, kind: 'server', status: 401 });
});

test('SITE1 idea config comes from the game server options endpoint and is validated', async () => {
  const good = { enabled: true, url: 'https://abcdefgh.supabase.co', anonKey: config.anonKey, siteKey: 'x' };
  const fetchImpl = mockFetch(() => res(200, JSON.stringify(good)));
  assert.deepEqual(await loadIdeaConfig('https://play.example.test', fetchImpl), { url: 'https://abcdefgh.supabase.co', anonKey: config.anonKey });
  assert.equal(fetchImpl.calls[0].url, 'https://play.example.test/v1/auth/supabase/options');
  for (const bad of [{ ...good, enabled: false }, { ...good, url: 'https://evil.example.com' }, { ...good, url: 'http://abcdefgh.supabase.co' }, { ...good, anonKey: '' }]) {
    await assert.rejects(loadIdeaConfig('https://play.example.test', mockFetch(() => res(200, JSON.stringify(bad)))), e => e.kind === 'server');
  }
  await assert.rejects(loadIdeaConfig('https://play.example.test', mockFetch(() => { throw new TypeError('offline'); })), e => e.kind === 'offline');
  await assert.rejects(loadIdeaConfig('https://play.example.test', mockFetch(() => res(503))), e => e.kind === 'server');
  await assert.rejects(loadIdeaConfig('', fetchImpl), e => e.kind === 'server');
});

test('SITE1 client cooldown after a successful send', () => {
  const store = new Map(); const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.equal(cooldownLeft(1000, storage), 0);
  markSent(1000, storage);
  assert.equal(cooldownLeft(1000, storage), COOLDOWN_MS);
  assert.equal(cooldownLeft(1000 + COOLDOWN_MS - 1, storage), 1);
  assert.equal(cooldownLeft(1000 + COOLDOWN_MS, storage), 0);
  assert.equal(cooldownLeft(0, { getItem() { throw new Error('blocked'); } }), 0);
});
