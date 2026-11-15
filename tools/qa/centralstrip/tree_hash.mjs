import { createHash } from 'node:crypto';

// QA identity only: 0.0001 m (0.1 mm) for lengths, and 0.0001 in the
// original units for every other numeric field. Never round runtime records.
export const TREE_HASH_SCALE = 10_000;

export function canonicalTreeRecords(records) {
  return ['centralstrip-outside-trees/1', TREE_HASH_SCALE, records.map(record =>
    Object.keys(record).filter(key => key !== 'ms').sort().map(key => {
      const value = record[key];
      if (typeof value === 'number') {
        const integer = Math.round(value * TREE_HASH_SCALE);
        if (!Number.isFinite(value) || !Number.isSafeInteger(integer)) {
          throw new RangeError('outside tree field cannot be quantised: ' + key);
        }
        return [key, integer === 0 ? 0 : integer];
      }
      if (value === null || typeof value === 'string' || typeof value === 'boolean') return [key, value];
      throw new TypeError('unsupported outside tree field: ' + key);
    }))];
}

export function outsideTreeHash(records) {
  // Keys use UTF-16 code-unit order (no locale). The outer list retains tree
  // publication order: reordering/duplicating trees must still fail the oracle.
  return createHash('sha256').update(JSON.stringify(canonicalTreeRecords(records))).digest('hex');
}
