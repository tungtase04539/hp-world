// node --test --import ./tests/net/register.mjs tests/net/session_stale_store_logout.test.mjs
// REFRESH-STALE-STORE-LOGOUT: localStorage.setItem ném lỗi (quota/bị chặn) trong khi getItem vẫn chạy.
// Trước bản sửa: save() nuốt lỗi, token mới chỉ nằm trong RAM còn kho giữ token CŨ; lần refresh sau
// syncFromStore() nhận lại token cũ, gửi nó sau > 30 s → máy chủ coi là dùng lại → thu hồi MỌI token
// (server/src/api/auth.js, refresh_reused) → mất tài khoản. Sau bản sửa: kho chỉ được nhận khi nó khác
// cả RAM lẫn bản kho tab này đã biết (storeSeen) — tức do tab khác ghi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSession } from '../../js/net/session.js';

const ORIGIN = 'https://hp.test';
const STORE = 'hp3d.mp.v1';

// ---- localStorage dùng chung cho mọi "tab"; failWrites giả lập setItem ném lỗi, getItem vẫn chạy ----
const mem = new Map();
let failWrites = false;
const storage = {
  getItem(k) { return mem.has(String(k)) ? mem.get(String(k)) : null; },
  setItem(k, v) { if (failWrites) throw new Error('QuotaExceededError'); mem.set(String(k), String(v)); },
  removeItem(k) { if (failWrites) throw new Error('QuotaExceededError'); mem.delete(String(k)); },
  clear() { mem.clear(); },
  key(i) { return [...mem.keys()][i] ?? null; },
  get length() { return mem.size; },
};
try {
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
} catch (e) {
  globalThis.localStorage = storage;
}

function putStore(rt, account) {
  const prev = failWrites;
  failWrites = false;
  localStorage.setItem(STORE, JSON.stringify({ [ORIGIN]: { refreshToken: rt, account } }));
  failWrites = prev;
}
function getStore() {
  try { return JSON.parse(localStorage.getItem(STORE) || '{}')[ORIGIN] || null; } catch (e) { return null; }
}

// ---- máy chủ giả lập đúng luật server/src/api/auth.js: 409 refresh_race trong 30 s, 401 refresh_reused sau đó ----
function makeServer() {
  let now = 1_000_000, seq = 0;
  const account = { id: 'acc-1', kind: 'guest', nickname: 'na', discriminator: '0001', displayName: 'Bé Na' };
  const tokens = new Map();                        // token → {accountId, revokedAt, rotatedAt}
  const srv = {
    account, reused: 0, refreshCalls: [], lastIssued: null,
    issue() { const t = 'R' + (++seq); tokens.set(t, { accountId: account.id, revokedAt: null, rotatedAt: null }); return t; },
    kill(t) { const x = tokens.get(t); if (x) x.revokedAt = now; },                            // thu hồi KHÔNG xoay vòng
    isLive(t) { const x = tokens.get(t); return !!(x && x.revokedAt == null); },
    advance(ms) { now += ms; },
  };
  const sessBody = (rt) => {
    const at = 'A' + (++seq);
    return { accessToken: at, accessExpiresIn: 900, refreshToken: rt, refreshExpiresAt: new Date(0).toISOString(), account };
  };
  srv.handle = (path, body) => {
    if (path === '/v1/auth/refresh') {
      const tok = body.refreshToken;
      srv.refreshCalls.push(tok);
      const t = tokens.get(tok);
      if (!t) return { status: 401, body: { error: 'unauthorized' } };
      if (t.revokedAt != null) {
        if (t.rotatedAt != null) {
          if (now - t.rotatedAt < 30000) return { status: 409, body: { error: 'refresh_race' } };
          srv.reused++;
          for (const v of tokens.values()) if (v.accountId === t.accountId && v.revokedAt == null) v.revokedAt = now;
          return { status: 401, body: { error: 'refresh_reused' } };
        }
        return { status: 401, body: { error: 'unauthorized' } };
      }
      t.revokedAt = now; t.rotatedAt = now;
      const next = srv.issue();
      srv.lastIssued = next;
      return { status: 200, body: sessBody(next) };
    }
    return { status: 404, body: { error: 'not_found' } };
  };
  return srv;
}

function installFetch(srv) {
  globalThis.fetch = async (url, init) => {
    const path = String(url).replace(ORIGIN, '');
    const out = srv.handle(path, init && init.body ? JSON.parse(init.body) : {});
    if (srv.failPersist) { failWrites = true; srv.failPersist = false; } // SESS1: fail the response write, after the durable send marker.
    return {
      ok: out.status >= 200 && out.status < 300,
      status: out.status,
      headers: { get: () => null },
      async json() { return out.body || {}; },
    };
  };
}

function mkSession() { return createSession({ http: ORIGIN, origin: ORIGIN }); }

test('setItem hỏng: lần refresh sau dùng token trong RAM, không nhận lại token cũ trong kho', async () => {
  mem.clear(); failWrites = false;
  const srv = makeServer();
  const r0 = srv.issue();
  putStore(r0, srv.account);
  const A = mkSession();
  installFetch(srv);

  srv.failPersist = true;                          // token xoay vòng vẫn về nhưng save() không ghi được kho
  const a1 = await A.refresh();
  assert.equal(a1.ok, true, 'refresh đầu vẫn thành công nhờ RAM: ' + JSON.stringify(a1));
  const r1 = srv.lastIssued;
  failWrites = false;

  assert.equal(getStore().refreshToken, r0, 'kho vẫn giữ token cũ vì lần ghi thất bại (đúng giả lập)');

  srv.advance(60_000);                             // gửi lại r0 lúc này = refresh_reused
  const a2 = await A.refresh();
  assert.equal(a2.ok, true, 'phải refresh bằng token trong RAM, không nhận lại r0: ' + JSON.stringify(a2));
  assert.equal(srv.reused, 0, 'máy chủ không được thấy refresh_reused');
  assert.deepEqual(srv.refreshCalls, [r0, r1], 'không được gửi lại token đã xoay vòng');
  assert.ok(srv.isLive(getStore().refreshToken), 'lần ghi sau thành công phải lưu token mới');
  assert.equal(A.hasAccount, true);
});

test('401 khi lần ghi token mới thất bại: kho cũ KHÔNG phải bản mới hơn', async () => {
  mem.clear(); failWrites = false;
  const srv = makeServer();
  const r0 = srv.issue();
  putStore(r0, srv.account);
  const A = mkSession();
  installFetch(srv);

  srv.failPersist = true;
  const a1 = await A.refresh();                    // r0 → r1; kho vẫn r0
  assert.equal(a1.ok, true, JSON.stringify(a1));
  const r1 = srv.lastIssued;

  srv.kill(r1);                                    // token trong RAM bị thu hồi (máy chủ đổi khoá/khởi động lại)
  srv.advance(60_000);
  failWrites = false;                              // SESS1: permit the next send marker; the stored token is still stale.
  const a2 = await A.refresh();                    // 401 cho r1; kho vẫn r0 — không được nhận r0 rồi gửi lại
  assert.equal(a2.ok, false);
  assert.equal(a2.status, 401);
  assert.equal(a2.error, 'unauthorized', 'không được biến thành refresh_reused: ' + JSON.stringify(a2));
  assert.equal(srv.reused, 0, 'không được để máy chủ thấy refresh_reused');
  assert.deepEqual(srv.refreshCalls, [r0, r1], 'chỉ gửi mỗi token một lần');
  assert.equal(A.hasAccount, false, 'token hỏng hẳn → cần mã khôi phục (kho cũ không được hồi sinh)');
});

test('đã nhận token của tab khác rồi ghi hỏng: không nhận lại token vừa xoay vòng từ kho', async () => {
  mem.clear(); failWrites = false;
  const srv = makeServer();
  const x = srv.issue();
  putStore(x, srv.account);
  const A = mkSession();
  installFetch(srv);

  const y = srv.issue();                           // "tab khác" xoay vòng và ghi được token mới
  putStore(y, srv.account);

  srv.failPersist = true;
  const a1 = await A.refresh();                    // nhận y từ kho, y → z, nhưng ghi z thất bại
  assert.equal(a1.ok, true, JSON.stringify(a1));
  const z = srv.lastIssued;
  assert.equal(srv.refreshCalls[0], y, 'phải nhận token tab khác vừa ghi');
  failWrites = false;

  assert.equal(getStore().refreshToken, y, 'kho còn y vì lần ghi z thất bại (đúng giả lập)');
  srv.advance(60_000);                             // gửi lại y lúc này = refresh_reused
  const a2 = await A.refresh();
  assert.equal(a2.ok, true, 'phải dùng z trong RAM: ' + JSON.stringify(a2));
  assert.equal(srv.reused, 0, 'y đã bị xoay vòng, không được gửi lại');
  assert.deepEqual(srv.refreshCalls, [y, z], 'không được gửi lại token đã xoay vòng');
  assert.ok(srv.isLive(getStore().refreshToken));
});

test('tab khác ghi được token mới sau khi lần ghi của ta hỏng: vẫn nhận token đó', async () => {
  mem.clear(); failWrites = false;
  const srv = makeServer();
  const r0 = srv.issue();
  putStore(r0, srv.account);
  const A = mkSession();
  installFetch(srv);

  srv.failPersist = true;
  const a1 = await A.refresh();                    // r0 → r1; kho vẫn r0
  assert.equal(a1.ok, true, JSON.stringify(a1));
  failWrites = false;

  const rx = srv.issue();                          // token sống do "tab khác" ghi vào kho
  putStore(rx, srv.account);
  srv.advance(60_000);
  const a2 = await A.refresh();
  assert.equal(a2.ok, true, JSON.stringify(a2));
  assert.deepEqual(srv.refreshCalls.slice(0, 2), [r0, rx], 'phải nhận token mới do tab khác ghi');
  assert.equal(srv.reused, 0);
  assert.ok(srv.isLive(getStore().refreshToken));
});
