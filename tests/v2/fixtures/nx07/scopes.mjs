import './wasm.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createDb} from '../../../../server/src/db/db.js';
import {listMigrations, migrate} from '../../../../server/src/db/migrate.js';

export const CORE_TABLES = ['v2_account', 'v2_day'];
export const FLEET_TABLES = ['v2_fleet', 'v2_fleet_receipts', 'v2_fleet_till', 'v2_fleet_vehicles'];
export const REQUIRED = {220: '220_v2_core.sql', 240: '240_fleet_running.sql'};

export async function resetSession(db, schema) {
  assert.ok(['public', 'game'].includes(schema));
  await db.exec(`RESET ROLE; SET search_path=${schema},pg_catalog,pg_temp;`);
  // createDb's PGlite driver requires the same explicit schema hint as production
  // tests; search_path alone would omit protectGameSchema on reopen.
  db.schema = schema;
}

export async function tableNames(db, schema, owned) {
  const query = owned
    ? ['SELECT tablename FROM pg_tables WHERE schemaname=$1 AND tablename=ANY($2::text[]) ORDER BY tablename', [schema, owned]]
    : ['SELECT tablename FROM pg_tables WHERE schemaname=$1 ORDER BY tablename', [schema]];
  return (await db.query(...query)).rows.map(row => row.tablename);
}

export async function assertHistory(db, version, applied) {
  const name = REQUIRED[version];
  if (applied) assert.ok(applied.includes(name), `required migration missing from applied: ${name}; actual=${JSON.stringify(applied)}`);
  const row = await db.one('SELECT name FROM schema_migrations WHERE version=$1', [version]);
  assert.equal(row?.name ?? null, name, `required migration missing from history: ${name}`);
}

// Every fixture owns one mkdtemp root. Removal checks the real parent, prefix
// and directory type, so an unexpected path/symlink is never recursively removed.
async function removeOwned(root) {
  const parent = await fs.realpath(os.tmpdir());
  const stat = await fs.lstat(root);
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink());
  assert.equal(path.dirname(await fs.realpath(root)), parent);
  assert.ok(path.basename(root).startsWith('nx07-scope-'));
  await fs.rm(root, {recursive: true, force: true});
}

export async function createScopeFixture({schema = 'public', version, entries = listMigrations()} = {}) {
  const root = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'nx07-scope-'));
  const templates = new Map();
  let serial = 0;
  const writeMigrations = async (label, migrations) => {
    assert.match(label, /^[a-z0-9_-]+$/);
    const dir = path.join(root, `${++serial}-${label}`);
    await fs.mkdir(dir);
    for (const migration of migrations) {
      assert.match(migration.name, /^\d{3}_[a-z0-9_]+\.sql$/);
      await fs.writeFile(path.join(dir, migration.name), migration.sql);
    }
    return dir;
  };
  const fullDir = await writeMigrations('production', entries);
  const baseline = async owner => {
    if (templates.has(owner)) return templates.get(owner);
    const data = path.join(root, `template-${owner}`);
    const previous = [...templates.keys()].filter(n => n < owner).sort((a, b) => b - a)[0];
    if (previous !== undefined) await fs.cp(templates.get(previous), data, {recursive: true});
    const db = await createDb({driver: 'pglite', pgliteDir: data});
    try {
      if (previous === undefined && schema === 'game') await db.exec('CREATE SCHEMA game; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game;');
      await resetSession(db, schema);
      const dir = await writeMigrations(`before-${owner}`, entries.filter(m => m.version < owner));
      await migrate(db, {dir});
      assert.equal(await db.one('SELECT version FROM schema_migrations WHERE version=$1', [owner]), null);
    } finally {await db.close();}
    templates.set(owner, data);
    return data;
  };
  const fixture = {
    schema, entries, fullDir, writeMigrations,
    sql(owner) {return entries.find(m => m.version === owner)?.sql;},
    async ownedDir(owner) {return writeMigrations(`through-${owner}`, entries.filter(m => m.version <= owner));},
    async withDb(owner, fn) {
      const source = await baseline(owner);
      const data = path.join(root, `database-${++serial}`);
      await fs.cp(source, data, {recursive: true});
      let db;
      try {
        db = await createDb({driver: 'pglite', pgliteDir: data});
        await resetSession(db, schema);
        assert.equal(await db.one('SELECT version FROM schema_migrations WHERE version=$1', [owner]), null, 'fresh owner history on every clone');
        return await fn(db);
      } finally {
        await db?.close();
        // data is constructed only under this verified owned fixture root.
        assert.equal(path.dirname(data), root);
        await fs.rm(data, {recursive: true, force: true});
      }
    },
    async close() {await removeOwned(root);},
  };
  try {if (version !== undefined) await baseline(version);}
  catch (error) {await fixture.close(); throw error;}
  return fixture;
}

export function unrelatedMigration(entries) {
  const version = Math.max(...entries.map(m => m.version)) + 1;
  assert.ok(Number.isInteger(version) && version < 1000, 'runner requires a free three-digit migration version');
  return {
    version,
    name: `${String(version).padStart(3, '0')}_nx07_unrelated_index.sql`,
    // Existing registered foundation table: no new feature table/registry entry.
    sql: 'CREATE INDEX nx07_accounts_locale_idx ON accounts(locale);\n',
  };
}
