import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {ledger} from './quest3_store.js';
import {v2bus} from './v2/bus.js';
import {parseBool} from './v2/registry.js';
import {freezeData} from '../../../js/shared/v2/econ.js';
import {vnDay} from '../../../js/shared/v2/clock.js';
import {LEGACY_MAPS} from '../../../js/shared/v2/ids.js';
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

export function createFleet({db, tables = loadFleetTables(), now = Date.now, bus = v2bus, passive}) {
  tables = freezeData(structuredClone(tables));
  async function lock(q, account) {
    if (!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE", [account])) fail('not_eligible', 403);
  }
  function accountTx(account,work) {
    return db.tx(async q => {
      if (passive?.withAccount) {
        try { return await passive.withAccount(q,account,() => work(q)); }
        catch(error) { if(error instanceof RangeError && error.message==='account_unavailable') fail('not_eligible',403);throw error; }
      }
      await lock(q,account);return work(q);
    });
  }
  async function level(q, account) {
    const {rows} = await q.query(`SELECT job_id,level,'v2' AS origin FROM v2_job_xp WHERE account_id=$1
      UNION ALL SELECT job_id,level,'legacy' AS origin FROM job_levels WHERE account_id=$1`, [account]);
    const canonical = row => Object.hasOwn(LEGACY_MAPS.jobs, row.job_id) ? LEGACY_MAPS.jobs[row.job_id] : row.job_id;
    const current = new Set(rows.filter(row => row.origin === 'v2').map(canonical));
    // Current progression replaces legacy rank for the same job, even when lower.
    return transportLicenceLevel(rows.filter(row => row.origin === 'v2' || !current.has(canonical(row))), tables.jobs);
  }
  async function read(q, account, at, loaded) {
    const row = passive ? await q.one(`SELECT f.*,
      (SELECT result FROM v2_fleet_receipts WHERE account_id=$1 AND request_id='i1_accrual_cursor') AS cursor,
      COALESCE((SELECT jsonb_agg(to_jsonb(v) ORDER BY length(vehicle_id),vehicle_id) FROM v2_fleet_vehicles v WHERE account_id=$1),'[]'::jsonb) AS vehicles
      FROM v2_fleet f WHERE account_id=$1`,[account]) : await q.one('SELECT * FROM v2_fleet WHERE account_id=$1', [account]);
    if (!row) return initialFleet(at);
    const cursor = row.cursor;
    const till = passive ? null : await q.one('SELECT * FROM v2_fleet_till WHERE account_id=$1', [account]);
    if (!passive && !till) fail('service_unavailable', 503);
    const vehicles = passive ? row.vehicles : (await q.query('SELECT * FROM v2_fleet_vehicles WHERE account_id=$1 ORDER BY length(vehicle_id),vehicle_id', [account])).rows;
    const state = {
      licensedAt: ms(row.licensed_at), level: row.level, nextVehicleId: row.next_vehicle_id, revision: Number(row.revision),
      freeRepairDay: row.free_repair_day == null ? null : new Date(row.free_repair_day).toISOString().slice(0, 10),
      vehicles: vehicles.map(v => ({id: v.vehicle_id, kind: v.kind, slot: v.slot, tier: v.tier,
        condition: v.condition, fuel: Number(v.fuel), driverUntil: ms(v.driver_until),
        odometerM: Number(v.odometer_m ?? 0), wearCarry: Number(v.wear_carry ?? 0), usedAt: ms(v.used_at ?? null)})),
      ...(passive ? {till:0,earnedDay:cursor?.earnedDay??vnDay(at),earnedPassive:0,
        accruedAt:cursor?.accruedAt??at,remainder:cursor?.remainder??0} : {
        till: Number(till.balance), earnedDay: new Date(till.earned_day).toISOString().slice(0, 10),
        earnedPassive: Number(till.earned_passive), accruedAt: ms(till.accrued_at), remainder: Number(till.remainder)}),
    };
    if (loaded) Object.assign(loaded,{state,cursor});
    return state;
  }
  const mainFields = s => [s.licensedAt,s.level,s.nextVehicleId,s.revision,s.freeRepairDay??null];
  const vehicleFields = v => [v.id,v.kind,v.slot,v.tier,v.condition,v.fuel,v.driverUntil,v.odometerM??0,v.wearCarry??0,v.usedAt??null];
  const cursorFields = s => [s.accruedAt,s.remainder,s.earnedDay];
  const same = (a,b) => JSON.stringify(a)===JSON.stringify(b);
  async function save(q, account, s, loaded) {
    if (!passive || !loaded?.state || !same(mainFields(s),mainFields(loaded.state))) await q.query(`INSERT INTO v2_fleet(account_id,licensed_at,level,next_vehicle_id,revision,free_repair_day) VALUES($1,$2,$3,$4,$5,$6)
      ON CONFLICT(account_id) DO UPDATE SET licensed_at=EXCLUDED.licensed_at,level=EXCLUDED.level,
      next_vehicle_id=EXCLUDED.next_vehicle_id,revision=EXCLUDED.revision,free_repair_day=EXCLUDED.free_repair_day`,
    [account, s.licensedAt === null ? null : new Date(s.licensedAt), s.level, s.nextVehicleId, s.revision, s.freeRepairDay ?? null]);
    for (const v of s.vehicles) {
      const previous=loaded?.state?.vehicles.find(row=>row.id===v.id);
      if (passive && previous && same(vehicleFields(v),vehicleFields(previous))) continue;
      await q.query(`INSERT INTO v2_fleet_vehicles(account_id,vehicle_id,kind,slot,tier,condition,fuel,driver_until,odometer_m,wear_carry,used_at)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT(account_id,vehicle_id) DO UPDATE SET
      slot=EXCLUDED.slot,tier=EXCLUDED.tier,condition=EXCLUDED.condition,fuel=EXCLUDED.fuel,driver_until=EXCLUDED.driver_until,
      odometer_m=EXCLUDED.odometer_m,wear_carry=EXCLUDED.wear_carry,used_at=EXCLUDED.used_at`,
    [account, v.id, v.kind, v.slot, v.tier, v.condition, v.fuel, v.driverUntil === null ? null : new Date(v.driverUntil),
      v.odometerM ?? 0, v.wearCarry ?? 0, v.usedAt == null ? null : new Date(v.usedAt)]);
    }
    if (passive) {
      // Existing durable receipt storage carries only cursor/remainder, never
      // a second till or earned cap. The account lock serializes this marker.
      if (!loaded?.cursor || !same(cursorFields(s),cursorFields(loaded.cursor))) await q.query(`INSERT INTO v2_fleet_receipts(account_id,request_id,intent,result) VALUES($1,'i1_accrual_cursor',$2,$3)
        ON CONFLICT(account_id,request_id) DO UPDATE SET result=EXCLUDED.result`,
        [account, JSON.stringify({kind:'i1_accrual_cursor'}), JSON.stringify({accruedAt:s.accruedAt,remainder:s.remainder,earnedDay:s.earnedDay})]);
    } else {
      await q.query(`INSERT INTO v2_fleet_till(account_id,balance,earned_day,earned_passive,accrued_at,remainder) VALUES($1,$2,$3,$4,$5,$6)
        ON CONFLICT(account_id) DO UPDATE SET balance=EXCLUDED.balance,earned_day=EXCLUDED.earned_day,
        earned_passive=EXCLUDED.earned_passive,accrued_at=EXCLUDED.accrued_at,remainder=EXCLUDED.remainder`,
      [account, s.till, s.earnedDay, s.earnedPassive, new Date(s.accruedAt), s.remainder]);
    }
  }
  async function balance(q, account) {
    return Number((await q.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1', [account]))?.balance ?? 0);
  }
  async function integratedAccrue(q,account,input,at) {
    if (!passive) return accrueFleet(input,tables,at);
    let s=input;
    while (s.accruedAt < at) {
      const from=s.accruedAt,day=vnDay(from);
      if (!s.vehicles.some(v=>v.slot!==null&&v.driverUntil!==null&&v.driverUntil>from)) return accrueFleet(s,tables,at);
      const midnight=Date.parse(day+'T00:00:00+07:00')+86400000;
      const end=Math.min(at,midnight,...s.vehicles.filter(v=>v.driverUntil!==null&&v.driverUntil>from).map(v=>v.driverUntil));
      // Reducer still owns the fleet rate/remainder and all boundary rules.
      // Shared room is applied by G11 after that pure delta, in this same q.
      const before={...s,till:0,earnedDay:day,earnedPassive:0};
      const next=accrueFleet(before,tables,end),delta=next.till;
      await passive.credit(q,{accountId:account,vnDay:day,bucket:'fleet',source:'fleet_accrual',amount:delta,
        key:`i1_fleet:${account}:${from}:${end}:${s.revision}`});
      s={...next,till:0,earnedPassive:0};
    }
    return accrueFleet(s,tables,at);
  }
  async function view(q,account,s,cash,rank) {
    if (!passive) return fleetView(s,tables,cash,rank);
    const budget=await passive.load(q,account,vnDay(now()));
    return freezeData({...fleetView({...s,till:budget.till.fleet,earnedPassive:budget.earned,earnedDay:vnDay(now())},tables,cash,rank),passiveCap:budget.cap});
  }
  async function state(account) {
    return accountTx(account,async q => {
      const loaded=passive?{}:null;
      const at = Math.floor(now()), s = await integratedAccrue(q, account, await read(q, account, at,loaded), at);
      await save(q, account, s,loaded);
      return view(q, account, s, await balance(q, account), await level(q, account));
    });
  }
  async function transact(account, body) {
    const intent = validateFleetIntent(body);
    if (intent.ok === false) fail(intent.code, intent.status);
    if (passive && intent.requestId === 'i1_accrual_cursor') fail('bad_request',400);
    let fact;
    const result = await accountTx(account,async q => {
      const prior = await q.one('SELECT intent,result FROM v2_fleet_receipts WHERE account_id=$1 AND request_id=$2', [account, intent.requestId]);
      if (prior) {
        if (JSON.stringify(validateFleetIntent(prior.intent)) !== JSON.stringify(intent)) fail('idempotency_conflict');
        return prior.result;
      }
      const at = Math.floor(now()), rank = await level(q, account),loaded=passive?{}:null;
      const input = passive ? await integratedAccrue(q,account,await read(q,account,at,loaded),at) : await read(q,account,at);
      let transition = applyFleet(input, intent, {tables, now: at, transportLevel: rank});
      if (!transition.ok) fail(transition.code, transition.status);
      if (passive && intent.action === 'collect') {
        // G9 accepts mixed-case 80-byte IDs; G11's collect key is lowercase and
        // at most 64 bytes. Preserve G9's public receipt identity unchanged.
        const requestId=createHash('sha256').update(intent.requestId).digest('hex');
        let collected;
        try { collected=await passive.collect(q,{accountId:account,bucket:'fleet',requestId}); }
        catch(error) {
          if (error instanceof RangeError && /^[a-z0-9_]+$/.test(error.message)) fail(error.message);
          throw error;
        }
        transition = {...transition,amount:collected.amount};
      }
      if (transition.amount && !(passive && intent.action === 'collect')) {
        try {
          await ledger(q, account, fleetLedgerKey(account, intent.requestId), transition.source, transition.amount,
            'none', transition.amount < 0 ? 'expense' : 'income');
        } catch (error) {
          if (['insufficient_funds', 'idempotency_conflict'].includes(error.message)) fail(error.message);
          throw error;
        }
      }
      await save(q, account, transition.state,loaded);
      const result = {ok: true, action: intent.action, requestId: intent.requestId, vehicleId: transition.vehicleId,
        amount: transition.amount, state: await view(q, account, transition.state, await balance(q, account), rank),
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

export function register(app, opts = {}) {
  if ((opts.enabled ?? fleetEnabled(app)) !== true) return;
  if (!app.has('fleet')) app.provide('fleet', createFleet({db: app.db, now: () => app.nowMs?.() ?? Date.now(), ...opts}));
}
