// Đợt 2 WP D2-1 — shared contracts (DOT2_SPEC §2.1, §2.4, §2.6, §2.7): protocol codes, channel picking/fate,
// the "Theo bạn" verdict, badges from the old progress blob, in-app browser detection and the new config keys.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../../js/shared/protocol.js';
import { CHANNEL_DEFAULTS, pickChannel, channelFate, followVerdict } from '../../js/shared/channels.js';
import { BADGES, BADGE_LIMITS, badgesFromProgress } from '../../js/shared/badges.js';
import { inAppBrowser, chromeIntentUrl, platformOf } from '../../js/shared/inapp.js';
import { loadConfig, generateSecrets, publicConfig } from '../src/config.js';

// ------------------------------------------------------------------------------------------------------------------
// §2.1 protocol.js — additions only; PROTO_VERSION stays 1 and no old value moves.
// ------------------------------------------------------------------------------------------------------------------
test('protocol D2: new codes appended, old values and PROTO_VERSION untouched', () => {
  assert.equal(P.PROTO_VERSION, 1);
  // old values
  assert.equal(P.ACTION.PROP, 25); assert.equal(P.EVENT.TRUST, 15);
  assert.equal(P.CAPS.SOCIAL1, 1); assert.equal(P.FRIEND_KIND.AREA, 5);
  assert.equal(P.ACTION_RESULT.INVALID, 3); assert.equal(P.ACTION_RESULT.ALREADY, 7);
  // new values, exactly as §2.1
  assert.equal(P.CAPS.SNAP2, 2);
  assert.equal(P.CAPS.CHANNELS, 4);
  assert.equal(P.CAPS.SOCIAL1 | P.CAPS.SNAP2 | P.CAPS.CHANNELS, 7);   // the Đợt 2 handshake mask
  assert.equal(P.ACTION.FOLLOW, 26);
  assert.equal(P.ACTION.CHANNEL_MOVE, 27);
  assert.equal(P.EVENT.CHANNEL, 16);
  assert.equal(P.FRIEND_KIND.CHANNEL, 6);
  assert.deepEqual({ ...P.CHANNEL_REASON }, { JOIN: 0, OVERFLOW: 1, FOLLOW: 2, MOVE: 3, DRAINING: 4, MEET: 5 });
  // the P2 snapshot flag keeps its value; only the comment changed
  assert.equal(P.SNAP_FLAG.DELTA_P2, 2);
  // new HTTP error codes
  for (const [k, v] of Object.entries({
    GOOGLE_DISABLED: 'google_disabled', GOOGLE_BAD_TOKEN: 'google_bad_token', GOOGLE_CONFLICT: 'google_conflict',
    GOOGLE_ALREADY_LINKED: 'google_already_linked', GOOGLE_NOT_LINKED: 'google_not_linked',
    BADGES_DONE: 'badges_done', BAD_PROGRESS: 'bad_progress',
  })) assert.equal(P.API_ERR[k], v, k);
  for (const o of [P.CHANNEL_REASON, P.CAPS, P.FRIEND_KIND, P.ACTION, P.EVENT, P.API_ERR]) assert.ok(Object.isFrozen(o));
});

// ------------------------------------------------------------------------------------------------------------------
// §2.4 channels.js — pickChannel.
// ------------------------------------------------------------------------------------------------------------------
const JOIN = P.CHANNEL_REASON.JOIN;
const OVERFLOW = P.CHANNEL_REASON.OVERFLOW;
const row = (id, ccu, over = {}) => ({ id, ccu, open: true, draining: false, cellCount: 0, ...over });

test('pickChannel D2: empty / invalid stats always answer channel 1 (JOIN, no new channel)', () => {
  for (const stats of [undefined, null, [], {}, 'x', 42, true]) {
    assert.deepEqual(pickChannel(stats), { id: 1, open: false, reason: JOIN }, String(stats));
  }
  // only junk rows → treated as no open row
  const junk = [null, 5, 'x', [], { id: 1.5, open: true, ccu: 0 }, { id: 0, open: true, ccu: 0 },
    { id: 9, open: true, ccu: 0 }, { id: '2', open: true, ccu: 0 }, { id: 2, open: 'true', ccu: 0 }];
  assert.deepEqual(pickChannel(junk), { id: 1, open: false, reason: JOIN });
});

test('pickChannel D2: max = 1 turns channels off completely', () => {
  const full = [row(1, 5000, { cellCount: 999 })];
  assert.deepEqual(pickChannel(full, { max: 1 }), { id: 1, open: false, reason: JOIN });
  assert.deepEqual(pickChannel(full, { max: 0 }), { id: 1, open: false, reason: JOIN });
  assert.deepEqual(pickChannel([row(1, 0)], { max: 1 }), { id: 1, open: false, reason: JOIN });
});

test('pickChannel D2: channel 1 with room keeps everybody on channel 1', () => {
  assert.deepEqual(pickChannel([row(1, 0)]), { id: 1, open: false, reason: JOIN });
  assert.deepEqual(pickChannel([row(1, 799, { cellCount: 149 })]), { id: 1, open: false, reason: JOIN });
  // a closed row 1 is not an open channel but the fallback is still channel 1
  assert.deepEqual(pickChannel([{ id: 1, open: false, ccu: 0, cellCount: 0 }]), { id: 1, open: false, reason: JOIN });
});

test('pickChannel D2: overflow by ccu and by hot cell opens channel 2, then 3', () => {
  // CCU exactly at the soft cap is "full" (strict <)
  assert.deepEqual(pickChannel([row(1, 800)]), { id: 2, open: true, reason: OVERFLOW });
  // AOI cell exactly at the hot cell is "hot" (strict <)
  assert.deepEqual(pickChannel([row(1, 10, { cellCount: 150 })]), { id: 2, open: true, reason: OVERFLOW });
  // an unknown (non-finite) load is never chosen when a new channel can open
  assert.deepEqual(pickChannel([row(1, NaN, { cellCount: 0 })]), { id: 2, open: true, reason: OVERFLOW });
  assert.deepEqual(pickChannel([row(1, 10, { cellCount: Infinity })]), { id: 2, open: true, reason: OVERFLOW });
  // already open channel 2 with room → join it (OVERFLOW because it is not channel 1)
  assert.deepEqual(pickChannel([row(1, 800), row(2, 3)]), { id: 2, open: false, reason: OVERFLOW });
  // channels 1 and 2 full → open 3
  assert.deepEqual(pickChannel([row(1, 800), row(2, 900)]), { id: 3, open: true, reason: OVERFLOW });
  // channel 3 already open with room → join 3
  assert.deepEqual(pickChannel([row(1, 800), row(2, 900), row(3, 4)]), { id: 3, open: false, reason: OVERFLOW });
});

test('pickChannel D2: no room and max reached → least crowded open channel (ties → smallest id)', () => {
  assert.deepEqual(pickChannel([row(1, 900), row(2, 850), row(3, 870)]), { id: 2, open: false, reason: OVERFLOW });
  // tie between 2 and 3 → smaller id
  assert.deepEqual(pickChannel([row(1, 900), row(2, 850), row(3, 850)]), { id: 2, open: false, reason: OVERFLOW });
  // all loads unknown and no free slot → smallest id, never crash (unknown load is never "room")
  assert.deepEqual(pickChannel([row(1, NaN), row(2, undefined)], { max: 2 }), { id: 1, open: false, reason: JOIN });
  // an unknown load does not block opening a NEW channel while the cap allows it
  assert.deepEqual(pickChannel([row(1, NaN), row(2, undefined)]), { id: 3, open: true, reason: OVERFLOW });
  // a custom max stops new channels earlier
  assert.deepEqual(pickChannel([row(1, 900), row(2, 900)], { max: 2 }), { id: 1, open: false, reason: JOIN });
});

test('pickChannel D2: draining channels are skipped for new arrivals but included in the fallback', () => {
  // a draining channel is not "open for new people"; channel 3 can still be opened
  assert.deepEqual(pickChannel([row(1, 900), row(2, 5, { draining: true })]),
    { id: 3, open: true, reason: OVERFLOW });
  // at the cap the draining channel is the least crowded fallback
  assert.deepEqual(pickChannel([row(1, 900), row(2, 5, { draining: true })], { max: 2 }),
    { id: 2, open: false, reason: OVERFLOW });
});

test('pickChannel D2: a closed slot is reusable; duplicates and junk fields are ignored', () => {
  // channel 2 closed, 1 and 3 full → open 2 (smallest free id)
  assert.deepEqual(pickChannel([row(1, 800), { id: 2, open: false, ccu: 0, cellCount: 0 }, row(3, 800)]),
    { id: 2, open: true, reason: OVERFLOW });
  // duplicate rows: the first occurrence wins (deterministic)
  assert.deepEqual(pickChannel([row(1, 10), row(1, 900)]), { id: 1, open: false, reason: JOIN });
  // a partial cfg is merged over the defaults
  assert.deepEqual(pickChannel([row(1, 800)], { softCap: 1000 }), { id: 1, open: false, reason: JOIN });
  assert.deepEqual(pickChannel([row(1, 10, { cellCount: 10 })], { hotCell: 11 }), { id: 1, open: false, reason: JOIN });
  // junk cfg values fall back to the defaults
  assert.deepEqual(pickChannel([row(1, 800)], { max: 'x', softCap: 'y', hotCell: null }),
    { id: 2, open: true, reason: OVERFLOW });
});

// ------------------------------------------------------------------------------------------------------------------
// §2.4 channels.js — channelFate.
// ------------------------------------------------------------------------------------------------------------------
const NOW = 1_000_000_000_000;

test('channelFate D2: channel 1 is never closed, never drained', () => {
  assert.equal(channelFate({ id: 1, ccu: 0 }, NOW, true), 'keep');
  assert.equal(channelFate({ id: 1, ccu: 1, lowSinceMs: 0 }, NOW, true), 'keep');
});

test('channelFate D2: empty → close; low and old + room below → drain', () => {
  assert.equal(channelFate({ id: 2, ccu: 0 }, NOW, true), 'close');
  assert.equal(channelFate({ id: 2, ccu: 0, lowSinceMs: NOW }, NOW, false), 'close');
  // exactly at the hold time
  assert.equal(channelFate({ id: 2, ccu: 29, lowSinceMs: NOW - 600_000 }, NOW, true), 'drain');
  assert.equal(channelFate({ id: 2, ccu: 29.9, lowSinceMs: NOW - 600_000 }, NOW, true), 'drain');
  // one ms short → keep
  assert.equal(channelFate({ id: 2, ccu: 29, lowSinceMs: NOW - 599_999 }, NOW, true), 'keep');
  // ccu exactly at closeBelow is not below it
  assert.equal(channelFate({ id: 2, ccu: 30, lowSinceMs: NOW - 600_000 }, NOW, true), 'keep');
  // no room below → keep (never force people out)
  assert.equal(channelFate({ id: 2, ccu: 1, lowSinceMs: NOW - 600_000 }, NOW, false), 'keep');
  assert.equal(channelFate({ id: 2, ccu: 1, lowSinceMs: NOW - 600_000 }, NOW, undefined), 'keep');
  // lowSinceMs null = the window never started
  assert.equal(channelFate({ id: 2, ccu: 1, lowSinceMs: null }, NOW, true), 'keep');
  // a broken clock fails closed (keep)
  assert.equal(channelFate({ id: 2, ccu: 1, lowSinceMs: NOW - 600_000 }, NaN, true), 'keep');
  // cfg override
  assert.equal(channelFate({ id: 2, ccu: 4, lowSinceMs: NOW - 60_000 }, NOW, true, { closeBelow: 5, closeHoldS: 60 }), 'drain');
});

test('channelFate D2: junk input never closes a channel', () => {
  for (const ch of [undefined, null, 5, 'x', [], {}, { id: '2', ccu: 0 }, { id: 2.5, ccu: 0 }, { id: 0, ccu: 0 }, { id: -1, ccu: 0 }]) {
    assert.equal(channelFate(ch, NOW, true), 'keep', JSON.stringify(ch));
  }
  // a junk ccu ("0") is not the number 0 → keep
  assert.equal(channelFate({ id: 2, ccu: '0' }, NOW, true), 'keep');
  assert.equal(channelFate({ id: 2, ccu: undefined }, NOW, true), 'keep');
});

// ------------------------------------------------------------------------------------------------------------------
// §2.4 channels.js — followVerdict. DENIED → RATE → ALREADY → OK.
// ------------------------------------------------------------------------------------------------------------------
const allowed = (over = {}) => ({ friends: true, online: true, showOnline: true, blocked: false, sameChannel: false,
  sinceLastMs: 20_000, ...over });
const RESULT = P.ACTION_RESULT;

test('followVerdict D2: allowed → OK; same channel → ALREADY', () => {
  assert.equal(followVerdict(allowed()), RESULT.OK);
  assert.equal(followVerdict(allowed({ sinceLastMs: 10_000 })), RESULT.OK);
  assert.equal(followVerdict(allowed({ sameChannel: true })), RESULT.ALREADY);
  assert.equal(followVerdict(allowed({ sameChannel: true, sinceLastMs: 9_999 })), RESULT.RATE);
});

test('followVerdict D2: every denial reason is the SAME code (DENIED)', () => {
  for (const over of [{ friends: false }, { online: false }, { showOnline: false }, { blocked: true },
    { blocked: undefined }, { blocked: null }, { blocked: 'no' }, { friends: 'true' }, { online: 1 }, { showOnline: undefined }]) {
    assert.equal(followVerdict(allowed(over)), RESULT.DENIED, JSON.stringify(over));
  }
  // missing `blocked` fails closed even when everything else is fine
  const f = allowed(); delete f.blocked;
  assert.equal(followVerdict(f), RESULT.DENIED);
});

test('followVerdict D2: DENIED beats RATE (a recent probe must not reveal hidden/blocked)', () => {
  assert.equal(followVerdict(allowed({ friends: false, sinceLastMs: 0 })), RESULT.DENIED);
  assert.equal(followVerdict(allowed({ showOnline: false, sinceLastMs: 0, sameChannel: true })), RESULT.DENIED);
});

test('followVerdict D2: rate limit 10 s; an unreadable gap counts as 0', () => {
  assert.equal(followVerdict(allowed({ sinceLastMs: 9_999 })), RESULT.RATE);
  assert.equal(followVerdict(allowed({ sinceLastMs: 0 })), RESULT.RATE);
  assert.equal(followVerdict(allowed({ sinceLastMs: -5 })), RESULT.RATE);
  for (const gap of [undefined, null, NaN, Infinity, '10000', {}]) {
    assert.equal(followVerdict(allowed({ sinceLastMs: gap })), RESULT.RATE, String(gap));
  }
});

test('followVerdict D2: junk input → DENIED', () => {
  for (const f of [undefined, null, 5, 'x', true]) assert.equal(followVerdict(f), RESULT.DENIED, String(f));
});

// ------------------------------------------------------------------------------------------------------------------
// §2.6 badges.js — the table and every clamp/edge.
// ------------------------------------------------------------------------------------------------------------------
const BADGE_TABLE = [
  ['hoa_5', 'Người nhặt hoa phượng', 'Flame-flower picker'],
  ['hoa_10', 'Mùa phượng đỏ', 'Red flame season'],
  ['an_ngon', 'Đã ăn món Hải Phòng', 'Tasted Hải Phòng food'],
  ['dia_danh_5', 'Dạo phố Cảng', 'Port-city stroller'],
  ['dia_danh_15', 'Thuộc đường Hải Phòng', 'Knows Hải Phòng streets'],
  ['tron_ven', 'Khám phá trọn vẹn', 'Explored it all'],
];

test('badges D2: exactly six frozen entries with the §2.6 labels and limits', () => {
  assert.ok(Object.isFrozen(BADGES));
  assert.equal(BADGES.length, 6);
  assert.deepEqual(BADGES.map((b) => [b.id, b.vi, b.en]), BADGE_TABLE);
  for (const b of BADGES) assert.ok(Object.isFrozen(b));
  assert.equal(BADGE_LIMITS.flowers, 10);
  assert.equal(BADGE_LIMITS.discoveredMax, 200);
  assert.equal(BADGE_LIMITS.idRe.test('abc_1'), true);
  assert.equal(BADGE_LIMITS.idRe.test('a1'), true);
  assert.equal(BADGE_LIMITS.idRe.test('a'), false);
  assert.equal(BADGE_LIMITS.idRe.test('A1'), false);
  assert.equal(BADGE_LIMITS.idRe.test('a-b'), false);
  assert.equal(BADGE_LIMITS.idRe.test('a'.repeat(33)), false);
  assert.ok(Object.isFrozen(BADGE_LIMITS));
});

test('badges D2: junk / non-object input → [] and never throws', () => {
  for (const p of [undefined, null, [], 'x', 5, true, () => {}]) assert.deepEqual(badgesFromProgress(p), [], String(p));
  assert.deepEqual(badgesFromProgress({}), []);
});

test('badges D2: flower count from flowerIdx (unique integers 0..63) with the number fallback', () => {
  assert.deepEqual(badgesFromProgress({ flowerIdx: [0, 1, 2, 3] }), []);
  assert.deepEqual(badgesFromProgress({ flowerIdx: [0, 1, 2, 3, 4] }), ['hoa_5']);
  assert.deepEqual(badgesFromProgress({ flowerIdx: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] }), ['hoa_5', 'hoa_10']);
  // duplicates count once
  assert.deepEqual(badgesFromProgress({ flowerIdx: [1, 1, 1, 1, 1] }), []);
  assert.deepEqual(badgesFromProgress({ flowerIdx: [0, 0, 1, 2, 3, 4] }), ['hoa_5']);
  // non-integers and out-of-range values are ignored
  assert.deepEqual(badgesFromProgress({ flowerIdx: ['0', 1.5, -1, 64, 0, 1, 2, 3, 4] }), ['hoa_5']);
  // clamp at 10
  assert.deepEqual(badgesFromProgress({ flowerIdx: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }), ['hoa_5', 'hoa_10']);
  // an ARRAY flowerIdx wins over `flowers` (even an empty one)
  assert.deepEqual(badgesFromProgress({ flowerIdx: [], flowers: 10 }), []);
  // no flowerIdx → the old counter, floored and clamped
  assert.deepEqual(badgesFromProgress({ flowers: 4 }), []);
  assert.deepEqual(badgesFromProgress({ flowers: 5.9 }), ['hoa_5']);
  assert.deepEqual(badgesFromProgress({ flowers: 10 }), ['hoa_5', 'hoa_10']);
  assert.deepEqual(badgesFromProgress({ flowers: 99 }), ['hoa_5', 'hoa_10']);
  assert.deepEqual(badgesFromProgress({ flowers: -3 }), []);
  assert.deepEqual(badgesFromProgress({ flowers: '5' }), []);
});

test('badges D2: discovered count takes unique lowercase ids only', () => {
  const ids = (n, pre = 'p') => Array.from({ length: n }, (_, i) => pre + i);
  assert.deepEqual(badgesFromProgress({ discovered: ids(4) }), []);
  assert.deepEqual(badgesFromProgress({ discovered: ids(5) }), ['dia_danh_5']);
  assert.deepEqual(badgesFromProgress({ discovered: ids(15) }), ['dia_danh_5', 'dia_danh_15']);
  // duplicates count once
  assert.deepEqual(badgesFromProgress({ discovered: ['a1', 'a1', 'b2', 'c3', 'd4'] }), []);
  // invalid ids are ignored
  assert.deepEqual(badgesFromProgress({ discovered: ['A1', 'a', 'a-b', 5, null, {}, 'q1', 'q2', 'q3', 'q4', 'q5'] }), ['dia_danh_5']);
  // a non-array discovered list counts as 0
  assert.deepEqual(badgesFromProgress({ discovered: 'abcdef' }), []);
  // the clamp keeps big arrays cheap and harmless
  assert.deepEqual(badgesFromProgress({ discovered: ids(500, 'k') }), ['dia_danh_5', 'dia_danh_15']);
});

test('badges D2: food is strict true; tron_ven needs all four conditions', () => {
  assert.deepEqual(badgesFromProgress({ food: true }), ['an_ngon']);
  assert.deepEqual(badgesFromProgress({ food: 1 }), []);
  assert.deepEqual(badgesFromProgress({ food: 'true' }), []);
  const full = { flowerIdx: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], food: true, discovered: Array.from({ length: 15 }, (_, i) => 'p' + i), allDone: true };
  assert.deepEqual(badgesFromProgress(full), ['hoa_5', 'hoa_10', 'an_ngon', 'dia_danh_5', 'dia_danh_15', 'tron_ven']);
  // each missing condition drops tron_ven (the other badges stay)
  assert.deepEqual(badgesFromProgress({ ...full, allDone: false }), ['hoa_5', 'hoa_10', 'an_ngon', 'dia_danh_5', 'dia_danh_15']);
  assert.deepEqual(badgesFromProgress({ ...full, allDone: 'true' }), ['hoa_5', 'hoa_10', 'an_ngon', 'dia_danh_5', 'dia_danh_15']);
  assert.deepEqual(badgesFromProgress({ ...full, flowerIdx: [0, 1, 2, 3, 4, 5, 6, 7, 8] }),
    ['hoa_5', 'an_ngon', 'dia_danh_5', 'dia_danh_15']);
  assert.deepEqual(badgesFromProgress({ ...full, food: false }), ['hoa_5', 'hoa_10', 'dia_danh_5', 'dia_danh_15']);
  assert.deepEqual(badgesFromProgress({ ...full, discovered: Array.from({ length: 14 }, (_, i) => 'p' + i) }),
    ['hoa_5', 'hoa_10', 'an_ngon', 'dia_danh_5']);
  assert.deepEqual(badgesFromProgress({ allDone: true }), []);
});

// ------------------------------------------------------------------------------------------------------------------
// D2-1 inapp.js — real-looking UAs, order (Messenger before Facebook), WebView → null.
// ------------------------------------------------------------------------------------------------------------------
const UA = {
  zaloIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Zalo iOS/23.09.01 Safari/604.1',
  zaloAndroid: 'Mozilla/5.0 (Linux; Android 13; SM-A125F Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/116.0.0.0 Mobile Safari/537.36 ZaloTheme/light ZaloLanguage/vi',
  messengerIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/MessengerForiOS;FBAV/430.0.0.31.114;FBBV/123456;FBLC/vi_VN]',
  messengerAndroid: 'Mozilla/5.0 (Linux; Android 12; SM-G991B) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/108.0.0.0 Mobile Safari/537.36 [FBAN/Orca-Android;FBAV/400.0.0.0;]',
  facebookAndroid: 'Mozilla/5.0 (Linux; Android 13; Pixel 6; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/117.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/430.0.0.0.0;]',
  facebookIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/429.0.0.0;]',
  instagram: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 302.0.0.0 (iPhone14,5; iOS 16_6; vi_VN; vi) NW',
  tiktokMusical: 'Mozilla/5.0 (Linux; Android 11; SM-A125F) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/106.0.0.0 Mobile Safari/537.36 musical_ly/25.3.2',
  tiktokBytedance: 'Mozilla/5.0 (Linux; Android 11; SM-A125F) AppleWebKit/537.36 (KHTML, like Gecko) BytedanceWebview/1.0 Mobile Safari/537.36',
  tiktokName: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 TikTok 25.1.2',
  chromeAndroidWebview: 'Mozilla/5.0 (Linux; Android 13; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/116.0.0.0 Mobile Safari/537.36',
  chromeDesktop: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36',
  safariDesktop: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
  firefoxDesktop: 'Mozilla/5.0 (X11; Linux x86_64; rv:109.0) Gecko/20100101 Firefox/118.0',
};

test('inapp D2: every known app is detected, plain browsers and unknown WebViews are not', () => {
  assert.equal(inAppBrowser(UA.zaloIos), 'zalo');           // also carries "Safari"
  assert.equal(inAppBrowser(UA.zaloAndroid), 'zalo');       // ZaloTheme/ZaloLanguage
  assert.equal(inAppBrowser(UA.messengerIos), 'messenger');  // before Facebook
  assert.equal(inAppBrowser(UA.messengerAndroid), 'messenger');
  assert.equal(inAppBrowser(UA.facebookAndroid), 'facebook');
  assert.equal(inAppBrowser(UA.facebookIos), 'facebook');
  assert.equal(inAppBrowser(UA.instagram), 'instagram');
  assert.equal(inAppBrowser(UA.tiktokMusical), 'tiktok');
  assert.equal(inAppBrowser(UA.tiktokBytedance), 'tiktok');
  assert.equal(inAppBrowser(UA.tiktokName), 'tiktok');
  for (const ua of [UA.chromeAndroidWebview, UA.chromeDesktop, UA.safariDesktop, UA.firefoxDesktop, '', 'x']) {
    assert.equal(inAppBrowser(ua), null, ua);
  }
  for (const ua of [undefined, null, 42, {}, ['Zalo']]) assert.equal(inAppBrowser(ua), null, String(ua));
});

test('inapp D2: chromeIntentUrl keeps path/query/hash before #Intent', () => {
  assert.equal(chromeIntentUrl('https://example.com/a/b?x=1&y=2#top'),
    'intent://example.com/a/b?x=1&y=2#top#Intent;scheme=https;package=com.android.chrome;end');
  assert.equal(chromeIntentUrl('https://example.com'),
    'intent://example.com/#Intent;scheme=https;package=com.android.chrome;end');
  assert.equal(chromeIntentUrl('https://example.com:8443/p?q=1'),
    'intent://example.com:8443/p?q=1#Intent;scheme=https;package=com.android.chrome;end');
  // the scheme check is exact; the URL parser lowercases it
  assert.equal(chromeIntentUrl('HTTPS://Example.com/x'),
    'intent://example.com/x#Intent;scheme=https;package=com.android.chrome;end');
  for (const href of ['http://example.com/x', 'ftp://example.com/x', 'javascript:alert(1)', 'not a url', '', null, 42, {}]) {
    assert.equal(chromeIntentUrl(href), null, String(href));
  }
});

test('inapp D2: platformOf — Android, iOS (incl. iPadOS "Macintosh"), other', () => {
  assert.equal(platformOf(UA.chromeAndroidWebview, 0), 'android');
  assert.equal(platformOf(UA.zaloIos, 5), 'ios');
  assert.equal(platformOf('Mozilla/5.0 (iPad; CPU OS 16_6 like Mac OS X) AppleWebKit/605.1.15', 5), 'ios');
  assert.equal(platformOf('Mozilla/5.0 (iPod touch; CPU iPhone OS 15_7 like Mac OS X) AppleWebKit/605.1.15', 5), 'ios');
  // iPadOS 13+ reports Macintosh; a touch Mac is an iPad
  assert.equal(platformOf(UA.safariDesktop, 5), 'ios');
  assert.equal(platformOf(UA.safariDesktop, '2'), 'ios');
  assert.equal(platformOf(UA.safariDesktop, 0), 'other');
  assert.equal(platformOf(UA.safariDesktop), 'other');
  assert.equal(platformOf(UA.chromeDesktop, 10), 'other');
  assert.equal(platformOf(UA.firefoxDesktop, 0), 'other');
  for (const ua of [undefined, null, 42, {}]) assert.equal(platformOf(ua, 5), 'other', String(ua));
});

// ------------------------------------------------------------------------------------------------------------------
// §2.7 config.js — every new key, its bounds, and the https-only JWKS rule.
// ------------------------------------------------------------------------------------------------------------------
const dev = (overrides = {}) => loadConfig({ env: {}, envFile: null, overrides: { NODE_ENV: 'test', ...overrides } });
const prodEnv = () => ({ NODE_ENV: 'production', ...generateSecrets() });

test('config D2: new keys and their defaults; the Đợt 0/1 blocks are untouched', () => {
  const cfg = dev();
  assert.deepEqual(cfg.google, { clientId: '', jwksUrl: 'https://www.googleapis.com/oauth2/v3/certs' });
  assert.deepEqual(cfg.net, { workers: 0, snapDelta: true });
  assert.deepEqual(cfg.channels, { max: 3, softCap: 800, hotCell: 150, closeBelow: 30, closeHoldS: 600 });
  assert.equal(cfg.relocateRadiusM, 60);
  assert.equal(cfg.badgesImport, true);
  assert.equal(cfg.telemetryBoot, true);
  assert.ok(Object.isFrozen(cfg.google) && Object.isFrozen(cfg.net) && Object.isFrozen(cfg.channels));
  assert.deepEqual(cfg.socialSwitches, { tea: true, codes: true, dm: true, benchChat: true, meetLinks: true });
  assert.equal(cfg.safety.tradeP2P, false);
});

test('config D2: every numeric key enforces its bounds and booleans refuse junk', () => {
  const bounds = [
    ['NET_WORKERS', 0, 8], ['CHANNELS_MAX', 1, 8], ['CHANNEL_SOFT_CAP', 2, 100000],
    ['CHANNEL_HOT_CELL', 2, 100000], ['CHANNEL_CLOSE_BELOW', 0, 100000], ['CHANNEL_CLOSE_HOLD_S', 1, 86400],
    ['RELOCATE_RADIUS_M', 0, 200],
  ];
  for (const [key, lo, hi] of bounds) {
    assert.throws(() => dev({ [key]: String(hi + 1) }), new RegExp(key), `${key} above ${hi}`);
    assert.throws(() => dev({ [key]: String(lo - 1) }), new RegExp(key), `${key} below ${lo}`);
    assert.doesNotThrow(() => dev({ [key]: String(lo) }), `${key}=${lo} accepted`);
    assert.doesNotThrow(() => dev({ [key]: String(hi) }), `${key}=${hi} accepted`);
  }
  assert.throws(() => dev({ NET_WORKERS: '2.5' }), /NET_WORKERS/);
  assert.throws(() => dev({ SNAP_DELTA: 'maybe' }), /SNAP_DELTA/);
  assert.throws(() => dev({ BADGES_IMPORT: 'bật' }), /BADGES_IMPORT/);
  assert.throws(() => dev({ TELEMETRY_BOOT: 'maybe' }), /TELEMETRY_BOOT/);
});

test('config D2: explicit values are read; GOOGLE_JWKS_URL must be https', () => {
  const c = dev({
    NET_WORKERS: '2', SNAP_DELTA: 'false', CHANNELS_MAX: '1', CHANNEL_SOFT_CAP: '2', CHANNEL_HOT_CELL: '2',
    CHANNEL_CLOSE_BELOW: '0', CHANNEL_CLOSE_HOLD_S: '1', RELOCATE_RADIUS_M: '0', BADGES_IMPORT: 'off',
    TELEMETRY_BOOT: 'false', GOOGLE_CLIENT_ID: 'public-id.apps.example',
  });
  assert.deepEqual(c.net, { workers: 2, snapDelta: false });
  assert.deepEqual(c.channels, { max: 1, softCap: 2, hotCell: 2, closeBelow: 0, closeHoldS: 1 });
  assert.equal(c.relocateRadiusM, 0);
  assert.equal(c.badgesImport, false);
  assert.equal(c.telemetryBoot, false);
  assert.equal(c.google.clientId, 'public-id.apps.example');
  assert.equal(dev({ GOOGLE_JWKS_URL: 'https://keys.example/certs' }).google.jwksUrl, 'https://keys.example/certs');
  assert.equal(dev({ GOOGLE_JWKS_URL: '' }).google.jwksUrl, 'https://www.googleapis.com/oauth2/v3/certs');
  assert.throws(() => dev({ GOOGLE_JWKS_URL: 'http://www.googleapis.com/oauth2/v3/certs' }), /GOOGLE_JWKS_URL must be https/);
  assert.throws(() => dev({ GOOGLE_JWKS_URL: 'ftp://keys.example/certs' }), /GOOGLE_JWKS_URL must be https/);
});

test('config D2: the Google client id is public, not a secret; production boots with all defaults', () => {
  const cfg = dev({ GOOGLE_CLIENT_ID: 'public-id.apps.example' });
  const pub = publicConfig(cfg);
  assert.equal(pub.google.clientId, 'public-id.apps.example');
  assert.equal('GOOGLE_CLIENT_ID' in pub.secrets, false);
  assert.equal(cfg.secrets.googleClientId, undefined);
  // production with generated secrets starts on the new defaults
  const prod = loadConfig({ env: prodEnv(), envFile: null });
  assert.equal(prod.net.workers, 0);
  assert.equal(prod.channels.max, 3);
  assert.equal(prod.google.clientId, '');
  assert.equal(prod.google.jwksUrl, 'https://www.googleapis.com/oauth2/v3/certs');
  assert.equal(prod.badgesImport, true);
  assert.equal(prod.telemetryBoot, true);
  assert.equal(prod.relocateRadiusM, 60);
});
