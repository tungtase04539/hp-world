import { dailyCostItems, settle, costKey, DAILY_LEDGER_KIND, MINUTE_S } from '../../../../js/shared/v2/needs/daily_costs.js';
import { isDayPlayed, vnDay } from '../../../../js/shared/v2/clock.js';
import { ledger } from '../quest3_store.js';

export function createDailyCostStorage() {
  return {
    async lock(q, id) {
      if (!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE", [id])) throw new Error('not_eligible');
    },
    done: (q, id, day) => q.one('SELECT result FROM v2_needs_cost_days WHERE account_id=$1 AND vn_day=$2', [id, day]),
    async playedDays(q, id, day) {
      return (await q.one('SELECT count(*)::int AS n FROM v2_needs_cost_days WHERE account_id=$1 AND vn_day<$2', [id, day])).n;
    },
    async balance(q, id) {
      return Number((await q.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1', [id]))?.balance ?? 0);
    },
    async finish(q, id, day, result) {
      await q.query('INSERT INTO v2_needs_cost_days(account_id,vn_day,result) VALUES($1,$2,$3)', [id, day, JSON.stringify(result)]);
    },
  };
}

/** Only invoked from an HTTP/internal command, never a timer or simulation tick.
 * No G7/G8/G9 table names occur here. Sources return that day's trusted holdings.
 * Their onShort participates in THIS q transaction; throw to roll everything back.
 */
export function createDailyCosts({ db, tables, playtime, now = Date.now, ledgerKind = DAILY_LEDGER_KIND,
  storage = createDailyCostStorage(), debit = (q, id, key, kind, amount) => ledger(q, id, key, kind, -amount, 'none', 'expense') } = {}) {
  const sources = new Map();
  const registerSource = (kind, source) => {
    if (!['home', 'place', 'helper', 'driver'].includes(kind) || typeof source?.holdings !== 'function' || typeof source?.onShort !== 'function') throw new TypeError('invalid_cost_source');
    if (sources.has(kind)) throw new Error('cost_source_registered');
    sources.set(kind, source);
    return () => { if (sources.get(kind) === source) sources.delete(kind); };
  };
  async function run(id, at = now()) {
    const minutes = await playtime.usedTodayS(id) / MINUTE_S;
    if (!isDayPlayed(minutes)) return { charge: [], short: [] };
    const day = vnDay(at);
    if (typeof day !== 'string') throw new TypeError('invalid_time');
    return db.tx(async q => {
      await storage.lock(q, id);
      const old = await storage.done(q, id, day);
      if (old) return old.result;
      const playedDays = await storage.playedDays(q, id, day), holdings = [];
      for (const [kind, source] of sources) {
        const rows = await source.holdings(q, id, day);
        if (!Array.isArray(rows)) throw new TypeError('invalid_holdings');
        for (const row of rows) {
          if (row.kind !== undefined && row.kind !== kind) throw new TypeError('cost_source_kind_mismatch');
          holdings.push({ ...row, kind });
        }
      }
      if (!holdings.some(r => r.kind === 'home')) holdings.push({ kind: 'home', ref: `${id}:ward_bed`, id: 'ward_bed', hold: 'rent' });
      const items = dailyCostItems(tables, holdings, { minutes, playedDays, vnDay: day, ledgerKind });
      const result = settle(items, await storage.balance(q, id));
      for (const item of result.charge) if (item.amount > 0) await debit(q, id, costKey(item, day), item.ledgerKind, item.amount);
      for (const item of result.short) await sources.get(item.kind).onShort(q, id, item);
      await storage.finish(q, id, day, result);
      return result;
    });
  }
  return Object.freeze({ registerSource, run });
}
