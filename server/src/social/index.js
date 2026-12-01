import * as appearance from './appearance.js';
// social/index.js — OWNER: D1-7. Dịch vụ 'social': bộ định tuyến cho các WP xã hội Đợt 1 (D1-8…D1-12).
//
// The gateway calls this service for ACTION types ≥ 18 (and EMOTE) and for CHANNEL.BENCH/DM chat. The service owns
// nothing game-specific: it holds one handler per action type, one {route, deliver} per chat channel, the lifecycle
// fan-outs (admit / leave / state / caps) and the small helpers the later WPs share (sessionsNear, sessionOf, send,
// capsOn, blocked). Every handler call is isolated: one bad WP handler must never break the gateway.
//
// Fail-closed rules live here too: `capsOn()` is the CAPS bit of the CURRENT connection (reset by attach), and
// `blocked()` trusts chat.blocks(), which is closed while the block list is still loading.
import { CAPS } from '../../../js/shared/protocol.js';
import * as emote from './emote.js';
import * as friends from './friends.js';
import * as bench from './bench.js';
import * as meet from './meet.js';
import * as dm from './dm.js';
import * as mapPins from './map_pins.js';
import * as ride from './ride.js';   // XE V2: ghế khách trên mọi loại xe
import * as shuttleDuo from './shuttle_duo.js';

export function createSocial({ app, log }) {
  const actions = new Map();      // ACTION type → handler
  const channels = new Map();     // CHANNEL → {route, deliver}
  const admitFns = [], leaveFns = [], stateFns = [], capsFns = [];

  // A throwing (or rejecting) handler is logged and skipped; the other handlers still run.
  function fire(list, ...args) {
    for (const fn of list) {
      try {
        const r = fn(...args);
        if (r && typeof r.catch === 'function') r.catch((e) => log?.warn?.('social handler rejected', { err: e.message }));
      } catch (e) { log?.warn?.('social handler threw', { err: e.message }); }
    }
  }

  const sessions = () => (app.has('sessions') ? app.get('sessions') : null);
  const chatSvc = () => (app.has('chat') ? app.get('chat') : null);
  const accOf = (v) => (typeof v === 'string' ? v : v && v.accountId ? v.accountId : null);
  const ramHas = (v, id) => !!(v && typeof v === 'object' && v.blocked && typeof v.blocked.has === 'function' && v.blocked.has(id));

  const service = {
    // ---- registration (one handler per action type / channel) -------------------------------------------------------
    onAction(type, fn) {
      const t = Number(type);
      if (!Number.isInteger(t)) return;
      if (typeof fn === 'function') actions.set(t, fn); else actions.delete(t);
    },
    handlerFor(type) { return actions.get(Number(type)) || null; },
    onChannel(ch, { route, deliver } = {}) {
      const c = Number(ch);
      if (!Number.isInteger(c)) return;
      channels.set(c, { route: typeof route === 'function' ? route : null, deliver: typeof deliver === 'function' ? deliver : null });
    },
    channelFor(ch) { return channels.get(Number(ch)) || null; },
    routeFor(ch) { const e = channels.get(Number(ch)); return e && e.route ? e.route : null; },
    deliverFor(ch) { const e = channels.get(Number(ch)); return e && e.deliver ? e.deliver : null; },

    // ---- read helpers ----------------------------------------------------------------------------------------------
    // Every ACTIVE session of channel `ch` within r — the same AOI grid walk as deliverSay in the gateway. Đợt 2: the
    // caller NAMES the channel (default 1); the walk only sees that channel's grid, so a social radius rule can never
    // reach across a channel boundary (§0.1 "Kênh").
    sessionsNear(x, z, r, fn, ch = 1) {
      const S = sessions();
      if (!S || typeof fn !== 'function') return;
      S.world.forNear(x, z, r, (o) => {
        const q = o.session;
        if (q && q.conn && q.state === 'active') fn(q);
        return false;
      }, undefined, ch);
    },
    sessionOf(accountId) {
      const S = sessions();
      const s = S && S.get(accountId);
      return s && s.state === 'active' && s.conn ? s : null;
    },
    // safe send: the connection may be gone by the time an async handler answers
    send(session, bytes) {
      try { if (session && session.conn && bytes) session.conn.send(bytes); } catch { /* stale socket */ }
    },
    // CAPS belongs to the connection; attach() resets it, so a plain session object (tests) is never "capable".
    capsOn(session) { return !!(session && session.conn && ((Number(session.caps) || 0) & CAPS.SOCIAL1) !== 0); },
    // a blocked b or b blocked a: the in-RAM sets first, then the persistent list. chat.blocks() fails CLOSED while
    // the list is unknown (has() = true), a DB error there also counts as blocked (§0.1).
    blocked(a, b) {
      const ai = accOf(a), bi = accOf(b);
      if (!ai || !bi || ai === bi) return false;
      if (ramHas(a, bi) || ramHas(b, ai)) return true;
      try {
        const c = chatSvc();
        if (!c || typeof c.blocks !== 'function') return false;
        const sa = c.blocks(ai);
        if (sa && sa.has(bi)) return true;
        const sb = c.blocks(bi);
        return !!(sb && sb.has(ai));
      } catch (e) {
        log?.warn?.('blocked() failed — staying closed', { err: e.message });
        return true;
      }
    },

    // ---- lifecycle -------------------------------------------------------------------------------------------------
    onAdmit(fn) { if (typeof fn === 'function') admitFns.push(fn); },
    onLeave(fn) { if (typeof fn === 'function') leaveFns.push(fn); },
    onState(fn) { if (typeof fn === 'function') stateFns.push(fn); },
    onCaps(fn) { if (typeof fn === 'function') capsFns.push(fn); },
    // called by the gateway (attach / accepted STATE) and by the bus (player:leave, social:caps)
    admit(session, info = {}) { fire(admitFns, session, { resumed: info.resumed === true, takeover: info.takeover === true }); },
    leave(session) { fire(leaveFns, session); },
    state(session) { if (stateFns.length) fire(stateFns, session); },
    caps(session) { fire(capsFns, session); },
    get stateHandlerCount() { return stateFns.length; },
  };
  return service;
}

export async function register(app) {
  const log = app.log.child({ mod: 'social' });
  const social = createSocial({ app, log });
  app.provide('social', social);
  // The per-feature modules fill these in: D1-8 emote, D1-9 friends, D1-10 bench, D1-11 meet, D1-12 dm.
  for (const mod of [emote, friends, bench, meet, dm, mapPins, ride, appearance, shuttleDuo]) mod.register(app, social);
  app.bus.on('social:caps', ({ session } = {}) => { if (session) social.caps(session); });
  app.bus.on('player:leave', ({ session } = {}) => { if (session) social.leave(session); });
}
