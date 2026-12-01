// js/shared/safety.js — age bands, Vietnam day boundaries and the chat-gate policy (DOT0_SPEC §2.2). Pure ESM:
// no DOM, no three, no Intl/timezone APIs. The SERVER owns every decision here; the client only displays results.
//
// The policy functions are deliberately fail-closed: bad or missing input never grants free text. Every function
// returns a fresh result object, so callers can keep or mutate it without touching shared state.

import { CHAT_MODE, CHAT_MODE_REASON } from './protocol.js';

// Age bands, youngest first. Only these exact strings are valid; anything else counts as "not declared".
export const AGE_BANDS = Object.freeze(['u12', '12-13', '14-15', '16-17', '18+']);

export function isAgeGroup(v) {
  return typeof v === 'string' && AGE_BANDS.includes(v);
}

export const isAgeBand = isAgeGroup;

// Everything except 18+ is a minor — including an account that has not declared a band yet (pre-Dợt 0 accounts).
export function isMinor(band) {
  return band !== '18+';
}

// u12 may not enter the world; an undeclared band (null) is an old account and may still play under restrictions.
export function canPlay(band) {
  return band !== 'u12';
}

export function canShareExactLocation(band) {
  return band === '16-17' || band === '18+';
}

// Bands may be lowered by the player at any time; raising one needs the owner's admin page. An unknown `from`
// (indexOf = -1) can never be "raised" to a known band.
export function canChangeAgeBand(from, to) {
  return isAgeGroup(to) && (from == null || AGE_BANDS.indexOf(to) <= AGE_BANDS.indexOf(from));
}

// Daily play budget in seconds. u12 is 0 (cannot play), 18+ is unlimited, everyone else (null included) gets the
// configured minor budget.
export function dailyLimitS(band, minorDailyS) {
  if (band === '18+') return Infinity;
  if (band === 'u12') return 0;
  return minorDailyS;
}

const DAY_MS = 86_400_000;
const VN_OFFSET_MS = 7 * 3_600_000;   // Vietnam is UTC+7 all year (no DST).

// 'YYYY-MM-DD' of the Vietnam calendar day that contains `ms`.
export function vnDayKey(ms) {
  return new Date(ms + VN_OFFSET_MS).toISOString().slice(0, 10);
}

// Milliseconds until the next 00:00 Vietnam time: (0, 86_400_000]. Exactly at midnight the answer is a full day.
export function msUntilVnMidnight(ms) {
  const shifted = ms + VN_OFFSET_MS;
  return DAY_MS - (((shifted % DAY_MS) + DAY_MS) % DAY_MS);
}

// Defaults mirror server/src/config.js §2.4 (D0-5 wires the real config in; the shared policy keeps safe defaults).
const DEFAULT_MIN_PLAY_S = 3600;          // CHAT_FREE_MIN_PLAY_S
const DEFAULT_MIN_ACCOUNT_AGE_S = 86_400; // CHAT_FREE_MIN_ACCOUNT_AGE_H = 24
const DEFAULT_CLEAN_DAYS = 7;             // CHAT_FREE_CLEAN_DAYS

// Opus review: values read from the database arrive as Date (timestamptz) or numeric strings (int8): a Date
// sanction time must never be read as "never sanctioned" (that would open free text). Anything else falls back.
function finiteOr(v, fallback) {
  const n = typeof v === 'number' ? v
    : v instanceof Date ? v.getTime()
      : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

// Central child-safety policy: may this account type free text, and if not, why + how long until it may?
// Steps are evaluated in the §2.2 order; the FIRST matching reason wins. See DOT0_SPEC §2.2.
export function chatModeFor(p, nowMs) {
  const o = p ?? {};
  const now = finiteOr(nowMs, Date.now());
  const preset = (reason, waitS) => ({ mode: CHAT_MODE.PRESET, reason, waitS });

  // 1. The owner's kill switch beats everything.
  if (o.freeTextEnabled !== true) return preset(CHAT_MODE_REASON.SWITCH_OFF, 0);
  // 2. No age band declared → treat as a young minor until they declare one.
  if (o.band == null) return preset(CHAT_MODE_REASON.UNKNOWN_AGE, 0);
  // 3. Only 16-17 and 18+ may ever type free text.
  if (o.band !== '16-17' && o.band !== '18+') return preset(CHAT_MODE_REASON.AGE, 0);

  const minPlayS = finiteOr(o.minPlayS, DEFAULT_MIN_PLAY_S);
  const minAccountAgeS = finiteOr(o.minAccountAgeS, DEFAULT_MIN_ACCOUNT_AGE_S);
  const cleanDays = finiteOr(o.cleanDays, DEFAULT_CLEAN_DAYS);
  const playRaw = finiteOr(o.playSeconds, 0);
  const playSeconds = playRaw < 0 ? 0 : playRaw;

  // 4. A mute/shadow/ban that started inside the clean window keeps the account on preset phrases.
  const lastSanctionMs = finiteOr(o.lastSanctionMs, 0);
  if (lastSanctionMs > 0) {
    const cleanWindowMs = cleanDays * DAY_MS;
    if (lastSanctionMs > now - cleanWindowMs) {
      return preset(CHAT_MODE_REASON.SANCTION, Math.max(0, Math.ceil((lastSanctionMs + cleanWindowMs - now) / 1000)));
    }
  }

  // 5. New accounts wait both the minimum account age and the minimum play time. A missing creation time counts
  //    as "created just now", which fails closed.
  const accountCreatedMs = finiteOr(o.accountCreatedMs, now);
  const accountAgeMs = now - accountCreatedMs;
  if (accountAgeMs < minAccountAgeS * 1000) {
    const waitAccountS = Math.ceil((minAccountAgeS * 1000 - accountAgeMs) / 1000);
    const waitPlayS = Math.ceil(Math.max(0, minPlayS - playSeconds));
    return preset(CHAT_MODE_REASON.NEW_ACCOUNT, Math.max(0, waitAccountS, waitPlayS));
  }

  // 6. Enough play time accumulated?
  if (playSeconds < minPlayS) {
    return preset(CHAT_MODE_REASON.PLAY_TIME, Math.max(0, Math.ceil(minPlayS - playSeconds)));
  }

  // 7. All gates passed.
  return { mode: CHAT_MODE.FREE, reason: CHAT_MODE_REASON.NONE, waitS: 0 };
}
