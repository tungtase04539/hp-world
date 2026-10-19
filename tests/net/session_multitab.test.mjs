// node --test tests/net/session_multitab.test.mjs — NET-REFRESH-MULTITAB: nhiều tab dùng chung localStorage
// `hp3d.mp.v1`, refresh token XOAY VÒNG mỗi lần dùng. Tab giữ token cũ trong RAM không được gửi lại token đã bị
// thu hồi (> 30 s sau khi xoay vòng → máy chủ thu hồi CẢ tài khoản, 401 refresh_reused), và không được xoá kho
// khi tab khác vừa ghi token mới hơn. Máy chủ giả lập đúng luật server/src/api/auth.js:214-223.
// Bản CŨ: tab B refresh sau 60 s → 401 refresh_reused + save(null) xoá kho → cả hai tab mất tài khoản.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSession } from '../../js/net/session.js';

const ORIGIN = 'https://hp.test';
const STORE = 'hp3d.mp.v1';

// ---- localStorage dùng chung cho mọi "tab" trong tiến trình ----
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

function putStore(rt, account) {
  localStorage.setItem(STORE, JSON.stringify({ [ORIGIN]: { refreshToken: rt, account } }));
}
function getStore() {
  try { return JSON.parse(localStorage.getItem(STORE) || '{}')[ORIGIN] || null; } catch (e) { return null; }
}

// ---- máy chủ giả lập: xoay vòng token, 409 refresh_race trong 30 s, 401 refresh_reused sau đó ----
function makeServer() {
  let now = 1_000_000, seq = 0;
  const account = { id: 'acc-1', kind: 'guest', nickname: 'na', discriminator: '0001', displayName: 'Bé Na' };
  const tokens = new Map();                        // token → {accountId, revokedAt, rotatedAt}
  const access = new Map();                        // accessToken → accountId
  const srv = {
    account, reused: 0, refreshCalls: [], onRefresh: null,
    issue() { const t = 'R' + (++seq); tokens.set(t, { accountId: account.id, revokedAt: null, rotatedAt: null }); return t; },
    kill(t) { const x = tokens.get(t); if (x) x.revokedAt = now; },                            // thu hồi KHÔNG xoay vòng
    isLive(t) { const x = tokens.get(t); return !!(x && x.revokedAt == null); },
    advance(ms) { now += ms; },
  };
  const sessBody = (rt) => {
    const at = 'A' + (++seq);
    access.set(at, account.id);
    return { accessToken: at, accessExpiresIn: 900, refreshToken: rt, refreshExpiresAt: new Date(0).toISOString(), account };
  };
  srv.handle = (path, body) => {
    if (path === '/v1/auth/guest') return { status: 200, body: { ...sessBody(srv.issue()), recoveryCode: 'RECOVERYCODE1' } };
    if (path === '/v1/auth/refresh') {
      const tok = body.refreshToken;
      srv.refreshCalls.push(tok);
      if (srv.onRefresh) { const o = srv.onRefresh(tok); if (o) return o; }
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
      return { status: 200, body: sessBody(srv.issue()) };
    }
    if (path === '/v1/join') {
      if (!access.has(body.accessToken)) return { status: 401, body: { error: 'unauthorized' } };
      return { status: 200, body: { ticket: 'ticket-' + (++seq), spawnHint: null, serverTime: 123 } };
    }
    return { status: 404, body: { error: 'not_found' } };
  };
  return srv;
}

function installFetch(srv) {
  globalThis.fetch = async (url, init) => {
    const path = String(url).replace(ORIGIN, '');
    const out = srv.handle(path, init && init.body ? JSON.parse(init.body) : {});
    return {
      ok: out.status >= 200 && out.status < 300,
      status: out.status,
      headers: { get: () => null },
      async json() { return out.body || {}; },
    };
  };
}

function mkSession() { return createSession({ http: ORIGIN, origin: ORIGIN }); }

test('hai tab: tab cũ nhận token mới trong kho, không bị thu hồi tài khoản', async () => {
  mem.clear();
  const srv = makeServer();
  const r0 = srv.issue();
  putStore(r0, srv.account);
  const A = mkSession();
  const B = mkSession();                            // B đọc r0 lúc tạo, giữ trong RAM
  installFetch(srv);

  const a1 = await A.refresh();
  assert.equal(a1.ok, true, JSON.stringify(a1));    // A: r0 → r1, ghi r1 vào kho

  srv.advance(60_000);                              // quá 30 s: dùng lại r0 sẽ bị coi là tấn công
  const b1 = await B.refresh();
  assert.equal(b1.ok, true, 'tab B phải nhận token mới từ kho, không gửi lại r0: ' + JSON.stringify(b1));
  assert.equal(srv.reused, 0, 'máy chủ không được thấy refresh_reused');

  srv.advance(16 * 60_000);
  const a2 = await A.refresh();
  assert.equal(a2.ok, true, 'tab A 16 phút sau vẫn refresh được: ' + JSON.stringify(a2));
  assert.equal(srv.reused, 0, 'máy chủ không được thấy refresh_reused');
  const dup = srv.refreshCalls.filter((t, i) => srv.refreshCalls.indexOf(t) !== i);
  assert.deepEqual(dup, [], 'không tab nào được gửi lại token đã xoay vòng: [' + srv.refreshCalls.join(',') + ']');
  const st = getStore();
  assert.ok(st && st.refreshToken && srv.isLive(st.refreshToken), 'kho phải còn token sống');

  const j = await B.join(1);
  assert.equal(j.ok, true, JSON.stringify(j));
  assert.ok(j.ticket);
  assert.equal(B.hasAccount, true);
  assert.equal(B.displayName, 'Bé Na');
});

test('hai tab refresh cùng một lúc: cả hai đều thành công (bên thua 409 đọc lại kho)', async () => {
  mem.clear();
  const srv = makeServer();
  putStore(srv.issue(), srv.account);
  const A = mkSession();
  const B = mkSession();
  installFetch(srv);

  const [ra, rb] = await Promise.all([A.refresh(), B.refresh()]);
  assert.equal(ra.ok, true, 'A: ' + JSON.stringify(ra));
  assert.equal(rb.ok, true, 'B: ' + JSON.stringify(rb));

  srv.advance(60_000);
  const ra2 = await A.refresh();
  const rb2 = await B.refresh();
  assert.equal(ra2.ok, true, 'A lần 2: ' + JSON.stringify(ra2));
  assert.equal(rb2.ok, true, 'B lần 2: ' + JSON.stringify(rb2));
  assert.equal(srv.reused, 0);
  assert.ok(srv.isLive(getStore().refreshToken));
});

test('409 refresh_race: chờ rồi đọc lại kho, không gửi lại token cũ', async () => {
  mem.clear();
  const srv = makeServer();
  const x = srv.issue();
  const y = srv.issue();                            // token mới do "tab khác" xoay vòng ra
  putStore(x, srv.account);
  const A = mkSession();
  installFetch(srv);
  srv.onRefresh = (tok) => {
    if (tok !== x) return null;
    putStore(y, srv.account);                       // tab khác vừa ghi token mới trong lúc ta chờ
    return { status: 409, body: { error: 'refresh_race' } };
  };

  const r = await A.refresh();
  assert.equal(r.ok, true, 'phải thử lại bằng token trong kho: ' + JSON.stringify(r));
  assert.deepEqual(srv.refreshCalls.slice(0, 2), [x, y]);
  assert.equal(srv.reused, 0);
  assert.ok(srv.isLive(getStore().refreshToken));
});

test('401 khi kho đã có token mới hơn: giữ nguyên kho, không xoá đăng nhập của tab khác', async () => {
  mem.clear();
  const srv = makeServer();
  const x = srv.issue();
  const y = srv.issue();                            // token sống của "tab khác"
  srv.kill(x);                                      // x bị thu hồi (không xoay vòng) → 401
  putStore(x, srv.account);
  const A = mkSession();
  installFetch(srv);
  srv.onRefresh = (tok) => {
    if (tok !== x) return null;
    putStore(y, srv.account);                       // tab khác ghi token mới trong lúc request 401 đang bay
    return null;                                    // để máy chủ trả 401 cho x
  };

  const r = await A.refresh();
  assert.equal(r.ok, true, 'nhận token mới rồi thử lại: ' + JSON.stringify(r));
  const st = getStore();
  assert.ok(st && st.refreshToken && st.refreshToken !== x, 'kho không được bị xoá');
  assert.ok(srv.isLive(st.refreshToken));
  assert.equal(A.hasAccount, true);
});

test('401 khi kho vẫn giữ đúng token hỏng: xoá kho, hasAccount = false (hành vi cũ)', async () => {
  mem.clear();
  const srv = makeServer();
  const x = srv.issue();
  srv.kill(x);
  putStore(x, srv.account);
  const A = mkSession();
  installFetch(srv);

  const r = await A.refresh();
  assert.equal(r.ok, false);
  assert.equal(r.status, 401);
  assert.equal(r.error, 'unauthorized');
  assert.equal(getStore(), null, 'kho phải bị xoá khi chính token của tab này hỏng');
  assert.equal(A.hasAccount, false);
});

test('một tab: guest → refresh → join giữ nguyên hành vi', async () => {
  mem.clear();
  const srv = makeServer();
  installFetch(srv);
  const A = mkSession();

  const g = await A.guest('Na', '');
  assert.equal(g.ok, true, JSON.stringify(g));
  assert.equal(g.recoveryCode, 'RECOVERYCODE1');
  assert.ok(getStore() && getStore().refreshToken);

  const r = await A.refresh();
  assert.equal(r.ok, true, JSON.stringify(r));
  const j = await A.join(1);
  assert.equal(j.ok, true, JSON.stringify(j));
  assert.ok(j.ticket);
  assert.equal(A.account.displayName, 'Bé Na');
});
