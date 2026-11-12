// Scripted introduction only: no vehicle seat, job, money or player-supplied destinations.
import { buildRoadGraph, edgePoint } from '../roadgraph.js';
import { ROADS_DT } from '../mapdata.js';

export const RIDE_MS = 75000;
import { STORY_RIDES } from './story30.js';
import {TOUR_RIDES} from './tour_rides.js';
export { STORY_RIDES } from './story30.js';
export function rideDefinition(step, points) {
  if(TOUR_RIDES[step])return {stepId:step,...TOUR_RIDES[step],durationMs:RIDE_MS};
  if (STORY_RIDES[step]) {
    const [a,b]=STORY_RIDES[step],from=points[a],to=points[b];
    return from&&to?{stepId:step,from,to,durationMs:RIDE_MS}:null;
  }
  const from = step === 'T11' ? points.postoffice : step === 'T13' ? points.tea : null;
  const to = step === 'T11' ? points.tea : step === 'T13' ? points.station : null;
  return from && to ? { stepId: step, from, to, durationMs: RIDE_MS } : null;
}
let graph;
export function rideRoute(from, to) {
  graph ??= buildRoadGraph(ROADS_DT);
  const nearest = p => graph.nodes.reduce((a, n, i) => {
    // Sub-metre graph contraction can leave a placeholder node with no
    // drivable outgoing edge.  It is not a valid snap point for a directed
    // ride, even when it happens to be geometrically closest.
    if (!n.out?.length) return a;
    const d = Math.hypot(n.x - p.x, n.z - p.z);
    return d < a.d ? { i, d } : a;
  }, { i: 0, d: Infinity }).i;
  const source = nearest(from);
  let goal = nearest(to);
  const costs = new Map([[source, 0]]), prev = new Map(), open = new Set([source]);
  while (open.size) {
    let n, best = Infinity;
    for (const k of open) if (costs.get(k) < best) { best = costs.get(k); n = k; }
    open.delete(n);
    if (n === goal) break;
    for (const code of graph.nodes[n].out) {
      const e = graph.edges[code >> 1], reverse = code & 1;
      if (e.oneway && e.oneway !== (reverse ? 2 : 1)) continue;
      const next = reverse ? e.a : e.b, cost = best + e.L;
      if (cost < (costs.get(next) ?? Infinity)) { costs.set(next, cost); prev.set(next, { n, code }); open.add(next); }
    }
  }
  if (source !== goal && !prev.has(goal)) {
    // Traffic metadata can leave a nearby service-road node reachable only in
    // the opposite direction. Snap to a reachable neighbour, never drive the
    // wrong way or silently move the destination to a distant street.
    const limit = Math.hypot(graph.nodes[goal].x-to.x,graph.nodes[goal].z-to.z)+12;
    const candidates=[...prev.keys()].map(i=>({i,d:Math.hypot(graph.nodes[i].x-to.x,graph.nodes[i].z-to.z)}))
      .filter(n=>n.d<=limit).sort((a,b)=>a.d-b.d||a.i-b.i);
    if (!candidates.length) throw new Error('ride_route_unavailable');
    goal=candidates[0].i;
  }
  const codes = [];
  for (let n = goal; n !== source;) { const p = prev.get(n); codes.unshift(p.code); n = p.n; }
  let length = 0;
  const legs = codes.map(code => {
    const edge = graph.edges[code >> 1], start = length;
    length += edge.L;
    return { code, edge, start, end: length };
  });
  if (!legs.length) throw new Error('ride_route_empty');
  return { length, legs };
}
// Right-hand lane, including the directed dual-carriageway restriction above.
export function ridePoint(route, fraction, out = {}) {
  const distance = Math.max(0, Math.min(1, fraction)) * route.length;
  const leg = route.legs.find(l => distance <= l.end) ?? route.legs.at(-1);
  edgePoint(leg.edge, leg.code & 1, distance - leg.start, out);
  const lane = Math.min(1.8, leg.edge.hw * .4);
  out.x -= out.tz * lane; out.z += out.tx * lane;
  return out;
}
