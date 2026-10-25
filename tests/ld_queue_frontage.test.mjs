// All DB fixture writes below go only to bootCore's disposable PGlite memory DB.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { bootCore, connectPlayer } from '../server/test/core_util.mjs';
import { getJson } from '../server/test/helpers/client.mjs';
import { loadQuest3Content } from '../server/src/game/quest3_engine.js';

test('mandatory content has no frontage requirement, and all leased fronts leave story/jobs/party APIs usable', async () => {
  const content = await loadQuest3Content();
  // Exhaustively traverse the shipped required-content fields, including branch gates.
  const matches = [];
  function walk(v, at = '') {
    if (!v || typeof v !== 'object') return;
    for (const [key, value] of Object.entries(v)) {
      const p = at + '.' + key;
      if (/frontage|headquarters|lease|rentFront|clubId/i.test(key)) matches.push(p);
      walk(value, p);
    }
  }
  walk(content); assert.deepEqual(matches, []);
  const s = await bootCore({ CAPACITY: '3', QUEST3_ENABLED: 'true' });
  try {
    const a = await connectPlayer(s, 'FrontageA'), b = await connectPlayer(s, 'FrontageB');
    const clubs = s.app.get('clubs');
    for (const [i, front] of clubs.headquarters.entries()) {
      await s.app.db.query("INSERT INTO game.clubs(id,name,badge,headquarters,lease_until) VALUES($1,$2,'{}',$3,$4)", [randomUUID(), 'Occupied ' + i, front.id, new Date(Date.now() + 86400000)]);
    }
    const created = await clubs.command(a.account.id, { reqId: randomUUID(), kind: 'create', name: 'Queue Frontage', badge: { part: 'flower', color: '#168b88' } });
    await assert.rejects(clubs.command(a.account.id, { reqId: randomUUID(), kind: 'rent', front: clubs.headquarters[0].id }), { code: 'front_taken' });
    assert.ok(created.created);
    const headers = { authorization: 'Bearer ' + a.tokens.accessToken };
    for (const route of ['/v1/quest3/state', '/v1/quest3/catalog', '/v1/jobs3', '/v1/platform/party']) {
      const r = await getJson(s.game + route, { headers });
      assert.equal(r.status, 200, route + ': ' + JSON.stringify(r.body));
      if (route === '/v1/jobs3') assert.ok(Array.isArray(r.body.jobs));
    }
    const platform = s.app.get('platform');
    await s.app.db.query("INSERT INTO friends(account_id,friend_id,fno,via) VALUES($1,$2,1,'code'),($2,$1,1,'code')", [a.account.id, b.account.id]);
    await platform.invite(a.account.id, b.account.id);
    const invite = await s.app.db.one('SELECT id FROM game.party_invite WHERE to_id=$1 ORDER BY expires_at DESC LIMIT 1', [b.account.id]);
    await platform.accept(b.account.id, invite.id);
    assert.equal((await platform.partyOf(a.account.id)).members.length, 2);
    await a.c.close(); await b.c.close();
  } finally { await s.app.stop(); }
});
