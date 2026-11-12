import { API_ERR } from '../../../js/shared/protocol.js';
import { canPlay, isMinor, msUntilVnMidnight } from '../../../js/shared/safety.js';
import { AUTH_ERR } from '../api/auth.js';
import { httpError } from './router.js';

export const ACTOR_GATE_VERSION = 'actor-gate/1';

const unavailable = () => httpError(503, 'service_unavailable');
const required = (app, name, method) => {
  let service;
  try { service = app.has(name) ? app.get(name) : null; }
  catch { throw unavailable(); }
  if (typeof service?.[method] !== 'function') throw unavailable();
  return service;
};
const read = async fn => {
  try { return await fn(); }
  catch { throw unavailable(); }
};

/** Eligibility after verified authentication; keep the join gate's precedence.
 * Gameplay callers use the defaults. Privacy/safety self-service keeps its own
 * ownership boundary and must not inherit gameplay restrictions.
 */
export async function gateActor(app, accountId, { playtime = true, minAgeOk = canPlay } = {}) {
  if (typeof app.db?.one !== 'function') throw unavailable();
  const row = await read(() => app.db.one('SELECT status,age_band FROM accounts WHERE id=$1', [accountId]));
  if (!row || row.status === 'deleted') throw httpError(401, API_ERR.UNAUTHORIZED);
  if (row.status !== 'active') throw httpError(403, AUTH_ERR.BANNED);
  const chat = required(app, 'chat', 'isBanned');
  if (await read(() => chat.isBanned(accountId))) throw httpError(403, AUTH_ERR.BANNED);
  if (typeof minAgeOk !== 'function') throw unavailable();
  if (!await read(() => minAgeOk(row.age_band)) ||
      (app.config?.demo?.public && !['16-17', '18+'].includes(row.age_band))) throw httpError(403, API_ERR.AGE_BLOCKED);
  if (playtime && isMinor(row.age_band)) {
    const service = required(app, 'playtime', 'blocked');
    const budget = await read(() => service.blocked(accountId, row.age_band));
    if (typeof budget?.blocked !== 'boolean') throw unavailable();
    if (budget.blocked) {
      const now = Date.now();
      throw httpError(403, API_ERR.PLAYTIME_OVER, {
        retryAfterS: budget.retryAfterS,
        resetAt: new Date(now + msUntilVnMidnight(now)).toISOString(),
      });
    }
  }
  return { accountId, ageBand: row.age_band, status: row.status };
}
