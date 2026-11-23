import {assertSoloStore} from '../../shared/v2/index.js';
import {freezeData} from '../../shared/v2/econ.js';
import {initialFleet, accrueFleet, applyFleet, fleetView, transportLicenceLevel, validateFleetIntent} from '../../shared/v2/fleet.js';
import {jobLevel} from '../../shared/jobs3.js';
import {LEGACY_MAPS} from '../../shared/v2/ids.js';
import {vnDay} from '../../shared/v2/clock.js';

// G20/G11: all feature keys use fleet.; wallet mutations use the injected G20
// wallet in this SAME SoloStore transaction. No legacy or economy_* save fork.
export function createSoloFleet({store, wallet, tables, now = Date.now, legacyJobLevel = () => 0, passive = null,
  transportLevel = () => {
    const xp = store.get('v2.jobs4.account.solo')?.xp ?? {};
    const current = Object.entries(xp).map(([job_id, value]) => ({job_id, level: jobLevel(value)}));
    const legacy = Object.entries(LEGACY_MAPS.jobs).filter(([, id]) => !Object.hasOwn(xp, id))
      .map(([job_id]) => ({job_id, level: legacyJobLevel(job_id)}));
    return transportLicenceLevel([...current, ...legacy], tables.jobs);
  }}) {
  if (assertSoloStore(store) !== true || !wallet?.debit || !wallet?.credit || !wallet?.balance) throw new TypeError('invalid_solo_fleet');
  tables = freezeData(structuredClone(tables));
  const abort = result => { throw Object.assign(new Error(result.code), {result}); };
  const transaction = fn => {
    try { return store.tx(fn); }
    catch (error) { if (error.result) return error.result; throw error; }
  };
  const read = at => store.get('fleet.state') ?? initialFleet(at);
  // Optional I1 port: G9 still computes every accrual delta and owns vehicle
  // transitions; G11 alone owns the shared till and earned-day budget.
  const capSource = () => ({fleet: read(Math.floor(now())).vehicles.map(v => ({
    kind: v.kind, npcDriver: v.driverUntil !== null, active: v.slot !== null,
  }))});
  if (passive) passive.registerCapSource('fleet', capSource);
  const advance = (input, at) => {
    if (!passive) return accrueFleet(input, tables, at);
    if (input.till !== 0 || input.earnedPassive !== 0) abort({ok: false, code: 'fleet_legacy_till_reset_required', status: 409});
    let s = input;
    const end = Math.max(s.accruedAt, at);
    while (s.accruedAt < end) {
      const from = s.accruedAt, day = vnDay(from);
      const midnight = Date.parse(day + 'T00:00:00+07:00');
      const nextDay = new Date(midnight); nextDay.setUTCDate(nextDay.getUTCDate() + 1);
      const until = Math.min(end, nextDay.getTime());
      const next = accrueFleet(s, tables, until);
      // Publish this interval's holdings while capOf evaluates its sources.
      store.set('fleet.state', s);
      if (next.till) passive.credit({bucket: 'fleet', source: 'fleet_passive', amount: next.till,
        vnDay: day, key: `fleet_passive:${from}:${until}`});
      s = {...next, till: 0, earnedPassive: 0};
    }
    return {...accrueFleet(s, tables, end), till: 0, earnedPassive: 0};
  };
  const view = (s, rank = transportLevel()) => {
    const result = fleetView(s, tables, wallet.balance(), rank);
    if (!passive) return result;
    const shared = passive.load();
    return freezeData({...result, till: shared.till.fleet, earnedPassive: shared.earned, passiveCap: shared.cap});
  };
  const state = () => transaction(() => {
    const at = Math.floor(now()), s = advance(read(at), at);
    store.set('fleet.state', s);
    return view(s);
  });
  const transact = body => transaction(() => {
    const intent = validateFleetIntent(body);
    if (intent.ok === false) abort(intent);
    const key = `fleet.receipt.${intent.requestId}`, prior = store.get(key);
    if (prior) {
      if (JSON.stringify(prior.intent) !== JSON.stringify(intent)) abort({ok: false, code: 'idempotency_conflict', status: 409});
      return freezeData(prior.result);
    }
    const at = Math.floor(now()), rank = transportLevel();
    const input = passive ? advance(read(at), at) : read(at);
    let transition = applyFleet(input, intent, {tables, now: at, transportLevel: rank});
    if (!transition.ok) abort(transition);
    let collected = null;
    if (passive && intent.action === 'collect') {
      collected = passive.collect({bucket: 'fleet', requestId: intent.requestId});
      // G11's checked wallet port has already credited within this outer tx.
      transition = {...transition, amount: 0};
    }
    // Match online: a full wallet leaves the collectible entitlement in till.
    if (transition.amount > 0 && wallet.balance() + transition.amount > tables.economy.walletCap) {
      abort({ok: false, code: 'insufficient_funds', status: 409});
    }
    if (transition.amount) {
      // SoloWallet accepts case; the raw request ID is also durable in receipt.
      const result = transition.amount < 0
        ? wallet.debit(`fleet:${intent.requestId}`, -transition.amount, transition.source)
        : wallet.credit(`fleet:${intent.requestId}`, transition.amount, transition.source);
      if (!result.ok) abort({...result, status: 409});
    }
    store.set('fleet.state', transition.state);
    const result = freezeData({ok: true, action: intent.action, requestId: intent.requestId, vehicleId: transition.vehicleId,
      amount: collected?.amount ?? transition.amount, state: view(transition.state, rank),
      ...Object.fromEntries(['use', 'fuel', 'repair'].filter(key => Object.hasOwn(transition, key)).map(key => [key, transition[key]]))});
    store.set(key, {intent, result});
    return result;
  });
  return Object.freeze({store, state, transact, ...(passive ? {passive, capSource} : {})});
}
