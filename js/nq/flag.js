export const NQ_DEFAULT = true;
export const NQ_SYNC_DEFAULT = true;
export const NQ_ID_SYNC_DEFAULT = false;

function value(search, key, fallback) {
  const values = new URLSearchParams(search ?? '').getAll(key);
  if (values.length !== 1) return fallback;
  return values[0] === '1' ? true : values[0] === '0' ? false : fallback;
}
export function nqEnabled(search) { return value(search, 'nq2011', NQ_DEFAULT); }
export function nqSyncEnabled(search) { return nqEnabled(search) && value(search, 'nq2011sync', NQ_SYNC_DEFAULT); }
export function nqIdSyncEnabled(search) { return nqSyncEnabled(search) && value(search, 'nq2011id', NQ_ID_SYNC_DEFAULT); }
