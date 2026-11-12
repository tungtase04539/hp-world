/** Opt-in only; callers supply the query string. */
export function npcmEnabled(search = '') {
  return new URLSearchParams(search).get('npcm') === '1';
}
