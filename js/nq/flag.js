export const NQ_DEFAULT = false;
export const NQ_SYNC_DEFAULT = false;

function value(search, key, fallback) {
  const values = new URLSearchParams(search ?? '').getAll(key);
  if (values.length !== 1) return fallback;
  return values[0] === '1' ? true : values[0] === '0' ? false : fallback;
}
export function nqEnabled(search) { return value(search, 'nq2011', NQ_DEFAULT); }
export function nqSyncEnabled(search) { return nqEnabled(search) && value(search, 'nq2011sync', NQ_SYNC_DEFAULT); }
