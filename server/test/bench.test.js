// D1-10 — ghế đá phía máy chủ (DOT1_SPEC §2.8 "Ghế", WP D1-10).
// The server owns the seat: ACTION SIT/STAND, EVENT BENCH only on CAPS connections, the BENCH chat route (same bench,
// seat coordinates in ctx, free text only with the server-granted freeBench), auto stand-up on an accepted STATE, and
// the 10-minute RAM seat log behind app.get('benches').seatedAt(accountId, benchIdx, atMs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, guest, connectPlayer, sleep } from './core_util.mjs';
import { benchSeatWorld } from '../../js/shared/benches.js';
import { SPAWNS } from '../../js/shared/spawns.js';
import { MODE } from '../../js/shared/constants.js';
import {
  S2C, EVENT, ACTION, ACTION_RESULT, BENCH_KIND, CAPS, CHANNEL, CHAT_CODE,
} from '../../js/shared/protocol.js';

const P0 = benchSeatWorld(0, 0);           // opera-stone, seat 0
const P1 = benchSeatWorld(0, 1);
const P2 = benchSeatWorld(0, 2);

const actionResult = (c, reqId, ms = 5000) => c.wait(
  (m) => m.op === S2C.EVENT && m.type === EVENT.ACTION_RESULT && m.args[0] === reqId, ms);
const benchEvent = (c, kind, ms = 4000) => c.wait(
  (m) => m.op === S2C.EVENT && m.type === EVENT.BENCH && m.args[0] === kind, ms);
const rejected = (c, ms = 4000) => c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.CHAT_REJECTED, ms);
const sess = (s, g) => s.app.get('sessions').get(g.account.id);
const netId = (g) => g.welcome.netId;

async function placed(s, nick, p, extra = {}) {
  const g = await guest(s, nick, extra);
  await s.app.db.query('UPDATE characters SET pos_x = $1, pos_z = $2, yaw = 0 WHERE account_id = $3',
    [p.x, p.z, g.account.id]);
  return g;
}
// connect + place; playSeconds is raised so the chat slow mode of Đợt 0 does not interfere with the channel tests
async function playerAt(s, nick, p, extra = {}) {
  const g = await connectPlayer(s, nick, { auth: await placed(s, nick, p, extra) });
  sess(s, g).playSeconds = 3600;
  await sleep(80);
  return g;
}
async function caps(g, reqId = 900) {
  g.c.action(reqId, ACTION.CAPS, 0, CAPS.SOCIAL1);
  return (await actionResult(g.c, reqId)).args[1];
}
async function act(g, reqId, type, target = 0, arg = 0) {
  g.c.action(reqId, type, target, arg);
  await sleep(30);
  return (await actionResult(g.c, reqId)).args[1];
}
const sit = (g, reqId, bench, seat) => act(g, reqId, ACTION.SIT, bench + 1, seat);

test('SIT/STAND: SEATED, JOINED, BUSY, đổi chỗ (LEFT/LEFT_OTHER) và STAND khi đang đứng', async () => {
  const s = await bootCore();
  try {
    const A = await playerAt(s, 'GheA', P0);
    const B = await playerAt(s, 'GheB', P1);
    const C = await playerAt(s, 'GheC', P2);
    assert.equal(await caps(A), ACTION_RESULT.OK);
    assert.equal(await caps(B), ACTION_RESULT.OK);
    assert.equal(await caps(C), ACTION_RESULT.OK);

    assert.equal(await sit(A, 1, 0, 0), ACTION_RESULT.OK);
    assert.deepEqual((await benchEvent(A.c, BENCH_KIND.SEATED)).args, [BENCH_KIND.SEATED, 1, 0, 1, 0]);
    assert.equal(sess(s, A).bench.i, 0);
    assert.equal(sess(s, A).bench.seat, 0);
    assert.equal(typeof sess(s, A).bench.since, 'number');

    assert.equal(await sit(B, 2, 0, 1), ACTION_RESULT.OK);
    assert.deepEqual((await benchEvent(B.c, BENCH_KIND.SEATED)).args, [BENCH_KIND.SEATED, 1, 1, 1, 0]);
    assert.deepEqual((await benchEvent(A.c, BENCH_KIND.JOINED)).args, [BENCH_KIND.JOINED, 1, 1, 0, netId(B)]);

    // busy: C is within the radius of seat 1 but B holds it
    assert.equal(await sit(C, 3, 0, 1), ACTION_RESULT.BUSY);
    await sleep(120);
    assert.equal(C.c.drain(S2C.EVENT).filter((m) => m.type === EVENT.BENCH).length, 0);

    // sitting again on my own seat: OK + SEATED again, no JOINED to the mates
    assert.equal(await sit(A, 4, 0, 0), ACTION_RESULT.OK);
    assert.deepEqual((await benchEvent(A.c, BENCH_KIND.SEATED)).args, [BENCH_KIND.SEATED, 1, 0, 1, 0]);

    // changing seat inside the radius: LEFT to me, LEFT_OTHER to the old mates, then SEATED / JOINED
    await sleep(240);   // ACTION bucket: 5/s
    assert.equal(await sit(A, 5, 0, 2), ACTION_RESULT.OK);
    assert.deepEqual((await benchEvent(A.c, BENCH_KIND.LEFT)).args, [BENCH_KIND.LEFT, 1, 0, 0, 0]);
    assert.deepEqual((await benchEvent(A.c, BENCH_KIND.SEATED)).args, [BENCH_KIND.SEATED, 1, 2, 1, 0]);
    assert.deepEqual((await benchEvent(B.c, BENCH_KIND.LEFT_OTHER)).args, [BENCH_KIND.LEFT_OTHER, 1, 0, 0, netId(A)]);
    assert.deepEqual((await benchEvent(B.c, BENCH_KIND.JOINED)).args, [BENCH_KIND.JOINED, 1, 2, 0, netId(A)]);

    // STAND: LEFT to me, LEFT_OTHER to the mates; STAND again is still OK and sends nothing
    assert.equal(await act(B, 6, ACTION.STAND), ACTION_RESULT.OK);
    assert.deepEqual((await benchEvent(B.c, BENCH_KIND.LEFT)).args, [BENCH_KIND.LEFT, 1, 1, 0, 0]);
    assert.deepEqual((await benchEvent(A.c, BENCH_KIND.LEFT_OTHER)).args, [BENCH_KIND.LEFT_OTHER, 1, 1, 0, netId(B)]);
    await sleep(240);
    assert.equal(await act(B, 7, ACTION.STAND), ACTION_RESULT.OK);
    await sleep(120);
    assert.equal(B.c.drain(S2C.EVENT).filter((m) => m.type === EVENT.BENCH).length, 0);
  } finally { await s.app.stop(); }
});

test('CAPS: chưa bắt tay thì không có EVENT BENCH; CAPS sau (RESUME/tiếp quản) nhận lại SEATED', async () => {
  const s = await bootCore();
  try {
    const A = await playerAt(s, 'GheA', P0);
    const B = await playerAt(s, 'GheB', P1);

    assert.equal(await sit(A, 1, 0, 0), ACTION_RESULT.OK);
    assert.equal(await sit(B, 2, 0, 1), ACTION_RESULT.OK);
    await sleep(150);
    assert.equal(A.c.drain(S2C.EVENT).filter((m) => m.type === EVENT.BENCH).length, 0, 'A chưa CAPS → không SEATED/JOINED');
    assert.equal(B.c.drain(S2C.EVENT).filter((m) => m.type === EVENT.BENCH).length, 0, 'B chưa CAPS → không SEATED/JOINED');

    // B completes the handshake → its own SEATED only (never the JOINED it missed)
    assert.equal(await caps(B), ACTION_RESULT.OK);
    assert.deepEqual((await benchEvent(B.c, BENCH_KIND.SEATED)).args, [BENCH_KIND.SEATED, 1, 1, 1, 0]);
    await sleep(100);
    assert.equal(B.c.drain(S2C.EVENT).filter((m) => m.type === EVENT.BENCH).length, 0);

    // A completes it after the RESUME/takeover reset → SEATED again
    sess(s, A).caps = 0;
    s.app.get('social').caps(sess(s, A));
    await sleep(80);
    assert.equal(A.c.drain(S2C.EVENT).filter((m) => m.type === EVENT.BENCH).length, 0, 'tiếp quản mà chưa CAPS → không gửi');
    assert.equal(await caps(A, 901), ACTION_RESULT.OK);
    assert.deepEqual((await benchEvent(A.c, BENCH_KIND.SEATED)).args, [BENCH_KIND.SEATED, 1, 0, 1, 0]);

    // and the mate now receives LEFT_OTHER when A stands up
    assert.equal(await act(A, 3, ACTION.STAND), ACTION_RESULT.OK);
    assert.deepEqual((await benchEvent(B.c, BENCH_KIND.LEFT_OTHER)).args, [BENCH_KIND.LEFT_OTHER, 1, 0, 0, netId(A)]);
  } finally { await s.app.stop(); }
});

test('SIT: ghế sai → INVALID; xa chỗ ngồi → TOO_FAR (vị trí máy chủ); đang lái xe → INVALID', async () => {
  const s = await bootCore();
  try {
    const far = await playerAt(s, 'NguoiXa', SPAWNS[1]);
    assert.equal(await caps(far), ACTION_RESULT.OK);
    assert.equal(await sit(far, 1, 0, 0), ACTION_RESULT.TOO_FAR);
    await sleep(240);
    assert.equal(await act(far, 2, ACTION.SIT, 0, 0), ACTION_RESULT.INVALID);       // target 0 (bench − 1)
    await sleep(240);
    assert.equal(await act(far, 3, ACTION.SIT, 99, 0), ACTION_RESULT.INVALID);      // no such bench
    await sleep(240);
    assert.equal(await act(far, 4, ACTION.SIT, 1, 9), ACTION_RESULT.INVALID);       // no such seat
    await sleep(240);
    // server-side entity moved next to the seat (as an accepted STATE would), but riding a moto
    const e = sess(s, far).entity;
    e.x = P0.x; e.z = P0.z; e.mode = MODE.MOTO;
    assert.equal(await sit(far, 5, 0, 0), ACTION_RESULT.INVALID);
    assert.equal(sess(s, far).bench, undefined);
    e.mode = MODE.WALK;
    await sleep(240);
    assert.equal(await sit(far, 6, 0, 0), ACTION_RESULT.OK, 'hết lái xe thì ngồi được');
  } finally { await s.app.stop(); }
});

test('STATE được chấp nhận: đổi chế độ ≠ SIT/WALK hoặc rời quá bán kính → tự đứng dậy', async () => {
  const s = await bootCore();
  try {
    const A = await playerAt(s, 'GheA', P0);
    const B = await playerAt(s, 'GheB', P1);
    assert.equal(await caps(A), ACTION_RESULT.OK);
    assert.equal(await caps(B), ACTION_RESULT.OK);
    assert.equal(await sit(A, 1, 0, 0), ACTION_RESULT.OK);
    assert.equal(await sit(B, 2, 0, 1), ACTION_RESULT.OK);
    await benchEvent(A.c, BENCH_KIND.SEATED); await benchEvent(B.c, BENCH_KIND.SEATED);

    // a real accepted STATE with mode RUN (not SIT/WALK) → server stands A up and tells both sides
    A.c.state({ clientMs: Math.floor(performance.now()), x: P0.x, z: P0.z, state: MODE.RUN });
    assert.deepEqual((await benchEvent(A.c, BENCH_KIND.LEFT)).args, [BENCH_KIND.LEFT, 1, 0, 0, 0]);
    assert.deepEqual((await benchEvent(B.c, BENCH_KIND.LEFT_OTHER)).args, [BENCH_KIND.LEFT_OTHER, 1, 0, 0, netId(A)]);
    assert.equal(sess(s, A).bench, null);

    // sit again, then walk beyond the radius (entity already updated = accepted STATE)
    assert.equal(await sit(A, 3, 0, 0), ACTION_RESULT.OK);
    await benchEvent(A.c, BENCH_KIND.SEATED);
    const e = sess(s, A).entity;
    e.x = P0.x + 4; e.z = P0.z; e.mode = MODE.WALK;
    s.app.get('social').state(sess(s, A));
    assert.deepEqual((await benchEvent(A.c, BENCH_KIND.LEFT)).args, [BENCH_KIND.LEFT, 1, 0, 0, 0]);
    assert.deepEqual((await benchEvent(B.c, BENCH_KIND.LEFT_OTHER)).args, [BENCH_KIND.LEFT_OTHER, 1, 0, 0, netId(A)]);
  } finally { await s.app.stop(); }
});

test('limbo giữ chỗ; phiên kết thúc hẳn → nhả chỗ và LEFT_OTHER, người khác ngồi được', async () => {
  const s = await bootCore();
  try {
    const A = await playerAt(s, 'GheA', P0);
    const B = await playerAt(s, 'GheB', P1);
    assert.equal(await caps(A), ACTION_RESULT.OK);
    assert.equal(await caps(B), ACTION_RESULT.OK);
    assert.equal(await sit(A, 1, 0, 0), ACTION_RESULT.OK);
    assert.equal(await sit(B, 2, 0, 1), ACTION_RESULT.OK);

    // the 60 s limbo keeps the seat
    s.app.get('sessions').toLimbo(sess(s, A));
    const C = await playerAt(s, 'GheC', P0);
    assert.equal(await caps(C), ACTION_RESULT.OK);
    assert.equal(await sit(C, 1, 0, 0), ACTION_RESULT.BUSY, 'chỗ vẫn giữ trong limbo');

    // session ends for good → the seat is free, the remaining mate is told, the dead connection gets nothing
    s.app.get('sessions').end(sess(s, A), 'test');
    assert.deepEqual((await benchEvent(B.c, BENCH_KIND.LEFT_OTHER)).args, [BENCH_KIND.LEFT_OTHER, 1, 0, 0, netId(A)]);
    assert.equal(await sit(C, 2, 0, 0), ACTION_RESULT.OK);
    assert.deepEqual((await benchEvent(C.c, BENCH_KIND.SEATED)).args, [BENCH_KIND.SEATED, 1, 0, 1, 0]);
  } finally { await s.app.stop(); }
});

test('kênh BENCH: cùng ghế nhận, chưa CAPS/dưới 16 không nhận chữ tự do, ctx = toạ độ chỗ ghế', async () => {
  const s = await bootCore();
  try {
    const A = await playerAt(s, 'GheA', P0);                                  // 18+, level 2
    const B = await playerAt(s, 'GheB', P1);                                  // 18+, level 2
    const C = await playerAt(s, 'GheC', P2, { ageBand: '14-15' });            // reads no free text
    assert.equal(await caps(A), ACTION_RESULT.OK);
    assert.equal(await caps(B), ACTION_RESULT.OK);
    assert.equal(await caps(C), ACTION_RESULT.OK);
    assert.equal(await sit(A, 1, 0, 0), ACTION_RESULT.OK);
    assert.equal(await sit(B, 2, 0, 1), ACTION_RESULT.OK);
    assert.equal(await sit(C, 3, 0, 2), ACTION_RESULT.OK);
    assert.deepEqual((await benchEvent(C.c, BENCH_KIND.SEATED)).args, [BENCH_KIND.SEATED, 1, 2, 0, 0],
      'freeHere lấy từ quyền của máy chủ: 14-15 không có freeBench');

    // free text: A and B see it; C (under 16) must not
    A.c.chat('Chào cả ghế nhé', CHANNEL.BENCH);
    const own = await A.c.op(S2C.CHAT);
    assert.equal(own.channel, CHANNEL.BENCH);
    assert.equal(own.from, netId(A));
    assert.equal(own.text, 'Chào cả ghế nhé');
    const got = await B.c.op(S2C.CHAT);
    assert.equal(got.channel, CHANNEL.BENCH);
    assert.equal(got.from, netId(A));
    await sleep(150);
    assert.equal(C.c.drain(S2C.CHAT).length, 0, 'dưới 16 không nhận chữ tự do ở ghế');

    // a preset phrase reaches C (A and B also get their own copies — drain them here)
    A.c.chat('Xin chào!', CHANNEL.BENCH);
    const pre = await C.c.op(S2C.CHAT);
    assert.equal(pre.text, 'Xin chào!');
    assert.equal(pre.channel, CHANNEL.BENCH);
    assert.equal((await A.c.op(S2C.CHAT)).text, 'Xin chào!');
    assert.equal((await B.c.op(S2C.CHAT)).text, 'Xin chào!');

    // the bench line is logged at the SEAT position, not at the sender's
    const chat = s.app.get('chat');
    await chat.flush();
    const row = await s.app.db.one('SELECT channel, bench, x, z, to_account FROM chat_log WHERE ref = $1', [own.msgRef]);
    assert.equal(row.channel, CHANNEL.BENCH);
    assert.equal(row.bench, 1);
    // chat_log.x/z are float4 on the server: compare at that precision
    assert.ok(Math.abs(row.x - P0.x) < 5e-3, `x phải là toạ độ chỗ ghế (${row.x} vs ${P0.x})`);
    assert.ok(Math.abs(row.z - P0.z) < 5e-3, `z phải là toạ độ chỗ ghế (${row.z} vs ${P0.z})`);
    assert.equal(row.to_account, null);

    // a block hides the line from the blocked person; the sender still sees its own line
    await chat.setBlock(A.account.id, B.account.id, true, 'block');
    A.c.chat('Dòng sau khi chặn', CHANNEL.BENCH);
    const own2 = await A.c.op(S2C.CHAT);
    assert.equal(own2.text, 'Dòng sau khi chặn');
    await sleep(150);
    assert.equal(B.c.drain(S2C.CHAT).length, 0, 'người bị chặn không nhận dòng ghế');
  } finally { await s.app.stop(); }
});

test('kênh BENCH: chữ tự do khi không đủ quyền → PRESET_ONLY; công tắc tắt → CHANNEL; không ngồi → NOT_SEATED', async () => {
  const s = await bootCore();
  try {
    const C = await playerAt(s, 'GheC', P0, { ageBand: '14-15' });
    assert.equal(await caps(C), ACTION_RESULT.OK);
    assert.equal(await sit(C, 1, 0, 0), ACTION_RESULT.OK);

    C.c.chat('Chào mọi người', CHANNEL.BENCH);
    assert.deepEqual((await rejected(C.c)).args, [CHAT_CODE.PRESET_ONLY, 0]);
    await sleep(100);
    assert.equal(C.c.drain(S2C.CHAT).length, 0);

    C.c.chat('Xin chào!', CHANNEL.BENCH);       // preset is always allowed and comes back to the sender
    assert.equal((await C.c.op(S2C.CHAT)).text, 'Xin chào!');

    // the runtime switch is checked BEFORE chat.handle (no rate token, no row)
    await s.app.get('trust').setSwitch('benchChat', false);
    C.c.chat('Xin chào!', CHANNEL.BENCH);
    assert.deepEqual((await rejected(C.c)).args, [CHAT_CODE.CHANNEL, 0]);
    await s.app.get('trust').setSwitch('benchChat', true);

    assert.equal(await act(C, 2, ACTION.STAND), ACTION_RESULT.OK);
    C.c.chat('Xin chào!', CHANNEL.BENCH);
    assert.deepEqual((await rejected(C.c)).args, [CHAT_CODE.NOT_SEATED, 0]);
  } finally { await s.app.stop(); }
});

test('benches.seatedAt: đúng người / đúng ghế / đúng lúc, còn đúng sau khi rời ghế (10 phút)', async () => {
  const s = await bootCore();
  try {
    const A = await playerAt(s, 'GheA', P0);
    const B = await playerAt(s, 'GheB', P1);
    assert.equal(await caps(A), ACTION_RESULT.OK);
    assert.equal(await caps(B), ACTION_RESULT.OK);
    assert.equal(await sit(A, 1, 0, 0), ACTION_RESULT.OK);
    const benches = s.app.get('benches');
    const tNow = Date.now();
    assert.equal(benches.seatedAt(A.account.id, 0, tNow), true);
    assert.equal(benches.seatedAt(A.account.id, 1, tNow), false, 'ghế khác');
    assert.equal(benches.seatedAt(B.account.id, 0, tNow), false, 'người không ngồi ghế đó');
    assert.equal(benches.seatedAt(A.account.id, 0, tNow - 60_000), false, 'trước lúc ngồi');
    assert.equal(benches.seatedAt(A.account.id, 99, tNow), false, 'ghế không tồn tại');
    assert.equal(benches.seatedAt(null, 0, tNow), false);
    assert.equal(benches.seatedAt(A.account.id, 0, 'x'), false);
    assert.deepEqual(benches.seatOf(sess(s, A)), { i: 0, seat: 0, since: sess(s, A).bench.since });

    // standing up closes the entry but it stays queryable for a report about a line sent while seated
    const tSeated = Date.now();
    assert.equal(await act(A, 2, ACTION.STAND), ACTION_RESULT.OK);
    assert.equal(benches.seatedAt(A.account.id, 0, tSeated), true, 'dòng gửi lúc đang ngồi vẫn tra được');
    assert.equal(benches.seatedAt(A.account.id, 0, Date.now() + 1000), false, 'sau khi rời ghế thì không còn là người trong cuộc');
    assert.equal(benches.seatOf(sess(s, A)), null);

    // the 10-minute retention: a closed entry older than that is pruned even on a lazy read
    const realNow = Date.now;
    try {
      Date.now = () => realNow() + 11 * 60_000;
      assert.equal(benches.seatedAt(A.account.id, 0, tSeated), false, 'hết 10 phút giữ thì không còn tra được');
    } finally { Date.now = realNow; }

    // an OPEN entry (still seated) is never pruned, and `to ?? now` keeps matching it
    assert.equal(await sit(A, 3, 0, 2), ACTION_RESULT.OK);
    const tOpen = Date.now();
    try {
      Date.now = () => realNow() + 11 * 60_000;
      assert.equal(benches.seatedAt(A.account.id, 0, tOpen), true);
    } finally { Date.now = realNow; }
  } finally { await s.app.stop(); }
});
