// NETRa server authority, injected into MoveCheck. No I/O, timers or client wiring.
import { PLAY_RADIUS } from './constants.js';
import { landOk as baseLandOk, waterOk as baseWaterOk, segDist, MOVE } from './move.js';
import { isWater, WORLD_BOUNDS, BRIDGE_WAYS, ELEVATED_RI, ROADS_DT } from '../terrain.js';
import { roadHW, sidewalkW } from '../xsection.js';

export const REGION_IDS = Object.freeze(['ring', 'doson', 'dsea']);
// A3 selects the smallest measured tolerance; rerun the probe when terrain changes.
export const REGION_EDGE_TOL_M = 0;
const RING_RADIUS = 10050, SEA_RADIUS = 4800;
function freezeGeometry(value) {
  if (value && typeof value === 'object') {
    for (const item of Object.values(value)) freezeGeometry(item);
    Object.freeze(value);
  }
  return value;
}
// BEGIN GENERATED: node tools/net/netr_region_probe.mjs --emit
export const REGION_GEOMETRY = freezeGeometry({"projection":"tools/process_osm.mjs:16-18,79-81","bbox":[6052,10781,15414,24050],"cut":[4780,8792],"peninsulaCentroid":[9037,15410],"source":"hull","corridorHalfWidthM":1500,"mask":{"cellM":40,"gridOrigin":[6020,10760],"landThreshold":0.5,"dilationM":160,"simplifyM":64,"maxLandBufferM":281},"corridor":[{"outer":[[3272,8792],[3301,8498],[3387,8215],[3526,7954],[3713,7725],[3942,7538],[4203,7399],[4486,7313],[4780,7284],[5074,7313],[5357,7399],[5618,7538],[5847,7725],[6034,7954],[10291,14572],[10430,14833],[10516,15116],[10545,15410],[10516,15704],[10430,15987],[10291,16248],[10104,16477],[9875,16664],[9614,16803],[9331,16889],[9037,16918],[8743,16889],[8460,16803],[8199,16664],[7970,16477],[7783,16248],[3526,9630],[3387,9369],[3301,9086]],"holes":[]}],"land":[{"outer":[[6052,10781],[10100,10800],[10460,12440],[10580,12680],[10980,12960],[10940,13240],[11140,13400],[11100,13560],[10940,13640],[10980,13760],[11540,14400],[12060,14600],[12180,14800],[12420,14720],[12580,14880],[12580,15240],[12340,15480],[12300,15880],[11860,16640],[11700,16760],[11540,17240],[11740,17400],[11700,17640],[12060,17640],[12300,18000],[12260,18280],[12060,18400],[11980,18600],[12020,19040],[12300,19120],[12700,18960],[12860,19080],[12980,19440],[13180,19560],[13260,19800],[13500,20040],[13380,20600],[12780,20760],[12420,20640],[12140,20360],[12060,20040],[11740,19880],[11740,19480],[11580,19400],[11380,18960],[11020,18920],[10780,18760],[10700,18240],[10820,18040],[10620,17920],[10540,17680],[10500,17960],[10740,18680],[10700,18840],[10060,19400],[9420,19680],[8700,19680],[8180,19160],[7780,18960],[7540,18480],[7620,17680],[7460,17880],[6980,18120],[6780,18080],[6540,18480],[6300,18640],[6260,18960],[6052,19200]],"holes":[[[9140,16560],[9060,16680],[9300,16640]],[[8580,17400],[8460,17520],[8580,17560]],[[12500,19720],[12420,19840],[12540,19840]]]},{"outer":[[13580,20600],[13900,20760],[14100,20720],[14340,20920],[14260,21240],[13700,21560],[13300,21480],[13100,21120],[13180,20840]],"holes":[]}]});
// END GENERATED

export function parseRegions(csv = '') {
  if (typeof csv !== 'string') throw new TypeError('NET_REGIONS must be a comma-separated string');
  const ids = [...new Set(csv.split(',').map(id => id.trim()).filter(Boolean))].sort();
  for (const id of ids) if (!REGION_IDS.includes(id)) throw new TypeError(`NET_REGIONS unknown region: ${id}`);
  return ids;
}
function insidePolygon(x, z, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, az] = points[i], [bx, bz] = points[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}
function edgeDistance(x, z, points) {
  let distance = Infinity;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++)
    distance = Math.min(distance, segDist(x, z, ...points[j], ...points[i]));
  return distance;
}
function polygonDistance(x, z, polygon) {
  if (insidePolygon(x, z, polygon.outer)) {
    const hole = polygon.holes.find(p => insidePolygon(x, z, p));
    return hole ? edgeDistance(x, z, hole) : 0;
  }
  return edgeDistance(x, z, polygon.outer);
}
export function dosonLandDistance(x, z) {
  let distance = Infinity;
  for (const polygon of REGION_GEOMETRY.land) distance = Math.min(distance, polygonDistance(x, z, polygon));
  return distance;
}

// Separate lazy 128 m index, covering WORLD. The base ±2048 m index is untouched.
const BUCKET = 128;
const BW = Math.ceil((WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX) / BUCKET);
const BH = Math.ceil((WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ) / BUCKET);
let bridgeIndex = null;
function buildWideIndex() {
  const out = new Map();
  const add = (a, b, width) => {
    const x0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - width - WORLD_BOUNDS.minX) / BUCKET));
    const x1 = Math.min(BW - 1, Math.floor((Math.max(a[0], b[0]) + width - WORLD_BOUNDS.minX) / BUCKET));
    const z0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - width - WORLD_BOUNDS.minZ) / BUCKET));
    const z1 = Math.min(BH - 1, Math.floor((Math.max(a[1], b[1]) + width - WORLD_BOUNDS.minZ) / BUCKET));
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
      const key = cz * BW + cx;
      if (!out.has(key)) out.set(key, []);
      out.get(key).push(a[0], a[1], b[0], b[1], width);
    }
  };
  for (const bridge of BRIDGE_WAYS || []) {
    const width = (bridge.w || 10) / 2 + MOVE.BRIDGE_MARGIN_M;
    for (let i = 1; i < bridge.pts.length; i++) add(bridge.pts[i - 1], bridge.pts[i], width);
  }
  for (const ri of ELEVATED_RI) {
    const road = ROADS_DT[ri];
    if (!road) continue;
    const width = roadHW(road) + sidewalkW(road) + MOVE.BRIDGE_MARGIN_M;
    for (let i = 1; i < road.pts.length; i++) add(road.pts[i - 1], road.pts[i], width);
  }
  for (const [key, values] of out) out.set(key, Float64Array.from(values));
  return out;
}
export function onBridgeWide(x, z) {
  if (x < WORLD_BOUNDS.minX || x > WORLD_BOUNDS.maxX || z < WORLD_BOUNDS.minZ || z > WORLD_BOUNDS.maxZ) return false;
  if (!bridgeIndex) bridgeIndex = buildWideIndex();
  const cx = Math.floor((x - WORLD_BOUNDS.minX) / BUCKET), cz = Math.floor((z - WORLD_BOUNDS.minZ) / BUCKET);
  const segments = bridgeIndex.get(cz * BW + cx);
  if (!segments) return false;
  for (let i = 0; i < segments.length; i += 5)
    if (segDist(x, z, segments[i], segments[i + 1], segments[i + 2], segments[i + 3]) <= segments[i + 4]) return true;
  return false;
}
function nearSurface(x, z, tolerance, water) {
  for (const radius of [tolerance / 2, tolerance]) for (let i = 0; radius > 0 && i < 8; i++) {
    const angle = i * Math.PI / 4;
    if (isWater(x + radius * Math.cos(angle), z + radius * Math.sin(angle)) === water) return true;
  }
  return false;
}
export function regionLandOk(x, z, tolerance = REGION_EDGE_TOL_M) {
  return baseLandOk(x, z) || onBridgeWide(x, z) || nearSurface(x, z, tolerance, false);
}
export function regionWaterOk(x, z, tolerance = REGION_EDGE_TOL_M) {
  return baseWaterOk(x, z) || nearSurface(x, z, tolerance, true);
}
export function createPlayArea(ids = []) {
  if (!Array.isArray(ids)) throw new TypeError('NET_REGIONS ids must be an array');
  for (const id of ids) if (!REGION_IDS.includes(id)) throw new TypeError(`NET_REGIONS unknown region: ${String(id)}`);
  const owned = Object.freeze([...new Set(ids)].sort());
  if (!owned.length) return null;
  const ring = owned.includes('ring'), doson = owned.includes('doson'), sea = owned.includes('dsea');
  const outside = (x, z) => {
    const radius = ring ? RING_RADIUS : PLAY_RADIUS, r = Math.hypot(x, z);
    // A point computed on a circular boundary may differ by one floating-point ULP.
    let distance = r <= radius + 4 * Number.EPSILON * radius ? 0 : r - radius;
    if (doson && distance > 0) {
      for (const corridor of REGION_GEOMETRY.corridor) distance = Math.min(distance, polygonDistance(x, z, corridor));
      if (distance > 0) distance = Math.min(distance, dosonLandDistance(x, z));
    }
    return distance;
  };
  return Object.freeze({
    ids: owned, outside,
    boatOutside(x, z) {
      const distance = outside(x, z);
      // Geographic authority first; waterOk separately enforces water/docking, as in BASE.
      return sea && distance > 0 ? Math.min(distance, Math.max(0, dosonLandDistance(x, z) - SEA_RADIUS)) : distance;
    },
    landOk: regionLandOk, waterOk: regionWaterOk, onBridgeWide,
  });
}
