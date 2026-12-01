// D1-11 — link hẹn "gặp tôi ở đây" (DOT1_SPEC §0.1, §2.5 bảng 054, §2.7).
// The server mints an opaque 10-char Crockford code, stores only sha256, never returns coordinates from any route,
// forces under-16/NULL creators onto a public-place link (place required, kind ignored), and lets /v1/join use an
// exact link only for somebody the SERVER considers allowed; everybody else keeps the spawn they would have had
// without the link (`meet_ignored`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { bootCore, guest, connectPlayer, joinTicket, post, sleep } from './core_util.mjs';
import { getJson } from './helpers/client.mjs';
import { SPAWNS } from '../../js/shared/spawns.js';

const BEARER = (t) => ({ authorization: 'Bearer ' + t.accessToken, 'content-type': 'application/json' });
const byId = (id) => SPAWNS.find((s) => s.id === id);
const OPERA = byId('opera');
const GA = byId('ga');
const CHOSAT = byId('chosat');
const CHUAHANG = byId('chuahang');
const CODE_RE = /^[0-9A-HJKMNP-TV-Z]{10}$/;   // Crockford base32: no I, L, O, U

async function placeChar(s, acc, p) {
  await s.app.db.query('UPDATE characters SET pos_x = $1, pos_z = $2, yaw = $3 WHERE account_id = $4',
    [p.x, p.z, p.yaw, acc.account.id]);
}

test('D1-11: 16+ trong thành phố → link chính xác (mã 10 ký tự, chỉ lưu sha256, route không trả toạ độ)', async () => {
  const s = await bootCore();
  try {
    const A = await guest(s, 'NguoiTao');
    await placeChar(s, A, OPERA);
    await connectPlayer(s, 'NguoiTao', { auth: A });
    await sleep(150);
    const ent = s.app.get('sessions').get(A.account.id).entity;
    assert.ok(ent, 'nhân vật đã vào thế giới');

    const r = await post(s, '/v1/meet', {}, BEARER(A));
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.kind, 'exact');
    assert.match(r.body.code, CODE_RE);
    const digits = (r.body.code.match(/[0-9]/g) || []).length;
    assert.ok(digits >= 2 && 10 - digits >= 2, 'mã có ≥ 2 chữ số và ≥ 2 chữ cái');
    assert.equal(r.body.url, '#meet=' + r.body.code, 'URL không chứa toạ độ');
    // place = gợi ý khu gần nhất, chỉ id + tên
    assert.deepEqual(Object.keys(r.body.place).sort(), ['id', 'name']);
    assert.equal(r.body.place.id, 'opera');
    assert.equal(r.body.place.name, OPERA.name);
    const ttl = Date.parse(r.body.expiresAt) - Date.now();
    assert.ok(ttl > 7000e3 && ttl <= 7200e3 + 5000, 'link chính xác hết hạn ~2 giờ');

    // DB: chỉ băm, không có mã thô; toạ độ = vị trí máy chủ làm tròn 0,1 m
    const row = await s.app.db.one(`SELECT encode(code_hash, 'hex') AS h, kind, place, x, z FROM meet_links WHERE account_id = $1`,
      [A.account.id]);
    assert.equal(row.kind, 'exact');
    assert.equal(row.h, crypto.createHash('sha256').update(r.body.code, 'utf8').digest('hex'), 'sha256 của mã chuẩn hoá');
    assert.equal(row.place, 'opera');
    assert.ok(Math.abs(row.x - ent.x) <= 0.051 && Math.abs(row.z - ent.z) <= 0.051, 'toạ độ = entity máy chủ, 0,1 m');

    // GET công khai: chấp chữ thường + khoảng trắng; KHÔNG toạ độ, KHÔNG tên người tạo
    const spaced = r.body.code.slice(0, 5) + ' ' + r.body.code.slice(5).toLowerCase();
    const g = await getJson(s.game + '/v1/meet/' + encodeURIComponent(spaced));
    assert.equal(g.status, 200, JSON.stringify(g.body));
    assert.equal(g.body.kind, 'exact');
    assert.deepEqual(Object.keys(g.body.place).sort(), ['id', 'name']);
    assert.equal(g.body.place.id, 'opera');
    assert.ok(!('x' in g.body) && !('z' in g.body), 'GET không bao giờ trả toạ độ (kể cả link exact)');
    assert.ok(!('accountId' in g.body) && !('creator' in g.body));
    assert.equal(g.body.expiresAt, r.body.expiresAt);

    // /mine: id 12 hex, không trả mã thô
    const mine = await getJson(s.game + '/v1/meet/mine', { headers: BEARER(A) });
    assert.equal(mine.status, 200);
    assert.equal(mine.body.links.length, 1);
    const l = mine.body.links[0];
    assert.match(l.id, /^[0-9a-f]{12}$/);
    assert.equal(l.kind, 'exact');
    assert.deepEqual(Object.keys(l.place).sort(), ['id', 'name']);
    assert.ok(!('code' in l) && !('x' in l));

    // thu hồi: biến mất khỏi GET và /mine
    const rv = await post(s, '/v1/meet/revoke', { id: l.id }, BEARER(A));
    assert.equal(rv.status, 200);
    assert.deepEqual(rv.body, { ok: true });
    const gone = await getJson(s.game + '/v1/meet/' + r.body.code);
    assert.equal(gone.status, 404);
    assert.equal(gone.body.error, 'meet_not_found');
    const mine2 = await getJson(s.game + '/v1/meet/mine', { headers: BEARER(A) });
    assert.equal(mine2.body.links.length, 0);
  } finally { await s.app.stop(); }
});

test('D1-11: dưới 16 / NULL → luôn link khu, place bắt buộc, kind bị bỏ qua, x = z = NULL', async () => {
  const s = await bootCore();
  try {
    const K = await guest(s, 'TreNho', { ageBand: '14-15' });
    const r0 = await post(s, '/v1/meet', {}, BEARER(K));
    assert.equal(r0.status, 400);
    assert.equal(r0.body.error, 'bad_place');

    // kind:'exact' trong body KHÔNG có tác dụng
    const r1 = await post(s, '/v1/meet', { place: 'opera', kind: 'exact' }, BEARER(K));
    assert.equal(r1.status, 200, JSON.stringify(r1.body));
    assert.equal(r1.body.kind, 'area');
    assert.equal(r1.body.place.id, 'opera');
    const row = await s.app.db.one('SELECT kind, x, z FROM meet_links WHERE account_id = $1', [K.account.id]);
    assert.equal(row.kind, 'area');
    assert.equal(row.x, null);
    assert.equal(row.z, null);
    assert.ok(Date.parse(r1.body.expiresAt) - Date.now() > 6 * 86400e3, 'link khu hết hạn ~7 ngày');

    const r2 = await post(s, '/v1/meet', { place: 'khong-co-khu-nay' }, BEARER(K));
    assert.equal(r2.status, 400);
    assert.equal(r2.body.error, 'bad_place');

    // nhóm tuổi NULL = như dưới 16
    const N = await guest(s, 'ChuaKhai');
    await s.app.db.query('UPDATE accounts SET age_band = NULL WHERE id = $1', [N.account.id]);
    const r3 = await post(s, '/v1/meet', {}, BEARER(N));
    assert.equal(r3.status, 400);
    assert.equal(r3.body.error, 'bad_place');
    const r4 = await post(s, '/v1/meet', { place: 'ga', kind: 'exact' }, BEARER(N));
    assert.equal(r4.status, 200);
    assert.equal(r4.body.kind, 'area');

    // 16+ không ở trong thế giới, không gửi place → 409 not_in_world (không đoán khu theo vị trí)
    const O = await guest(s, 'NgoaiDoi');
    const r5 = await post(s, '/v1/meet', {}, BEARER(O));
    assert.equal(r5.status, 409);
    assert.equal(r5.body.error, 'not_in_world');
    // nhưng 16+ gửi place → link khu bình thường dù không online
    const r6 = await post(s, '/v1/meet', { place: 'opera' }, BEARER(O));
    assert.equal(r6.status, 200);
    assert.equal(r6.body.kind, 'area');
  } finally { await s.app.stop(); }
});

test('D1-11: join dùng link khu + #khu=, link hỏng bị bỏ qua, meet thắng place', async () => {
  const s = await bootCore();
  try {
    const K = await guest(s, 'Tre', { ageBand: '14-15' });
    const area = await post(s, '/v1/meet', { place: 'ga' }, BEARER(K));
    assert.equal(area.status, 200);

    // 1) link khu → đúng khu + rung dọc phố, id 'meet', vị trí được ghi vào characters TRƯỚC khi cấp vé
    const B = await guest(s, 'NguoiVao');
    const j1 = await joinTicket(s, B.accessToken, { meet: area.body.code });
    assert.equal(j1.status, 200, JSON.stringify(j1.body));
    assert.equal(j1.body.spawnHint.id, 'meet');
    assert.ok(Math.abs(j1.body.spawnHint.x - GA.x) <= 2.6 && Math.abs(j1.body.spawnHint.z - GA.z) <= 2.6);
    const saved = await s.app.db.one('SELECT pos_x, pos_z FROM characters WHERE account_id = $1', [B.account.id]);
    assert.ok(Math.abs(saved.pos_x - j1.body.spawnHint.x) < 0.01, 'đã ghi vị trí trước khi cấp vé');
    assert.ok(Math.abs(saved.pos_z - j1.body.spawnHint.z) < 0.01);

    // 2) link tĩnh #khu= → id 'khu'
    const C = await guest(s, 'NguoiKhu');
    const j2 = await joinTicket(s, C.accessToken, { place: 'chosat' });
    assert.equal(j2.status, 200);
    assert.equal(j2.body.spawnHint.id, 'khu');
    assert.ok(Math.abs(j2.body.spawnHint.x - CHOSAT.x) <= 2.6 && Math.abs(j2.body.spawnHint.z - CHOSAT.z) <= 2.6);

    // 3) mã hỏng → vào như không có meet (vị trí đã lưu), KHÔNG phải 'meet'
    const D = await guest(s, 'NguoiSai');
    await placeChar(s, D, CHUAHANG);
    const j3 = await joinTicket(s, D.accessToken, { meet: 'ZZZZZZZZZZ' });
    assert.equal(j3.status, 200);
    assert.equal(j3.body.spawnHint.id, 'saved');
    assert.ok(Math.abs(j3.body.spawnHint.x - CHUAHANG.x) < 0.01);

    // 4) meet thắng place
    const E = await guest(s, 'NguoiCaHai');
    const j4 = await joinTicket(s, E.accessToken, { meet: area.body.code, place: 'chosat' });
    assert.equal(j4.body.spawnHint.id, 'meet');
    assert.ok(Math.abs(j4.body.spawnHint.x - GA.x) <= 2.6);
  } finally { await s.app.stop(); }
});

test('D1-11: link chính xác chỉ mở cho người máy chủ cho phép; trẻ dưới 16 → meet_ignored, không đổi chỗ', async () => {
  const s = await bootCore();
  try {
    const A = await guest(s, 'NguoiTaoLon');
    await placeChar(s, A, OPERA);
    await connectPlayer(s, 'NguoiTaoLon', { auth: A });
    await sleep(150);
    const link = await post(s, '/v1/meet', {}, BEARER(A));
    assert.equal(link.status, 200);
    assert.equal(link.body.kind, 'exact');

    // 18+ khác, cùng phía tuổi (ma trận trà đá) → dùng được toạ độ link
    const B = await guest(s, 'NguoiLon2');
    await placeChar(s, B, GA);
    const jb = await joinTicket(s, B.accessToken, { meet: link.body.code });
    assert.equal(jb.status, 200);
    assert.equal(jb.body.spawnHint.id, 'meet');
    assert.ok(Math.abs(jb.body.spawnHint.x - OPERA.x) < 0.2 && Math.abs(jb.body.spawnHint.z - OPERA.z) < 0.2);

    // 14-15 mở link của 18+ → bỏ qua hoàn toàn, giữ chỗ đã lưu (không bị đưa về gần link)
    const C = await guest(s, 'TreNho', { ageBand: '14-15' });
    await placeChar(s, C, CHOSAT);
    const jc = await joinTicket(s, C.accessToken, { meet: link.body.code });
    assert.equal(jc.status, 200);
    assert.equal(jc.body.spawnHint.id, 'meet_ignored');
    assert.ok(Math.abs(jc.body.spawnHint.x - CHOSAT.x) < 0.01);
    assert.ok(Math.hypot(jc.body.spawnHint.x - OPERA.x, jc.body.spawnHint.z - OPERA.z) > 20);

    // 16-17 mở link của 18+ → cũng bỏ qua (ma trận: 18+ ↔ 16-17 không kết bạn trà đá)
    const D = await guest(s, 'MuoiSau', { ageBand: '16-17' });
    await placeChar(s, D, GA);
    const jd = await joinTicket(s, D.accessToken, { meet: link.body.code });
    assert.equal(jd.body.spawnHint.id, 'meet_ignored');
    assert.ok(Math.abs(jd.body.spawnHint.x - GA.x) < 0.01);
  } finally { await s.app.stop(); }
});

test('D1-11: hết hạn / thu hồi / bị ban / công tắc tắt → 404 meet_not_found; join bỏ qua khi tắt', async () => {
  const s = await bootCore();
  try {
    const K = await guest(s, 'Tre', { ageBand: '14-15' });
    const a1 = await post(s, '/v1/meet', { place: 'opera' }, BEARER(K));
    const a2 = await post(s, '/v1/meet', { place: 'ga' }, BEARER(K));
    assert.equal(a1.status, 200);
    assert.equal(a2.status, 200);

    const mine = await getJson(s.game + '/v1/meet/mine', { headers: BEARER(K) });
    assert.equal(mine.body.links.length, 2);
    const byPlace = Object.fromEntries(mine.body.links.map((l) => [l.place.id, l.id]));
    for (const id of Object.values(byPlace)) assert.match(id, /^[0-9a-f]{12}$/);

    // thu hồi của mình
    assert.equal((await post(s, '/v1/meet/revoke', { id: byPlace.opera }, BEARER(K))).status, 200);
    assert.equal((await getJson(s.game + '/v1/meet/' + a1.body.code)).status, 404, 'link đã thu hồi');
    assert.equal((await getJson(s.game + '/v1/meet/' + a2.body.code)).status, 200, 'link khác còn dùng');

    // người khác không thu hồi được
    const X = await guest(s, 'NguoiKhac');
    const rx = await post(s, '/v1/meet/revoke', { id: byPlace.ga }, BEARER(X));
    assert.equal(rx.status, 404);
    assert.equal(rx.body.error, 'meet_not_found');
    assert.equal((await post(s, '/v1/meet/revoke', { id: 'ffffffffffff' }, BEARER(K))).status, 404);

    // hết hạn
    await s.app.db.query(`UPDATE meet_links SET expires_at = now() - interval '1 second' WHERE account_id = $1 AND place = 'ga'`,
      [K.account.id]);
    assert.equal((await getJson(s.game + '/v1/meet/' + a2.body.code)).status, 404, 'link hết hạn');

    // người tạo bị ban: link chết; tạo link mới → 403
    const B = await guest(s, 'NguoiBiBan', { ageBand: '14-15' });
    const b1 = await post(s, '/v1/meet', { place: 'opera' }, BEARER(B));
    assert.equal(b1.status, 200);
    await s.app.db.query(`UPDATE accounts SET status = 'banned' WHERE id = $1`, [B.account.id]);
    assert.equal((await getJson(s.game + '/v1/meet/' + b1.body.code)).status, 404, 'người tạo bị ban → 404');
    assert.equal((await post(s, '/v1/meet', { place: 'opera' }, BEARER(B))).status, 403);

    // công tắc MEET_LINKS tắt lúc chạy: mọi route 404, join coi như không có meet
    const C = await guest(s, 'NguoiCongTac');
    const c1 = await post(s, '/v1/meet', { place: 'opera' }, BEARER(C));
    assert.equal(c1.status, 200);
    await s.app.get('trust').setSwitch('meetLinks', false);
    const off = await post(s, '/v1/meet', { place: 'opera' }, BEARER(C));
    assert.equal(off.status, 404);
    assert.equal(off.body.error, 'meet_not_found');
    assert.equal((await getJson(s.game + '/v1/meet/' + c1.body.code)).status, 404);
    assert.equal((await getJson(s.game + '/v1/meet/mine', { headers: BEARER(C) })).status, 404);

    const J = await guest(s, 'NguoiVaoLucTat');
    await placeChar(s, J, GA);
    const j = await joinTicket(s, J.accessToken, { meet: c1.body.code });
    assert.equal(j.status, 200);
    assert.equal(j.body.spawnHint.id, 'saved', 'join bỏ qua meet khi công tắc tắt');
  } finally { await s.app.stop(); }
});

test('D1-11: trần MEET_CREATE_PER_DAY', async () => {
  const s = await bootCore({ MEET_CREATE_PER_DAY: '2' });
  try {
    const K = await guest(s, 'Tre', { ageBand: '14-15' });
    assert.equal((await post(s, '/v1/meet', { place: 'opera' }, BEARER(K))).status, 200);
    assert.equal((await post(s, '/v1/meet', { place: 'ga' }, BEARER(K))).status, 200);
    const r = await post(s, '/v1/meet', { place: 'chosat' }, BEARER(K));
    assert.equal(r.status, 429);
    assert.equal(r.body.error, 'rate_limited');
  } finally { await s.app.stop(); }
});
