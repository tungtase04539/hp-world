// N1 gender is a constrained profile choice, independent of movement authority.
import { ACTION, ACTION_RESULT, EVENT } from '../../../js/shared/protocol.js';
import { AOI } from '../../../js/shared/constants.js';
import { withN1Gender } from '../../../js/shared/n1.js';
import { Writer, encodeEvent } from '../../../js/shared/codec.js';
import {withVehicleTier} from '../../../js/shared/economy.js';
import {parseBool} from '../game/v2/registry.js';
const tierEnabled = app => (app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)) === true;
export function committedVehicleTier(app, social, session, tier) {
  if (!tierEnabled(app) || !session?.entity || session.state === 'closed' || !Number.isInteger(tier) || tier < 0 || tier > 3) return false;
  const entity = session.entity, bytes = withVehicleTier(entity.appearance, tier);
  entity.appearance.set(bytes);
  const lo = bytes[0] | bytes[1] << 8 | bytes[2] << 16 | bytes[3] << 24;
  const hi = bytes[4] | bytes[5] << 8 | bytes[6] << 16 | bytes[7] << 24;
  const packet = encodeEvent(new Writer(64), EVENT.LOOK, [entity.netId, lo, hi]);
  social.sessionsNear(entity.x, entity.z, AOI.RADIUS_MAX, peer => social.send(peer, packet), session.channel ?? 1);
  return true;
}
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
  social.onAdmit(s => {
    // Clear untrusted/old high bits before the initial appearance keyframe.
    // RESUME keeps the live server-approved tier; no client writes these bits.
    if (tierEnabled(app) && s.entity && !s.economyVehicleId) s.entity.appearance.set(withVehicleTier(s.entity.appearance, 0));
  });
}
