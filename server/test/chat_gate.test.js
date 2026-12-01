// D0-5 — Cổng chat tạm thời (DOT0_SPEC §0.1, §2.2, §2.4, §2.7).
// The SERVER decides who may type free text: the band, accounts.created_at, play_seconds and the newest un-revoked
// mute/shadow/ban come from the DB, never from the client. EVENT CHAT_MODE [mode, reason, waitMin] goes out once after
// READY / RESUMED and again on every real change (each chat line + a periodic re-check). A 'preset' session may only
// send the 44 quick phrases (CHAT_CODE.PRESET_ONLY = 9); a line blocked only for personal details is PERSONAL_INFO (10).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, guest, post, connectPlayer, Client, sleep } from './core_util.mjs';
import { createChat } from '../src/chat/index.js';
import { testConfig } from './helpers/client.mjs';
import { S2C, SYS, EVENT, CHAT_CODE, CHAT_MODE, CHAT_MODE_REASON, SANCTION_KIND, CHANNEL } from '../../js/shared/protocol.js';
import { SPAWNS } from '../../js/shared/spawns.js';

const OPERA = SPAWNS[0];
const REAL = { CHAT_FREE_MIN_PLAY_S: '3600', CHAT_FREE_MIN_ACCOUNT_AGE_H: '24' };
const modeEvent = (c, ms = 5000) => c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.CHAT_MODE, ms);
const rejected = (c, ms = 5000) => c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.CHAT_REJECTED, ms);
const chatMsg = (c, ms = 5000) => c.op(S2C.CHAT, ms);
async function placed(s, nick, x = OPERA.x, z = OPERA.z, extra = {}) {
  const g = await guest(s, nick, extra);
  await s.app.db.query('UPDATE characters SET pos_x = $1, pos_z = $2, yaw = 0 WHERE account_id = $3', [x, z, g.account.id]);
  return g;
}
// an adult with a 3-day-old account and 2 h of play: the chat gate lets it type free text
async function established(s, nick, x, z) {
  const g = await placed(s, nick, x, z);
  await s.app.db.query(`UPDATE accounts SET created_at = now() - interval '3 days', play_seconds = 7200 WHERE id = $1`, [g.account.id]);
  return g;
}

test('EVENT CHAT_MODE right after READY: new adult waits, established adult is free, age / unknown band / kill switch', async () => {
  const s = await bootCore(REAL);
  try {
    // a brand-new adult: NEW_ACCOUNT with a wait (24 h or 60 min of play, whichever is longer) → minutes > 0
    const a = await connectPlayer(s, 'Moi');
    const ea = await modeEvent(a.c);
    assert.deepEqual(ea.args.slice(0, 2), [CHAT_MODE.PRESET, CHAT_MODE_REASON.NEW_ACCOUNT]);
    assert.equal(ea.args.length, 3);
    assert.ok(ea.args[2] > 0, 'waitMin > 0 for a new account: ' + JSON.stringify(ea.args));

    // 3-day-old account with 2 h of play → free text (NONE)
    const free = await connectPlayer(s, 'LauNam', { auth: await established(s, 'LauNam') });
    assert.deepEqual((await modeEvent(free.c)).args, [CHAT_MODE.FREE, CHAT_MODE_REASON.NONE, 0]);

    // 14-15 may never type free text, whatever its age/play time → AGE
    const teen = await connectPlayer(s, 'ThieuNien', { auth: await placed(s, 'ThieuNien', OPERA.x + 10, OPERA.z, { ageBand: '14-15' }) });
    assert.deepEqual((await modeEvent(teen.c)).args, [CHAT_MODE.PRESET, CHAT_MODE_REASON.AGE, 0]);

    // a legacy account that never declared a band (age_band NULL) → UNKNOWN_AGE (treated as a young minor)
    const legacy = await placed(s, 'NguoiCu', OPERA.x + 20, OPERA.z);
    await s.app.db.query('UPDATE accounts SET age_band = NULL WHERE id = $1', [legacy.account.id]);
    const old = await connectPlayer(s, 'NguoiCu', { auth: legacy });
    assert.deepEqual((await modeEvent(old.c)).args, [CHAT_MODE.PRESET, CHAT_MODE_REASON.UNKNOWN_AGE, 0]);
  } finally { await s.app.stop(); }

  // owner kill switch: even an established adult is preset-only
  const k = await bootCore({ ...REAL, CHAT_FREE_TEXT: 'false' });
  try {
    const adult = await connectPlayer(k, 'NguoiLon', { auth: await established(k, 'NguoiLon') });
    assert.deepEqual((await modeEvent(adult.c)).args, [CHAT_MODE.PRESET, CHAT_MODE_REASON.SWITCH_OFF, 0]);
  } finally { await k.app.stop(); }
});

test('preset account: free text rejected (9), quick phrase delivered, self-harm line still supported + reported', async () => {
  const s = await bootCore(REAL);
  try {
    // A is a brand-new adult (preset: NEW_ACCOUNT); B is established and only listens, within SAY range (40 m)
    const A = await connectPlayer(s, 'NguoiMoi', { auth: await placed(s, 'NguoiMoi', OPERA.x, OPERA.z) });
    const B = await connectPlayer(s, 'Ban', { auth: await established(s, 'Ban', OPERA.x + 3, OPERA.z) });
    // past the 10-minute slow mode, so the lines below are judged by the gate, not by the rate limit
    s.app.get('sessions').get(A.account.id).playSeconds = 3600;

    A.c.chat('Mình thích ăn bánh đa cua lắm');
    const rej = await rejected(A.c);
    assert.deepEqual(rej.args, [CHAT_CODE.PRESET_ONLY, 0]);
    assert.equal(CHAT_CODE.PRESET_ONLY, 9);
    await sleep(200);
    assert.equal(B.c.drain(S2C.CHAT).length, 0, 'a preset-only line is delivered to nobody');

    // one of the 44 quick phrases goes through every old gate and is delivered
    A.c.chat('Xin chào!');
    const seen = await chatMsg(B.c);
    assert.equal(seen.text, 'Xin chào!');
    assert.ok(seen.msgRef > 0);

    // a free-text line with self-harm words: support line FIRST, then PRESET_ONLY, and the owner's filter report
    A.c.chat('dạo này mình hay nghĩ tới chuyện tự tử');
    const sup = await A.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.SUPPORT_LINE);
    const rej2 = await A.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.CHAT_REJECTED && m.args[0] === CHAT_CODE.PRESET_ONLY);
    assert.ok(A.c.all.indexOf(sup) >= 0 && A.c.all.indexOf(rej2) > A.c.all.indexOf(sup), 'SUPPORT_LINE comes before CHAT_REJECTED');
    await sleep(300);
    const rep = await s.app.db.one('SELECT source, chat_ref FROM reports WHERE target_id = $1', [A.account.id]);
    assert.ok(rep && rep.source === 'filter', JSON.stringify(rep));
  } finally { await s.app.stop(); }
});

test('re-evaluated while playing: preset → free once CHAT_FREE_MIN_PLAY_S is crossed (chat line + CHAT_MODE event)', async () => {
  const s = await bootCore({ ...REAL, CHAT_FREE_MIN_PLAY_S: '2', CHAT_FREE_MIN_ACCOUNT_AGE_H: '0' });
  try {
    const A = await connectPlayer(s, 'DangChoi');
    const first = await modeEvent(A.c);
    assert.deepEqual(first.args, [CHAT_MODE.PRESET, CHAT_MODE_REASON.PLAY_TIME, 1]);

    A.c.chat('Chào cả nhà');                       // not one of the 44 exact phrases
    assert.deepEqual((await rejected(A.c)).args, [CHAT_CODE.PRESET_ONLY, 0]);

    await sleep(3000);                              // sessions.sweep() adds ~1 s of play per second
    A.c.chat('Chào cả nhà');
    const ev = await A.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.CHAT_MODE && m.args[0] === CHAT_MODE.FREE);
    assert.deepEqual(ev.args, [CHAT_MODE.FREE, CHAT_MODE_REASON.NONE, 0]);
    const own = await chatMsg(A.c);                 // the sender is inside its own SAY radius
    assert.equal(own.text, 'Chào cả nhà');
    assert.ok(A.c.all.indexOf(ev) < A.c.all.indexOf(own), 'CHAT_MODE is sent before the chat reply');
  } finally { await s.app.stop(); }
});

test('a mute mid-session switches to PRESET/SANCTION at once (mute wins); revocation re-reads the live sanctions', async () => {
  // real thresholds: the established adult is FREE, the brand-new adult is PRESET/NEW_ACCOUNT
  const s = await bootCore(REAL);
  try {
    const A = await connectPlayer(s, 'BiKhoa', { auth: await established(s, 'BiKhoa') });
    assert.deepEqual((await modeEvent(A.c)).args, [CHAT_MODE.FREE, CHAT_MODE_REASON.NONE, 0]);
    const chat = s.app.get('chat');
    const sanc = await chat.sanction({ accountId: A.account.id, kind: 'mute', ms: 60_000 });
    // EVENT SANCTION first, then the chat-mode change (a mute is a sanction, §2.2 step 4)
    const san = await A.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.SANCTION);
    assert.equal(san.args[0], SANCTION_KIND.MUTE);
    const toPreset = await A.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.CHAT_MODE && m.args[0] === CHAT_MODE.PRESET);
    assert.equal(toPreset.args[1], CHAT_MODE_REASON.SANCTION);
    assert.ok(toPreset.args[2] > 0, 'waitMin counts the rest of the clean window: ' + JSON.stringify(toPreset.args));
    // the mute gate is evaluated before the preset gate: even a quick phrase is MUTED (6)
    A.c.chat('Xin chào!');
    assert.equal((await rejected(A.c)).args[0], CHAT_CODE.MUTED);
    assert.equal(CHAT_CODE.MUTED, 6);

    // revoking the only (un-revoked) sanction clears the clean window: an otherwise eligible adult is free again
    await chat.revokeSanction(sanc.id);
    const backFree = await A.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.CHAT_MODE && m.args[0] === CHAT_MODE.FREE);
    assert.deepEqual(backFree.args, [CHAT_MODE.FREE, CHAT_MODE_REASON.NONE, 0]);
    A.c.chat('Xin chào!');
    assert.equal((await chatMsg(A.c)).text, 'Xin chào!');

    // for a brand-new account the revocation changes nothing about typing: still PRESET_ONLY (NEW_ACCOUNT again)
    const N = await connectPlayer(s, 'MoiKhoa', { auth: await placed(s, 'MoiKhoa', OPERA.x + 10, OPERA.z) });
    assert.equal((await modeEvent(N.c)).args[1], CHAT_MODE_REASON.NEW_ACCOUNT);
    const s2 = await chat.sanction({ accountId: N.account.id, kind: 'mute', ms: 60_000 });
    await N.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.CHAT_MODE && m.args[1] === CHAT_MODE_REASON.SANCTION);
    await chat.revokeSanction(s2.id);
    await N.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.CHAT_MODE && m.args[1] === CHAT_MODE_REASON.NEW_ACCOUNT);
    N.c.chat('mình muốn nói chuyện riêng');
    assert.deepEqual((await rejected(N.c)).args, [CHAT_CODE.PRESET_ONLY, 0]);
  } finally { await s.app.stop(); }
});

test('blocked-line codes: personal details → PERSONAL_INFO (10), a swear word → BLOCKED (5)', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'NoiNhieu', { auth: await established(s, 'NoiNhieu') });
    assert.equal((await modeEvent(A.c)).args[0], CHAT_MODE.FREE);
    const codeOf = async (text) => {
      A.c.chat(text);
      return (await rejected(A.c)).args[0];
    };
    // burst 3, then 1 line / 2 s — space the fourth line so the rate gate does not answer instead
    assert.equal(await codeOf('nhà mình ở số 12 Lạch Tray'), CHAT_CODE.PERSONAL_INFO, 'address');
    assert.equal(await codeOf('0912345678'), CHAT_CODE.PERSONAL_INFO, 'phone number');
    assert.equal(await codeOf('mình học trường THCS Ngô Quyền'), CHAT_CODE.PERSONAL_INFO, 'school');
    await sleep(2200);
    assert.equal(await codeOf('đmm mày'), CHAT_CODE.BLOCKED, 'a swear word is a coarser category');
    assert.equal(CHAT_CODE.PERSONAL_INFO, 10); assert.equal(CHAT_CODE.BLOCKED, 5);
  } finally { await s.app.stop(); }
});

test('config: CHAT_FREE_* defaults, the hours→seconds conversion and the bounds', () => {
  const cfg = testConfig({});
  assert.equal(cfg.safety.chatFreeText, true);
  assert.equal(cfg.safety.chatFreeMinPlayS, 3600);
  assert.equal(cfg.safety.chatFreeMinAccountAgeS, 24 * 3600);
  assert.equal(cfg.safety.chatFreeCleanDays, 7);
  assert.equal(testConfig({ CHAT_FREE_TEXT: 'false' }).safety.chatFreeText, false);
  assert.equal(testConfig({ CHAT_FREE_MIN_ACCOUNT_AGE_H: '2' }).safety.chatFreeMinAccountAgeS, 7200);
  assert.equal(testConfig({ CHAT_FREE_MIN_PLAY_S: '3600' }).safety.chatFreeMinPlayS, 3600);
  assert.throws(() => testConfig({ CHAT_FREE_CLEAN_DAYS: '91' }), /CHAT_FREE_CLEAN_DAYS/);
  assert.throws(() => testConfig({ CHAT_FREE_MIN_ACCOUNT_AGE_H: '721' }), /CHAT_FREE_MIN_ACCOUNT_AGE_H/);
  assert.throws(() => testConfig({ CHAT_FREE_MIN_PLAY_S: '-1' }), /CHAT_FREE_MIN_PLAY_S/);
  assert.throws(() => testConfig({ CHAT_FREE_TEXT: 'maybe' }), /CHAT_FREE_TEXT/);
});

// Added by Opus at merge time (ported from the other candidate, c1): the bare-session contract of chat.handle, a band
// lowered on a LIVE session, and the CHAT_MODE event after SYSTEM RESUMED.
test('chat.handle: a session WITHOUT chatMode keeps the old behaviour; "preset" lets only the quick phrases through', async () => {
  const chat = createChat({ db: null, log: null, alerts: null, metrics: null, bus: null, now: () => Date.now() });
  const bare = { accountId: '00000000-0000-4000-8000-000000000002', displayName: 'Cu', playSeconds: 4000 };
  assert.equal((await chat.handle(bare, CHANNEL.SAY, 'chào mọi người')).ok, true, 'no chatMode field → no gate');
  const preset = { ...bare, chatMode: 'preset' };
  const r = await chat.handle(preset, CHANNEL.SAY, 'chào mọi người');
  assert.equal(r.ok, false); assert.equal(r.code, CHAT_CODE.PRESET_ONLY); assert.equal(r.reason, 'preset_only');
  // NFC + whitespace cleanup (presetId), then the normal gates
  assert.equal((await chat.handle(preset, CHANNEL.SAY, '  Xin   chào!  ')).ok, true);
  const sh = await chat.handle(preset, CHANNEL.SAY, 'mình muốn tự tử');
  assert.equal(sh.ok, false); assert.equal(sh.code, CHAT_CODE.PRESET_ONLY); assert.equal(sh.support, true);
});

test('a band lowered on a LIVE session closes the gate at once (EVENT CHAT_MODE AGE)', async () => {
  const s = await bootCore();
  try {
    const { c, tokens } = await connectPlayer(s, 'HaNhom');
    assert.deepEqual((await modeEvent(c)).args, [CHAT_MODE.FREE, CHAT_MODE_REASON.NONE, 0]);
    const r = await post(s, '/v1/account/age', { accessToken: tokens.accessToken, ageBand: '14-15' });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual((await modeEvent(c)).args, [CHAT_MODE.PRESET, CHAT_MODE_REASON.AGE, 0]);
    c.chat('chào mọi người');
    assert.equal((await rejected(c)).args[0], CHAT_CODE.PRESET_ONLY);
  } finally { await s.app.stop(); }
});

test('RESUME: one fresh EVENT CHAT_MODE after SYSTEM RESUMED', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'QuayLai');
    await modeEvent(A.c);
    await A.c.terminate();
    await sleep(100);
    const R = await Client.open(s.ws + '/play');
    R.hello('', A.welcome.resumeToken);
    await R.op(S2C.WELCOME);
    assert.equal((await R.op(S2C.SYSTEM)).code, SYS.RESUMED);
    assert.deepEqual((await modeEvent(R)).args, [CHAT_MODE.FREE, CHAT_MODE_REASON.NONE, 0]);
    await R.close();
  } finally { await s.app.stop(); }
});
