// js/net/session.js — tài khoản + vé vào game qua HTTP API của máy chủ (MP-2 C1). Không import three.
//
// API máy chủ (docs/multiplayer/SERVER.md §2.2): POST /v1/auth/guest {nickname, deviceId, inviteCode, appearance}
//   → {accessToken, accessExpiresIn, refreshToken, refreshExpiresAt, recoveryCode, account}; /v1/auth/refresh
//   {refreshToken} (XOAY VÒNG mỗi lần dùng); /v1/auth/recover {code, deviceId}; /v1/join {accessToken, proto, tier}
//   → {ticket, spawnHint} | {queue: {position, etaS, retryAfterS}}.
//   D2-4: /v1/auth/options (GET), /v1/auth/google/{link,login,unlink}, /v1/auth/recovery/rotate,
//   /v1/account/badges/import (POST {progress}) + /v1/account/badges (GET) — cùng mẫu lỗi post().
// Lưu trên máy người chơi (localStorage, KHÔNG BAO GIỜ commit/ghi log): `hp3d.device` (mã thiết bị ngẫu nhiên) và
// `hp3d.mp.v1` = { [gốc máy chủ]: {refreshToken, account} }. Access token chỉ trong RAM (15 phút).
// NHIỀU TAB dùng chung một kho: token xoay vòng mỗi lần refresh, nên kho là nguồn chuẩn — đọc lại trước mỗi lần gọi
// mạng, chỉ xoá kho khi nó vẫn giữ đúng token vừa hỏng (xem refresh()).
// Mọi hàm KHÔNG ném lỗi: trả {ok:false, error:<mã API | 'network' | 'timeout'>, ...}.
import { PROTO_VERSION } from '../shared/protocol.js';

export const SESSION_LIFECYCLE_VERSION = 1;

const STORE = 'hp3d.mp.v1';
const DEVICE = 'hp3d.device';
const TIMEOUT_MS = 10000;
// Retry-After may be seconds or an HTTP date; never retry before either server hint.
export function joinRetryAfter(headers, body, now = Date.now()) {
  const raw = headers.get('retry-after');
  const n = Number(raw);
  const headerS = raw && Number.isFinite(n) ? n : raw ? (Date.parse(raw) - now) / 1000 : 0;
  return Math.max(0, Number.isFinite(headerS) ? headerS : 0, Number.isFinite(Number(body?.retryAfterS)) ? Number(body.retryAfterS) : 0);
}

const REFRESH_LOCK = 'hp3d-refresh';             // khoá liên tab (Web Locks) quanh mỗi lần xoay vòng token
// SESS1: only RAM carries access tokens; the persisted pending bit survives a lost response/navigation.
const rotationListeners = new Set(), reloadSavers = new Set(), refreshFlights = new Set();
let localRefreshTail = Promise.resolve();

export async function persistBeforeSessionReload(reload) {
  await Promise.allSettled([...refreshFlights]);
  if (!reloadSavers.size) { reload(); return true; }
  return withRefreshLock(() => {
    for (const save of reloadSavers) if (!save()) return false;
    reload();
    return true;
  });
}

function readStore() { try { return JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (e) { return {}; } }
// Trả true chỉ khi setItem thành công: kho đầy/bị chặn thì bản trong RAM vẫn dùng được nhưng kho KHÔNG được coi là nguồn chuẩn.
function writeStore(o) { try { localStorage.setItem(STORE, JSON.stringify(o)); return true; } catch (e) { return false; } }

// Never turn a failed cross-tab lock into an unlocked rotation.
async function withRefreshLock(fn, signal) {
  const locks = (typeof navigator !== 'undefined' && navigator && navigator.locks) || null;
  if (!locks || typeof locks.request !== 'function') {
    if (globalThis.window?.document?.defaultView) return { ok: false, error: 'refresh_lock_unavailable' };
    const flight = localRefreshTail.then(fn); // non-browser callers still serialize session instances
    localRefreshTail = flight.catch(() => {});
    return flight;
  }
  let ran = false;
  try {
    return await locks.request(REFRESH_LOCK, { signal }, async () => { ran = true; return fn(); });
  } catch (e) {
    if (ran) throw e;                            // lỗi từ fn — không chạy lại
    return { ok: false, error: 'refresh_lock_unavailable' };
  }
}

function randomId(n) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const b = new Uint8Array(n);
  try { crypto.getRandomValues(b); } catch (e) { for (let i = 0; i < n; i++) b[i] = (Math.random() * 256) | 0; }
  let s = '';
  for (let i = 0; i < n; i++) s += A[b[i] % A.length];
  return s;
}
// D0-15C: khoá i18n cho lỗi gửi yêu cầu xoá tài khoản. Hàm THUẦN (không DOM, không mạng) để test chạy thẳng.
export function deletionErrorKey(r) {
  const code = r && r.error;
  const status = r && r.status;
  if (code === 'network' || code === 'timeout') return 'delErr_network';
  if (code === 'rate_limited' || status === 429) return 'delErr_rate_limited';
  // C-9: tài khoản bị CẤM vĩnh viễn không lấy được access token mới (refresh trả 403 banned) → thử lại không bao
  // giờ thành công; nói đúng lý do thay vì "Hãy thử lại sau". Route xoá cũng chỉ trả 403 cho trường hợp bị cấm.
  if (code === 'banned' || status === 403) return 'delErr_banned';
  if (status === 401 || code === 'unauthorized' || code === 'no_account' || code === 'refresh_reused') return 'delErr_unauthorized';
  return 'delErr';
}

// D0-15C fix (C-6): nhớ trên MÁY NÀY rằng người chơi ĐÃ GỬI yêu cầu xoá {accountId, at}. Nếu chủ dự án xoá tài
// khoản lúc người chơi ngoại tuyến, lần làm mới token sau trả 401 — có mốc này thì hiện lời "tài khoản đã được xoá
// theo yêu cầu" (#mpGone) thay vì "phiên hết hạn — nhập mã khôi phục" (mã cũ đã bị xoá, nhập cũng vô ích).
export const DEL_REQUESTED_KEY = 'hp3d.delRequested';

export function readDeletionMarker() {
  try {
    const o = JSON.parse(localStorage.getItem(DEL_REQUESTED_KEY) || 'null');
    if (!o || typeof o !== 'object') return null;
    const at = Number(o.at);
    if (!Number.isFinite(at) || at <= 0) return null;
    return { accountId: o.accountId == null ? null : String(o.accountId), at };
  } catch (e) { return null; }
}
export function clearDeletionMarker() {
  try { localStorage.removeItem(DEL_REQUESTED_KEY); } catch (e) { }
}
function writeDeletionMarker(accountId) {
  try {
    localStorage.setItem(DEL_REQUESTED_KEY, JSON.stringify({ accountId: accountId == null ? null : String(accountId), at: Date.now() }));
  } catch (e) { }
}
// Hàm THUẦN: 401 lúc làm mới/ensureAccess + có mốc yêu cầu xoá → đây là tài khoản vừa bị xoá (không phải phiên
// hết hạn thường). Mốc của tài khoản cũ bị xoá bằng cách tạo tài khoản mới / khôi phục (guest/recover xoá mốc).
export function deletionGone(r, marker) {
  if (!marker) return false;
  const code = r && r.error;
  const status = r && r.status;
  return status === 401 || code === 'unauthorized' || code === 'no_account';
}

// D0-15C: 'HH:MM DD/MM/YYYY' theo giờ MÁY (chỉ để hiển thị lại mốc yêu cầu; máy chủ vẫn là nguồn chuẩn).
// Không có "ngày" trong chuỗi để câu tiếng Anh đọc tự nhiên; hỏng/thiếu → ''.
export function formatRequestedAt(iso) {
  if (iso == null) return '';
  const d = new Date(String(iso));
  if (!Number.isFinite(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())} ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function deviceId() {
  try {
    let d = localStorage.getItem(DEVICE);
    if (!d || !/^[A-Za-z0-9_-]{8,64}$/.test(d)) { d = 'web-' + randomId(20); localStorage.setItem(DEVICE, d); }
    return d;
  } catch (e) { return 'web-' + randomId(20); }
}
// 8 byte ngoại hình ngẫu nhiên (16 hex) — máy chủ lưu, gửi trong SNAPSHOT ENTER; js/net/remote_avatars.js diễn giải.
export function randomAppearance() {
  const b = new Uint8Array(8);
  try { crypto.getRandomValues(b); } catch (e) { for (let i = 0; i < 8; i++) b[i] = (Math.random() * 256) | 0; }
  b[7] = 0;   // byte 7 = phiên bản ngoại hình (remote_avatars.js decodeAppearance: phiên bản 0)
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export function createSession(cfg) {
  const base = cfg.http;
  const key = cfg.origin;
  let saved = readStore()[key] || null;           // {refreshToken, account}
  let access = null;                              // {token, exp (performance.now ms)}
  let refreshing = null;
  let dirty = false, sharedRotation = null, channel = null;
  const receiveRotation = message => {
    if (generation !== 0 || !refreshing || message?.origin !== key || message.body?.account?.id !== saved?.account?.id) return;
    sharedRotation = message;
  };
  rotationListeners.add(receiveRotation);
  const persist = () => {
    if (!dirty) return true;
    const all = readStore(), current = all[key];
    // A failed save/forget must not overwrite a newer durable session from another tab.
    if (current?.refreshToken && current.refreshToken !== storeSeen && current.refreshToken !== saved?.refreshToken) { adopt(current); return true; }
    if (!saved) { delete all[key]; dirty = !writeStore(all); return !dirty; }
    if (current?.account?.id !== saved?.account?.id || current?.refreshToken !== storeSeen) return false;
    all[key] = saved;
    if (!writeStore(all)) return false;
    storeSeen = saved.refreshToken; dirty = false;
    return true;
  };
  reloadSavers.add(persist);
  // A disposed generation never becomes active again. Waiters race even APIs
  // that ignore AbortSignal; their late resolutions/rejections remain consumed.
  const DISPOSED = Symbol('disposed');
  const disposedResult = () => ({ ok: false, error: 'disposed' });
  let generation = 0, listenerTarget = null;
  const controllers = new Set(), timers = new Set(), waiters = new Set(), cleanups = new Set();
  const check = () => { if (generation !== 0) throw DISPOSED; };
  function wait(promise) {
    const epoch = generation;
    return new Promise((resolve, reject) => {
      let done = false;
      const finish = (error, value) => {
        if (done) return;
        done = true; waiters.delete(cancel);
        if (generation !== epoch || generation !== 0) reject(DISPOSED);
        else if (error) reject(value);
        else resolve(value);
      };
      const cancel = () => finish(true, DISPOSED);
      waiters.add(cancel);
      Promise.resolve(promise).then(value => finish(false, value), error => finish(true, error));
      if (generation !== 0) cancel();
    });
  }
  function later(fn, ms) {
    const timer = setTimeout(() => { timers.delete(timer); fn(); }, ms);
    timers.add(timer); return timer;
  }
  function clearTimer(timer) { clearTimeout(timer); timers.delete(timer); }
  async function pause(ms) {
    let timer;
    try { await wait(new Promise(resolve => { timer = later(resolve, ms); })); check(); }
    finally { clearTimer(timer); }
  }
  function dispose() {
    if (generation !== 0) return;
    generation++;
    rotationListeners.delete(receiveRotation); reloadSavers.delete(persist); channel?.close(); channel = null;
    listenerTarget?.removeEventListener?.('storage', onStorage); listenerTarget = null;
    for (const controller of controllers) controller.abort();
    for (const cleanup of cleanups) cleanup();
    controllers.clear();
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    for (const cancel of waiters) cancel();
    saved = access = storeSeen = refreshing = null;
  }
  // Token cuối cùng tab này BIẾT là kho đang giữ: đọc lúc tạo, ghi thành công, hoặc nhận từ tab khác.
  // Nếu lần ghi của ta thất bại (kho đầy/bị chặn) thì kho vẫn giữ bản CŨ này — nó không phải bản "mới hơn".
  let storeSeen = saved && saved.refreshToken ? saved.refreshToken : null;

  // Nhận bản ghi trong kho làm chuẩn (tab khác vừa xoay vòng token / đổi tài khoản).
  function adopt(cur) {
    check();
    const oldId = saved && saved.account ? saved.account.id : null;
    const newId = cur.account ? cur.account.id : null;
    saved = cur;
    dirty = false;
    if (cur.refreshToken) storeSeen = cur.refreshToken;
    if (oldId !== newId) access = null;           // đổi tài khoản → bỏ access token của tài khoản cũ
  }
  // Kho localStorage là nguồn chuẩn DÙNG CHUNG cho mọi tab: đọc lại trước mỗi lần gọi mạng.
  // Chỉ nhận giá trị kho khi nó khác CẢ RAM lẫn bản kho ta đã biết (tức tab khác vừa ghi); nếu lần ghi
  // của ta thất bại, giá trị kho trùng storeSeen là bản cũ — nhận nó sẽ gửi lại token đã xoay vòng.
  // Kho trống mà RAM còn token thì giữ RAM (hành vi cũ; ví dụ localStorage bị chặn).
  function syncFromStore() {
    if (generation !== 0) return false;
    const cur = readStore()[key] || null;
    const curRt = cur && cur.refreshToken ? cur.refreshToken : null;
    if (curRt && (!saved || curRt !== saved.refreshToken) && curRt !== storeSeen) { adopt(cur); return true; }
    return false;
  }

  function save(rt, account, keepNewerStoreToken) {
    check();
    const all = readStore();
    // Tab khác vừa xoay vòng token cho CÙNG tài khoản trong lúc request đang bay (vd. setAgeBand): giữ token MỚI
    // của kho, đừng ghi đè bằng token cũ trong RAM — lần refresh sau sẽ gửi lại token đã bị thu hồi.
    if (rt && keepNewerStoreToken) {
      const cur = all[key];
      if (cur && cur.refreshToken && cur.refreshToken !== rt && cur.refreshToken !== storeSeen && cur.account && account && cur.account.id === account.id) rt = cur.refreshToken;
    }
    if (rt) { saved = { refreshToken: rt, account: account || (saved && saved.account) || null,
      ...(keepNewerStoreToken && all[key]?.refreshToken === rt && all[key]?.refreshPending ? { refreshPending: true } : {}) }; all[key] = saved; }
    else { saved = null; delete all[key]; }
    dirty = !writeStore(all);
    if (!dirty) storeSeen = rt || null;  // ghi hỏng → giữ storeSeen cũ để không nhận lại bản cũ
  }

  async function httpRequest(method, path, body, token, signal, requireBody = false) {
    check();
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    if (ac) controllers.add(ac);
    const cancel = () => ac?.abort();
    signal?.addEventListener('abort', cancel, { once: true });
    if (signal?.aborted) cancel();
    const tm = ac ? later(() => ac.abort(), TIMEOUT_MS) : 0;
    const cleanup = () => {
      if (tm) clearTimer(tm);
      signal?.removeEventListener('abort', cancel);
      controllers.delete(ac); cleanups.delete(cleanup);
    };
    cleanups.add(cleanup);
    try {
      const headers = {};
      if (body !== undefined) headers['content-type'] = 'application/json';
      if (token) headers.authorization = 'Bearer ' + token;
      const r = await wait(fetch(base + path, {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body),
        signal: ac ? ac.signal : undefined, cache: 'no-store', credentials: 'omit',
      })); check();
      let j = null;
      try { j = await wait(r.json()); } catch (e) { check(); j = null; }
      check();
      const ra = joinRetryAfter(r.headers, j);
      if (r.ok && (j || !requireBody)) return { ok: true, status: r.status, body: j || {} };
      return { ok: false, status: r.status, error: (j && j.error) || ('http_' + r.status), reason: j && j.reason, retryAfterS: ra, body: j || {} };
    } catch (e) {
      check();
      return { ok: false, status: 0, error: e && e.name === 'AbortError' ? 'timeout' : 'network' };
    } finally { cleanup(); }
  }

  function post(path, body, signal) { return httpRequest('POST', path, body, null, signal, true); }

  // D2-4: gửi HTTP chung (GET/POST) — cùng khuôn lỗi post(); thêm header Authorization khi có token.
  function req(method, path, body, token) { return httpRequest(method, path, body, token); }

  // D2-4 (§2.8): /v1/auth/* nhận accessToken trong BODY; /v1/account/* nhận Authorization: Bearer.
  // 401 → bỏ access, làm mới MỘT lần rồi thử lại (đúng mẫu setAgeBand/join).
  async function authed(method, path, body, bearer) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const a = await ensureAccess(); check();
      if (!a.ok) return a;
      const out = bearer ? body : { ...(body || {}), accessToken: a.token };
      const r = await req(method, path, out, bearer ? a.token : null); check();
      if (!r.ok && r.status === 401 && attempt === 0) { access = null; continue; }
      return r;
    }
    return { ok: false, status: 401, error: 'unauthorized' };
  }

  function keepAccess(b) {
    check();
    access = { token: b.accessToken, exp: performance.now() + (Number(b.accessExpiresIn) || 900) * 1000 };
  }

  async function refresh() {
    check();
    if (refreshing) return refreshing;
    syncFromStore();
    const requestedToken = saved?.refreshToken;
    sharedRotation = null;
    if (!channel && globalThis.window?.document?.defaultView && typeof BroadcastChannel === 'function') {
      try { channel = new BroadcastChannel('hp3d-refresh-v1'); channel.onmessage = event => receiveRotation(event.data); } catch {}
    }
    const lockController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    if (lockController) controllers.add(lockController);
    refreshing = wait(withRefreshLock(async () => {
      check();
      for (let attempt = 0; attempt < 3; attempt++) {
        // Another renderer's storage/BroadcastChannel events can follow the lock grant.
        if (attempt === 0 && channel) { await pause(50); check(); }
        syncFromStore();                           // tab khác có thể đã xoay vòng token trong lúc ta chờ khoá
        if (!saved || !saved.refreshToken) return { ok: false, error: 'no_account' };
        if (sharedRotation?.used === requestedToken && sharedRotation.body.refreshToken === saved.refreshToken && sharedRotation.until > Date.now()) {
          keepAccess({ ...sharedRotation.body, accessExpiresIn: (sharedRotation.until - Date.now()) / 1000 });
          return { ok: true, account: saved.account };
        }
        const used = saved.refreshToken;           // token THỰC SỰ gửi đi (để kiểm tra trước khi xoá kho)
        const expectedAccount = saved.account?.id;
        let supabaseAccessToken;
        try {
          if (localStorage.getItem('phocang.identity.v1')) {
            const options = await req('GET', '/v1/auth/supabase/options'); check();
            if (!options.ok) return options;
            if (options.body.enabled) {
              const { identityClient } = await wait(import('./supabase.js')); check();
              const client = await wait(identityClient(options.body)); check();
              const { data, error } = await wait(client.auth.getSession()); check();
              if (error || !data?.session || data.session.user.id !== saved.account?.id) return { ok: false, error: 'supabase_auth_required' };
              supabaseAccessToken = data.session.access_token;
            }
          }
        } catch { check(); return { ok: false, error: 'identity_unavailable' }; }
        const recoverUncertain = async () => {
          if (!supabaseAccessToken) return { ok: false, status: 409, error: 'refresh_uncertain' };
          const accountId = saved.account?.id;
          const recovered = await post('/v1/auth/supabase/session', { supabaseToken: supabaseAccessToken, deviceId: deviceId() }); check();
          if (!recovered.ok) return recovered;
          if (!accountId || recovered.body.account?.id !== accountId) return { ok: false, status: 409, error: 'identity_conflict' };
          if (!recovered.body.refreshToken || !recovered.body.accessToken) return { ok: false, error: 'bad_response' };
          const current = readStore()[key];
          if (current?.account?.id && current.account.id !== accountId) { adopt(current); return { ok: false, error: 'account_changed' }; }
          keepAccess(recovered.body); save(recovered.body.refreshToken, recovered.body.account);
          publish(recovered.body);
          return { ok: true, account: saved.account };
        };
        function publish(body) {
          const message = { origin: key, used, body, until: Date.now() + (Number(body.accessExpiresIn) || 900) * 1000 };
          for (const receive of rotationListeners) receive(message);
          try { channel?.postMessage(message); } catch {}
        }
        // Re-read after the identity SDK await: a pending bit can change without changing the token.
        const current = readStore()[key];
        if (saved?.account?.id !== expectedAccount || current?.account?.id && current.account.id !== expectedAccount) return { ok: false, error: 'account_changed' };
        if (current?.refreshToken && current.refreshToken !== used && current.refreshToken !== storeSeen) { adopt(current); continue; }
        if (saved.refreshPending || current?.refreshToken === used && current.refreshPending) return recoverUncertain();
        if (globalThis.navigator?.onLine === false) return { ok: false, error: 'network' };
        const all = readStore();
        all[key] = { ...saved, refreshPending: true };
        if (!writeStore(all)) return { ok: false, error: 'storage_unavailable' };
        saved = all[key]; storeSeen = used;
        const r = await post('/v1/auth/refresh', { refreshToken: used, ...(supabaseAccessToken ? { supabaseAccessToken } : {}) }); check();
        const latestAccount = readStore()[key]?.account?.id;
        if (!saved || saved.account?.id !== expectedAccount || latestAccount && latestAccount !== expectedAccount) return { ok: false, error: 'account_changed' };
        // These explicit rejections happen before rotation. Network/5xx/malformed success remain uncertain.
        if (r.status === 429 || ['supabase_auth_required', 'banned', 'bad_request'].includes(r.error)) {
          const latest = readStore();
          if (latest[key]?.refreshToken === used) { delete latest[key].refreshPending; writeStore(latest); }
          if (saved?.refreshToken === used) delete saved.refreshPending;
          return r;
        }

        if (r.ok) {
          if (!r.body.refreshToken || !r.body.accessToken || r.body.refreshToken === used) return { ok: false, error: 'bad_response' };
          keepAccess(r.body);
          save(r.body.refreshToken || used, r.body.account || saved.account);
          publish(r.body);
          return { ok: true, account: saved.account };
        }
        // Tab khác vừa xoay vòng: chờ rồi đọc lại kho ở vòng sau (KHÔNG gửi lại token cũ đã bị thu hồi).
        if (r.error === 'refresh_race') {
          await pause(800); check();
          if (syncFromStore() || saved?.refreshToken!==used) continue;
          // A lost rotation response leaves no newer game token in this browser.
          // The verified identity can reissue a session for the same account;
          // repeatedly sending the revoked token would eventually revoke its peers.
          return recoverUncertain();
        }
        if (r.status === 401) {
          // Chỉ xoá kho nếu chính token vừa hỏng là bản mới nhất ta biết; nếu tab khác đã ghi token mới hơn
          // thì nhận rồi thử lại. Kho chỉ "mới hơn" khi khác token vừa gửi VÀ khác bản kho ta đã biết
          // (tab khác vừa ghi), hoặc đã được nhận vào RAM trong lúc request đang bay. Bản trùng storeSeen
          // sau một lần ghi thất bại là token CŨ, không phải mới hơn — nhận nó sẽ gửi lại token đã xoay vòng.
          const cur = readStore()[key] || null;
          const curRt = cur && cur.refreshToken ? cur.refreshToken : null;
          const ramRt = saved && saved.refreshToken ? saved.refreshToken : null;
          if (curRt && curRt !== used && (curRt !== storeSeen || curRt === ramRt)) { adopt(cur); continue; }
          // refresh hỏng hẳn (bị thu hồi / dùng lại / hết hạn) → tài khoản trên máy này mất: cần mã khôi phục
          save(null);
        }
        return r;
      }
      return { ok: false, error: 'refresh_race' };
    }, lockController?.signal));
    const flight = refreshing;
    refreshFlights.add(flight);
    try { const result = await refreshing; check(); return result; }
    finally { refreshFlights.delete(flight); controllers.delete(lockController); refreshing = null; }
  }

  async function ensureAccess() {
    check();
    if (access && access.exp - performance.now() > 60000) return { ok: true, token: access.token };
    const r = await refresh(); check();
    return r.ok ? { ok: true, token: access.token } : r;
  }

  // Tab khác ghi token mới vào kho → cập nhật bản trong RAM ngay (không đụng access token nếu cùng tài khoản).
  function onStorage(e) {
    if (generation !== 0 || (e && e.key != null && e.key !== STORE)) return;
    try { syncFromStore(); } catch (err) { }
  }
  try {
    if (typeof window !== 'undefined' && window && typeof window.addEventListener === 'function') {
      listenerTarget = window;
      listenerTarget.addEventListener('storage', onStorage);
    }
  } catch (e) { }

  const api = {
    get hasAccount() { syncFromStore(); return !!(saved && saved.refreshToken); },
    get account() { syncFromStore(); return saved ? saved.account : null; },
    get displayName() { syncFromStore(); return saved && saved.account ? saved.account.displayName : ''; },
    get hasAccess() { return !!(access && access.exp - performance.now() > 60000); },
    // Tạo tài khoản khách (biệt danh + mã mời + NHÓM TUỔI). Trả recoveryCode — CHỈ hiện một lần.
    // Chỉ gửi đúng nhóm tuổi (D0-8): KHÔNG BAO GIỜ gửi ngày/năm sinh hay số liệu tuổi khác.
    registration: () => req('GET', '/v1/registration'),
    identityOptions: () => req('GET', '/v1/auth/supabase/options'),
    async exchangeIdentity(supabaseToken, declaration = {}, sameAccount = false) {
      const token = sameAccount ? await ensureAccess() : null; check();
      if (sameAccount && !token.ok) return token;
      const r = await post('/v1/auth/supabase/session', { ...declaration, supabaseToken, deviceId: deviceId(), ...(token ? { accessToken: token.token } : {}) }); check();
      if (!r.ok) return r;
      keepAccess(r.body); save(r.body.refreshToken, r.body.account); clearDeletionMarker();
      return { ok: true, account: r.body.account, googleLinked: r.body.googleLinked };
    },
    async guest(nickname, inviteCode, ageBand, verification = {}) {
      const body = { nickname: String(nickname || '').trim(), deviceId: deviceId(), appearance: randomAppearance() };
      const inv = String(inviteCode || '').trim();
      if (inv) body.inviteCode = inv;
      if (ageBand != null) body.ageBand = String(ageBand);
      const r = await post('/v1/auth/guest', { ...body, ...verification }); check();
      if (!r.ok) return r;
      keepAccess(r.body);
      save(r.body.refreshToken, r.body.account);
      clearDeletionMarker();   // C-6: máy này đã sang tài khoản KHÁC → mốc yêu cầu xoá cũ không còn nghĩa
      return { ok: true, recoveryCode: r.body.recoveryCode, account: r.body.account };
    },
    // Khai / HẠ nhóm tuổi (D0-8). Máy chủ là nơi quyết định: nó lưu rồi trả account mới; client chỉ gửi nhóm.
    // Trả {ok:true, account} hoặc {ok:false, error, status, ...} (age_change_denied / age_blocked / unauthorized…).
    async setAgeBand(ageBand) { return api.setAgeGroup(ageBand); },
    async setAgeGroup(ageBand) {
      const band = String(ageBand);
      let a = await ensureAccess(); check();
      if (!a.ok) return a;
      let r = await post('/v1/account/age', { accessToken: a.token, ageBand: band }); check();
      if (!r.ok && r.status === 401) {           // access hết hạn sớm → làm mới một lần rồi thử lại (như join)
        access = null;
        a = await ensureAccess(); check();
        if (!a.ok) return a;
        r = await post('/v1/account/age', { accessToken: a.token, ageBand: band }); check();
      }
      if (!r.ok) return r;
      const account = (r.body && r.body.account) || (saved && saved.account) || null;
      if (saved && saved.refreshToken) save(saved.refreshToken, account, true);   // giữ token mới hơn nếu tab khác vừa xoay vòng
      return { ok: true, account };
    },
    // D0-15C: gửi yêu cầu xoá tài khoản (chỉ là YÊU CẦU — không đăng xuất, không xoá kho trên máy). Body ĐÚNG
    // {accessToken}: không email, không số điện thoại, không lý do. 401 → bỏ access, làm mới MỘT lần rồi thử lại.
    // Trả {ok:true, already, request} | đối tượng lỗi chuẩn của post() ({ok:false, error, status, retryAfterS}).
    async requestDeletion() {
      let a = await ensureAccess(); check();
      if (!a.ok) return a;
      let r = await post('/v1/account/delete-request', { accessToken: a.token }); check();
      if (!r.ok && r.status === 401) {
        access = null;
        a = await ensureAccess(); check();
        if (!a.ok) return a;
        r = await post('/v1/account/delete-request', { accessToken: a.token }); check();
      }
      if (!r.ok) return r;
      // C-6: yêu cầu ĐÃ gửi (kể cả 'already') → ghi mốc {accountId, at} để lần 401 sau đó hiện lời "đã bị xoá".
      writeDeletionMarker(saved && saved.account ? saved.account.id : null);
      return { ok: true, already: !!(r.body && r.body.already), request: (r.body && r.body.request) || null };
    },
    async recover(code) {
      const r = await post('/v1/auth/recover', { code: String(code || ''), deviceId: deviceId() }); check();
      if (!r.ok) return r;
      keepAccess(r.body);
      save(r.body.refreshToken, r.body.account);
      clearDeletionMarker();   // C-6: khôi phục được tài khoản → mốc "đã xin xoá" không còn đúng
      return { ok: true, account: r.body.account };
    },
    // ---- D2-4 (§2.8, §2.11): Google + mã khôi phục + huy hiệu. Mọi hàm KHÔNG ném; máy chủ là trọng tài. ----
    // GET công khai, KHÔNG cần (và không được) làm mới access: {ok, google: clientId|null}.
    async authOptions() {
      const r = await req('GET', '/v1/auth/options'); check();
      if (!r.ok) return r;
      const g = r.body && r.body.google;
      return { ...r, google: typeof g === 'string' && g ? g : null };
    },
    async googleLink(idToken) {
      const r = await authed('POST', '/v1/auth/google/link', { idToken: String(idToken || '') }, false); check();
      if (!r.ok) return r;
      return { ...r, linked: !!(r.body && r.body.linked), already: !!(r.body && r.body.already) };
    },
    // Y như /v1/auth/recover: lưu access (RAM) + refresh/account vào kho, xoá mốc "đã xin xoá" của tài khoản cũ.
    async googleLogin(idToken) {
      const r = await post('/v1/auth/google/login', { idToken: String(idToken || ''), deviceId: deviceId() }); check();
      if (!r.ok) return r;
      keepAccess(r.body);
      save(r.body.refreshToken, r.body.account);
      clearDeletionMarker();
      return { ok: true, status: r.status, body: r.body, account: r.body.account };
    },
    async googleUnlink() {
      const r = await authed('POST', '/v1/auth/google/unlink', {}, false); check();
      return r.ok ? { ...r, linked: false } : r;
    },
    async rotateRecovery() {
      const r = await authed('POST', '/v1/auth/recovery/rotate', {}, false); check();
      if (!r.ok) return r;
      return { ...r, recoveryCode: String((r.body && r.body.recoveryCode) || '') };
    },
    // progress = object ĐÃ parse của hp3d.progress.v1 (dữ liệu client, máy chủ tự kẹp trần). Bearer, không nhét token vào body.
    async importBadges(progress) {
      const r = await authed('POST', '/v1/account/badges/import', { progress }, true); check();
      if (!r.ok) return r;
      const b = r.body || {};
      return { ...r, badges: Array.isArray(b.badges) ? b.badges : [], imported: !!b.imported };
    },
    async badges() {
      const r = await authed('GET', '/v1/account/badges', undefined, true); check();
      if (!r.ok) return r;
      const b = r.body || {};
      return { ...r, badges: Array.isArray(b.badges) ? b.badges : [], importedAt: b.importedAt || null };
    },
    refresh, ensureAccess,
    // D1-13: token còn hạn cho lớp HTTP xã hội (js/net/social.js) — tự làm mới; hỏng/không có tài khoản → null.
    async accessToken() {
      try { const a = await ensureAccess(); check(); return a && a.ok && a.token ? a.token : null; }
      catch (e) { return null; }
    },
    // Xin vé vào (hoặc vị trí hàng chờ). tier = TIER đồ hoạ (máy chủ chỉ ghi nhận).
    // D1-13: opts = { meet, place } — chỉ gửi khi có (hash mời #meet/#khu ở lần vào đầu tiên); máy chủ tự quyết định.
    async join(tier, opts) {
      const o = opts && typeof opts === 'object' ? opts : {};
      const extra = {};
      if (o.meet != null && String(o.meet) !== '') extra.meet = String(o.meet);
      if (o.place != null && String(o.place) !== '') extra.place = String(o.place);
      let a = await ensureAccess(); check();
      if (o.signal?.aborted) return { ok: false, error: 'cancelled' };
      if (!a.ok) return a;
      let r = await post('/v1/join', { accessToken: a.token, proto: PROTO_VERSION, tier: tier | 0, ...extra }, o.signal); check();
      if (!r.ok && r.status === 401) {                  // access hết hạn sớm (máy chủ khởi động lại với khoá mới…) → làm mới 1 lần
        access = null;
        a = await ensureAccess(); check();
        if (!a.ok) return a;
        if (o.signal?.aborted) return { ok: false, error: 'cancelled' };
        r = await post('/v1/join', { accessToken: a.token, proto: PROTO_VERSION, tier: tier | 0, ...extra }, o.signal); check();
      }
      if (!r.ok) return r;
      if (r.body.queue) return { ok: true, queue: r.body.queue };
      if (!r.body.ticket) return { ok: false, error: 'bad_response' };
      return { ok: true, ticket: r.body.ticket, spawnHint: r.body.spawnHint || null, serverTime: r.body.serverTime };
    },
    forget() { if (generation !== 0) return; access = null; save(null); },
    dispose,
  };
  // All public async commands settle promptly on teardown, including a pending
  // lock, SDK import or JSON provider which never observes cancellation.
  for (const [name, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(api))) {
    const method = descriptor.value;
    if (typeof method !== 'function' || name === 'dispose' || name === 'forget') continue;
    api[name] = async (...args) => {
      if (generation !== 0) return name === 'accessToken' ? null : disposedResult();
      try { const result = await wait(method(...args)); check(); return result; }
      catch (error) { if (generation !== 0 || error === DISPOSED) return name === 'accessToken' ? null : disposedResult(); throw error; }
    };
  }
  return api;
}
