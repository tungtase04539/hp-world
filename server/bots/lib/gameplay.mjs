// Optional real HTTP gameplay alongside the existing road/STATE/chat bot.
// No teleport, direct DB rewards, authority bypass or fake completion.
import { randomUUID } from 'node:crypto';
import { interiorPlaces } from '../../../js/shared/interior.js';

export function installGameplay(bot) {
  let due = 0, busy = false, step = bot.s.idx % 5, inside = false;
  const record = (path, r) => {
    bot.W.bump(bot.W.http, 'gameplay ' + path + ' ' + r.status + ' ' + (r.body?.error || r.body?.code || 'ok'));
    return r;
  };
  async function task() {
    const token = await bot._ensureAccess();
    if (!token || bot.stopped) return;
    const get = async p => record(p, await bot._httpGet(p, token));
    const post = async (p, b) => record(p, await bot._httpAuth(p, b, token));
    switch (step++ % 5) {
      case 0: {
        const r = await get('/v1/jobs3');
        const offer = r.body?.jobs?.find(j => j.available && j.offerId && j.status === 'offered');
        if (offer) await post('/v1/jobs3/accept', { offerId: offer.offerId, reqId: step % 65536 });
        break;
      }
      case 1: {
        const r = await get('/v1/talents');
        const s = r.body?.state || r.body;
        if (r.status === 200 && Number.isInteger(s?.revision)) {
          await post('/v1/talents/command', { apiVersion: 1, reqId: randomUUID(), kind: 'group_create', expectedRevision: s.revision, missionId: 'dinner', ranked: false });
        }
        break;
      }
      case 2: await get('/v1/clubs'); break;
      case 3: await get('/v1/platform/party'); break;
      case 4: {
        // Only enter from a position the honest movement bot actually reached.
        if (inside) {
          const r = await post('/v1/interiors', { action: 'leave' });
          if (r.status === 200) inside = false;
        } else {
          const p = interiorPlaces().find(p => Math.hypot(bot.x - p.x, bot.z - p.z) < 5);
          if (p) {
            const r = await post('/v1/interiors', { action: 'join', location: p.id });
            inside = r.status === 200;
          }
        }
        break;
      }
    }
  }
  bot.tickHook = (_b, now) => {
    if (!busy && now >= due) {
      due = now + (8 + bot.rand() * 17) * 1000;
      busy = true;
      task().catch(e => bot.W.err('gameplay:' + (e.cause?.code || e.message))).finally(() => { busy = false; });
    }
    return false;
  };
}
