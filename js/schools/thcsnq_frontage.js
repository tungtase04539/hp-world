// THCSNQ1 — owner photos 20261114_133913/16/27: adjacent gates on Nguyễn Đức Cảnh.
// The supplied JPGs have no GPS IFD. This is an OSM/photo placement, NOT an EXIF survey:
// B uses the existing site's street-mouth midpoint; A is 15.5 m west (photo spacing).
// Keep the road and its sidewalk untouched. Gate centreline is .4 m behind the
// sidewalk back edge, so the .8 m piers meet that edge without occupying it.
import { ROADS_DT } from '../mapdata.js';
import { LM_POLY } from '../landmark_polys.js';
import { facadeLine } from '../xsection.js';
import { LM_FLAG } from '../lm/registry.js';

export const THCSNQ_STREET_ON = LM_FLAG !== 'off';

const road = ROADS_DT.find(r => r.id === 37859884);
const a = road.pts[1], b = road.pts[2];
const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
const tangent = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
const normal = [tangent[1], -tangent[0]];
const mouth = LM_POLY.thcsnq[11].map((v, i) => (v + LM_POLY.thcsnq[12][i]) / 2);
const signed = mouth.reduce((s, v, i) => s + (v - a[i]) * normal[i], 0);
const B = mouth.map((v, i) => v - normal[i] * (signed + facadeLine(road) + .4));
const A = B.map((v, i) => v - tangent[i] * 15.5);
export const THCSNQ_FRONTAGE = Object.freeze({
  roadId: road.id, roadName: road.name, edgeOffset: facadeLine(road), setback: .4,
  yaw: Math.atan2(normal[0], normal[1]), normal: Object.freeze(normal),
  A: Object.freeze(A), B: Object.freeze(B), source: 'OSM street mouth + owner photo spacing; GPS unavailable',
});
export function thcsnqPoint(x, z) {
  return A.map((v, i) => v - tangent[i] * x + normal[i] * z);
}

// Only the missing entrance/forecourt is added. The original rear campus stays.
// This authored override is consumed by the world claim BEFORE street buildings,
// and by the school builder/collisions; generated mapdata/landmark_polys stay intact.
export const THCSNQ_SITE = Object.freeze([
  thcsnqPoint(-21.1, .4), thcsnqPoint(6.1, .4), thcsnqPoint(6.1, -42),
  ...LM_POLY.thcsnq.slice(1, 11),
].map(p => Object.freeze(p)));

// THCSNQ1: retain the existing pruning of the two sidewalk trees. Clearing the
// erroneous forecourt building must not change their crown shape/lean/wind.
// This private vegetation view keeps its old facade reference for those two
// trunks only. The actual footprint grid, dead flags and collisions stay clear.
export function thcsnqTreeFitGrid(grid, data) {
  if (!grid || !data) return grid;
  let facade = -1;
  for (let b = 0; b < data.nB; b++) {
    const v = data.vStart[b];
    if (Math.abs(data.x[v] + 344.6) < .001 && Math.abs(data.z[v] - 247.6) < .001) { facade = b; break; }
  }
  if (facade < 0 || !data.dead[facade]) return grid;
  const trunks = [[-342.9807641809902, 239.4299897956243], [-338.71578470898277, 238.67425113202324]];
  return { ...grid, near(x, z, radius, visit) {
    grid.near(x, z, radius, visit);
    if (!trunks.some(p => Math.hypot(p[0] - x, p[1] - z) < .00001)) return;
    const i = facade * 4, bb = grid.bb;
    if (bb[i] <= x + radius && bb[i + 2] >= x - radius && bb[i + 1] <= z + radius && bb[i + 3] >= z - radius) visit(facade);
  } };
}
