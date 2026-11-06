import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {ledger} from './quest3_store.js';
import {v2bus} from './v2/bus.js';
import {parseBool} from './v2/registry.js';
import {freezeData} from '../../../js/shared/v2/econ.js';
import {initialFleet, accrueFleet, applyFleet, fleetView, validateFleetIntent, transportLicenceLevel} from '../../../js/shared/v2/fleet.js';

const fail = (code, status = 409) => { throw Object.assign(new Error(code), {status}); };
const ms = value => value === null ? null : new Date(value).getTime();
export const fleetEnabled = app => (app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)) === true;
export function loadFleetTables() {
  return freezeData(Object.fromEntries(['economy', 'fleet', 'shops', 'jobs', 'fleet_running'].map(name => [name === 'fleet_running' ? 'running' : name,
    JSON.parse(fs.readFileSync(new URL(`../../../content/v2/${name}.json`, import.meta.url), 'utf8'))])));
}
// Keep case in the durable receipt; encode it for the lowercase-only ledger.
// Full SHA-256 avoids normalising IDs and fits the ledger's 160-character key.
export const fleetLedgerKey = (account, requestId) => `fleet:${account}:${createHash('sha256').update(requestId).digest('hex')}`;

export function createFleet({db, tables = loadFleetTables(), now = Date.now, bus = v2bus}) {
  tables = freezeData(structuredClone(tables));
  async function lock(q, account) {
    if (!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE", [account])) fail('not_eligible', 403);
  }
  async function level(q, account) {
    return transportLicenceLevel((await q.query('SELECT job_id,level FROM job_levels WHERE account_id=$1', [account])).rows, tables.jobs);
  }
  async function read(q, account, at) {
    const row = await q.one('SELECT * FROM v2_fleet WHERE account_id=$1', [account]);
    if (!row) return initialFleet(at);
    const till = await q.one('SELECT * FROM v2_fleet_till WHERE account_id=$1', [account]);
    if (!till) fail('service_unavailable', 503);
    const vehicles = (await q.query('SELECT * FROM v2_fleet_vehicles WHERE account_id=$1 ORDER BY length(vehicle_id),vehicle_id', [account])).rows;
    return {
      licensedAt: ms(row.licensed_at), level: row.level, nextVehicleId: row.next_vehicle_id, revision: Number(row.revision),
      freeRepairDay: row.free_repair_day == null ? null : new Date(row.free_repair_day).toISOString().slice(0, 10),
      vehicles: vehicles.map(v => ({id: v.vehicle_id, kind: v.kind, slot: v.slot, tier: v.tier,
        condition: v.condition, fuel: Number(v.fuel), driverUntil: ms(v.driver_until),
        odometerM: Number(v.odometer_m ?? 0), wearCarry: Number(v.wear_carry ?? 0), usedAt: ms(v.used_at ?? null)})),
      till: Number(till.balance), earnedDay: new Date(till.earned_day).toISOString().slice(0, 10),
      earnedPassive: Number(till.earned_passive), accruedAt: ms(till.accrued_at), remainder: Number(till.remainder),
    };
  }
  async function save(q, account, s) {
    await q.query(`INSERT INTO v2_fleet(account_id,licensed_at,level,next_vehicle_id,revision,free_repair_day) VALUES($1,$2,$3,$4,$5,$6)
      ON CONFLICT(account_id) DO UPDATE SET licensed_at=EXCLUDED.licensed_at,level=EXCLUDED.level,
      next_vehicle_id=EXCLUDED.next_vehicle_id,revision=EXCLUDED.revision,free_repair_day=EXCLUDED.free_repair_day`,
    [account, s.licensedAt === null ? null : new Date(s.licensedAt), s.level, s.nextVehicleId, s.revision, s.freeRepairDay ?? null]);
    for (const v of s.vehicles) await q.query(`INSERT INTO v2_fleet_vehicles(account_id,vehicle_id,kind,slot,tier,condition,fuel,driver_until,odometer_m,wear_carry,used_at)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT(account_id,vehicle_id) DO UPDATE SET
      slot=EXCLUDED.slot,tier=EXCLUDED.tier,condition=EXCLUDED.condition,fuel=EXCLUDED.fuel,driver_until=EXCLUDED.driver_until,
      odometer_m=EXCLUDED.odometer_m,wear_carry=EXCLUDED.wear_carry,used_at=EXCLUDED.used_at`,
    [account, v.id, v.kind, v.slot, v.tier, v.condition, v.fuel, v.driverUntil === null ? null : new Date(v.driverUntil),
      v.odometerM ?? 0, v.wearCarry ?? 0, v.usedAt == null ? null : new Date(v.usedAt)]);
    await q.query(`INSERT INTO v2_fleet_till(account_id,balance,earned_day,earned_passive,accrued_at,remainder) VALUES($1,$2,$3,$4,$5,$6)
      ON CONFLICT(account_id) DO UPDATE SET balance=EXCLUDED.balance,earned_day=EXCLUDED.earned_day,
      earned_passive=EXCLUDED.earned_passive,accrued_at=EXCLUDED.accrued_at,remainder=EXCLUDED.remainder`,
    [account, s.till, s.earnedDay, s.earnedPassive, new Date(s.accruedAt), s.remainder]);
  }
  async function balance(q, account) {
    return Number((await q.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1', [account]))?.balance ?? 0);
  }
  async function state(account) {
    return db.tx(async q => {
      await lock(q, account);
      const at = Math.floor(now()), s = accrueFleet(await read(q, account, at), tables, at);
      await save(q, account, s);
      return fleetView(s, tables, await balance(q, account), await level(q, account));
    });
  }
  async function transact(account, body) {
    const intent = validateFleetIntent(body);
    if (intent.ok === false) fail(intent.code, intent.status);
    let fact;
    const result = await db.tx(async q => {
      await lock(q, account);
      const prior = await q.one('SELECT intent,result FROM v2_fleet_receipts WHERE account_id=$1 AND request_id=$2', [account, intent.requestId]);
      if (prior) {
        if (JSON.stringify(validateFleetIntent(prior.intent)) !== JSON.stringify(intent)) fail('idempotency_conflict');
        return prior.result;
      }
      const at = Math.floor(now()), rank = await level(q, account);
      const transition = applyFleet(await read(q, account, at), intent, {tables, now: at, transportLevel: rank});
      if (!transition.ok) fail(transition.code, transition.status);
      if (transition.amount) {
        try {
          await ledger(q, account, fleetLedgerKey(account, intent.requestId), transition.source, transition.amount,
            'none', transition.amount < 0 ? 'expense' : 'income');
        } catch (error) {
          if (['insufficient_funds', 'idempotency_conflict'].includes(error.message)) fail(error.message);
          throw error;
        }
      }
      await save(q, account, transition.state);
      const result = {ok: true, action: intent.action, requestId: intent.requestId, vehicleId: transition.vehicleId,
        amount: transition.amount, state: fleetView(transition.state, tables, await balance(q, account), rank),
        ...Object.fromEntries(['use', 'fuel', 'repair'].filter(key => Object.hasOwn(transition, key)).map(key => [key, transition[key]]))};
      await q.query('INSERT INTO v2_fleet_receipts(account_id,request_id,intent,result) VALUES($1,$2,$3,$4)',
        [account, intent.requestId, JSON.stringify(intent), JSON.stringify(result)]);
      fact = {accountId: account, vehicleId: transition.vehicleId, revision: transition.state.revision};
      return result;
    });
    // Publish only after the account transaction committed, never for replay.
    if (fact) bus?.emit('v2.fleet.changed', fact);
    return result;
  }
  return Object.freeze({state, transact});
}

export function register(app) {
  if (!fleetEnabled(app)) return;
  if (!app.has('fleet')) app.provide('fleet', createFleet({db: app.db, now: () => app.nowMs?.() ?? Date.now()}));
}
