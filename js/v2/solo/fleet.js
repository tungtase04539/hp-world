import {assertSoloStore} from '../../shared/v2/index.js';
import {freezeData} from '../../shared/v2/econ.js';
import {initialFleet, accrueFleet, applyFleet, fleetView, validateFleetIntent} from '../../shared/v2/fleet.js';

// G20/G11: all feature keys use fleet.; wallet mutations use the injected G20
// wallet in this SAME SoloStore transaction. No legacy or economy_* save fork.
export function createSoloFleet({store, wallet, tables, now = Date.now, transportLevel = () => 0}) {
  if (assertSoloStore(store) !== true || !wallet?.debit || !wallet?.credit || !wallet?.balance) throw new TypeError('invalid_solo_fleet');
  tables = freezeData(structuredClone(tables));
  const abort = result => { throw Object.assign(new Error(result.code), {result}); };
  const transaction = fn => {
    try { return store.tx(fn); }
    catch (error) { if (error.result) return error.result; throw error; }
  };
  const read = at => store.get('fleet.state') ?? initialFleet(at);
  const state = () => transaction(() => {
    const at = Math.floor(now()), s = accrueFleet(read(at), tables, at);
    store.set('fleet.state', s);
    return fleetView(s, tables, wallet.balance(), transportLevel());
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
    const transition = applyFleet(read(at), intent, {tables, now: at, transportLevel: rank});
    if (!transition.ok) abort(transition);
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
      amount: transition.amount, state: fleetView(transition.state, tables, wallet.balance(), rank),
      ...Object.fromEntries(['use', 'fuel', 'repair'].filter(key => Object.hasOwn(transition, key)).map(key => [key, transition[key]]))});
    store.set(key, {intent, result});
    return result;
  });
  return Object.freeze({store, state, transact});
}
