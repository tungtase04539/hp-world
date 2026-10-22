// js/net/social.js — HTTP xã hội của Đợt 1 (D1-13, DOT1_SPEC §2.7 + §2.10). Module THUẦN: không DOM, không three;
// nhận `http` (hàm kiểu fetch) tiêm được nên test chạy bằng fetch giả.
//
// Mọi hàm KHÔNG BAO GIỜ ném: trả { ok:true, ...thân JSON } hoặc
// { ok:false, error:<mã API | 'network' | 'timeout' | 'unauthorized'>, ...thân JSON lỗi }.
// Token lấy từ getAccess() và gửi dạng `Authorization: Bearer …` như api/moderation.js; `meetResolve` KHÔNG gửi token
// (ai cầm link cũng không được biết toạ độ — máy chủ vẫn là nơi quyết định).
import { SPAWNS } from '../shared/spawns.js';

const TIMEOUT_MS = 10000;
// Crockford base32, đúng 10 ký tự (đã bỏ I, L, O, U).
const MEET_RE = /^[0-9A-HJKMNP-TV-Z]{10}$/;

// 'abcd-2345-xy' → 'ABCD2345XY'; sai dạng → ''. Dùng chung cho parseInvite và meetResolve.
export function normalizeMeetCode(v) {
  const s = String(v == null ? '' : v).replace(/[-\s]/g, '').toUpperCase();
  return MEET_RE.test(s) ? s : '';
}

// Đọc hash mời MỘT lần: '#meet=<mã>' → { meet }, '#khu=<id>' → { khu } (id phải có trong SPAWNS), còn lại → null.
// Chỉ đúng một khoá ngay sau '#' (location.hash); chuỗi không bắt đầu bằng '#' hay có thêm tham số → null.
export function parseInvite(hash) {
  if (typeof hash !== 'string') return null;
  let m = /^#meet=([0-9A-Za-z\s-]+)$/.exec(hash);
  if (m) { const code = normalizeMeetCode(m[1]); return code ? { meet: code } : null; }
  m = /^#khu=([A-Za-z0-9_]+)$/.exec(hash);
  if (m) { const id = m[1].toLowerCase(); return SPAWNS.some((sp) => sp.id === id) ? { khu: id } : null; }
  return null;
}

// URL chia sẻ: bỏ hash cũ của base rồi gắn '#meet=' + code (URL KHÔNG BAO GIỜ chứa toạ độ).
export function shareUrl(base, code) {
  const b = String(base == null ? '' : base).split('#')[0];
  return b + '#meet=' + String(code == null ? '' : code);
}

// deps = { http, getAccess }: http là hàm fetch (url, init) → Response-like, hoặc { fetch, base }, hoặc base URL.
export function createSocial(deps) {
  const d = deps && typeof deps === 'object' ? deps : {};
  const h = d.http;
  const base = typeof h === 'string' ? h : String(d.base != null ? d.base : (h && typeof h === 'object' && h.base) || '');

  function transport() {
    if (typeof h === 'function') return h;
    if (h && typeof h.fetch === 'function') return (url, init) => h.fetch(url, init);
    return typeof fetch === 'function' ? fetch : null;
  }

  async function call(path, opts) {
    const o = opts || {};
    try {
      let token = null;
      if (o.auth !== false) {
        let a = null;
        try { a = d.getAccess ? await d.getAccess() : null; } catch (e) { a = null; }
        token = typeof a === 'string' ? a : (a && typeof a.token === 'string' ? a.token : null);
        if (!token) return { ok: false, status: 0, error: 'unauthorized' };
      }
      const fn = transport();
      if (!fn) return { ok: false, status: 0, error: 'network' };
      const headers = {};
      let body;
      if (o.body !== undefined) { headers['content-type'] = 'application/json'; body = JSON.stringify(o.body); }
      if (token) headers.authorization = 'Bearer ' + token;
      const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const tm = ac ? setTimeout(() => { try { ac.abort(); } catch (e) { } }, TIMEOUT_MS) : 0;
      let res, data = null;
      try {
        res = await fn(base + path, {
          method: o.method || 'GET', headers, body,
          signal: ac ? ac.signal : undefined, cache: 'no-store', credentials: 'omit',
        });
        try { data = res && typeof res.json === 'function' ? await res.json() : (res && res.body) || null; } catch (e) { data = null; }
      } finally { if (tm) clearTimeout(tm); }
      const status = res && Number(res.status) || 0;
      const ok = res && typeof res.ok === 'boolean' ? res.ok : status >= 200 && status < 300;
      const obj = data && typeof data === 'object' ? data : {};
      return ok ? { ok: true, status, ...obj }
        : { ok: false, status, error: obj.error || ('http_' + status), ...obj };
    } catch (e) {
      return { ok: false, status: 0, error: e && e.name === 'AbortError' ? 'timeout' : 'network' };
    }
  }

  return {
    friends: () => call('/v1/friends'),
    makeCode: () => call('/v1/friends/code', { method: 'POST' }),
    redeem(code, o) {
      const body = { code: String(code == null ? '' : code).trim() };
      if (o && o.confirm === true) body.confirm = true;
      return call('/v1/friends/redeem', { method: 'POST', body });
    },
    remove: (fno) => call('/v1/friends/remove', { method: 'POST', body: { fno } }),
    block: (fno) => call('/v1/friends/block', { method: 'POST', body: { fno } }),
    setShowArea: (on) => call('/v1/friends/prefs', { method: 'POST', body: { showArea: !!on } }),
    setPrefs(p) {
      const body = {};
      if (p && typeof p === 'object') {
        if (typeof p.showArea === 'boolean') body.showArea = p.showArea;
        if (typeof p.showOnline === 'boolean') body.showOnline = p.showOnline;
        if (typeof p.teaInvites === 'boolean') body.teaInvites = p.teaInvites;
      }
      return call('/v1/friends/prefs', { method: 'POST', body });
    },
    meetCreate(o) {
      const body = {};
      const place = o && typeof o === 'object' ? o.place : null;
      const id = place && typeof place === 'object' ? place.id : place;
      if (id != null && String(id) !== '') body.place = String(id);
      return call('/v1/meet', { method: 'POST', body });
    },
    meetMine: () => call('/v1/meet/mine'),
    meetRevoke: (id) => call('/v1/meet/revoke', { method: 'POST', body: { id } }),
    meetResolve(code) {
      const c = String(code == null ? '' : code).trim();
      return call('/v1/meet/' + encodeURIComponent(c), { auth: false });
    },
  };
}
