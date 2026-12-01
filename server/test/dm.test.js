// D1-12 — Tin riêng (DOT1_SPEC §0.1 "Tin riêng (DM)", §2.8 "Kênh DM", WP D1-12).
// Kiểm: DM_OPEN chọn bạn theo fno; kênh DM giao đúng kênh 3 (from = fno của NGƯỜI NHẬN) + bản sao kênh 5 cho người
// gửi; thứ tự mã CHANNEL → NOT_FRIEND → OFFLINE → DM_DENIED → PRESET_ONLY → DM_DENIED; ma trận tuổi (18+ ↔ dưới 18
// chỉ câu soạn sẵn, kể cả khi kết bạn bằng mã); bạn bị chế tài giữa chừng; shadow-mute chỉ còn bản sao kênh 5;
// chat_log giữ to_account + x = z = NULL; báo cáo DM của người trong cuộc có bằng chứng, người ngoài thì không.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, guest, connectPlayer, post, sleep } from './core_util.mjs';
import { ACTION, ACTION_RESULT, CAPS, CHANNEL, CHAT_CODE, EVENT, REPORT_CODE, REPORT_REASON, S2C } from '../../js/shared/protocol.js';

const actionResult = (c, ms = 5000) => c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.ACTION_RESULT, ms);
const rejected = (c, ms = 5000) => c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.CHAT_REJECTED, ms);
const sess = (s, g) => s.app.get('sessions').get(g.account.id);
// Chế độ chậm của chat (1 tin / 5 s cho tài khoản chơi < 10 phút) không liên quan tới luật DM; nâng số giây chơi của
// phiên để một phép thử gửi được vài tin liên tiếp (đúng lối server/test/social_router.test.js).
const lift = (s, ...gs) => {
  for (const g of gs) { const x = sess(s, g); if (x) x.playSeconds = 3600; }
};
// MSG RIÊNG — một câu KHÔNG nằm trong 44 câu soạn sẵn (bộ lọc/quickchat không nhận ra), không có chi tiết cá nhân.
const FREE = 'Mình đang đứng ở bến Tam Bạc, cậu rảnh thì qua nhé';
const PRESET = 'Xin chào!';
const PRESET2 = 'Cảm ơn bạn!';

async function withCaps(c, label = 'CAPS') {
  c.action(1, ACTION.CAPS, 0, CAPS.SOCIAL1);
  const m = await actionResult(c).catch((e) => { throw new Error(`${label}/CAPS: ${e.message}`); });
  assert.equal(m.args[1], ACTION_RESULT.OK);
}
const dmOpen = async (c, fno, label = 'DM_OPEN') => {
  c.action(9, ACTION.DM_OPEN, fno, 0);
  const m = await actionResult(c).catch((e) => { throw new Error(`${label}: ${e.message}`); });
  return m.args[1];
};
const chatIn = (c, label, ms = 5000) => c.op(S2C.CHAT, ms).catch((e) => { throw new Error(`${label}: ${e.message}`); });
const rejectIn = (c, label, ms = 5000) => rejected(c, ms).catch((e) => { throw new Error(`${label}: ${e.message}`); });
async function befriend(s, a, b, via = 'code') {
  const r = await s.app.get('friends').add(a.account.id, b.account.id, via);
  assert.equal(r.ok, true, JSON.stringify(r));
  return r;
}
// Tài khoản với trần mức do chủ dự án đặt (đọc lúc admit) — dùng để dựng mức 1 / mức 0 mà không đợi 24 giờ.
async function capped(s, nick, cap, extra = {}) {
  const g = await guest(s, nick, extra);
  await s.app.db.query('UPDATE accounts SET trust_cap = $2 WHERE id = $1', [g.account.id, cap]);
  return g;
}

test('DM: người nhận đọc kênh 3 (from = fno của họ), người gửi đọc bản sao kênh 5, người ngoài không thấy gì, chat_log đúng cột', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'NguoiGui');
    const B = await connectPlayer(s, 'NguoiNhan');
    const C = await connectPlayer(s, 'NguoiNgoai');
    await sleep(200);
    lift(s, A, B, C);
    const f = await befriend(s, A, B);
    await withCaps(A.c); await withCaps(B.c); await withCaps(C.c);
    assert.equal(sess(s, A).trust.level, 2, 'bootCore hạ ngưỡng: tài khoản 18+ đạt mức 2 ngay');

    assert.equal(await dmOpen(A.c, f.fnoA), ACTION_RESULT.OK);
    A.c.chat(FREE, CHANNEL.DM);

    const got = await B.c.op(S2C.CHAT);
    assert.equal(got.channel, CHANNEL.DM);
    assert.equal(got.from, f.fnoB, 'from = SỐ BẠN mà NGƯỜI NHẬN dùng cho người gửi');
    assert.equal(got.text, FREE);
    const mine = await A.c.op(S2C.CHAT);
    assert.equal(mine.channel, CHANNEL.DM_SELF);
    assert.equal(mine.from, f.fnoA, 'from = số bạn mà NGƯỜI GỬI dùng cho người nhận');
    assert.equal(mine.text, FREE);
    assert.equal(mine.msgRef, got.msgRef, 'hai bản sao của cùng một tin');

    await sleep(250);
    assert.equal(C.c.drain(S2C.CHAT).length, 0, 'người ngoài (không phải bạn) không nhận tin riêng');

    await s.app.get('chat').flush();
    const row = await s.app.db.one('SELECT channel, account_id, to_account, x, z FROM chat_log WHERE ref = $1', [got.msgRef]);
    assert.equal(row,null,'D2: no ordinary DM words in DB');
    const ctx=await s.app.get('chat').context(A.account.id,got.msgRef,B.account.id);
    const line=ctx.find(l=>l.ref===got.msgRef);
    assert.ok(line);assert.equal(line.channel,CHANNEL.DM);assert.equal(line.text,FREE);
    assert.equal(line.x,undefined);assert.equal(line.z,undefined);
  } finally { await s.app.stop(); }
});

test('DM_OPEN: fno lạ → INVALID; chưa mở DM / mất tình bạn (bị chặn) → NOT_FRIEND', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'NguoiGui');
    const B = await connectPlayer(s, 'NguoiNhan');
    await sleep(200);
    lift(s, A, B);
    const f = await befriend(s, A, B);
    await withCaps(A.c); await withCaps(B.c);

    assert.equal(await dmOpen(A.c, 999), ACTION_RESULT.INVALID, 'fno không phải bạn của mình');
    assert.equal(await dmOpen(A.c, 0), ACTION_RESULT.INVALID);
    A.c.chat(PRESET, CHANNEL.DM);
    assert.equal((await rejected(A.c)).args[0], CHAT_CODE.NOT_FRIEND, 'chưa chọn người nhận bằng DM_OPEN');

    assert.equal(await dmOpen(A.c, f.fnoA), ACTION_RESULT.OK);
    // chặn = bỏ kết bạn (§0.1) → tin kế tiếp là NOT_FRIEND, không phải "đã chặn"
    await s.app.get('chat').setBlock(A.account.id, B.account.id, true, 'block');
    await sleep(100);
    A.c.chat(PRESET, CHANNEL.DM);
    assert.equal((await rejected(A.c)).args[0], CHAT_CODE.NOT_FRIEND);
  } finally { await s.app.stop(); }
});

test('DM: bạn offline, tiếp quản bằng kết nối chưa CAPS → OFFLINE; tắt showOnline → OFFLINE', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'NguoiGui');
    const Bt = await guest(s, 'NguoiNhan');
    await sleep(150);
    lift(s, A);
    const f = await befriend(s, A, Bt);
    await withCaps(A.c);
    assert.equal(await dmOpen(A.c, f.fnoA), ACTION_RESULT.OK);

    // (a) người nhận chưa vào game
    A.c.chat(PRESET, CHANNEL.DM);
    assert.equal((await rejected(A.c)).args[0], CHAT_CODE.OFFLINE);

    // (b) vào game + CAPS → tin đi
    const B = await connectPlayer(s, 'NguoiNhan', { auth: Bt });
    await sleep(200);
    await withCaps(B.c);
    A.c.chat(PRESET, CHANNEL.DM);
    assert.equal((await B.c.op(S2C.CHAT)).channel, CHANNEL.DM);

    // (c) tiếp quản bằng client cũ: attach đặt lại CAPS = 0 → OFFLINE (§0.5)
    const B2 = await connectPlayer(s, 'NguoiNhan', { auth: Bt });
    await sleep(250);
    assert.equal(sess(s, Bt).caps, 0, 'kết nối mới chưa gửi CAPS');
    A.c.chat(PRESET, CHANNEL.DM);
    assert.equal((await rejected(A.c)).args[0], CHAT_CODE.OFFLINE);
    assert.equal(B2.c.drain(S2C.CHAT).length, 0);

    // (d) người nhận tự ẩn trạng thái online (route HTTP thật → bộ nhớ đệm RAM của tài khoản online đổi ngay)
    await withCaps(B2.c);
    const prefs = await post(s, '/v1/friends/prefs', { showOnline: false },
      { authorization: 'Bearer ' + Bt.accessToken });
    assert.equal(prefs.status, 200);
    A.c.chat(PRESET, CHANNEL.DM);
    assert.equal((await rejected(A.c)).args[0], CHAT_CODE.OFFLINE, 'show_online = false → bạn thấy "không trực tuyến"');
  } finally { await s.app.stop(); }
});

test('DM: công tắc SOCIAL_DM tắt lúc chạy → CHANNEL', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'NguoiGui');
    const B = await connectPlayer(s, 'NguoiNhan');
    await sleep(200);
    lift(s, A, B);
    const f = await befriend(s, A, B);
    await withCaps(A.c); await withCaps(B.c);
    assert.equal(await dmOpen(A.c, f.fnoA), ACTION_RESULT.OK);

    await s.app.get('trust').setSwitch('dm', false, 'test');
    A.c.chat(PRESET, CHANNEL.DM);
    assert.equal((await rejected(A.c)).args[0], CHAT_CODE.CHANNEL, 'công tắc khẩn thắng mọi thứ');
    assert.equal(B.c.drain(S2C.CHAT).length, 0);
    await sleep(2100);   // Opus: §0.1 — công tắc tắt thì ACTION tương ứng (DM_OPEN) cũng DENIED
    assert.equal(await dmOpen(A.c, f.fnoA), ACTION_RESULT.DENIED);

    await s.app.get('trust').setSwitch('dm', true, 'test');
    assert.equal(await dmOpen(A.c, f.fnoA), ACTION_RESULT.OK);
    A.c.chat(PRESET, CHANNEL.DM);
    assert.equal((await B.c.op(S2C.CHAT)).channel, CHANNEL.DM);
  } finally { await s.app.stop(); }
});

test('DM: người gửi mức 1 → chữ tự do PRESET_ONLY, câu soạn sẵn vẫn tới; bạn mức 0 → DM_DENIED', async () => {
  const s = await bootCore();
  try {
    const Ak = await capped(s, 'NguoiQuen', 1);                    // NGƯỜI GỬI mức 1
    const B0 = await capped(s, 'NguoiMoi', 0);                     // BẠN mức 0
    const B = await connectPlayer(s, 'NguoiPho');                  // bạn mức 2
    const A = await connectPlayer(s, 'NguoiQuen', { auth: Ak });
    const Zero = await connectPlayer(s, 'NguoiMoi', { auth: B0 });
    await sleep(200);
    lift(s, A);
    const fAB = await befriend(s, A, B);
    const fAZ = await befriend(s, A, Zero);
    await withCaps(A.c, 'A'); await withCaps(B.c, 'B'); await withCaps(Zero.c, 'Zero');
    assert.equal(sess(s, Ak).trust.level, 1);
    assert.equal(sess(s, B0).trust.level, 0);

    // mức 1: câu soạn sẵn đi, chữ tự do bị chặn ở cổng PRESET_ONLY (9) — người nhận mức mấy không đổi luật này
    assert.equal(await dmOpen(A.c, fAB.fnoA, 'open A→B'), ACTION_RESULT.OK);
    A.c.chat(FREE, CHANNEL.DM);
    assert.equal((await rejectIn(A.c, 'A free text')).args[0], CHAT_CODE.PRESET_ONLY);
    A.c.chat(PRESET, CHANNEL.DM);
    assert.equal((await chatIn(B.c, 'B nhận preset')).text, PRESET);

    // bạn mức 0 (canDm cần CẢ HAI mức ≥ 1) → DM_DENIED (12)
    assert.equal(await dmOpen(A.c, fAZ.fnoA, 'open A→Zero'), ACTION_RESULT.OK);
    A.c.chat(PRESET, CHANNEL.DM);
    assert.equal((await rejectIn(A.c, 'A→Zero')).args[0], CHAT_CODE.DM_DENIED);
    assert.equal(Zero.c.drain(S2C.CHAT).length, 0);
  } finally { await s.app.stop(); }
});

test('DM: 18+ ↔ 16-17 và 18+ ↔ 14-15 qua mã → chỉ câu soạn sẵn; hai 16-17 gõ chữ tự do được', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'NguoiLon');                                  // 18+
    const Bt = await guest(s, 'MuoiSau', { ageBand: '16-17' });
    const Ct = await guest(s, 'MuoiBon', { ageBand: '14-15' });
    const Dt = await guest(s, 'MuoiSau2', { ageBand: '16-17' });
    const B = await connectPlayer(s, 'MuoiSau', { auth: Bt });
    const C = await connectPlayer(s, 'MuoiBon', { auth: Ct });
    const D = await connectPlayer(s, 'MuoiSau2', { auth: Dt });
    await sleep(200);
    lift(s, A, D);
    await withCaps(A.c, 'A'); await withCaps(B.c, 'B'); await withCaps(C.c, 'C'); await withCaps(D.c, 'D');
    // người lớn ↔ trẻ: chỉ kết bạn được bằng MÃ (ma trận trà đá chặn)
    const fAB = await befriend(s, A, B, 'code');
    const fAC = await befriend(s, A, C, 'code');
    const fDB = await befriend(s, D, B, 'tea');                                     // 16-17 ↔ 16-17

    assert.equal(await dmOpen(A.c, fAB.fnoA, 'open A→B'), ACTION_RESULT.OK);
    A.c.chat(PRESET, CHANNEL.DM);
    assert.equal((await chatIn(B.c, 'B nhận preset')).text, PRESET, 'câu soạn sẵn luôn được khi hai bên được DM');
    A.c.chat(FREE, CHANNEL.DM);
    assert.equal((await rejectIn(A.c, 'A→B free')).args[0], CHAT_CODE.DM_DENIED, '18+ ↔ 16-17 LUÔN chỉ câu soạn sẵn, kể cả qua mã');

    assert.equal(await dmOpen(A.c, fAC.fnoA, 'open A→C'), ACTION_RESULT.OK);
    A.c.chat(PRESET2, CHANNEL.DM);                    // câu khác PRESET: cổng chống lặp tin của chat không chặn
    assert.equal((await chatIn(C.c, 'C nhận preset')).text, PRESET2);
    A.c.chat(FREE, CHANNEL.DM);
    assert.equal((await rejectIn(A.c, 'A→C free')).args[0], CHAT_CODE.DM_DENIED, '18+ ↔ 14-15 cũng vậy');

    // hai 16-17 (cùng phía tuổi 18) gõ chữ tự do được — kể cả tình bạn trà đá
    assert.equal(await dmOpen(D.c, fDB.fnoA, 'open D→B'), ACTION_RESULT.OK);
    D.c.chat(FREE, CHANNEL.DM);
    assert.equal((await chatIn(B.c, 'B nhận free từ D')).text, FREE);
  } finally { await s.app.stop(); }
});

test('DM: mã trao tay gõ trong tin riêng bị bộ lọc chat chặn (PERSONAL_INFO, 10) — không tới người nhận', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'NguoiGui');
    const B = await connectPlayer(s, 'NguoiNhan');
    await sleep(200);
    lift(s, A);
    const f = await befriend(s, A, B);
    await withCaps(A.c); await withCaps(B.c);
    assert.equal(await dmOpen(A.c, f.fnoA), ACTION_RESULT.OK);

    // Dạng mã 8 ký tự Crockford "XXXX-XXXX" (có ≥ 2 số, ≥ 2 chữ, không phải 4 chữ + 4 số) — D1-1 nhận ra ở MỌI kênh.
    A.c.chat('Mã của mình là AB2C-3DEF nhé', CHANNEL.DM);
    assert.equal((await rejectIn(A.c, 'code in DM')).args[0], CHAT_CODE.PERSONAL_INFO);
    assert.equal(CHAT_CODE.PERSONAL_INFO, 10);
    await sleep(250);
    assert.equal(B.c.drain(S2C.CHAT).length, 0);
  } finally { await s.app.stop(); }
});

test('DM: bạn bị mute giữa chừng → DM_DENIED ngay tin kế tiếp', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'NguoiGui');
    const B = await connectPlayer(s, 'NguoiNhan');
    await sleep(200);
    lift(s, A);
    const f = await befriend(s, A, B);
    await withCaps(A.c); await withCaps(B.c);
    assert.equal(await dmOpen(A.c, f.fnoA), ACTION_RESULT.OK);
    A.c.chat(PRESET, CHANNEL.DM);
    assert.equal((await B.c.op(S2C.CHAT)).text, PRESET);

    await s.app.get('chat').sanction({ accountId: B.account.id, kind: 'mute', ms: 60_000 });
    await sleep(150);                                    // để trust.reload của B chạy xong (bus 'sanction')
    A.c.chat(PRESET, CHANNEL.DM);
    assert.equal((await rejected(A.c)).args[0], CHAT_CODE.DM_DENIED, 'chế tài trên BẠN áp ngay, không đợi tin sau');
    assert.equal(B.c.drain(S2C.CHAT).length, 0);
  } finally { await s.app.stop(); }
});

test('DM: shadow-mute → người nhận KHÔNG BAO GIỜ thấy tin, chỉ người gửi còn bản sao kênh 5', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'NguoiBiChe');
    const B = await connectPlayer(s, 'NguoiNhan');
    await sleep(200);
    lift(s, A);
    const f = await befriend(s, A, B);
    await withCaps(A.c); await withCaps(B.c);
    assert.equal(await dmOpen(A.c, f.fnoA), ACTION_RESULT.OK);

    // `shadow = true` là điều chat.handle trả về cho người bị shadow-mute (§2.8 "Kênh DM": shadow → chỉ bản sao
    // kênh 5). Kiểm đúng phần việc của kênh DM: MỘT bản sao kênh 5 cho người gửi, KHÔNG một byte nào cho người nhận.
    const ch = s.app.get('social').channelFor(CHANNEL.DM);
    assert.equal(typeof ch.deliver, 'function');
    const n = ch.deliver(sess(s, A), { to: B.account.id }, { text: PRESET, shadow: true, ref: 4242 });
    assert.equal(n, 1, 'chỉ bản sao của người gửi');
    const mine = await chatIn(A.c, 'A self copy (shadow)');
    assert.equal(mine.channel, CHANNEL.DM_SELF, 'người bị shadow vẫn thấy tin của mình như bình thường');
    assert.equal(mine.from, f.fnoA);
    assert.equal(mine.msgRef, 4242);
    assert.equal(mine.text, PRESET);
    await sleep(250);
    assert.equal(B.c.drain(S2C.CHAT).length, 0, 'shadow-mute: người nhận KHÔNG BAO GIỜ thấy tin');

    // Một chế tài shadow ĐANG hiệu lực đưa mức về 0 (thang tin cậy §0.1: "không sạch"), nên tin SAU ĐÓ đi qua
    // đường thường bị chặn ở cổng canDm — đúng thứ tự CHANNEL/11/13/12 của §2.8.
    await s.app.get('chat').sanction({ accountId: A.account.id, kind: 'shadow', ms: 60_000 });
    await sleep(150);
    assert.equal(sess(s, A).trust.level, 0);
    A.c.chat(PRESET2, CHANNEL.DM);
    assert.equal((await rejected(A.c)).args[0], CHAT_CODE.DM_DENIED);
    assert.equal(B.c.drain(S2C.CHAT).length, 0);
  } finally { await s.app.stop(); }
});

test('DM: báo cáo của người nhận có bằng chứng; người ngoài trỏ cùng msgRef thì không', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'NguoiGui');
    const B = await connectPlayer(s, 'NguoiNhan');
    const C = await connectPlayer(s, 'NguoiNgoai');
    await sleep(200);
    lift(s, A);
    const f = await befriend(s, A, B);
    await withCaps(A.c); await withCaps(B.c); await withCaps(C.c);
    assert.equal(await dmOpen(A.c, f.fnoA), ACTION_RESULT.OK);
    A.c.chat(FREE, CHANNEL.DM);
    const got = await B.c.op(S2C.CHAT);

    // người trong cuộc: targetNetId 0 + chatRef → máy chủ tra ra người gửi dòng DM
    B.c.report(0, REPORT_REASON.HARASSMENT, got.msgRef);
    const rB = await B.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.REPORT_RESULT);
    assert.equal(rB.args[0], REPORT_CODE.OK);
    const ins = await s.app.db.one('SELECT target_id, evidence, context FROM reports ORDER BY at DESC LIMIT 1');
    assert.equal(ins.target_id, A.account.id);
    assert.equal(ins.evidence, true, 'người nhận dòng DM là người trong cuộc');
    assert.ok(ins.context.some((l) => l.ref === got.msgRef && l.mark === true), 'dòng DM là mỏ neo ngữ cảnh');

    // người ngoài trỏ cùng msgRef → máy chủ KHÔNG tra ra đích (chỉ người trong cuộc mới tra được) → UNKNOWN_TARGET
    // và không có báo cáo nào được ghi thêm: tin riêng của người khác không thành bằng chứng.
    C.c.report(0, REPORT_REASON.HARASSMENT, got.msgRef);
    const rC = await C.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.REPORT_RESULT);
    assert.equal(rC.args[0], REPORT_CODE.UNKNOWN_TARGET);
    const n = await s.app.db.one('SELECT count(*)::int AS n FROM reports');
    assert.equal(n.n, 1, 'không có báo cáo thứ hai');
  } finally { await s.app.stop(); }
});
