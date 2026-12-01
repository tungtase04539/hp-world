// Đợt 1 (DOT1_SPEC §0 luật 11, quyết định chủ dự án 3): xoá tài khoản đang có BÁO CÁO MỞ nhắm vào nó là lưu giữ pháp lý.
// Báo cáo mở (kể cả báo cáo tự động của bộ lọc, vốn dựng từ chính dòng bị chặn của tài khoản) giữ nguyên
// target_name + context; các dòng chat_log mà báo cáo trỏ tới (`chat_ref`) hoặc chứa trong ngữ cảnh (`context[].ref`)
// không bị xoá; chế tài vẫn còn. Mọi thứ cá nhân khác vẫn xoá ngay, và lần xoá thứ hai không được "trả lại" gì.
// Báo cáo KHÔNG mở (đã xử lý / bỏ qua) vẫn bị ẩn danh đúng như Đợt 0, và tài khoản không vướng báo cáo mở thì như cũ.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore } from './core_util.mjs';
import { makeAccount } from './helpers/safety.mjs';
import { eraseAccount } from '../src/admin/erase.js';

let s;
before(async () => { s = await bootCore(); });
after(async () => { await s.app.stop('test'); });

const n = async (sql, p) => (await s.app.db.one(`SELECT count(*)::int AS n FROM ${sql}`, p)).n;
const line = (ref, accountId, text) =>
  s.app.db.query(`INSERT INTO chat_log (ref, account_id, channel, text, action) VALUES ($1, $2, 0, $3, 'pass')`, [ref, accountId, text]);

test('an OPEN report about the account holds its nickname, context, cited chat_log rows and the sanction — twice', async () => {
  const db = s.app.db;
  const G = await makeAccount(db, 'BiGiu#0001');
  const R = await makeAccount(db, 'NguoiBao#0002');
  const at = new Date().toISOString();
  // 501 = chat_ref of the open filter report; 502 = ref inside both contexts; 503 = unrelated (must go)
  await line(501, G, 'nhà mình ở số 9 đường ABC');
  await line(502, G, 'cho mình xin số điện thoại của bạn');
  await line(503, G, 'hôm nay trời đẹp ghê');
  // báo cáo tự động của bộ lọc (dựng từ chính dòng bị chặn của G) — ĐANG MỞ nên là bằng chứng
  const filterRep = await db.one(`INSERT INTO reports (source, target_id, target_name, reason, detail, chat_ref, context)
      VALUES ('filter', $1, $2, 0, 'personal_info', 501, $3::jsonb) RETURNING id`,
    [G, 'BiGiu#0001', JSON.stringify([
      { ref: 501, at, name: 'BiGiu#0001', accountId: G, text: 'nhà mình ở số 9 đường ABC', action: 'block', mark: true },
    ])]);
  // báo cáo của người chơi KHÁC nhắm vào G, đang mở, có chat_ref + ngữ cảnh
  const playerRep = await db.one(`INSERT INTO reports (source, reporter_id, reporter_name, target_id, target_name, reason, chat_ref, context)
      VALUES ('player', $1, $2, $3, $4, 1, 502, $5::jsonb) RETURNING id`,
    [R, 'NguoiBao#0002', G, 'BiGiu#0001', JSON.stringify([
      { ref: 502, at, name: 'BiGiu#0001', accountId: G, text: 'cho mình xin số điện thoại của bạn', who: 'target', mark: true },
    ])]);
  await db.query(`INSERT INTO sanctions (account_id, kind, until, reason, source) VALUES ($1, 'mute', now() + interval '1 hour', 'thử', 'admin')`, [G]);
  const filterBefore = await db.one('SELECT target_name, context FROM reports WHERE id = $1', [filterRep.id]);
  const playerBefore = await db.one('SELECT target_name, context FROM reports WHERE id = $1', [playerRep.id]);

  const out = await eraseAccount(s.app, G);
  assert.deepEqual(Object.keys(out).sort(), ['blocks', 'character', 'chatLog', 'contextRedacted', 'filterReportsCleared',
    'identities', 'playtimeDays', 'refreshTokens', 'reportsAsReporter'], 'the answer shape is unchanged');
  assert.equal(out.chatLog, 1, 'only the unrelated chat_log row was deleted');

  const filterAfter = await db.one('SELECT target_name, context, purged_at FROM reports WHERE id = $1', [filterRep.id]);
  assert.equal(filterAfter.target_name, 'BiGiu#0001', 'an open filter report keeps its nickname');
  assert.deepEqual(filterAfter.context, filterBefore.context, 'an open filter report keeps its snapshot');
  assert.equal(filterAfter.purged_at, null, 'the evidence is not stamped as purged');
  const playerAfter = await db.one('SELECT target_name, context FROM reports WHERE id = $1', [playerRep.id]);
  assert.equal(playerAfter.target_name, 'BiGiu#0001');
  assert.deepEqual(playerAfter.context, playerBefore.context);

  const kept = (await db.query('SELECT ref FROM chat_log WHERE account_id = $1 ORDER BY ref', [G])).rows.map((r) => Number(r.ref));
  assert.deepEqual(kept, [501, 502], 'rows cited by chat_ref or sitting in an open context survive; the unrelated one is gone');
  assert.equal(await n('sanctions WHERE account_id = $1', [G]), 1, 'the sanction history stays');

  // every other personal table still goes, and the tombstone is written
  assert.equal(await n('characters WHERE account_id = $1', [G]), 0);
  assert.equal((await db.one('SELECT status FROM accounts WHERE id = $1', [G])).status, 'deleted');

  // a second erase (the in-flight second pass runs again) keeps exactly what the first kept
  const again = await eraseAccount(s.app, G);
  assert.equal(again.chatLog, 0);
  assert.equal(again.filterReportsCleared, 0);
  const filterTwice = await db.one('SELECT target_name, context, purged_at FROM reports WHERE id = $1', [filterRep.id]);
  assert.equal(filterTwice.target_name, 'BiGiu#0001');
  assert.deepEqual(filterTwice.context, filterBefore.context);
  assert.equal(filterTwice.purged_at, null);
  const keptTwice = (await db.query('SELECT ref FROM chat_log WHERE account_id = $1 ORDER BY ref', [G])).rows.map((r) => Number(r.ref));
  assert.deepEqual(keptTwice, [501, 502]);
  assert.equal(await n('sanctions WHERE account_id = $1', [G]), 1);
});

test('without an open report nothing is held: a closed filter report is purged and its chat row deleted as before', async () => {
  const db = s.app.db;
  const H = await makeAccount(db, 'KhongGiu#0003');
  const at = new Date().toISOString();
  await line(601, H, 'địa chỉ nhà mình là số 12');
  const closed = await db.one(`INSERT INTO reports (source, target_id, target_name, reason, detail, chat_ref, context, status)
      VALUES ('filter', $1, $2, 0, 'personal_info', 601, $3::jsonb, 'actioned') RETURNING id`,
    [H, 'KhongGiu#0003', JSON.stringify([
      { ref: 601, at, name: 'KhongGiu#0003', accountId: H, text: 'địa chỉ nhà mình là số 12', action: 'block' },
    ])]);

  const out = await eraseAccount(s.app, H);
  assert.equal(out.chatLog, 1, 'the chat_log row is deleted as today');
  assert.equal(out.filterReportsCleared, 1, 'the closed filter report is anonymised as today');
  const row = await db.one('SELECT context, target_name, purged_at FROM reports WHERE id = $1', [closed.id]);
  assert.deepEqual(row.context, []);
  assert.equal(row.target_name, null);
  assert.ok(row.purged_at);
  assert.equal(await n('chat_log WHERE account_id = $1', [H]), 0);
});
