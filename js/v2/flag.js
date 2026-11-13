// Kill switch: ?v2=0 keeps the legacy game; ?v2=1 enables v2 explicitly.
// Release flip: change only V2_DEFAULT and the V2DEF noibo default test line.
export const V2_DEFAULT = false;

export function v2From(search, defaultOn) {
  if (typeof search !== 'string') return defaultOn === true;
  const value = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('v2');
  if (value === '1') return true;
  if (value === '0') return false;
  return defaultOn === true;
}

export function v2Requested(search = globalThis.location?.search ?? '') {
  return v2From(search, V2_DEFAULT);
}
