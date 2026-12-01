import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createDb} from '../src/db/db.js';
import {migrate, MIGRATIONS_DIR} from '../src/db/migrate.js';

// Also proves that this test fails on the untouched base before opening a DB.
const sql = fs.readFileSync(new URL('../src/db/migrations/233_v2_migrate.sql', import.meta.url), 'utf8');
test('G21 migration is bookkeeping only and provides the receipt contract', () => {
  assert.match(sql, /CREATE TABLE\s+v2_migrate_receipt\b/);
  assert.doesNotMatch(sql, /^\s*(?:INSERT|UPDATE|DELETE|TRUNCATE)\b/im);
  assert.doesNotMatch(sql, /ALTER TABLE\s+(?!v2_migrate_)/);
});
for (const schema of ['public', 'game']) test(`G21 migration 233: ${schema}, idempotence, RLS, C2 and constraints`, async () => {
  const db = await createDb({driver:'pglite', pgliteDir:'memory'});
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g21-schema-'));
  try {
    if (schema === 'game') {
      await db.exec('CREATE SCHEMA game; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game; SET search_path=game,pg_catalog,pg_temp;');
      db.schema = 'game';
    }
    for (const file of fs.readdirSync(MIGRATIONS_DIR)) if (/^\d{3}_.*\.sql$/.test(file) && Number(file.slice(0,3)) < 233) fs.copyFileSync(path.join(MIGRATIONS_DIR,file), path.join(dir,file));
    await migrate(db, {dir});
    const tables = (await db.query("SELECT schemaname,tablename FROM pg_tables WHERE schemaname IN ('public','game') ORDER BY 1,2")).rows;
    const applied = await migrate(db);
    assert.ok(applied.applied.includes('233_v2_migrate.sql'));
    assert.deepEqual((await migrate(db)).applied, []);
    const after = (await db.query("SELECT schemaname,tablename FROM pg_tables WHERE schemaname IN ('public','game') ORDER BY 1,2")).rows;
    assert.deepEqual(after.filter(r => /^v2_migrate_/.test(r.tablename) && !tables.some(t => t.schemaname===r.schemaname && t.tablename===r.tablename)), [
      {schemaname:schema,tablename:'v2_migrate_receipt'}, {schemaname:schema,tablename:'v2_migrate_run'},
    ]);
    assert.equal((await db.one("SELECT count(*)::int n FROM pg_tables WHERE schemaname=$1 AND tablename LIKE 'economy_%'", [schema])).n, 8);
    assert.equal((await db.one("SELECT count(*)::int n FROM pg_constraint WHERE contype='f' AND confrelid='accounts'::regclass AND confdeltype NOT IN ('c','n')")).n, 0);
    const security = (await db.query("SELECT c.relname,c.relrowsecurity,c.relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname=$1 AND c.relname IN ('v2_migrate_run','v2_migrate_receipt')", [schema])).rows;
    assert.equal(security.length, 2);
    for (const row of security) { assert.equal(row.relrowsecurity, true); assert.equal(row.relforcerowsecurity, schema==='game'); }
    if (schema === 'game') {
      const policies = (await db.query("SELECT policyname,roles FROM pg_policies WHERE schemaname='game' AND tablename IN ('v2_migrate_run','v2_migrate_receipt')")).rows;
      assert.equal(policies.length, 2);
      for (const p of policies) { assert.equal(p.policyname, 'server_only'); assert.deepEqual(p.roles, ['hp_game']); }
    }
    const account = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    const run = (await db.one("INSERT INTO v2_migrate_run(status,script_version,plan_digest) VALUES('running','test','hash') RETURNING id")).id;
    await assert.rejects(db.query("INSERT INTO v2_migrate_run(status,script_version,plan_digest) VALUES('running','test','hash')"), /unique/);
    await assert.rejects(db.query("INSERT INTO v2_migrate_run(status,script_version,plan_digest) VALUES('other','test','hash')"), /check/);
    await db.query("INSERT INTO v2_migrate_receipt(run_id,step,account_id,source_digest,written) VALUES($1,'quan_cart',$2,'hash','{}')", [run,account]);
    const next = (await db.one("INSERT INTO v2_migrate_run(status,script_version,plan_digest) VALUES('done','test','hash') RETURNING id")).id;
    await assert.rejects(db.query("INSERT INTO v2_migrate_receipt VALUES($1,'quan_cart',$2,'hash','{}',now())", [next,account]), /unique/);
    await assert.rejects(db.query("INSERT INTO v2_migrate_receipt VALUES($1,'origin',$2,'hash','{}',now())", [next,account]), /check/);
    await db.query('DELETE FROM accounts WHERE id=$1', [account]);
    assert.equal((await db.one('SELECT count(*)::int n FROM v2_migrate_receipt')).n, 0);
  } finally { await db.close(); fs.rmSync(dir, {recursive:true, force:true}); }
});
