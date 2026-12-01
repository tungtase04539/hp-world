// PLAYDATA1 (20/11/2026, owner decision): no dialog asks about play data any more. Entering the city accepts
// the Terms, which state the recording and its purpose; the switch lives in Feedback -> Data settings.
// This device remembers one value:
//   'new:<account id>'  that account was registered on this version and has not been switched on yet
//   'on'                recording was switched on here (by default for a new account, or by the player)
//   'off'               the player switched it off or deleted the data here; never switched on automatically again
// No value means the account existed before this version: it keeps whatever the server already holds.
// No imports: the entry screen loads this file before the world exists.
export const PLAY_DATA_KEY = 'hp3d.playData.v2';
const NEW = 'new:';
const local = () => { try { return globalThis.localStorage || null; } catch { return null; } };

export function readPlayData(storage = local()) {
  try { return storage?.getItem(PLAY_DATA_KEY) ?? null; } catch { return null; }
}
export function writePlayData(value, storage = local()) {
  try { storage.setItem(PLAY_DATA_KEY, value); return true; } catch { return false; }
}
// What the stored value means for the account now signed in: 'new' | 'on' | 'off' | null.
// A 'new' mark left by another account on a shared device counts for nobody else.
export function playDataState(raw, accountId) {
  if (raw === 'on' || raw === 'off') return raw;
  return typeof raw === 'string' && accountId != null && accountId !== '' && raw === NEW + accountId ? 'new' : null;
}
// Called by an entry flow only after the server has just CREATED this account. A choice already made on
// this device ('on' / 'off') is kept; an unfinished mark of another account is replaced.
export function markNewPlayData(accountId, storage = local()) {
  if (accountId == null || accountId === '') return false;
  try {
    const raw = storage.getItem(PLAY_DATA_KEY);
    if (raw === 'on' || raw === 'off' || raw === NEW + accountId) return false;
    storage.setItem(PLAY_DATA_KEY, NEW + accountId);
    return true;
  } catch { return false; }
}
// First successful GET /v1/demo/consent of a session -> what to do. Pure; never opens anything.
//   collect: start the local event queue now      enable: silently POST {enabled:true}
//   store:   value to remember, or null to leave the stored value alone
export function playDataDecision({ key, enabled }) {
  if (enabled === true) return { collect: true, enable: false, store: key === 'new' ? 'on' : null };
  return { collect: false, enable: key === 'new', store: null };
}
