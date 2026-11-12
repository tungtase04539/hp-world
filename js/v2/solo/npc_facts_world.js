import { assertSoloStore } from '../../shared/v2/index.js';
import { freezeData } from '../../shared/v2/econ.js';
import { VENDOR_POLICY_VERSION } from '../../shared/v2/npc80/vendor.js';

const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const token = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(value);
const canonical = value => typeof value === 'string' && /^npc\.n(?:0[1-9]|[1-7][0-9]|80)_[a-z0-9_]+$/.test(value);

function eligible(key, row) {
  if (!token(key) || !plain(row) || row.version !== VENDOR_POLICY_VERSION || !canonical(row.vendorId) ||
      !Number.isSafeInteger(row.at) || row.at < 0 || !Number.isSafeInteger(row.chargedPrice) || row.chargedPrice <= 0 ||
      typeof row.i !== 'string' || row.d !== null || !plain(row.r) || row.r.ok !== true || row.r.replay !== false ||
      row.r.vendorId !== row.vendorId || row.r.chargedPrice !== row.chargedPrice ||
      !Number.isSafeInteger(row.r.balance) || row.r.balance < 0) return false;
  let intent;
  try { intent = JSON.parse(row.i); } catch { return false; }
  return plain(intent) && Object.keys(intent).length === 4 &&
    ['kind', 'objectId', 'reqId', 'itemId'].every(field => Object.hasOwn(intent, field)) &&
    ['tea', 'vending'].includes(intent.kind) && typeof intent.objectId === 'string' && /^obj\.[a-z0-9_.:-]+$/.test(intent.objectId) &&
    typeof intent.reqId === 'string' && /^[a-z0-9_-]{8,80}$/.test(intent.reqId) &&
    typeof intent.itemId === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,99}$/.test(intent.itemId) &&
    (intent.kind !== 'tea' || intent.itemId === 'tea') && intent.itemId === row.itemId &&
    key === `w15:${intent.kind}:${intent.objectId}:${intent.reqId}`;
}

/** Committed NX96 receipts are the authority. Never quote again or infer a new
 * vendor from today's schedule, position or relationship. The owner reads each
 * selected receipt's recorded at in the same transaction to apply its game day. */
export function soloWorldBuyFacts(tx, accountId, { limit = 128 } = {}) {
  if (!Number.isSafeInteger(limit) || limit <= 0) throw new RangeError('npc_fact_limit');
  if (assertSoloStore(tx) !== true) throw new TypeError('invalid_solo_store');
  if (!token(accountId) || ('accountId' in tx && tx.accountId !== accountId)) return Object.freeze([]);
  const completed = tx.get('npc80:' + accountId)?.completionReceipts ?? {};
  const receipts = tx.get('v2.world.receipts');
  if (!plain(receipts)) return Object.freeze([]);
  return freezeData(Object.keys(receipts).sort().filter(key =>
    !Object.hasOwn(completed, 'world_buy:' + key) && eligible(key, receipts[key]))
    .slice(0, Math.min(limit, 128)).map(key => ({ kind: 'buy', npcId: receipts[key].vendorId, completionId: key })));
}
