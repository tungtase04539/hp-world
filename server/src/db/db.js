// db/db.js — Postgres behind one small interface: `pg` Pool (Docker / VPS) or PGlite (in-process Postgres 17 for tests
// and for running without Docker). Hand-written SQL only, always parameterised ($1, $2 …).
//
//   const db = await createDb(config.db, { log, metrics })
//   db.driver                      'pg' | 'pglite'
//   await db.query(sql, params)    → { rows, rowCount }
//   await db.one(sql, params)      → first row | null
//   await db.exec(sql)             multi-statement SQL, no params (migrations)
//   await db.tx(async (q) => …)    transaction; q has query/one/exec/beforeCommit; throws → ROLLBACK
//   await db.ping()                → round-trip ms
//   await db.close()
// Type normalisation (both drivers): int8/bigserial → JS number (ids/counters/money stay < 2^53), bytea → Uint8Array
// (Buffer under pg), timestamptz → Date, date → YYYY-MM-DD, json/jsonb → parsed value.
import fs from 'node:fs';

const INT8_OID = 20;
const DATE_OID = 1082;
const toNum = (v) => (v === null ? null : Number(v));
const calendarDay = value => value;
const commitReply = error => error?.severity === 'ERROR' && /^[0-9A-Z]{5}$/.test(error.code || '');
const resetOutcome = outcome => Object.assign(outcome, { commitSent: false, commitReplied: false });

// pg-pool only listens for errors on IDLE clients. Own the error event for the entire checkout, including
// gaps between queries. Racing the work also releases a dead connection when its outstanding query never settles.
export async function runTx(pool, fn, { log, outcome = {}, wrap = client => ({
  query: (sql, params) => client.query(sql, params),
  one: async (sql, params) => (await client.query(sql, params)).rows[0] ?? null,
  exec: sql => client.query(sql),
}) } = {}) {
  resetOutcome(outcome); // Includes connect failures: no COMMIT could have reached the server.
  const client = await pool.connect();
  let connectionError, releaseError, rejectConnection;
  const disconnected = new Promise((_, reject) => { rejectConnection = reject; });
  // There can be an event between guarded operations; it must never become an unhandled rejection either.
  disconnected.catch(() => {});
  const onError = error => {
    if (connectionError) return;
    connectionError = error;
    log?.error('pg transaction client error', { failures: 1 });
    rejectConnection(error);
  };
  client.on('error', onError);
  const guard = async work => {
    if (connectionError) throw connectionError;
    const out = await Promise.race([work(), disconnected]);
    if (connectionError) throw connectionError;
    return out;
  };
  try {
    await guard(() => client.query('BEGIN'));
    const deferred = [], methods = wrap(client);
    const q = Object.fromEntries(Object.entries(methods).map(([key, method]) => [key, (...args) => guard(() => method(...args))]));
    q.beforeCommit = work => deferred.push(work);
    const out = await guard(() => fn(q));
    for (const work of deferred) await guard(work);
    await guard(() => {
      outcome.commitSent = true;
      return client.query('COMMIT');
    });
    outcome.commitReplied = true;
    return out;
  } catch (error) {
    // A connection event (including PostgreSQL FATAL/PANIC) is not a reply to COMMIT. Its watermark must be read
    // before any retry can renumber those rows, even when the event carries a SQLSTATE.
    if (outcome.commitSent && !connectionError && commitReply(error)) outcome.commitReplied = true;
    if (!connectionError) {
      try { await guard(() => client.query('ROLLBACK')); } catch (rollbackError) { releaseError = rollbackError; }
      // pg normally emits error too, but a transport adapter may only reject the query.
      if (client._queryable === false || client._ending || /^(08|57P0[123]$|ECONN|EPIPE)/.test(error.code || '')) releaseError ||= error;
    }
    throw connectionError || error;
  } finally {
    try { client.release(connectionError || releaseError); }
    finally { client.removeListener('error', onError); }
  }
}

const dbPoolRegistries = new WeakMap();

export function registerDbPoolMetrics(metrics, { pool, name, mode, max }) {
  if (!metrics) return () => {};
  let pools = dbPoolRegistries.get(metrics);
  if (!pools) {
    pools = new Map();
    dbPoolRegistries.set(metrics, pools);
    for (const [metric, field, help] of [
      ['db_pool_total', 'totalCount', 'database pool connections'],
      ['db_pool_idle', 'idleCount', 'idle database pool connections'],
      ['db_pool_waiting', 'waitingCount', 'callers waiting for a database pool connection'],
      ['db_pool_max', 'max', 'configured database pool connection limit'],
    ]) {
      metrics.gauge(metric, help, gauge => {
        gauge.values.clear(); // Each scrape replaces the rows, including closed pools.
        for (const [poolName, entry] of pools) {
          const value = entry.mode === 'pg' ? (field === 'max' ? entry.max : entry.pool[field]) : 0;
          gauge.set(value, { pool: poolName, mode: entry.mode });
        }
      });
    }
  }
  const entry = { pool, mode, max };
  pools.set(name, entry);
  return () => { if (pools.get(name) === entry) pools.delete(name); };
}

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
    const unregisterPool = registerDbPoolMetrics(metrics, {
      pool, name: dbCfg.backgroundOnly ? 'background' : schema, mode: 'pg', max: dbCfg.poolMax || 4,
    });
    const wrap = (client) => ({
      query: (sql, params) => timed(async () => { const r = await client.query(sql, params); return { rows: r.rows, rowCount: r.rowCount ?? 0 }; }),
      one: (sql, params) => timed(async () => (await client.query(sql, params)).rows[0] ?? null),
      exec: (sql) => timed(() => client.query(sql)),
    });
    const db = {
      driver: 'pg',
      schema,
      ...wrap(pool),
      tx: (fn, outcome) => runTx(pool, fn, { log, wrap, outcome }),
      async ping() { const t0 = performance.now(); await pool.query('SELECT 1'); return performance.now() - t0; },
      async close() { unregisterPool(); await pool.end(); },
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
  const unregisterPool = registerDbPoolMetrics(metrics, {
    name: dbCfg.backgroundOnly ? 'background' : (dbCfg.schema || 'public'), mode: 'pglite', max: 0,
  });
  const wrapL = (h) => ({
    query: (sql, params) => timed(async () => { const r = await h.query(sql, params); return { rows: r.rows, rowCount: r.affectedRows ?? r.rows.length }; }),
    one: (sql, params) => timed(async () => (await h.query(sql, params)).rows[0] ?? null),
    exec: (sql) => timed(() => h.exec(sql)),
  });
  return {
    driver: 'pglite',
    ...wrapL(pgl),
    async tx(fn, outcome = {}) {
      resetOutcome(outcome);
      try {
        const out = await pgl.transaction(async tx => {
          const deferred = [], q = wrapL(tx);
          q.beforeCommit = work => deferred.push(work);
          const result = await fn(q);
          for (const work of deferred) await work();
          // PGlite dispatches its implicit COMMIT immediately after this callback returns. A callback/statement
          // failure never reaches here; a PostgreSQL error reply to COMMIT is also a definite rejection.
          outcome.commitSent = true;
          return result;
        });
        outcome.commitReplied = true;
        return out;
      } catch (error) {
        if (outcome.commitSent && commitReply(error)) outcome.commitReplied = true;
        throw error;
      }
    },
    async ping() { const t0 = performance.now(); await pgl.query('SELECT 1'); return performance.now() - t0; },
    async close() { unregisterPool(); if (!pgl.closed) await pgl.close(); },
  };
}
