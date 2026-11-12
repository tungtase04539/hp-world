import {createHash, randomUUID} from 'node:crypto';
import {createTransportPlugins, nearestTransportAccess} from '../../../../js/shared/v2/jobs/transport/index.js';
import {planRoute} from '../../../../js/shared/v2/jobs/transport/route.js';
import {jobWeather} from '../../../../js/shared/v2/jobs/weather_ctx.js';
import {taxiCongestionAt} from '../../../../js/shared/v2/jobs/transport/congestion.js';
import {clampQuality, freezeData} from '../../../../js/shared/v2/econ.js';
import economy from '../../../../content/v2/economy.json' with {type: 'json'};
import {SPEED, VMODE_KIND, vmodeOf} from '../../../../js/shared/constants.js';
import {ledger} from '../quest3_store.js';
import {parseBool} from '../v2/registry.js';
import {ORDER_TTL_MS} from '../services.js';

const fail = (message, status = 409) => { throw Object.assign(new Error(message), {status}); };
const resolve = value => typeof value === 'function' ? value() : value;
const point = p => [p?.x, p?.z].every(Number.isFinite);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function createTransportServer({tables, transportTable, fleetTables, weatherOf, onWeatherFallback,
  potholeRadiusM, loadingDurationS, port} = {}) {
  const table = freezeData(structuredClone(transportTable));
  const price = fleetTables?.fleet?.taxiApprenticeRental ?? tables?.fleet?.taxiApprenticeRental;
  const leaseMs = table.defaults.taxiLeaseMinutes * 60000;
  if (!Number.isSafeInteger(price) || price < 0 || !Number.isFinite(leaseMs) || leaseMs <= 0) throw TypeError('transport_rental_tables');
  const ports = {jobs: tables.jobs, ...(potholeRadiusM === undefined ? {} : {potholeRadiusM}),
    ...(loadingDurationS === undefined ? {} : {loadingDurationS}), ...(port ? {port} : {})};
  const plugins = createTransportPlugins(table, ports);
  const fallback = reason => { try { onWeatherFallback?.(reason); } catch { /* Diagnostics cannot prevent an offer. */ } return jobWeather(null); };
  async function weather(input) {
    if (typeof weatherOf !== 'function') return fallback('unbound');
    try { const value = jobWeather(await weatherOf(input.at, input)); return value.kind === null ? fallback('invalid') : value; }
    catch { return fallback('error'); }
  }
  async function vehicle(q, input) {
    const kinds = table.transportDetails[input.jobId].ranks[input.rank]?.vehicleKinds;
    if (!kinds?.length) fail('management_g9');
    if (['taxi','xe_om','giao_hang'].includes(input.jobId) && input.rank !== 'hoc_viec') {
      const row = await q.one(`SELECT vehicle_id,kind FROM v2_fleet_vehicles WHERE account_id=$1
        AND kind=ANY($2::text[]) AND (driver_until IS NULL OR driver_until<=$3)
        ORDER BY vehicle_id LIMIT 1`, [input.account, kinds, new Date(input.at ?? input.acceptedAt)]);
      if (!row) fail('vehicle_required');
      return {id: row.vehicle_id, kind: row.kind, owned: true};
    }
    const kind = kinds.includes(input.ctx?.vehicle?.kind) ? input.ctx.vehicle.kind : kinds[0];
    return {kind, owned: false, jobProvided: true, rental: ['taxi','xe_om'].includes(input.jobId)};
  }
  async function accept(q, input) {
    await vehicle(q, input);
    if (input.jobId !== 'taxi' || input.rank !== 'hoc_viec' || price === 0) return;
    // G2 holds the account lock. The durable task timestamp, not wall-clock
    // ledger insertion time, defines the lease and the exact exclusive cutoff.
    const paid = await q.one(`SELECT 1 FROM wallet_ledger l JOIN v2_jobs4_task t
      ON t.account_id=l.account_id AND l.idempotency_key=lower('job4rent:' || t.task_id)
      WHERE l.account_id=$1 AND l.source='job4_rental' AND l.amount=$2
        AND t.job_id='taxi' AND t.accepted_at>$3 AND t.accepted_at<=$4 LIMIT 1`,
    [input.account, -price, new Date(input.acceptedAt - leaseMs), new Date(input.acceptedAt)]);
    if (paid) return;
    try { await ledger(q, input.account, ('job4rent:' + input.taskId).toLowerCase(), 'job4_rental', -price, 'taxi', 'expense'); }
    catch (error) { if (error.message === 'insufficient_funds') fail('insufficient_funds'); throw error; }
  }
  const policies = Object.freeze(Object.fromEntries(plugins.map(p => [p.id, Object.freeze({
    offerContext: async (q, input) => {
      const context = {weather: await weather(input), vehicle: await vehicle(q, input)};
      const congestion = p.id === 'taxi' ? taxiCongestionAt(tables, input.ctx?.position, Math.floor(input.at)) : null;
      return congestion === null ? context : {...context, congestion};
    }, accept,
  })])));
  return Object.freeze({plugins, policies});
}

/** Read-only ports: sessions, ride.cars and optional server alight observer.
 * Session tokens are process-local. Reconnects and restarts invalidate evidence.
 * All economic operations, safety gates and pair caps remain in G11.
 */
export const G11_RIDE_TASK_QUALITY_V1 = 'g11.ride-task-quality.v1';
export function createRideProvider({transportTable, sessions, ride, now, alightOf} = {}) {
  if (!transportTable?.anchors || typeof now !== 'function') throw TypeError('transport_ride_ports');
  const table = freezeData(structuredClone(transportTable)), tokens = new WeakMap();
  const token = session => { if (!tokens.has(session)) tokens.set(session, randomUUID()); return tokens.get(session); };
  const sessionOf = id => { const source = resolve(sessions); return source?.byAccount?.get(id) ?? source?.get?.(id); };
  const fresh = (s, at) => s?.state === 'active' && point(s.entity) && !s.v?.pending &&
    Number.isFinite(s.lastAcceptT) && at >= s.lastAcceptT && at - s.lastAcceptT <= 2500;
  const kindOf = s => VMODE_KIND[vmodeOf(s.entity.state ?? s.entity.mode)];
  const available = async (q, {sellerId, now: at}) => !await q.one(`SELECT 1 FROM v2_jobs4_task
    WHERE account_id=$1 AND status='accepted' AND expires_at>$2 LIMIT 1`, [sellerId, new Date(at)]);
  const evidenceColumns = `t.task_id,t.account_id,t.job_id,t.status,t.valid,t.flags,t.result,
    extract(epoch FROM t.finished_at)::text AS finished_evidence,
    t.result::text AS result_evidence,t.flags::text AS flags_evidence`;
  const validFlags = flags => Array.isArray(flags) && flags.every(f => typeof f === 'string' && f !== 'afk');
  const validTask = (t, seller, job) => t?.account_id === seller && t.job_id === job && t.status === 'done' && t.valid === true &&
    t.result?.finished === true && t.result.valid === true && t.result.taskId === t.task_id && t.result.jobId === job &&
    Number.isFinite(t.result.quality) && validFlags(t.flags) && validFlags(t.result.flags);
  // SQL text preserves JSONB evidence and sub-millisecond finish precision.
  // The score is a read-only reference, never another payment for G5's interval.
  const fingerprint = t => createHash('sha256').update(JSON.stringify([
    t.task_id, t.account_id, t.job_id, t.finished_evidence, t.result_evidence, t.flags_evidence,
  ])).digest('hex');
  return Object.freeze({
    available,
    jobId: order => order.quote_details.jobId,
    async quote(q, {buyerId, sellerId, target, now: at}) {
      const driver = sessionOf(sellerId), passenger = sessionOf(buyerId);
      if (!fresh(driver, at) || !fresh(passenger, at) || !['car','motorbike'].includes(kindOf(driver))) fail('seller_busy');
      const destination = [...table.anchors.stops, ...table.anchors.fronts, ...table.anchors.pickups]
        .find(a => a.id === target?.anchorId && a.selectable && a.access);
      if (!destination) fail('ride_destination');
      const start = {x: driver.entity.x, z: driver.entity.z}, kind = kindOf(driver);
      const access = nearestTransportAccess(table, start, kind);
      if (!access || access.distanceM > table.transportDetails.xe_om.tolerances.pickupRadiusM) fail('ride_route');
      const route = planRoute(table, access, destination.access, {vehicleKind: kind});
      if (!route.ok || !Number.isFinite(route.distanceM) || route.distanceM <= 0) fail('ride_route');
      const d = table.defaults, price = Math.min(40000, Math.ceil((d.rideFareBase + d.rideFarePerKm * route.distanceM / 1000) / d.rideFareRoundTo) * d.rideFareRoundTo);
      const jobId = kind === 'car' ? 'taxi' : 'xe_om';
      // G11 holds the seller account lock through quote and order insertion.
      // Freshness is an engineering bound; score magnitude never ranks tasks.
      const scored = (await q.query(`SELECT ${evidenceColumns} FROM v2_jobs4_task t
        WHERE t.account_id=$1 AND t.job_id=$2 AND t.status='done' AND t.valid=true
          AND t.finished_at BETWEEN $3 AND $4
          AND NOT EXISTS (SELECT 1 FROM v2_service_order o WHERE o.kind='ride' AND o.status IN ('open','done')
            AND o.quote_details->>'qualityTaskId'=t.task_id)
        ORDER BY t.finished_at DESC,t.task_id ASC`, [sellerId, jobId, new Date(at - ORDER_TTL_MS), new Date(at)])).rows
        .find(t => validTask(t, sellerId, jobId));
      return {price, details: {jobId, start, at,
        destination: {id: destination.id, x: destination.access.x, z: destination.access.z}, plannedDistanceM: route.distanceM,
        channel: driver.channel ?? 1, vehicleKind: kind,
        driverToken: token(driver), passengerToken: token(passenger),
        ...(scored ? {qualityTaskId: scored.task_id, qualityTaskFingerprint: fingerprint(scored)} : {})}};
    },
    async verify(q, order) {
      const at = Math.floor(now()), d = order.quote_details;
      const driver = sessionOf(order.seller_id), passenger = sessionOf(order.buyer_id);
      if (!fresh(driver, at) || !fresh(passenger, at) || !d || token(driver) !== d.driverToken || token(passenger) !== d.passengerToken ||
          (driver.channel ?? 1) !== d.channel || (passenger.channel ?? 1) !== d.channel ||
          !point(d.start) || !point(d.destination) || !Number.isFinite(d.at) || !Number.isFinite(d.plannedDistanceM) || d.plannedDistanceM <= 0 ||
          !await available(q, {sellerId: order.seller_id, now: at})) fail('ride_unverified');
      const car = resolve(ride)?.cars?.get(driver);
      let end = passenger.entity, observedAt = at;
      if (car?.seats?.includes(passenger) && (kindOf(driver) !== d.vehicleKind || distance(driver.entity, passenger.entity) > 40)) fail('ride_unverified');
      if (!(car?.seats?.includes(passenger) && car.vm === vmodeOf(driver.entity.state ?? driver.entity.mode))) {
        const observation = await alightOf?.({buyerId: order.buyer_id, sellerId: order.seller_id, driver, passenger, after: d.at});
        if (!observation || observation.driver !== driver || observation.passenger !== passenger ||
            !Number.isFinite(observation.at) || observation.at < d.at || at < observation.at || at - observation.at > 10000 ||
            !point(observation.position)) fail('ride_unverified');
        end = observation.position; observedAt = observation.at;
      }
      const travelled = distance(d.start, end), seconds = (observedAt - d.at) / 1000;
      if (travelled < Math.max(150, .6 * d.plannedDistanceM) || distance(end, d.destination) > 40 ||
          distance(passenger.entity, d.destination) > 40 || seconds < travelled / SPEED.car) fail('ride_unverified');
      if (Object.hasOwn(d, 'qualityTaskId') || Object.hasOwn(d, 'qualityTaskFingerprint')) {
        const jobId = d.vehicleKind === 'car' ? 'taxi' : 'xe_om';
        if (typeof d.qualityTaskId !== 'string' || typeof d.qualityTaskFingerprint !== 'string' ||
            d.jobId !== jobId || order.job_id !== jobId) fail('ride_unverified');
        const scored = await q.one(`SELECT ${evidenceColumns} FROM v2_jobs4_task t
          WHERE t.account_id=$1 AND t.task_id=$2 AND t.finished_at BETWEEN $3 AND $4`,
        [order.seller_id, d.qualityTaskId, new Date(d.at - ORDER_TTL_MS), new Date(d.at)]);
        if (!validTask(scored, order.seller_id, jobId) || fingerprint(scored) !== d.qualityTaskFingerprint ||
            await q.one(`SELECT id FROM v2_service_order WHERE kind='ride' AND status IN ('open','done')
              AND id<>$1 AND quote_details->>'qualityTaskId'=$2 LIMIT 1`, [order.id, d.qualityTaskId])) fail('ride_unverified');
        return {seconds, quality: clampQuality(economy, scored.result.quality), routeVerified: true};
      }
      return {seconds, quality: 1, routeVerified: true};
    },
    deliver: async () => ({effect: 'ride', delivered: true}),
  });
}

// I1 must pass the returned bundle into the FIRST api/jobs4 registration.
// Providing a facade after that registration cannot change its route closures.
export async function register(app, opts = {}) {
  if ((opts.enabled ?? app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)) !== true) return;
  const bundle = createTransportServer(opts);
  const service = name => app.has(name) ? app.get(name) : null;
  app.provide('jobs4Transport', bundle);
  const services = service('v2services');
  if (services) services.registerProvider('ride', createRideProvider({...opts, now: opts.now ?? (() => app.nowMs?.() ?? Date.now()),
    sessions: () => service('sessions'), ride: () => service('ride')}));
  else { try { opts.onGap?.('g11_absent'); } catch { /* diagnostics only */ } }
  return bundle;
}
