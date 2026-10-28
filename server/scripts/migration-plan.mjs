import { listMigrations } from '../src/db/migrate.js';

// Deliberately never calls migrate(): even migrate() on an up-to-date DB performs DDL.
export async function readMigrationPlan(db) {
  return db.tx(async q => {
    await q.exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    const state = await q.one("SELECT current_setting('transaction_read_only') AS read_only, current_setting('server_version_num') AS server_version_num, to_regclass('game.schema_migrations') IS NOT NULL AS has_ledger");
    if (state.read_only !== 'on') throw new Error('Read-only transaction required');
    const rows = state.has_ledger ? (await q.query('SELECT version,name,checksum FROM game.schema_migrations ORDER BY version')).rows : [];
    const files = listMigrations();
    const conflicts = rows.filter(r => !files.some(m => m.version === r.version && m.name === r.name && m.checksum === r.checksum));
    const role = await q.one("SELECT rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls FROM pg_roles WHERE rolname='hp_game'");
    const inherited = await q.one("SELECT count(*)::int AS n FROM pg_auth_members WHERE member=(SELECT oid FROM pg_roles WHERE rolname='hp_game')");
    const rls = await q.one("SELECT count(*)::int AS unsafe FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='game' AND c.relkind IN ('r','p') AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity)");
    return {
      dryRun: true, transactionReadOnly: true, serverVersionNum: Number(state.server_version_num),
      current: Math.max(0, ...rows.map(r => r.version)),
      pending: files.filter(m => !rows.some(r => r.version === m.version)).map(m => m.name),
      conflicts: conflicts.map(r => ({version:r.version,name:r.name})),
      roleSafe: !!role && !Object.values(role).some(Boolean) && inherited.n === 0,
      tablesWithoutForcedRls: rls.unsafe,
    };
  });
}
