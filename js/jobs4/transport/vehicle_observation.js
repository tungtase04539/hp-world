export const TRANSPORT_OBSERVATION_VERSION = 1;

// nowMs uses the performance.now() epoch by default: milliseconds since this
// document's performance.timeOrigin, NOT UTC or G5's task-relative clock.
// Inject the same monotonic epoch for consumers that correlate lifecycle data.
export function createTransportVehicleObservation(game, options = {}) {
  if (!game?.pState) throw Error('transport_player_state_required');
  const nowMs = options.nowMs ?? (() => performance.now());
  if (typeof nowMs !== 'function') throw Error('transport_observation_clock_required');
  const identities = new WeakMap();
  let serial = 0, lastClock = -Infinity, previous = null, disposed = false;
  const identity = vehicle => {
    if (!vehicle || typeof vehicle !== 'object') return null;
    if (!identities.has(vehicle)) identities.set(vehicle, `mounted:${++serial}`);
    return identities.get(vehicle);
  };
  function snapshot() {
    const vehicle = game.pState.mounted, mountedId = identity(vehicle);
    let sampledAtMs;
    try { sampledAtMs = nowMs(); } catch { sampledAtMs = NaN; }
    const unavailable = code => {
      previous = null;
      return Object.freeze({ valid: false, code, mountedId, sampledAtMs: Number.isFinite(sampledAtMs) && sampledAtMs >= lastClock ? sampledAtMs : null, pose: null });
    };
    if (disposed) return unavailable('disposed');
    if (!Number.isFinite(sampledAtMs)) return unavailable('clock_nonfinite');
    if (sampledAtMs < lastClock) return unavailable('clock_regression');
    lastClock = sampledAtMs;
    if (!vehicle || typeof vehicle !== 'object') return unavailable('unmounted');
    const roster = Array.isArray(game.vehicles) ? game.vehicles : game.vehicles?.vehicles;
    // The host publishes its live roster. Without it removal cannot be proved.
    if (!Array.isArray(roster) || !roster.includes(vehicle) || vehicle.removed || vehicle.disposed || vehicle.mounted === false) return unavailable('vehicle_unavailable');
    const pose = { x: vehicle.pos?.x, z: vehicle.pos?.z, v: vehicle.vel, h: vehicle.heading };
    if (!Object.values(pose).every(Number.isFinite)) return unavailable('pose_invalid');
    if (options.measureAcceleration === true && previous?.vehicle === vehicle && sampledAtMs > previous.at) {
      const acceleration = (pose.v - previous.v) * 1000 / (sampledAtMs - previous.at);
      if (Number.isFinite(acceleration)) pose.a = acceleration;
    }
    if (!previous || previous.vehicle !== vehicle || sampledAtMs > previous.at) previous = { vehicle, at: sampledAtMs, v: pose.v };
    return Object.freeze({ valid: true, code: null, mountedId, sampledAtMs, pose: Object.freeze(pose) });
  }
  function observe() { return snapshot().pose; }
  function dispose() { disposed = true; previous = null; }
  return Object.freeze({ observe, snapshot, dispose });
}
