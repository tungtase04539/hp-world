import {createSoloJobs4} from './jobs4.js';
import {createSoloFleet} from './fleet.js';
import {createTransportPlugins} from '../../shared/v2/jobs/transport/index.js';
import {freezeData} from '../../shared/v2/econ.js';
import {jobWeather} from '../../shared/v2/jobs/weather_ctx.js';
import {taxiCongestionAt} from '../../shared/v2/jobs/transport/congestion.js';

const fail = code => { throw Object.assign(new Error(code), {status: 409}); };
/** Pure, synchronous solo policies for ONE host engine (I1f composes these into its single createSoloJobs4).
 * No store, fleet or engine is created here: the host passes its own wallet; q is the host's transaction. */
export function createSoloTransportPolicies({wallet, tables, fleetTables, transportTable, plugins,
  weatherOf, onWeatherFallback, potholeRadiusM, loadingDurationS, port} = {}) {
  transportTable = freezeData(structuredClone(transportTable));
  const price = fleetTables.fleet.taxiApprenticeRental, leaseMs = transportTable.defaults.taxiLeaseMinutes * 60000;
  if (!Number.isSafeInteger(price) || price < 0 || !Number.isFinite(leaseMs) || leaseMs <= 0) throw TypeError('transport_rental_tables');
  plugins ??= createTransportPlugins(transportTable, {jobs: tables.jobs,
    ...(potholeRadiusM === undefined ? {} : {potholeRadiusM}), ...(loadingDurationS === undefined ? {} : {loadingDurationS}), ...(port ? {port} : {})});
  const fallback = reason => { try { onWeatherFallback?.(reason); } catch { /* Keep diagnostics out of gameplay. */ } return jobWeather(null); };
  function weather(input) {
    if (typeof weatherOf !== 'function') return fallback('unbound');
    try {
      const raw = weatherOf(input.at, input);
      if (typeof raw?.then === 'function') { Promise.resolve(raw).catch(() => {}); return fallback('error'); }
      const value = jobWeather(raw); return value.kind === null ? fallback('invalid') : value;
    } catch { return fallback('error'); }
  }
  function vehicle(q, input) {
    const kinds = transportTable.transportDetails[input.jobId].ranks[input.rank]?.vehicleKinds;
    if (!kinds?.length) fail('management_g9');
    if (['taxi','xe_om','giao_hang'].includes(input.jobId) && input.rank !== 'hoc_viec') {
      const at = input.at ?? input.acceptedAt;
      const row = (q.get('fleet.state')?.vehicles ?? []).filter(v => kinds.includes(v.kind) && (v.driverUntil === null || v.driverUntil <= at))
        .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)[0];
      if (!row) fail('vehicle_required');
      return {id: row.id, kind: row.kind, owned: true};
    }
    const kind = kinds.includes(input.ctx?.vehicle?.kind) ? input.ctx.vehicle.kind : kinds[0];
    return {kind, owned: false, jobProvided: true, rental: ['taxi','xe_om'].includes(input.jobId)};
  }
  function accept(q, input) {
    vehicle(q, input);
    if (input.jobId !== 'taxi' || input.rank !== 'hoc_viec' || price === 0) return;
    const key = 'v2.transport.lease.' + input.account, lease = q.get(key);
    if (lease && lease.paidAt <= input.acceptedAt && lease.paidAt > input.acceptedAt - leaseMs) return;
    const debit = wallet.debit(('job4rent:' + input.taskId).toLowerCase(), price, 'job4_rental');
    if (!debit.ok) fail(debit.code);
    q.set(key, {paidAt: input.acceptedAt, taskId: input.taskId});
  }
  const policies = Object.freeze(Object.fromEntries(plugins.map(p => [p.id, Object.freeze({
    offerContext: (q, input) => {
      const context = {weather: weather(input), vehicle: vehicle(q, input)};
      const congestion = p.id === 'taxi' ? taxiCongestionAt(tables, input.ctx?.position, Math.floor(input.at)) : null;
      return congestion === null ? context : {...context, congestion};
    }, accept,
  })])));
  return policies;
}

export function createSoloTransportJobs4({store, wallet, tables, fleetTables, transportTable,
  now, rng, onEvent, flags, weatherOf, onWeatherFallback, transportLevel, passive,
  potholeRadiusM, loadingDurationS, port} = {}) {
  const fleet = createSoloFleet({store, wallet, tables: fleetTables, now, transportLevel, passive});
  const plugins = createTransportPlugins(freezeData(structuredClone(transportTable)), {jobs: tables.jobs,
    ...(potholeRadiusM === undefined ? {} : {potholeRadiusM}), ...(loadingDurationS === undefined ? {} : {loadingDurationS}), ...(port ? {port} : {})});
  const policies = createSoloTransportPolicies({wallet, tables, fleetTables, transportTable, plugins, weatherOf, onWeatherFallback});
  const jobs = createSoloJobs4({store, tables, plugins, policies, now, rng, onEvent, flags});
  return Object.freeze({...jobs, jobs, fleet, plugins, policies});
}
