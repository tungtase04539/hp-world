import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { loadConfig } from '../src/config.js';

const config = (days) => loadConfig({ env: {}, envFile: null, overrides: {
  NODE_ENV: 'test', PGLITE_DIR: 'memory', ...(days === undefined ? {} : { TOMBSTONE_PURGE_DAYS: String(days) }),
} });

test('tombstone retention is opt-in; legal holds survive and foreign-key dependants are cleared', async (t) => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close());
  await migrate(db);
  const purgeModule = await import('../src/admin/purge.js').catch((error) => {
    if (error.code === 'ERR_MODULE_NOT_FOUND') return {};
    throw error;
  });
  const purge = purgeModule.purgeTombstones ?? (async () => ({ accounts: 0 }));
  const records = [];
  const log = { info: (message, fields) => records.push({ message, fields }), warn: (message, fields) => records.push({ message, fields }) };
  const account = async (age) => (await db.one(`INSERT INTO accounts (status, deleted_at)
    VALUES ('deleted', now() - $1 * interval '1 day') RETURNING id`, [age])).id;
  const old = await account(40);
  const recent = await account(2);
  const open = await account(40);
  const active = await account(40);
  const permanent = await account(40);
  const reporter = await account(40);
  const instant = await account(40);
  const authPending = await account(40);
  await db.query(`INSERT INTO reports (target_id, status, resolved_at) VALUES ($1, 'dismissed', now() - interval '20 days')`, [old]);
  await db.query(`INSERT INTO reports (target_id, status) VALUES ($1, 'open')`, [open]);
  await db.query(`INSERT INTO reports (target_id, reporter_id, status) VALUES ($1, $2, 'open')`, [open, reporter]);
  await db.query(`INSERT INTO sanctions (account_id, kind, until) VALUES ($1, 'ban', now() + interval '1 day')`, [active]);
  await db.query(`INSERT INTO sanctions (account_id, kind) VALUES ($1, 'mute')`, [permanent]);
  await db.query(`INSERT INTO sanctions (account_id, kind) VALUES ($1, 'warn')`, [instant]);
  await db.query('INSERT INTO auth_deletions (account_id) VALUES ($1)', [authPending]);
  await db.query(`INSERT INTO sanctions (account_id, kind, revoked_at) VALUES ($1, 'mute', now())`, [old]);
  await db.query(`INSERT INTO deletion_requests (account_id, status, done_at) VALUES ($1, 'done', now())`, [old]);
  await db.query(`INSERT INTO playtime_daily (account_id, day, seconds) VALUES ($1, current_date, 10)`, [old]);
  const positionWatermarks = await db.one(`SELECT 1 AS present FROM information_schema.tables
    WHERE table_schema=current_schema() AND table_name='persist_position_watermarks'`);
  if (positionWatermarks) await db.query(`INSERT INTO persist_position_watermarks (writer_id, account_id, sequence)
    VALUES (gen_random_uuid(), $1, 1)`, [old]);
  await db.exec(`CREATE TABLE j6_future_account_dependency (account_id uuid REFERENCES accounts(id) ON DELETE CASCADE)`);
  await db.query('INSERT INTO j6_future_account_dependency VALUES ($1)', [old]);

  const locks = [];
  const transaction = db.tx.bind(db);
  db.tx = (work) => transaction((query) => work({
    ...query,
    query: (sql, params) => {
      if (/SELECT id FROM (reports|sanctions).*FOR UPDATE/.test(sql)) locks.push(sql);
      return query.query(sql, params);
    },
    one: (sql, params) => {
      if (sql.includes('AS held')) {
        assert.ok(locks.some((statement) => statement.includes('FROM reports')));
        assert.ok(locks.some((statement) => statement.includes('FROM sanctions')));
        locks.length = 0;
      }
      return query.one(sql, params);
    },
  }));

  await purge({ db, days: config().retention?.tombstoneDays, log });
  assert.equal((await db.one('SELECT count(*)::int AS n FROM accounts')).n, 8);
  assert.equal(config().retention?.tombstoneDays ?? 0, 0);
  assert.equal(config(0).retention?.tombstoneDays ?? 0, 0);

  await purge({ db, days: config(30).retention?.tombstoneDays, log });
  assert.equal(await db.one('SELECT id FROM accounts WHERE id = $1', [old]), null, 'expired tombstone is deleted');
  assert.equal(await db.one('SELECT id FROM accounts WHERE id = $1', [instant]), null, 'instant warning is not an active sanction');
  for (const id of [recent, open, active, permanent, reporter, authPending]) assert.ok(await db.one('SELECT id FROM accounts WHERE id = $1', [id]));
  for (const table of ['reports', 'sanctions', 'deletion_requests']) {
    const column = table === 'reports' ? 'target_id' : 'account_id';
    assert.equal((await db.one(`SELECT count(*)::int AS n FROM ${table} WHERE ${column} = $1`, [old])).n, 0);
  }

  const fks = (await db.query(`SELECT kcu.table_schema, kcu.table_name, kcu.column_name
    FROM information_schema.referential_constraints rc
    JOIN information_schema.key_column_usage kcu ON kcu.constraint_catalog=rc.constraint_catalog
      AND kcu.constraint_schema=rc.constraint_schema AND kcu.constraint_name=rc.constraint_name
    JOIN information_schema.key_column_usage parent ON parent.constraint_catalog=rc.unique_constraint_catalog
      AND parent.constraint_schema=rc.unique_constraint_schema AND parent.constraint_name=rc.unique_constraint_name
      AND parent.ordinal_position=kcu.position_in_unique_constraint
    WHERE parent.table_schema=current_schema() AND parent.table_name='accounts' AND parent.column_name='id'`)).rows;
  assert.ok(fks.some((fk) => fk.table_name === 'j6_future_account_dependency'));
  const quote = (value) => `"${value.replaceAll('"', '""')}"`;
  for (const fk of fks) {
    const table = `${quote(fk.table_schema)}.${quote(fk.table_name)}`;
    const result = await db.one(`SELECT count(*)::int AS n FROM ${table} WHERE ${quote(fk.column_name)}=$1`, [old]);
    assert.equal(result.n, 0, `${fk.table_schema}.${fk.table_name}.${fk.column_name}`);
  }
  console.log(`Account FK columns checked: ${fks.map((fk) => `${fk.table_schema}.${fk.table_name}.${fk.column_name}`).sort().join(', ')}`);
  await purge({ db, days: config(30).retention?.tombstoneDays, log });
  assert.equal((await db.one('SELECT count(*)::int AS n FROM accounts')).n, 6);
  await db.query('DELETE FROM auth_deletions WHERE account_id=$1', [authPending]);
  await purge({ db, days: config(30).retention?.tombstoneDays, log });
  assert.equal(await db.one('SELECT id FROM accounts WHERE id=$1', [authPending]), null);
  const output = JSON.stringify(records);
  for (const id of [old, recent, open, active, permanent, reporter, instant, authPending]) assert.ok(!output.includes(id));
  assert.ok(records.length > 0);
  for (const entry of records) assert.ok(Object.values(entry.fields).every((value) => typeof value === 'number'));
});

test('purge clears restrictive party references without deleting another player\'s party', async (t) => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close());
  await migrate(db);
  const { purgeTombstones } = await import('../src/admin/purge.js').catch((error) => {
    if (error.code === 'ERR_MODULE_NOT_FOUND') return {};
    throw error;
  });
  assert.equal(typeof purgeTombstones, 'function');
  const old = await db.one(`INSERT INTO accounts (status, deleted_at)
    VALUES ('deleted', now() - interval '40 days') RETURNING id`);
  const solo = await db.one(`INSERT INTO accounts (status, deleted_at)
    VALUES ('deleted', now() - interval '40 days') RETURNING id`);
  const survivor = await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id');
  const party = await db.one('INSERT INTO game.party (leader_id) VALUES ($1) RETURNING id', [old.id]);
  const soloParty = await db.one('INSERT INTO game.party (leader_id) VALUES ($1) RETURNING id', [solo.id]);
  await db.query(`INSERT INTO game.party_member (account_id, party_id) VALUES ($1, $2), ($3, $2), ($4, $5)`,
    [old.id, party.id, survivor.id, solo.id, soloParty.id]);
  await db.query(`INSERT INTO game.party_invite (party_id, from_id, to_id, expires_at)
    VALUES ($1, $2, $3, now() + interval '1 day'), ($1, $3, $2, now() + interval '1 day')`,
    [party.id, old.id, survivor.id]);

  const result = await purgeTombstones({ db, days: 30 });
  assert.equal(result.accounts, 2);
  assert.equal(await db.one('SELECT id FROM accounts WHERE id=$1', [old.id]), null);
  assert.equal(await db.one('SELECT id FROM accounts WHERE id=$1', [solo.id]), null);
  assert.equal((await db.one('SELECT leader_id FROM game.party WHERE id=$1', [party.id])).leader_id, survivor.id);
  assert.ok(await db.one('SELECT account_id FROM game.party_member WHERE account_id=$1', [survivor.id]));
  assert.equal(await db.one('SELECT id FROM game.party WHERE id=$1', [soloParty.id]), null);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM game.party_invite')).n, 0);
  assert.equal((await purgeTombstones({ db, days: 30 })).accounts, 0);
});
