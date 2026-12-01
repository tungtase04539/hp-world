// Opt-in overlay: the host supplies trusted fleet snapshots, observations and
// routing. G9 is the only tank, condition, daily-repair and wallet authority.
import {applyUse, runningEffects} from '../shared/v2/jobs/transport/running.js';
import {vehicleRunning} from '../shared/v2/fleet.js';
import {freezeData} from '../shared/v2/econ.js';

const fail = (code, status = 409) => Object.freeze({ok: false, code, status});
const roundedKm = km => Math.round(km * 1000) / 1000 || 0;
const delta = n => Number(Math.max(0, n).toFixed(9));

export function createVehicleState({backend, clock, tables, defaults = {}, kindRows = [],
  state, requestId = () => globalThis.crypto.randomUUID(), onChange = () => {}} = {}) {
  const transact = typeof backend === 'function' ? backend : backend?.transact?.bind(backend);
  // I1 binds this optional port to G15 /v1/world/buy online. Solo uses transact.
  const refillPort = backend?.refill?.bind(backend) ?? transact;
  const now = typeof clock === 'function' ? clock : clock?.now?.bind(clock);
  if (!transact || !now || !tables?.running || typeof requestId !== 'function') throw new TypeError('vehicle_state_ports_required');
  const config = {...defaults, tables}, records = new Map();
  let selected = null, lease = null, disposed = false, active = null, scheduled = false;
  const rowFor = kind => Array.isArray(kindRows) ? kindRows.find(row => (row.id ?? row.kind) === kind) : kindRows[kind];
  const owned = v => v && (v.owned === true || v.fleetOwned === true || /^vehicle\.[1-9][0-9]{0,8}$/.test(v.id)) &&
    v.owned !== false && !v.jobProvided && !v.rental && Object.hasOwn(tables.running.tankKm, v.kind);
  const validVehicle = v => owned(v) && Number.isFinite(v.fuel) && v.fuel >= 0 && Number.isInteger(v.condition) && v.condition >= 0 && v.condition <= 100;
  const prediction = r => {
    if (!r) return null;
    const v = applyUse(r.auth, {km: roundedKm(r.km), bumps: r.bumps}, rowFor(r.auth.kind), config);
    return {...v, range: vehicleRunning(v, tables)};
  };
  function snapshot(id = selected) {
    const r = records.get(id);
    if (!r) return null;
    const vehicle = prediction(r);
    return freezeData({vehicle, authoritative: {...r.auth}, pending: {km: r.km, bumps: r.bumps},
      effects: runningEffects(vehicle, config), error: r.error, inFlight: !!(r.batch || r.mutation)});
  }
  function applyEffects() {
    if (!lease || disposed) return;
    const e = runningEffects(prediction(records.get(selected)), config);
    // A mismatch suspends only that scalar until our last-written value returns.
    if (lease.wroteAccel === undefined || lease.v.accel === lease.wroteAccel) {
      lease.v.accel = lease.accel * e.accelMul;
      lease.wroteAccel = lease.v.accel;
    }
    if (lease.wroteSpeed === undefined || lease.v.speed === lease.wroteSpeed) {
      lease.v.speed = e.stalled ? Math.min(lease.speed, e.pushSpeedMs) : lease.speed;
      lease.wroteSpeed = lease.v.speed;
    }
  }
  function changed() {
    applyEffects();
    if (!disposed) { try { onChange(snapshot()); } catch { /* An observer cannot lose use. */ } }
  }
  function restore() {
    if (!lease) return;
    if (lease.wroteAccel === undefined || lease.v.accel === lease.wroteAccel) lease.v.accel = lease.accel;
    if (lease.wroteSpeed === undefined || lease.v.speed === lease.wroteSpeed) lease.v.speed = lease.speed;
    if (lease.r.activeHook === lease.hook) lease.r.activeHook = null;
    if (lease.v.v2onBump === lease.hook) {
      if (lease.hadHook) lease.v.v2onBump = lease.prior;
      else delete lease.v.v2onBump;
    }
    lease = null;
  }
  function reconcile(view) {
    if (!view || !Array.isArray(view.vehicles) || !Number.isSafeInteger(view.revision) || view.revision < 0 ||
        view.vehicles.some(v => owned(v) && !validVehicle(v))) return fail('bad_reply', 503);
    for (const v of view.vehicles) {
      if (!validVehicle(v)) continue;
      let r = records.get(v.id);
      if (!r) {
        r = {auth: null, revision: -1, km: 0, bumps: 0, drivingS: 0, batch: null, mutation: null,
          latest: null, wanted: false, error: null};
        records.set(v.id, r);
      }
      if (view.revision < r.revision) continue;
      // An ambiguous receipt may already be reflected in a GET. Hold it until
      // its use detail tells us which pending batch the snapshot includes.
      if (r.batch) {
        if (!r.latest || view.revision >= r.latest.revision) r.latest = {revision: view.revision, vehicle: v};
      } else {
        r.auth = freezeData(structuredClone(v)); r.revision = view.revision;
      }
    }
    changed(); return Object.freeze({ok: true});
  }
  function nextId(action, id) {
    const value = requestId(action, id);
    if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{8,80}$/.test(value)) throw new TypeError('invalid_request_id');
    return value;
  }
  function schedule() {
    if (scheduled || disposed) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      if (active || disposed) return;
      const entry = [...records].find(([, r]) => r.wanted && !r.mutation);
      if (entry) void flush(entry[0]);
    });
  }
  function select(v, {vehicleId} = {}) {
    if (disposed) return fail('disposed');
    if (selected) {
      const prior = records.get(selected);
      if (prior.km || prior.bumps) { prior.wanted = true; schedule(); }
    }
    restore(); selected = null;
    const id = typeof v === 'string' ? v : vehicleId ?? v?.vehicleId ?? v?.id;
    const r = records.get(id);
    if (!r || v?.jobProvided || v?.rental) return Object.freeze({ok: true, reporting: false});
    if (typeof v === 'object' && (!Number.isFinite(v.accel) || v.accel < 0 || !Number.isFinite(v.speed) || v.speed < 0)) return fail('bad_vehicle', 400);
    selected = id;
    r.lastAt = now(); r.lastPosition = null;
    if (typeof v === 'object') {
      const prior = v.v2onBump, hadHook = Object.hasOwn(v, 'v2onBump');
      const hook = function (...args) {
        try { if (typeof prior === 'function') prior.apply(this, args); }
        finally {
          if (!disposed && r.activeHook === hook && selected === id && Number.isFinite(args[0]) && Math.abs(args[0]) > tables.running.bumpMinSpeedMs) {
            r.bumps++; changed();
          }
        }
      };
      r.activeHook = hook;
      lease = {r, v, accel: v.accel, speed: v.speed, wroteAccel: undefined, wroteSpeed: undefined, prior, hadHook, hook};
      v.v2onBump = hook;
    }
    changed(); return Object.freeze({ok: true, reporting: true});
  }
  async function invoke(body, port = transact) {
    try { return await port(body); }
    catch (error) { return fail(error.code ?? error.message ?? 'network_error', error.status ?? 503); }
  }
  function run(op, execute) {
    if (active) return active.op === op ? active.promise : Promise.resolve(fail('busy'));
    const promise = Promise.resolve().then(execute).finally(() => { active = null; schedule(); });
    active = {op, promise}; return promise;
  }
  function flush(id = selected) {
    const r = records.get(id);
    if (!r) return Promise.resolve(fail('no_vehicle'));
    if (r.mutation) return Promise.resolve(fail('pending_action'));
    if (active && active.op !== r.batch) { r.wanted = true; return Promise.resolve(fail('busy')); }
    r.wanted = false;
    if (!r.batch) {
      const km = roundedKm(Math.min(1000, r.km)), bumps = Math.min(1000, r.bumps);
      if (!km && !bumps) return Promise.resolve(Object.freeze({ok: true, noop: true}));
      r.batch = {body: Object.freeze({action: 'report_use', requestId: nextId('report_use', id), vehicleId: id, km, bumps}),
        // Preserve sub-metre remainder and any amount above the intent limit.
        localKm: km <= r.km ? km : r.km, localBumps: bumps, drivingS: r.drivingS};
    }
    const batch = r.batch;
    return run(batch, async () => {
      const reply = await invoke(batch.body);
      if (!reply?.ok) { r.error = reply?.code ?? 'bad_reply'; changed(); return reply ?? fail('bad_reply', 503); }
      const use = reply.use, v = reply.state?.vehicles?.find(v => v.id === id);
      if (reply.action !== 'report_use' || reply.requestId !== batch.body.requestId || reply.vehicleId !== id ||
          !validVehicle(v) || !Number.isSafeInteger(reply.state?.revision) || !Number.isFinite(use?.km) || use.km < 0 ||
          use.km > batch.body.km || !Number.isInteger(use?.bumps) || use.bumps < 0 || use.bumps > batch.body.bumps ||
          typeof use.clampedKm !== 'boolean' || typeof use.clampedBumps !== 'boolean' ||
          use.km < batch.body.km && !use.clampedKm || use.bumps < batch.body.bumps && !use.clampedBumps) {
        r.error = 'bad_reply'; changed(); return fail('bad_reply', 503);
      }
      // First remove accepted values, then discard only this batch's clamped
      // excess (and rounding). Observations since submission remain pending.
      const excessKm = batch.body.km - use.km, excessBumps = batch.body.bumps - use.bumps;
      r.km = delta(r.km - use.km - excessKm + (batch.body.km - batch.localKm));
      r.bumps = Math.max(0, r.bumps - use.bumps - excessBumps);
      r.drivingS = Math.max(0, r.drivingS - batch.drivingS);
      r.batch = null; r.error = null;
      const latest = r.latest; r.latest = null;
      if (latest && latest.revision > reply.state.revision) {
        r.auth = freezeData(structuredClone(latest.vehicle)); r.revision = latest.revision;
      } else if (reply.state.revision >= r.revision) {
        r.auth = freezeData(structuredClone(v)); r.revision = reply.state.revision;
      }
      changed(); return reply;
    });
  }
  function update(input = {}) {
    if (disposed) return fail('disposed');
    const r = records.get(selected);
    if (!r) return Object.freeze({ok: true, reporting: false});
    const at = input.atMs ?? now();
    let distanceM = input.distanceM ?? 0;
    const dtS = input.dtS ?? (Number.isFinite(at) && Number.isFinite(r.lastAt) ? Math.max(0, (at - r.lastAt) / 1000) : 0);
    const pos = input.position;
    if (pos) {
      if (!Number.isFinite(pos.x) || !Number.isFinite(pos.z)) return fail('bad_observation', 400);
      if (input.distanceM === undefined && r.lastPosition) distanceM = Math.hypot(pos.x - r.lastPosition.x, pos.z - r.lastPosition.z);
    }
    const driving = input.driving ?? distanceM > 0;
    if (!Number.isFinite(at) || !Number.isFinite(distanceM) || distanceM < 0 || !Number.isFinite(dtS) || dtS < 0 || typeof driving !== 'boolean') return fail('bad_observation', 400);
    r.lastAt = at; r.lastPosition = pos ? {x: pos.x, z: pos.z} : null;
    if (driving && distanceM > 0) { r.km += distanceM / 1000; r.drivingS += dtS; changed(); }
    if (r.drivingS >= 60 && (r.km || r.bumps)) return flush(selected);
    return Object.freeze({ok: true});
  }
  function dismount() {
    const id = selected; restore(); selected = null; changed();
    return id ? flush(id) : Promise.resolve(Object.freeze({ok: true, noop: true}));
  }
  function mutation(action, km) {
    if (disposed) return Promise.resolve(fail('disposed'));
    const id = selected, r = records.get(id);
    if (!r) return Promise.resolve(fail('no_vehicle'));
    if (action === 'fuel' && km !== undefined && (!Number.isFinite(km) || km <= 0 || km > 1000)) return Promise.resolve(fail('bad_request', 400));
    const key = action === 'fuel' ? `fuel:${km ?? 'fill'}` : action;
    if (r.mutation) {
      if (r.mutation.key !== key) return Promise.resolve(fail('pending_action'));
      return performMutation(r, r.mutation);
    }
    if (active) return Promise.resolve(fail('busy'));
    if (r.km || r.bumps || r.batch) {
      // One shared preparation promise also bounds repeated provider calls.
      if (r.preparing) return r.preparing.key === key ? r.preparing.promise : Promise.resolve(fail('busy'));
      const promise = flush(id).then(result => {
        r.preparing = null;
        if (!result.ok) return result;
        return startMutation(r, action, km, key, id);
      });
      r.preparing = {key, promise}; return promise;
    }
    return startMutation(r, action, km, key, id);
  }
  function startMutation(r, action, km, key, id) {
    if (disposed) return fail('disposed');
    if (active) return fail('busy');
    const op = {key, body: Object.freeze({action, requestId: nextId(action, id), vehicleId: id, ...(km === undefined ? {} : {km})})};
    r.mutation = op; return performMutation(r, op);
  }
  function performMutation(r, op) {
    return run(op, async () => {
      const reply = await invoke(op.body, op.body.action === 'fuel' ? refillPort : transact);
      if (reply?.ok) {
        const v = reply.state?.vehicles?.find(v => v.id === op.body.vehicleId);
        if (reply.action !== op.body.action || reply.requestId !== op.body.requestId || reply.vehicleId !== op.body.vehicleId ||
            !validVehicle(v) || !Number.isSafeInteger(reply.state?.revision)) { r.error = 'bad_reply'; return fail('bad_reply', 503); }
        r.mutation = null; r.error = null;
        // Per-vehicle revisions keep stale fleet snapshots away from a newly
        // selected vehicle and protect against old receipt replay.
        if (reply.state.revision >= r.revision) { r.auth = freezeData(structuredClone(v)); r.revision = reply.state.revision; }
        changed(); return reply;
      }
      if (reply?.code === 'tank_full' && op.body.action === 'fuel' || reply?.code === 'not_damaged' && op.body.action === 'repair') {
        r.mutation = null; r.error = null; changed(); return Object.freeze({ok: true, noop: true, code: reply.code});
      }
      if (reply?.status && reply.status < 500) r.mutation = null;
      r.error = reply?.code ?? 'bad_reply'; changed(); return reply ?? fail('bad_reply', 503);
    });
  }
  const fuelTank = Object.freeze({
    vehicleClass: () => records.get(selected)?.auth.kind ?? null,
    missingKm: () => {
      const v = prediction(records.get(selected));
      return v ? Math.max(0, vehicleRunning(v, tables).tankKm - v.fuel) : 0;
    },
    refill: km => mutation('fuel', km),
  });
  function dispose() {
    if (disposed) return;
    restore(); selected = null; disposed = true;
    // Keep records/receipt IDs for the owner's explicit final flush or retry.
    // No autonomous sends or HUD callbacks occur after disposal.
  }
  if (state && !reconcile(state).ok) throw new TypeError('invalid_fleet_state');
  return Object.freeze({select, setVehicle: select, update, flush, report: flush, retry: flush,
    dismount, onDismount: dismount, reconcile, snapshot, getState: snapshot, state: snapshot,
    fuelTank, repair: () => mutation('repair'), dispose});
}
