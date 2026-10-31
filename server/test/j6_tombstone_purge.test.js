import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootTestServer } from './helpers/client.mjs';

async function account(db, name) {
  const a = await db.one("INSERT INTO accounts(kind,status,deleted_at) VALUES('guest','deleted',now()-interval '40 days') RETURNING id", []);
  await db.query('INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,$2,1,$2)', [a.id, name]);
  await db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,current_date,3)', [a.id]);
  return a.id;
}

async function fkRows(db, id) {
  const refs = (await db.query(`
    SELECT tc.table_schema, tc.table_name, kcu.column_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu ON kcu.constraint_name=tc.constraint_name AND kcu.table_schema=tc.table_schema
      JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name=tc.constraint_name AND ccu.table_schema=tc.table_schema
     WHERE tc.constraint_type='FOREIGN KEY' AND ccu.table_name='accounts' AND ccu.column_name='id'`)).rows;
  const out = [];
  for (const r of refs) {
    const q = `SELECT count(*) AS n FROM "${r.table_schema}"."${r.table_name}" WHERE "${r.column_name}"=$1`;
    out.push({ ...r, n: Number((await db.one(q, [id])).n) });
  }
  return out;
}

test('tombstone purge is disabled by default', async (t) => {
  const s = await bootTestServer({ HP_VOICE_ENABLED: 'false' });
  t.after(() => s.app.stop());
  const id = await account(s.app.db, 'j6-off');
  const before = await s.app.db.one('SELECT status FROM accounts WHERE id=$1', [id]);
  const out = await s.app.get('tombstonePurge').run();
  assert.equal(out.purged, 0);
  assert.deepEqual(await s.app.db.one('SELECT status FROM accounts WHERE id=$1', [id]), before);
});

test('purge removes old tombstones and dependent rows, while retaining holds and recent rows', async (t) => {
  const s = await bootTestServer({ TOMBSTONE_PURGE_DAYS: '30', HP_VOICE_ENABLED: 'false' });
  t.after(() => s.app.stop());
  const old = await account(s.app.db, 'j6-old');
  const recent = await account(s.app.db, 'j6-recent');
  await s.app.db.query("UPDATE accounts SET deleted_at=now()-interval '10 days' WHERE id=$1", [recent]);
  const open = await account(s.app.db, 'j6-open');
  await s.app.db.query("INSERT INTO reports(target_id,status) VALUES($1,'open')", [open]);
  const sanctioned = await account(s.app.db, 'j6-sanction');
  await s.app.db.query("INSERT INTO sanctions(account_id,kind,until) VALUES($1,'ban',now()+interval '1 day')", [sanctioned]);
  await s.app.db.query("INSERT INTO deletion_requests(account_id,status,done_at,done_by) VALUES($1,'done',now(),'test')", [old]);
  const before = await fkRows(s.app.db, old);
  assert.ok(before.some((x) => x.table_name === 'characters' && x.n > 0));

  const first = await s.app.get('tombstonePurge').run();
  assert.equal(first.purged, 1);
  assert.equal(await s.app.db.one('SELECT 1 FROM accounts WHERE id=$1', [old]), null);
  assert.equal(await s.app.db.one('SELECT 1 FROM accounts WHERE id=$1', [recent]) !== null, true);
  assert.equal(await s.app.db.one('SELECT 1 FROM accounts WHERE id=$1', [open]) !== null, true);
  assert.equal(await s.app.db.one('SELECT 1 FROM accounts WHERE id=$1', [sanctioned]) !== null, true);
  for (const row of before) assert.equal(Number((await s.app.db.one(`SELECT count(*) AS n FROM "${row.table_schema}"."${row.table_name}" WHERE "${row.column_name}"=$1`, [old])).n), 0, `${row.table_name} retained rows`);
  const second = await s.app.get('tombstonePurge').run();
  assert.equal(second.purged, 0);
});
