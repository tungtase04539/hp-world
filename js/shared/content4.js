// Shared reward allowlist. Starter grants must continue to grant only STARTER_ITEMS.
export const CONTENT4_COSMETICS = Object.freeze(['d4_frame_leaf', 'd4_frame_window', 'd4_title_lamplighter', 'd4_frame_notebook', ...Array.from({ length: 30 }, (_, i) => `d4_title_${i + 1}`)]);
export const content4Quest = q => q?.deskFallback === true;
export function calendarEligible(calendar, utcMs) {
  if (!calendar) return true;
  if (!Number.isFinite(utcMs) || utcMs < calendar.startAt) return false;
  const day = Math.floor((utcMs + 7 * 3600000) / 86400000) - Math.floor((calendar.startAt + 7 * 3600000) / 86400000);
  return (calendar.durationDays === undefined || utcMs < calendar.startAt + calendar.durationDays * 86400000) &&
    (calendar.dayIndex === undefined || day % 7 === calendar.dayIndex);
}
