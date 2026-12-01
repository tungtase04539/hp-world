// db/migrate.js — forward-only SQL migrations from server/src/db/migrations/NNN_name.sql.
// Number ranges (one owner each, so parallel work packages never collide):
//   001–009 foundation · 010–019 S2 (game/auth) · 020–029 S3 (chat/moderation/admin) · 030–039 S5 (ops/netprobe)
// Each file runs in its own transaction under a transaction-level advisory lock (safe with several processes) and is
// recorded in schema_migrations with a sha256 checksum. Editing an applied file only logs a warning: add a new file.
import fs from 'node:fs';
import { protectGameSchema } from './security.js';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const MIGRATIONS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');
const LOCK_KEY = 72_420_001;
const FILE_RE = /^(\d{3})_([a-z0-9_]+)\.sql$/;

export function listMigrations(dir = MIGRATIONS_DIR) {
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  const out = [];
  const seen = new Map();
  for (const f of files) {
    const m = FILE_RE.exec(f);
    if (!m) throw new Error(`migrate: bad migration file name ${f} (want NNN_lower_snake.sql)`);
    const version = Number(m[1]);
    if (seen.has(version)) throw new Error(`migrate: duplicate version ${m[1]}: ${seen.get(version)} and ${f}`);
    seen.set(version, f);
    const sql = fs.readFileSync(path.join(dir, f), 'utf8').replace(/^\uFEFF/, '');
    out.push({ version, name: f, sql, checksum: crypto.createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex') });
  }
  return out;
}

export async function migrate(db, { dir = MIGRATIONS_DIR, log } = {}) {
  // Validate every file before any DB side effect; relocation and application
  // must use this same SQL/checksum snapshot even if the directory changes.
  const list = listMigrations(dir);
  // D11's immutable 110 predates D14. Apply this narrow, idempotent bridge inside
  // the migration transaction so the guard can still reject every unknown FK.
  const platformFks = fs.readFileSync(path.join(MIGRATIONS_DIR, '147_platform_account_fks.sql'), 'utf8');
  await db.tx(async q => {
    await q.query('SELECT pg_advisory_xact_lock($1)', [LOCK_KEY]);
    await q.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version integer PRIMARY KEY,
    name text NOT NULL,
    checksum text NOT NULL,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`);
    if (db.schema === 'game') { await q.exec(platformFks); await protectGameSchema(q); }
  });
  // Early D11 installations used 090–092, subsequently reserved by D10.
  // Move only matching, already-applied D11 rows; never claim a D10 migration.
  for (const [oldVersion, newVersion, oldName] of [[90,110,'090_platform.sql'],[91,111,'091_platform_photos.sql'],[92,112,'092_platform_party_chat.sql']]) {
    const replacement = list.find(m => m.version === newVersion);
    if (!replacement) continue;
    await db.tx(async q => {
      await q.query('SELECT pg_advisory_xact_lock($1)', [LOCK_KEY]);
      const old = await q.one('SELECT name,checksum FROM schema_migrations WHERE version=$1 FOR UPDATE', [oldVersion]);
      if (old?.name !== oldName) return;
      if (old.checksum !== replacement.checksum) throw new Error(`migrate: legacy D11 checksum mismatch at ${oldVersion}`);
      const next = await q.one('SELECT name,checksum FROM schema_migrations WHERE version=$1', [newVersion]);
      if (next && (next.name !== replacement.name || next.checksum !== replacement.checksum)) throw new Error(`migrate: version ${newVersion} already occupied`);
      if (next) await q.query('DELETE FROM schema_migrations WHERE version=$1', [oldVersion]);
      else await q.query('UPDATE schema_migrations SET version=$2,name=$3 WHERE version=$1', [oldVersion,newVersion,replacement.name]);
    });
  }
  // Relocate only byte-identical D10 receipts before any old version can be reused.
  // Keep applied_at and never execute CREATE TABLE again on an existing club DB.
  await db.tx(async q=>{
    await q.query('SELECT pg_advisory_xact_lock($1)', [LOCK_KEY]);
    for(const m of list.filter(m=>/^12[0-3]_club/.test(m.name))){
      const oldVersion=m.version-30,oldName=String(oldVersion).padStart(3,'0')+m.name.slice(3);
      const old=await q.one('SELECT * FROM schema_migrations WHERE version=$1 AND name=$2',[oldVersion,oldName]);
      if(!old)continue;
      if(old.checksum!==m.checksum)throw new Error(`migrate: legacy checksum mismatch ${oldName}`);
      if(await q.one('SELECT 1 FROM schema_migrations WHERE version=$1',[m.version]))throw new Error(`migrate: relocation target occupied ${m.name}`);
      await q.query('UPDATE schema_migrations SET version=$1,name=$2 WHERE version=$3',[m.version,m.name,oldVersion]);
    }
  });
  const applied = [];
  for (const m of list) {
    const done = await db.tx(async (q) => {
      await q.query('SELECT pg_advisory_xact_lock($1)', [LOCK_KEY]);
      const row = await q.one('SELECT checksum FROM schema_migrations WHERE version = $1', [m.version]);
      if (row) {
        if (row.checksum !== m.checksum) log?.warn('migration changed after it was applied (ignored; add a new file instead)', { name: m.name });
        return false;
      }
      await q.exec(m.sql);
      if (db.schema === 'game' && m.version === 110) await q.exec(platformFks);
      if (db.schema === 'game') await protectGameSchema(q);
      await q.query('INSERT INTO schema_migrations (version, name, checksum) VALUES ($1, $2, $3)', [m.version, m.name, m.checksum]);
      return true;
    });
    if (done) { applied.push(m.name); log?.info('migration applied', { name: m.name }); }
  }
  const cur = await db.one('SELECT max(version) AS v FROM schema_migrations');
  return { applied, current: cur?.v ?? 0 };
}

// Runtime role has no DDL or migration-table write privileges. Fail closed on schema drift.
export async function verifyMigrations(db) {
  const rows = (await db.query('SELECT version, checksum FROM schema_migrations')).rows;
  for (const m of listMigrations()) {
    if (!rows.some(r => r.version === m.version && r.checksum === m.checksum)) throw new Error(`Database migration required: ${m.name}`);
  }
  return { applied: [], current: Math.max(0, ...rows.map(r => r.version)) };
}
