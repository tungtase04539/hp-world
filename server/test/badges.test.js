// D2-9 — huy hiệu phía máy chủ (DOT2_SPEC §0.1 dòng huy hiệu, §2.6, §2.8, §2.10).
// Covers: import once (409 the second time, two racing requests → one 200/one 409), clamps and junk progress,
// empty list still counts as imported, GET shape, 401 for a bad token / erased account, 413 over 8 KB, the
// BADGES_IMPORT switch at boot AND at runtime, and eraseAccount removing account_badges + badges_imported_at.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, guest, post } from './core_util.mjs';
import { rawRequest } from './helpers/safety.mjs';
import { BADGES, badgesFromProgress } from '../../js/shared/badges.js';

let s;
before(async () => { s = await bootCore(); });
after(async () => { await s.app.stop('test'); });

const bearer = (g) => ({ authorization: 'Bearer ' + g.accessToken, 'content-type': 'application/json' });
const adminHeaders = (srv = s) => ({ authorization: 'Bearer ' + srv.config.secrets.adminToken, 'content-type': 'application/json' });
function call(srv, g, method, path, body) {
  return rawRequest(srv.game + path, {
    method,
    headers: bearer(g),
    body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)),
  });
}
const imp = (g, progress, srv = s) => call(srv, g, 'POST', '/v1/account/badges/import', { progress });
const getB = (g, srv = s) => call(srv, g, 'GET', '/v1/account/badges');
const stored = async (id) => (await s.app.db.query('SELECT badge FROM account_badges WHERE account_id = $1 ORDER BY badge', [id])).rows.map((r) => r.badge);
const importedAt = async (id) => (await s.app.db.one('SELECT badges_imported_at FROM accounts WHERE id = $1', [id])).badges_imported_at;

// -------------------------------------------------------------------------------------------------------------------
test('GET before any import: empty list, importedAt null', async () => {
  const g = await guest(s, 'BadgeTrong');
  const r = await getB(g);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.deepEqual(r.json, { badges: [], importedAt: null });
});

// -------------------------------------------------------------------------------------------------------------------
test('import: badges derived + clamped by badgesFromProgress, stored once, then 409 badges_done', async () => {
  const g = await guest(s, 'BadgeMot');
  // 5 unique flowers (flowers: 99 is IGNORED because flowerIdx is present and wins), food true, 6 places:
  // hoa_5 + an_ngon + dia_danh_5; NOT hoa_10 (only 5), NOT tron_ven (needs 10 flowers + 15 places).
  const progress = { flowerIdx: [0, 1, 2, 3, 4, 4, 63, 64], flowers: 99, food: true, discovered: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'], allDone: true };
  const want = ['hoa_5', 'an_ngon', 'dia_danh_5'];
  assert.deepEqual(badgesFromProgress(progress), want);

  const r = await imp(g, progress);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.deepEqual(r.json, { badges: want, imported: true });
  assert.deepEqual(await stored(g.account.id), want.slice().sort(), 'one row per badge id');

  const at = await importedAt(g.account.id);
  assert.ok(at instanceof Date, 'accounts.badges_imported_at is set');

  const got = await getB(g);
  assert.equal(got.status, 200);
  assert.deepEqual(got.json.badges.map((b) => b.id), want, 'GET keeps the BADGES table order');
  for (const b of got.json.badges) {
    assert.ok(Math.abs(Date.parse(b.at) - Date.now()) < 60_000);
    assert.deepEqual(Object.keys(b).sort(), ['at', 'id']);
  }
  assert.equal(got.json.importedAt, new Date(at).toISOString());

  // a second (even richer) import is refused and changes NOTHING
  const r2 = await imp(g, { flowerIdx: Array.from({ length: 10 }, (_, i) => i), food: true, discovered: Array.from({ length: 20 }, (_, i) => 'p' + i), allDone: true });
  assert.equal(r2.status, 409);
  assert.equal(r2.json.error, 'badges_done');
  assert.deepEqual(await stored(g.account.id), want.slice().sort(), 'no partial second set');
  assert.equal(new Date(await importedAt(g.account.id)).toISOString(), new Date(at).toISOString(), 'importedAt unchanged');
});

// -------------------------------------------------------------------------------------------------------------------
test('an empty badge list still counts as imported (200, badges: [])', async () => {
  const g = await guest(s, 'BadgeRong');
  const r = await imp(g, {});
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, { badges: [], imported: true });
  assert.ok(await importedAt(g.account.id), 'marked imported even with no badge');
  assert.deepEqual(await stored(g.account.id), []);
  const r2 = await imp(g, { food: true });       // too late: the one-shot import is spent
  assert.equal(r2.status, 409);
  assert.equal(r2.json.error, 'badges_done');
  assert.deepEqual(await stored(g.account.id), [], 'a later import cannot add badges');
});

// -------------------------------------------------------------------------------------------------------------------
test('400 bad_progress for anything but a plain object; a failed call spends nothing', async () => {
  const g = await guest(s, 'BadgeRac');
  const bad = [
    undefined, null, 'x', 5, true, [], ['a'], () => {},
  ];
  for (const progress of bad) {
    const r = await imp(g, progress);
    assert.equal(r.status, 400, `progress=${String(progress)} → ${r.status} ${JSON.stringify(r.json)}`);
    assert.equal(r.json.error, 'bad_progress');
  }
  // the whole JSON body being an array is not a {progress} object either
  const arrBody = await call(s, g, 'POST', '/v1/account/badges/import', [1, 2, 3]);
  assert.equal(arrBody.status, 400);
  assert.equal(arrBody.json.error, 'bad_progress');
  assert.equal(await importedAt(g.account.id), null, 'none of the refused calls marked the account');

  // junk FIELDS inside a valid object are not an error: the pure function clamps them to no badges
  const junk = await imp(g, { flowers: '5', flowerIdx: 'nope', discovered: 'abcdef', food: 1, allDone: 'true' });
  assert.equal(junk.status, 200, JSON.stringify(junk.json));
  assert.deepEqual(junk.json, { badges: [], imported: true });
});

// -------------------------------------------------------------------------------------------------------------------
test('401 unauthorized: missing / broken bearer token, and a tombstoned account on both routes', async () => {
  for (const headers of [{}, { authorization: 'Bearer ' }, { authorization: 'Bearer not-a-token' }, { authorization: 'Basic abc' }]) {
    const r = await rawRequest(s.game + '/v1/account/badges', { headers });
    assert.equal(r.status, 401, JSON.stringify(headers));
    assert.equal(r.json.error, 'unauthorized');
    const p = await rawRequest(s.game + '/v1/account/badges/import', {
      method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ progress: { flowers: 10 } }),
    });
    assert.equal(p.status, 401, JSON.stringify(headers));
    assert.equal(p.json.error, 'unauthorized');
  }

  // erased account: the access token is still a valid JWT, but §2.8 says a tombstone answers 401 everywhere
  const g = await guest(s, 'BadgeXoa');
  assert.equal((await imp(g, { flowers: 10 })).status, 200);
  const req = await post(s, '/v1/account/delete-request', { accessToken: g.accessToken });
  assert.equal(req.status, 200);
  const er = await rawRequest(s.admin + '/admin/api/deletions/' + req.body.request.id + '/erase', { method: 'POST', headers: adminHeaders(), body: '{}' });
  assert.equal(er.status, 200, JSON.stringify(er.json));

  // eraseAccount deletes the rows by hand (the accounts row stays as a tombstone) and resets the guard
  assert.deepEqual(await stored(g.account.id), [], 'account_badges rows removed');
  assert.equal(await importedAt(g.account.id), null, 'badges_imported_at reset on the tombstone');
  const after1 = await getB(g);
  assert.equal(after1.status, 401);
  assert.equal(after1.json.error, 'unauthorized');
  const after2 = await imp(g, { flowers: 5 });
  assert.equal(after2.status, 401);
  assert.equal(after2.json.error, 'unauthorized');
  assert.deepEqual(await stored(g.account.id), [], 'an erased account can never import badges again');
});

// -------------------------------------------------------------------------------------------------------------------
test('two racing imports: exactly one 200, one 409, and the stored set belongs to the winner', async () => {
  const g = await guest(s, 'BadgeDua');
  const p1 = { flowers: 5 };     // → ['hoa_5']
  const p2 = { food: true };     // → ['an_ngon']
  const [a, b] = await Promise.all([imp(g, p1), imp(g, p2)]);
  assert.deepEqual([a.status, b.status].sort((x, y) => x - y), [200, 409], `${a.status}/${b.status}`);
  const winner = a.status === 200 ? a : b;
  const loser = a.status === 200 ? b : a;
  assert.equal(loser.json.error, 'badges_done');
  assert.deepEqual(winner.json.badges, badgesFromProgress(winner === a ? p1 : p2));
  assert.deepEqual(await stored(g.account.id), winner.json.badges.slice().sort());
  // and the one-shot guard is closed for good
  assert.equal((await imp(g, { flowers: 10 })).status, 409);
});

// -------------------------------------------------------------------------------------------------------------------
test('body over 8 KB → 413, and the refused call does not spend the import', async () => {
  const g = await guest(s, 'BadgeTo');
  const big = '{"progress":{"pad":"' + 'a'.repeat(9000) + '"}}';
  assert.ok(big.length > 8192);
  const r = await call(s, g, 'POST', '/v1/account/badges/import', big);
  assert.equal(r.status, 413, JSON.stringify(r.json));
  assert.equal(r.json.error, 'payload_too_large');
  assert.equal(await importedAt(g.account.id), null);
  assert.equal((await imp(g, { flowers: 5 })).status, 200);
});

// -------------------------------------------------------------------------------------------------------------------
test('BADGES_IMPORT=false at boot: import 403, GET stays 200, and the switch can be turned back on at runtime', async () => {
  const off = await bootCore({ BADGES_IMPORT: 'false' });
  try {
    const g = await guest(off, 'BadgeTat');
    const r = await imp(g, { flowers: 10 }, off);
    assert.equal(r.status, 403, JSON.stringify(r.json));
    assert.equal(r.json.error, 'forbidden');
    assert.equal(await (async () => (await off.app.db.one('SELECT badges_imported_at FROM accounts WHERE id = $1', [g.account.id])).badges_imported_at)(), null);

    const got = await getB(g, off);
    assert.equal(got.status, 200, 'GET is never blocked by the import switch');
    assert.deepEqual(got.json, { badges: [], importedAt: null });

    const state = await rawRequest(off.admin + '/admin/api/badges', { headers: adminHeaders(off) });
    assert.equal(state.status, 200);
    assert.deepEqual(state.json, { badgesImport: false, configBadgesImport: false, overridden: false });

    const on = await rawRequest(off.admin + '/admin/api/badges', {
      method: 'POST', headers: adminHeaders(off), body: JSON.stringify({ badgesImport: true }),
    });
    assert.equal(on.status, 200, JSON.stringify(on.json));
    assert.deepEqual(on.json, { ok: true, badgesImport: true, configBadgesImport: false, overridden: true });

    const r2 = await imp(g, { flowers: 10 }, off);
    assert.equal(r2.status, 200, JSON.stringify(r2.json));
    assert.deepEqual(r2.json.badges, ['hoa_5', 'hoa_10']);
  } finally { await off.app.stop('test'); }
});

// -------------------------------------------------------------------------------------------------------------------
test('admin runtime switch (main server): off → 403 with nothing written, back on → import works, bad body → 400', async () => {
  const g = await guest(s, 'BadgeCong');
  const base = s.admin + '/admin/api/badges';
  assert.deepEqual((await rawRequest(base, { headers: adminHeaders() })).json,
    { badgesImport: true, configBadgesImport: true, overridden: false });

  // the admin route is behind the admin bearer token
  assert.equal((await rawRequest(base, { headers: {} })).status, 401);
  assert.equal((await rawRequest(base, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"badgesImport":false}' })).status, 401);

  const off = await rawRequest(base, { method: 'POST', headers: adminHeaders(), body: JSON.stringify({ badgesImport: false }) });
  assert.equal(off.status, 200);
  assert.equal(off.json.badgesImport, false);
  assert.equal(off.json.overridden, true);

  const refused = await imp(g, { flowers: 10 });
  assert.equal(refused.status, 403);
  assert.equal(refused.json.error, 'forbidden');
  assert.equal(await importedAt(g.account.id), null, 'a refused import writes nothing');

  assert.equal((await rawRequest(base, { method: 'POST', headers: adminHeaders(), body: JSON.stringify({ badgesImport: 'maybe' }) })).status, 400);

  const on = await rawRequest(base, { method: 'POST', headers: adminHeaders(), body: JSON.stringify({ badgesImport: true }) });
  assert.equal(on.status, 200);
  assert.equal(on.json.badgesImport, true);
  assert.equal(on.json.overridden, false, 'setting the config value clears the override');

  const ok = await imp(g, { flowers: 10 });
  assert.equal(ok.status, 200, JSON.stringify(ok.json));
  assert.deepEqual(ok.json.badges, ['hoa_5', 'hoa_10']);
});
