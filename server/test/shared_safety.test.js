// js/shared/protocol.js additions, js/shared/safety.js and js/shared/quickchat.js (DOT0_SPEC §2.1–§2.3, WP D0-2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../../js/shared/protocol.js';
import * as S from '../../js/shared/safety.js';
import { QUICK_PHRASES, presetId, phraseText } from '../../js/shared/quickchat.js';
import { analyzeChat } from '../../js/shared/textfilter.js';

test('protocol: Dot 0 codes are appended, PROTO_VERSION stays 1', () => {
  assert.equal(P.PROTO_VERSION, 1);
  // values that old clients and old tests depend on must not move
  assert.equal(P.CHAT_CODE.OK, 0); assert.equal(P.CHAT_CODE.CHANNEL, 8);
  assert.equal(P.EVENT.ACTION_RESULT, 1); assert.equal(P.EVENT.SANCTION, 7);
  assert.equal(P.KICK_REASON.ADMIN, 1); assert.equal(P.KICK_REASON.BACKPRESSURE, 7);
  // new codes
  assert.equal(P.CHAT_CODE.PRESET_ONLY, 9);
  assert.equal(P.CHAT_CODE.PERSONAL_INFO, 10);
  assert.equal(P.EVENT.PLAYTIME, 8);
  assert.equal(P.EVENT.CHAT_MODE, 9);
  assert.equal(P.KICK_REASON.PLAYTIME, 8);
  assert.equal(P.API_ERR.AGE_BAND_REQUIRED, 'age_band_required');
  assert.equal(P.API_ERR.BAD_AGE_BAND, 'bad_age_band');
  assert.equal(P.API_ERR.AGE_BLOCKED, 'age_blocked');
  assert.equal(P.API_ERR.AGE_CHANGE_DENIED, 'age_change_denied');
  assert.equal(P.API_ERR.PLAYTIME_OVER, 'playtime_over');
  // new enums
  assert.deepEqual({ ...P.PLAYTIME_KIND }, { REMINDER: 1, WARN: 2, OVER: 3 });
  assert.deepEqual({ ...P.CHAT_MODE }, { PRESET: 0, FREE: 1 });
  // Đợt 1 (D1-1, DOT1_SPEC §2.1) appends the three trust-ladder reasons; the Đợt 0 values do not move.
  assert.deepEqual({ ...P.CHAT_MODE_REASON }, {
    NONE: 0, AGE: 1, NEW_ACCOUNT: 2, PLAY_TIME: 3, SANCTION: 4, SWITCH_OFF: 5, UNKNOWN_AGE: 6,
    BACKLOG: 7, REPORTS: 8, OWNER_CAP: 9,
  });
  for (const o of [P.CHAT_CODE, P.EVENT, P.KICK_REASON, P.API_ERR, P.PLAYTIME_KIND, P.CHAT_MODE, P.CHAT_MODE_REASON]) {
    assert.ok(Object.isFrozen(o));
  }
});

test('safety: AGE_BANDS and the small predicates', () => {
  assert.deepEqual([...S.AGE_BANDS], ['u12', '12-13', '14-15', '16-17', '18+']);
  assert.ok(Object.isFrozen(S.AGE_BANDS));
  for (const b of S.AGE_BANDS) assert.equal(S.isAgeBand(b), true);
  for (const v of ['', 'U12', ' u12', 'u12 ', '13', '18', '18+ ', null, undefined, 18, {}, ['u12']]) {
    assert.equal(S.isAgeBand(v), false, `isAgeBand(${String(v)})`);
  }

  assert.equal(S.isMinor('18+'), false);
  for (const b of ['u12', '12-13', '14-15', '16-17', null, undefined, 'lạ']) assert.equal(S.isMinor(b), true);
  assert.equal(S.isMinor('18+'), false);

  assert.equal(S.canPlay('u12'), false);
  for (const b of ['12-13', '14-15', '16-17', '18+', null, undefined]) assert.equal(S.canPlay(b), true);

  assert.equal(S.canShareExactLocation('16-17'), true);
  assert.equal(S.canShareExactLocation('18+'), true);
  for (const b of ['u12', '12-13', '14-15', null, undefined, 'lạ']) assert.equal(S.canShareExactLocation(b), false);

  assert.equal(S.dailyLimitS('18+', 3600), Infinity);
  assert.equal(S.dailyLimitS('u12', 3600), 0);
  for (const b of ['12-13', '14-15', '16-17', null, undefined, 'lạ']) assert.equal(S.dailyLimitS(b, 3600), 3600);
});

test('safety: canChangeAgeBand only lowers (or keeps) a declared band', () => {
  assert.equal(S.canChangeAgeBand(null, 'u12'), true);        // first declaration
  assert.equal(S.canChangeAgeBand(undefined, '18+'), true);
  assert.equal(S.canChangeAgeBand('18+', '18+'), true);
  assert.equal(S.canChangeAgeBand('18+', 'u12'), true);       // lowering
  assert.equal(S.canChangeAgeBand('18+', '16-17'), true);
  assert.equal(S.canChangeAgeBand('14-15', '16-17'), false);  // raising any step needs the owner
  assert.equal(S.canChangeAgeBand('14-15', '18+'), false);
  assert.equal(S.canChangeAgeBand('u12', '12-13'), false);
  assert.equal(S.canChangeAgeBand('18+', 'lạ'), false);
  assert.equal(S.canChangeAgeBand('18+', null), false);
  assert.equal(S.canChangeAgeBand('lạ', '12-13'), false);     // unknown current band (indexOf = -1)
  assert.equal(S.canChangeAgeBand('lạ', 'lạ'), false);
});

test('safety: vnDayKey uses fixed UTC+7', () => {
  assert.equal(S.vnDayKey(Date.UTC(2026, 9, 21, 16, 59, 59)), '2026-10-21');
  assert.equal(S.vnDayKey(Date.UTC(2026, 9, 21, 17, 0, 0)), '2026-10-22');
  assert.equal(S.vnDayKey(Date.UTC(2026, 9, 21, 17, 0, 1)), '2026-10-22');
  assert.equal(S.vnDayKey(Date.UTC(2026, 9, 21, 0, 0, 0)), '2026-10-21');
  assert.equal(S.vnDayKey(Date.UTC(2026, 11, 31, 17, 0, 0)), '2027-01-01');
  // independent of the machine timezone: same epoch ms → same key
  assert.match(S.vnDayKey(1_790_000_000_000), /^\d{4}-\d{2}-\d{2}$/);
});

test('safety: msUntilVnMidnight is in (0, 86_400_000]', () => {
  const midnight = Date.UTC(2026, 9, 21, 17, 0, 0);
  assert.equal(S.msUntilVnMidnight(midnight), 86_400_000);
  assert.equal(S.msUntilVnMidnight(midnight + 1), 86_399_999);
  assert.equal(S.msUntilVnMidnight(midnight - 1), 1);
  assert.equal(S.msUntilVnMidnight(midnight + 12 * 3_600_000), 43_200_000);
  for (const t of [0, 1, midnight, midnight + 12345, Date.UTC(2026, 0, 1)]) {
    const left = S.msUntilVnMidnight(t);
    assert.ok(left > 0 && left <= 86_400_000, `left ${left}`);
    assert.equal(S.vnDayKey(t), S.vnDayKey(t + left - 1));
    assert.notEqual(S.vnDayKey(t), S.vnDayKey(t + left));
  }
});

// A comfortable base: adult, old enough, played long enough, never sanctioned, switch on.
const NOW = Date.UTC(2026, 9, 21, 12, 0, 0);
const DAY = 86_400_000;
function base(over = {}) {
  return {
    band: '18+',
    accountCreatedMs: NOW - 2 * DAY,
    playSeconds: 7200,
    lastSanctionMs: 0,
    freeTextEnabled: true,
    minPlayS: 3600,
    minAccountAgeS: 86_400,
    cleanDays: 7,
    ...over,
  };
}

test('chatModeFor: free text when every gate passes', () => {
  const r = S.chatModeFor(base(), NOW);
  assert.deepEqual(r, { mode: P.CHAT_MODE.FREE, reason: P.CHAT_MODE_REASON.NONE, waitS: 0 });
  assert.equal(S.chatModeFor(base({ band: '16-17' }), NOW).mode, P.CHAT_MODE.FREE);
  assert.notEqual(S.chatModeFor(base(), NOW), S.chatModeFor(base(), NOW));   // fresh object each call
});

test('chatModeFor: step order — the first matching reason wins', () => {
  // switch off beats every other problem
  assert.deepEqual(
    S.chatModeFor(base({ freeTextEnabled: false, band: null, lastSanctionMs: NOW - 1000 }), NOW),
    { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.SWITCH_OFF, waitS: 0 },
  );
  // unknown age beats a young band / new account / sanction
  assert.deepEqual(
    S.chatModeFor(base({ band: null, accountCreatedMs: NOW, lastSanctionMs: NOW - 1000 }), NOW),
    { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.UNKNOWN_AGE, waitS: 0 },
  );
  // age beats sanction / new-account / play-time
  assert.deepEqual(
    S.chatModeFor(base({ band: '14-15', accountCreatedMs: NOW, playSeconds: 0, lastSanctionMs: NOW - 1000 }), NOW),
    { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.AGE, waitS: 0 },
  );
  // sanction beats new-account / play-time
  assert.deepEqual(
    S.chatModeFor(base({ accountCreatedMs: NOW, playSeconds: 0, lastSanctionMs: NOW - 1000 }), NOW),
    { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.SANCTION, waitS: 7 * 86400 - 1 },
  );
  // new account beats play-time
  assert.equal(
    S.chatModeFor(base({ accountCreatedMs: NOW - 1000, playSeconds: 0 }), NOW).reason,
    P.CHAT_MODE_REASON.NEW_ACCOUNT,
  );
  // then play-time
  assert.deepEqual(
    S.chatModeFor(base({ playSeconds: 1200 }), NOW),
    { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.PLAY_TIME, waitS: 2400 },
  );
});

test('chatModeFor: sanction window and wait rounding', () => {
  // 1 s inside the window leaves cleanDays*86400 - 1 seconds
  let r = S.chatModeFor(base({ lastSanctionMs: NOW - 1_000 }), NOW);
  assert.equal(r.reason, P.CHAT_MODE_REASON.SANCTION);
  assert.equal(r.waitS, 7 * 86400 - 1);
  // exactly at the window edge the sanction no longer blocks
  r = S.chatModeFor(base({ lastSanctionMs: NOW - 7 * DAY }), NOW);
  assert.equal(r.mode, P.CHAT_MODE.FREE);
  // future sanction (clock skew) → at least the clean window
  r = S.chatModeFor(base({ lastSanctionMs: NOW + 5000 }), NOW);
  assert.equal(r.reason, P.CHAT_MODE_REASON.SANCTION);
  assert.ok(r.waitS >= 7 * 86400 + 5);
  // cleanDays = 0 means only a sanction stamped in the future can block
  assert.equal(S.chatModeFor(base({ lastSanctionMs: NOW - 1, cleanDays: 0 }), NOW).mode, P.CHAT_MODE.FREE);
  assert.equal(S.chatModeFor(base({ lastSanctionMs: NOW + 1, cleanDays: 0 }), NOW).reason, P.CHAT_MODE_REASON.SANCTION);
  // 0 / missing / non-finite = never sanctioned
  for (const v of [0, undefined, NaN, Infinity, null, '123']) {
    assert.equal(S.chatModeFor(base({ lastSanctionMs: v }), NOW).mode, P.CHAT_MODE.FREE, String(v));
  }
  // fractional milliseconds round up
  r = S.chatModeFor(base({ lastSanctionMs: NOW - 6.5 * DAY }), NOW);
  assert.equal(r.waitS, Math.ceil(0.5 * 86400));
  assert.ok(Number.isInteger(r.waitS));
});

test('chatModeFor: new-account wait = max(account age left, play time left)', () => {
  // 23 h old, played 30 min → 1 h account left, 30 min play left → 3600 s
  let r = S.chatModeFor(base({ accountCreatedMs: NOW - 23 * 3_600_000, playSeconds: 1800 }), NOW);
  assert.deepEqual(r, { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.NEW_ACCOUNT, waitS: 3600 });
  // 1 h old, played 0 → account left 23 h beats play left 1 h
  r = S.chatModeFor(base({ accountCreatedMs: NOW - 3_600_000, playSeconds: 0 }), NOW);
  assert.equal(r.waitS, 23 * 3600);
  // 23 h old, played 0 → play left 1 h beats account left 1 h → equal here; check the play side alone
  r = S.chatModeFor(base({ accountCreatedMs: NOW - 25 * 3_600_000, playSeconds: 0, minAccountAgeS: 86400 }), NOW);
  assert.equal(r.reason, P.CHAT_MODE_REASON.PLAY_TIME);
  assert.equal(r.waitS, 3600);
  // 1 ms short of 24 h, plenty played → 1 s (ceil)
  r = S.chatModeFor(base({ accountCreatedMs: NOW - DAY + 1, playSeconds: 7200 }), NOW);
  assert.deepEqual(r, { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.NEW_ACCOUNT, waitS: 1 });
  // missing/future creation time fails closed as "brand new"
  r = S.chatModeFor(base({ accountCreatedMs: undefined, playSeconds: 7200 }), NOW);
  assert.equal(r.reason, P.CHAT_MODE_REASON.NEW_ACCOUNT);
  assert.equal(r.waitS, 86400);
  r = S.chatModeFor(base({ accountCreatedMs: NOW + 5000, playSeconds: 7200 }), NOW);
  assert.equal(r.reason, P.CHAT_MODE_REASON.NEW_ACCOUNT);
  assert.equal(r.waitS, 86400 + 5);
});

test('chatModeFor: play time gate and zero thresholds', () => {
  let r = S.chatModeFor(base({ playSeconds: 3599 }), NOW);
  assert.deepEqual(r, { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.PLAY_TIME, waitS: 1 });
  r = S.chatModeFor(base({ playSeconds: 0 }), NOW);
  assert.equal(r.waitS, 3600);
  // bad / negative play time counts as 0
  for (const v of [undefined, NaN, -5, '', 'abc', Infinity]) {   // a numeric string ('100') is read as a number (DB int8)
    r = S.chatModeFor(base({ playSeconds: v }), NOW);
    assert.equal(r.reason, P.CHAT_MODE_REASON.PLAY_TIME, String(v));
    assert.equal(r.waitS, 3600);
  }
  // minPlayS = 0 never blocks step 6
  assert.equal(S.chatModeFor(base({ playSeconds: 0, minPlayS: 0 }), NOW).mode, P.CHAT_MODE.FREE);
  // minAccountAgeS = 0 never blocks step 5 (even an account created right now)
  assert.equal(
    S.chatModeFor(base({ accountCreatedMs: NOW, playSeconds: 7200, minAccountAgeS: 0 }), NOW).mode,
    P.CHAT_MODE.FREE,
  );
  // both thresholds 0 → straight to FREE
  assert.equal(
    S.chatModeFor(base({ accountCreatedMs: NOW, playSeconds: 0, minPlayS: 0, minAccountAgeS: 0 }), NOW).mode,
    P.CHAT_MODE.FREE,
  );
  // missing thresholds fall back to the config defaults (3600 s / 24 h / 7 days)
  r = S.chatModeFor({
    band: '18+', accountCreatedMs: NOW - 23 * 3_600_000, playSeconds: 0, freeTextEnabled: true,
  }, NOW);
  assert.equal(r.reason, P.CHAT_MODE_REASON.NEW_ACCOUNT);
  assert.equal(r.waitS, 3600);
  r = S.chatModeFor({ band: '18+', accountCreatedMs: NOW - 2 * DAY, playSeconds: 0, freeTextEnabled: true }, NOW);
  assert.deepEqual(r, { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.PLAY_TIME, waitS: 3600 });
});

test('chatModeFor: fail closed on bad input', () => {
  for (const v of [undefined, null, false, 'true', 1, 'yes', {}]) {
    assert.deepEqual(
      S.chatModeFor(base({ freeTextEnabled: v }), NOW),
      { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.SWITCH_OFF, waitS: 0 },
      `freeTextEnabled=${String(v)}`,
    );
  }
  // odd bands (including an object or a near-miss string) never grant free text
  for (const v of ['', '18', '16-17 ', 'ADULT', 'lạ', 18, ['18+'], {}]) {
    const r = S.chatModeFor(base({ band: v }), NOW);
    assert.equal(r.mode, P.CHAT_MODE.PRESET, String(v));
    assert.equal(r.reason, P.CHAT_MODE_REASON.AGE, String(v));
  }
  // no object at all → switch evaluated as off
  assert.deepEqual(
    S.chatModeFor(undefined, NOW),
    { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.SWITCH_OFF, waitS: 0 },
  );
  // waitS is always an integer ≥ 0
  for (const p of [base(), base({ playSeconds: 1 }), base({ lastSanctionMs: NOW - 1 })]) {
    const r = S.chatModeFor(p, NOW);
    assert.ok(Number.isInteger(r.waitS) && r.waitS >= 0, `waitS ${r.waitS}`);
  }
});

test('quickchat: exactly 44 contiguous preset phrases', () => {
  assert.ok(Array.isArray(QUICK_PHRASES));
  assert.ok(Object.isFrozen(QUICK_PHRASES));
  assert.equal(QUICK_PHRASES.length, 44);
  QUICK_PHRASES.forEach((p, i) => {
    assert.ok(Object.isFrozen(p));
    assert.equal(p.id, i + 1);
    assert.equal(typeof p.vi, 'string');
    assert.equal(typeof p.en, 'string');
    assert.ok(p.vi.length > 0 && p.en.length > 0);
    assert.deepEqual(Object.keys(p).sort(), ['en', 'id', 'vi']);
  });
});

test('quickchat: every Vietnamese phrase passes the chat filter unflagged', () => {
  for (const p of QUICK_PHRASES) {
    const r = analyzeChat(p.vi);
    assert.equal(r.action, 'pass', `phrase ${p.id}: ${p.vi} → ${r.action} ${JSON.stringify(r.reasons)}`);
    assert.equal(r.flag, false, `phrase ${p.id} flagged`);
    assert.equal(r.ok, true);
  }
});

test('quickchat: presetId tolerates NFD and extra whitespace', () => {
  for (const p of QUICK_PHRASES) {
    assert.equal(presetId(p.vi), p.id, `exact ${p.id}`);
    assert.equal(presetId(p.vi.normalize('NFD')), p.id, `NFD ${p.id}`);
    assert.equal(presetId(`  ${p.vi}  `), p.id, `trim ${p.id}`);
    assert.equal(presetId(p.vi.replace(/ /g, '   ')), p.id, `inner spaces ${p.id}`);
    assert.equal(presetId(`\t${p.vi.replace(/ /g, ' \t ')}\n`), p.id, `tabs/newlines ${p.id}`);
  }
  assert.equal(presetId('  Xin   chào!  '), 1);
  assert.equal(presetId('Xin chào!\n'), 1);
  // not a preset: different case, punctuation, wording, empty
  assert.equal(presetId('xin chào!'), 0);
  assert.equal(presetId('Xin chào'), 0);
  assert.equal(presetId('Xin chào!!'), 0);
  assert.equal(presetId(''), 0);
  assert.equal(presetId('   '), 0);
  assert.equal(presetId(null), 0);
  assert.equal(presetId(undefined), 0);
  assert.equal(presetId(123), 0);
});

test('quickchat: phraseText returns vi/en and blanks unknown ids', () => {
  assert.equal(phraseText(1), 'Xin chào!');
  assert.equal(phraseText(1, 'vi'), 'Xin chào!');
  assert.equal(phraseText(1, 'en'), 'Hello!');
  assert.equal(phraseText(7, 'en'), "You're welcome!");
  assert.equal(phraseText(19, 'en'), 'The crab noodle soup is great!');
  assert.equal(phraseText(44, 'en'), '💃 (dances)');
  assert.equal(phraseText(44), '💃 (nhún nhảy)');
  assert.equal(phraseText('5', 'en'), 'See you again!');   // numeric strings are accepted
  assert.equal(phraseText(1, 'fr'), 'Xin chào!');           // any non-'en' language falls back to Vietnamese
  for (const id of [0, 45, -1, 1.5, NaN, null, undefined, 'abc', '', {}, []]) {
    assert.equal(phraseText(id), '', `phraseText(${String(id)})`);
  }
  for (const p of QUICK_PHRASES) {
    assert.equal(phraseText(p.id), p.vi);
    assert.equal(phraseText(p.id, 'en'), p.en);
  }
});

test('chatModeFor: database shapes (Date, numeric string) are read, never treated as "no sanction"', () => {
  const now = Date.UTC(2026, 9, 21, 12, 0, 0);
  const D = 86_400_000;
  const p = { band: '18+', accountCreatedMs: new Date(now - 3 * D), playSeconds: '7200', lastSanctionMs: new Date(now - 2 * D),
    freeTextEnabled: true, minPlayS: 3600, minAccountAgeS: 86_400, cleanDays: 7 };
  assert.deepEqual(S.chatModeFor(p, now), { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.SANCTION, waitS: 5 * 86_400 });
  assert.deepEqual(S.chatModeFor({ ...p, lastSanctionMs: 0 }, now), { mode: P.CHAT_MODE.FREE, reason: P.CHAT_MODE_REASON.NONE, waitS: 0 });
  assert.equal(S.chatModeFor({ ...p, lastSanctionMs: 0, playSeconds: '' }, now).reason, P.CHAT_MODE_REASON.PLAY_TIME);
});
