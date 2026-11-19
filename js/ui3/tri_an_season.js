/* js/ui3/tri_an_season.js — seasonal switch for the "Tri ân 20/11" edition of the landing page (LANDING1).
 * Classic script. Loaded synchronously in <head>, right after js/ui3/theme.js and before the stylesheets,
 * so <html class="tri-an"> exists before first paint (no flash of the normal landing).
 *
 *   on  : Vietnam time 19/11/2026 00:00 -> 21/11/2026 24:00, or ?tri-an=1
 *   off : outside that window, or ?tri-an=0 (any other value, or a repeated parameter, follows the date)
 *   ?nq2011date=YYYY-MM-DDTHH:MM (Vietnam time, the game's own preview clock) moves the page clock too.
 * Outside the season this script writes nothing on <html> and js/brand.js never imports js/landing_tri_an.js.
 * Public API: window.hp3dTriAn = { on, why, start, end, now(), decide(search, nowMs) }.
 */
(() => {
  'use strict';
  const VN = 7 * 3600000;
  const START = Date.UTC(2026, 10, 19) - VN, END = Date.UTC(2026, 10, 22) - VN;
  function previewClock(search) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(new URLSearchParams(search).get('nq2011date') || '');
    if (!m) return null;
    const y = +m[1], mo = +m[2], d = +m[3], h = +m[4], mi = +m[5];
    if (y < 2000 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
    return Date.UTC(y, mo - 1, d, h, mi) - VN;
  }
  function decide(search, nowMs) {
    const forced = new URLSearchParams(search).getAll('tri-an');
    if (forced.length === 1 && (forced[0] === '1' || forced[0] === '0')) return { on: forced[0] === '1', why: 'query' };
    return { on: nowMs >= START && nowMs < END, why: 'date' };
  }
  let search = '';
  try { search = location.search; } catch { /* no location: stay on the date rule */ }
  let state = { on: false, why: 'error' }, now = () => Date.now();
  try {
    const preview = previewClock(search), shift = preview === null ? 0 : preview - Date.now();
    now = () => Date.now() + shift;
    state = decide(search, now());
    if (state.on) document.documentElement.classList.add('tri-an');
  } catch { /* never break the landing: stay on the normal page */ }
  window.hp3dTriAn = Object.freeze({ on: state.on, why: state.why, start: START, end: END, now, decide });
})();
