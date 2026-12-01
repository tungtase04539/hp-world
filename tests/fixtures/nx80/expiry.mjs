import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { bootCore, connectPlayer } from './observed-core.mjs';
import { createClubs } from '../../../server/src/game/clubs.js';
import { ownClients, stopFixture } from './owned.mjs';
import { WEEK } from '../../../js/shared/club.js';

test('fixture-local lease clock preserves exact production boundaries', async t => {
  const initial = Date.UTC(2030, 0, 2, 12);
  const clock = { at: initial, now() { return this.at; } };
  const ownership = ownClients(t);
  const server = await bootCore({ CAPACITY: '3', QUEST3_ENABLED: 'true' });
  try {
    const a = await connectPlayer(server, 'BoundaryA');
    const b = await connectPlayer(server, 'BoundaryB');
    const clubs = createClubs({ db: server.app.db, now: () => clock.now(), fronts: server.app.get('clubs').headquarters });
    const front = clubs.headquarters[0];
    assert.ok(front && front.price > 0, 'real production frontage');
    const created = await clubs.command(a.account.id, { reqId: randomUUID(), kind: 'create', name: 'Boundary Club', badge: { part: 'flower', color: '#168b88' } });
    const occupied = randomUUID(), expires = initial + 86400000;
    await server.app.db.query("INSERT INTO game.clubs(id,name,badge,headquarters,lease_until) VALUES($1,'Boundary Occupied','{}',$2,$3)", [occupied, front.id, new Date(expires)]);
    await server.app.db.query('UPDATE game.clubs SET fund=$2 WHERE id=$1', [created.created, front.price * 3]);
    await server.app.db.query("INSERT INTO game.club_members(account_id,club_id,role) VALUES($1,$2,'member')", [b.account.id, created.created]);
    const command = id => clubs.command(id, { reqId: randomUUID(), kind: 'rent', front: front.id });
    clock.at = expires - 1;
    await assert.rejects(command(a.account.id), { code: 'front_taken' });
    await assert.rejects(command(b.account.id), { code: 'role_required' });
    assert.equal((await server.app.db.one('SELECT headquarters FROM game.clubs WHERE id=$1', [occupied])).headquarters, front.id);
    assert.equal((await server.app.db.one('SELECT fund FROM game.clubs WHERE id=$1', [created.created])).fund, front.price * 3);
    clock.at = expires;
    await command(a.account.id);
    const held = await server.app.db.one('SELECT headquarters,lease_until,fund FROM game.clubs WHERE id=$1', [created.created]);
    assert.equal(held.headquarters, front.id);
    assert.equal(+held.lease_until, expires + WEEK, 'production lease duration unchanged at exact expiry');
    assert.equal(held.fund, front.price * 2);
    assert.equal((await server.app.db.one('SELECT headquarters FROM game.clubs WHERE id=$1', [occupied])).headquarters, null);
    clock.at = expires + 1;
    await assert.rejects(command(b.account.id), { code: 'role_required' });
    assert.equal(+((await server.app.db.one('SELECT lease_until FROM game.clubs WHERE id=$1', [created.created])).lease_until), expires + WEEK);
  } finally { await stopFixture(server, ownership); }
  // A second fixture in the same process must get a new closure and empty DB.
  const freshClock = { at: initial, now() { return this.at; } };
  const fresh = await bootCore({ CAPACITY: '3', QUEST3_ENABLED: 'true' });
  try {
    const clubs = createClubs({ db: fresh.app.db, now: () => freshClock.now(), fronts: fresh.app.get('clubs').headquarters });
    assert.equal(freshClock.now(), initial);
    assert.equal(clock.now(), initial + 86400001);
    assert.notEqual(clock, freshClock);
    assert.equal((await fresh.app.db.one('SELECT count(*)::int AS n FROM accounts')).n, 0);
    assert.equal((await fresh.app.db.one('SELECT count(*)::int AS n FROM game.clubs')).n, 0);
    assert.equal(fresh.app.get('queue').stats().reserved, 0);
    assert.ok(clubs.headquarters.length > 0);
  } finally { await stopFixture(fresh, ownership); }
});
