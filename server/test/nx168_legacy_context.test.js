import test from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createServices } from '../src/app.js';
import { createI1JobComposition } from '../src/game/v2/integration/jobs.js';

test('NX168 mixed transaction refreshes venues without re-entering the warmed global authority', async t => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close());
  await migrate(db);
  const id = (await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  const session = { state: 'active', entity: { x: 0, z: 0 } };
  const weather = { kind: 'clear', rain: false, key: null };
  const app = { ...createServices(), db, nowMs: () => Date.UTC(2026, 10, 12), log: { warn() {} } };
  app.provide('sessions', { byAccount: new Map([[id, session]]) });
  let inside = false, calls = 0;
  app.provide('quest3Authority', { async context(accountId) {
    calls++;
    assert.equal(inside, false, 'the warmed authority may perform global DB reads and must stay outside q');
    await db.one('SELECT id FROM accounts WHERE id=$1', [accountId]);
    return { canPlay: true, age: '18+', position: { x: 0, z: 0 }, venues: [] };
  } });
  const { mixed } = await createI1JobComposition(app, {
    weather: { snapshot: () => ({ weather, state: { wind: 0 } }) },
  });
  const warmed = await mixed.authority.context(id);
  await db.tx(async q => {
    inside = true;
    try {
      await q.query('INSERT INTO v2_fleet(account_id,licensed_at) VALUES($1,now())', [id]);
      await q.query("INSERT INTO v2_fleet_vehicles(account_id,vehicle_id,kind) VALUES($1,'vehicle.1','motorbike')", [id]);
      const ctx = await mixed.authority.contextInTx(q, id);
      assert.deepEqual(ctx.venues, ['giao_hang', 'taxi', 'xe_om', 'xe_tai']);
      assert.deepEqual(ctx, { ...warmed, venues: ctx.venues, weather, weatherState: 'clear' });
    } finally { inside = false; }
  });
  assert.equal(calls, 1, 'the transaction refreshes ownership through q, retaining the warmed authority snapshot');
});
