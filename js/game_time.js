// One wall-clock policy for rendering, UI and weather. UTC+7 is fixed year round.
export const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
export const TIME_MODE_KEY = 'hp3d.timeMode.v1';
export function vnDayT(ms) {
  if (!Number.isFinite(ms)) throw new RangeError('Invalid clock');
  const n = ((ms + VN_OFFSET_MS) % 86400000 + 86400000) % 86400000;
  return n / 86400000;
}
export function vnHour(ms) { return vnDayT(ms) * 24; }
export function loadTimeMode() {
  try { return localStorage.getItem(TIME_MODE_KEY) === 'fast' ? 'fast' : 'vietnam'; }
  catch { return 'vietnam'; }
}
export function saveTimeMode(mode) {
  if (mode !== 'vietnam' && mode !== 'fast') throw new RangeError('Invalid time mode');
  try { localStorage.setItem(TIME_MODE_KEY, mode); } catch { /* private mode */ }
  window.dispatchEvent(new CustomEvent('hp-time-mode-change', { detail: mode }));
}
