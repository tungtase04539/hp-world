// D1-9 — bạn bè phía máy chủ (DOT1_SPEC §0.1, §2.7, §2.8, WP D1-9).
// Kiểm: hai dòng mỗi tình bạn + fno không dùng lại; trà đá (kể cả lời mời "CÂM" của ma trận tuổi không lộ gì);
// mã kết bạn (chuẩn hoá, dùng một lần, xác nhận của trẻ, trần bạn nhỏ, khoá nhập sai); hiện diện ONLINE/OFFLINE/AREA;
// chặn → bỏ kết bạn; hạ nhóm tuổi chỉ xoá tình bạn trà đá; tài khoản bia mộ = không tồn tại.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, guest, connectPlayer, sleep, post } from './core_util.mjs';
import { getJson } from './helpers/client.mjs';
import { ACTION, ACTION_RESULT, CAPS, EVENT, FRIEND_KIND, S2C, TEA_KIND, API_ERR } from '../../js/shared/protocol.js';
import { SPAWNS } from '../../js/shared/spawns.js';

const OPERA = SPAWNS[0];
const actionResult = (c, ms = 5000) => c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.ACTION_RESULT, ms);
const friendEvent = (c, kind, ms = 5000) => c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.FRIEND && m.args[0] === kind, ms);
const teaEvent = (c, kind, ms = 5000) => c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.TEA && m.args[0] === kind, ms);
const bearer = (tokens) => ({ authorization: 'Bearer ' + tokens.accessToken });

async function placed(s, nick, x, z, extra = {}) {
  const g = await guest(s, nick, extra);
  await s.app.db.query('UPDATE characters SET pos_x = $1, pos_z = $2, yaw = 0 WHERE account_id = $3', [x, z, g.account.id]);
  return g;
}
const sess = (s, g) => s.app.get('sessions').get(g.account.id);
async function withCaps(c) {
  c.action(1, ACTION.CAPS, 0, CAPS.SOCIAL1);
  assert.equal((await actionResult(c)).args[1], ACTION_RESULT.OK);
}
const createCode = async (s, tokens) => {
  const r = await post(s, '/v1/friends/code', {}, bearer(tokens));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body;
};
const redeem = (s, tokens, body) => post(s, '/v1/friends/redeem', body, bearer(tokens));

test('dịch vụ bạn bè: HAI dòng mỗi tình bạn, fno tăng dần không dùng lại, list/isFriend đọc được khi offline', async () => {
  const s = await bootCore();
  try {
    const A = await guest(s, 'AnBa');
    const B = await guest(s, 'Binh');
    const f = s.app.get('friends');
    const r = await f.add(A.account.id, B.account.id, 'code');
    assert.equal(r.ok, true);
    assert.equal(r.fnoA, 1);
    assert.equal(r.fnoB, 1);
    const rows = (await s.app.db.query('SELECT account_id, friend_id, fno, via FROM friends ORDER BY account_id')).rows;
    assert.equal(rows.length, 2, 'mỗi chiều một dòng');
    assert.ok(rows.every((x) => x.via === 'code'));
    const la = await f.list(A.account.id);
    assert.equal(la.length, 1);
    assert.equal(la[0].friendId, B.account.id);
    assert.equal(la[0].fno, 1);
    // Chưa có phiên → KHÔNG có bộ nhớ đệm: hàm đồng bộ trả mặc định an toàn, hàm async đọc CSDL.
    assert.equal(f.fnoOf(A.account.id, B.account.id), 0, 'không online → fnoOf = 0 (đóng an toàn)');
    assert.equal(f.byFno(A.account.id, 1), null);
    // vòng sửa 1: chưa nạp = ĐÓNG (không lộ hiện diện, không giao lời mời) — spec §2 đã sửa theo phát hiện phản biện
    assert.deepEqual(f.prefsOf(A.account.id), { showArea: false, showOnline: false, teaInvites: false });
    assert.equal(await f.isFriend(A.account.id, B.account.id), true);
    assert.equal(await f.isFriend(B.account.id, A.account.id), true);
    assert.equal((await f.add(A.account.id, B.account.id, 'code')).error, 'friend_exists');
    assert.equal(await f.remove(A.account.id, B.account.id), true);
    assert.equal(await f.isFriend(A.account.id, B.account.id), false);
    const again = await f.add(A.account.id, B.account.id, 'code');
    assert.equal(again.ok, true);
    assert.equal(again.fnoA, 2, 'friend_seq không bao giờ dùng lại số cũ');
    assert.equal(again.fnoB, 2);
  } finally { await s.app.stop(); }
});

test('trà đá: 18+ ↔ 18+ đứng gần → mời/nhận lời, bạn bè hai chiều, cả hai "cụng ly"', async () => {
  const s = await bootCore({ SOCIAL_TEA_GAP_S: '0' });
  try {
    const A = await connectPlayer(s, 'TraA', { auth: await placed(s, 'TraA', OPERA.x, OPERA.z) });
    const B = await connectPlayer(s, 'TraB', { auth: await placed(s, 'TraB', OPERA.x + 1, OPERA.z) });
    await sleep(150);
    await withCaps(A.c);
    await withCaps(B.c);
    assert.equal(sess(s, A).trust.level, 2, 'bootCore hạ ngưỡng: tài khoản 18+ đạt mức 2 ngay');

    A.c.action(2, ACTION.TEA_INVITE, B.welcome.netId);
    assert.equal((await actionResult(A.c)).args[1], ACTION_RESULT.OK);
    const inv = await teaEvent(B.c, TEA_KIND.INVITE);
    assert.equal(inv.args[1], A.welcome.netId);
    assert.ok(inv.args[2] > 0);

    B.c.action(3, ACTION.TEA_ANSWER, inv.args[2], 1);
    assert.equal((await actionResult(B.c)).args[1], ACTION_RESULT.OK);
    const accB = await teaEvent(B.c, TEA_KIND.ACCEPTED);
    const accA = await teaEvent(A.c, TEA_KIND.ACCEPTED);
    assert.equal(accB.args[1], A.welcome.netId);
    assert.equal(accA.args[1], B.welcome.netId);

    // cử chỉ 22 (cụng ly) cho cả hai — D1-8 chưa đăng ký play() nên chính friends phát EVENT EMOTE.
    for (const c of [A.c, B.c]) {
      const e1 = await c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.EMOTE, 3000);
      const e2 = await c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.EMOTE, 3000);
      assert.deepEqual([e1.args[1], e2.args[1]], [22, 22]);
    }
    const rows = (await s.app.db.query('SELECT via FROM friends')).rows;
    assert.equal(rows.length, 2);
    assert.ok(rows.every((r) => r.via === 'tea'));
  } finally { await s.app.stop(); }
});

test('trà đá: ma trận tuổi → OK nhưng lời mời CÂM, người nhận không nhận gì, đếm cho quản trị', async () => {
  const s = await bootCore({ SOCIAL_TEA_GAP_S: '0' });
  try {
    const A = await connectPlayer(s, 'NguoiLon', { auth: await placed(s, 'NguoiLon', OPERA.x, OPERA.z) });
    const B = await connectPlayer(s, 'BeNho', { auth: await placed(s, 'BeNho', OPERA.x + 1, OPERA.z, { ageBand: '14-15' }) });
    await sleep(150);
    await withCaps(A.c);
    await withCaps(B.c);

    A.c.action(2, ACTION.TEA_INVITE, B.welcome.netId);
    assert.equal((await actionResult(A.c)).args[1], ACTION_RESULT.OK, 'người mời KHÔNG biết mình bị ma trận chặn');
    await sleep(350);
    assert.equal(B.c.drain(S2C.EVENT).filter((m) => m.type === EVENT.TEA).length, 0, 'lời mời câm không tới người nhận');

    const blocked = s.app.get('friends').matrixBlocked().filter((x) => x.accountId === A.account.id);
    assert.equal(blocked.length, 1);
    assert.equal(blocked[0].count, 1);
    // và CSDL không có tình bạn nào
    assert.equal((await s.app.db.query('SELECT 1 FROM friends')).rows.length, 0);
  } finally { await s.app.stop(); }
});

test('mã kết bạn: tạo/nhập có chuẩn hoá, dùng một lần; 5 lần sai/giờ → khoá nhập 429', async () => {
  const s = await bootCore();
  try {
    const A = await guest(s, 'MaA');
    const B = await guest(s, 'MaB');
    const made = await createCode(s, A);
    assert.match(made.code, /^[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    const norm = made.code.replace('-', '');
    const digits = [...norm].filter((ch) => ch >= '0' && ch <= '9').length;
    assert.ok(digits >= 2 && 8 - digits >= 2, 'mã có ≥ 2 chữ số và ≥ 2 chữ cái');
    assert.ok(new Date(made.expiresAt).getTime() > Date.now());

    // chuẩn hoá: chữ thường, khoảng trắng, I/L/O (Crockford) — dùng đúng mã đã đổi dạng
    const messy = ' ' + made.code.toLowerCase().replace('-', ' - ') + ' ';
    const ok = await redeem(s, B, { code: messy });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.equal(ok.body.friend.via, 'code');
    assert.equal(ok.body.friend.fno, 1);
    assert.equal(ok.body.friend.displayName.length > 0, true);

    // mã đã dùng → 404 (và KHÔNG tiêu được lần hai)
    const again = await redeem(s, B, { code: made.code });
    assert.equal(again.status, 404);
    assert.equal(again.body.error, API_ERR.FRIEND_CODE_INVALID);

    // 5 lần SAI trong giờ → lần thứ 6 bị khoá 429 dù mã đúng
    const C = await guest(s, 'MaC');
    const made2 = await createCode(s, A);
    for (let i = 0; i < 5; i++) {
      const bad = await redeem(s, C, { code: 'ZZZZZZZZ' });
      assert.equal(bad.status, 404, `lần sai ${i + 1}`);
    }
    const locked = await redeem(s, C, { code: made2.code });
    assert.equal(locked.status, 429);
    assert.equal(locked.body.error, API_ERR.RATE_LIMITED);
    const row = await s.app.db.one('SELECT count(*) FILTER (WHERE used_at IS NULL)::int AS unused FROM friend_codes');
    assert.equal(row.unused, 1, 'chỉ mã đầu bị dùng; mã đúng không bị tiêu khi người nhập đang bị khoá');
  } finally { await s.app.stop(); }
});

test('mã: trẻ dưới 18 nhập mã của 18+ phải xác nhận; mã không bị tiêu trước khi xác nhận', async () => {
  const s = await bootCore();
  try {
    const A = await guest(s, 'NguoiLonMa');
    const B = await guest(s, 'TreMa', { ageBand: '14-15' });
    const made = await createCode(s, A);
    const first = await redeem(s, B, { code: made.code });
    assert.equal(first.status, 409);
    assert.equal(first.body.error, API_ERR.FRIEND_CONFIRM);
    assert.equal(first.body.adult, true);
    const row = await s.app.db.one('SELECT used_at FROM friend_codes');
    assert.equal(row.used_at, null, 'mã chưa bị tiêu khi chờ xác nhận');
    assert.equal((await s.app.db.query('SELECT 1 FROM friends')).rows.length, 0);

    const second = await redeem(s, B, { code: made.code, confirm: true });
    assert.equal(second.status, 200, JSON.stringify(second.body));
    assert.equal(second.body.friend.via, 'code');
    assert.equal((await s.app.db.query('SELECT 1 FROM friends')).rows.length, 2);
  } finally { await s.app.stop(); }
});

test('mã: trần bạn nhỏ của tài khoản 18+ (SOCIAL_CODE_MINOR_FRIENDS_MAX) → 403', async () => {
  const s = await bootCore({ SOCIAL_CODE_MINOR_FRIENDS_MAX: '1' });
  try {
    const A = await guest(s, 'NguoiLon2');
    const B = await guest(s, 'Tre1', { ageBand: '14-15' });
    const C = await guest(s, 'Tre2', { ageBand: '12-13' });
    const c1 = await createCode(s, A);
    assert.equal((await redeem(s, B, { code: c1.code, confirm: true })).status, 200);
    const c2 = await createCode(s, A);
    const r = await redeem(s, C, { code: c2.code, confirm: true });
    assert.equal(r.status, 403);
    assert.equal(r.body.error, API_ERR.FRIEND_DENIED);
    const n = (await s.app.db.one('SELECT count(*)::int AS n FROM friends WHERE account_id = $1', [A.account.id])).n;
    assert.equal(n, 1, 'trần đếm trong cùng giao dịch, không thêm dòng thứ hai');
    const codes = await s.app.db.one('SELECT count(*) FILTER (WHERE used_at IS NULL)::int AS unused FROM friend_codes');
    assert.equal(codes.unused, 1, 'mã bị từ chối vì trần KHÔNG bị tiêu (giao dịch cuộn lại)');
  } finally { await s.app.stop(); }
});

test('mã: tài khoản bia mộ (status = deleted) = không tồn tại', async () => {
  const s = await bootCore();
  try {
    const A = await guest(s, 'Bia');
    const B = await guest(s, 'NguoiNhap');
    const made = await createCode(s, A);
    await s.app.db.query("UPDATE accounts SET status = 'deleted' WHERE id = $1", [A.account.id]);
    const r = await redeem(s, B, { code: made.code });
    assert.equal(r.status, 404);
    assert.equal(r.body.error, API_ERR.FRIEND_CODE_INVALID);
    const row = await s.app.db.one('SELECT used_at FROM friend_codes');
    assert.equal(row.used_at, null, 'mã của tài khoản đã xoá không bị tiêu — chỉ là không tồn tại');
  } finally { await s.app.stop(); }
});

test('công tắc SOCIAL_CODES tắt → 403 friend_denied cho cả tạo lẫn nhập', async () => {
  const s = await bootCore({ SOCIAL_CODES: 'false' });
  try {
    const A = await guest(s, 'CongTacA');
    const B = await guest(s, 'CongTacB');
    const made = await post(s, '/v1/friends/code', {}, bearer(A));
    assert.equal(made.status, 403);
    assert.equal(made.body.error, API_ERR.FRIEND_DENIED);
    const r = await redeem(s, B, { code: 'ABCD2345' });
    assert.equal(r.status, 403);
    assert.equal(r.body.error, API_ERR.FRIEND_DENIED);
  } finally { await s.app.stop(); }
});

test('hiện diện: bạn online nhận ONLINE/AREA/OFFLINE theo show_online', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'HienA', { auth: await placed(s, 'HienA', OPERA.x, OPERA.z) });
    const B = await connectPlayer(s, 'HienB', { auth: await placed(s, 'HienB', OPERA.x + 1, OPERA.z) });
    await sleep(150);
    await withCaps(A.c);
    await withCaps(B.c);
    const f = s.app.get('friends');
    await f.add(A.account.id, B.account.id, 'tea');
    await sleep(150);
    A.c.drain(S2C.EVENT);   // ADDED + ONLINE của lần kết bạn

    // B thoát HẲN → A nhận OFFLINE (fno = số A dùng cho B)
    s.app.get('sessions').end(sess(s, B), 'test');
    const off = await friendEvent(A.c, FRIEND_KIND.OFFLINE);
    assert.deepEqual(off.args, [FRIEND_KIND.OFFLINE, 1, 0]);

    // B vào lại (phiên mới) → A nhận ONLINE kèm khu (18+, show_area mặc định bật; gần Quảng trường Nhà hát = 1)
    const B2 = await connectPlayer(s, 'HienB', { auth: B.tokens });
    await sleep(250);
    const on = await friendEvent(A.c, FRIEND_KIND.ONLINE);
    assert.equal(on.args[0], FRIEND_KIND.ONLINE);
    assert.equal(on.args[1], 1, 'fno = số A dùng cho B');
    assert.ok(on.args[2] >= 1, 'B 18+ bật show_area → có khu');
    void B2;

    // B tắt "hiện trạng thái online" → A thấy OFFLINE ngay; bật lại → ONLINE ngay
    const p1 = await post(s, '/v1/friends/prefs', { showOnline: false }, bearer(B.tokens));
    assert.equal(p1.status, 200);
    assert.equal(p1.body.showOnline, false);
    assert.equal((await friendEvent(A.c, FRIEND_KIND.OFFLINE)).args[1], 1);
    const p2 = await post(s, '/v1/friends/prefs', { showOnline: true }, bearer(B.tokens));
    assert.equal(p2.status, 200);
    assert.equal((await friendEvent(A.c, FRIEND_KIND.ONLINE)).args[1], 1);

    // Bạn DƯỚI 16 online: có ONLINE nhưng khu LUÔN 0 (không bao giờ lộ nơi của trẻ).
    const C = await guest(s, 'HienC', { ageBand: '14-15' });
    await f.add(A.account.id, C.account.id, 'code');
    await sleep(150);
    A.c.drain(S2C.EVENT);
    const C1 = await connectPlayer(s, 'HienC', { auth: C });
    await sleep(300);
    const onC = await friendEvent(A.c, FRIEND_KIND.ONLINE);
    assert.equal(onC.args[1], 2);
    assert.equal(onC.args[2], 0, 'dưới 16: KHÔNG BAO GIỜ gửi khu');
    void C1;
  } finally { await s.app.stop(); }
});

test('chặn qua /v1/friends/block → chặn tài khoản + bỏ kết bạn cả hai dòng', async () => {
  const s = await bootCore();
  try {
    const A = await guest(s, 'ChanA');
    const B = await guest(s, 'ChanB');
    const f = s.app.get('friends');
    assert.equal((await f.add(A.account.id, B.account.id, 'code')).ok, true);
    const r = await post(s, '/v1/friends/block', { fno: 1 }, bearer(A));
    assert.equal(r.status, 200);
    assert.equal(r.body.ok, true);
    await sleep(300);
    assert.equal(await f.isFriend(A.account.id, B.account.id), false, 'bus block:set → bỏ kết bạn');
    const block = await s.app.db.one('SELECT kind FROM social_blocks WHERE account_id = $1 AND target_id = $2', [A.account.id, B.account.id]);
    assert.equal(block.kind, 'block');
  } finally { await s.app.stop(); }
});

test('hạ nhóm tuổi: xoá tình bạn TRÀ ĐÁ không còn hợp ma trận, giữ tình bạn qua MÃ', async () => {
  const s = await bootCore();
  try {
    const A = await guest(s, 'HaA', { ageBand: '14-15' });
    const B = await guest(s, 'HaB', { ageBand: '16-17' });
    const C = await guest(s, 'HaC');
    const D = await guest(s, 'HaD', { ageBand: '14-15' });
    const f = s.app.get('friends');
    assert.equal((await f.add(A.account.id, B.account.id, 'tea')).ok, true);
    assert.equal((await f.add(C.account.id, D.account.id, 'code')).ok, true);

    // A hạ 14-15 → 12-13: cách B (16-17) hai nhóm → tình bạn trà đá phải bị xoá.
    s.app.bus.emit('account:age_band', { accountId: A.account.id, band: '12-13' });
    await sleep(300);
    assert.equal(await f.isFriend(A.account.id, B.account.id), false);
    assert.equal(await f.isFriend(C.account.id, D.account.id), true, 'tình bạn qua mã giữ nguyên');
  } finally { await s.app.stop(); }
});

test('hạ nhóm tuổi KHI OFFLINE (POST /v1/account/age, không có phiên) vẫn xoá tình bạn trà đá không còn hợp ma trận', async () => {
  const s = await bootCore();
  try {
    const A = await guest(s, 'OfA', { ageBand: '16-17' });
    const B = await guest(s, 'OfB', { ageBand: '16-17' });
    const f = s.app.get('friends');
    assert.equal((await f.add(A.account.id, B.account.id, 'tea')).ok, true);
    const r = await post(s, '/v1/account/age', { accessToken: A.accessToken, ageBand: '12-13' });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    await sleep(300);
    assert.equal(await f.isFriend(A.account.id, B.account.id), false, '12-13 ↔ 16-17 qua trà đá phải bị xoá dù A không online');
  } finally { await s.app.stop(); }
});

test('GET /v1/friends: online trước rồi tên, dm đúng kênh, khu chỉ khi 16+ + show_area; dưới 16 showArea luôn false', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'DanhA', { auth: await placed(s, 'DanhA', OPERA.x, OPERA.z) });
    const B = await connectPlayer(s, 'DanhB', { auth: await placed(s, 'DanhB', OPERA.x + 1, OPERA.z) });
    const C = await guest(s, 'DanhC', { ageBand: '14-15' });
    await sleep(150);
    await withCaps(A.c);
    await withCaps(B.c);
    const f = s.app.get('friends');
    await f.add(A.account.id, B.account.id, 'tea');
    await f.add(A.account.id, C.account.id, 'code');
    await sleep(150);

    const r = await getJson(s.game + '/v1/friends', { headers: bearer(A.tokens) });
    assert.equal(r.status, 200);
    assert.equal(r.body.max, 200);
    assert.equal(r.body.friends.length, 2);
    const [first, second] = r.body.friends;
    assert.equal(first.fno, 1, 'B là bạn đầu tiên (online)');
    assert.equal(first.displayName, B.account.displayName);
    assert.equal(first.online, true);
    assert.equal(first.area, SPAWNS[0].id);
    assert.equal(first.dm, 'free', 'hai 18+ là bạn trà đá: chữ tự do trong DM được');
    assert.equal(second.displayName, C.account.displayName);
    assert.equal(second.online, false);
    assert.equal(second.area, null);
    assert.equal(second.dm, 'none', 'C không online → mức 0 → không DM');
    assert.deepEqual(r.body.prefs, { showArea: true, showOnline: true, teaInvites: true });

    // C dưới 16: showArea LUÔN false, không lưu true
    const p = await post(s, '/v1/friends/prefs', { showArea: true }, bearer(C));
    assert.equal(p.status, 200);
    assert.equal(p.body.showArea, false);
    const stored = await s.app.db.one('SELECT show_area FROM accounts WHERE id = $1', [C.account.id]);
    assert.equal(stored.show_area, false);
    const rc = await getJson(s.game + '/v1/friends', { headers: bearer(C) });
    assert.equal(rc.body.prefs.showArea, false);
  } finally { await s.app.stop(); }
});

test('trà đá: lời mời CÂM vẫn nhận EXPIRED sau TTL như bị lờ đi', async () => {
  const s = await bootCore({ SOCIAL_TEA_GAP_S: '0', SOCIAL_TEA_TTL_S: '10' });
  try {
    const A = await connectPlayer(s, 'ExpA', { auth: await placed(s, 'ExpA', OPERA.x, OPERA.z) });
    const B = await connectPlayer(s, 'ExpB', { auth: await placed(s, 'ExpB', OPERA.x + 1, OPERA.z, { ageBand: '14-15' }) });
    await sleep(150);
    await withCaps(A.c);
    await withCaps(B.c);
    A.c.action(2, ACTION.TEA_INVITE, B.welcome.netId);
    assert.equal((await actionResult(A.c)).args[1], ACTION_RESULT.OK);
    await sleep(250);
    assert.equal(B.c.drain(S2C.EVENT).filter((m) => m.type === EVENT.TEA).length, 0, 'lời mời câm');

    // Đẩy đồng hồ máy chủ qua TTL: lượt quét 1 s phải gửi EXPIRED cho NGƯỜI MỜI (không có sự kiện nào cho người nhận).
    const real = s.app.nowMs;
    s.app.nowMs = () => real() + 30_000;
    try {
      const exp = await teaEvent(A.c, TEA_KIND.EXPIRED, 4000);
      assert.equal(exp.args[1], B.welcome.netId);
      assert.ok(exp.args[2] > 0);
      assert.equal(B.c.drain(S2C.EVENT).filter((m) => m.type === EVENT.TEA).length, 0);
    } finally { s.app.nowMs = real; }
  } finally { await s.app.stop(); }
});

test('trần bạn SOCIAL_FRIENDS_MAX và ma trận của add()', async () => {
  const s = await bootCore({ SOCIAL_FRIENDS_MAX: '1' });
  try {
    const A = await guest(s, 'TranA');
    const B = await guest(s, 'TranB');
    const C = await guest(s, 'TranC');
    const f = s.app.get('friends');
    assert.equal((await f.add(A.account.id, B.account.id, 'code')).ok, true);
    assert.equal((await f.add(A.account.id, C.account.id, 'code')).error, 'friend_limit');
    // người chưa khai tuổi: không kết bạn bằng trà đá được (ma trận đóng)
    const D = await guest(s, 'ChuaKhai');
    await s.app.db.query('UPDATE accounts SET age_band = NULL WHERE id = $1', [D.account.id]);
    assert.equal((await f.add(B.account.id, D.account.id, 'tea')).error, 'friend_denied');
  } finally { await s.app.stop(); }
});
