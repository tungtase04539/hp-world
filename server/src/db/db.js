// db/db.js — Postgres behind one small interface: `pg` Pool (Docker / VPS) or PGlite (in-process Postgres 17 for tests
// and for running without Docker). Hand-written SQL only, always parameterised ($1, $2 …).
//
//   const db = await createDb(config.db, { log, metrics })
//   db.driver                      'pg' | 'pglite'
//   await db.query(sql, params)    → { rows, rowCount }
//   await db.one(sql, params)      → first row | null
//   await db.exec(sql)             multi-statement SQL, no params (migrations)
//   await db.tx(async (q) => …)    transaction; q has query/one/exec; throws → ROLLBACK
//   await db.ping()                → round-trip ms
//   await db.close()
// Type normalisation (both drivers): int8/bigserial → JS number (ids/counters/money stay < 2^53), bytea → Uint8Array
// (Buffer under pg), timestamptz → Date, date → YYYY-MM-DD, json/jsonb → parsed value.
import fs from 'node:fs';

const INT8_OID = 20;
const DATE_OID = 1082;
const toNum = (v) => (v === null ? null : Number(v));
const calendarDay = value => value;

export async function createDb(dbCfg, { log, metrics } = {}) {
  const qLat = metrics?.histogram('db_query_ms', 'database query latency (ms)');
  const qErr = metrics?.counter('db_errors_total', 'database query errors');
  const timed = async (fn) => {
    const t0 = performance.now();
    try { return await fn(); } catch (e) { qErr?.inc(); throw e; } finally { qLat?.observe(performance.now() - t0); }
  };

  if (dbCfg.driver === 'pg') {
    const pg = (await import('pg')).default;
    pg.types.setTypeParser(INT8_OID, toNum);
    // DATE is a calendar day, not a local-midnight timestamp (which shifts to yesterday in VN JSON).
    pg.types.setTypeParser(DATE_OID, calendarDay);
    const schema = dbCfg.schema || 'public';
    if (!['public', 'game'].includes(schema)) throw new Error('Invalid DB schema');
    const pool = new pg.Pool({
      // pg calls this for each new connection: password/host changes are read from the original file.
      ...(dbCfg.urlFile ? {} : { connectionString: dbCfg.url }),
      max: dbCfg.poolMax || 4, idleTimeoutMillis: 30000, connectionTimeoutMillis: 10000, maxLifetimeSeconds: schema === 'game' ? 1800 : 0,
      options: `-c search_path=${schema},pg_catalog,pg_temp${schema === 'game' ? ' -c statement_timeout=' + (dbCfg.statementTimeoutMs ?? 15000) : ''}`,
    });
    // Use a pool-specific Client subclass; do not mutate pg's global Client.
    const connection = raw => {
      const url = new URL(raw);
      const local = ['localhost', '127.0.0.1', '::1', '[::1]', 'db'].includes(url.hostname);
      if ((!local || dbCfg.requireSsl) && (!dbCfg.caFile || url.port !== '5432')) throw new Error('Remote/game DB requires CA file and session pooler port 5432');
      // Only application_name may come from URL query; host/hostaddr/SSL/options cannot override policy.
      for (const key of [...url.searchParams.keys()]) if (key !== 'application_name') url.searchParams.delete(key);
      return { connectionString: url.href, ssl: local && !dbCfg.caFile ? false : { rejectUnauthorized: true, ca: fs.readFileSync(dbCfg.caFile, 'utf8') } };
    };
    const readConnection = () => connection(dbCfg.urlFile ? fs.readFileSync(dbCfg.urlFile, 'utf8').trim() : dbCfg.url);
    let lastConnection = readConnection(); // Fail startup on invalid initial configuration.
    class ConfiguredClient extends pg.Client {
      constructor(options) {
        try { lastConnection = readConnection(); }
        catch { log?.warn('DB URL rotation: using last valid configuration'); }
        super({ ...options, ...lastConnection });
      }
    }
    pool.Client = ConfiguredClient;
    pool.on('error', (e) => log?.error('pg pool error', { err: e }));
    const wrap = (client) => ({
      query: (sql, params) => timed(async () => { const r = await client.query(sql, params); return { rows: r.rows, rowCount: r.rowCount ?? 0 }; }),
      one: (sql, params) => timed(async () => (await client.query(sql, params)).rows[0] ?? null),
      exec: (sql) => timed(() => client.query(sql)),
    });
    const db = {
      driver: 'pg',
      schema,
      ...wrap(pool),
      async tx(fn) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const deferred = [];
          const q = { ...wrap(client), beforeCommit: fn => deferred.push(fn) };
          const out = await fn(q);
          for (const work of deferred) await work();
          await client.query('COMMIT');
          return out;
        } catch (e) {
          try { await client.query('ROLLBACK'); } catch { /* connection broken */ }
          throw e;
        } finally { client.release(); }
      },
      async ping() { const t0 = performance.now(); await pool.query('SELECT 1'); return performance.now() - t0; },
      async close() { await pool.end(); },
    };
    if (schema === 'game' && !dbCfg.backgroundOnly) {
      db.background = await createDb({ ...dbCfg, poolMax: 2, backgroundOnly: true }, { log, metrics });
      const close = db.close; db.close = async () => { await db.background.close(); await close(); };
    }
    return db;
  }

  // ---- PGlite ----
  const { PGlite } = await import('@electric-sql/pglite');
  const dir = dbCfg.pgliteDir;
  const memory = !dir || dir === 'memory' || dir === ':memory:';
  if (!memory) fs.mkdirSync(dir, { recursive: true });
  const pgl = memory
    ? new PGlite({ parsers: { [INT8_OID]: toNum, [DATE_OID]: calendarDay } })
    : new PGlite(dir, { parsers: { [INT8_OID]: toNum, [DATE_OID]: calendarDay } });
  await pgl.waitReady;
  const wrapL = (h) => ({
    query: (sql, params) => timed(async () => { const r = await h.query(sql, params); return { rows: r.rows, rowCount: r.affectedRows ?? r.rows.length }; }),
    one: (sql, params) => timed(async () => (await h.query(sql, params)).rows[0] ?? null),
    exec: (sql) => timed(() => h.exec(sql)),
  });
  return {
    driver: 'pglite',
    ...wrapL(pgl),
    tx: (fn) => pgl.transaction((tx) => fn(wrapL(tx))),
    async ping() { const t0 = performance.now(); await pgl.query('SELECT 1'); return performance.now() - t0; },
    async close() { if (!pgl.closed) await pgl.close(); },
  };
}
