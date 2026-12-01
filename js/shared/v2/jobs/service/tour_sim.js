import { freezeData, ruleError, ruleFunction } from '../../econ.js';
import { SERVICE_DESIGN } from './design.js';

const position = p => p && [p.x, p.z].every(Number.isFinite);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const centerOf = tourists => tourists.reduce((p, t) => ({ x: p.x + t.position.x / tourists.length, y: 0, z: p.z + t.position.z / tourists.length }), { x: 0, y: 0, z: 0 });

// A fixed simulation grid plus action/cue boundaries, replayed from the stored
// seed schedule. No client-provided tourist count or cohesion is consumed.
export const tourSim = ruleFunction((task, actions = [], elapsedMs = task?.durationMs) => {
  if (task?.kind !== 'service_task' || task.jobId !== 'huong_dan' || !Array.isArray(task.stops) || !task.stops.length || !Array.isArray(task.tourists) || !task.tourists.length || !Array.isArray(task.sim?.cues) || !position(task.origin) || !Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs > task.maxDurationMs || task.maxDurationMs > SERVICE_DESIGN.rows.find(r => r.id === 'huong_dan').shiftMinutes[1] * 60000 || !Array.isArray(actions) || !actions.every(a => Number.isFinite(a?.atMs) && a.atMs >= 0) || !Number.isSafeInteger(task.sim.stepMs) || task.sim.stepMs <= 0) return ruleError('invalid_tour_sim');
  const tourists = task.tourists.map(t => ({ id: t.id, position: { ...t.position }, speedMps: t.speedMps, offset: { ...t.offset }, awaySince: null, maxAwayMs: 0, lostAtMs: null }));
  if (!tourists.every(t => position(t.position) && position(t.offset) && Number.isFinite(t.speedMps) && t.speedMps > 0)) return ruleError('invalid_tour_sim');
  const input = actions.filter(a => a.atMs <= elapsedMs), points = new Set([0, elapsedMs]);
  for (let t = task.sim.stepMs; t < elapsedMs; t += task.sim.stepMs) points.add(t);
  for (const e of input) points.add(e.atMs);
  for (const c of task.sim.cues) {
    if (!Number.isFinite(c.scheduledMs) || !Number.isFinite(c.pauseMs) || c.pauseMs < 0 || !tourists.some(t => t.id === c.touristId)) return ruleError('invalid_tour_sim');
    for (const t of [c.scheduledMs, c.scheduledMs + c.pauseMs]) if (t >= 0 && t <= elapsedMs) points.add(t);
  }
  const ordered = [...points].sort((a, b) => a - b), byTime = new Map();
  for (const e of input) { if (!byTime.has(e.atMs)) byTime.set(e.atMs, []); byTime.get(e.atMs).push(e); }
  const leader = { ...task.origin }, gathers = [], lostIds = new Set();
  let walk = null, rallyUntil = -1, previous = 0;
  const leaderAt = time => {
    if (!walk) return { ...leader };
    const stop = task.stops[walk.stop], from = stop.from, length = distance(from, stop);
    const fraction = length ? Math.min(1, Math.max(0, (time - walk.atMs) / 1000 * task.tuning.paceMps[walk.pace] / length)) : 1;
    return { x: from.x + (stop.x - from.x) * fraction, y: 0, z: from.z + (stop.z - from.z) * fraction };
  };
  const gathered = at => {
    const center = centerOf(tourists), radius = task.parameters.ring.radiusM;
    const all = distance(leader, center) <= radius && tourists.every(t => distance(t.position, center) <= radius);
    for (const g of gathers) if (g.insideAtMs === null && all) { g.insideAtMs = at; g.gatherMs = at - task.stops[g.stop].gather.scheduledMs; }
  };
  for (const time of ordered) {
    const beforeLeader = { ...leader }, next = leaderAt(time), dt = (time - previous) / 1000;
    Object.assign(leader, next);
    for (const t of tourists) {
      const before = { ...t.position }, paused = task.sim.cues.some(c => c.touristId === t.id && previous >= c.scheduledMs && previous < c.scheduledMs + c.pauseMs);
      if (!paused && dt > 0) {
        const target = { x: leader.x + t.offset.x, z: leader.z + t.offset.z }, d = distance(t.position, target);
        const speed = previous < rallyUntil ? task.tuning.rallySpeedMps : t.speedMps, fraction = d ? Math.min(1, speed * dt / d) : 0;
        t.position.x += (target.x - t.position.x) * fraction; t.position.z += (target.z - t.position.z) * fraction;
      }
      const limit = task.parameters.lost.distanceM, oldD = distance(before, beforeLeader), newD = distance(t.position, leader);
      if (newD > limit) {
        if (t.awaySince === null) {
          // Linear relative motion inside this simulation interval; solve its
          // crossing of the exact lost-distance circle rather than round time.
          const x = before.x - beforeLeader.x, z = before.z - beforeLeader.z, dx = t.position.x - leader.x - x, dz = t.position.z - leader.z - z;
          const aa = dx * dx + dz * dz, bb = 2 * (x * dx + z * dz), cc = x * x + z * z - limit * limit;
          const crossing = oldD > limit || aa === 0 ? 0 : Math.max(0, Math.min(1, (-bb + Math.sqrt(Math.max(0, bb * bb - 4 * aa * cc))) / (2 * aa)));
          t.awaySince = previous + crossing * (time - previous);
        }
        t.maxAwayMs = Math.max(t.maxAwayMs, time - t.awaySince);
        if (time - t.awaySince >= task.parameters.lost.durationMs) { lostIds.add(t.id); t.lostAtMs ??= t.awaySince + task.parameters.lost.durationMs; }
      } else t.awaySince = null;
    }
    gathered(time);
    for (const e of byTime.get(time) || []) {
      const i = e.payload?.stop;
      if (e.kind === 'walk_start') {
        if (!task.stops[i] || !Object.hasOwn(task.tuning.paceMps, e.payload.pace)) return ruleError('invalid_tour_action');
        walk = { stop: i, atMs: e.atMs, pace: e.payload.pace };
      } else if (e.kind === 'walk_end') {
        if (!task.stops[i]) return ruleError('invalid_tour_action');
        Object.assign(leader, { x: task.stops[i].x, y: 0, z: task.stops[i].z }); walk = null;
      } else if (e.kind === 'gather') {
        if (!task.stops[i]) return ruleError('invalid_tour_action');
        gathers.push({ stop: i, flagAtMs: e.atMs, insideAtMs: null, gatherMs: null }); rallyUntil = task.stops[i].done.targetAtMs;
        gathered(time);
      }
    }
    previous = time;
  }
  const ringCenter = centerOf(tourists), radius = task.parameters.ring.radiusM, insideCount = tourists.filter(t => distance(t.position, ringCenter) <= radius).length;
  return freezeData({ leader, ringCenter, tourists: tourists.map(t => ({ id: t.id, position: t.position, lost: lostIds.has(t.id), maxAwayMs: t.maxAwayMs, lostAtMs: t.lostAtMs })), insideCount, cohesion: insideCount / tourists.length, lostIds: [...lostIds], gathers, scheduledCues: structuredClone(task.sim.cues) });
});
