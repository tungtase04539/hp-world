import {createRareItems} from '../game/rare_items.js';
import {loadSoCatalog} from '../game/so.js';
import {loadOriginStory, loadOriginTables} from '../game/origin.js';
import {readFile} from 'node:fs/promises';
import {httpError} from '../http/router.js';
import {gateActor} from '../http/actor_gate.js';
import {isUuid} from '../chat/util.js';
import {createKeyedLimiter} from '../game/ratelimit.js';

/** Only G0c's resolved decision is accepted. No fallback flag/bus parser. */
export async function register(app, ctx = {}) {
  if (ctx.enabled !== true) return;
  const catalog = ctx.catalog ?? loadSoCatalog();
  const story = ctx.sides ? {sides: ctx.sides} : await loadOriginStory();
  const tables = ctx.tables ?? {...await loadOriginTables(), events: JSON.parse(await readFile(new URL('../../../content/v2/events.json', import.meta.url), 'utf8'))};
  const now = () => Math.floor(app.nowMs()), policy = catalog.pages.layout.rules.api;
  const limiter = createKeyedLimiter({rate: policy.ratePerSecond, burst: policy.rateBurst, max: 20000});
  const eligibility = async accountId => {
    await gateActor(app, accountId);
    try {
      if (!app.has('quest3Authority') || typeof app.get('quest3Authority')?.context !== 'function') throw httpError(503, 'service_unavailable');
      const value = await app.get('quest3Authority').context(accountId);
      return value?.canPlay === true && !value.dailyLimitReached;
    } catch { throw httpError(503, 'service_unavailable'); }
  };
  const service = createRareItems({db: app.db, catalog, sides: story.sides, tables, bus: ctx.bus, now, eligibility,
    getSo: () => app.has('so') ? app.get('so') : null, warn: (...args) => app.log?.warn?.(...args)});
  app.provide('rareItems', service);
  app.http.get('/v1/rare_items/sync', async req => {
    try {
      const token = /^Bearer (.{1,4096})$/.exec(req.headers.authorization || '')?.[1];
      const claims = token && await app.get('auth').verifyAccess(token).catch(() => null);
      if (!isUuid(claims?.sub)) throw httpError(401, 'unauthorized');
      if (!limiter.take(claims.sub, now())) throw httpError(429, 'rate_limited');
      return await service.reconcile(claims.sub);
    } catch (error) { throw httpError(error.status || 503, error.status ? error.code || error.message : 'service_unavailable', error.status ? error.extra : undefined); }
  });
  service.start();
  app.onStop(() => service.stop());
}
