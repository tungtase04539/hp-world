// Read-only dispatch witness: observe the old raw seed immediately before its SQL.
// This preload leaves the existing engine test and its queries unchanged.
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {dailyCap} from '../../../../js/shared/v2/econ.js';

const economy = JSON.parse(readFileSync(new URL('../../../../content/v2/economy.json', import.meta.url)));
const query = PGlite.prototype.query;
PGlite.prototype.query = async function(sql, params, ...rest) {
  if (params?.[1]?.startsWith?.('fixture:ridecap:') && /INSERT INTO wallet_ledger/.test(sql)) {
    const seller = (await query.call(this, 'SELECT created_at FROM accounts WHERE id=$1', [params[0]])).rows[0];
    const now = new Date(params[3]).getTime(), createdAt = new Date(seller.created_at).getTime();
    console.log('NX10_CLOCK_WITNESS ' + JSON.stringify({now: new Date(now).toISOString(),
      sellerCreatedAt: new Date(createdAt).toISOString(), ageMs: now - createdAt,
      cap: dailyCap(economy, now - createdAt), seedAmount: params[2]}));
  }
  return query.call(this, sql, params, ...rest);
};
