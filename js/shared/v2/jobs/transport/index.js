import {definePlugin} from '../../jobs_api.js';
import {freezeData, ruleFunction, ruleError} from '../../econ.js';
import {makeXeOmPlugin} from './xe_om.js';
import {makeTaxiPlugin} from './taxi.js';
import {makeGiaoHangPlugin} from './giao_hang.js';
import {makeXeTaiPlugin, truckRules} from './xe_tai.js';
import {planRoute} from './route.js';
import {validateTransportEvents} from './common.js';

// Project onto an authored edge; crossings never become invented junctions.
export const nearestTransportAccess = ruleFunction((table, position, kind) => {
  if (![position?.x, position?.z].every(Number.isFinite)) return null;
  let best;
  for (const road of table.roads.segments) {
    if (!road.selectable || road.roadClass === 'w' && kind !== 'walk') continue;
    for (let i = 1; i < road.points.length; i++) {
      if (road.componentIds?.[i - 1] !== table.roads.selectionComponent) continue;
      const a = road.points[i - 1], b = road.points[i], dx = b[0] - a[0], dz = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((position.x - a[0]) * dx + (position.z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      const x = a[0] + t * dx, z = a[1] + t * dz, distanceM = Math.hypot(position.x - x, position.z - z);
      if (!best || distanceM < best.distanceM) best = {roadId: road.id, segmentIndex: i - 1, t, x, z,
        distanceM, componentId: table.roads.selectionComponent};
    }
  }
  return best ? freezeData(best) : null;
});

/** Static ports stay in this closure, outside G2d's bounded JSON offer context.
 * The host supplies jobs, physical pothole radius and crane loading duration.
 * The route planner and trailer replay are always the real G5d/G5b consumers.
 */
export const createTransportPlugins = ruleFunction((supplied, ports = {}) => {
  const table = freezeData(structuredClone(supplied));
  const fixed = freezeData(structuredClone(ports));
  return Object.freeze([makeXeOmPlugin, makeGiaoHangPlugin, makeTaxiPlugin, makeXeTaiPlugin].map(make => {
    const plugin = make(table);
    if (!plugin.id) throw TypeError('transport_table_required');
    return definePlugin({...plugin,
      ...(['xe_om', 'taxi'].includes(plugin.id) ? {acceptPolicy: 'required'} : {}),
      // G2 supplies groupRoles only for plugins declaring this metadata.
      groupRoles: plugin.roles,
      makeTask: ruleFunction((seed, rank, ctx = {}) => {
        const initialObservation = ctx.initialObservation;
        if (initialObservation?.atMs !== 0 || !['x','z','v','h'].every(k => Number.isFinite(initialObservation[k])))
          return ruleError('initial_observation_required');
        const position = initialObservation;
        return plugin.makeTask(seed, rank, {...fixed, ...ctx,
          jobs: fixed.jobs ?? ctx.jobs, initialObservation,
          startAccess: nearestTransportAccess(table, position, ctx.vehicle?.kind),
          ...(ctx.groupRoles ? {group: {size: ctx.groupRoles.filter(r => !r.npc).length}} : {}),
          planRoute: (from, to, options) => planRoute(table, from, to, options)});
      }),
      validate: ruleFunction((events, task, ctx) => validateTransportEvents(events, task,
        {table, position: ctx?.position, replayTrailer: truckRules.replayTrailer})),
      // G0 retains the two-argument scorer; never attach live authority to task.
      score: (events, task) => plugin.score(events, task),
    });
  }));
});
