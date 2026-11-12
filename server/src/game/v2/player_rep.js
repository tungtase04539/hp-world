import {PLAYER_REP_VERSION} from '../../../../js/shared/v2/rep/player_rep.js';

const noReceipt = Object.freeze({inserted: false, afterCommit() {}});
const services = new WeakMap();

/** Scoped to the enabled feature's database, including shops created before registration.
 * An unbound dependency is inert: no database reads, writes or notifications.
 */
export function playerRepFor(db) {
  return Object.freeze({record: (...args) => services.get(db)?.record(...args)});
}

export function bindPlayerRep(db, service) {
  if (services.has(db)) throw Error('player_rep_already_bound');
  services.set(db, service);
  return () => { if (services.get(db) === service) services.delete(db); };
}

export function createPlayerRep({db, bus}) {
  async function read(q = db, accountId) {
    const {rows} = await q.query(`SELECT zone,SUM(delta) AS total FROM v2_player_rep_ledger
      WHERE account_id=$1 GROUP BY zone ORDER BY zone`, [accountId]);
    let total = 0;
    const zones = Object.fromEntries(rows.map(row => {
      const amount = Number(row.total);
      total += amount;
      if (!Number.isSafeInteger(amount) || amount < 0 || !Number.isSafeInteger(total)) throw RangeError('player_rep_total_out_of_range');
      return [row.zone, amount];
    }));
    return {schema: PLAYER_REP_VERSION, total, zones};
  }

  /** Uses only the caller's transaction. Shop4 supplies its existing post-commit
   * event queue; other callers must run the returned afterCommit once their
   * outer transaction succeeds, and discard it on rollback (as with G16).
   */
  async function record(q, {accountId, receiptKey, lotId, zone, delta}, emits) {
    if (!Number.isSafeInteger(delta) || delta <= 0) return noReceipt;
    // Same account-first order as Shop4. Serializes SUM snapshots for distinct
    // receipts too; ON CONFLICT alone would only serialize identical receipts.
    await q.query('SELECT id FROM accounts WHERE id=$1 FOR UPDATE', [accountId]);
    const inserted = await q.one(`INSERT INTO v2_player_rep_ledger(account_id,receipt_key,lot_id,zone,delta)
      VALUES($1,$2,$3,$4,$5) ON CONFLICT(account_id,receipt_key) DO NOTHING RETURNING receipt_key`,
    [accountId, receiptKey, lotId, zone, delta]);
    if (!inserted) return noReceipt;
    const {total} = await read(q, accountId);
    const event = ['v2.rep.changed', {accountId, zone, total}];
    if (emits) {
      emits.push(event);
      return {inserted: true, afterCommit() {}};
    }
    let sent = false;
    return {inserted: true, afterCommit() {
      if (sent) return;
      sent = true;
      bus.emit(...event);
    }};
  }

  return Object.freeze({record, read});
}
