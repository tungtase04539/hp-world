// social/friends.js — OWNER: D1-9. Bạn bè phía máy chủ: mời trà đá, mã kết bạn trao tay, hiện diện (DOT1_SPEC §0.1,
// §2.7, §2.8).
//
// Nguyên tắc (spec §0): MÁY CHỦ là trọng tài. Mọi thứ dưới đây đọc từ CSDL + đồng hồ + vị trí đã kiểm của máy chủ,
// không bao giờ tin nhóm tuổi / mức / "tôi là bạn của X" do client gửi. Đầu vào lạ = đóng (fail closed): không có
// cache thì fnoOf() = 0, byFno() = null, prefsOf() = { showArea: false, showOnline: false, teaInvites: false } (đóng — vòng sửa 1).
//
// Ba nhóm việc:
//   1. Bộ nhớ đệm RAM cho tài khoản ĐANG ONLINE (nạp ở social.onAdmit, bỏ ở social.onLeave). list()/isFriend() vẫn
//      đọc CSDL khi tài khoản không online (D1-11 gọi isFriend() cho /v1/join trước khi có phiên).
//   2. Trà đá: ACTION TEA_INVITE / TEA_ANSWER. Sau điểm OK KHÔNG còn kết quả nào làm lộ tuổi / tuỳ chọn của người
//      nhận: lời mời "câm" vẫn tính vào giới hạn và vẫn EXPIRED như bị lờ đi (§0.1).
//   3. Mã kết bạn 8 ký tự Crockford: chỉ lưu sha256, dùng một lần, trần 18+ ↔ dưới 18, xác nhận của trẻ, cảnh báo chủ.
//
// EVENT FRIEND luôn đi kèm fno mà NGƯỜI NHẬN dùng cho người được nói tới (client khoá danh sách bạn theo fno của mình),
// và chỉ gửi cho kết nối đã CAPS (§2.8). Mã trà đá (inviteId) chỉ trong RAM, không ghi CSDL (§0.1 luật 11).
import crypto from 'node:crypto';
import { jwtVerify } from 'jose';
import { Writer, encodeEvent } from '../../../js/shared/codec.js';
import { ACTION, ACTION_RESULT, API_ERR, CAPS, EVENT, FRIEND_KIND, TEA_KIND } from '../../../js/shared/protocol.js';
import { SPAWNS, nearestSpawn } from '../../../js/shared/spawns.js';
import { canDm, canFreeDm, canFriendByCode, canFriendByTea, readsFree, teaInviteAllowed } from '../../../js/shared/trust.js';
import { isAgeBand, msUntilVnMidnight, vnDayKey } from '../../../js/shared/safety.js';
import { httpError } from '../http/router.js';
import { gateActor } from '../http/actor_gate.js';
import { isUuid } from '../chat/util.js';
import { createKeyedLimiter, ipKey, isExemptIp } from '../game/ratelimit.js';

// Crockford base32 — không có I, L, O, U (dễ đọc nhầm 1/0). Mã thô chỉ sống trong một lần trả lời HTTP.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const MAX_FNO = 65535;
const MAX_INVITE_ID = 0x7fffffff;
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const AREA_TICK_MS = 30_000;          // §2.8: khu của một người đổi → AREA, kiểm 30 s/lần
const CODE_PURGE_MS = 6 * HOUR_MS;    // dọn friend_codes hết hạn > 1 ngày, mỗi 6 giờ
const TEA_SWEEP_MS = 1000;            // lời mời hết hạn → EVENT TEA EXPIRED cho người mời

// Mã lỗi nội bộ của add()/addRows() — trùng tên API_ERR khi lên tới HTTP.
const FRIEND_DENIED = 'friend_denied';
const FRIEND_LIMIT = 'friend_limit';
const FRIEND_EXISTS = 'friend_exists';

// Gói một lỗi "huỷ giao dịch" để db.tx ROLLBACK rồi trả đúng mã cho người gọi.
const rollback = (error) => Object.assign(new Error('friend rollback: ' + error), { friendError: error });

// Chuẩn hoá mã người chơi gõ: bỏ khoảng trắng/gạch, viết hoa, I/L → 1, O → 0 (Crockford). Sai độ dài / ký tự lạ → null
// (vẫn là "mã sai" và tính một lần nhập sai — KHÔNG phải lỗi định dạng riêng, để không lộ gì thêm).
function normalizeCode(raw) {
  const s = String(raw ?? '').replace(/[\s-]+/g, '').toUpperCase().replace(/[IL]/g, '1').replace(/O/g, '0');
  if (s.length !== 8) return null;
  for (const ch of s) if (!ALPHABET.includes(ch)) return null;
  return s;
}
const hashCode = (code) => crypto.createHash('sha256').update(String(code), 'utf8').digest();
// 'XXXX-XXXX' cho người chơi đọc/chép.
const displayCode = (code) => code.slice(0, 4) + '-' + code.slice(4);

// Bốc lại tới khi mã có ≥ 2 chữ số VÀ ≥ 2 chữ cái, và KHÔNG có dạng "4 chữ + 4 số" (hay ngược lại) — đúng dạng mà bộ
// lọc chat nhận ra là mã (§0.1). Vòng lặp gần như luôn đạt ngay lần đầu.
function randomCode() {
  for (let attempt = 0; attempt < 1000; attempt++) {
    let s = '';
    for (let i = 0; i < 8; i++) s += ALPHABET[crypto.randomInt(0, ALPHABET.length)];
    const digits = [...s].filter((ch) => ch >= '0' && ch <= '9').length;
    if (digits < 2 || 8 - digits < 2) continue;
    const letters4 = (x) => /^[A-Z]{4}$/.test(x);
    const digits4 = (x) => /^[0-9]{4}$/.test(x);
    const head = s.slice(0, 4), tail = s.slice(4);
    if ((letters4(head) && digits4(tail)) || (digits4(head) && letters4(tail))) continue;
    return s;
  }
  return null;
}

const pairKey = (a, b) => (a < b ? a + '\u0000' + b : b + '\u0000' + a);
const dirKey = (from, to) => from + '\u0000' + to;
// Đầu ngày Việt Nam (UTC+7) chứa ms — dùng cho các trần "mỗi ngày" trong RAM/CSDL.
const vnDayStartMs = (ms) => ms + msUntilVnMidnight(ms) - DAY_MS;

export function register(app, social) {
  const log = app.log.child({ mod: 'friends' });
  const db = app.db;
  const cfg = app.config.social || {};
  const friendsMax = Math.max(1, Number(cfg.friendsMax) || 200);
  const teaRadiusM = Number(cfg.teaRadiusM) || 6;
  const teaGapS = Math.max(0, Number(cfg.teaGapS) || 0);
  const teaPerDay = Math.max(1, Number(cfg.teaPerDay) || 20);
  const teaTtlS = Math.max(1, Number(cfg.teaTtlS) || 60);
  const teaDeclineCooldownH = Math.max(0, Number(cfg.teaDeclineCooldownH) || 0);
  const codeTtlS = Math.max(1, Number(cfg.codeTtlS) || 600);
  const codePerDay = Math.max(1, Number(cfg.codePerDay) || 5);
  const codeFailsPerH = Math.max(1, Number(cfg.codeFailsPerH) || 5);
  // Trần bạn dưới 18 qua mã: cấu hình thiếu/rác → mặc định 5 của §2.6 (KHÔNG phải 0: 0 sẽ khoá mọi kết bạn
  // người lớn ↔ trẻ vì một lỗi cấu hình, trong khi 5 là giá trị chủ dự án đã chốt).
  const codeMinorFriendsMax = Number.isFinite(Number(cfg.codeMinorFriendsMax)) ? Math.max(0, Number(cfg.codeMinorFriendsMax)) : 5;

  const now = () => Number(app.nowMs());
  const sessionsSvc = () => (app.has('sessions') ? app.get('sessions') : null);
  const chatSvc = () => (app.has('chat') ? app.get('chat') : null);
  const trustSvc = () => (app.has('trust') ? app.get('trust') : null);
  const alertsSvc = () => (app.has('alerts') ? app.get('alerts') : null);
  // Công tắc từng tính năng (§0.1): đọc LÚC CHẠY; dịch vụ thiếu/lỗi = tắt (đóng an toàn).
  const switchOn = (name) => {
    try { return trustSvc()?.switch(name) === true; } catch { return false; }
  };
  const alert = (kind, text) => {
    const a = alertsSvc();
    if (!a || typeof a.send !== 'function') return;
    try { const p = a.send(kind, text); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch { /* never break a call for an alert */ }
  };

  // ---- gửi EVENT (Writer dùng chung: encode rồi gửi NGAY, không giữ view qua lần encode khác) ------------------------
  const w = new Writer(64);
  function sendEvent(session, type, args) {
    if (!session || !session.conn) return false;
    social.send(session, encodeEvent(w, type, args));
    return true;
  }
  // EVENT FRIEND/TEA chỉ tới kết nối đã CAPS (§2.8). Trả về false nếu không gửi.
  function sendSocial(session, type, args) {
    if (!session || !social.capsOn(session)) return false;
    return sendEvent(session, type, args);
  }
  // Đợt 2 §2.2: FRIEND_CHANNEL belongs to the CHANNELS bit — never send it to a connection that did not say it
  // understands channels (old clients would show a "friend" event with an unknown kind).
  const capsChannels = (s) => !!(s && s.conn && ((Number(s.caps) || 0) & CAPS.CHANNELS) !== 0);
  // The session's channel (bare test/old sessions → 1). The channel itself is assigned server-side (game/channels.js).
  const chanOf = (s) => { const k = Number(s && s.channel); return Number.isInteger(k) && k >= 1 ? k : 1; };
  // [6, fno, channel of `other`] — 0 = same channel as the recipient (§2.1 EVENT FRIEND args).
  function sendFriendChannel(to, fno, other) {
    if (!capsChannels(to)) return false;
    const ch = chanOf(other);
    return sendSocial(to, EVENT.FRIEND, [FRIEND_KIND.CHANNEL, fno, ch === chanOf(to) ? 0 : ch]);
  }

  // ---- bộ nhớ đệm RAM theo tài khoản ONLINE -----------------------------------------------------------------------
  // byFriend: friendId → { fno, via, since }; byFno: fno → { friendId, via }; prefs + nhóm tuổi đọc cùng lúc với danh
  // sách. Bản ghi chỉ tồn tại giữa onAdmit và onLeave; tài khoản offline luôn đọc thẳng CSDL.
  const caches = new Map();
  const lastArea = new Map();        // accountId → khu (nearestSpawn + 1, 0 = ẩn) đã gửi gần nhất
  const codeFails = new Map();       // accountId → mảng ms của các lần nhập mã SAI trong giờ qua (khoá nhập)

  function entry(accountId) {
    let e = caches.get(accountId);
    if (!e) {
      // chưa nạp = ĐÓNG (vòng sửa 1): không lộ hiện diện, không giao lời mời trà đá cho tới khi đọc được CSDL
      e = { byFriend: new Map(), byFno: new Map(), prefs: { showArea: false, showOnline: false, teaInvites: false }, band: null, loaded: false, loading: null };
      caches.set(accountId, e);
    }
    return e;
  }

  // Nạp lại toàn bộ danh sách bạn + tuỳ chọn từ CSDL. Lỗi → giữ trạng thái "chưa nạp" (mọi hàm đồng bộ trả mặc định
  // an toàn); lần gọi sau thử lại. `force` = nạp lại dù đã có (lúc vào mới, hoặc sau khi ghi).
  function loadCache(accountId, { force = false } = {}) {
    if (!db || !isUuid(accountId)) return Promise.resolve(null);
    const e = entry(accountId);
    if (e.loading) return e.loading;
    if (e.loaded && !force) return Promise.resolve(e);
    const p = (async () => {
      try {
        // Đọc TUẦN TỰ: PGlite chỉ có một kết nối, hai lệnh song song không đem lại gì mà lại dễ va với giao dịch khác.
        const rows = await db.query(`SELECT f.friend_id, f.fno, f.via, f.created_at FROM friends f
                      JOIN accounts a ON a.id = f.friend_id
                     WHERE f.account_id = $1 AND a.status <> 'deleted'`, [accountId]);
        const acc = await db.one('SELECT age_band, show_area, show_online, tea_invites, status FROM accounts WHERE id = $1', [accountId]);
        if (caches.get(accountId) !== e) return null;              // phiên đã kết thúc trong lúc đang đọc
        if (!acc || acc.status === 'deleted') { e.loaded = false; return null; }
        const byFriend = new Map(), byFno = new Map();
        for (const r of rows.rows) {
          byFriend.set(r.friend_id, { fno: Number(r.fno), via: r.via, since: r.created_at });
          byFno.set(Number(r.fno), { friendId: r.friend_id, via: r.via });
        }
        e.byFriend = byFriend;
        e.byFno = byFno;
        e.band = acc.age_band ?? null;
        e.prefs = {
          // dưới 16 (kể cả chưa khai) KHÔNG BAO GIỜ lộ khu, dù cột CSDL có true.
          showArea: acc.show_area === true && readsFree(acc.age_band),
          showOnline: acc.show_online !== false,
          teaInvites: acc.tea_invites !== false,
        };
        e.loaded = true;
      } catch (err) {
        e.loaded = false;
        log.warn('friends: loading the RAM cache failed — failing closed', { accountId, err: err.message });
      } finally {
        e.loading = null;
      }
      return e;
    })();
    e.loading = p;
    return p;
  }

  // Chờ lần nạp đang chạy (nếu có) rồi trả bản ghi hiện tại; null = không có trong cache (tài khoản offline).
  async function settled(accountId) {
    let e = caches.get(accountId);
    if (!e) return null;
    if (e.loading) { try { await e.loading; } catch { /* loadCache đã ghi log */ } e = caches.get(accountId); }
    return e || null;
  }

  function prefsOf(accountId) {
    const e = caches.get(accountId);
    if (!e || !e.loaded) return { showArea: false, showOnline: false, teaInvites: false };   // fail closed (vòng sửa 1)
    return {
      showArea: readsFree(e.band) && e.prefs.showArea === true,
      showOnline: e.prefs.showOnline !== false,
      teaInvites: e.prefs.teaInvites !== false,
    };
  }

  function fnoOf(accountId, friendId) {
    const e = caches.get(accountId);
    if (!e || !e.loaded) return 0;
    const f = e.byFriend.get(friendId);
    return f ? Number(f.fno) || 0 : 0;
  }

  function byFno(accountId, fno) {
    const e = caches.get(accountId);
    if (!e || !e.loaded) return null;
    const f = e.byFno.get(Number(fno));
    return f ? { friendId: f.friendId, via: f.via } : null;
  }

  // fno mà `accountId` dùng để gọi `friendId`, có dự phòng CSDL (dùng ở hiện diện khi cache bên kia chưa nạp xong).
  async function fnoFor(accountId, friendId) {
    const e = await settled(accountId);
    if (e && e.loaded) {
      const f = e.byFriend.get(friendId);
      return f ? Number(f.fno) || 0 : 0;
    }
    if (!db || !isUuid(accountId) || !isUuid(friendId)) return 0;
    const row = await db.one(`SELECT f.fno FROM friends f JOIN accounts a ON a.id = f.friend_id
      WHERE f.account_id = $1 AND f.friend_id = $2 AND a.status <> 'deleted'`, [accountId, friendId]);
    return row ? Number(row.fno) || 0 : 0;
  }

  // ---- đọc danh sách bạn --------------------------------------------------------------------------------------------
  async function list(accountId) {
    if (!db || !isUuid(accountId)) return [];
    const e = caches.get(accountId);
    if (e && e.loaded) {
      return [...e.byFriend].map(([friendId, f]) => ({ friendId, fno: Number(f.fno), via: f.via, since: f.since }));
    }
    const rows = (await db.query(`SELECT f.friend_id, f.fno, f.via, f.created_at FROM friends f
      JOIN accounts a ON a.id = f.friend_id
      WHERE f.account_id = $1 AND a.status <> 'deleted'`, [accountId])).rows;
    return rows.map((r) => ({ friendId: r.friend_id, fno: Number(r.fno), via: r.via, since: r.created_at }));
  }

  async function isFriend(a, b) {
    if (!db || !isUuid(a) || !isUuid(b) || a === b) return false;
    const e = caches.get(a);
    if (e && e.loaded) return e.byFriend.has(b);
    const row = await db.one(`SELECT 1 AS one FROM friends f JOIN accounts a ON a.id = f.friend_id
      WHERE f.account_id = $1 AND f.friend_id = $2 AND a.status <> 'deleted'`, [a, b]);
    return !!row;
  }

  async function countFriends(accountId) {
    const e = await settled(accountId);
    if (e && e.loaded) return e.byFriend.size;
    if (!db || !isUuid(accountId)) return 0;
    const row = await db.one(`SELECT count(*)::int AS n FROM friends f JOIN accounts a ON a.id = f.friend_id
      WHERE f.account_id = $1 AND a.status <> 'deleted'`, [accountId]);
    return Number(row?.n) || 0;
  }

  // fno → friendId cho các route HTTP (cache nếu online, ngược lại CSDL). Tài khoản bia mộ = không tồn tại.
  async function friendByFno(accountId, fno) {
    const n = Number(fno);
    if (!Number.isInteger(n) || n < 1 || n > MAX_FNO) return null;
    const e = caches.get(accountId);
    if (e && e.loaded) { const f = e.byFno.get(n); return f ? f.friendId : null; }
    if (!db || !isUuid(accountId)) return null;
    const row = await db.one(`SELECT f.friend_id FROM friends f JOIN accounts a ON a.id = f.friend_id
      WHERE f.account_id = $1 AND f.fno = $2 AND a.status <> 'deleted'`, [accountId, n]);
    return row ? row.friend_id : null;
  }

  // ---- ghi: thêm / bớt bạn ------------------------------------------------------------------------------------------
  // MỘT giao dịch (§2.8): khoá hai dòng accounts theo thứ tự id, kiểm ma trận tuổi + trần bạn + trần bạn nhỏ, cấp
  // fno = friend_seq + 1 mỗi bên, chèn HAI dòng. Chèn thiếu dòng nào (đua hai tab) → huỷ cả giao dịch.
  async function addRows(q, a, b, via) {
    const v = via === 'code' ? 'code' : via === 'tea' ? 'tea' : null;
    if (!v || !isUuid(a) || !isUuid(b) || a === b) return { ok: false, error: FRIEND_DENIED };
    const rows = (await q.query('SELECT id, age_band, status, friend_seq FROM accounts WHERE id IN ($1, $2) ORDER BY id FOR UPDATE', [a, b])).rows;
    const la = String(a).toLowerCase(), lb = String(b).toLowerCase();
    const A = rows.find((r) => String(r.id).toLowerCase() === la);
    const B = rows.find((r) => String(r.id).toLowerCase() === lb);
    if (!A || !B || A.status === 'deleted' || B.status === 'deleted') return { ok: false, error: FRIEND_DENIED };
    const bandA = A.age_band ?? null, bandB = B.age_band ?? null;
    if (v === 'tea' ? !canFriendByTea(bandA, bandB) : !canFriendByCode(bandA, bandB)) return { ok: false, error: FRIEND_DENIED };
    // Đã là bạn → ưu tiên friend_exists (kể cả khi đã đầy bạn, để câu trả lời ổn định).
    const dup = await q.one('SELECT 1 AS one FROM friends WHERE account_id = $1 AND friend_id = $2', [a, b]);
    if (dup) return { ok: false, error: FRIEND_EXISTS };
    const counts = (await q.query(`SELECT f.account_id, count(*)::int AS n FROM friends f JOIN accounts ac ON ac.id = f.friend_id
      WHERE f.account_id IN ($1, $2) AND ac.status <> 'deleted' GROUP BY f.account_id`, [a, b])).rows;
    const countOf = (id) => Number(counts.find((r) => String(r.account_id).toLowerCase() === String(id).toLowerCase())?.n) || 0;
    if (countOf(a) >= friendsMax || countOf(b) >= friendsMax) return { ok: false, error: FRIEND_LIMIT };
    // Trần bạn DƯỚI 18 qua mã của một tài khoản 18+ — đếm TRONG giao dịch đã khoá dòng (§0.1, D1-9 "Biên");
    // nhóm 16-17 cũng tính (dưới 18), không chỉ dưới 16.
    if (v === 'code') {
      const adult = bandA === '18+' && bandB !== '18+' ? a : bandB === '18+' && bandA !== '18+' ? b : null;
      if (adult) {
        const row = await q.one(`SELECT count(*)::int AS n FROM friends f JOIN accounts ac ON ac.id = f.friend_id
          WHERE f.account_id = $1 AND f.via = 'code' AND ac.status <> 'deleted'
            AND ac.age_band IS NOT NULL AND ac.age_band <> '18+'`, [adult]);
        if ((Number(row?.n) || 0) >= codeMinorFriendsMax) return { ok: false, error: FRIEND_DENIED };
      }
    }
    const seqA = Number(A.friend_seq) || 0, seqB = Number(B.friend_seq) || 0;
    if (seqA + 1 > MAX_FNO || seqB + 1 > MAX_FNO) return { ok: false, error: FRIEND_LIMIT };
    const ua = await q.one('UPDATE accounts SET friend_seq = $2 WHERE id = $1 RETURNING friend_seq', [a, seqA + 1]);
    const ub = await q.one('UPDATE accounts SET friend_seq = $2 WHERE id = $1 RETURNING friend_seq', [b, seqB + 1]);
    if (!ua || !ub) return { ok: false, error: FRIEND_DENIED };
    const fnoA = Number(ua.friend_seq), fnoB = Number(ub.friend_seq);
    const ins = await q.query(`INSERT INTO friends (account_id, friend_id, fno, via) VALUES ($1,$2,$3,$4), ($5,$6,$7,$8)
      ON CONFLICT DO NOTHING RETURNING account_id`, [a, b, fnoA, v, b, a, fnoB, v]);
    if ((ins.rows || []).length < 2) return { ok: false, error: FRIEND_EXISTS };
    const at = await q.one('SELECT created_at FROM friends WHERE account_id = $1 AND friend_id = $2', [a, b]);
    return { ok: true, fnoA, fnoB, bandA, bandB, since: at ? at.created_at : new Date(now()) };
  }

  async function add(a, b, via) {
    if (!db) return { ok: false, error: FRIEND_DENIED };
    let r;
    try {
      r = await db.tx(async (q) => {
        const out = await addRows(q, a, b, via);
        if (!out.ok) throw rollback(out.error);
        return out;
      });
    } catch (e) {
      if (e && e.friendError) return { ok: false, error: e.friendError };
      throw e;
    }
    // SAU commit: bộ nhớ đệm + sự kiện. Lỗi ở đây không được biến một tình bạn đã ghi thành lỗi cho người chơi.
    try { await afterAdd(a, b, via, r); } catch (e) { log.warn('friends: post-add events failed', { err: e.message }); }
    return { ok: true, fnoA: r.fnoA, fnoB: r.fnoB };
  }

  // Cập nhật cache của bên đang online. Nếu lần nạp đang chạy thì chờ nó xong rồi mới ghi đè (tránh kết quả cũ
  // ghi đè lên thay đổi vừa commit).
  async function cacheAdd(accountId, friendId, fno, via, since) {
    let e = await settled(accountId);
    if (!e) return;
    if (!e.loaded) { await loadCache(accountId); e = caches.get(accountId); if (!e || !e.loaded) return; }
    e.byFriend.set(friendId, { fno, via, since });
    e.byFno.set(fno, { friendId, via });
  }
  async function cacheRemove(accountId, friendId) {
    const e = await settled(accountId);
    if (!e) return;
    const f = e.byFriend.get(friendId);
    if (f) { e.byFriend.delete(friendId); e.byFno.delete(f.fno); }
  }

  // Khu hiện tại của một người, dạng "nearestSpawn + 1", 0 = không được lộ (§2.8: dưới 16 KHÔNG BAO GIỜ, show_area).
  function areaOf(session) {
    if (!session || !session.entity) return 0;
    if (!readsFree(session.ageBand ?? null)) return 0;
    if (!prefsOf(session.accountId).showArea) return 0;
    return nearestSpawn(session.entity.x, session.entity.z) + 1;
  }

  // Sau commit: EVENT FRIEND ADDED cho mỗi bên online + CAPS, rồi ONLINE của bên kia nếu đang online + hiện diện.
  async function afterAdd(a, b, via, res) {
    await cacheAdd(a, b, res.fnoA, via, res.since);
    await cacheAdd(b, a, res.fnoB, via, res.since);
    const viaArg = via === 'code' ? 1 : 0;
    const sA = social.sessionOf(a), sB = social.sessionOf(b);
    // Await lazy block hydration before acknowledging a new friendship. With a networked PG driver,
    // an immediate DM to an offline friend must not mistake an unfinished block read for NOT_FRIEND.
    const chat = chatSvc();
    if ((sA || sB) && typeof chat?.loadAccount === 'function') {
      await Promise.all([chat.loadAccount(a), chat.loadAccount(b)]);
    }
    // Chỉ hỏi danh sách chặn khi có ít nhất một bên đang online — chat.blocks() nạp lười và giữ RAM theo tài khoản.
    const blocked = sA || sB ? social.blocked(a, b) : false;
    if (sendSocial(sA, EVENT.FRIEND, [FRIEND_KIND.ADDED, res.fnoA, viaArg])) {
      if (sB && !blocked && prefsOf(b).showOnline) {
        sendSocial(sA, EVENT.FRIEND, [FRIEND_KIND.ONLINE, res.fnoA, areaOf(sB)]);
        sendFriendChannel(sA, res.fnoA, sB);   // Đợt 2 §2.2: a new friend online in another channel shows it at once
      }
    }
    if (sendSocial(sB, EVENT.FRIEND, [FRIEND_KIND.ADDED, res.fnoB, viaArg])) {
      if (sA && !blocked && prefsOf(a).showOnline) {
        sendSocial(sB, EVENT.FRIEND, [FRIEND_KIND.ONLINE, res.fnoB, areaOf(sA)]);
        sendFriendChannel(sB, res.fnoB, sA);
      }
    }
    // Cảnh báo chủ dự án khi một tài khoản 18+ vừa có bạn dưới 16 thứ 3 trở lên (chỉ biệt danh + số bạn, không nội dung).
    if (via === 'code') {
      const adult = res.bandA === '18+' && res.bandB !== '18+' ? a : res.bandB === '18+' && res.bandA !== '18+' ? b : null;
      if (adult) await maybeMinorAlert(adult);
    }
  }

  async function maybeMinorAlert(adultId) {
    try {
      const row = await db.one(`SELECT count(*)::int AS n FROM friends f JOIN accounts ac ON ac.id = f.friend_id
        WHERE f.account_id = $1 AND ac.status <> 'deleted' AND ac.age_band IN ('u12', '12-13', '14-15')`, [adultId]);
      const n = Number(row?.n) || 0;
      if (n < 3) return;
      const name = (await db.one('SELECT display_name FROM characters WHERE account_id = $1', [adultId]))?.display_name || 'một người chơi';
      alert('minor_friends', `${name} đang có ${n} người bạn dưới 16 tuổi (kết bạn bằng mã). Xem trang quản trị.`);
    } catch (e) { log.warn('friends: the minor-friend alert failed', { err: e.message }); }
  }

  // Xoá CẢ HAI dòng + cache hai bên + EVENT FRIEND REMOVED (mỗi bên nhận fno của chính mình).
  async function remove(a, b) {
    if (!db || !isUuid(a) || !isUuid(b) || a === b) return false;
    const rows = (await db.query(`SELECT account_id, friend_id, fno FROM friends
      WHERE (account_id = $1 AND friend_id = $2) OR (account_id = $2 AND friend_id = $1)`, [a, b])).rows;
    if (!rows.length) { dropPairInvites(a, b); return false; }   // chặn ngay sau khi mời: lời mời đang chờ cũng mất
    await db.query(`DELETE FROM friends WHERE (account_id = $1 AND friend_id = $2) OR (account_id = $2 AND friend_id = $1)`, [a, b]);
    const fnoIn = (id) => Number(rows.find((r) => String(r.account_id).toLowerCase() === String(id).toLowerCase())?.fno) || 0;
    const fnoA = fnoIn(a), fnoB = fnoIn(b);
    await cacheRemove(a, b);
    await cacheRemove(b, a);
    const sA = social.sessionOf(a), sB = social.sessionOf(b);
    if (fnoA) sendSocial(sA, EVENT.FRIEND, [FRIEND_KIND.REMOVED, fnoA, 0]);
    if (fnoB) sendSocial(sB, EVENT.FRIEND, [FRIEND_KIND.REMOVED, fnoB, 0]);
    dropPairInvites(a, b);
    return true;
  }

  // ---- hiện diện (§2.8) ---------------------------------------------------------------------------------------------
  // Gửi ONLINE/OFFLINE của `person` cho mọi BẠN đang online + CAPS. `force` = gửi OFFLINE ngay cả khi vừa tắt
  // show_online (đó chính là lúc bạn bè phải thấy mình biến mất).
  async function broadcastPresence(person, kind, { force = false } = {}) {
    if (!person || !person.accountId) return;
    if (!force && !prefsOf(person.accountId).showOnline) return;
    let rows;
    try { rows = await list(person.accountId); } catch (e) { log.warn('friends: presence list failed', { err: e.message }); return; }
    const area = kind === FRIEND_KIND.ONLINE ? areaOf(person) : 0;
    for (const f of rows) {
      const fs = social.sessionOf(f.friendId);
      if (!fs || !social.capsOn(fs)) continue;
      // KHÔNG hỏi danh sách chặn ở đây: chặn đã bỏ kết bạn (bus block:set) nên người bị chặn không còn trong danh sách;
      // ngoài ra lúc player:leave chat đã quên bộ nhớ chặn của người rời, và blocks() đóng an toàn (has() = true) —
      // hỏi sẽ làm OFFLINE không bao giờ được gửi.
      const fno = await fnoFor(f.friendId, person.accountId);
      if (!fno) continue;
      sendSocial(fs, EVENT.FRIEND, [kind, fno, area]);
      if (kind === FRIEND_KIND.ONLINE) sendFriendChannel(fs, fno, person);   // Đợt 2 §2.2: ONLINE carries the channel
    }
  }

  // AREA: khu đổi → báo bạn bè (kiểm 30 s/lần). Đồng thời dọn cache của phiên đã chết mà không có player:leave
  // (kết nối vào rồi rớt trước READY).
  function areaTick() {
    const t = now();
    housekeeping(t);
    const S = sessionsSvc();
    for (const accountId of [...caches.keys()]) {
      const s = social.sessionOf(accountId);
      if (!s) {
        // Opus: a session that ended before READY gets no player:leave → its ONLINE (sent at admit) needs an OFFLINE.
        if (!S || !S.get(accountId)) {
          const e = caches.get(accountId);
          void broadcastPresence({ accountId }, FRIEND_KIND.OFFLINE).finally(() => {
            if (caches.get(accountId) === e) { caches.delete(accountId); lastArea.delete(accountId); }
          });
        }
        continue;
      }
      const area = areaOf(s);
      const prev = lastArea.get(accountId);
      lastArea.set(accountId, area);
      if (prev === area) continue;
      if (!prefsOf(accountId).showOnline) continue;
      void sendArea(accountId, area);
    }
  }

  // Dọn RAM định kỳ (30 s): bộ đếm "mỗi ngày" của ngày CŨ được bỏ (qua 0 giờ VN là reset — đúng luật), thời gian cấm
  // sau từ chối đã hết, và các lần nhập mã sai quá 1 giờ. Không đụng bộ đếm của HÔM NAY (chống lách trần bằng reconnect).
  function housekeeping(t) {
    const today = vnDayKey(t);
    for (const [id, c] of inviteDays) if (c.day !== today) inviteDays.delete(id);
    for (const [id, c] of matrixDays) if (c.day !== today) matrixDays.delete(id);
    for (const [id, day] of matrixAlerted) if (day !== today) matrixAlerted.delete(id);
    for (const [k, until] of declineUntil) if (!(until > t)) declineUntil.delete(k);
    for (const [id, arr] of codeFails) {
      const keep = arr.filter((at) => t - at < HOUR_MS);
      if (keep.length) codeFails.set(id, keep); else codeFails.delete(id);
    }
  }

  async function sendArea(accountId, area) {
    let rows;
    try { rows = await list(accountId); } catch { return; }
    for (const f of rows) {
      const fs = social.sessionOf(f.friendId);
      if (!fs || !social.capsOn(fs)) continue;
      const fno = await fnoFor(f.friendId, accountId);
      if (!fno) continue;
      sendSocial(fs, EVENT.FRIEND, [FRIEND_KIND.AREA, fno, area]);
    }
  }

  social.onAdmit((s, info) => {
    if (!s || !s.accountId) return;
    void (async () => {
      const fresh = !info.resumed && !info.takeover;
      await loadCache(s.accountId, { force: fresh });
      if (!fresh) return;
      // Phiên MỚI: bạn bè đang online + CAPS nhận ONLINE (kèm khu nếu đủ điều kiện).
      lastArea.set(s.accountId, areaOf(s));
      await broadcastPresence(s, FRIEND_KIND.ONLINE);
    })().catch((e) => log.warn('friends: admit hook failed', { err: e.message }));
  });

  social.onLeave((s) => {
    if (!s || !s.accountId) return;
    // Bản ghi cache lúc bắt đầu: nếu người chơi vào lại NGAY trong lúc hook này đang chạy, onAdmit đã tạo bản ghi MỚI
    // — không được xoá nó. Các bộ đếm ngày giữ nguyên (chống lách trần bằng cách ngắt kết nối).
    const entryAtLeave = caches.get(s.accountId);
    void (async () => {
      await broadcastPresence(s, FRIEND_KIND.OFFLINE);
      if (caches.get(s.accountId) === entryAtLeave) {
        caches.delete(s.accountId);
        lastArea.delete(s.accountId);
      }
      dropOpenInvites(s.accountId);
    })().catch((e) => log.warn('friends: leave hook failed', { err: e.message }));
  });

  // Trả lời CAPS: chỉ kết nối đó nhận ONLINE của mọi bạn đang online + hiện diện (fno = số MÌNH dùng cho bạn đó).
  social.onCaps((s) => {
    if (!s || !s.accountId) return;
    void (async () => {
      const e = caches.get(s.accountId);
      if (!e || !e.loaded) await loadCache(s.accountId);
      const rows = await list(s.accountId);
      for (const f of rows) {
        if (!social.sessionOf(f.friendId)) continue;
        await settled(f.friendId);   // vòng sửa 1: prefs chưa nạp = ẩn, nên chờ lần nạp đang chạy của bạn đó
        const fs = social.sessionOf(f.friendId);
        if (!fs || !prefsOf(f.friendId).showOnline) continue;
        sendSocial(s, EVENT.FRIEND, [FRIEND_KIND.ONLINE, f.fno, areaOf(fs)]);
        // §2.2: one FRIEND CHANNEL per online friend that shows online (0 = same channel as me).
        sendFriendChannel(s, f.fno, fs);
      }
    })().catch((e) => log.warn('friends: caps hook failed', { err: e.message }));
  });

  // §2.2 "Hiện diện bạn bè qua kênh": after `person` changed channel — their online friends learn the new channel
  // (only when `showOnline` is on: a hidden player's channel is never revealed), and the person learns where their
  // friends are now ([6, fno, 0] when the friend is on the same channel). Missing cache = hidden (fail closed).
  async function channelChanged(person) {
    if (!person || !person.accountId) return;
    let rows;
    try { rows = await list(person.accountId); } catch (e) { log.warn('friends: channel list failed', { err: e.message }); return; }
    const show = prefsOf(person.accountId).showOnline;
    for (const f of rows) {
      const fs = social.sessionOf(f.friendId);
      if (!fs) continue;
      if (show) {
        const fno = await fnoFor(f.friendId, person.accountId);   // the fno the FRIEND uses for me
        if (fno) sendFriendChannel(fs, fno, person);
      }
      await settled(f.friendId);
      if (!prefsOf(f.friendId).showOnline) continue;
      sendFriendChannel(person, f.fno, fs);
    }
  }

  // ---- trà đá (§2.8) ------------------------------------------------------------------------------------------------
  // Lời mời chỉ trong RAM. inviteId tăng dần 1..2^31−1. `mute` = lời mời "câm" (ma trận tuổi / người nhận tắt / client
  // cũ / shadow) — người nhận không bao giờ biết, người mời vẫn nhận EXPIRED như bị lờ.
  const invites = new Map();          // inviteId → { id, from, to, fromNetId, expiresAt, mute, answered, key }
  const pendingTo = new Map();        // dirKey(from,to) → inviteId (một lời mời đang chờ tới cùng người)
  const declineUntil = new Map();     // pairKey → ms (cặp không mời lại được)
  const lastInviteAt = new Map();     // accountId → ms lần mời gần nhất
  const inviteDays = new Map();       // accountId → { day, n } (trần TEA_PER_DAY, ngày Việt Nam)
  const matrixDays = new Map();       // accountId → { day, n } (lời mời câm VÌ MA TRẬN TUỔI, cho D1-25)
  const matrixAlerted = new Map();    // accountId → day (cảnh báo tea_matrix tối đa 1 lần/ngày/người mời)
  let nextInviteId = 1;

  function allocInviteId() {
    for (let i = 0; i < MAX_INVITE_ID; i++) {
      const id = nextInviteId;
      nextInviteId = nextInviteId >= MAX_INVITE_ID ? 1 : nextInviteId + 1;
      if (!invites.has(id)) return id;
    }
    return 0;   // không thể xảy ra với trần TTL 600 s
  }

  function dayCounter(map, accountId, t) {
    const day = vnDayKey(t);
    let c = map.get(accountId);
    if (!c || c.day !== day) { c = { day, n: 0 }; map.set(accountId, c); }
    return c;
  }

  function dropInvite(inv) {
    if (!inv) return;
    inv.answered = true;
    invites.delete(inv.id);
    if (pendingTo.get(inv.key) === inv.id) pendingTo.delete(inv.key);
  }
  function dropPairInvites(a, b) {
    for (const inv of [...invites.values()]) {
      if ((inv.from === a && inv.to === b) || (inv.from === b && inv.to === a)) dropInvite(inv);
    }
  }
  // Chỉ bỏ các lời mời đang mở (người mời/người nhận đã rời phiên). CÁC BỘ ĐẾM NGÀY (inviteDays, matrixDays,
  // lastInviteAt) KHÔNG được xoá khi rời phiên — nếu không, ngắt kết nối rồi vào lại là lách được trần 20 lời mời/ngày.
  function dropOpenInvites(accountId) {
    for (const inv of [...invites.values()]) if (inv.from === accountId || inv.to === accountId) dropInvite(inv);
  }
  // Xoá tài khoản: bỏ TẤT CẢ dấu vết RAM của tài khoản đó.
  function dropAccountInvites(accountId) {
    dropOpenInvites(accountId);
    for (const map of [lastInviteAt, inviteDays, matrixDays, matrixAlerted]) map.delete(accountId);
  }

  function bumpMatrix(inv) {
    const t = now();
    const c = dayCounter(matrixDays, inv.from, t);
    c.n += 1;
    if (c.n >= 5 && matrixAlerted.get(inv.from) !== c.day) {
      matrixAlerted.set(inv.from, c.day);
      const s = social.sessionOf(inv.from);
      const name = s?.displayName || 'một người chơi';
      alert('tea_matrix', `${name} đã bị ma trận tuổi chặn ${c.n} lời mời trà đá trong hôm nay. Chỉ có biệt danh và số lần.`);
    }
  }

  // Giao lời mời: CHỈ khi đủ MỌI điều kiện §2.8. Chạy SAU khi đã trả OK cho người mời, nên thời gian ở đây không làm
  // lộ gì về người nhận. Lời mời câm vì ma trận tuổi được đếm cho trang quản trị.
  async function deliverInvite(inv, fromS, toS) {
    try {
      const allowed = teaInviteAllowed({ band: fromS.ageBand ?? null, level: Number(fromS.trust?.level) || 0 }, toS.ageBand ?? null);
      if (!allowed) { inv.mute = true; bumpMatrix(inv); return; }
      if (!social.capsOn(toS)) { inv.mute = true; return; }
      if (!prefsOf(toS.accountId).teaInvites) { inv.mute = true; return; }
      const chat = chatSvc();
      const shadow = chat && typeof chat.sanctionOf === 'function' ? chat.sanctionOf(fromS.accountId).shadow : 0;
      if (shadow !== 0) { inv.mute = true; return; }
      if ((await countFriends(toS.accountId)) >= friendsMax) { inv.mute = true; return; }
      if (!invites.has(inv.id) || inv.answered || now() >= inv.expiresAt) return;
      sendSocial(toS, EVENT.TEA, [TEA_KIND.INVITE, inv.fromNetId, inv.id]);
    } catch (e) { log.warn('friends: delivering the tea invite failed', { err: e.message }); }
  }

  // Thứ tự xét ĐÚNG §2.8. Từ điểm OK trở đi KHÔNG còn mã trả lời nào phụ thuộc người nhận.
  async function teaInvite(s, msg) {
    if (!s || !s.entity) return ACTION_RESULT.INVALID;
    if (!switchOn('tea') || !(s.trust && s.trust.caps && s.trust.caps.teaInvite)) return ACTION_RESULT.DENIED;
    const S = sessionsSvc();
    const target = S ? S.byNetId((Number(msg.target) || 0) & 0xffff) : null;
    if (!target || target.accountId === s.accountId || target.state !== 'active' || !target.conn || !target.entity) return ACTION_RESULT.INVALID;
    const dx = s.entity.x - target.entity.x, dz = s.entity.z - target.entity.z;
    // Đợt 2: iced tea needs ≤ teaRadiusM — i.e. the SAME channel. Two channels can stand on the same spot without
    // seeing each other; answering TOO_FAR (like any out-of-reach target) reveals nothing about the channel.
    if (chanOf(s) !== chanOf(target)) return ACTION_RESULT.TOO_FAR;
    if (dx * dx + dz * dz > teaRadiusM * teaRadiusM) return ACTION_RESULT.TOO_FAR;
    if (social.blocked(s, target)) return ACTION_RESULT.DENIED;
    if (await isFriend(s.accountId, target.accountId)) return ACTION_RESULT.ALREADY;
    const t = now();
    const dir = dirKey(s.accountId, target.accountId);
    const pair = pairKey(s.accountId, target.accountId);
    if (pendingTo.has(dir)) return ACTION_RESULT.RATE;
    const cool = declineUntil.get(pair);
    if (cool && cool > t) return ACTION_RESULT.RATE;
    if (t - (lastInviteAt.get(s.accountId) || 0) < teaGapS * 1000) return ACTION_RESULT.RATE;
    if (dayCounter(inviteDays, s.accountId, t).n >= teaPerDay) return ACTION_RESULT.RATE;
    if ((await countFriends(s.accountId)) >= friendsMax) return ACTION_RESULT.DENIED;
    // ---- từ đây luôn OK ----
    const id = allocInviteId();
    if (!id) return ACTION_RESULT.RATE;
    const inv = { id, from: s.accountId, to: target.accountId, fromNetId: s.entity.netId,
      expiresAt: t + teaTtlS * 1000, mute: false, answered: false, key: dir };
    invites.set(id, inv);
    pendingTo.set(dir, id);
    lastInviteAt.set(s.accountId, t);
    dayCounter(inviteDays, s.accountId, t).n += 1;
    void deliverInvite(inv, s, target);
    return ACTION_RESULT.OK;
  }

  // "Cụng ly" (cử chỉ 22) cho CẢ HAI. D1-8 cung cấp play(); chưa có thì tự phát EVENT EMOTE.
  function clink(a, b) {
    try {
      const em = app.has('emote') ? app.get('emote') : null;
      if (em && typeof em.play === 'function') { em.play(a, 22); em.play(b, 22); return; }
    } catch (e) { log.warn('friends: the clink emote service failed', { err: e.message }); }
    for (const s of [a, b]) {
      if (!s || !s.conn || !s.entity) continue;
      sendEvent(s, EVENT.EMOTE, [a.entity.netId, 22]);
      sendEvent(s, EVENT.EMOTE, [b.entity.netId, 22]);
    }
  }

  async function teaAnswer(s, msg) {
    if (!s || !s.entity) return ACTION_RESULT.INVALID;
    if (!switchOn('tea')) return ACTION_RESULT.DENIED;   // chủ dự án tắt trà đá lúc chạy → ACTION tương ứng DENIED
    const id = Number(msg.target) >>> 0;
    const inv = invites.get(id);
    if (!inv || inv.to !== s.accountId) return ACTION_RESULT.INVALID;
    const t = now();
    if (inv.answered || inv.mute || t >= inv.expiresAt) { dropInvite(inv); return ACTION_RESULT.INVALID; }
    if (Number(msg.arg) !== 1) {
      // Từ chối: cặp này không mời lại được TEA_DECLINE_COOLDOWN_H (cả hai chiều).
      dropInvite(inv);
      if (teaDeclineCooldownH > 0) declineUntil.set(pairKey(inv.from, inv.to), t + teaDeclineCooldownH * HOUR_MS);
      const fromS = social.sessionOf(inv.from);
      if (fromS) sendSocial(fromS, EVENT.TEA, [TEA_KIND.DECLINED, s.entity ? s.entity.netId : 0, id]);
      return ACTION_RESULT.OK;
    }
    // Nhận lời: người mời phải còn online; xét LẠI ma trận bằng nhóm/mức HIỆN TẠI + giới hạn.
    const fromS = social.sessionOf(inv.from);
    if (!fromS) { dropInvite(inv); return ACTION_RESULT.INVALID; }
    if (!teaInviteAllowed({ band: fromS.ageBand ?? null, level: Number(fromS.trust?.level) || 0 }, s.ageBand ?? null)) {
      dropInvite(inv); return ACTION_RESULT.INVALID;
    }
    if (social.blocked(fromS, s) !== false) { dropInvite(inv); return ACTION_RESULT.INVALID; }   // vòng sửa 1
    if (await isFriend(inv.from, inv.to)) { dropInvite(inv); return ACTION_RESULT.INVALID; }
    const r = await add(inv.from, inv.to, 'tea');
    if (!r.ok) { dropInvite(inv); return ACTION_RESULT.INVALID; }
    dropInvite(inv);
    dropPairInvites(inv.from, inv.to);   // lời mời chéo cùng lúc: cái kia thành INVALID (đã là bạn)
    const nFrom = fromS.entity ? fromS.entity.netId : 0;
    const nTo = s.entity ? s.entity.netId : 0;
    sendSocial(s, EVENT.TEA, [TEA_KIND.ACCEPTED, nFrom, id]);
    sendSocial(fromS, EVENT.TEA, [TEA_KIND.ACCEPTED, nTo, id]);
    clink(fromS, s);
    return ACTION_RESULT.OK;
  }

  // Mỗi giây: lời mời quá TTL mà chưa trả lời → EXPIRED cho người mời (kể cả lời mời câm).
  function teaSweep() {
    const t = now();
    for (const inv of [...invites.values()]) {
      if (inv.answered || t < inv.expiresAt) continue;
      dropInvite(inv);
      const fromS = social.sessionOf(inv.from);
      if (!fromS) continue;
      const toS = social.sessionOf(inv.to);
      sendSocial(fromS, EVENT.TEA, [TEA_KIND.EXPIRED, toS && toS.entity ? toS.entity.netId : 0, inv.id]);
    }
  }

  social.onAction(ACTION.TEA_INVITE, teaInvite);
  social.onAction(ACTION.TEA_ANSWER, teaAnswer);

  // ---- HTTP (Bearer như api/moderation.js) --------------------------------------------------------------------------
  let pubKey = null;
  const publicKey = () => {
    if (!pubKey) {
      const priv = crypto.createPrivateKey({ key: Buffer.from(app.config.secrets.jwtPrivateKey, 'base64'), format: 'der', type: 'pkcs8' });
      pubKey = crypto.createPublicKey(priv);
    }
    return pubKey;
  };
  // Vòng sửa 1: giới hạn tốc độ — theo IP (như moderation.js; loopback/mạng riêng miễn) và theo TÀI KHOẢN trước mọi
  // câu CSDL; /prefs chặt hơn (mỗi lần bật/tắt "hiện online" gửi sự kiện tới tới 200 bạn).
  const authIpLimiter = createKeyedLimiter({ rate: 120 / 60, burst: 120, max: 50_000 });
  const authRate = (req) => {
    if (isExemptIp(req.ip)) return null;
    const k = ipKey(req.ip, 64);
    return authIpLimiter.take(k) ? null : { retryAfterS: Math.max(1, authIpLimiter.retryAfterS(k)) };
  };
  const acctLimiter = createKeyedLimiter({ rate: 1, burst: 60, max: 50_000 });
  const prefsLimiter = createKeyedLimiter({ rate: 10 / 60, burst: 10, max: 50_000 });
  app.bus.on('start', () => {
    app.timers.every(60_000, 'friends_rl_sweep', () => { authIpLimiter.sweep(); acctLimiter.sweep(); prefsLimiter.sweep(); });
  });
  async function accountOf(req) {
    const id = await verifiedAccount(req);
    if (!acctLimiter.take(id)) throw httpError(429, API_ERR.RATE_LIMITED);
    return id;
  }
  async function verifiedAccount(req) {
    const h = req.headers.authorization || '';
    const tok = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
    if (!tok || tok.length > 4096) throw httpError(401, API_ERR.UNAUTHORIZED);
    if (app.has('auth') && typeof app.get('auth').verifyAccess === 'function') {
      const r = await app.get('auth').verifyAccess(tok).catch(() => null);
      const id = r?.accountId || r?.sub;
      if (!isUuid(id)) throw httpError(401, API_ERR.UNAUTHORIZED);
      return id;
    }
    try {
      const { payload } = await jwtVerify(tok, publicKey(), { algorithms: ['EdDSA'] });
      if (!isUuid(payload.sub)) throw new Error('sub');
      return payload.sub;
    } catch { throw httpError(401, API_ERR.UNAUTHORIZED); }
  }
  // Tài khoản bia mộ (status = 'deleted') = KHÔNG TỒN TẠI với mọi route của D1-9.
  async function accountRow(accountId) {
    const row = await db.one('SELECT status, age_band, show_area, show_online, tea_invites FROM accounts WHERE id = $1', [accountId]);
    if (!row || row.status === 'deleted') throw httpError(401, API_ERR.UNAUTHORIZED);
    return row;
  }

  // GET /v1/friends — danh sách bạn + khả năng nhắn tin của MÌNH tới từng người.
  app.http.get('/v1/friends', async (req) => {
    const me = await accountOf(req);
    await gateActor(app, me, { playtime: true });
    const acc = await accountRow(me);
    const meS = social.sessionOf(me);
    const meBand = meS?.ageBand ?? acc.age_band ?? null;
    const meLevel = Number(meS?.trust?.level) || 0;
    const meFreeDm = meS?.trust?.caps?.freeDm === true;
    const rows = (await db.query(`SELECT f.friend_id, f.fno, f.via, f.created_at, c.display_name,
          a.age_band, a.show_online, a.show_area
        FROM friends f JOIN accounts a ON a.id = f.friend_id
        LEFT JOIN characters c ON c.account_id = f.friend_id
        WHERE f.account_id = $1 AND a.status <> 'deleted'`, [me])).rows;
    const out = rows.map((r) => {
      const fs = social.sessionOf(r.friend_id);
      const band = fs?.ageBand ?? r.age_band ?? null;
      const online = !!fs && r.show_online !== false;
      // Khu: chỉ khi bạn đang online, 16+ và bật show_area. Dưới 16 KHÔNG BAO GIỜ có khu.
      const area = online && readsFree(band) && r.show_area === true && fs.entity
        ? SPAWNS[nearestSpawn(fs.entity.x, fs.entity.z)].id : null;
      const level = Number(fs?.trust?.level) || 0;
      let dm = 'none';
      if (canDm({ band: meBand, level: meLevel }, { band, level }, r.via)) {
        dm = canFreeDm(meBand, band) && meFreeDm ? 'free' : 'preset';
      }
      return { fno: Number(r.fno), displayName: r.display_name || '', via: r.via,
        since: new Date(r.created_at).toISOString(), online, area, dm };
    });
    out.sort((x, y) => (x.online === y.online ? String(x.displayName).localeCompare(String(y.displayName), 'vi') : x.online ? -1 : 1));
    return {
      friends: out,
      max: friendsMax,
      prefs: {
        // Dưới 16 (kể cả chưa khai): showArea LUÔN false — không bao giờ trả true.
        showArea: readsFree(acc.age_band ?? null) ? acc.show_area === true : false,
        showOnline: acc.show_online !== false,
        teaInvites: acc.tea_invites !== false,
      },
    };
  }, { rateLimit: authRate });

  // POST /v1/friends/code — tạo mã trao tay (chỉ lưu sha256; đang shadow → mã GIẢ không lưu).
  app.http.post('/v1/friends/code', async (req) => {
    const me = await accountOf(req);
    await gateActor(app, me, { playtime: true });
    const acc = await accountRow(me);
    if (!switchOn('codes')) throw httpError(403, API_ERR.FRIEND_DENIED);
    if (acc.status !== 'active') throw httpError(403, API_ERR.FRIEND_DENIED);
    if (!isAgeBand(acc.age_band) || acc.age_band === 'u12') throw httpError(403, API_ERR.FRIEND_DENIED);
    const chat = chatSvc();
    if (chat && ((typeof chat.isMuted === 'function' && chat.isMuted(me)) || (typeof chat.isBanned === 'function' && chat.isBanned(me)))) {
      throw httpError(403, API_ERR.FRIEND_DENIED);
    }
    const t = now();
    const today = Number((await db.one('SELECT count(*)::int AS n FROM friend_codes WHERE account_id = $1 AND created_at >= $2',
      [me, new Date(vnDayStartMs(t))]))?.n) || 0;
    if (today >= codePerDay) throw httpError(429, API_ERR.RATE_LIMITED);
    const expiresAt = new Date(t + codeTtlS * 1000);
    const shadow = !!(chat && typeof chat.sanctionOf === 'function' && chat.sanctionOf(me).shadow !== 0);
    if (shadow) {
      // Đang bị shadow: người chơi thấy luồng bình thường, nhưng mã không bao giờ dùng được (không lưu).
      return { code: displayCode(randomCode() || 'A2B3C4D5'), expiresAt: expiresAt.toISOString() };
    }
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = randomCode();
      try {
        await db.query('INSERT INTO friend_codes (code_hash, account_id, expires_at) VALUES ($1, $2, $3)',
          [hashCode(code), me, expiresAt]);
        return { code: displayCode(code), expiresAt: expiresAt.toISOString() };
      } catch (e) {
        if (!/duplicate key|unique/i.test(String(e.message))) throw e;   // trùng hash: bốc lại (gần như không xảy ra)
      }
    }
    throw httpError(500, API_ERR.INTERNAL);
  }, { rateLimit: authRate });

  // POST /v1/friends/redeem { code, confirm? } — thứ tự xét ĐÚNG §2.7 / D1-9.
  app.http.post('/v1/friends/redeem', async (req) => {
    const me = await accountOf(req);
    await gateActor(app, me, { playtime: true });
    const acc = await accountRow(me);
    const body = req.json && typeof req.json === 'object' ? req.json : {};
    if (!switchOn('codes')) throw httpError(403, API_ERR.FRIEND_DENIED);
    const t = now();
    // Khoá nhập: ≥ codeFailsPerH mã SAI trong giờ qua → 429 kể cả khi lần này đúng mã.
    const fails = (codeFails.get(me) || []).filter((at) => t - at < HOUR_MS);
    codeFails.set(me, fails);
    if (fails.length >= codeFailsPerH) throw httpError(429, API_ERR.RATE_LIMITED);
    const recordFail = () => {
      const arr = (codeFails.get(me) || []).filter((at) => t - at < HOUR_MS);
      arr.push(t);
      codeFails.set(me, arr);
    };
    const invalid = () => { recordFail(); throw httpError(404, API_ERR.FRIEND_CODE_INVALID); };
    if (acc.status !== 'active') throw httpError(403, API_ERR.FRIEND_DENIED);
    if (!isAgeBand(acc.age_band) || acc.age_band === 'u12') throw httpError(403, API_ERR.FRIEND_DENIED);
    const chat = chatSvc();
    if (chat && ((typeof chat.isMuted === 'function' && chat.isMuted(me)) || (typeof chat.isBanned === 'function' && chat.isBanned(me)))) {
      throw httpError(403, API_ERR.FRIEND_DENIED);
    }
    const norm = normalizeCode(body.code);
    if (!norm) invalid();
    const hash = hashCode(norm);
    const row = await db.one(`SELECT fc.account_id, fc.used_at, (fc.expires_at <= now()) AS expired,
          a.age_band AS maker_band, a.status AS maker_status
        FROM friend_codes fc LEFT JOIN accounts a ON a.id = fc.account_id
        WHERE fc.code_hash = $1`, [hash]);
    if (!row || row.used_at || row.expired === true || !row.maker_status || row.maker_status === 'deleted') invalid();
    // Người NHẬP đang bị shadow → 404 như mã sai (mã không bị tiêu), và tính một lần sai.
    if (chat && typeof chat.sanctionOf === 'function' && chat.sanctionOf(me).shadow !== 0) invalid();
    const makerId = row.account_id;
    if (makerId === me) throw httpError(400, API_ERR.BAD_REQUEST);
    if (row.maker_status !== 'active') throw httpError(403, API_ERR.FRIEND_DENIED);
    if (!isAgeBand(row.maker_band) || row.maker_band === 'u12') throw httpError(403, API_ERR.FRIEND_DENIED);
    if (chat && ((typeof chat.isMuted === 'function' && chat.isMuted(makerId)) || (typeof chat.isBanned === 'function' && chat.isBanned(makerId)))) {
      throw httpError(403, API_ERR.FRIEND_DENIED);
    }
    if (await isFriend(makerId, me)) throw httpError(409, API_ERR.FRIEND_EXISTS);
    // Trẻ dưới 18 nhập mã của người 18+: xác nhận trước; mã KHÔNG bị tiêu, không tính là lần sai.
    if (acc.age_band !== '18+' && row.maker_band === '18+' && body.confirm !== true) {
      throw httpError(409, API_ERR.FRIEND_CONFIRM, { adult: true });
    }
    // Tiêu mã NGUYÊN TỬ + tạo tình bạn trong CÙNG một giao dịch: hai người không thể cùng dùng một mã, và nếu tình bạn
    // thất bại thì giao dịch huỷ → mã được "trả lại".
    let res;
    try {
      res = await db.tx(async (q) => {
        const used = await q.one(`UPDATE friend_codes SET used_at = now(), used_by = $2
          WHERE code_hash = $1 AND used_at IS NULL AND expires_at > now() AND account_id = $3
            AND EXISTS (SELECT 1 FROM accounts a WHERE a.id = friend_codes.account_id AND a.status <> 'deleted')
          RETURNING account_id`, [hash, me, makerId]);
        if (!used) return { ok: false, error: 'friend_code_invalid' };
        const added = await addRows(q, makerId, me, 'code');
        if (!added.ok) throw rollback(added.error);
        return added;
      });
    } catch (e) {
      if (!e || !e.friendError) throw e;
      if (e.friendError === FRIEND_LIMIT) throw httpError(409, API_ERR.FRIEND_LIMIT);
      if (e.friendError === FRIEND_EXISTS) throw httpError(409, API_ERR.FRIEND_EXISTS);
      throw httpError(403, API_ERR.FRIEND_DENIED);
    }
    if (!res.ok) invalid();
    try { await afterAdd(makerId, me, 'code', res); } catch (e) { log.warn('friends: post-redeem events failed', { err: e.message }); }
    const maker = await db.one('SELECT display_name FROM characters WHERE account_id = $1', [makerId]);
    // fno = số MÀ NGƯỜI NHẬP (me) dùng cho người tạo mã.
    return { friend: { fno: res.fnoB, displayName: maker?.display_name || '', via: 'code' } };
  }, { rateLimit: authRate });

  // Safety self-service keeps ownership + tombstone checks, even while banned or over budget.
  // POST /v1/friends/remove { fno } — xoá cả hai dòng.
  app.http.post('/v1/friends/remove', async (req) => {
    const me = await accountOf(req);
    await accountRow(me);
    const friendId = await friendByFno(me, (req.json || {}).fno);
    if (!friendId) throw httpError(404, API_ERR.NOT_FOUND);
    await remove(me, friendId);
    return { ok: true };
  }, { rateLimit: authRate });

  // POST /v1/friends/block { fno } — chặn theo TÀI KHOẢN (chat.setBlock) + bỏ kết bạn (bus block:set lo phần xoá).
  app.http.post('/v1/friends/block', async (req) => {
    const me = await accountOf(req);
    await accountRow(me);
    const friendId = await friendByFno(me, (req.json || {}).fno);
    if (!friendId) throw httpError(404, API_ERR.NOT_FOUND);
    const chat = chatSvc();
    let done = false;
    if (chat && typeof chat.setBlock === 'function') {
      try { const r = await chat.setBlock(me, friendId, true, 'block'); done = !!(r && r.ok !== false); }
      catch (e) { log.warn('friends: chat.setBlock failed — removing the friendship anyway', { err: e.message }); }
    }
    if (!done) {
      // setBlock phát block:set → remove(); không chạy được thì vẫn tự bỏ kết bạn, nhưng KHÔNG trả "đã chặn" khi chặn
      // chưa được lưu (vòng sửa 1 — như /v1/moderation/blocks: lỗi là lỗi, người chơi biết để thử lại)
      try { await remove(me, friendId); } catch (e) { log.warn('friends: removing after a failed block failed', { err: e.message }); }
      throw httpError(503, API_ERR.INTERNAL);
    }
    return { ok: true };
  }, { rateLimit: authRate });

  // POST /v1/friends/prefs { showArea?, showOnline?, teaInvites? } — thiếu trường nào giữ nguyên trường đó.
  app.http.post('/v1/friends/prefs', async (req) => {
    const me = await accountOf(req);
    await gateActor(app, me, { playtime: true });
    if (!prefsLimiter.take(me)) throw httpError(429, API_ERR.RATE_LIMITED);
    const acc = await accountRow(me);
    const b = req.json && typeof req.json === 'object' ? req.json : {};
    const band = acc.age_band ?? null;
    let showArea = b.showArea === undefined ? acc.show_area === true : b.showArea === true;
    const showOnline = b.showOnline === undefined ? acc.show_online !== false : b.showOnline === true;
    const teaInvites = b.teaInvites === undefined ? acc.tea_invites !== false : b.teaInvites === true;
    if (!readsFree(band)) showArea = false;   // dưới 16: không bao giờ LƯU true
    await db.query('UPDATE accounts SET show_area = $2, show_online = $3, tea_invites = $4 WHERE id = $1',
      [me, showArea, showOnline, teaInvites]);
    let e = caches.get(me);
    if (e && e.loading) { try { await e.loading; } catch { /* loadCache đã ghi log */ } e = caches.get(me); }
    const prevOnline = e && e.loaded ? e.prefs.showOnline !== false : false;   // chưa nạp = chưa từng báo ONLINE
    if (e) { e.prefs = { showArea: readsFree(band) ? showArea : false, showOnline, teaInvites }; e.band = band; }
    const s = social.sessionOf(me);
    if (s) {
      if (showOnline !== prevOnline) {
        // Đang online: bạn bè thấy OFFLINE/ONLINE NGAY. Tắt thì phải gửi dù tuỳ chọn vừa đổi.
        await broadcastPresence(s, showOnline ? FRIEND_KIND.ONLINE : FRIEND_KIND.OFFLINE, { force: !showOnline });
        lastArea.set(me, areaOf(s));
      } else if (showOnline) {
        const area = areaOf(s);
        if (lastArea.get(me) !== area) { lastArea.set(me, area); void sendArea(me, area); }
      }
    }
    return { showArea: readsFree(band) ? showArea : false, showOnline, teaInvites };
  }, { rateLimit: authRate });

  // ---- bus -----------------------------------------------------------------------------------------------------------
  // Chặn (BLOCK_PLAYER, /v1/moderation/blocks, /v1/friends/block) → bỏ kết bạn. `on = true` với MỌI kind.
  app.bus.on('block:set', ({ accountId, targetId, on } = {}) => {
    if (on !== true || !accountId || !targetId) return;
    remove(accountId, targetId).catch((e) => log.warn('friends: removing after a block failed', { err: e.message }));
  });
  // Hạ nhóm tuổi: xoá tình bạn trà đá không còn hợp ma trận (tình bạn qua MÃ giữ nguyên — §2.8).
  app.bus.on('account:age_band', ({ accountId, band } = {}) => {
    if (!accountId) return;
    const e = caches.get(accountId);
    if (e && e.loaded) { e.band = band ?? null; if (!readsFree(e.band)) e.prefs.showArea = false; }
    lowerBandCleanup(accountId, band ?? null).catch((err) => log.warn('friends: the age-band cleanup failed', { err: err.message }));
  });
  // Xoá tài khoản (D0-15): bỏ mọi dấu vết RAM; FK CASCADE dọn dòng CSDL.
  app.bus.on('account:deleted', ({ accountId } = {}) => {
    if (!accountId) return;
    caches.delete(accountId);
    lastArea.delete(accountId);
    dropAccountInvites(accountId);
    codeFails.delete(accountId);
  });

  async function lowerBandCleanup(accountId, band) {
    if (!db || !isUuid(accountId)) return;
    const rows = (await db.query(`SELECT f.friend_id, a.age_band AS friend_band FROM friends f
      JOIN accounts a ON a.id = f.friend_id
      WHERE f.account_id = $1 AND f.via = 'tea' AND a.status <> 'deleted'`, [accountId])).rows;
    for (const r of rows) {
      if (!canFriendByTea(band, r.friend_band ?? null)) await remove(accountId, r.friend_id);
    }
  }

  // ---- dịch vụ 'friends' ---------------------------------------------------------------------------------------------
  // D1-11 (link chính xác) dùng isFriend(); D1-12 (DM) dùng fnoOf/byFno; D1-25 đọc minorFriendFlags()/matrixBlocked().
  app.provide('friends', {
    list,
    fnoOf,
    byFno,
    add,
    remove,
    isFriend,
    prefsOf,
    channelChanged,   // D2-7: friends learn a channel change (EVENT FRIEND [CHANNEL, fno, ch])
    // Lời mời câm vì ma trận tuổi TRONG NGÀY (RAM, xoá lúc 0 giờ VN) — số lần theo người mời, cho trang quản trị.
    matrixBlocked() {
      const today = vnDayKey(now());
      const out = [];
      for (const [accountId, c] of matrixDays) if (c.day === today && c.n > 0) out.push({ accountId, count: c.n });
      return out;
    },
    // Cờ "người 18+ có ≥ 3 bạn dưới 16" cho trang quản trị (D1-25) — đọc thẳng CSDL, không nội dung tin nhắn.
    async minorFriendFlags() {
      if (!db) return [];
      return (await db.query(`SELECT f.account_id AS "accountId", c.display_name AS "displayName", count(*)::int AS n
          FROM friends f
          JOIN accounts a ON a.id = f.friend_id
          JOIN accounts own ON own.id = f.account_id
          LEFT JOIN characters c ON c.account_id = f.account_id
         WHERE own.age_band = '18+' AND a.status <> 'deleted' AND a.age_band IN ('u12', '12-13', '14-15')
         GROUP BY f.account_id, c.display_name HAVING count(*) >= 3`)).rows;
    },
  });

  // ---- đồng hồ ------------------------------------------------------------------------------------------------------
  app.bus.on('start', () => {
    app.timers.every(TEA_SWEEP_MS, 'friends_tea_sweep', teaSweep);
    app.timers.every(AREA_TICK_MS, 'friends_area', areaTick);
    app.timers.every(CODE_PURGE_MS, 'friends_code_purge', () => {
      if (!db) return;
      // §0.1 luật 11: mã kết bạn xoá 1 ngày sau khi hết hạn.
      db.query("DELETE FROM friend_codes WHERE expires_at < now() - interval '1 day'")
        .catch((e) => log.warn('friends: purging expired codes failed', { err: e.message }));
    });
  });
}
