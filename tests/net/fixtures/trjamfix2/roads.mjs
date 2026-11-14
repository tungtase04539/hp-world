export const topology = (joins, extra = {}) => ({ joins, layer: 0, bridge: false, tunnel: false, ...extra });
export const road = (id, pts, extra = {}) => ({ id, c: 'r', pts, name: 'fixture corridor',
  traffic: { oneway: 0, explicit: false, roundabout: false }, topology: topology([10, 11]), ...extra });
export function duplicateRoads({ x = 0, z = 0, reverse = false } = {}) {
  const move = pts => (reverse ? [...pts].reverse() : pts).map(([a, b]) => [a + x, b + z]);
  return [road(100, move([[0, 0], [50, 0], [100, 0]])), road(200, move([[0, 0], [50, 2], [100, 0]])),
    road(300, move([[50, 2], [50, 40]]), { name: 'fixture branch', topology: topology([12]) })];
}
export function quantizationRoads({ x = 0, z = 0, reverse = false } = {}) {
  const move = pts => (reverse ? [...pts].reverse() : pts).map(([a, b]) => [a + x, b + z]);
  return [road(400, move([[-100, 0], [1.2, 0], [100, 0]])), road(500, move([[0, 1.2], [0, 60]]))];
}
export const signature = g => JSON.stringify({ nodes: g.nodes, edges: g.edges.map(e => ({ ...e,
  xs: [...e.xs], zs: [...e.zs], cum: [...e.cum], ys: e.ys && [...e.ys] })) });
