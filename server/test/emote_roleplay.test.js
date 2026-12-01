// D1-8 — cử chỉ + nhập vai phía máy chủ (DOT1_SPEC §2.8 "Cử chỉ", "Nhập vai"; WP D1-8).
// Kiểm: phát cử chỉ 40 m (có người gửi, tôn trọng chặn, shadow chỉ mình thấy, mute không chặn), cổng 1,5 s, kiểm mode,
// dừng cử chỉ lặp (đi > 0,5 m / đứng sát người lạ > 10 s), vòng nhớ 10 phút cho báo cáo, OUTFIT/PROP + EVENT LOOK
// (không cần CAPS, không bị chặn che) và việc ghi characters.rp_* (gộp ≤ 1 lần/5 s + lúc kết thúc phiên).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, guest, connectPlayer, sleep, clk } from './core_util.mjs';
import { S2C, EVENT, ACTION, ACTION_RESULT, REPORT_CODE, REPORT_REASON } from '../../js/shared/protocol.js';
import { MODE, AOI } from '../../js/shared/constants.js';
import { packState } from '../../js/shared/quant.js';
import { SPAWNS } from '../../js/shared/spawns.js';
import { loadPlayer } from '../src/game/persist.js';

const OPERA = SPAWNS[0];
const FAR = SPAWNS[1];               // ~775 m from the opera square: outside every Đợt 1 radius

async function placed(s, nick, x, z, extra = {}) {
  const g = await guest(s, nick, extra);
  await s.app.db.query('UPDATE characters SET pos_x = $1, pos_z = $2, yaw = 0 WHERE account_id = $3', [x, z, g.account.id]);
  return g;
}
const sess = (s, g) => s.app.get('sessions').get(g.account.id);
const evPred = (type) => (m) => m.op === S2C.EVENT && m.type === type;
const emoteEv = (c, id, ms = 5000) => c.wait((m) => evPred(EVENT.EMOTE)(m) && (id === undefined || m.args[1] === id), ms);

// send one ACTION and wait for its own ACTION_RESULT (reqId), so unrelated events never satisfy the wait
async function act(c, reqId, type, target = 0, arg = 0) {
  c.action(reqId, type, target, arg);
  const r = await c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.ACTION_RESULT && m.args[0] === reqId, 5000);
  return r.args[1];
}

async function live(s, ...clients) {
  for (const c of clients) await c.c.op(S2C.SNAPSHOT, 5000);
}

test('EMOTE: phát 40 m gồm người gửi, chặn/shadow/mute, id + mode + cổng 1,5 s', async () => {
  const s = await bootCore();
  try {
    const ga = await placed(s, 'EmA', OPERA.x, OPERA.z);
    const gb = await placed(s, 'EmB', OPERA.x + 5, OPERA.z);
    const gd = await placed(s, 'EmD', OPERA.x + 8, OPERA.z);
    const gc = await placed(s, 'EmC', FAR.x, FAR.z);
    const A = await connectPlayer(s, 'EmA', { auth: ga });
    const B = await connectPlayer(s, 'EmB', { auth: gb });
    const D = await connectPlayer(s, 'EmD', { auth: gd });
    const C = await connectPlayer(s, 'EmC', { auth: gc });
    await live(s, A, B, D, C);
    assert.equal(sess(s, ga).state, 'active');

    // 1) a plain wave reaches the sender, everyone within 40 m, and nobody far away
    assert.equal(await act(A.c, 1, ACTION.EMOTE, 0, 1), ACTION_RESULT.OK);
    assert.deepEqual((await emoteEv(A.c, 1)).args, [A.welcome.netId, 1]);
    assert.deepEqual((await emoteEv(B.c, 1)).args, [A.welcome.netId, 1]);
    assert.deepEqual((await emoteEv(D.c, 1)).args, [A.welcome.netId, 1]);
    await sleep(200);
    assert.equal(C.c.drain(S2C.EVENT).filter(evPred(EVENT.EMOTE)).length, 0, 'xa hơn 40 m không nhận');

    // 2) EMOTE 0 = dừng: luôn OK, không bị cổng 1,5 s chặn, phát [netId, 0] cho người trong bán kính
    assert.equal(await act(A.c, 2, ACTION.EMOTE, 0, 0), ACTION_RESULT.OK);
    assert.deepEqual((await emoteEv(A.c, 0)).args, [A.welcome.netId, 0]);
    assert.deepEqual((await emoteEv(B.c, 0)).args, [A.welcome.netId, 0]);

    // 3) id ngoài 0..24 → INVALID; hai cử chỉ liền nhau: cái thứ hai trong 1,5 s → RATE (không cập nhật mốc)
    assert.equal(await act(A.c, 3, ACTION.EMOTE, 0, 25), ACTION_RESULT.INVALID);
    await sleep(1600);
    assert.equal(await act(A.c, 4, ACTION.EMOTE, 0, 1), ACTION_RESULT.OK);
    assert.equal(await act(A.c, 41, ACTION.EMOTE, 0, 3), ACTION_RESULT.RATE);

    // 4) mode: ngồi xuống thì cử chỉ 2 (chỉ đi bộ) là INVALID, cử chỉ 1 (có SIT) vẫn được
    const t0 = clk();
    A.c.state({ clientMs: t0, x: OPERA.x, z: OPERA.z, y: 2, yaw: 0, state: packState(MODE.SIT, 0) });
    await sleep(200);
    assert.equal(sess(s, ga).entity.mode, MODE.SIT, 'STATE ngồi được chấp nhận');
    assert.equal(await act(A.c, 5, ACTION.EMOTE, 0, 2), ACTION_RESULT.INVALID);
    await sleep(1600);                                            // cử chỉ 1 được chấp nhận gần nhất đã > 1,5 s
    assert.equal(await act(A.c, 6, ACTION.EMOTE, 0, 1), ACTION_RESULT.OK);

    // 5) B chặn A → B không nhận cử chỉ của A nữa, người khác vẫn nhận
    B.c.action(20, ACTION.BLOCK_PLAYER, A.welcome.netId);
    await sleep(200);
    B.c.drain(S2C.EVENT);
    D.c.drain(S2C.EVENT);
    await sleep(1600);
    assert.equal(await act(A.c, 7, ACTION.EMOTE, 0, 4), ACTION_RESULT.OK);
    assert.deepEqual((await emoteEv(A.c, 4)).args, [A.welcome.netId, 4]);
    assert.deepEqual((await emoteEv(D.c, 4)).args, [A.welcome.netId, 4]);
    await sleep(250);
    assert.equal(B.c.drain(S2C.EVENT).filter(evPred(EVENT.EMOTE)).length, 0, 'người đã chặn không nhận');

    // 6) mute KHÔNG chặn cử chỉ; shadow chỉ người gửi thấy
    const chat = s.app.get('chat');
    await chat.sanction({ accountId: ga.account.id, kind: 'mute', ms: 60_000 });
    await sleep(1600);
    D.c.drain(S2C.EVENT);
    assert.equal(await act(A.c, 8, ACTION.EMOTE, 0, 7), ACTION_RESULT.OK);
    assert.deepEqual((await emoteEv(D.c, 7)).args, [A.welcome.netId, 7], 'bị mute vẫn phát cử chỉ');
    await chat.sanction({ accountId: ga.account.id, kind: 'shadow', ms: 60_000 });
    await sleep(1600);
    D.c.drain(S2C.EVENT);
    assert.equal(await act(A.c, 9, ACTION.EMOTE, 0, 8), ACTION_RESULT.OK);
    assert.deepEqual((await emoteEv(A.c, 8)).args, [A.welcome.netId, 8], 'shadow vẫn thấy cử chỉ của mình');
    await sleep(250);
    assert.equal(D.c.drain(S2C.EVENT).filter(evPred(EVENT.EMOTE)).length, 0, 'shadow không phát cho người khác');
  } finally { await s.app.stop(); }
});

test('cử chỉ lặp: dừng khi đi > 0,5 m; tự dừng khi đứng ≤ 1 m người lạ > 10 s (bạn thì không)', async () => {
  const s = await bootCore();
  try {
    const ga = await placed(s, 'LoopA', OPERA.x, OPERA.z);
    const gb = await placed(s, 'LoopB', OPERA.x + 0.6, OPERA.z);   // 0,6 m: người lạ đứng sát
    const A = await connectPlayer(s, 'LoopA', { auth: ga });
    const B = await connectPlayer(s, 'LoopB', { auth: gb });
    await live(s, A, B);

    // --- 1) đi > 0,5 m thì dừng và phát [netId, 0]
    assert.equal(await act(A.c, 1, ACTION.EMOTE, 0, 6), ACTION_RESULT.OK);   // nhún nhảy (loop, WALK)
    A.c.drain(S2C.EVENT);
    const t0 = clk();
    A.c.state({ clientMs: t0, x: OPERA.x + 1, z: OPERA.z, y: 2, yaw: 0, state: packState(MODE.WALK, 0) });
    const stop = await A.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.EMOTE && m.args[1] === 0, 5000);
    assert.deepEqual(stop.args, [A.welcome.netId, 0]);
    await sleep(100);

    // --- 2) đứng yên cạnh người lạ: > 10 s liên tục → máy chủ tự dừng
    // (đổi đồng hồ của máy chủ để không phải chờ 10 s thật; khôi phục ngay sau đó)
    await sleep(1600);                                                       // qua cổng 1,5 s
    assert.equal(await act(A.c, 2, ACTION.EMOTE, 0, 6), ACTION_RESULT.OK);
    A.c.drain(S2C.EVENT);
    const realNow = s.app.nowMs;
    const base = realNow();
    let fake = base;
    s.app.nowMs = () => fake;
    try {
      const social = s.app.get('social');
      // bạn bè: chưa có dịch vụ friends → người bên cạnh là NGƯỜI LẠ (đóng an toàn)
      social.state(sess(s, ga));
      fake = base + 6000; social.state(sess(s, ga));
      assert.equal(A.c.drain(S2C.EVENT).filter((m) => m.type === EVENT.EMOTE && m.args[1] === 0).length, 0,
        'chưa đủ 10 s thì chưa dừng');
      fake = base + 11_000; social.state(sess(s, ga));
      const stopped = await A.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.EMOTE && m.args[1] === 0, 2000);
      assert.deepEqual(stopped.args, [A.welcome.netId, 0], 'đứng sát người lạ > 10 s → tự dừng');
    } finally { s.app.nowMs = realNow; }

    // --- 3) cùng khoảng cách nhưng là BẠN → không tự dừng (friends.fnoOf > 0)
    let friends = true;
    s.app.replace('friends', { fnoOf: () => (friends ? 7 : 0) });
    await sleep(1600);                                            // qua cổng 1,5 s của cử chỉ trước
    assert.equal(await act(A.c, 3, ACTION.EMOTE, 0, 6), ACTION_RESULT.OK);
    A.c.drain(S2C.EVENT);
    s.app.nowMs = () => base + 30_000;
    try {
      const social = s.app.get('social');
      social.state(sess(s, ga));
      s.app.nowMs = () => base + 41_000;
      social.state(sess(s, ga));
      await sleep(150);
      assert.equal(A.c.drain(S2C.EVENT).filter((m) => m.type === EVENT.EMOTE && m.args[1] === 0).length, 0, 'bạn bè không kích hoạt luật');
      // hết là bạn → luật áp lại từ mốc mới
      friends = false;
      s.app.nowMs = () => base + 60_000; social.state(sess(s, ga));
      s.app.nowMs = () => base + 71_000; social.state(sess(s, ga));
      const stopped = await A.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.EMOTE && m.args[1] === 0, 2000);
      assert.deepEqual(stopped.args, [A.welcome.netId, 0]);
    } finally { s.app.nowMs = realNow; }
  } finally { await s.app.stop(); }
});

test('emote.play (D1-9): phát như cử chỉ được chấp nhận, KHÔNG cổng 1,5 s và KHÔNG xét mode', async () => {
  const s = await bootCore();
  try {
    const ga = await placed(s, 'PlayA', OPERA.x, OPERA.z);
    const gb = await placed(s, 'PlayB', OPERA.x + 5, OPERA.z);
    const A = await connectPlayer(s, 'PlayA', { auth: ga });
    const B = await connectPlayer(s, 'PlayB', { auth: gb });
    await live(s, A, B);
    const svc = s.app.get('emote');
    const sA = sess(s, ga);
    sA.entity.mode = MODE.SIT;                       // play() must not check the mode table
    assert.equal(svc.play(sA, 2), true);             // cúi chào: chỉ hợp lệ ở WALK
    assert.deepEqual((await emoteEv(B.c, 2)).args, [A.welcome.netId, 2]);
    assert.equal(svc.play(sA, 3), true);             // ngay sau đó: không có cổng 1,5 s
    assert.deepEqual((await emoteEv(B.c, 3)).args, [A.welcome.netId, 3]);
    assert.equal(svc.play(sA, 99), false);
    assert.equal(svc.play(sA, 0), false);
    // bằng chứng: play() cũng vào vòng nhớ như một cử chỉ được chấp nhận
    const trail = svc.recentFor(ga.account.id, gb.account.id, s.app.nowMs() - 60_000);
    assert.deepEqual(trail.map((x) => x.emoteId).filter((x) => x !== undefined), [2, 3]);
  } finally { await s.app.stop(); }
});

test('vòng nhớ 10 phút: recentFor trả {at, emoteId?, d} (không toạ độ) + báo cáo đính cử chỉ vào ngữ cảnh', async () => {
  const s = await bootCore();
  try {
    const ga = await placed(s, 'EvA', OPERA.x, OPERA.z);
    const gb = await placed(s, 'EvB', OPERA.x + 1.2, OPERA.z);
    const A = await connectPlayer(s, 'EvA', { auth: ga });
    const B = await connectPlayer(s, 'EvB', { auth: gb });
    await live(s, A, B);

    assert.equal(await act(A.c, 1, ACTION.EMOTE, 0, 7), ACTION_RESULT.OK);   // gật đầu
    const svc = s.app.get('emote');
    const t1 = s.app.nowMs();
    const trail = svc.recentFor(ga.account.id, gb.account.id, t1 - 60_000);
    assert.equal(trail.length, 1);
    assert.deepEqual(Object.keys(trail[0]).sort(), ['at', 'd', 'emoteId']);
    assert.equal(trail[0].emoteId, 7);
    assert.ok(Math.abs(trail[0].d - 1.2) <= 0.11, 'd làm tròn 0,1 m: ' + trail[0].d);

    // mẫu "đứng ≤ 2 m quanh người báo cáo": tối đa 1 lần / 5 s / phiên, không có emoteId
    const realNow = s.app.nowMs;
    s.app.nowMs = () => t1 + 6000;
    try { s.app.get('social').state(sess(s, ga)); } finally { s.app.nowMs = realNow; }
    const trail2 = svc.recentFor(ga.account.id, gb.account.id, t1 - 60_000);
    assert.equal(trail2.length, 2);
    assert.deepEqual(Object.keys(trail2[1]).sort(), ['at', 'd']);
    assert.ok(trail2[1].d > 0 && trail2[1].d <= 2);
    // người khác hỏi mẫu bám đuôi thì chỉ thấy cử chỉ, không thấy mẫu của cặp này
    assert.equal(svc.recentFor(ga.account.id, '00000000-0000-0000-0000-000000000000', t1 - 60_000).length, 1);

    // báo cáo không có chatRef → ngữ cảnh có khoá 'emotes' (chỉ chủ dự án đọc, KHÔNG phải bằng chứng)
    const chat = s.app.get('chat');
    const r = await chat.report(sess(s, gb), ga.account.id, REPORT_REASON.HARASSMENT);
    assert.equal(r.code, REPORT_CODE.OK);
    const row = await s.app.db.one('SELECT evidence, context FROM reports WHERE id = $1', [r.reportId]);
    assert.equal(row.evidence, false);
    const em = row.context.find((x) => x.who === 'emotes');
    assert.ok(em && em.emotes.length >= 1, 'ngữ cảnh có vòng nhớ cử chỉ');
    assert.ok(em.emotes.some((x) => x.emoteId === 7));
    assert.ok(em.emotes.every((x) => !('x' in x) && !('z' in x)), 'không lộ toạ độ trong ngữ cảnh');
  } finally { await s.app.stop(); }
});

test('OUTFIT/PROP: mã sai → INVALID, chung cổng 2 s → RATE, LOOK 160 m kể cả chưa CAPS, lưu CSDL gộp 5 s + lúc kết thúc', async () => {
  const s = await bootCore();
  try {
    const ga = await placed(s, 'RpA', OPERA.x, OPERA.z);
    const gb = await placed(s, 'RpB', OPERA.x + 5, OPERA.z);
    const gc = await placed(s, 'RpC', FAR.x, FAR.z);
    const A = await connectPlayer(s, 'RpA', { auth: ga });
    const B = await connectPlayer(s, 'RpB', { auth: gb });
    const C = await connectPlayer(s, 'RpC', { auth: gc });
    await live(s, A, B, C);

    // mã ngoài 0..12 → INVALID (0 hợp lệ)
    assert.equal(await act(A.c, 1, ACTION.OUTFIT, 0, 13), ACTION_RESULT.INVALID);
    assert.equal(await act(A.c, 2, ACTION.PROP, 0, 13), ACTION_RESULT.INVALID);

    // đổi trang phục: OK + EVENT LOOK cho người gửi và người trong AOI.RADIUS_MAX (B chưa từng gửi CAPS)
    assert.equal(await act(A.c, 3, ACTION.OUTFIT, 0, 3), ACTION_RESULT.OK);
    const lookA = await A.c.wait(evPred(EVENT.LOOK));
    const lookB = await B.c.wait(evPred(EVENT.LOOK));
    for (const ev of [lookA, lookB]) {
      assert.equal(ev.args[0], A.welcome.netId);
      assert.equal((ev.args[2] | 0) & 0xff, 3, 'b4 = trang phục');
    }
    await sleep(200);
    assert.equal(C.c.drain(S2C.EVENT).filter(evPred(EVENT.LOOK)).length, 0, 'ngoài 160 m không nhận LOOK');
    assert.equal(sess(s, ga).entity.appearance[4], 3);
    assert.equal(sess(s, ga).entity.appearance[7], 0);

    // cổng dùng chung: OUTFIT rồi PROP ngay sau → RATE
    assert.equal(await act(A.c, 4, ACTION.PROP, 0, 2), ACTION_RESULT.RATE);
    await sleep(2100);
    assert.equal(await act(A.c, 5, ACTION.PROP, 0, 2), ACTION_RESULT.OK);
    const look2 = await A.c.wait(evPred(EVENT.LOOK));
    const hi2 = look2.args[2] | 0;
    assert.equal(hi2 & 0xff, 3, 'trang phục giữ nguyên');
    assert.equal((hi2 >>> 24) & 0xff, 2, 'b7 = đồ cầm');
    assert.equal(sess(s, ga).entity.appearance[7], 2);

    // gộp ghi: ngay sau khi đổi, CSDL chưa đổi; ≤ 5 s sau thay đổi đầu tiên thì đã ghi
    let row = await s.app.db.one('SELECT rp_outfit, rp_prop FROM characters WHERE account_id = $1', [ga.account.id]);
    assert.equal(Number(row.rp_outfit), 0, 'không ghi mỗi lần bấm');
    assert.equal(Number(row.rp_prop), 0);
    await sleep(5200);
    row = await s.app.db.one('SELECT rp_outfit, rp_prop FROM characters WHERE account_id = $1', [ga.account.id]);
    assert.equal(Number(row.rp_outfit), 3);
    assert.equal(Number(row.rp_prop), 2);

    // kết thúc phiên → ghi ngay thay đổi còn treo
    await sleep(2100);
    assert.equal(await act(A.c, 6, ACTION.PROP, 0, 5), ACTION_RESULT.OK);
    s.app.get('sessions').kick(ga.account.id);
    await sleep(300);
    row = await s.app.db.one('SELECT rp_outfit, rp_prop FROM characters WHERE account_id = $1', [ga.account.id]);
    assert.equal(Number(row.rp_prop), 5, 'onLeave ghi thay đổi đang chờ');
  } finally { await s.app.stop(); }
});

test('admit: b4/b7 lấy từ characters.rp_* (byte ngẫu nhiên cũ không thành trang phục)', async () => {
  const s = await bootCore();
  try {
    const g = await placed(s, 'RpAdmit', OPERA.x, OPERA.z);
    await s.app.db.query('UPDATE characters SET rp_outfit = 5, rp_prop = 9 WHERE account_id = $1', [g.account.id]);
    const A = await connectPlayer(s, 'RpAdmit', { auth: g });
    await live(s, A);
    const e = sess(s, g).entity;
    assert.equal(e.appearance[4], 5, 'áo công nhân cảng');
    assert.equal(e.appearance[7], 9, 'quạt nan');

    const p = await loadPlayer(s.app.db, g.account.id);
    assert.equal(p.character.rpOutfit, 5);
    assert.equal(p.character.rpProp, 9);
    assert.equal(p.character.appearance[4], 5);
    assert.equal(p.character.appearance[7], 9);

    // byte rác trong CSDL + rp_* = 0 → b4/b7 bị ghi đè 0, các byte khác giữ nguyên
    await s.app.db.query(`UPDATE characters SET appearance = decode('01020304c80607c9', 'hex'),
      rp_outfit = 0, rp_prop = 0 WHERE account_id = $1`, [g.account.id]);
    const p2 = await loadPlayer(s.app.db, g.account.id);
    assert.equal(p2.character.appearance[4], 0);
    assert.equal(p2.character.appearance[7], 0);
    assert.equal(p2.character.appearance[3], 4);
    assert.equal(p2.character.appearance[6] & 3, 3, 'N1 keeps legacy shorts/sleeves bits');
    assert.equal(p2.character.appearance[6] & 0xfc, 0xa0, 'legacy profile defaults to N1 male');
  } finally { await s.app.stop(); }
});

// AOI.RADIUS_MAX is the LOOK radius the test above relies on (160 m); keep the constant visible in the failure message.
test('hằng số LOOK dùng AOI.RADIUS_MAX', () => {
  assert.equal(AOI.RADIUS_MAX, 160);
});
