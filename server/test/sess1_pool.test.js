import test from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { createLife2 } from '../src/game/life2.js';
import { FISHING_SPOTS } from '../../js/shared/life2.js';

test('SESS1 eight nearby state polls use eight checkouts instead of forty, preserving private and nearby projections', async t => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' }); t.after(() => db.close());
  await db.exec(`CREATE TABLE life2_items(account_id text,item_id text,quantity integer);
    CREATE TABLE life2_stamps(account_id text,stamp_id text);
    CREATE TABLE life2_casts(account_id text,spot_id text,cast_at timestamptz,bite_at timestamptz,expires_at timestamptz,rod_id text,bait_id text);
    CREATE TABLE life2_kites(account_id text,kite_id text,x real,z real,line real,expires_at timestamptz);`);
  const position = { ...FISHING_SPOTS[0] }, now = Date.now();
  await db.query("INSERT INTO life2_items VALUES ('self','life2_bait_tom',0),('self','life2_rod_son',1),('other','private',8)");
  await db.query("INSERT INTO life2_stamps VALUES ('self','opera'),('other','private')");
  for (const [id, expiry, spot] of [['self', now + 5000, position.id], ['other', now + 3000, position.id], ['expired', now - 5000, position.id], ['far', now + 5000, 'far-spot']]) {
    await db.query('INSERT INTO life2_casts VALUES ($1,$2,$3,$4,$5,$6,$7)', [id, spot, new Date(now), new Date(now + 1000), new Date(expiry), 'life2_rod_son', 'life2_bait_tom']);
  }
  await db.query("INSERT INTO life2_kites VALUES ('other','near',$1,$2,12,now()+interval '1 minute'),('far','far',100000,100000,12,now()+interval '1 minute'),('self','self',$1,$2,12,now()+interval '1 minute')", [position.x, position.z]);
  let active = 0, peak = 0, calls = 0, hasPosition = true;
  const counted = Object.fromEntries(['query', 'one'].map(method => [method, async (...args) => {
    calls++; active++; peak = Math.max(peak, active);
    try { return await db[method](...args); } finally { active--; }
  }]));
  const service = createLife2({ db: counted, position: () => hasPosition ? position : null, now: () => now });
  const states = await Promise.all(Array.from({ length: 8 }, () => service.state('self')));
  assert.equal(calls, 8, 'one database statement per state poll');
  assert.equal(peak, 8, 'eight callers fit a 12-connection foreground pool');
  for (const state of states) {
    assert.deepEqual(state.items, [{ item_id: 'life2_rod_son', quantity: 1 }]);
    assert.deepEqual(state.boughtBaits, ['life2_bait_tom']); assert.deepEqual(state.stamps, ['opera']);
    assert.equal(state.cast.expires_at.getTime(), now + 5000);
    assert.deepEqual(state.nearbyKites.map(row => row.kite_id), ['near']);
    assert.equal(state.nearbyCasts.length, 1); assert.equal(state.nearbyCasts[0].expires_at.getTime(), now + 3000);
    assert.ok(!JSON.stringify(state).includes('account_id'));
  }
  hasPosition = false;
  const hidden = await service.state('self');
  assert.deepEqual(hidden.nearbyKites, []); assert.deepEqual(hidden.nearbyCasts, []);
  assert.equal(hidden.cast.rod_id, 'life2_rod_son');
});
