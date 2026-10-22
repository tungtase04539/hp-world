// Đợt 1 (DOT1_SPEC §0 luật 11) — xoá tài khoản giữ hàng `accounts` làm bia mộ, nên FK CASCADE của bảng Đợt 1 không bao giờ
// chạy: eraseAccount phải tự xoá bạn bè (hai chiều), mã kết bạn, link hẹn, đặt lại cột riêng tư/thang tin cậy và phát
// bus `account:deleted`. Chạy lại lần hai vẫn là no-op.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { bootCore } from './core_util.mjs';
import { makeAccount } from './helpers/safety.mjs';
import { eraseAccount } from '../src/admin/erase.js';

let s;
before(async () => { s = await bootCore(); });
after(async () => { await s.app.stop('test'); });

const n = async (sql, p) => (await s.app.db.one(`SELECT count(*)::int AS n FROM ${sql}`, p)).n;
const hash = () => crypto.randomBytes(32);

test('erase removes friendships, codes and meet links of the account and emits account:deleted', async () => {
  const db = s.app.db;
  const G = await makeAccount(db, 'XoaToi#0001'), F = await makeAccount(db, 'BanCu#0002'), O = await makeAccount(db, 'NguoiKhac#0003');
  await db.query(`INSERT INTO friends (account_id, friend_id, fno, via) VALUES ($1,$2,1,'tea'), ($2,$1,1,'tea'), ($2,$3,2,'code'), ($3,$2,1,'code')`, [G, F, O]);
  await db.query(`INSERT INTO friend_codes (code_hash, account_id, expires_at) VALUES ($1, $2, now() + interval '10 minutes')`, [hash(), G]);
  await db.query(`INSERT INTO friend_codes (code_hash, account_id, expires_at, used_at, used_by) VALUES ($1, $2, now(), now(), $3)`, [hash(), F, G]);
  await db.query(`INSERT INTO meet_links (code_hash, account_id, kind, place, x, z, expires_at) VALUES ($1, $2, 'exact', 'nhahat', 1, 2, now() + interval '2 hours')`, [hash(), G]);
  await db.query(`INSERT INTO meet_links (code_hash, account_id, kind, place, expires_at) VALUES ($1, $2, 'area', 'nhahat', now() + interval '7 days')`, [hash(), F]);
  await db.query(`UPDATE accounts SET show_online = false, tea_invites = false, idle_seconds = 50, trust_l1_at = now(), last_play_at = now() WHERE id = $1`, [G]);
  const seen = [];
  const off = s.app.bus.on('account:deleted', (p) => seen.push(p));

  await eraseAccount(s.app, G);
  off();
  assert.equal(await n('friends WHERE account_id = $1 OR friend_id = $1', [G]), 0, 'both directions gone');
  assert.equal(await n('friends WHERE account_id = $1 OR friend_id = $1', [O]), 2, 'friendships of other players untouched');
  assert.equal(await n('friend_codes WHERE account_id = $1', [G]), 0);
  assert.equal(await n('friend_codes WHERE used_by = $1', [G]), 0, 'used_by pointing at the erased account cleared');
  assert.equal(await n('friend_codes WHERE account_id = $1', [F]), 1, 'the other player keeps its own code row');
  assert.equal(await n('meet_links WHERE account_id = $1', [G]), 0);
  assert.equal(await n('meet_links WHERE account_id = $1', [F]), 1);
  const row = await db.one('SELECT status, show_online, tea_invites, idle_seconds, trust_l1_at, last_play_at FROM accounts WHERE id = $1', [G]);
  assert.deepEqual(row, { status: 'deleted', show_online: true, tea_invites: true, idle_seconds: 0, trust_l1_at: null, last_play_at: null });
  assert.deepEqual(seen, [{ accountId: G }]);

  await eraseAccount(s.app, G);          // idempotent: nothing left to delete, no FK error
  assert.equal(await n('friends WHERE account_id = $1 OR friend_id = $1', [G]), 0);
  assert.equal(await n('friends WHERE account_id = $1 OR friend_id = $1', [F]), 2, 'F ↔ O stays');
});
