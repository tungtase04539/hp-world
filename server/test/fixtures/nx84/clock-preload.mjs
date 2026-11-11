// Only the child wall clock is controlled. Timers and performance.now stay real.
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { vnDay, realMsUntilGameHour } from '../../../../js/shared/v2/clock.js';

const ambient = Date.parse(process.env.NX84_AMBIENT_ISO);
if (!Number.isSafeInteger(ambient)) throw Error('NX84_AMBIENT_ISO must be a UTC instant');
Date.now = () => ambient;
const emit = value => fs.writeSync(1, 'NX84_TRACE ' + JSON.stringify(value) + '\n');
const iso = at => new Date(at).toISOString();
const aligned = Math.ceil(ambient + realMsUntilGameHour(ambient, 8));
emit({ kind: 'clock', pid: process.pid, node: process.version, ambient: iso(ambient), aligned: iso(aligned), alignedVnDay: vnDay(aligned) });

// Observe the real driver at its public query boundary, including transactions.
// No SQL, arguments, responses or errors are replaced by this observer.
const databases = new WeakMap();
let opened = 0, closed = 0;
const identify = db => {
  if (!databases.has(db)) { databases.set(db, ++opened); emit({ kind: 'db-open', id: opened, storage: 'memory' }); }
};
function observe(sql, args, rows) {
  if (sql.startsWith('INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at)') && args?.[3] === 1750000) {
    emit({ kind: 'seed-wage', account: args[0], source: args[2], amount: args[3], at: iso(args[4]), vnDay: vnDay(+args[4]) });
  }
  if (sql.startsWith('INSERT INTO v2_jobs4_task') && sql.includes(',9000)')) {
    emit({ kind: 'seed-completed', account: args[0], taskId: args[1], jobId: 'boc_xep', status: 'done', seconds: 9000, at: iso(args[2]), vnDay: vnDay(+args[2]) });
  }
  if (sql.includes('SELECT COALESCE(sum(amount),0) AS amount FROM wallet_ledger')) {
    emit({ kind: 'earned', account: args[0], start: iso(args[1]), end: iso(args[2]), earnedToday: Number(rows[0].amount) });
  }
  if (sql.includes('SELECT COALESCE(sum(active_seconds),0) AS seconds')) {
    emit({ kind: 'worked', account: args[0], jobId: args[1], start: iso(args[2]), end: iso(args[3]), minutesWorkedToday: Number(rows[0].seconds) / 60 });
  }
  if (sql.startsWith('UPDATE v2_jobs4_task t SET job_id=$3,status=')) {
    const result = JSON.parse(args[9]);
    emit({ kind: 'settled', at: iso(args[8]), vnDay: vnDay(+args[8]), result });
  }
}
const query = PGlite.prototype.query, transaction = PGlite.prototype.transaction, close = PGlite.prototype.close;
PGlite.prototype.query = async function(sql, args, ...rest) {
  identify(this);
  const result = await query.call(this, sql, args, ...rest);
  observe(sql, args, result.rows);
  return result;
};
PGlite.prototype.transaction = function(fn, ...rest) {
  identify(this);
  return transaction.call(this, async tx => {
    const original = tx.query;
    tx.query = async (sql, args, ...options) => {
      const result = await original.call(tx, sql, args, ...options);
      observe(sql, args, result.rows);
      return result;
    };
    return fn(tx);
  }, ...rest);
};
PGlite.prototype.close = async function(...args) {
  identify(this);
  const result = await close.apply(this, args);
  closed++;
  emit({ kind: 'db-close', id: databases.get(this) });
  return result;
};
process.on('exit', code => emit({ kind: 'exit', pid: process.pid, code, opened, closed,
  maxRssKiB: process.resourceUsage().maxRSS, activeResources: process.getActiveResourcesInfo() }));
