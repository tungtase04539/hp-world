// js/shared/trust.js — Đợt 1 trust ladder (DOT1_SPEC §2.2). Pure ESM: no DOM, no three, no database.
// Shared by the SERVER (which computes the level and sends EVENT TRUST) and by tests; the client only displays it.
//
// Three levels: 0 NEW, 1 KNOWN, 2 LOCAL. The level is recomputed from the data on every call — nothing is stored as a
// "granted right", so a sanction or a lowered age band takes effect immediately. Every junk input fails CLOSED:
// missing data behaves like a brand-new account, a broken sanction date behaves like a sanction in force, and only
// `freeTextEnabled === true` opens free text (the owner's kill switch beats everything, DOT0_SPEC §2.2).

import { AGE_BANDS, isAgeGroup, canShareExactLocation } from './safety.js';
import { CHAT_MODE, CHAT_MODE_REASON, TRUST_CAP_BIT } from './protocol.js';

const DAY_MS = 86_400_000;

// Defaults mirror §0.1 / §2.2. Callers (server/src/config.js) may pass overrides; TRUST_DEFAULTS is never mutated.
export const TRUST_DEFAULTS = Object.freeze({
  l1: Object.freeze({ ageS: 86400, playS: 3600, cleanDays: 7 }),
  l2: Object.freeze({ ageS: 259200, playS: 7200, cleanDays: 14, reportDays: 30 }),
  backlogFactor: 2,
});

// Same reader as safety.js (private there): a number, a Date, or a non-empty numeric string (Postgres int8 arrives as
// text); anything else → fallback.
function finiteOr(v, fallback) {
  const n = typeof v === 'number' ? v
    : v instanceof Date ? v.getTime()
      : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

// A non-negative threshold from the config; missing / junk / negative → the safe default.
function numOr(v, fallback) {
  const n = finiteOr(v, NaN);
  return n >= 0 ? n : fallback;
}

function normalizeCfg(cfg) {
  const c = cfg && typeof cfg === 'object' ? cfg : {};
  const a = c.l1 && typeof c.l1 === 'object' ? c.l1 : {};
  const b = c.l2 && typeof c.l2 === 'object' ? c.l2 : {};
  return {
    l1: {
      ageS: numOr(a.ageS, TRUST_DEFAULTS.l1.ageS),
      playS: numOr(a.playS, TRUST_DEFAULTS.l1.playS),
      cleanDays: numOr(a.cleanDays, TRUST_DEFAULTS.l1.cleanDays),
    },
    l2: {
      ageS: numOr(b.ageS, TRUST_DEFAULTS.l2.ageS),
      playS: numOr(b.playS, TRUST_DEFAULTS.l2.playS),
      cleanDays: numOr(b.cleanDays, TRUST_DEFAULTS.l2.cleanDays),
      reportDays: numOr(b.reportDays, TRUST_DEFAULTS.l2.reportDays),
    },
    backlogFactor: numOr(c.backlogFactor, TRUST_DEFAULTS.backlogFactor),
  };
}

// Only 16-17 and 18+ may ever read free text (everyone younger reads preset phrases + emotes).
export function readsFree(band) {
  return band === '16-17' || band === '18+';
}
export function canShareExactPin(senderBand, receiverBand, friends, blocked = false) {
  return readsFree(senderBand) && readsFree(receiverBand) && friends === true && blocked === false;
}

// Distance between two declared bands, in AGE_BANDS steps. Unknown / missing bands are infinitely far apart.
export function bandDistance(a, b) {
  if (!isAgeGroup(a) || !isAgeGroup(b)) return Infinity;
  return Math.abs(AGE_BANDS.indexOf(a) - AGE_BANDS.indexOf(b));
}

// The "invite for iced tea" friendship matrix (§0.1): adults with adults, minors within one band of each other.
// u12 and undeclared bands can never befriend this way (they need a hand-over code).
export function canFriendByTea(a, b) {
  if (!isAgeGroup(a) || !isAgeGroup(b) || a === 'u12' || b === 'u12') return false;
  if (a === '18+' && b === '18+') return true;
  if (a === '18+' || b === '18+') return false;
  return bandDistance(a, b) <= 1;
}

// XE V2: may two people who are NOT friends share a vehicle (the driver still has to agree)? Exactly the iced-tea matrix:
// adults with adults, minors within one band — an adult never carries an under-18 stranger (and nobody carries an
// undeclared / u12 account). Friends may always ride together (the friendship already passed a matrix or a code).
export function canRideStranger(a, b) {
  return canFriendByTea(a, b);
}

// A hand-over code works for every declared band pair except u12 (children under 12 cannot enter the world).
export function canFriendByCode(a, b) {
  return isAgeGroup(a) && isAgeGroup(b) && a !== 'u12' && b !== 'u12';
}

// Private messages: friends, both at level ≥ 1, and (for cross-band pairs) only when the friendship came from a code.
// a / b are { band, level }. Bad objects / non-numeric levels fail closed.
export function canDm(a, b, via) {
  if (!a || typeof a !== 'object' || !b || typeof b !== 'object') return false;
  if (finiteOr(a.level, 0) < 1 || finiteOr(b.level, 0) < 1) return false;
  if (!canFriendByCode(a.band, b.band)) return false;
  return via === 'code' || canFriendByTea(a.band, b.band);
}

// Free text inside a private message only between two people on the same side of 18 (both 18+, or both 16-17);
// an 18+ ↔ under-18 DM is always preset phrases only, even when the friendship came from a code.
export function canFreeDm(a, b) {
  return (a === '18+' && b === '18+') || (a === '16-17' && b === '16-17');
}

// May `from` ({band, level}) send an iced-tea invitation to someone of band `toGroup`? Level 1 is the base right; a
// 16-17 account inviting a 14-15 account needs level 2 (the younger side is the protected one).
export function teaInviteAllowed(from, toGroup) {
  if (!from || typeof from !== 'object') return false;
  const level = finiteOr(from.level, 0);
  if (level < 1) return false;
  if (!canFriendByTea(from.band, toGroup)) return false;
  if (from.band === '16-17' && toGroup !== '16-17' && level < 2) return false;
  return true;
}

// Central policy for Đợt 1. Steps are evaluated in the §2.2 order; every result is a FRESH object.
//   p = { band, accountCreatedMs, trustSinceMs?, playSeconds, lastSanctionMs?, actionedReports?, trustCap?,
//         l2ReachedMs?, freeReachedMs?, freeTextEnabled, backlog? }
//   → { level, caps, capsBits, say: { mode, reason, waitS }, next: null | { level, waitS, needPlayS, needAgeS, reason } }
export function trustFor(p, nowMs, cfg = TRUST_DEFAULTS) {
  const o = p && typeof p === 'object' ? p : {};
  const now = finiteOr(nowMs, Date.now());
  const c = normalizeCfg(cfg);
  const freeTextEnabled = o.freeTextEnabled === true;

  // ---- step 1: no usable age band → level 0, social baseline only --------------------------------------------------
  // (the owner's switch is still the FIRST reason, exactly like Đợt 0: a kill switch beats every other explanation)
  if (!isAgeGroup(o.band) || o.band === 'u12') {
    const reason = !freeTextEnabled ? CHAT_MODE_REASON.SWITCH_OFF
      : o.band === 'u12' ? CHAT_MODE_REASON.AGE
        : CHAT_MODE_REASON.UNKNOWN_AGE;
    return {
      level: 0,
      caps: {
        emote: true, presetSay: true, teaReceive: false, friendCode: false, roleplay: true,
        teaInvite: false, dm: false, readFree: false, freeBench: false, freeSay: false, freeDm: false, exactShare: false,
      },
      capsBits: 0,
      say: { mode: CHAT_MODE.PRESET, reason, waitS: 0 },
      next: null,
    };
  }
  const band = o.band;

  // ---- step 2: read the inputs; junk fails closed -----------------------------------------------------------------
  // Missing creation time = created just now; a PRESENT but unreadable trust_since restarts the clock at now.
  const createdMs = finiteOr(o.accountCreatedMs, now);
  let trustSinceMs = 0;
  if (o.trustSinceMs !== null && o.trustSinceMs !== undefined) trustSinceMs = finiteOr(o.trustSinceMs, now);
  const rawPlay = finiteOr(o.playSeconds, 0);
  const play = rawPlay < 0 ? 0 : rawPlay;
  // A sanction time that exists but cannot be read counts as "in force right now" (never as "no sanction").
  let lastSanctionMs = 0;
  if (o.lastSanctionMs !== null && o.lastSanctionMs !== undefined) {
    const n = finiteOr(o.lastSanctionMs, NaN);
    lastSanctionMs = Number.isFinite(n) ? n : now;
  }
  // Confirmed reports: an unreadable value counts as 1, which closes level 2.
  let actionedReports = 0;
  if (o.actionedReports !== null && o.actionedReports !== undefined) {
    const n = finiteOr(o.actionedReports, NaN);
    actionedReports = Number.isFinite(n) ? n : 1;
  }
  // The owner's cap is honoured only when it is exactly 0, 1 or 2; everything else (null, 7, -1, 1.5, 'x') is ignored.
  const capN = finiteOr(o.trustCap, NaN);
  const trustCap = Number.isInteger(capN) && capN >= 0 && capN <= 2 ? capN : null;
  const timeOrNull = (v) => {
    const n = finiteOr(v, NaN);
    return Number.isFinite(n) ? n : null;
  };
  const l2ReachedMs = timeOrNull(o.l2ReachedMs);
  const freeReachedMs = timeOrNull(o.freeReachedMs);
  const backlog = !!o.backlog;

  const ageS = (now - Math.max(createdMs, trustSinceMs)) / 1000;
  const clean = (days) => !(lastSanctionMs > now - days * DAY_MS);

  // ---- steps 3–5: effective level ---------------------------------------------------------------------------------
  const l1ok = ageS >= c.l1.ageS && play >= c.l1.playS && clean(c.l1.cleanDays);
  const f = backlog && l2ReachedMs === null ? c.backlogFactor : 1;
  const l2base = l1ok && readsFree(band) && clean(c.l2.cleanDays) && (actionedReports | 0) === 0;
  const l2ok = l2base && ageS >= c.l2.ageS * f && play >= c.l2.playS * f;
  const computed = l2ok ? 2 : l1ok ? 1 : 0;
  const level = Math.min(computed, trustCap ?? 2);

  // ---- step 6: grants ----------------------------------------------------------------------------------------------
  // The backlog valve also doubles the FIRST free-text right (the bench) for accounts that never had free text.
  const fb = backlog && freeReachedMs === null && l2ReachedMs === null ? c.backlogFactor : 1;
  const benchOk = ageS >= c.l1.ageS * fb && play >= c.l1.playS * fb;
  const readFree = readsFree(band);
  const teaInvite = level >= 1;
  const dm = level >= 1;
  const freeBench = freeTextEnabled && level >= 1 && readFree && benchOk;
  const freeSay = freeTextEnabled && level >= 2;
  const freeDm = freeTextEnabled && level >= 2;
  const exactShare = canShareExactLocation(band);
  const caps = {
    emote: true, presetSay: true, teaReceive: true, friendCode: true, roleplay: true,
    teaInvite, dm, readFree, freeBench, freeSay, freeDm, exactShare,
  };
  let capsBits = 0;
  if (freeSay) capsBits |= TRUST_CAP_BIT.FREE_SAY;
  if (freeBench) capsBits |= TRUST_CAP_BIT.FREE_BENCH;
  if (readFree) capsBits |= TRUST_CAP_BIT.READ_FREE;
  if (teaInvite) capsBits |= TRUST_CAP_BIT.TEA_INVITE;
  if (dm) capsBits |= TRUST_CAP_BIT.DM;
  if (freeDm) capsBits |= TRUST_CAP_BIT.FREE_DM;
  if (exactShare) capsBits |= TRUST_CAP_BIT.EXACT_SHARE;
  if (caps.friendCode) capsBits |= TRUST_CAP_BIT.FRIEND_CODE;

  // ---- step 7: SAY channel mode — the FIRST matching reason wins (Đợt 0 order, then Đợt 1 additions) ---------------
  let say;
  if (freeSay) {
    say = { mode: CHAT_MODE.FREE, reason: CHAT_MODE_REASON.NONE, waitS: 0 };
  } else {
    let reason, waitS = 0;
    if (!freeTextEnabled) reason = CHAT_MODE_REASON.SWITCH_OFF;
    else if (!readFree) reason = CHAT_MODE_REASON.AGE;
    else if (trustCap !== null && trustCap < 2 && computed >= 2) reason = CHAT_MODE_REASON.OWNER_CAP;
    else if (!clean(c.l2.cleanDays)) {
      reason = CHAT_MODE_REASON.SANCTION;
      waitS = Math.max(0, Math.ceil((lastSanctionMs + c.l2.cleanDays * DAY_MS - now) / 1000));
    } else if (actionedReports > 0) reason = CHAT_MODE_REASON.REPORTS;
    else if (ageS < c.l2.ageS) {
      reason = CHAT_MODE_REASON.NEW_ACCOUNT;
      waitS = Math.max(0, Math.ceil(Math.max(c.l2.ageS - ageS, c.l2.playS - play, 0)));
    } else if (play < c.l2.playS) {
      reason = CHAT_MODE_REASON.PLAY_TIME;
      waitS = Math.max(0, Math.ceil(c.l2.playS - play));
    } else reason = CHAT_MODE_REASON.BACKLOG;   // blocked only by the doubled backlog thresholds
    say = { mode: CHAT_MODE.PRESET, reason, waitS };
  }

  // ---- step 8: the next target ------------------------------------------------------------------------------------
  let next = null;
  if (level === 0) {
    const needAgeS = Math.max(0, Math.ceil(c.l1.ageS - ageS));
    const needPlayS = Math.max(0, Math.ceil(c.l1.playS - play));
    const sanctionWaitS = clean(c.l1.cleanDays)
      ? 0
      : Math.max(0, Math.ceil((lastSanctionMs + c.l1.cleanDays * DAY_MS - now) / 1000));
    const waitS = Math.max(needAgeS, needPlayS, sanctionWaitS);
    const reason = !clean(c.l1.cleanDays) ? CHAT_MODE_REASON.SANCTION
      : ageS < c.l1.ageS ? CHAT_MODE_REASON.NEW_ACCOUNT
        : CHAT_MODE_REASON.PLAY_TIME;
    next = { level: 1, waitS, needPlayS, needAgeS, reason };
  } else if (level === 1 && readFree) {
    // level 2 is reachable only at 16+; waitS is step 7's value and the needs use the (possibly doubled) l2 thresholds
    next = {
      level: 2,
      waitS: say.waitS,
      needPlayS: Math.max(0, Math.ceil(c.l2.playS * f - play)),
      needAgeS: Math.max(0, Math.ceil(c.l2.ageS * f - ageS)),
      reason: say.reason,
    };
  }
  // The owner's cap holds the account below its next target: there is no target to show.
  if (next && trustCap !== null && next.level > trustCap) next = null;

  return { level, caps, capsBits, say, next };
}
