import {httpError} from '../http/router.js';
import {gateActor} from '../http/actor_gate.js';
import {isUuid} from '../chat/util.js';
import {createKeyedLimiter} from '../game/ratelimit.js';
import {AOI, NET} from '../../../js/shared/constants.js';
import {nqLookOk} from '../../../js/shared/nq_look_wire.js';

const MAX = 20000, RETAIN_MS = 30 * 60000;
const active = session => !!session?.conn && session.state === 'active';
// Same fallback as social/emote.js: old session fixtures belong to channel 1.
const chanOf = s => { const k = Number(s && s.channel); return Number.isInteger(k) && k >= 1 ? k : 1; };

export function register(app, opts = {}) {
  const now = () => opts.now?.() ?? app.nowMs?.() ?? Date.now();
  const looks = new Map(); // accountId -> {look, at}; deliberately no database or timer
  const readLimiter = createKeyedLimiter({rate:.4, burst:6, max:MAX});
  const postLimiter = createKeyedLimiter({rate:.2, burst:3, max:MAX});
  let swept = -Infinity;
  function sweep(at) {
    if (at - swept < 60000) return;
    swept = at;
    const sessions = app.get('sessions').byAccount;
    for (const [id, row] of looks) {
      const session = sessions.get(id);
      if (active(session)) row.at = at;
      else {
        // A limbo session retains the exact disconnect time for its resume lease.
        const disconnected = Number(session?.limboUntil) - NET.RESUME_S * 1000;
        const seen = Number.isFinite(disconnected) ? Math.max(row.at, disconnected) : row.at;
        if (at - seen > RETAIN_MS) looks.delete(id);
      }
    }
  }
  app.bus.on('player:leave',({session} = {}) => {
    const row = looks.get(session?.accountId);
    if (row) row.at = now();
  });
  async function identity(req, limiter) {
    const token = /^Bearer (.{1,4096})$/.exec(req.headers.authorization || '')?.[1];
    const claims = token && app.has('auth') && await app.get('auth').verifyAccess(token).catch(() => null);
    if (!isUuid(claims?.sub)) throw httpError(401,'unauthorized');
    if (!limiter.take(claims.sub,now())) throw httpError(429,'rate_limited');
    return gateActor(app,claims.sub);
  }
  // Runs before JSON parsing, including when the kill switch is off.
  app.http.use(async (req,res) => {
    if (!['/v1/nq/look','/v1/nq/look/'].includes(req.path) || !['GET','HEAD','POST'].includes(req.method)) return;
    req.nqLookActor = await identity(req,req.method === 'POST' ? postLimiter : readLimiter);
    if (app.config.nqLook?.enabled === true) return;
    if (req.method === 'POST') throw httpError(503,'nq_look_off');
    res.json({enabled:false,looks:[]}); return true;
  });
  app.http.post('/v1/nq/look',req => {
    const body = req.json;
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1 || !Object.hasOwn(body,'look') || !nqLookOk(body.look)) throw httpError(400,'bad_request');
    const at = now(), id = req.nqLookActor.accountId;
    sweep(at);
    if (body.look === 'none') looks.delete(id);
    else if (looks.get(id)?.look !== body.look) {
      if (!looks.has(id) && looks.size >= MAX) throw httpError(503,'nq_look_full');
      looks.set(id,{look:body.look,at});
    }
    return {enabled:true,look:body.look};
  },{bodyLimit:256});
  app.http.get('/v1/nq/look',req => {
    if (Object.keys(req.queryObj).length) throw httpError(400,'bad_request');
    sweep(now());
    const id = req.nqLookActor.accountId, self = looks.get(id)?.look ?? 'none';
    const session = app.get('sessions').byAccount.get(id), entity = session?.entity;
    const rows = [];
    if (active(session) && Number.isFinite(entity?.x) && Number.isFinite(entity?.z)) {
      const ch = chanOf(session), radius = AOI.RADIUS_MAX;
      app.get('social').sessionsNear(entity.x,entity.z,radius,other => {
        if (!active(other) || other.accountId === id || chanOf(other) !== ch || !Number.isInteger(other.netId) || other.netId <= 0 || !other.entity) return;
        const row = looks.get(other.accountId);
        if (!row) return;
        const d2 = (other.entity.x-entity.x)**2 + (other.entity.z-entity.z)**2;
        if (!Number.isFinite(d2) || d2 > radius*radius) return;
        rows.push({netId:other.netId,look:row.look,d2});
      },ch);
    }
    rows.sort((a,b) => a.d2-b.d2 || a.netId-b.netId);
    return {enabled:true,self,looks:rows.slice(0,128).map(({netId,look}) => ({netId,look}))};
  });
}
