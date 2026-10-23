// D2-7 — kênh phía máy chủ (DOT2_SPEC §0.1 "Kênh"/"Theo bạn"/"Tự đổi kênh"/"Link hẹn"/"Hiện diện", §2.2, §2.4, §3 D2-7).
// Kiểm bằng đường thật: HTTP join (kể cả link hẹn chính xác) + WebSocket + hành động/chat. Client test gửi CAPS 5
// (SOCIAL1|CHANNELS, KHÔNG có SNAP2) nên máy chủ giữ snapshot P1 mà decodeS2C không cần SnapState vẫn đọc được.
//
// Mỗi kênh là một thế giới con: lưới AOI riêng (không ENTER/SAY chéo kênh), ghế đá riêng, trà đá cần cùng kênh, báo cáo
// theo netId cần cùng kênh; "Theo bạn" chỉ sang kênh của BẠN (giữ vị trí), CHANNEL_MOVE chỉ về kênh 1; link hẹn chính
// xác vào đúng kênh của người tạo (lý do MEET) dù kênh 1 còn chỗ; RESUME giữ kênh; CHANNELS_MAX=1 tắt hẳn việc chia.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, guest, connectPlayer, joinTicket, post, sleep, Client } from './core_util.mjs';
import {
  S2C, SYS, EVENT, ACTION, ACTION_RESULT, CAPS, CHANNEL, CHANNEL_REASON, FRIEND_KIND, REPORT_CODE,
} from '../../js/shared/protocol.js';
import { SPAWNS } from '../../js/shared/spawns.js';
import { benchSeatWorld } from '../../js/shared/benches.js';

const OP = SPAWNS[0];
const CAPS_CH = CAPS.SOCIAL1 | CAPS.CHANNELS;   // 5 — no SNAP2 ⇒ snapshots stay P1 for this client
const OK = ACTION_RESULT.OK;

const actionResult = (c, reqId, ms = 5000) => c.wait(
  (m) => m.op === S2C.EVENT && m.type === EVENT.ACTION_RESULT && m.args[0] === reqId, ms);
const chanEvent = (c, ms = 5000) => c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.CHANNEL, ms);
const friendEvent = (c, kind, ms = 5000) => c.wait(
  (m) => m.op === S2C.EVENT && m.type === EVENT.FRIEND && m.args[0] === kind, ms);
const reportResult = (c, ms = 5000) => c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.REPORT_RESULT, ms);
const sess = (s, g) => s.app.get('sessions').get(g.account.id);
const netId = (g) => g.welcome.netId;

async function placedGuest(s, nick, x, z, extra = {}) {
  const g = await guest(s, nick, extra);
  await s.app.db.query('UPDATE characters SET pos_x = $1, pos_z = $2, yaw = 0 WHERE account_id = $3', [x, z, g.account.id]);
  return g;
}
async function playerAt(s, nick, x, z, extra = {}) {
  const g = await connectPlayer(s, nick, { auth: await placedGuest(s, nick, x, z, extra) });
  sess(s, g).playSeconds = 3600;    // chat slow mode must not interfere with the channel tests
  return g;
}
// CAPS 5 → returns the CAPS-time EVENT CHANNEL (consumed so a later chanEvent() waits for the MOVE/FOLLOW one).
async function caps(c) {
  c.action(900, ACTION.CAPS, 0, CAPS_CH);
  assert.equal((await actionResult(c, 900)).args[1], OK);
  return chanEvent(c);
}
async function act(c, reqId, type, target = 0, arg = 0) {
  c.action(reqId, type, target, arg);
  return (await actionResult(c, reqId)).args[1];
}
const friendUp = async (s, a, b) => {
  const r = await s.app.get('friends').add(a.account.id, b.account.id, 'code');
  assert.equal(r.ok, true, JSON.stringify(r));
};

// A+B on channel 1, C on channel 2 (CHANNEL_SOFT_CAP=2): the standard three-player fixture.
async function three(s, nick = 'Ken', extra = {}) {
  const A = await playerAt(s, nick + 'A', OP.x, OP.z, extra);
  const B = await playerAt(s, nick + 'B', OP.x, OP.z, extra);
  const C = await playerAt(s, nick + 'C', OP.x, OP.z, extra);
  await sleep(120);
  const evA = await caps(A.c), evB = await caps(B.c), evC = await caps(C.c);
  return { A, B, C, evA, evB, evC };
}

test('chia kênh: quá CHANNEL_SOFT_CAP mở kênh 2; EVENT CHANNEL có kênh, số kênh mở, lý do', async () => {
  const s = await bootCore({ CHANNEL_SOFT_CAP: '2' });
  try {
    const { A, B, C, evA, evB, evC } = await three(s, 'Chia');
    assert.deepEqual([evA.args[0], evA.args[2]], [1, CHANNEL_REASON.JOIN]);
    assert.deepEqual([evB.args[0], evB.args[2]], [1, CHANNEL_REASON.JOIN]);
    assert.equal(evC.args[0], 2, 'người thứ ba mở kênh 2');
    assert.equal(evC.args[1], 2, 'số kênh đang mở = 2');
    assert.equal(evC.args[2], CHANNEL_REASON.OVERFLOW);
    assert.equal(evA.args[1], 2, 'kênh 1 cũng thấy số kênh đang mở lúc CAPS');
    const rows = s.app.get('channels').stats();
    assert.deepEqual(rows.map((r) => [r.id, r.ccu, r.open]), [[1, 2, true], [2, 1, true]]);
    assert.equal(sess(s, A).channel, 1);
    assert.equal(sess(s, C).channel, 2);
    assert.equal(sess(s, C).entity.channel, 2, 'entity mang cùng kênh (lưới AOI riêng)');
  } finally { await s.app.stop(); }
});

test('kênh tách biệt: cùng toạ độ nhưng KHÁC kênh → không ENTER, không SAY; cùng kênh thì thấy nhau', async () => {
  const s = await bootCore({ CHANNEL_SOFT_CAP: '2' });
  try {
    const { A, B, C } = await three(s, 'Tach');
    await sleep(250);
    const snaps = A.c.drain(S2C.SNAPSHOT);
    assert.ok(snaps.some((m) => m.enters.some((e) => e.netId === netId(B))), 'B cùng kênh phải vào AOI của A');
    assert.ok(!snaps.some((m) => m.enters.some((e) => e.netId === netId(C))), 'C ở kênh 2 không bao giờ ENTER vào A');
    const names = A.c.drain(S2C.NAMES).flatMap((m) => m.names.map((n) => n.netId));
    assert.ok(!names.includes(netId(C)));
    // SAY: C nói ngay tại toạ độ của A — A (kênh 1) và B (kênh 1) không nhận gì
    C.c.chat('Xin chào!');
    await sleep(350);
    assert.equal(A.c.drain(S2C.CHAT).length, 0, 'SAY không qua kênh');
    assert.equal(B.c.drain(S2C.CHAT).length, 0);
    // đối chứng: B nói cùng kênh → A nhận đúng câu đó
    B.c.chat('Chào cả nhà!');
    const line = await A.c.wait((m) => m.op === S2C.CHAT && m.text === 'Chào cả nhà!', 3000);
    assert.equal(line.channel, CHANNEL.SAY);
  } finally { await s.app.stop(); }
});

test('client cũ: không CAPS (hoặc chỉ SOCIAL1) vẫn bị tách kênh và KHÔNG nhận EVENT CHANNEL', async () => {
  const s = await bootCore({ CHANNEL_SOFT_CAP: '2' });
  try {
    const A = await playerAt(s, 'CuA', OP.x, OP.z);
    const B = await playerAt(s, 'CuB', OP.x, OP.z);
    const D = await playerAt(s, 'CuD', OP.x, OP.z);      // kênh 2, không bao giờ gửi CAPS
    const E = await playerAt(s, 'CuE', OP.x, OP.z);      // kênh 2, CAPS 1 (không có bit CHANNELS)
    await sleep(120);
    assert.equal((await caps(A.c)).args[0], 1);
    assert.equal((await caps(B.c)).args[0], 1);
    E.c.action(901, ACTION.CAPS, 0, CAPS.SOCIAL1);
    assert.equal((await actionResult(E.c, 901)).args[1], OK);
    await sleep(300);
    for (const c of [D.c, E.c]) {
      assert.equal(c.drain(S2C.EVENT).filter((m) => m.type === EVENT.CHANNEL).length, 0, 'thiếu bit CHANNELS → không có EVENT CHANNEL');
    }
    const snaps = A.c.drain(S2C.SNAPSHOT);
    assert.ok(!snaps.some((m) => m.enters.some((e) => e.netId === netId(D) || e.netId === netId(E))));
    // SAY từ kênh 2 không tới kênh 1 dù client là bản cũ
    D.c.chat('Chào cả nhà!');
    await sleep(300);
    assert.equal(A.c.drain(S2C.CHAT).length, 0);
  } finally { await s.app.stop(); }
});

test('Theo bạn: sang kênh của BẠN, giữ vị trí, KEYFRAME thấy bạn; lần hai < 10 s → RATE; fno lạ → DENIED', async () => {
  const s = await bootCore({ CHANNEL_SOFT_CAP: '2' });
  try {
    const gA = await placedGuest(s, 'TheoA', OP.x, OP.z);
    const gB = await placedGuest(s, 'TheoB', OP.x, OP.z);
    const gC = await placedGuest(s, 'TheoC', OP.x, OP.z);
    await friendUp(s, gB, gC);                       // C dùng fno 1 cho B
    const A = await connectPlayer(s, 'TheoA', { auth: gA });
    const B = await connectPlayer(s, 'TheoB', { auth: gB });
    const C = await connectPlayer(s, 'TheoC', { auth: gC });
    await sleep(150);
    const evA = await caps(A.c), evB = await caps(B.c), evC = await caps(C.c);
    assert.equal(evA.args[0], 1); assert.equal(evB.args[0], 1); assert.equal(evC.args[0], 2);
    const x0 = sess(s, C).entity.x, z0 = sess(s, C).entity.z;
    assert.equal(await act(C.c, 1, ACTION.FOLLOW, 1, 0), OK);
    const moved = await chanEvent(C.c);
    assert.deepEqual([moved.args[0], moved.args[2]], [1, CHANNEL_REASON.FOLLOW]);
    assert.equal(sess(s, C).channel, 1);
    assert.equal(sess(s, C).entity.x, x0, 'Theo bạn GIỮ vị trí — không dịch chuyển tới chỗ bạn');
    assert.equal(sess(s, C).entity.z, z0);
    await C.c.wait((m) => m.op === S2C.SNAPSHOT && m.enters.some((e) => e.netId === netId(B)), 3000);
    // chống dò nhịp: lần ngay sau đó → RATE (kể cả khi giờ đã cùng kênh)
    assert.equal(await act(C.c, 2, ACTION.FOLLOW, 1, 0), ACTION_RESULT.RATE);
    // không phải bạn → DENIED (một mã cho mọi lý do, kể cả khi đang trong 10 s)
    assert.equal(await act(C.c, 3, ACTION.FOLLOW, 999, 0), ACTION_RESULT.DENIED);
  } finally { await s.app.stop(); }
});

test('CHANNEL_MOVE: arg ≠ 1 → DENIED, ở kênh 1 → ALREADY, về 1 → OK + MOVE; FRIEND CHANNEL báo bạn; kênh rỗng đóng', async () => {
  const s = await bootCore({ CHANNEL_SOFT_CAP: '2' });
  try {
    const gA = await placedGuest(s, 'DoiA', OP.x, OP.z);
    const gB = await placedGuest(s, 'DoiB', OP.x, OP.z);
    const gC = await placedGuest(s, 'DoiC', OP.x, OP.z);
    await friendUp(s, gA, gB);                       // A ↔ B: A theo dõi kênh của B
    await friendUp(s, gB, gC);                       // B ↔ C: B theo C sang kênh 2
    const A = await connectPlayer(s, 'DoiA', { auth: gA });
    const B = await connectPlayer(s, 'DoiB', { auth: gB });
    const C = await connectPlayer(s, 'DoiC', { auth: gC });
    await sleep(150);
    await caps(A.c); await caps(B.c); await caps(C.c);
    // bước CAPS gửi FRIEND CHANNEL cho bạn đang online (B cùng kênh → 0): tiêu nó trước khi kiểm chuyển kênh
    assert.equal((await friendEvent(A.c, FRIEND_KIND.CHANNEL)).args[2], 0);

    // B có HAI bạn: A = fno 1, C = fno 2 (fno tăng dần, không dùng lại)
    assert.equal(await act(B.c, 1, ACTION.FOLLOW, 2, 0), OK);   // B sang kênh 2 (của C)
    const movedB = await chanEvent(B.c);
    assert.deepEqual([movedB.args[0], movedB.args[2]], [2, CHANNEL_REASON.FOLLOW]);
    const f1 = await friendEvent(A.c, FRIEND_KIND.CHANNEL);
    assert.deepEqual([f1.args[1] > 0, f1.args[2]], [true, 2], 'A học B đang ở kênh 2');
    assert.equal(await act(B.c, 2, ACTION.CHANNEL_MOVE, 0, 2), ACTION_RESULT.DENIED, 'không cho nhảy sang kênh bất kỳ');
    assert.equal(await act(B.c, 3, ACTION.CHANNEL_MOVE, 0, 1), OK);
    const back = await chanEvent(B.c);
    assert.deepEqual([back.args[0], back.args[2]], [1, CHANNEL_REASON.MOVE]);
    const f2 = await friendEvent(A.c, FRIEND_KIND.CHANNEL);
    assert.deepEqual([f2.args[1] > 0, f2.args[2]], [true, 0], 'B về cùng kênh với A → 0');
    assert.equal(await act(A.c, 4, ACTION.CHANNEL_MOVE, 0, 1), ACTION_RESULT.ALREADY);
    // C (người cuối của kênh 2) về kênh 1 → kênh 2 rỗng, đóng ngay
    assert.equal(await act(C.c, 5, ACTION.CHANNEL_MOVE, 0, 1), OK);
    assert.equal(s.app.get('channels').openCount(), 1);
    assert.deepEqual(s.app.get('channels').stats().map((r) => r.id), [1]);
  } finally { await s.app.stop(); }
});

test('link hẹn CHÍNH XÁC: vào đúng kênh người tạo (MEET) dù kênh 1 còn chỗ, đúng toạ độ link', async () => {
  const s = await bootCore({ CHANNEL_SOFT_CAP: '2' });
  try {
    const A = await playerAt(s, 'HenA', OP.x, OP.z);
    const B = await playerAt(s, 'HenB', OP.x, OP.z);
    const C = await playerAt(s, 'HenC', OP.x + 4, OP.z);      // người tạo link, bị đẩy sang kênh 2
    await sleep(120);
    await caps(A.c); await caps(B.c);
    const evC = await caps(C.c);
    assert.equal(evC.args[0], 2);
    const link = await post(s, '/v1/meet', {}, { authorization: 'Bearer ' + C.tokens.accessToken });
    assert.equal(link.status, 200, JSON.stringify(link.body));
    assert.equal(link.body.kind, 'exact');
    const at = sess(s, C).entity;
    const linkX = Math.round(at.x * 10) / 10, linkZ = Math.round(at.z * 10) / 10;
    // kênh 1 còn chỗ (A bị kick hẳn), nhưng người mở link vẫn vào kênh 2 của người tạo
    s.app.get('sessions').kick(A.account.id);
    await sleep(150);
    assert.equal(s.app.get('channels').ccu(1), 1);
    const Z = await guest(s, 'HenZ');
    const j = await joinTicket(s, Z.accessToken, { meet: link.body.code });
    assert.equal(j.status, 200, JSON.stringify(j.body));
    const c = await Client.open(s.ws + '/play');
    c.hello(j.body.ticket);
    const welcome = await c.op(S2C.WELCOME);
    await c.op(S2C.WORLD);
    c.ready();
    const evZ = await caps(c);
    assert.deepEqual([evZ.args[0], evZ.args[2]], [2, CHANNEL_REASON.MEET]);
    assert.ok(Math.abs(welcome.spawn.x - linkX) < 0.15 && Math.abs(welcome.spawn.z - linkZ) < 0.15,
      'vị trí link được giữ nguyên (không bị dời)');
  } finally { await s.app.stop(); }
});

test('CHANNELS_MAX=1: tắt hẳn chia kênh — mọi người ở kênh 1', async () => {
  const s = await bootCore({ CHANNEL_SOFT_CAP: '2', CHANNELS_MAX: '1' });
  try {
    const { A, B, C, evA, evB, evC } = await three(s, 'Mot');
    for (const ev of [evA, evB, evC]) { assert.equal(ev.args[0], 1); assert.equal(ev.args[1], 1); assert.equal(ev.args[2], CHANNEL_REASON.JOIN); }
    assert.equal(s.app.get('channels').openCount(), 1);
    await sleep(200);
    const snaps = A.c.drain(S2C.SNAPSHOT);
    assert.ok(snaps.some((m) => m.enters.some((e) => e.netId === netId(C))), 'kênh 1 duy nhất → thấy nhau');
  } finally { await s.app.stop(); }
});

test('RESUME giữ kênh và gửi lại lý do cũ', async () => {
  const s = await bootCore({ CHANNEL_SOFT_CAP: '2' });
  try {
    const { C, evC } = await three(s, 'Res');
    assert.equal(evC.args[0], 2);
    const token = C.welcome.resumeToken;
    await C.c.terminate();
    await sleep(120);
    const c2 = await Client.open(s.ws + '/play');
    c2.hello('', token);
    const w2 = await c2.op(S2C.WELCOME);
    assert.equal(w2.netId, C.welcome.netId, 'RESUME cùng netId');
    await c2.op(S2C.WORLD);
    await c2.wait((m) => m.op === S2C.SYSTEM && m.code === SYS.RESUMED, 3000);
    const ev = await caps(c2);
    assert.deepEqual([ev.args[0], ev.args[2]], [2, CHANNEL_REASON.OVERFLOW], 'kênh và lý do cũ sống qua RESUME');
  } finally { await s.app.stop(); }
});

test('ghế đá theo kênh: hai kênh ngồi cùng một ghế được; chat ghế chỉ tới người cùng kênh', async () => {
  const s = await bootCore({ CHANNEL_SOFT_CAP: '2' });
  try {
    const P = benchSeatWorld(0, 0);
    const A = await playerAt(s, 'GheKenA', P.x, P.z);
    const B = await playerAt(s, 'GheKenB', P.x, P.z);
    const C = await playerAt(s, 'GheKenC', P.x, P.z);   // kênh 2
    await sleep(120);
    await caps(A.c); await caps(B.c);
    const evC = await caps(C.c);
    assert.equal(evC.args[0], 2);
    assert.equal(await act(A.c, 1, ACTION.SIT, 1, 0), OK);
    assert.equal(await act(C.c, 2, ACTION.SIT, 1, 0), OK, 'cùng ghế nhưng khác kênh → không BUSY');
    await A.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.BENCH && m.args[0] === 1, 3000);
    await C.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.BENCH && m.args[0] === 1, 3000);
    // chat ghế: A nói → chỉ A (cùng kênh) nhận; C ở kênh 2 không nhận
    A.c.chat('Xin chào!', CHANNEL.BENCH);
    const own = await A.c.wait((m) => m.op === S2C.CHAT && m.channel === CHANNEL.BENCH, 3000);
    assert.equal(own.from, netId(A));
    await sleep(200);
    assert.equal(C.c.drain(S2C.CHAT).filter((m) => m.channel === CHANNEL.BENCH).length, 0, 'ghế đá kênh 2 không nghe kênh 1');
  } finally { await s.app.stop(); }
});

test('kênh "đang vãn": force drain → EVENT CHANNEL [k, n, DRAINING] một lần, không nhận người mới; mở lại được', async () => {
  const s = await bootCore({ CHANNEL_SOFT_CAP: '2' });
  try {
    const { C, evC } = await three(s, 'Van');
    assert.equal(evC.args[0], 2);
    const ch = s.app.get('channels');
    assert.equal(ch.force(1, 'drain'), false, 'kênh 1 không bao giờ vãn');
    assert.equal(ch.force(2, 'drain'), true);
    const drained = await C.c.wait(
      (m) => m.op === S2C.EVENT && m.type === EVENT.CHANNEL && m.args[2] === CHANNEL_REASON.DRAINING, 3000);
    assert.deepEqual([drained.args[0], drained.args[1]], [2, 2]);
    assert.equal(ch.stats().find((r) => r.id === 2).draining, true);
    // người vào mới không vào kênh đang vãn → mở kênh 3 (kênh 1 đã đầy softCap)
    const D = await playerAt(s, 'VanD', OP.x, OP.z);
    const evD = await caps(D.c);
    assert.deepEqual([evD.args[0], evD.args[2]], [3, CHANNEL_REASON.OVERFLOW]);
    // chủ dự án mở lại kênh 2 → nhận người mới trở lại
    assert.equal(ch.force(2, 'open'), true);
    assert.equal(ch.stats().find((r) => r.id === 2).draining, false);
    assert.equal(ch.force(99, 'open'), false, 'quá CHANNELS_MAX → không mở');
  } finally { await s.app.stop(); }
});

test('trà đá khác kênh → TOO_FAR (không lộ kênh); báo cáo theo netId khác kênh → UNKNOWN_TARGET', async () => {
  const s = await bootCore({ CHANNEL_SOFT_CAP: '2', SOCIAL_TEA_GAP_S: '0' });
  try {
    const { A, B, C } = await three(s, 'Xa');
    // A (kênh 1) mời C (kênh 2) đứng cùng toạ độ: TOO_FAR, không phải DENIED/INVALID
    assert.equal(await act(A.c, 1, ACTION.TEA_INVITE, netId(C), 0), ACTION_RESULT.TOO_FAR);
    // A báo cáo C theo netId: khác kênh → UNKNOWN_TARGET
    A.c.report(netId(C), 1);
    assert.equal((await reportResult(A.c)).args[0], REPORT_CODE.UNKNOWN_TARGET);
    // đối chứng: người báo KHÁC (B, cùng kênh 1 với A) báo A → được nhận (mỗi người một xô tốc độ riêng)
    B.c.report(netId(A), 1);
    assert.equal((await reportResult(B.c)).args[0], REPORT_CODE.OK);
  } finally { await s.app.stop(); }
});
