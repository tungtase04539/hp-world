// All instants are injected UTC milliseconds. Calendar counters use UTC+7.
export const GAME_DAY_S = 7175;
export const V2_CLOCK_EPOCH_MS = Date.UTC(2026, 10, 1, 17, 0, 0);
const dayMs = GAME_DAY_S * 1000;
const validTime = ms => Number.isFinite(ms) && Math.abs(ms) < 8e15;
const error = () => Object.freeze({ ok: false, code: 'invalid_time' });
const elapsed = ms => ms - V2_CLOCK_EPOCH_MS;
const phaseMs = ms => ((elapsed(ms) % dayMs) + dayMs) % dayMs;
export const gameHourFloat = Object.freeze(ms => validTime(ms) ? phaseMs(ms) / dayMs * 24 : 0);
export const gameTime = Object.freeze(ms => {
  if (!validTime(ms)) return error();
  const h = gameHourFloat(ms), wholeMinutes = Math.floor(h * 60 + 1e-8);
  return Object.freeze({ day: Math.floor(elapsed(ms) / dayMs), hour: Math.floor(wholeMinutes / 60) % 24,
    minute: wholeMinutes % 60, phase: h >= 6 && h < 18 ? 'day' : 'night',
    nightShift: h >= 22 || h < 6, golden: h >= 6 && h < 7 || h >= 17 && h < 18 });
});
export const realMsUntilGameHour = Object.freeze((ms, h) => {
  if (!validTime(ms) || !Number.isFinite(h) || h < 0 || h >= 24) return 0;
  const delta = h * dayMs / 24 - phaseMs(ms);
  return delta >= -1e-6 ? Math.max(0, delta) : delta + dayMs;
});
export const vnDay = Object.freeze(ms => validTime(ms) ? new Date(ms + 7 * 3600000).toISOString().slice(0, 10) : error());
export const isDayPlayed = Object.freeze(minutes => Number.isFinite(minutes) && minutes >= 10);
export const vnWeekday = Object.freeze(nowMs => {
  if (!validTime(nowMs)) return error();
  return new Date(`${vnDay(nowMs)}T00:00:00Z`).getUTCDay();
});
