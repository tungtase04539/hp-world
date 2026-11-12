import {freezeData} from '../../shared/v2/econ.js';

const KEY = 'v2.titles';
const validTitle = id => typeof id === 'string' && id.length <= 64 && /^title_[a-z0-9_]+$/.test(id);

export function createSoloTitles({store}) {
  if (!store?.get || !store?.set || !store?.tx) throw new TypeError('solo_titles_dependencies');
  function held() {
    const rows = store.get(KEY) ?? {};
    if (!rows || typeof rows !== 'object' || Array.isArray(rows) ||
      Object.entries(rows).some(([id, quantity]) => !validTitle(id) || !Number.isSafeInteger(quantity) || quantity < 1)) throw Error('invalid_solo_titles');
    return rows;
  }
  return Object.freeze({
    grant(titleId) {
      if (!validTitle(titleId)) throw new TypeError('invalid_title');
      return store.tx(() => {
        const rows = held();
        if (Object.hasOwn(rows, titleId)) return freezeData({granted: false});
        store.set(KEY, {...rows, [titleId]: 1});
        return freezeData({granted: true});
      });
    },
    list() {
      const rows = held();
      return freezeData(Object.keys(rows).sort().map(item_id => ({item_id, quantity: rows[item_id]})));
    },
  });
}
