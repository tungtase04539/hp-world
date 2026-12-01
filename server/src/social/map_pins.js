// Ghim bản đồ tạm trong RAM. Cả gửi và nhận đều kiểm tuổi hiện tại + quan hệ bạn + chặn hai chiều.
import { canShareExactPin } from '../../../js/shared/trust.js';
import { httpError } from '../http/router.js';
import { gateActor } from '../http/actor_gate.js';
import { isUuid } from '../chat/util.js';
import { createKeyedLimiter } from '../game/ratelimit.js';

const TTL = 2 * 3600_000, MAX_INBOX = 10;
const validPoint = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.z) && Math.hypot(p.x,p.z) <= 1588;
export function register(app, social) {
  const inbox = new Map(), limiter = createKeyedLimiter({ rate: 10 / 60, burst: 10, max: 50_000 });
  const readLimiter = createKeyedLimiter({ rate: 10 / 60, burst: 10, max: 50_000 });
  async function account(req) {
    const h = req.headers.authorization || '', token = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
    if (!token || token.length > 4096 || !app.has('auth')) throw httpError(401, 'unauthorized');
    const r = await app.get('auth').verifyAccess(token).catch(() => null), id = r?.accountId || r?.sub;
    if (!isUuid(id)) throw httpError(401, 'unauthorized');
    return id;
  }
  async function band(id) {
    const r = await app.db.one('SELECT age_band, status FROM accounts WHERE id = $1', [id]);
    return r?.status === 'active' ? r.age_band : null;
  }
  async function allowed(from, to) {
    if (!isUuid(to) || from === to) return false;
    const f = app.get('friends');
    const friends = await f.isFriend(from, to) && await f.isFriend(to, from);
    if (!friends) return false;
    // Unknown block set fails closed: load both persistent sets before asking the in-RAM social matrix.
    const chat = app.has('chat') ? app.get('chat') : null;
    if (!chat || typeof chat.loadAccount !== 'function') return false;
    let blocked = true;
    try { const a = await chat.loadAccount(from), b = await chat.loadAccount(to); blocked = !a || !b || a.has(to) || b.has(from) || social.blocked(from, to); }
    catch { blocked = true; }
    return canShareExactPin(await band(from), await band(to), friends, blocked);
  }
  app.http.post('/v1/map/pins', async (req) => {
    const from = await account(req);
    await gateActor(app, from, { playtime: true });
    if (!limiter.take(from)) throw httpError(429, 'rate_limited');
    const b = req.json || {}, fno = Number(b.fno), p = b.pin;
    if (!Number.isInteger(fno) || fno < 1 || !validPoint(p) || !/^#[0-9a-f]{6}$/i.test(String(p.color || ''))) throw httpError(400, 'bad_request');
    const target = (await app.get('friends').list(from)).find((f) => f.fno === fno)?.friendId;
    if (!target || !(await allowed(from, target))) throw httpError(403, 'pin_denied');
    const rows = (inbox.get(target) || []).filter((v) => v.expires > Date.now());
    rows.push({ from, x: Math.round(p.x), z: Math.round(p.z), color: p.color, expires: Date.now() + TTL });
    inbox.set(target, rows.slice(-MAX_INBOX));
    return { sent: true };
  });
  app.http.get('/v1/map/pins', async (req) => {
    const me = await account(req);
    await gateActor(app, me, { playtime: true });
    if (!readLimiter.take(me)) throw httpError(429, 'rate_limited');
    const rows = inbox.get(me) || []; inbox.delete(me);
    const pins = [];
    for (const p of rows) if (p.expires > Date.now() && await allowed(p.from, me)) pins.push({ x: p.x, z: p.z, color: p.color });
    return { pins };
  });
  app.bus.on('account:age_band', ({ accountId } = {}) => { if (accountId) inbox.delete(accountId); });
  app.timers.every(60_000, 'map_pins_sweep', () => { for (const [id, rows] of inbox) { const live = rows.filter((p) => p.expires > Date.now()); if (live.length) inbox.set(id, live); else inbox.delete(id); } limiter.sweep(); readLimiter.sweep(); });
}
