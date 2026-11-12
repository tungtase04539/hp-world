import { assertSoloStore } from '../../shared/v2/index.js';
import { freezeData } from '../../shared/v2/econ.js';
import { SOLO_STREET_HELP_VERSION, readSoloStreetHelpSuccess } from './street_help.js';

const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const token = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(value);

/** The bounded archive list is not a consumption cursor. Exclude this account's
 * permanent completion receipts BEFORE limiting IDs, then use the producer's
 * reader to validate each immutable success. Read faults deliberately escape. */
export function soloStreetHelpFacts(tx, accountId, { limit = 128 } = {}) {
  if (!Number.isSafeInteger(limit) || limit <= 0) throw new RangeError('npc_fact_limit');
  if (assertSoloStore(tx) !== true) throw new TypeError('invalid_solo_store');
  if (!token(accountId) || ('accountId' in tx && tx.accountId !== accountId)) return Object.freeze([]);
  const completed = tx.get('npc80:' + accountId)?.completionReceipts ?? {};
  const archive = tx.get('v2.street_help:' + accountId);
  if (archive?.schema !== SOLO_STREET_HELP_VERSION || !plain(archive.helps)) return Object.freeze([]);
  const ids = Object.keys(archive.helps).sort().filter(id => token(id) && !Object.hasOwn(completed, 'street_events:' + id))
    .slice(0, Math.min(limit, 128));
  return freezeData(ids.flatMap(id => {
    const row = readSoloStreetHelpSuccess(tx, accountId, id);
    return row ? [{ kind: 'event', npcId: row.leadNpcId, completionId: row.helpId }] : [];
  }));
}
