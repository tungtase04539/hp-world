import { readFile } from 'node:fs/promises';
import { venuesFor } from '../../../../js/shared/v2/jobs/venues.js';
import { SHOP_TYPE_META } from '../../../../js/shared/v2/shop_sim.js';

const empty = Object.freeze([]);
let tablesPromise;
const loadTables = () => tablesPromise ??= Promise.all(['jobs', 'jobs_food'].map(async name =>
  [name, JSON.parse(await readFile(new URL(`../../../../content/v2/${name}.json`, import.meta.url), 'utf8'))]))
  .then(rows => Object.fromEntries(rows));

/** Use the supplied DB/transaction only. No lazy business simulation or writes. */
export async function readVenues(q, accountId, tables) {
  try {
    if (typeof accountId !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(accountId)) return empty;
    if (!tables?.jobs || !tables?.jobs_food) tables = { ...await loadTables(), ...tables,
      jobs_food: tables?.jobs_food ?? (await loadTables()).jobs_food };
    const types = [...new Set([...Object.keys(SHOP_TYPE_META), ...Object.keys(tables.jobs_food.shopJobs)])];
    // Migration 223 indexes fronts/stalls by account. Portable carts have the
    // immutable account namespace authored by shop_sim's buy_cart; use its PK
    // range so this read never scans every other account's carts.
    const prefix = `lot.k1.cart_${accountId.replaceAll('-', '').toLowerCase()}_`;
    const lots = (await q.query(`SELECT DISTINCT kind, "shopType" FROM (
      SELECT kind, data->>'shopType' AS "shopType" FROM v2_shop4_holders WHERE account_id=$1 AND kind='front'
      UNION ALL
      SELECT kind, data->>'shopType' AS "shopType" FROM v2_shop4_holders WHERE account_id=$1 AND kind='stall'
      UNION ALL
      SELECT kind, data->>'shopType' AS "shopType" FROM v2_shop4_holders
        WHERE account_id=$1 AND kind='cart' AND lot_id >= $2 AND lot_id < $3
      ) held WHERE "shopType" = ANY($4::text[])`, [accountId, prefix, prefix + '~', types])).rows;
    const fleet = await q.one(`SELECT licensed_at IS NOT NULL AS licensed,
      (EXISTS(SELECT 1 FROM v2_fleet_vehicles WHERE account_id=$1))::int AS vehicles
      FROM v2_fleet WHERE account_id=$1`, [accountId]);
    return venuesFor(tables, { lots, fleet: fleet ?? { licensed: false, vehicles: 0 } });
  } catch {
    // Never include query text, parameters or driver messages in this line.
    try { console.warn('[v2/venues] ownership read failed'); } catch {}
    return empty;
  }
}
