// N1 gender is a constrained profile choice, independent of movement authority.
import { ACTION, ACTION_RESULT, EVENT } from '../../../js/shared/protocol.js';
import { AOI } from '../../../js/shared/constants.js';
import { withN1Gender } from '../../../js/shared/n1.js';
import { Writer, encodeEvent } from '../../../js/shared/codec.js';
export function createAppearance({ app, social }) {
  const w = new Writer(64);
  return async (s, m) => {
    if (!s?.entity || !Number.isInteger(m?.arg) || (m.arg !== 0 && m.arg !== 1) || m.target !== 0) return ACTION_RESULT.INVALID;
    const t = app.nowMs();
    if (s.n1AppearanceAt !== undefined && t - s.n1AppearanceAt < 2000) return ACTION_RESULT.RATE;
    s.n1AppearanceAt = t;
    // Write succeeds before publishing; migration defaults every legacy account to male.
    await app.db.query('UPDATE characters SET n1_gender = $2 WHERE account_id = $1', [s.accountId, m.arg]);
    const e = s.entity;
    if (!e || s.state === 'closed') return ACTION_RESULT.DENIED;
    e.appearance.set(withN1Gender(e.appearance, m.arg ? 'female' : 'male'));
    const b = e.appearance;
    const lo = b[0] | b[1] << 8 | b[2] << 16 | b[3] << 24;
    const hi = b[4] | b[5] << 8 | b[6] << 16 | b[7] << 24;
    const bytes = encodeEvent(w, EVENT.LOOK, [e.netId, lo, hi]);
    social.sessionsNear(e.x, e.z, AOI.RADIUS_MAX, r => social.send(r, bytes), s.channel ?? 1);
    return ACTION_RESULT.OK;
  };
}
export function register(app, social) {
  social.onAction(ACTION.APPEARANCE, createAppearance({ app, social }));
}
