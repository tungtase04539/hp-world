// Đợt 1 WP D1-1 — shared contracts (DOT1_SPEC §2.1–§2.4): protocol codes, trust ladder, emotes, role-play and the
// hand-over code detector in js/shared/textfilter.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../../js/shared/protocol.js';
import * as T from '../../js/shared/trust.js';
import * as S from '../../js/shared/safety.js';
import { EMOTES, EMOTE_RADIUS, EMOTE_MIN_GAP_MS, PHRASE_EMOTE, emoteById, emoteAllowed } from '../../js/shared/emotes.js';
import { OUTFITS, PROPS, RP_MIN_GAP_MS, BANNED_OUTFIT_WORDS, BRAND_COLORS, outfitById, propById, withRoleplay, roleplayOf } from '../../js/shared/roleplay.js';
import { MODE } from '../../js/shared/constants.js';
import { filterChat, analyzeChat, checkNickname } from '../../js/shared/textfilter.js';
import { QUICK_PHRASES } from '../../js/shared/quickchat.js';
import { brandWatchHit } from '../../js/brands.js';
import { readCorpus } from './helpers/corpus.mjs';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 9, 22, 12, 0, 0);

// ------------------------------------------------------------------------------------------------------------------
// §2.1 protocol.js — additions only; PROTO_VERSION stays 1 and no old value moves.
// ------------------------------------------------------------------------------------------------------------------
test('protocol D1: new CHANNEL / ACTION / RESULT / EVENT / reason / code values', () => {
  assert.equal(P.PROTO_VERSION, 1);
  // old values unchanged
  assert.equal(P.CHANNEL.SAY, 0); assert.equal(P.CHANNEL.SYSTEM, 1); assert.equal(P.CHANNEL.PARTY, 2);
  assert.equal(P.ACTION.EMOTE, 10); assert.equal(P.ACTION.CALL_MOTO, 17);
  assert.equal(P.ACTION_RESULT.OK, 0); assert.equal(P.ACTION_RESULT.DENIED, 4);
  assert.equal(P.EVENT.CHAT_MODE, 9);
  assert.equal(P.CHAT_CODE.PERSONAL_INFO, 10);
  // new values, exactly as §2.1
  assert.deepEqual({ ...P.CHANNEL }, { SAY: 0, SYSTEM: 1, PARTY: 2, DM: 3, BENCH: 4, DM_SELF: 5 });
  assert.deepEqual(
    Object.fromEntries(Object.entries(P.ACTION).filter(([, v]) => v >= 18)),
    { CAPS: 18, TEA_INVITE: 19, TEA_ANSWER: 20, DM_OPEN: 21, SIT: 22, STAND: 23, OUTFIT: 24, PROP: 25,
      FOLLOW: 26, CHANNEL_MOVE: 27, RIDE_ASK: 31, RIDE_ANSWER: 32, RIDE_LEAVE: 33, APPEARANCE: 38 },   // Đợt 2 (D2-1) + XE V2 (28–30) append
  );
  assert.deepEqual(Object.fromEntries(Object.entries(P.ACTION_RESULT).filter(([, v]) => v >= 5)),
    { RATE: 5, TOO_FAR: 6, ALREADY: 7 });
  assert.deepEqual(Object.fromEntries(Object.entries(P.EVENT).filter(([, v]) => v >= 10)),
    { EMOTE: 10, LOOK: 11, TEA: 12, FRIEND: 13, BENCH: 14, TRUST: 15, CHANNEL: 16, RIDE: 20 });   // CHANNEL = Đợt 2 (D2-1), RIDE = XE V2
  assert.deepEqual(Object.fromEntries(Object.entries(P.CHAT_MODE_REASON).filter(([, v]) => v >= 7)),
    { BACKLOG: 7, REPORTS: 8, OWNER_CAP: 9 });
  assert.deepEqual(Object.fromEntries(Object.entries(P.CHAT_CODE).filter(([, v]) => v >= 11)),
    { NOT_FRIEND: 11, DM_DENIED: 12, OFFLINE: 13, NOT_SEATED: 14 });
  for (const [k, v] of Object.entries({
    FRIEND_CODE_INVALID: 'friend_code_invalid', FRIEND_LIMIT: 'friend_limit', FRIEND_EXISTS: 'friend_exists',
    FRIEND_DENIED: 'friend_denied', MEET_NOT_FOUND: 'meet_not_found', NOT_IN_WORLD: 'not_in_world',
    BAD_PLACE: 'bad_place', FRIEND_CONFIRM: 'friend_confirm',
  })) assert.equal(P.API_ERR[k], v, k);
  // new enums
  assert.deepEqual({ ...P.CAPS }, { SOCIAL1: 1, SNAP2: 2, CHANNELS: 4, RIDE: 16 });   // Đợt 2 (D2-1) appends two bits, XE V2 the RIDE bit
  assert.deepEqual({ ...P.TEA_KIND }, { INVITE: 1, ACCEPTED: 2, DECLINED: 3, EXPIRED: 4 });
  assert.deepEqual({ ...P.FRIEND_KIND }, { ADDED: 1, REMOVED: 2, ONLINE: 3, OFFLINE: 4, AREA: 5, CHANNEL: 6 });
  assert.deepEqual({ ...P.BENCH_KIND }, { SEATED: 1, LEFT: 2, JOINED: 3, LEFT_OTHER: 4 });
  assert.deepEqual({ ...P.TRUST_LEVEL }, { NEW: 0, KNOWN: 1, LOCAL: 2 });
  assert.deepEqual({ ...P.TRUST_CAP_BIT }, { FREE_SAY: 1, FREE_BENCH: 2, READ_FREE: 4, TEA_INVITE: 8, DM: 16, FREE_DM: 32, EXACT_SHARE: 64, FRIEND_CODE: 128 });
  for (const o of [P.CHANNEL, P.ACTION, P.ACTION_RESULT, P.EVENT, P.CHAT_MODE_REASON, P.CHAT_CODE, P.API_ERR,
    P.CAPS, P.TEA_KIND, P.FRIEND_KIND, P.BENCH_KIND, P.TRUST_LEVEL, P.TRUST_CAP_BIT, P.CHANNEL_REASON]) assert.ok(Object.isFrozen(o));
});

// ------------------------------------------------------------------------------------------------------------------
// §2.3 emotes.js — the table copied character for character.
// ------------------------------------------------------------------------------------------------------------------
const E = (id, key, vi, en, icon, loop, durMs, modes) => ({ id, key, vi, en, icon, loop, durMs, modes });
const { WALK: W, RUN: R, SIT: SIT, MOTO: M, CYCLO: C, BOAT: B, PILLION: PL } = MODE;
const EMOTE_TABLE = [
  E(1, 'wave', 'Vẫy tay', 'Wave', '👋', false, 2000, [W, R, SIT, M, C, B, PL]),
  E(2, 'bow', 'Cúi chào', 'Bow', '🙇', false, 1800, [W]),
  E(3, 'clap', 'Vỗ tay', 'Clap', '👏', false, 2400, [W, SIT]),
  E(4, 'laugh', 'Cười', 'Laugh', '😄', false, 2000, [W, SIT, M, C, B, PL]),
  E(5, 'point', 'Chỉ đường', 'Point the way', '👉', false, 2000, [W, SIT, M, PL]),
  E(6, 'dance', 'Nhún nhảy', 'Dance', '💃', true, 0, [W]),
  E(7, 'nod', 'Gật đầu', 'Nod', '🙂', false, 1200, [W, SIT, M, C, B, PL]),
  E(8, 'shake', 'Lắc đầu', 'Shake head', '🙅', false, 1200, [W, SIT, M, C, B, PL]),
  E(9, 'think', 'Suy nghĩ', 'Think', '🤔', false, 2500, [W, SIT]),
  E(10, 'surprise', 'Ngạc nhiên', 'Surprised', '😮', false, 1500, [W, SIT]),
  E(11, 'sad', 'Buồn', 'Sad', '😢', false, 2500, [W, SIT]),
  E(12, 'cheer', 'Vui mừng', 'Cheer', '🙌', false, 2000, [W, SIT]),
  E(13, 'thumbs', 'Tuyệt vời', 'Great', '👍', false, 1500, [W, SIT, M, PL]),
  E(14, 'invite', 'Mời', 'After you', '🤲', false, 1800, [W, SIT]),
  E(15, 'photo', 'Chụp ảnh', 'Take a photo', '📷', false, 2500, [W]),
  E(16, 'fan', 'Quạt mát', 'Fan yourself', '🌬️', true, 0, [W, SIT]),
  E(17, 'stretch', 'Vươn vai', 'Stretch', '🙆', false, 2500, [W]),
  E(18, 'exercise', 'Tập thể dục', 'Morning exercise', '🤸', true, 0, [W]),
  E(19, 'shuttle', 'Đá cầu', 'Kick a shuttlecock', '🦶', true, 0, [W]),
  E(20, 'squat', 'Ngồi xổm', 'Squat', '⬇️', true, 0, [W]),
  E(21, 'sing', 'Hát', 'Sing', '🎵', true, 0, [W, SIT]),
  E(22, 'tea', 'Cụng ly trà đá', 'Cheers with iced tea', '🍵', false, 2000, [W, SIT]),
  E(23, 'doze', 'Ngủ gật', 'Doze off', '😴', true, 0, [SIT]),
  E(24, 'thanks', 'Chắp tay cảm ơn', 'Thank you', '🙏', false, 1800, [W, SIT]),
];

test('emotes D1: exactly 24 frozen entries matching §2.3', () => {
  assert.ok(Object.isFrozen(EMOTES));
  assert.equal(EMOTES.length, 24);
  assert.equal(EMOTE_RADIUS, 40);
  assert.equal(EMOTE_MIN_GAP_MS, 1500);
  const plain = EMOTES.map((e) => ({ id: e.id, key: e.key, vi: e.vi, en: e.en, icon: e.icon, loop: e.loop, durMs: e.durMs, modes: [...e.modes] }));
  assert.deepEqual(plain, EMOTE_TABLE);
  for (const e of EMOTES) {
    assert.ok(Object.isFrozen(e), `entry ${e.id}`);
    assert.ok(Object.isFrozen(e.modes), `modes ${e.id}`);
    assert.ok(Number.isInteger(e.id) && e.id >= 1 && e.id <= 24);
    assert.ok(e.vi.length > 0 && e.en.length > 0);
    if (e.loop) assert.equal(e.durMs, 0, `loop ${e.id}`);
    else assert.ok(e.durMs >= 800 && e.durMs <= 4000, `durMs ${e.id}`);
  }
  assert.equal(new Set(EMOTES.map((e) => e.key)).size, 24);
});

test('emotes D1: PHRASE_EMOTE 39–44 and the id/mode guards fail closed', () => {
  assert.deepEqual({ ...PHRASE_EMOTE }, { 39: 1, 40: 2, 41: 3, 42: 4, 43: 5, 44: 6 });
  assert.ok(Object.isFrozen(PHRASE_EMOTE));
  for (let id = 1; id <= 24; id++) assert.equal(emoteById(id).id, id);
  for (const id of [0, 25, -1, 1.5, '3', 'wave', null, undefined, NaN, {}, []]) assert.equal(emoteById(id), null, `emoteById(${String(id)})`);
  assert.equal(emoteAllowed(1, MODE.WALK), true);
  assert.equal(emoteAllowed(1, MODE.PILLION), true);
  assert.equal(emoteAllowed(23, MODE.SIT), true);
  assert.equal(emoteAllowed(23, MODE.WALK), false);   // doze only while sitting
  assert.equal(emoteAllowed(2, MODE.MOTO), false);
  for (const [id, mode] of [[0, 0], [25, 0], ['1', 0], [1, 99], [1, null], [1, undefined], [1, 'W']]) {
    assert.equal(emoteAllowed(id, mode), false, `emoteAllowed(${String(id)}, ${String(mode)})`);
  }
});

// ------------------------------------------------------------------------------------------------------------------
// §2.4 roleplay.js — the two tables, colours, banned words, and the appearance-byte helpers.
// ------------------------------------------------------------------------------------------------------------------
const O = (id, key, vi, en, role_vi, role_en, shirt, pants, hat, extra) => ({ id, key, vi, en, role_vi, role_en, shirt, pants, hat, extra });
const OUTFIT_TABLE = [
  O(0, 'everyday', 'Đồ thường ngày', 'Everyday clothes', null, null, null, null, 'none', null),
  O(1, 'courier', 'Áo giao hàng', 'Courier jacket', 'Người giao hàng', 'Courier', 0x24364f, 0x2a2a2e, 'helmet', 'vest'),
  O(2, 'xeom', 'Áo xe ôm', 'Motorbike-taxi jacket', 'Xe ôm', 'Motorbike taxi', 0x6b5536, 0x3a3a40, 'helmet', null),
  O(3, 'vendor', 'Áo bà ba bán hàng rong', 'Street-vendor blouse', 'Bán hàng rong', 'Street vendor', 0x8a5a3a, 0x2a2a2e, 'nonla', null),
  O(4, 'tracksuit', 'Đồ tập thể dục', 'Tracksuit', 'Người tập thể dục', 'Morning exerciser', 0x3a5f8a, 0x2a2a2e, 'none', null),
  O(5, 'docker', 'Áo công nhân cảng', 'Port worker gear', 'Công nhân cảng', 'Port worker', 0x3d4a5a, 0x2f3a48, 'hardhat', 'vest'),
  O(6, 'fisher', 'Áo mưa ngư dân', "Fisher's raincoat", 'Ngư dân', 'Fisher', 0xd8b23a, 0x3a4a3a, 'bucket', 'raincoat'),
  O(7, 'cook', 'Áo đầu bếp', "Cook's jacket", 'Đầu bếp', 'Cook', 0xf6f6f2, 0x2a2a2e, 'chef', 'apron'),
  O(8, 'guide', 'Áo hướng dẫn viên', 'Tour guide shirt', 'Hướng dẫn viên', 'Tour guide', 0x2f6f73, 0xd2c4a8, 'cap', null),
  O(9, 'boatman', 'Áo phao lái đò', "Boatman's life vest", 'Người lái đò', 'Boatman', 0x4a5560, 0x2a2a2e, 'nonla', 'lifevest'),
  O(10, 'florist', 'Áo bà ba bán hoa', 'Flower-seller blouse', 'Bán hoa', 'Flower seller', 0xb05a7a, 0x2a2a2e, 'nonla', null),
  O(11, 'mechanic', 'Đồ thợ sửa xe', 'Mechanic coverall', 'Thợ sửa xe', 'Mechanic', 0x2c4a7a, 0x2c4a7a, 'cap', 'coverall'),
  O(12, 'busker', 'Áo nghệ sĩ đường phố', 'Street musician vest', 'Nghệ sĩ đường phố', 'Street musician', 0x5a2a3a, 0x1e1e22, 'cap', 'vest'),
];
const PROP_TABLE = [
  { id: 0, key: 'none', vi: 'Không cầm gì', en: 'Nothing', hand: 'right' },
  { id: 1, key: 'iced_tea', vi: 'Cốc trà đá', en: 'Glass of iced tea', hand: 'right' },
  { id: 2, key: 'banh_mi', vi: 'Ổ bánh mì', en: 'Bread roll', hand: 'right' },
  { id: 3, key: 'carry_pole', vi: 'Đòn gánh', en: 'Carrying pole', hand: 'shoulder' },
  { id: 4, key: 'parcel', vi: 'Thùng hàng', en: 'Parcel box', hand: 'both' },
  { id: 5, key: 'phone', vi: 'Điện thoại', en: 'Phone', hand: 'right' },
  { id: 6, key: 'guide_flag', vi: 'Cờ hướng dẫn', en: 'Guide flag', hand: 'right' },
  { id: 7, key: 'wrench', vi: 'Cờ lê', en: 'Wrench', hand: 'right' },
  { id: 8, key: 'guitar', vi: 'Đàn ghi-ta', en: 'Guitar', hand: 'both' },
  { id: 9, key: 'hand_fan', vi: 'Quạt nan', en: 'Hand fan', hand: 'right' },
  { id: 10, key: 'fishing_rod', vi: 'Cần câu', en: 'Fishing rod', hand: 'right' },
  { id: 11, key: 'broom', vi: 'Chổi tre', en: 'Bamboo broom', hand: 'both' },
  { id: 12, key: 'umbrella', vi: 'Ô che', en: 'Umbrella', hand: 'right' },
];

test('roleplay D1: tables match §2.4 exactly and are frozen', () => {
  assert.ok(Object.isFrozen(OUTFITS) && Object.isFrozen(PROPS));
  assert.equal(RP_MIN_GAP_MS, 2000);
  assert.deepEqual(OUTFITS.map((o) => ({ ...o })), OUTFIT_TABLE);
  assert.deepEqual(PROPS.map((p) => ({ ...p })), PROP_TABLE);
  for (const o of OUTFITS) {
    assert.ok(Object.isFrozen(o));
    assert.ok(['none', 'nonla', 'cap', 'helmet', 'hardhat', 'chef', 'bucket'].includes(o.hat));
    assert.ok([null, 'vest', 'raincoat', 'apron', 'lifevest', 'coverall'].includes(o.extra));
  }
  for (const p of PROPS) {
    assert.ok(Object.isFrozen(p));
    assert.ok(['right', 'both', 'shoulder', 'back'].includes(p.hand));
  }
});

test('roleplay D1: no brand colours, no forbidden words, no brand names', () => {
  const dist = (a, b) => Math.hypot(((a >> 16) & 255) - ((b >> 16) & 255), ((a >> 8) & 255) - ((b >> 8) & 255), (a & 255) - (b & 255));
  assert.deepEqual([...BRAND_COLORS], [0x00b14f, 0x00aa13, 0xffd200, 0xee4d2d, 0x2ac1bc, 0xf6b500]);
  for (const o of OUTFITS) {
    for (const c of [o.shirt, o.pants]) {
      if (c == null) continue;
      assert.ok(Number.isInteger(c) && c >= 0 && c <= 0xffffff, `${o.key} colour ${c}`);
      for (const b of BRAND_COLORS) assert.ok(dist(c, b) >= 48, `${o.key} ${c.toString(16)} too close to brand ${b.toString(16)} (${dist(c, b)})`);
    }
    for (const label of [o.key, o.vi, o.en, o.role_vi, o.role_en]) {
      if (label == null) continue;
      const low = label.normalize('NFC').toLowerCase();
      for (const w of BANNED_OUTFIT_WORDS) assert.ok(!low.includes(w), `${o.key}: "${label}" contains "${w}"`);
      assert.equal(brandWatchHit(label), null, `${o.key}: brand name in "${label}"`);
    }
  }
  for (const p of PROPS) {
    for (const label of [p.key, p.vi, p.en]) {
      const low = label.normalize('NFC').toLowerCase();
      for (const w of BANNED_OUTFIT_WORDS) assert.ok(!low.includes(w), `${p.key}: "${label}" contains "${w}"`);
      assert.equal(brandWatchHit(label), null, `${p.key}: brand name in "${label}"`);
    }
  }
  assert.deepEqual([...BANNED_OUTFIT_WORDS], ['công an', 'cảnh sát', 'bộ đội', 'quân đội', 'bảo vệ', 'bác sĩ', 'y tá',
    'police', 'army', 'soldier', 'guard', 'doctor', 'nurse', 'học sinh', 'đồng phục', 'student', 'pupil', 'school']);
});

test('roleplay D1: id guards and the 8-byte appearance helpers', () => {
  assert.equal(outfitById(0).key, 'everyday');
  assert.equal(outfitById(12).key, 'busker');
  assert.equal(propById(0).key, 'none');
  assert.equal(propById(12).key, 'umbrella');
  for (const id of [13, -1, 1.5, '3', null, undefined, NaN, {}, []]) {
    assert.equal(outfitById(id), null, `outfitById(${String(id)})`);
    assert.equal(propById(id), null, `propById(${String(id)})`);
  }
  const src = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
  const out = withRoleplay(src, 7, 3);
  assert.ok(out instanceof Uint8Array);
  assert.equal(out.length, 8);
  assert.notEqual(out, src);
  assert.deepEqual([...src], [1, 2, 3, 4, 5, 6, 7, 8], 'input must not be mutated');
  assert.deepEqual([...out], [1, 2, 3, 4, 7, 6, 7, 3]);
  // invalid ids → 0, b4 / b7 only
  assert.deepEqual([...withRoleplay(src, 99, -1)], [1, 2, 3, 4, 0, 6, 7, 0]);
  assert.deepEqual([...withRoleplay(src, '3', '5')], [1, 2, 3, 4, 0, 6, 7, 0]);
  // array-like / short input
  assert.deepEqual([...withRoleplay([9, 9, 9], 1, 1)], [9, 9, 9, 0, 1, 0, 0, 1]);
  assert.deepEqual([...withRoleplay(null, 1, 1)], [0, 0, 0, 0, 1, 0, 0, 1]);
  assert.deepEqual(roleplayOf(out), { outfit: 7, prop: 3 });
  assert.deepEqual(roleplayOf(src), { outfit: 5, prop: 8 });
  assert.deepEqual(roleplayOf([0, 0, 0, 0, 99, 0, 0, 200]), { outfit: 0, prop: 0 });
  assert.deepEqual(roleplayOf(null), { outfit: 0, prop: 0 });
});

// ------------------------------------------------------------------------------------------------------------------
// §2.2 trust.js — level matrix helpers.
// ------------------------------------------------------------------------------------------------------------------
test('trust D1: readsFree / bandDistance / canFriendByTea / canFriendByCode', () => {
  assert.equal(T.readsFree('16-17'), true);
  assert.equal(T.readsFree('18+'), true);
  for (const b of ['u12', '12-13', '14-15', null, undefined, '', '16-17 ', 18]) assert.equal(T.readsFree(b), false, String(b));

  assert.equal(T.bandDistance('u12', '18+'), 4);
  assert.equal(T.bandDistance('14-15', '16-17'), 1);
  assert.equal(T.bandDistance('12-13', '14-15'), 1);
  assert.equal(T.bandDistance('18+', '18+'), 0);
  for (const [a, b] of [[null, '18+'], ['18+', null], ['lạ', '18+'], ['18+', 'lạ'], [undefined, undefined], [12, '12-13']]) {
    assert.equal(T.bandDistance(a, b), Infinity, `${String(a)}/${String(b)}`);
  }

  assert.equal(T.canFriendByTea('18+', '18+'), true);
  assert.equal(T.canFriendByTea('16-17', '16-17'), true);
  assert.equal(T.canFriendByTea('14-15', '16-17'), true);
  assert.equal(T.canFriendByTea('12-13', '14-15'), true);
  assert.equal(T.canFriendByTea('12-13', '16-17'), false);   // two bands apart
  assert.equal(T.canFriendByTea('18+', '16-17'), false);     // adult ↔ minor: code only
  assert.equal(T.canFriendByTea('18+', '14-15'), false);
  for (const [a, b] of [['u12', '12-13'], ['12-13', 'u12'], [null, '18+'], ['18+', null], ['lạ', 'lạ'], [18, '18+'], [undefined, undefined]]) {
    assert.equal(T.canFriendByTea(a, b), false, `${String(a)}/${String(b)}`);
  }

  const bands = ['12-13', '14-15', '16-17', '18+'];
  for (const a of bands) for (const b of bands) assert.equal(T.canFriendByCode(a, b), true, `${a}/${b}`);
  for (const [a, b] of [['u12', '12-13'], ['12-13', 'u12'], [null, '18+'], ['18+', null], ['lạ', '18+'], [18, '18+']]) {
    assert.equal(T.canFriendByCode(a, b), false, `${String(a)}/${String(b)}`);
  }
});

test('trust D1: canDm / canFreeDm / teaInviteAllowed tables', () => {
  const person = (band, level) => ({ band, level });
  assert.equal(T.canDm(person('18+', 1), person('18+', 1), 'tea'), true);
  assert.equal(T.canDm(person('18+', 1), person('18+', 1), null), true);
  assert.equal(T.canDm(person('14-15', 1), person('16-17', 1), 'tea'), true);
  assert.equal(T.canDm(person('12-13', 1), person('14-15', 1), 'tea'), true);
  assert.equal(T.canDm(person('18+', 1), person('16-17', 1), 'tea'), false);
  assert.equal(T.canDm(person('18+', 1), person('16-17', 1), 'code'), true);   // cross-band only via a hand-over code
  assert.equal(T.canDm(person('12-13', 1), person('16-17', 1), 'tea'), false);
  assert.equal(T.canDm(person('12-13', 1), person('16-17', 1), 'code'), true);
  assert.equal(T.canDm(person('18+', 0), person('18+', 2), 'code'), false);    // both need level ≥ 1
  assert.equal(T.canDm(person('18+', 1), person('18+', '2'), 'tea'), true);    // numeric string level is read
  for (const [a, b, via] of [[null, person('18+', 1), 'code'], [person('18+', 1), null, 'code'],
    [person('18+', 'x'), person('18+', 1), 'code'], [{}, person('18+', 1), 'code'], [person('u12', 2), person('18+', 2), 'code']]) {
    assert.equal(T.canDm(a, b, via), false);
  }

  assert.equal(T.canFreeDm('18+', '18+'), true);
  assert.equal(T.canFreeDm('16-17', '16-17'), true);
  assert.equal(T.canFreeDm('18+', '16-17'), false);
  assert.equal(T.canFreeDm('16-17', '18+'), false);
  assert.equal(T.canFreeDm('14-15', '14-15'), false);
  assert.equal(T.canFreeDm(null, null), false);

  assert.equal(T.teaInviteAllowed(person('18+', 1), '18+'), true);
  assert.equal(T.teaInviteAllowed(person('18+', 0), '18+'), false);
  assert.equal(T.teaInviteAllowed(person('16-17', 1), '16-17'), true);
  assert.equal(T.teaInviteAllowed(person('16-17', 1), '14-15'), false);   // 16-17 → younger needs level 2
  assert.equal(T.teaInviteAllowed(person('16-17', 2), '14-15'), true);
  assert.equal(T.teaInviteAllowed(person('14-15', 1), '16-17'), true);
  assert.equal(T.teaInviteAllowed(person('18+', 2), '16-17'), false);
  assert.equal(T.teaInviteAllowed(person('12-13', 1), '14-15'), true);
  assert.equal(T.teaInviteAllowed(person('12-13', 1), '16-17'), false);
  for (const v of [null, undefined, {}, person('lạ', 2), person('u12', 2)]) assert.equal(T.teaInviteAllowed(v, '18+'), false);
});

// ------------------------------------------------------------------------------------------------------------------
// §2.2 trustFor — every step, boundaries, decay, backlog, caps and fail-closed inputs.
// ------------------------------------------------------------------------------------------------------------------
const base = (over = {}) => ({
  band: '18+',
  accountCreatedMs: NOW - 30 * DAY,
  playSeconds: 10000,
  lastSanctionMs: 0,
  actionedReports: 0,
  freeTextEnabled: true,
  ...over,
});
const ALL_CAPS = {
  emote: true, presetSay: true, teaReceive: true, friendCode: true, roleplay: true, teaInvite: true, dm: true,
  readFree: true, freeBench: true, freeSay: true, freeDm: true, exactShare: true,
};
const BASE_CAPS = {
  emote: true, presetSay: true, teaReceive: false, friendCode: false, roleplay: true, teaInvite: false, dm: false,
  readFree: false, freeBench: false, freeSay: false, freeDm: false, exactShare: false,
};

test('trustFor D1: defaults and a fully qualified account', () => {
  assert.deepEqual({ ...T.TRUST_DEFAULTS }, {
    l1: { ageS: 86400, playS: 3600, cleanDays: 7 },
    l2: { ageS: 259200, playS: 7200, cleanDays: 14, reportDays: 30 },
    backlogFactor: 2,
  });
  const r = T.trustFor(base(), NOW);
  assert.equal(r.level, 2);
  assert.deepEqual(r.caps, ALL_CAPS);
  assert.equal(r.capsBits, 255);
  assert.deepEqual(r.say, { mode: P.CHAT_MODE.FREE, reason: P.CHAT_MODE_REASON.NONE, waitS: 0 });
  assert.equal(r.next, null);
});

test('trustFor D1: level-1 boundary at exactly 24 h and 3600 s of real play', () => {
  const r = T.trustFor(base({ accountCreatedMs: NOW - DAY, playSeconds: 3600 }), NOW);
  assert.equal(r.level, 1);
  assert.equal(r.say.reason, P.CHAT_MODE_REASON.NEW_ACCOUNT);
  assert.equal(r.say.waitS, 259200 - 86400);
  assert.deepEqual(r.next, { level: 2, waitS: 172800, needPlayS: 3600, needAgeS: 172800, reason: P.CHAT_MODE_REASON.NEW_ACCOUNT });
  assert.equal(r.caps.freeBench, true);     // the bench opens with level 1
  assert.equal(r.caps.freeSay, false);      // saying around needs level 2
  assert.equal(r.caps.dm, true);
  // 1 ms short of 24 h → level 0, one more second of account age needed
  const r2 = T.trustFor(base({ accountCreatedMs: NOW - DAY + 1, playSeconds: 3600 }), NOW);
  assert.equal(r2.level, 0);
  assert.equal(r2.next.level, 1);
  assert.equal(r2.next.reason, P.CHAT_MODE_REASON.NEW_ACCOUNT);
  assert.equal(r2.next.waitS, 1);
  assert.equal(r2.next.needAgeS, 1);
  assert.equal(r2.next.needPlayS, 0);
  assert.equal(r2.say.reason, P.CHAT_MODE_REASON.NEW_ACCOUNT);
  assert.equal(r2.say.waitS, 172801);
  // 1 s short of 3600 s of play → level 0 blocked by play time
  const r3 = T.trustFor(base({ accountCreatedMs: NOW - DAY, playSeconds: 3599 }), NOW);
  assert.equal(r3.level, 0);
  assert.equal(r3.next.reason, P.CHAT_MODE_REASON.PLAY_TIME);
  assert.equal(r3.next.needPlayS, 1);
  assert.equal(r3.next.needAgeS, 0);
  assert.equal(r3.next.waitS, 1);
});

test('trustFor D1: level-2 boundary at exactly 72 h and 7200 s', () => {
  assert.equal(T.trustFor(base({ accountCreatedMs: NOW - 3 * DAY, playSeconds: 7200 }), NOW).level, 2);
  const r = T.trustFor(base({ accountCreatedMs: NOW - 3 * DAY, playSeconds: 7199 }), NOW);
  assert.equal(r.level, 1);
  assert.equal(r.say.reason, P.CHAT_MODE_REASON.PLAY_TIME);
  assert.equal(r.say.waitS, 1);
  assert.deepEqual(r.next, { level: 2, waitS: 1, needPlayS: 1, needAgeS: 0, reason: P.CHAT_MODE_REASON.PLAY_TIME });
  // 16-17 follows the same thresholds (it can reach level 2)
  assert.equal(T.trustFor(base({ band: '16-17', accountCreatedMs: NOW - 3 * DAY, playSeconds: 7200 }), NOW).level, 2);
});

test('trustFor D1: under-16 stays at level 1, reads no free text, never targets level 2', () => {
  for (const band of ['14-15', '12-13']) {
    const r = T.trustFor(base({ band }), NOW);
    assert.equal(r.level, 1, band);
    assert.equal(r.next, null, band);
    assert.deepEqual(r.say, { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.AGE, waitS: 0 }, band);
    assert.equal(r.caps.readFree, false);
    assert.equal(r.caps.freeSay, false);
    assert.equal(r.caps.freeBench, false);   // cannot type free text on a bench either
    assert.equal(r.caps.freeDm, false);
    assert.equal(r.caps.teaReceive, true);
    assert.equal(r.caps.friendCode, true);
    assert.equal(r.caps.exactShare, false);
    assert.equal(r.capsBits & P.TRUST_CAP_BIT.READ_FREE, 0);
    assert.equal(r.capsBits & P.TRUST_CAP_BIT.FREE_BENCH, 0);
  }
  // exactShare opens at 16 even at level 0
  assert.equal(T.trustFor(base({ band: '16-17', accountCreatedMs: NOW }), NOW).caps.exactShare, true);
});

test('trustFor D1: unknown age / u12 fail closed (switch-off reason wins first)', () => {
  for (const band of ['u12']) {
    const r = T.trustFor(base({ band }), NOW);
    assert.equal(r.level, 0);
    assert.deepEqual(r.say, { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.AGE, waitS: 0 });
    assert.deepEqual(r.caps, BASE_CAPS);
    assert.equal(r.capsBits, 0);
    assert.equal(r.next, null);
    assert.equal(T.trustFor(base({ band, freeTextEnabled: false }), NOW).say.reason, P.CHAT_MODE_REASON.SWITCH_OFF);
  }
  for (const band of [null, undefined, 'lạ', '18', 18, ['18+'], '']) {
    const r = T.trustFor(base({ band }), NOW);
    assert.equal(r.level, 0, String(band));
    assert.equal(r.say.reason, P.CHAT_MODE_REASON.UNKNOWN_AGE, String(band));
    assert.equal(r.say.waitS, 0);
    assert.deepEqual(r.caps, BASE_CAPS, String(band));
    assert.equal(r.next, null);
  }
  // no object at all
  const r = T.trustFor(undefined, NOW);
  assert.equal(r.level, 0);
  assert.equal(r.say.reason, P.CHAT_MODE_REASON.SWITCH_OFF);
});

test('trustFor D1: the owner kill switch closes free text but keeps the computed level', () => {
  const r = T.trustFor(base({ freeTextEnabled: false }), NOW);
  assert.equal(r.level, 2);
  assert.equal(r.caps.freeSay, false);
  assert.equal(r.caps.freeBench, false);
  assert.equal(r.caps.freeDm, false);
  assert.equal(r.caps.readFree, true);       // reading other people's preset phrases is unaffected
  assert.deepEqual(r.say, { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.SWITCH_OFF, waitS: 0 });
  assert.equal(r.capsBits & P.TRUST_CAP_BIT.FREE_SAY, 0);
  assert.equal(r.capsBits & P.TRUST_CAP_BIT.FREE_BENCH, 0);
  assert.equal(r.capsBits & P.TRUST_CAP_BIT.FREE_DM, 0);
  for (const v of ['true', 1, 'yes', {}]) assert.equal(T.trustFor(base({ freeTextEnabled: v }), NOW).say.reason, P.CHAT_MODE_REASON.SWITCH_OFF, String(v));
});

test('trustFor D1: sanction decay — 10 days ago keeps level 1, 3 days ago drops to 0', () => {
  const r = T.trustFor(base({ lastSanctionMs: NOW - 10 * DAY }), NOW);
  assert.equal(r.level, 1);
  assert.deepEqual(r.say, { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.SANCTION, waitS: 4 * 86400 });
  assert.deepEqual(r.next, { level: 2, waitS: 4 * 86400, needPlayS: 0, needAgeS: 0, reason: P.CHAT_MODE_REASON.SANCTION });
  const r2 = T.trustFor(base({ lastSanctionMs: NOW - 3 * DAY }), NOW);
  assert.equal(r2.level, 0);
  assert.deepEqual(r2.say, { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.SANCTION, waitS: 11 * 86400 });
  assert.equal(r2.next.level, 1);
  assert.equal(r2.next.reason, P.CHAT_MODE_REASON.SANCTION);
  assert.equal(r2.next.waitS, 4 * 86400);
  assert.equal(r2.next.needAgeS, 0);
  assert.equal(r2.next.needPlayS, 0);
  // exactly on the 7-day edge the level-1 window is clean (but level 2's 14-day window is not)
  assert.equal(T.trustFor(base({ lastSanctionMs: NOW - 7 * DAY }), NOW).level, 1);
  assert.equal(T.trustFor(base({ lastSanctionMs: NOW - 14 * DAY }), NOW).level, 2);
});

test('trustFor D1: a sanction stamped now (or a broken date) is never read as clean', () => {
  const r = T.trustFor(base({ lastSanctionMs: NOW }), NOW);
  assert.equal(r.level, 0);
  assert.equal(r.say.reason, P.CHAT_MODE_REASON.SANCTION);
  assert.equal(r.say.waitS, 14 * 86400);
  assert.equal(r.next.waitS, 7 * 86400);
  for (const v of ['abc', {}, [], true, NaN]) {
    const x = T.trustFor(base({ lastSanctionMs: v }), NOW);
    assert.equal(x.level, 0, String(v));
    assert.equal(x.say.reason, P.CHAT_MODE_REASON.SANCTION, String(v));
  }
  assert.equal(T.trustFor(base({ lastSanctionMs: new Date(NOW - 10 * DAY) }), NOW).level, 1);
  assert.equal(T.trustFor(base({ lastSanctionMs: null }), NOW).level, 2);
  assert.equal(T.trustFor(base({ lastSanctionMs: '0' }), NOW).level, 2);
});

test('trustFor D1: confirmed reports block level 2 for 30 days', () => {
  const r = T.trustFor(base({ actionedReports: 1 }), NOW);
  assert.equal(r.level, 1);
  assert.deepEqual(r.say, { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.REPORTS, waitS: 0 });
  assert.deepEqual(r.next, { level: 2, waitS: 0, needPlayS: 0, needAgeS: 0, reason: P.CHAT_MODE_REASON.REPORTS });
  assert.equal(T.trustFor(base({ actionedReports: '1' }), NOW).level, 1);
  assert.equal(T.trustFor(base({ actionedReports: '0' }), NOW).level, 2);
  assert.equal(T.trustFor(base({ actionedReports: {} }), NOW).level, 1);   // unreadable → blocks
  assert.equal(T.trustFor(base({ actionedReports: null }), NOW).level, 2);
});

test('trustFor D1: the owner trust_cap holds the account and hides the next target', () => {
  const r = T.trustFor(base({ trustCap: 1 }), NOW);
  assert.equal(r.level, 1);
  assert.deepEqual(r.say, { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.OWNER_CAP, waitS: 0 });
  assert.equal(r.next, null);
  assert.equal(r.caps.teaInvite, true);
  assert.equal(r.caps.readFree, true);
  const r0 = T.trustFor(base({ trustCap: 0 }), NOW);
  assert.equal(r0.level, 0);
  assert.equal(r0.say.reason, P.CHAT_MODE_REASON.OWNER_CAP);
  assert.equal(r0.next, null);
  // cap 0 also hides the target when the account would otherwise still be level 0
  assert.equal(T.trustFor(base({ trustCap: 0, accountCreatedMs: NOW }), NOW).next, null);
  assert.equal(T.trustFor(base({ trustCap: '2' }), NOW).level, 2);
  for (const v of [7, -1, 1.5, 'x', null, undefined, {}, true]) {
    assert.equal(T.trustFor(base({ trustCap: v }), NOW).level, 2, String(v));
  }
});

test('trustFor D1: moderation backlog doubles level 2 only for accounts that never reached it', () => {
  const p = { accountCreatedMs: NOW - 3 * DAY, playSeconds: 7200 };
  const r = T.trustFor(base({ ...p, backlog: true }), NOW);
  assert.equal(r.level, 1);
  assert.deepEqual(r.say, { mode: P.CHAT_MODE.PRESET, reason: P.CHAT_MODE_REASON.BACKLOG, waitS: 0 });
  assert.deepEqual(r.next, { level: 2, waitS: 0, needPlayS: 7200, needAgeS: 3 * 86400, reason: P.CHAT_MODE_REASON.BACKLOG });
  // someone who already reached level 2 keeps it
  assert.equal(T.trustFor(base({ ...p, backlog: true, l2ReachedMs: NOW - 10 * DAY }), NOW).level, 2);
  // without backlog the same account is level 2
  assert.equal(T.trustFor(base(p), NOW).level, 2);
  // the doubled threshold applies to both age and play
  const half = T.trustFor(base({ accountCreatedMs: NOW - 7 * DAY, playSeconds: 14399, backlog: true }), NOW);
  assert.equal(half.level, 1);
  assert.equal(half.next.needAgeS, 0);
  assert.equal(half.next.needPlayS, 1);
});

test('trustFor D1: backlog doubles the FIRST free-text right (bench) only before it was ever granted', () => {
  const p = { accountCreatedMs: NOW - DAY, playSeconds: 3600 };   // level 1, bench right just reached
  assert.equal(T.trustFor(base(p), NOW).caps.freeBench, true);
  const r = T.trustFor(base({ ...p, backlog: true }), NOW);
  assert.equal(r.caps.freeBench, false);
  assert.equal(r.capsBits & P.TRUST_CAP_BIT.FREE_BENCH, 0);
  assert.equal(T.trustFor(base({ ...p, backlog: true, freeReachedMs: NOW - 1000 }), NOW).caps.freeBench, true);
  assert.equal(T.trustFor(base({ ...p, backlog: true, l2ReachedMs: NOW - 1000 }), NOW).caps.freeBench, true);
  // junk "reached" dates count as never reached (stricter factor)
  assert.equal(T.trustFor(base({ ...p, backlog: true, freeReachedMs: 'abc' }), NOW).caps.freeBench, false);
});

test('trustFor D1: trust_since restarts the clock; play time is clamped', () => {
  assert.equal(T.trustFor(base({ accountCreatedMs: NOW - 100 * DAY, trustSinceMs: NOW - 1000 }), NOW).level, 0);
  assert.equal(T.trustFor(base({ accountCreatedMs: NOW - 100 * DAY, trustSinceMs: null }), NOW).level, 2);
  assert.equal(T.trustFor(base({ accountCreatedMs: NOW - 100 * DAY, trustSinceMs: undefined }), NOW).level, 2);
  assert.equal(T.trustFor(base({ accountCreatedMs: NOW - 100 * DAY, trustSinceMs: 'abc' }), NOW).level, 0);
  assert.equal(T.trustFor(base({ accountCreatedMs: NOW - 30 * DAY, trustSinceMs: NOW - 100 * DAY }), NOW).level, 2);
  assert.equal(T.trustFor(base({ playSeconds: -50 }), NOW).level, 0);
  assert.equal(T.trustFor(base({ playSeconds: 'abc' }), NOW).level, 0);
  assert.equal(T.trustFor(base({ playSeconds: '10000' }), NOW).level, 2);
});

test('trustFor D1: cfg overrides, junk cfg falls back, TRUST_DEFAULTS never mutates', () => {
  const before = JSON.stringify(T.TRUST_DEFAULTS);
  const quick = T.trustFor({ band: '18+', accountCreatedMs: NOW, playSeconds: 0, freeTextEnabled: true }, NOW,
    { l1: { ageS: 0, playS: 0, cleanDays: 0 } });
  assert.equal(quick.level, 1);
  assert.equal(quick.next.level, 2);
  const junk = T.trustFor(base(), NOW, { l1: { ageS: 'x', playS: -1 }, l2: null, backlogFactor: -5 });
  assert.equal(junk.level, 2);
  assert.equal(JSON.stringify(T.TRUST_DEFAULTS), before);
});

test('trustFor D1: results are fresh objects and every duration is an integer ≥ 0', () => {
  const a = T.trustFor(base(), NOW);
  const b = T.trustFor(base(), NOW);
  assert.notEqual(a, b);
  assert.notEqual(a.caps, b.caps);
  assert.notEqual(a.say, b.say);
  const c = T.trustFor(base({ accountCreatedMs: NOW }), NOW);
  const d = T.trustFor(base({ accountCreatedMs: NOW }), NOW);
  assert.notEqual(c.next, d.next);
  const cases = [
    base(), base({ accountCreatedMs: NOW }), base({ accountCreatedMs: NOW - DAY, playSeconds: 3600 }),
    base({ lastSanctionMs: NOW - 10 * DAY }), base({ lastSanctionMs: NOW - 3 * DAY }), base({ actionedReports: 1 }),
    base({ trustCap: 1 }), base({ accountCreatedMs: NOW - 3 * DAY, playSeconds: 7200, backlog: true }),
    base({ band: '14-15' }), base({ band: null }), base({ freeTextEnabled: false }),
  ];
  for (const p of cases) {
    const r = T.trustFor(p, NOW);
    assert.ok(Number.isInteger(r.level) && r.level >= 0 && r.level <= 2);
    assert.ok(Number.isInteger(r.capsBits) && r.capsBits >= 0 && r.capsBits <= 255);
    assert.ok(Number.isInteger(r.say.waitS) && r.say.waitS >= 0);
    if (r.next) {
      assert.ok(Number.isInteger(r.next.level));
      for (const k of ['waitS', 'needPlayS', 'needAgeS']) assert.ok(Number.isInteger(r.next[k]) && r.next[k] >= 0, k);
      assert.ok(Number.isInteger(r.next.reason));
    }
  }
});

test('trust D1: trustFor agrees with safety.js on the SAY decision for 16+/18+ accounts', () => {
  // chatModeFor remains the Đợt 0 gate; on the ordinary inputs they answer the same switch/age/play questions.
  for (const p of [base(), base({ playSeconds: 100 }), base({ accountCreatedMs: NOW - 1000 }), base({ freeTextEnabled: false })]) {
    const t = T.trustFor(p, NOW);
    assert.equal(t.caps.freeSay, t.say.mode === P.CHAT_MODE.FREE, JSON.stringify(p.playSeconds));
    const s = S.chatModeFor({ band: p.band, accountCreatedMs: p.accountCreatedMs, playSeconds: p.playSeconds,
      lastSanctionMs: p.lastSanctionMs, freeTextEnabled: p.freeTextEnabled }, NOW);
    assert.equal(t.say.mode, s.mode);
    if (s.reason === P.CHAT_MODE_REASON.NONE || s.reason === P.CHAT_MODE_REASON.SWITCH_OFF) assert.equal(t.say.reason, s.reason);
  }
});

// ------------------------------------------------------------------------------------------------------------------
// textfilter.js — the hand-over code detector (§2 D1-1).
// ------------------------------------------------------------------------------------------------------------------
const CODE_BLOCK = [
  'nhập mã 7K2M-9QXA nhé',
  '7k2m 9qxa',
  '7K2M9QXA',
  'ma ket ban: 7K2M.9QXA',
  'code 4L0O-8ZZ3',          // l/o typed for 1/0
  'AB12-CD34 kết bạn đi',
  'mã hẹn AB12CD34EF',
  'meet=ab12cd34ef',
  'vào link #meet=AB12CD34EF',
  'nhập mã 7K2M 9QXA nhé',
  '4L0O8ZZ3',
  'mã kết bạn là 9QXA-7K2M đó',
];
const CODE_PASS = [
  'HAIPHONG',
  'đi chơi không',
  'hẹn 7 giờ 30 nhé',
  'ABCD EFGH',
  'mình thích phố Lạch Tray',
  'ngày 15/10/2026 khai trương',
  'năm 2026 khai trương nhé',
  'bạn Minh2005 đến chưa',
  '#khu=tam-bac',
  'mình đợi ở khu Tam Bạc nhé',
  'Lan Anh 99',
  'mã khu là Tam Bạc nhé',
  'phong 1203 thoáng quá',
  'trận đấu lúc 19:30 ngày 20/10',
];

test('filter D1: friend codes and meet links are blocked with reason "code"', () => {
  for (const s of CODE_BLOCK) {
    const r = analyzeChat(s);
    assert.equal(r.action, 'block', s);
    assert.ok(r.reasons.includes('code'), `${s} → ${r.reasons}`);
    assert.equal(r.ok, false);
    const f = filterChat(s);
    assert.equal(f.action, 'block');
    assert.ok(f.reasons.includes('code'));
  }
});

test('filter D1: ordinary words, hours and years still pass (no false positives)', () => {
  for (const s of CODE_PASS) {
    const r = analyzeChat(s);
    assert.equal(r.action, 'pass', `${s} → ${r.action} ${r.reasons} ${JSON.stringify(r.hits)}`);
    assert.ok(!r.reasons.includes('code'), s);
  }
  for (const p of QUICK_PHRASES) {
    const r = analyzeChat(p.vi);
    assert.equal(r.action, 'pass', `phrase ${p.id}: ${p.vi} → ${r.action} ${r.reasons}`);
    assert.ok(!r.reasons.includes('code'));
  }
});

test('filter D1: every chat_ok.txt line keeps passing without a "code" hit', () => {
  const { ok } = readCorpus();
  const fails = [];
  for (const s of ok) {
    const r = analyzeChat(s);
    if (r.reasons.includes('code')) fails.push(s);
  }
  assert.deepEqual(fails, [], `lines newly blocked as codes: ${JSON.stringify(fails)}`);
  // and the corpus lines added for this WP specifically do pass
  for (const s of ['HAIPHONG', 'đi chơi không', 'hẹn 7 giờ 30 nhé', 'ABCD EFGH', 'vào khu #khu=tam-bac nhé']) {
    assert.ok(ok.includes(s), `chat_ok.txt must contain ${s}`);
    assert.equal(analyzeChat(s).action, 'pass', s);
  }
  // every blocked line added for this WP is read back with its expected action
  const { bad } = readCorpus();
  for (const s of CODE_BLOCK) {
    const row = bad.find((b) => b.text === s);
    assert.ok(row, `chat_bad.txt must contain ${s}`);
    assert.equal(row.expect, 'block');
    assert.equal(analyzeChat(row.text).action, 'block', s);
  }
});

test('filter D1: nicknames — a code is personal, ordinary names still pass', () => {
  assert.deepEqual(checkNickname('7K2M9QXA'), { ok: false, reason: 'personal' });
  assert.deepEqual(checkNickname('7K2M-9QXA'), { ok: false, reason: 'personal' });
  assert.deepEqual(checkNickname('7K2M_9QXA'), { ok: false, reason: 'personal' });
  // a meet link also carries '#' / '=' which the nickname alphabet already refuses as 'chars'
  assert.equal(checkNickname('#meet=AB12CD34EF').ok, false);
  assert.equal(checkNickname('meet=AB12CD34EF').ok, false);
  for (const n of ['Minh2005', 'Lan Anh 99', 'Tùng Hải Phòng', 'Hai_Phong_99', 'Đức Anh']) {
    assert.deepEqual(checkNickname(n), { ok: true, reason: null }, n);
  }
});

test('integrated quest, ride and appearance wire allocations are disjoint including hidden properties', () => {
 for(const table of [P.ACTION,P.EVENT,P.CAPS]) {
  const entries=Object.getOwnPropertyNames(table).map(key=>[key,table[key]]);
  assert.equal(new Set(entries.map(([,value])=>value)).size,entries.length,JSON.stringify(entries));
 }
});
