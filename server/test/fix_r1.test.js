// Đợt 1 — vòng sửa 1 (22/10/2026): một test hồi quy cho mỗi phát hiện đã xác nhận ở phía máy chủ.
//   emote lặp cạnh người lạ · link hẹn chính xác (hạ tuổi, chặn) · tìm chat quản trị · ngữ cảnh báo cáo có kênh ·
//   chặn sau khi mời trà đá · trần CCU khi vào bằng #khu= · giây đứng yên qua nhiều lần ghi · /v1/friends/block đóng ·
//   prefs chưa nạp = đóng · DM theo bộ chặn trong RAM · giới hạn tốc độ /v1/friends/prefs · LOOK của chính mình sau CAPS.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, guest, connectPlayer, joinTicket, post, sleep } from './core_util.mjs';
import { makeAccount, rawRequest } from './helpers/safety.mjs';
import { createEmote } from '../src/social/emote.js';
import { createTrust } from '../src/social/trust.js';
import { ACTION, ACTION_RESULT, CAPS, CHANNEL, CHAT_CODE, EVENT, REPORT_CODE, REPORT_REASON, S2C, TEA_KIND } from '../../js/shared/protocol.js';
import { MODE } from '../../js/shared/constants.js';
import { SPAWNS } from '../../js/shared/spawns.js';

const BEARER = (t) => ({ authorization: 'Bearer ' + t.accessToken, 'content-type': 'application/json' });
const OPERA = SPAWNS.find((x) => x.id === 'opera');
const GA = SPAWNS.find((x) => x.id === 'ga');
const ar = (c, ms = 5000) => c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.ACTION_RESULT, ms);
const caps = async (c) => { c.action(1, ACTION.CAPS, 0, CAPS.SOCIAL1); assert.equal((await ar(c)).args[1], ACTION_RESULT.OK); };
const place = (s, g, p) => s.app.db.query('UPDATE characters SET pos_x = $1, pos_z = $2, yaw = $3 WHERE account_id = $4', [p.x, p.z, p.yaw || 0, g.account.id]);

// ---- emote: a looping emote next to a stranger ----------------------------------------------------------------------
function emoteRig(friendPairs = []) {
  let T = 1_000_000;
  const sent = [];
  const mk = (id, x) => ({ accountId: 'acc' + id, state: 'active', conn: { send: (b) => sent.push([id, b]) },
    entity: { netId: id, x, z: 0, mode: MODE.WALK, appearance: new Uint8Array(8) } });
  const all = [];
  const social = {
    sessionsNear: (x, z, r, fn) => { for (const s of all) if (Math.hypot(s.entity.x - x, s.entity.z - z) <= r) fn(s); },
    blocked: () => false, send: (s, b) => s.conn.send(b),
  };
  const friends = { fnoOf: (a, b) => (friendPairs.some(([p, q]) => (p === a && q === b) || (p === b && q === a)) ? 1 : 0) };
  const app = { nowMs: () => T, has: (n) => n === 'friends', get: () => friends };
  const em = createEmote({ app, social });
  return { em, mk, all, adv: (ms) => { T += ms; }, now: () => T };
}
const DANCE = 6;

test('vòng sửa 1 — emote: gửi lại cùng cử chỉ lặp mỗi 9 s cạnh người lạ vẫn bị dừng, rồi bị từ chối 60 s', () => {
  const { em, mk, all, adv } = emoteRig();
  const h = mk(1, 0), kid = mk(2, 0.5);
  all.push(h, kid); em.onAdmit(h, {}); em.onAdmit(kid, {});
  assert.equal(em.handleEmote(h, { type: ACTION.EMOTE, arg: DANCE }), ACTION_RESULT.OK);
  let refused = 0;
  for (let sec = 1; sec <= 40; sec++) {
    adv(1000);
    em.onState(h);
    if (sec % 9 === 0 && em.handleEmote(h, { type: ACTION.EMOTE, arg: DANCE }) === ACTION_RESULT.RATE) refused++;
  }
  assert.equal(h.emote.loopId, 0, 'cử chỉ lặp đã bị máy chủ dừng');
  assert.ok(refused >= 2, 'trong 60 s sau khi bị dừng, gửi lại cử chỉ lặp cạnh người lạ bị RATE');
  // cử chỉ một lần vẫn được (không phải cử chỉ lặp)
  adv(2000);
  assert.equal(em.handleEmote(h, { type: ACTION.EMOTE, arg: 1 }), ACTION_RESULT.OK);
});

test('vòng sửa 1 — emote: client không gửi STATE vẫn bị dừng nhờ lượt quét 1 s; bạn bè thì không', () => {
  const { em, mk, all, adv } = emoteRig([['acc3', 'acc5']]);
  const h = mk(3, 0), kid = mk(4, 0.6);
  all.push(h, kid); em.onAdmit(h, {}); em.onAdmit(kid, {});
  em.handleEmote(h, { type: ACTION.EMOTE, arg: DANCE });
  for (let i = 0; i < 12; i++) { adv(1000); em.sweepLoops(); }
  assert.equal(h.emote.loopId, 0, 'không STATE nào nhưng vẫn bị dừng sau > 10 s');

  const { em: em2, mk: mk2, all: all2, adv: adv2 } = emoteRig([['acc5', 'acc6']]);
  const a = mk2(5, 0), f = mk2(6, 0.5);
  all2.push(a, f); em2.onAdmit(a, {}); em2.onAdmit(f, {});
  em2.handleEmote(a, { type: ACTION.EMOTE, arg: DANCE });
  for (let i = 0; i < 30; i++) { adv2(1000); em2.sweepLoops(); em2.onState(a); }
  assert.equal(a.emote.loopId, DANCE, 'cạnh BẠN thì cử chỉ lặp không bị dừng');
});

// ---- meet: exact link after the creator's band drops under 16; a blocked joiner --------------------------------------
test('vòng sửa 1 — link chính xác: người tạo hạ xuống 14-15 → link bị xoá, người lạ 16-17 không vào chỗ đó', async () => {
  const s = await bootCore();
  try {
    const A = await guest(s, 'TaoLink', { ageBand: '16-17' });
    await place(s, A, OPERA);
    await connectPlayer(s, 'TaoLink', { auth: A });
    await sleep(150);
    const link = await post(s, '/v1/meet', {}, BEARER(A));
    assert.equal(link.body.kind, 'exact');
    const low = await post(s, '/v1/account/age', { accessToken: A.accessToken, ageBand: '14-15' });
    assert.equal(low.status, 200, JSON.stringify(low.body));
    await sleep(100);
    const n = await s.app.db.one(`SELECT count(*)::int AS n FROM meet_links WHERE account_id = $1 AND kind = 'exact'`, [A.account.id]);
    assert.equal(n.n, 0, 'không còn toạ độ của tài khoản dưới 16');
    const D = await guest(s, 'NguoiLa', { ageBand: '16-17' });
    await place(s, D, GA);
    const j = await joinTicket(s, D.accessToken, { meet: link.body.code });
    assert.notEqual(j.body.spawnHint.id, 'meet');
  } finally { await s.app.stop(); }
});

test('vòng sửa 1 — link chính xác: người bị người tạo chặn không vào được chỗ đó (meet_ignored)', async () => {
  const s = await bootCore();
  try {
    const A = await guest(s, 'TaoLink'), H = await guest(s, 'BiChan');
    await place(s, A, OPERA);
    await connectPlayer(s, 'TaoLink', { auth: A });
    await sleep(150);
    const link = await post(s, '/v1/meet', {}, BEARER(A));
    assert.equal(link.body.kind, 'exact');
    // trước khi chặn: một người 18+ lạ khác vẫn dùng được (ma trận tuổi) — đối chứng
    const K = await guest(s, 'NguoiKhac');
    const jk = await joinTicket(s, K.accessToken, { meet: link.body.code });
    assert.equal(jk.body.spawnHint.id, 'meet');
    assert.equal((await s.app.get('chat').setBlock(A.account.id, H.account.id, true, 'block')).ok, true);
    const j = await joinTicket(s, H.accessToken, { meet: link.body.code });
    assert.equal(j.body.spawnHint.id, 'meet_ignored');
  } finally { await s.app.stop(); }
});

// ---- admin: DM/bench lines never in the chat search or on the player page -------------------------------------------
test('vòng sửa 1 — trang quản trị: tìm chat và trang người chơi không trả tin riêng/ghế đá', async () => {
  const s = await bootCore();
  try {
    const db = s.app.db;
    const X = await makeAccount(db, 'NguoiGui#0001'), Y = await makeAccount(db, 'NguoiNhan#0002');
    await db.query(`INSERT INTO chat_log (ref, account_id, name, channel, text, action, to_account) VALUES (777, $1, 'NguoiGui#0001', 3, 'chuyen rieng tu', 'pass', $2)`, [X, Y]);
    await db.query(`INSERT INTO chat_log (ref, account_id, name, channel, text, action, bench, x, z) VALUES (778, $1, 'NguoiGui#0001', 4, 'chuyen o ghe', 'pass', 3, 1, 2)`, [X]);
    await db.query(`INSERT INTO chat_log (ref, account_id, name, channel, text, action) VALUES (779, $1, 'NguoiGui#0001', 0, 'chuyen cong khai', 'pass')`, [X]);
    const h = { authorization: 'Bearer ' + s.config.secrets.adminToken };
    const a = await rawRequest(s.admin + '/admin/api/chat?q=chuyen', { method: 'GET', headers: h });
    assert.deepEqual(a.json.lines.map((l) => l.text), ['chuyen cong khai']);
    const p = await rawRequest(s.admin + '/admin/api/players/' + X, { method: 'GET', headers: h });
    assert.deepEqual(p.json.chat.map((l) => [l.text, l.channel]), [['chuyen cong khai', 0]]);
  } finally { await s.app.stop(); }
});

// ---- report context keeps channel + DM direction ---------------------------------------------------------------------
test('vòng sửa 1 — ngữ cảnh báo cáo DM ghi kênh 3 và ai nhận (không lẫn với chat công khai)', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'NguoiGui');
    const B = await connectPlayer(s, 'NguoiNhan');
    await sleep(200);
    const f = await s.app.get('friends').add(A.account.id, B.account.id, 'code');
    assert.equal(f.ok, true);
    await caps(A.c); await caps(B.c);
    A.c.action(9, ACTION.DM_OPEN, f.fnoA, 0);
    assert.equal((await ar(A.c)).args[1], ACTION_RESULT.OK);
    A.c.chat('Mình đang đứng ở bến Tam Bạc, cậu rảnh thì qua nhé', CHANNEL.DM);
    const got = await B.c.op(S2C.CHAT);
    B.c.report(0, REPORT_REASON.HARASSMENT, got.msgRef);
    const r = await B.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.REPORT_RESULT);
    assert.equal(r.args[0], REPORT_CODE.OK);
    const rep = await s.app.db.one('SELECT context FROM reports ORDER BY at DESC LIMIT 1');
    const line = rep.context.find((l) => l.ref === got.msgRef);
    assert.ok(line);
    assert.equal(line.channel, CHANNEL.DM);
    assert.equal(line.toWho, 'reporter');
    assert.equal(line.toAccount, undefined, 'không lưu id tài khoản người nhận');
  } finally { await s.app.stop(); }
});

// ---- tea invite → block → accept ---------------------------------------------------------------------------------------
test('vòng sửa 1 — chặn người vừa được mời trà đá: lời mời mất, nhận lời = INVALID, không thành bạn', async () => {
  const s = await bootCore({ SOCIAL_TEA_GAP_S: '0' });
  try {
    const gA = await guest(s, 'ChanA'), gB = await guest(s, 'PhienB');
    await place(s, gA, OPERA); await place(s, gB, { x: OPERA.x + 1, z: OPERA.z });
    const A = await connectPlayer(s, 'ChanA', { auth: gA });
    const B = await connectPlayer(s, 'PhienB', { auth: gB });
    await sleep(150);
    await caps(A.c); await caps(B.c);
    A.c.action(2, ACTION.TEA_INVITE, B.welcome.netId);
    assert.equal((await ar(A.c)).args[1], ACTION_RESULT.OK);
    const inv = await B.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.TEA && m.args[0] === TEA_KIND.INVITE, 5000);
    A.c.action(3, ACTION.BLOCK_PLAYER, B.welcome.netId);
    assert.equal((await ar(A.c)).args[1], ACTION_RESULT.OK);
    await sleep(200);
    B.c.action(4, ACTION.TEA_ANSWER, inv.args[2], 1);
    assert.equal((await ar(B.c)).args[1], ACTION_RESULT.INVALID);
    await sleep(100);
    assert.equal(await s.app.get('friends').isFriend(gA.account.id, gB.account.id), false);
  } finally { await s.app.stop(); }
});

// ---- capacity race on #khu= joins ----------------------------------------------------------------------------------------
test('vòng sửa 1 — CAPACITY=1, 5 lượt vào #khu= cùng lúc (UPDATE chậm): đúng 1 vé, free không âm', async () => {
  const s = await bootCore({ CAPACITY: '1' });
  try {
    const gs = [];
    for (let i = 0; i < 5; i++) gs.push(await guest(s, 'Kh' + i + 'y'));
    const db = s.app.db, q0 = db.query.bind(db);
    db.query = async (sql, p) => { if (/UPDATE characters SET pos_x/.test(sql)) await sleep(20); return q0(sql, p); };
    const res = await Promise.all(gs.map((g) => joinTicket(s, g.accessToken, { place: 'opera' })));
    db.query = q0;
    assert.equal(res.filter((r) => r.body.ticket).length, 1);
    assert.equal(res.filter((r) => r.body.queue).length, 4);
    assert.ok(s.app.get('queue').stats().free >= 0);
  } finally { await s.app.stop(); }
});

// ---- idle seconds across persist flushes --------------------------------------------------------------------------------
test('vòng sửa 1 — giây đứng yên đã ghi CSDL giữa hai lần đọc lại vẫn bị trừ khỏi giờ chơi của thang tin cậy', () => {
  const t0 = Date.now();
  let now = t0;
  const trust = createTrust({ config: { trust: { l1: { ageS: 0, playS: 3600, cleanDays: 7 }, l2: { ageS: 0, playS: 7200, cleanDays: 14 } }, safety: { chatFreeText: true } }, now: () => now });
  const inp = { band: '18+', accountCreatedMs: t0 - 10 * 86400e3, dbRealPlayS: 3000, playSeconds: 3000, lastSanctionMs: 0, actionedReports: 0 };
  const s = { playSeconds: 3000, playAcc: 0, idleAcc: 0, idleSeconds: 0, ageBand: '18+' };
  trust.bind(s, inp);
  for (let sec = 1; sec <= 540; sec++) {
    s.playSeconds += 1; s.playAcc += 1; now += 1000;
    if (sec > 120) { s.idleAcc += 1; s.idleSeconds += 1; }   // như session.js sweep
    if (sec % 30 === 0) { s.playAcc = 0; s.idleAcc = 0; }     // persist flush ghi cả hai vào CSDL
  }
  assert.equal(trust.livePlaySeconds(s, s.trustInputs), 3000 + 120);
  assert.equal(trust.evaluate(s, now).level < 1, true, 'chưa đủ 60 phút chơi THẬT');
});

// ---- /v1/friends/block fails closed; prefs fail closed; DM uses the RAM block set; prefs rate limit -------------------
test('vòng sửa 1 — /v1/friends/block: chặn không lưu được → lỗi (không ok:true), tình bạn vẫn bị xoá', async () => {
  const s = await bootCore();
  try {
    const A = await guest(s, 'NguoiA'), B = await guest(s, 'NguoiB');
    const f = await s.app.get('friends').add(A.account.id, B.account.id, 'code');
    assert.equal(f.ok, true);
    s.app.get('chat').setBlock = async () => ({ ok: false });
    const r = await post(s, '/v1/friends/block', { fno: f.fnoA }, BEARER(A));
    assert.notEqual(r.status, 200, JSON.stringify(r.body));
    assert.equal(await s.app.get('friends').isFriend(A.account.id, B.account.id), false);
  } finally { await s.app.stop(); }
});

test('vòng sửa 1 — prefsOf của tài khoản chưa nạp cache = đóng (không hiện online, không nhận lời mời)', async () => {
  const s = await bootCore();
  try {
    const p = s.app.get('friends').prefsOf('00000000-0000-4000-8000-000000000001');
    assert.equal(p.showOnline, false);
    assert.equal(p.teaInvites, false);
    assert.equal(p.showArea, false);
  } finally { await s.app.stop(); }
});

test('vòng sửa 1 — DM: chặn chỉ có trong RAM (ghi CSDL lỗi) vẫn chặn tin riêng', async () => {
  const s = await bootCore();
  try {
    const A = await connectPlayer(s, 'NguoiChan');
    const B = await connectPlayer(s, 'NguoiBiChan');
    await sleep(200);
    const f = await s.app.get('friends').add(A.account.id, B.account.id, 'code');
    await caps(A.c); await caps(B.c);
    s.app.get('chat').setBlock = async () => ({ ok: false });
    A.c.action(3, ACTION.BLOCK_PLAYER, B.welcome.netId);
    assert.equal((await ar(A.c)).args[1], ACTION_RESULT.DENIED, 'người chặn được báo chặn chưa lưu');
    B.c.action(9, ACTION.DM_OPEN, f.fnoB, 0);
    await ar(B.c);
    B.c.chat('Xin chào!', CHANNEL.DM);
    const rej = await B.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.CHAT_REJECTED, 5000);
    assert.equal(rej.args[0], CHAT_CODE.NOT_FRIEND);
    await sleep(200);
    assert.equal(A.c.drain(S2C.CHAT).filter((m) => m.channel === CHANNEL.DM).length, 0);
  } finally { await s.app.stop(); }
});

test('vòng sửa 1 — /v1/friends/prefs: quá 10 lần liên tiếp của một tài khoản → 429', async () => {
  const s = await bootCore();
  try {
    const A = await guest(s, 'BatTat');
    const codes = [];
    for (let i = 0; i < 12; i++) codes.push((await post(s, '/v1/friends/prefs', { showOnline: i % 2 === 0 }, BEARER(A))).status);
    assert.deepEqual(codes.slice(0, 10), Array(10).fill(200));
    assert.equal(codes[11], 429);
  } finally { await s.app.stop(); }
});

// ---- own LOOK after CAPS ---------------------------------------------------------------------------------------------------
test('vòng sửa 1 — sau CAPS máy chủ gửi LOOK của CHÍNH mình (trang phục đã lưu ở characters.rp_outfit)', async () => {
  const s = await bootCore();
  try {
    const g = await guest(s, 'MacDo');
    await s.app.db.query('UPDATE characters SET rp_outfit = 5, rp_prop = 2 WHERE account_id = $1', [g.account.id]);
    const P = await connectPlayer(s, 'MacDo', { auth: g });
    await sleep(100);
    await caps(P.c);
    const look = await P.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.LOOK && (m.args[0] | 0) === P.welcome.netId, 3000);
    const hi = look.args[2] >>> 0;
    assert.equal(hi & 0xff, 5, 'b4 = trang phục');
    assert.equal((hi >>> 24) & 0xff, 2, 'b7 = đồ cầm');
  } finally { await s.app.stop(); }
});
