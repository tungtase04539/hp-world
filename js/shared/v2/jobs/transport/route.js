import { freezeData } from '../../econ.js';

const finite = Number.isFinite;
const fail = code => freezeData({ ok: false, code });
const key = p => `${p[0]},${p[1]}`;
const lex = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const point = p => p && finite(p.x) && finite(p.z);
const length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Only authored vertices are junctions. Geometric crossings are never promoted
// to junctions (they may be bridges). Access points split their own source edge.
function network(table, anchors, kind) {
  if (!Array.isArray(table?.roads?.segments)) return null;
  const roads = table.roads.segments.filter(r => r.roadClass !== 'w' || kind === 'walk').slice().sort((a, b) => lex(String(a.id), String(b.id)));
  const roadMap = new Map(roads.map(r => [r.id, r])), splits = new Map(), nodes = new Map();
  const epsilon = Number.EPSILON * (roads.reduce((n, r) => n + r.points.length, 0) + anchors.length);
  const near = (a, b) => Math.abs(a - b) <= epsilon * Math.max(1, Math.abs(a), Math.abs(b));
  const accesses = [];
  for (const anchor of anchors) {
    const a = anchor?.access ?? anchor, r = roadMap.get(a?.roadId);
    if (!r || !Number.isInteger(a.segmentIndex) || a.segmentIndex < 0 || a.segmentIndex >= r.points.length - 1 ||
        !finite(a.t) || a.t < 0 || a.t > 1 || !point(a)) return null;
    const p = r.points[a.segmentIndex], q = r.points[a.segmentIndex + 1], value = [p[0] + (q[0] - p[0]) * a.t, p[1] + (q[1] - p[1]) * a.t];
    if (!near(a.x, value[0]) || !near(a.z, value[1])) return null;
    const edge = `${r.id}/${a.segmentIndex}`;
    if (!splits.has(edge)) splits.set(edge, []);
    splits.get(edge).push({ t: a.t, p: value }); accesses.push(key(value));
  }
  const node = p => { const id = key(p); if (!nodes.has(id)) nodes.set(id, { p, edges: [] }); return id; };
  const connect = (a, b, road, segment) => {
    const id = node(a), to = node(b), d = length(a, b);
    if (d) nodes.get(id).edges.push({ to, distance: d, road, tie: `${road}/${segment}/${to}` });
  };
  for (const r of roads) {
    if (![-1, 0, 1].includes(r.oneway) || !r.points.every(p => Array.isArray(p) && p.length === 2 && p.every(finite))) return null;
    for (let i = 1; i < r.points.length; i++) {
      const values = [{ t: 0, p: r.points[i - 1] }, ...(splits.get(`${r.id}/${i - 1}`) || []), { t: 1, p: r.points[i] }].sort((a, b) => a.t - b.t);
      for (let j = 1; j < values.length; j++) {
        const a = values[j - 1].p, b = values[j].p;
        if (r.oneway >= 0) connect(a, b, r.id, i - 1);
        if (r.oneway <= 0) connect(b, a, r.id, i - 1);
      }
    }
  }
  for (const n of nodes.values()) n.edges.sort((a, b) => lex(a.tie, b.tie));
  return { nodes, accesses };
}
function shortest(graph, start, end) {
  const { nodes } = graph;
  if (!nodes.has(start) || !nodes.has(end)) return null;
  const dist = new Map([[start, 0]]), previous = new Map(), visited = new Set(), heap = [[0, start, '']], signatures = new Map([[start, '']]);
  const less = (a, b) => a[0] < b[0] || a[0] === b[0] && (lex(a[2], b[2]) < 0 || a[2] === b[2] && lex(a[1], b[1]) < 0);
  const push = item => { heap.push(item); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } };
  const pop = () => { const v = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let m = i, l = i * 2 + 1, r = l + 1; if (l < heap.length && less(heap[l], heap[m])) m = l; if (r < heap.length && less(heap[r], heap[m])) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return v; };
  while (heap.length) {
    const [d, id] = pop(); if (visited.has(id)) continue; visited.add(id); if (id === end) break;
    for (const e of nodes.get(id).edges) {
      const next = d + e.distance, old = dist.get(e.to), signature = signatures.get(id) + '/' + e.tie;
      if (old === undefined || next < old || next === old && lex(signature, signatures.get(e.to)) < 0) { signatures.set(e.to, signature); dist.set(e.to, next); previous.set(e.to, { from: id, road: e.road }); push([next, e.to, signature]); }
    }
  }
  if (!dist.has(end)) return null;
  const points = [nodes.get(end).p], roadIds = []; let id = end;
  while (id !== start) { const p = previous.get(id); if (!p) return null; roadIds.unshift(p.road); points.unshift(nodes.get(p.from).p); id = p.from; }
  if (points.length === 1) points.push([...points[0]]);
  return { points, roadIds: [...new Set(roadIds)], distanceM: dist.get(end) };
}

// Per-assignment distance oracle. Subdivision preserves directed distances,
// but may change their last few bits. Consumers must use the original planner
// for close comparisons and for the published path/legs of an issued task.
export const routeDistances = Object.freeze((table, start, stops, kind) => {
  const anchors = [start, ...stops], graph = network(table, anchors, kind);
  if (!graph) return null;
  const roads = table.roads.segments.filter(r => r.roadClass !== 'w' || kind === 'walk');
  const roadMap = new Map(roads.map(r => [r.id, r])), authored = new Set(roads.flatMap(r => r.points.map(key)));
  const pointCount = roads.reduce((n, r) => n + r.points.length, 0), splitEdges = new Map();
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i]?.access ?? anchors[i], edge = `${a.roadId}/${a.segmentIndex}`, id = graph.accesses[i];
    // An extra split must not create a junction that a smaller assignment did
    // not have. Coincident accesses on one source edge are harmless.
    if (a.t > 0 && a.t < 1 && authored.has(id) || splitEdges.has(id) && splitEdges.get(id) !== edge && !authored.has(id)) return null;
    splitEdges.set(id, edge);
  }
  const nodes = [...graph.nodes.values()], indices = new Map([...graph.nodes.keys()].map((id, i) => [id, i]));
  const edges = nodes.map(n => n.edges.map(e => [indices.get(e.to), e.distance]));
  const accesses = graph.accesses.map(id => indices.get(id)), rows = new Map();
  function all(from) {
    if (rows.has(from)) return rows.get(from);
    const dist = new Float64Array(nodes.length).fill(Infinity), heapIds = [], heapDistances = [];
    const push = (id, d) => {
      let i = heapIds.length; heapIds.push(id); heapDistances.push(d);
      while (i) { const p = (i - 1) >> 1; if (heapDistances[p] <= d) break; heapIds[i] = heapIds[p]; heapDistances[i] = heapDistances[p]; i = p; }
      heapIds[i] = id; heapDistances[i] = d;
    };
    dist[from] = 0; push(from, 0);
    while (heapIds.length) {
      const id = heapIds[0], d = heapDistances[0], lastId = heapIds.pop(), lastD = heapDistances.pop();
      if (heapIds.length) {
        let i = 0;
        while (i * 2 + 1 < heapIds.length) {
          let c = i * 2 + 1;
          if (c + 1 < heapIds.length && heapDistances[c + 1] < heapDistances[c]) c++;
          if (lastD <= heapDistances[c]) break;
          heapIds[i] = heapIds[c]; heapDistances[i] = heapDistances[c]; i = c;
        }
        heapIds[i] = lastId; heapDistances[i] = lastD;
      }
      if (d !== dist[id]) continue;
      for (const [to, length] of edges[id]) {
        const next = d + length;
        if (next < dist[to]) { dist[to] = next; push(to, next); }
      }
    }
    rows.set(from, dist); return dist;
  }
  return Object.freeze({
    distance: (from, to) => all(accesses[from])[accesses[to]],
    valid(index, anchorCount) {
      // network's epsilon depends on the ORIGINAL request's anchor count.
      const a = anchors[index]?.access ?? anchors[index], r = roadMap.get(a.roadId);
      const p = r.points[a.segmentIndex], q = r.points[a.segmentIndex + 1];
      const epsilon = Number.EPSILON * (pointCount + anchorCount);
      const near = (a, b) => Math.abs(a - b) <= epsilon * Math.max(1, Math.abs(a), Math.abs(b));
      return near(a.x, p[0] + (q[0] - p[0]) * a.t) && near(a.z, p[1] + (q[1] - p[1]) * a.t);
    },
  });
});

// Inject the complete immutable G5a table. With two accesses this also supplies
// G5c's synchronous planRoute(from,to) port through a host closure.
export const planRoute = Object.freeze((table, input, destination, options = {}) => {
  const direct = destination !== undefined;
  const request = direct ? { start: input, stops: [{ id: 'destination', access: destination.access ?? destination }], order: ['destination'], ...options } : input;
  const stops = request?.stops;
  if (!Array.isArray(stops) || !stops.length || stops.length > 6 || stops.some(s => typeof s.id !== 'string' || !s.id) || new Set(stops.map(s => s.id)).size !== stops.length) return fail('invalid_assignment');
  let order = request.order ?? stops.map(s => s.id);
  if (!Array.isArray(order) || order.length !== stops.length || new Set(order).size !== stops.length || !order.every(id => stops.some(s => s.id === id))) return fail('order_not_permutation');
  const graph = network(table, [request.start, ...stops], request.vehicleKind);
  if (!graph) return fail('invalid_access');
  const ids = new Map(stops.map((s, i) => [s.id, graph.accesses[i + 1]])), legs = [];
  let from = graph.accesses[0];
  if (request.suggest) {
    const todo = [...order].sort(lex); order = [];
    while (todo.length) {
      const reachable = todo.map(id => ({ id, path: shortest(graph, from, ids.get(id)) })).filter(x => x.path).sort((a, b) => a.path.distanceM - b.path.distanceM || lex(a.id, b.id));
      if (!reachable.length) return fail('no_path');
      const chosen = reachable[0]; order.push(chosen.id); legs.push({ stopId: chosen.id, ...chosen.path }); from = ids.get(chosen.id); todo.splice(todo.indexOf(chosen.id), 1);
    }
  } else for (const id of order) {
    const path = shortest(graph, from, ids.get(id)); if (!path) return fail('no_path');
    legs.push({ stopId: id, ...path }); from = ids.get(id);
  }
  const points = [...legs[0].points], roadIds = [];
  for (let i = 0; i < legs.length; i++) { if (i) points.push(...legs[i].points.slice(1)); roadIds.push(...legs[i].roadIds); }
  return freezeData({ ok: true, order: [...order], points, roadIds: [...new Set(roadIds)], distanceM: legs.reduce((n, l) => n + l.distanceM, 0), legs });
});

// Evidence interpolation is shared by both consumers, always from observations
// bracketing the action; an unobserved final beat cannot certify a handover.
export const routeRules = Object.freeze({
  observationAt(events, task, atMs) {
    let a = task.initialObservation;
    for (const e of events) if (e.kind === 'tel') {
      const b = { atMs: e.atMs, ...e.payload };
      if (atMs < b.atMs) {
        const t = Math.max(0, (atMs - a.atMs) / (b.atMs - a.atMs)), speed = Math.hypot(b.x - a.x, b.z - a.z) / ((b.atMs - a.atMs) / 1000);
        return { x: a.x + t * (b.x - a.x), z: a.z + t * (b.z - a.z), speed: Math.max(speed, Math.abs(a.v), Math.abs(b.v)), h: a.h };
      }
      a = b;
    }
    return null;
  },
  failure: code => freezeData({ valid: false, quality: .8, flags: [code] }),
  distance: (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  permutation: (order, stops) => Array.isArray(order) && order.length === stops.length && new Set(order).size === stops.length && order.every(id => stops.some(s => s.id === id)),
});
