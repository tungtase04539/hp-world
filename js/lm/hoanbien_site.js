// Dry west-bank promenade. The lake and road owners remain mapdata/terrain/roadnet.
// This plan is shared by the preclaim, worker, cache and local builder.
import { WATER_MP, ROADS_DT, TREES } from '../mapdata.js';
import { roadHW, sidewalkW, SIDEWALK_TOP, ROAD_TOP } from '../xsection.js';

export const HOANBIEN_DIMENSIONS = Object.freeze({
  railHeight: 1.15, pierPitch: 2.8, pierWidth: .28, pierCap: .40,
  railWidth: .06, shoreSetback: .44, clearWalk: 1.5,
  poleHeight: 3.35, globeDiameter: .42, umbrellaWidth: 2.5, umbrellaHeight: .9,
  // The core foot query accepts a terrace only above ground + .30 m. Meet
  // the existing .25 m sidewalk with one .10 m step, rather than floating soles.
  pavingY: SIDEWALK_TOP + .10, paintRoadY: ROAD_TOP + .008, paintY: ROAD_TOP + .008 + .009,
});
export const containsHoanbien = (p, ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
};
const length = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const unit = (a, b) => { const d = length(a, b); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
const add = (p, n, d) => [p[0] + n[0] * d, p[1] + n[1] * d];
function nearestRoad(p, roads) {
  let best;
  for (const road of roads) for (let i = 1; i < road.pts.length; i++) {
    const a = road.pts[i - 1], b = road.pts[i], d = length(a, b);
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (d * d)));
    const point = lerp(a, b, t), distance = length(point, p);
    if (!best || distance < best.distance) best = { point, distance, tangent: unit(a, b), id: road.id, halfWidth: roadHW(road), sidewalk: sidewalkW(road) };
  }
  return best;
}

export function planHoanbien({ water = WATER_MP, roads = ROADS_DT, retainedTrees = TREES } = {}) {
  const lake = water.find(w => w.id === 'r18133682');
  if (!lake || lake.pts.length !== 112 || lake.holes?.[0]?.length !== 11) throw Error('Ho An Bien lake/island identity');
  const roadList = roads.filter(r => r.id === 1006038361 || r.id === 1006038362);
  if (roadList.length !== 2) throw Error('Ho An Bien west-bank road identity');
  const D = HOANBIEN_DIMENSIONS, source = lake.pts.slice(52, 61);
  // Offset each surveyed shoreline vertex toward the dry bank, with a bounded
  // miter. No bounding box, far bank, island or campus belongs to this site.
  const shore = source.map((p, i) => {
    const a = source[Math.max(0, i - 1)], b = source[Math.min(source.length - 1, i + 1)];
    const t = unit(a, b), n = [-t[1], t[0]];
    return add(p, n, D.shoreSetback / Math.max(.72, i === 0 || i === source.length - 1 ? 1 : Math.abs(n[0] * -unit(p, b)[1] + n[1] * unit(p, b)[0])));
  });
  const knots = [0];
  for (let i = 1; i < shore.length; i++) knots.push(knots[i - 1] + length(shore[i - 1], shore[i]));
  const totalLength = knots.at(-1), bayCount = Math.round(totalLength / D.pierPitch), pitch = totalLength / bayCount;
  function station(s) {
    s = Math.max(0, Math.min(totalLength, s));
    let i = knots.findIndex((k, j) => j > 0 && k >= s); if (i < 1) i = shore.length - 1;
    const p = lerp(shore[i - 1], shore[i], (s - knots[i - 1]) / (knots[i] - knots[i - 1]));
    const r = nearestRoad(p, roadList), toward = unit(r.point, p);
    const land = add(r.point, toward, r.halfWidth + r.sidewalk);
    return { s, shore: p, land, width: length(p, land), tangent: unit(shore[i - 1], shore[i]), dry: [-unit(shore[i - 1], shore[i])[1], unit(shore[i - 1], shore[i])[0]], road: r };
  }
  const crossings = Array.from({ length: Math.ceil(totalLength / 18) }, (_, i) => [i * 18, i * 18 + 1.8]).flat().filter(s => s > 0 && s < totalLength);
  // The north bend has a narrow planted island, with paving on BOTH sides
  // (photo 100). It is not an all-granite extension of the south lawn strip.
  const islandStations=[22,26,30,34,38,42,46];
  const stations = [...new Set([...Array.from({ length: bayCount + 1 }, (_, i) => i * pitch), ...knots, ...crossings,...islandStations])].sort((a, b) => a - b).map(station);
  const land = stations.map(p => p.land);
  // Remove consecutive repeats at road nodes; retaining zero-length edges makes
  // an otherwise simple site invalid to fabric polygon intersection tests.
  const compact = ring => ring.filter((p, i) => !i || length(p, ring[i - 1]) > .0001);
  const site = compact([...land, ...stations.map(p => p.shore).reverse()]);
  const piers = Array.from({ length: bayCount + 1 }, (_, i) => ({ id: 'pier_' + i, ...station(i * pitch) }));
  const bays = piers.slice(1).map((p, i) => ({ id: 'bay_' + i, s0: piers[i].s, s1: p.s,
    path: [piers[i], ...stations.filter(q => q.s > piers[i].s + .0001 && q.s < p.s - .0001), p].map(q => q.shore) }));
  const cells = stations.slice(1).map((b, i) => {
    const a = stations[i], mid = station((a.s + b.s) / 2), brick = mid.shore[1] >= 1080, crossing = brick && mid.s % 18 < 1.8;
    const at = (q, d) => lerp(q.shore, q.land, d / q.width);
    const walkA = at(a, Math.min(D.clearWalk, a.width)), walkB = at(b, Math.min(D.clearWalk, b.width));
    if(!brick&&mid.s>22&&mid.s<46) {
      const edge=q=>{
        const t=(q.s-22)/24,bulge=Math.sin(Math.PI*Math.max(0,Math.min(1,t)));
        const center=Math.min(q.width-2.1,3.3),half=.75*bulge;
        return [at(q,center-half),at(q,center+half)];
      };
      const [nearA,farA]=edge(a),[nearB,farB]=edge(b);
      return {id:'paving_'+i,ring:[a.shore,b.shore,b.land,a.land],walk:[a.shore,b.shore,nearB,nearA],
        outerWalk:[farA,farB,b.land,a.land],lawn:[nearA,nearB,farB,farA],brick:false,crossing:false,island:true,s0:a.s,s1:b.s};
    }
    return { id: 'paving_' + i, ring: [a.shore, b.shore, b.land, a.land],
      walk: brick && !crossing ? [a.shore, b.shore, walkB, walkA] : [a.shore, b.shore, b.land, a.land],
      lawn: brick && !crossing ? [walkA, walkB, b.land, a.land] : null, brick, crossing, s0: a.s, s1: b.s };
  });
  const knownTrees = retainedTrees.filter(([x, z]) => x > 1130 && x < 1350 && z > 900 && z < 1220);
  const plants = [];
  const plant = (kind, s, fromShore, options = {}) => {
    const q = station(s), p = lerp(q.shore, q.land, fromShore / q.width);
    // Retained OSM crowns stay clear. Live-world tree census is also an
    // acceptance check; TARGETS.site never removes or replaces a street tree.
    if (fromShore + 1.5 > q.width || q.road.distance - fromShore < q.road.halfWidth + q.road.sidewalk + .5 || knownTrees.some(t => length(t, p) < 5)) return;
    plants.push({ id: 'hoanbien_' + kind + '_' + plants.length, kind, point: p, ...options });
  };
  // View 108 looks back north along this granite strip. The former clumps
  // at s=18/156 were both outside its provisional fitted frustum.
  for (const s of [128, 135]) plant('oleander', s, 3.7, { height: 2.8, radius: .85 });
  for (const s of [170.5, 200, 243]) plant('umbrella', s, 2.8, { height: 2.65, radius: 1.25 });
  for (const s of [12, 227, 259]) plant('young', s, 4.5, { height: 5.1, radius: 1.05, stakes: 3 });
  for (const s of [146, 169, 232, 264]) plant('shrub', s, 3.2, { height: .65, radius: .52 });
  const lamps = [36, 86, 142, 199].map((s, i) => { const q = station(Math.min(s, totalLength));return { id: 'globe_' + i, point: add(q.land, unit(q.land, q.shore), .30), s }; });
  // Ground-plane back projection of the visible foreground foot in view 103.
  lamps[1].point=[1186.2272914088458,1006.0341211628004];
  lamps[1].s=72;
  const roadLamps = [12, 117, 225].map((s, i) => {
    const q = station(Math.min(s, totalLength));return { id: 'road_lamp_' + i, point: add(q.land, unit(q.land, q.shore), .25) };
  });
  // A pit is a real hole in the granite face, with separate soil and stone
  // border. Lawn trees already grow in the exposed planted strip.
  const treePits = [];
  for (const plant of plants.filter(p => p.kind === 'young')) {
    const ring = radius => [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z]) => [plant.point[0]+x*radius,plant.point[1]+z*radius]);
    const outer = ring(.48), cell = cells.find(c => !c.brick && outer.every(p => containsHoanbien(p,c.walk)));
    if (cell) treePits.push({ id:'pit_'+plant.id, cell:cell.id, outer, inner:ring(.38) });
  }
  const markRoad = roadList.find(r => r.id === 1006038361), a = markRoad.pts[2], b = markRoad.pts[3];
  const direction = unit(b, a), right = [-direction[1], direction[0]];
  const markings = [{ id: 'bicycle', kind: 'bicycle', point: add(lerp(a, b, .52), right, 1.35), direction, width: .85, length: 1.8 },
    { id: 'arrow', kind: 'arrow', point: add(lerp(a, b, .32), right, 1.35), direction, width: .8, length: 2.1 }];
  return { version: 1, lakeId: lake.id, shorelineIndices: [52,53,54,55,56,57,58,59,60], source, shore, site,
    length: totalLength, pitch, piers, bays, cells, plants, treePits, lamps, roadLamps, markings, retainedTrees: knownTrees,
    connections: [{ id: 'north', ring: cells[0].ring }, { id: 'south', ring: cells.at(-1).ring }],
    dimensions: D, stationSamples: stations, inventory: { legacyRails: [], legacyPaving: [], retainedTreePoints: knownTrees } };
}

export const HOANBIEN_SITE = planHoanbien().site;
