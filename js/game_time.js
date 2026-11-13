import { v2Requested } from './v2/flag.js';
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

export const PHO_MODE = 'pho';
// Same query rule as the guarded v2 boot in main.js; safe in plain Node too.
export function gameClockRequested(search = globalThis.location?.search ?? '') {
  return typeof search === 'string' && v2Requested(search);
}
let clockImport, gameClock = null;
export function loadGameClock(search) {
  if (!gameClockRequested(search)) return Promise.resolve(null);
  return clockImport ??= import('./shared/v2/clock.js').then(clock => {
    gameClock = clock;
    return clock;
  }).catch(error => { console.warn('[v2] clock unavailable', error); return null; });
}
export function loadedGameClock() { return gameClock; }
if (gameClockRequested()) loadGameClock();

export function phoClockCopy(nowMs, clock, { lang = 'vi', solo = false } = {}) {
  const en = lang === 'en', time = clock.gameTime(nowMs), h = clock.gameHourFloat(nowMs);
  const period = h >= 6 && h < 11 ? ['Buổi sáng', 'Morning']
    : h >= 11 && h < 13 ? ['Buổi trưa', 'Midday']
    : h >= 13 && h < 18 ? ['Buổi chiều', 'Afternoon']
    : h >= 18 && h < 22 ? ['Buổi tối', 'Evening']
    : ['Ca đêm (+15 % tiền ca)', 'Night shift (+15 % shift pay)'];
  const day = h >= 6 && h < 18;
  const minutes = Math.max(1, Math.ceil(clock.realMsUntilGameHour(nowMs, day ? 18 : 6) / 60000));
  return Object.freeze({
    title: en ? 'City time' : 'Giờ phố',
    value: `${String(time.hour).padStart(2, '0')}:${String(time.minute).padStart(2, '0')}`,
    line2: `${period[en ? 1 : 0]} · ${en ? `${day ? 'dark' : 'light'} in ${minutes} real min` : `${day ? 'trời tối' : 'trời sáng'} sau ${minutes} phút thật`}${solo ? en ? ' · device clock' : ' · theo giờ máy' : ''}`,
    info: en ? 'A city day lasts about 2 real hours: light 06:00–18:00, dark 18:00–06:00, about 1 real hour each. Everyone online shares the same city time. It drifts a little every real day, so playing at the same hour still brings morning, noon and night.'
      : '1 ngày ở phố dài khoảng 2 giờ thật: trời sáng 06:00–18:00, trời tối 18:00–06:00, mỗi nửa khoảng 1 giờ thật. Mọi người chơi trực tuyến cùng một giờ phố. Mỗi ngày thật giờ phố lệch dần, nên chơi cùng một giờ vẫn gặp đủ sáng, trưa, tối.',
  });
}
