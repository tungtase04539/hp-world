import {freezeData} from '../../shared/v2/econ.js';
import {triKyAwards} from '../../shared/v2/npc80/tri_ky.js';
import {createSoloTitles} from './titles.js';

/** Borrow the NPC adapter's store and account. No new solo registration or save. */
export function createSoloTriKy({store, accountId = 'solo', current = () => true}) {
  if (!store?.get || !store?.set || !store?.tx || typeof accountId !== 'string' || !accountId) throw new TypeError('solo_tri_ky_dependencies');
  const titles = createSoloTitles({store}), transaction = store.tx.bind(store);
  return Object.freeze({read() {
    if (!current()) throw Error('unavailable');
    if (store.status?.().persistent !== true) return freezeData({titles: []});
    return transaction(() => {
      const npcs = store.get('npc80:' + accountId)?.state?.npcs;
      const rows = npcs && typeof npcs === 'object' && !Array.isArray(npcs) ?
        Object.entries(npcs).map(([npcId, row]) => ({npcId, points: row?.points})) : [];
      if (!current()) throw Error('unavailable');
      if (store.status?.().persistent !== true) return freezeData({titles: []});
      const awards = triKyAwards(rows), held = new Set(titles.list().map(row => row.item_id));
      for (const titleId of awards) if (!held.has(titleId)) titles.grant(titleId);
      return freezeData({titles: awards.map(titleId => ({npcId: 'npc.' + titleId.slice('title_tri_ky_'.length), titleId}))});
    });
  }});
}
