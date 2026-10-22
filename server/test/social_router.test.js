// D1-7 — bộ định tuyến xã hội + lọc người nhận + quyền riêng tư báo cáo (DOT1_SPEC §2.8, WP D1-7).
// The server decides who receives free text (a session whose trust.caps.readFree is false only ever gets preset
// phrases — whether or not its connection completed CAPS), channel 3/4/5 never reaches a connection without CAPS, and
// a DM/bench line is evidence or an anchor only for somebody who took part in it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, guest, connectPlayer, sleep } from './core_util.mjs';
import { makeAccount, fakeClock, recordingBus, session } from './helpers/safety.mjs';
import { createChat } from '../src/chat/index.js';
import { S2C, EVENT, CHAT_CODE, CHANNEL, ACTION, ACTION_RESULT, CAPS, REPORT_CODE, REPORT_REASON } from '../../js/shared/protocol.js';
import { SPAWNS } from '../../js/shared/spawns.js';

const OPERA = SPAWNS[0];
const actionResult = (c, ms = 5000) => c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.ACTION_RESULT, ms);
const rejected = (c, ms = 5000) => c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.CHAT_REJECTED, ms);

async function placed(s, nick, x, z, extra = {}) {
  const g = await guest(s, nick, { ...extra });
  await s.app.db.query('UPDATE characters SET pos_x = $1, pos_z = $2, yaw = 0 WHERE account_id = $3', [x, z, g.account.id]);
  return g;
}
const sess = (s, g) => s.app.get('sessions').get(g.account.id);

test('lọc người nhận: phiên 14-15 chưa CAPS không nhận chữ tự do, vẫn nhận câu soạn sẵn', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'NguoiLon', { auth: await placed(s, 'NguoiLon', OPERA.x, OPERA.z) });
    const B = await connectPlayer(s, 'ThieuNien', { auth: await placed(s, 'ThieuNien', OPERA.x + 2, OPERA.z, { ageBand: '14-15' }) });
    await sleep(150);
    sess(s, A).playSeconds = 3600;
    sess(s, B).playSeconds = 3600;
    assert.equal(sess(s, B).caps, 0, 'B chưa gửi CAPS');
    assert.equal(sess(s, A).trust.caps.freeSay, true, 'A đủ mức 2 (bí danh CHAT_FREE_* = 0 trong test)');

    A.c.chat('chào buổi sáng nhé');                 // free text, not one of the 44 phrases
    const own = await A.c.op(S2C.CHAT);
    assert.equal(own.text, 'chào buổi sáng nhé');
    await sleep(250);
    assert.equal(B.c.drain(S2C.CHAT).length, 0, 'dưới 16 không nhận chữ tự do của người lớn');

    A.c.chat('Xin chào!');                          // a preset phrase is always delivered
    const got = await B.c.wait((m) => m.op === S2C.CHAT && m.text === 'Xin chào!');
    assert.equal(got.channel, CHANNEL.SAY);
  } finally { await s.app.stop(); }
});

test('kênh DM: chưa CAPS → CHANNEL; route không bao giờ giao kênh 3 cho kết nối chưa CAPS', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'NguoiGui');
    const B = await connectPlayer(s, 'NguoiNhan');
    await sleep(150);
    sess(s, A).playSeconds = 3600;
    sess(s, B).playSeconds = 3600;
    const social = s.app.get('social');
    let routed = 0;
    social.onChannel(CHANNEL.DM, {
      route: async () => { routed++; return { ok: true, recipients: [sess(s, B)], from: () => 42, ctx: { toAccount: B.account.id } }; },
    });

    // no CAPS on A → rejected before the route runs (no rate token, no chat_log row)
    A.c.chat('Xin chào!', CHANNEL.DM);
    assert.deepEqual((await rejected(A.c)).args, [CHAT_CODE.CHANNEL, 0]);
    assert.equal(routed, 0);

    A.c.action(1, ACTION.CAPS, 0, CAPS.SOCIAL1);
    assert.equal((await actionResult(A.c)).args[1], ACTION_RESULT.OK);
    A.c.chat('Xin chào!', CHANNEL.DM);
    await sleep(300);
    assert.equal(routed, 1, 'route chạy sau CAPS');
    assert.equal(B.c.drain(S2C.CHAT).length, 0, 'B chưa CAPS → không nhận kênh 3');
    assert.equal(A.c.drain(S2C.CHAT).length, 0, 'kênh DM không dội lại cho người gửi');

    B.c.action(1, ACTION.CAPS, 0, CAPS.SOCIAL1);
    assert.equal((await actionResult(B.c)).args[1], ACTION_RESULT.OK);
    A.c.chat('Chào cả nhà!', CHANNEL.DM);
    const got = await B.c.op(S2C.CHAT);
    assert.equal(got.channel, CHANNEL.DM);
    assert.equal(got.from, 42);
    assert.equal(got.text, 'Chào cả nhà!');
  } finally { await s.app.stop(); }
});

test('quyền riêng tư: người ngoài cuộc trỏ chatRef vào dòng DM → không bằng chứng, ngữ cảnh sạch; người trong cuộc → bằng chứng', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'NguoiGui');
    const B = await connectPlayer(s, 'NguoiNhan');
    const C = await guest(s, 'NguoiNgoai');
    await sleep(150);
    sess(s, A).playSeconds = 3600;
    sess(s, B).playSeconds = 3600;
    A.c.action(1, ACTION.CAPS, 0, CAPS.SOCIAL1);
    assert.equal((await actionResult(A.c)).args[1], ACTION_RESULT.OK);

    const chat = s.app.get('chat');
    const line = await chat.handle(sess(s, A), CHANNEL.DM, 'Xin chào!', { toAccount: B.account.id });
    assert.equal(line.ok, true);

    // bystander: the ref must not become evidence, and the private line must not enter the context snapshot
    const r1 = await chat.report(session(C.account.id, 'NguoiNgoai'), A.account.id, REPORT_REASON.HARASSMENT, line.ref);
    assert.equal(r1.code, REPORT_CODE.OK);
    const row1 = await s.app.db.one('SELECT evidence, counts, context FROM reports WHERE id = $1', [r1.reportId]);
    assert.equal(row1.evidence, false);
    assert.ok(!row1.context.some((l) => l.ref === line.ref), 'dòng DM của người khác không nằm trong ngữ cảnh');

    // insider: targetNetId 0 + chatRef → the server resolves the target from the line
    const r2 = await chat.report(sess(s, B), null, REPORT_REASON.HARASSMENT, line.ref);
    assert.equal(r2.code, REPORT_CODE.OK);
    const row2 = await s.app.db.one('SELECT target_id, evidence, counts, context FROM reports WHERE id = $1', [r2.reportId]);
    assert.equal(row2.target_id, A.account.id);
    assert.equal(row2.evidence, true, 'người trong cuộc là người nhận của dòng DM');
    assert.equal(row2.counts, false, 'câu soạn sẵn là bằng chứng nhưng không tính vào ngưỡng khoá tự động');
    assert.ok(row2.context.some((l) => l.ref === line.ref && l.mark === true), 'mỏ neo là chính dòng DM');
  } finally { await s.app.stop(); }
});

test('chat_log giữ đúng cột kênh; recent() bỏ kênh riêng/ghế; tự hại ở kênh riêng vẫn ghi x = z = NULL', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'NguoiDung');
    const B = await guest(s, 'BanTin');
    await sleep(150);
    sess(s, A).playSeconds = 3600;
    A.c.action(1, ACTION.CAPS, 0, CAPS.SOCIAL1);
    assert.equal((await actionResult(A.c)).args[1], ACTION_RESULT.OK);

    const chat = s.app.get('chat');
    const dm = await chat.handle(sess(s, A), CHANNEL.DM, 'Xin chào!', { toAccount: B.account.id });
    const bench = await chat.handle(sess(s, A), CHANNEL.BENCH, 'Cảm ơn bạn!', { bench: 3, x: 10, z: 20 });
    assert.equal(dm.ok, true);
    assert.equal(bench.ok, true);
    await chat.flush();

    const rDm = await s.app.db.one('SELECT to_account, x, z, bench, channel FROM chat_log WHERE ref = $1', [dm.ref]);
    assert.equal(rDm.channel, CHANNEL.DM);
    assert.equal(rDm.to_account, B.account.id);
    assert.equal(rDm.x, null); assert.equal(rDm.z, null); assert.equal(rDm.bench, null);
    const rB = await s.app.db.one('SELECT to_account, x, z, bench, channel FROM chat_log WHERE ref = $1', [bench.ref]);
    assert.equal(rB.channel, CHANNEL.BENCH);
    assert.equal(rB.bench, 3);
    assert.equal(rB.x, 10); assert.equal(rB.z, 20);
    assert.equal(rB.to_account, null);

    const feed = chat.recent({ limit: 50 });
    assert.ok(!feed.some((l) => l.channel === CHANNEL.DM || l.channel === CHANNEL.BENCH || l.channel === CHANNEL.DM_SELF),
      'luồng quản trị không có kênh 3/4/5');
  } finally { await s.app.stop(); }
});

test('móc vòng đời social: admit (vào mới) → state → caps → leave', async () => {
  const s = await bootCore();
  try {
    const social = s.app.get('social');
    const seen = { admit: [], state: 0, caps: 0, leave: 0 };
    social.onAdmit((session_, info) => seen.admit.push(info));
    social.onState(() => { seen.state++; });
    social.onCaps(() => { seen.caps++; });
    social.onLeave(() => { seen.leave++; });

    const A = await connectPlayer(s, 'VongDoi');
    await sleep(100);
    assert.equal(seen.admit.length, 1);
    assert.deepEqual(seen.admit[0], { resumed: false, takeover: false });

    A.c.state({ clientMs: Math.floor(performance.now()), x: A.welcome.spawn.x + 0.2, z: A.welcome.spawn.z });
    await sleep(150);
    assert.ok(seen.state >= 1, 'STATE được chấp nhận → onState');

    A.c.action(1, ACTION.CAPS, 0, CAPS.SOCIAL1);
    assert.equal((await actionResult(A.c)).args[1], ACTION_RESULT.OK);
    await sleep(50);
    assert.equal(seen.caps, 1, 'bus social:caps → onCaps');

    s.app.get('sessions').end(sess(s, A), 'test');
    await sleep(50);
    assert.equal(seen.leave, 1, 'player:leave → onLeave');
  } finally { await s.app.stop(); }
});

test('trần báo cáo/giờ: quá REPORT_PLAYER_PER_H → RATE và không lưu thêm', async () => {
  const s = await bootCore();
  try {
    const db = s.app.db;
    const now = fakeClock(Date.now());
    const chat = createChat({ db, now, bus: recordingBus(), config: { social: { reportPlayerPerH: 1 } } });
    await chat.init();
    const rep = await makeAccount(db, 'NguoiBao#9001');
    const t1 = await makeAccount(db, 'Dich1#9001');
    const t2 = await makeAccount(db, 'Dich2#9001');
    const R = session(rep, 'NguoiBao#9001');

    assert.equal((await chat.report(R, t1, REPORT_REASON.HARASSMENT, 0)).code, REPORT_CODE.OK);
    now.advance(11_000);
    assert.equal((await chat.report(R, t2, REPORT_REASON.HARASSMENT, 0)).code, REPORT_CODE.RATE);
    const n = (await db.query('SELECT count(*)::int AS n FROM reports WHERE reporter_id = $1', [rep])).rows[0].n;
    assert.equal(n, 1, 'báo cáo bị trần giờ chặn không được ghi');
  } finally { await s.app.stop(); }
});
