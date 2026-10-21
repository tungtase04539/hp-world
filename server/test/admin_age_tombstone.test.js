// D0-13 fix round — finding S-6: POST /admin/api/players/:id/age must never write an age band (or an age_set audit
// row) back onto a tombstoned account. The player page stays reachable through a kept report about the deleted account,
// so the API answers 409 account_deleted (missing → 404 not_found) and the admin page renders no age control for it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { bootCore, guest } from './core_util.mjs';
import { rawRequest } from './helpers/safety.mjs';

let s, token, base;
before(async () => {
  s = await bootCore();
  token = s.config.secrets.adminToken;
  base = s.admin;
});
after(async () => { await s.app.stop('test'); });

const bearer = () => ({ authorization: 'Bearer ' + token, 'content-type': 'application/json' });
const api = (method, p, body) => rawRequest(base + p, { method, headers: bearer(), body });
const ageAudits = async (id) => (await s.app.db.query(
  `SELECT count(*)::int AS n FROM admin_audit WHERE action = 'age_set' AND target = $1`, [id])).rows[0].n;

test('S-6: setting a band on a tombstoned account → 409 account_deleted, nothing written, no audit row', async () => {
  const g = await guest(s, 'DaBiXoa');
  const db = s.app.db;
  // a real tombstone shape: status deleted and every personal column NULL (what erase.js leaves behind)
  await db.query(`UPDATE accounts SET status = 'deleted', deleted_at = now(), age_band = NULL, age_set_at = NULL WHERE id = $1`, [g.account.id]);
  assert.equal(await ageAudits(g.account.id), 0);

  const r = await api('POST', `/admin/api/players/${g.account.id}/age`, { ageBand: '18+' });
  assert.equal(r.status, 409, JSON.stringify(r.json));
  assert.equal(r.json.error, 'account_deleted');
  const row = await db.one('SELECT age_band, age_set_at FROM accounts WHERE id = $1', [g.account.id]);
  assert.equal(row.age_band, null, 'the tombstone keeps no age band');
  assert.equal(row.age_set_at, null);
  assert.equal(await ageAudits(g.account.id), 0, 'no age_set audit row was written');

  // unknown account → 404 as before
  const ghost = await api('POST', `/admin/api/players/${crypto.randomUUID()}/age`, { ageBand: '18+' });
  assert.equal(ghost.status, 404);
  assert.equal(ghost.json.error, 'not_found');

  // a live account still works (no regression)
  const alive = await guest(s, 'ConSong');
  const ok = await api('POST', `/admin/api/players/${alive.account.id}/age`, { ageBand: '12-13' });
  assert.equal(ok.status, 200, JSON.stringify(ok.json));
  assert.equal((await db.one('SELECT age_band FROM accounts WHERE id = $1', [alive.account.id])).age_band, '12-13');
});

test('S-6: the admin page does not render the age control for a deleted account', () => {
  const file = fileURLToPath(new URL('../admin/admin.js', import.meta.url));
  const src = fs.readFileSync(file, 'utf8');
  assert.match(src, /a\.status === 'deleted' \? null : ageControl\(a\)/,
    'openPlayer must skip ageControl for a tombstone (reachable through a kept report)');
});
