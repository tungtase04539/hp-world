// SITE1 (21/11/2026): hộp Góp ý tưởng — phần logic thuần (không DOM) để kiểm bằng node:test.
// Gửi thẳng tới bảng public.idea_box của Supabase (chỉ được INSERT, xem tools/site1/idea_box.sql).
// Địa chỉ dự án + khoá anon lấy từ máy chủ trò chơi: GET <máy chủ>/v1/auth/supabase/options (không ghi cứng khoá).

export const CATEGORIES = Object.freeze(['feature', 'bug', 'graphics', 'other']);
export const BODY_MIN = 10, BODY_MAX = 2000, NICK_MAX = 40;
export const COOLDOWN_MS = 60_000;
export const COOLDOWN_KEY = 'phocang.ideas.lastSent';

// Đếm theo điểm mã Unicode như char_length của Postgres (không theo đơn vị UTF-16).
export const charLength = s => [...String(s ?? '')].length;
// Giữ xuống dòng và tab; bỏ ký tự điều khiển khác, \r và DEL — giống trigger phía máy chủ.
export const cleanText = s => String(s ?? '').normalize('NFC').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').trim();
export const cleanLine = s => String(s ?? '').normalize('NFC').replace(/[\u0000-\u001F\u007F]/g, '').trim();

const PHONE = /(?:\+?84|\b0)[\s.-]?\d{2,3}[\s.-]?\d{3}[\s.-]?\d{3,4}\b/;
const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;

// → { ok: true, value } hoặc { ok: false, errors: { field: mã lỗi } }
export function validateIdea({ category, body, nickname, website } = {}) {
  const errors = {};
  const text = cleanText(body), nick = cleanLine(nickname);
  if (!CATEGORIES.includes(category)) errors.category = 'category';
  if (charLength(text) < BODY_MIN) errors.body = 'short';
  else if (charLength(text) > BODY_MAX) errors.body = 'long';
  else if (PHONE.test(text) || EMAIL.test(text)) errors.body = 'personal';
  if (charLength(nick) > NICK_MAX) errors.nickname = 'long';
  else if (PHONE.test(nick) || EMAIL.test(nick)) errors.nickname = 'personal';
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { category, body: text, nickname: nick || null }, bot: !!String(website ?? '').trim() };
}

export function uaClass(nav = globalThis.navigator) {
  const ua = String(nav?.userAgent || ''), touch = Number(nav?.maxTouchPoints) > 1;
  if (/Android/i.test(ua) && !/Mobile/i.test(ua)) return 'tablet';
  if (/Macintosh/.test(ua) && touch) return 'tablet';
  if (/Mobi|Android|\bi(?:Phone|Pod)\b/i.test(ua) || nav?.userAgentData?.mobile) return 'phone';
  return ua ? 'pc' : 'other';
}

export function buildPayload(value, { lang = 'vi', nav } = {}) {
  return { category: value.category, body: value.body, nickname: value.nickname ?? null, lang: lang === 'en' ? 'en' : 'vi', page: 'gop-y', ua_class: uaClass(nav) };
}

// Cấu hình Supabase từ máy chủ trò chơi. Chỉ nhận dự án https://<mã>.supabase.co.
export async function loadIdeaConfig(serverHttp, fetchImpl = globalThis.fetch) {
  if (!serverHttp) throw Object.assign(new Error('no_server'), { kind: 'server' });
  let response;
  try { response = await fetchImpl(serverHttp.replace(/\/$/, '') + '/v1/auth/supabase/options', { headers: { accept: 'application/json' } }); }
  catch (e) { throw Object.assign(new Error('offline'), { kind: 'offline' }); }
  if (!response?.ok) throw Object.assign(new Error('options_' + response?.status), { kind: 'server' });
  const options = await response.json().catch(() => null);
  let url = null;
  try { url = new URL(options?.url); } catch { /* bad url */ }
  if (!options?.enabled || !url || url.protocol !== 'https:' || !/^[a-z0-9]+\.supabase\.co$/.test(url.hostname) || typeof options.anonKey !== 'string' || options.anonKey.length < 20) {
    throw Object.assign(new Error('options_invalid'), { kind: 'server' });
  }
  return { url: url.origin, anonKey: options.anonKey };
}

// → { ok: true } | { ok: false, kind: 'offline' | 'rate' | 'server', status }
export async function sendIdea(config, payload, { fetchImpl = globalThis.fetch, online = globalThis.navigator?.onLine } = {}) {
  if (online === false) return { ok: false, kind: 'offline' };
  let response;
  try {
    response = await fetchImpl(config.url + '/rest/v1/idea_box', {
      method: 'POST',
      headers: { apikey: config.anonKey, Authorization: 'Bearer ' + config.anonKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(payload),
    });
  } catch { return { ok: false, kind: 'offline' }; }
  if (response.status === 201 || response.status === 204 || response.ok) return { ok: true };
  let detail = '';
  try { detail = await response.text(); } catch { /* no body */ }
  if (response.status === 429 || /rate_limited/.test(detail)) return { ok: false, kind: 'rate', status: response.status };
  return { ok: false, kind: 'server', status: response.status };
}

export function cooldownLeft(now = Date.now(), storage = globalThis.localStorage) {
  let last = 0;
  try { last = Number(storage?.getItem(COOLDOWN_KEY)) || 0; } catch { /* private mode */ }
  return last > 0 ? Math.max(0, last + COOLDOWN_MS - now) : 0;
}
export function markSent(now = Date.now(), storage = globalThis.localStorage) {
  try { storage?.setItem(COOLDOWN_KEY, String(now)); } catch { /* private mode */ }
}
