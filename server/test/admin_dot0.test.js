// D0-13 — Trang quản trị (DOT0_SPEC D0-13): player list/detail carry the age band + today's minutes, the owner may
// set ANY band (raising included, audited), and the runtime "Gõ chữ tự do" switch overrides CHAT_FREE_TEXT without a
// restart (lost on restart). Live sessions hear the switch at once (bus 'safety:switch'), not after the 10 s sweep.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { bootCore, connectPlayer, sleep } from './core_util.mjs';
import { makeAccount, rawRequest } from './helpers/safety.mjs';
import { vnDayKey } from '../../js/shared/safety.js';
import { S2C, SYS, EVENT, CLOSE, CHAT_CODE, CHAT_MODE, CHAT_MODE_REASON, KICK_REASON } from '../../js/shared/protocol.js';

let s, token, base;
// bootCore() already sets CHAT_FREE_MIN_PLAY_S / CHAT_FREE_MIN_ACCOUNT_AGE_H to 0 (§2.4): a fresh 18+ guest starts FREE,
// which is what the switch test needs. It also turns INVITE_REQUIRED off so players can join.
before(async () => {
  s = await bootCore();
  token = s.config.secrets.adminToken;
  base = s.admin;
});
after(async () => { await s.app.stop('test'); });

const bearer = () => ({ authorization: 'Bearer ' + token, 'content-type': 'application/json' });
const api = (method, p, body, headers = bearer()) => rawRequest(base + p, { method, headers, body });
const modeEvent = (c, ms = 5000) => c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.CHAT_MODE, ms);
const rejected = (c, ms = 5000) => c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.CHAT_REJECTED, ms);

test('player list + detail: ageBand (string|null) and todayMin from the playtime service', async () => {
  const db = s.app.db;
  const teen = await makeAccount(db, 'ThieuNien#0501');
  const unknown = await makeAccount(db, 'ChuaKhai#0502');
  await db.query(`UPDATE accounts SET age_band = '14-15' WHERE id = $1`, [teen]);
  // the playtime service reads playtime_daily for the Vietnam day of the SERVER clock
  await db.query('INSERT INTO playtime_daily (account_id, day, seconds) VALUES ($1, $2::date, 600)', [teen, vnDayKey(Date.now())]);

  const list = await api('GET', '/admin/api/players?q=' + encodeURIComponent('ThieuNien#0501'));
  assert.equal(list.status, 200);
  const p = list.json.players.find((x) => x.id === teen);
  assert.ok(p, 'the player is in the list');
  assert.equal(p.ageBand, '14-15');
  assert.equal(p.todayMin, 10);
  assert.equal(p.age_band, '14-15', 'the raw column is still there too');

  const legacy = (await api('GET', '/admin/api/players?q=' + encodeURIComponent('ChuaKhai#0502'))).json.players.find((x) => x.id === unknown);
  assert.equal(legacy.ageBand, null, 'never declared → null (the page renders "chưa khai")');
  assert.equal(legacy.todayMin, 0);

  const det = await api('GET', '/admin/api/players/' + teen);
  assert.equal(det.status, 200);
  assert.equal(det.json.account.age_band, '14-15');
  assert.equal(det.json.todayMin, 10);
  assert.equal(det.json.account.recovery_hash, undefined, 'the recovery hash stays hidden');
});

test('owner sets ANY band: raising 14-15 → 18+ works, one audit row, birth_year stays NULL', async () => {
  const db = s.app.db;
  const id = await makeAccount(db, 'NangNhom#0503');
  await db.query(`UPDATE accounts SET age_band = '14-15', age_set_at = now() - interval '10 days' WHERE id = $1`, [id]);

  const r = await api('POST', `/admin/api/players/${id}/age`, { ageBand: '18+' });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.deepEqual(r.json, { ok: true, ageBand: '18+', previous: '14-15' });
  const row = await db.one('SELECT age_band, age_set_at, birth_year FROM accounts WHERE id = $1', [id]);
  assert.equal(row.age_band, '18+');
  assert.ok(row.age_set_at && Date.now() - new Date(row.age_set_at).getTime() < 60_000, 'age_set_at is refreshed');
  assert.equal(row.birth_year, null, 'accounts.birth_year must never be written');

  const audits = (await db.query(`SELECT action, target, detail FROM admin_audit WHERE action = 'age_set' ORDER BY id DESC LIMIT 20`)).rows;
  const mine = audits.find((a) => a.target === id);
  assert.ok(mine, 'age_set is in admin_audit');
  assert.deepEqual(mine.detail, { from: '14-15', to: '18+' });

  // a legacy account (NULL = never declared) can be given a band too
  const legacy = await makeAccount(db, 'ChuaKhai2#0504');
  const r2 = await api('POST', `/admin/api/players/${legacy}/age`, { ageBand: '12-13' });
  assert.equal(r2.status, 200);
  assert.deepEqual(r2.json, { ok: true, ageBand: '12-13', previous: null });

  // bad inputs: id → 400 bad_request, band → 400 bad_age_band, unknown account → 404 not_found
  const badId = await api('POST', '/admin/api/players/not-a-uuid/age', { ageBand: '18+' });
  assert.equal(badId.status, 400); assert.equal(badId.json.error, 'bad_request');
  for (const bad of ['19', '', 'U12', 18, null]) {
    const b = await api('POST', `/admin/api/players/${id}/age`, { ageBand: bad });
    assert.equal(b.status, 400, JSON.stringify(bad)); assert.equal(b.json.error, 'bad_age_band');
  }
  const missing = await api('POST', `/admin/api/players/${id}/age`, {});
  assert.equal(missing.status, 400); assert.equal(missing.json.error, 'bad_age_band');
  const ghost = await api('POST', `/admin/api/players/${crypto.randomUUID()}/age`, { ageBand: '18+' });
  assert.equal(ghost.status, 404); assert.equal(ghost.json.error, 'not_found');
  // the failed calls did not change the stored band
  assert.equal((await db.one('SELECT age_band FROM accounts WHERE id = $1', [id])).age_band, '18+');
});

test("setting 'u12' on a live player kicks them: SYSTEM KICK(ADMIN) + close 4009, the band is stored", async () => {
  const A = await connectPlayer(s, 'BiHaNhom');
  await modeEvent(A.c);                                     // READY's CHAT_MODE — the socket is active
  const r = await api('POST', `/admin/api/players/${A.account.id}/age`, { ageBand: 'u12' });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.deepEqual(r.json, { ok: true, ageBand: 'u12', previous: '18+' });
  const kick = await A.c.wait((m) => m.op === S2C.SYSTEM && m.code === SYS.KICK, 3000);
  assert.equal(kick.arg, KICK_REASON.ADMIN);
  const closed = await Promise.race([A.c.closedP, sleep(3000).then(() => ({ code: 'timeout' }))]);
  assert.equal(closed.code, CLOSE.KICKED);
  assert.equal((await s.app.db.one('SELECT age_band FROM accounts WHERE id = $1', [A.account.id])).age_band, 'u12');
});

test('runtime "Gõ chữ tự do" switch: OFF reaches a live player at once, free text rejected; ON restores FREE', async () => {
  const A = await connectPlayer(s, 'NguoiLon');
  // past the 10-minute slow mode (1 message / 5 s), so the lines below are judged by the gate, not by the rate policy
  s.app.get('sessions').get(A.account.id).playSeconds = 3600;
  // a fresh 18+ account is FREE under the test thresholds (checked BEFORE the switch)
  assert.deepEqual((await modeEvent(A.c)).args, [CHAT_MODE.FREE, CHAT_MODE_REASON.NONE, 0]);
  A.c.chat('Chào cả nhà');                                  // not one of the 44 quick phrases
  assert.equal((await A.c.op(S2C.CHAT)).text, 'Chào cả nhà');

  const before = await api('GET', '/admin/api/safety');
  assert.equal(before.status, 200);
  assert.deepEqual(before.json, { chatFreeText: true, configChatFreeText: true, overridden: false });

  // OFF — the CHAT_MODE event must arrive well before the 10 s sweep would have noticed
  const t0 = Date.now();
  const off = await api('POST', '/admin/api/safety', { chatFreeText: false });
  assert.equal(off.status, 200);
  assert.deepEqual(off.json, { ok: true, chatFreeText: false, configChatFreeText: true, overridden: true });
  const ev = await modeEvent(A.c, 2000);
  assert.deepEqual(ev.args, [CHAT_MODE.PRESET, CHAT_MODE_REASON.SWITCH_OFF, 0]);
  assert.ok(Date.now() - t0 < 2000, 'the switch reaches the live player at once, not with the 10 s sweep');
  A.c.chat('Chào cả nhà');
  assert.deepEqual((await rejected(A.c)).args, [CHAT_CODE.PRESET_ONLY, 0]);
  assert.deepEqual((await api('GET', '/admin/api/safety')).json, { chatFreeText: false, configChatFreeText: true, overridden: true });
  assert.equal(CHAT_CODE.PRESET_ONLY, 9);

  // ON (same value as the config → the override is cleared) → the player can type free text again
  const on = await api('POST', '/admin/api/safety', { chatFreeText: true });
  assert.equal(on.status, 200);
  assert.deepEqual(on.json, { ok: true, chatFreeText: true, configChatFreeText: true, overridden: false });
  assert.deepEqual((await modeEvent(A.c, 2000)).args, [CHAT_MODE.FREE, CHAT_MODE_REASON.NONE, 0]);
  assert.deepEqual((await api('GET', '/admin/api/safety')).json, { chatFreeText: true, configChatFreeText: true, overridden: false });
  await sleep(2200);                                        // the chat bucket burst is 3
  A.c.chat('Hôm nay trời đẹp quá');                          // a DIFFERENT line: the duplicate gate would eat a repeat
  assert.equal((await A.c.op(S2C.CHAT)).text, 'Hôm nay trời đẹp quá');

  // only a real boolean is accepted; a bad body changes nothing
  assert.equal((await api('POST', '/admin/api/safety', { chatFreeText: 'maybe' })).status, 400);
  assert.equal((await api('POST', '/admin/api/safety', {})).status, 400);
  assert.equal((await api('GET', '/admin/api/safety')).json.chatFreeText, true);

  const audits = (await s.app.db.query(`SELECT detail FROM admin_audit WHERE action = 'chat_free_text' ORDER BY id`)).rows;
  assert.ok(audits.some((a) => a.detail && a.detail.from === true && a.detail.to === false), 'the OFF is audited');
  assert.ok(audits.some((a) => a.detail && a.detail.from === false && a.detail.to === true), 'the ON is audited');
});

test('the new admin routes require the admin bearer token', async () => {
  const id = crypto.randomUUID();
  const cases = [
    ['GET', '/admin/api/safety', undefined],
    ['POST', '/admin/api/safety', { chatFreeText: false }],
    ['POST', `/admin/api/players/${id}/age`, { ageBand: '18+' }],
  ];
  for (const [method, p, body] of cases) {
    const r = await rawRequest(base + p, { method, headers: { 'content-type': 'application/json' }, body });
    assert.ok(r.status === 401 || r.status === 403, `${method} ${p} → ${r.status}`);
  }
});
