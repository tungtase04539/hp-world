// Offline, tag-whitelisted OSM input for the D9 corridor. Importing performs no I/O.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';

export const DOSON_AOI = Object.freeze({ minX: 3000, maxX: 15500, minZ: 7000, maxZ: 22500 });
export const DOSON_CUT = Object.freeze({ pos: Object.freeze([4780, 8792]), rCut: 10000, tile: 450 });
const LON0 = 106.68182, LAT0 = 20.85750;
const UX = 111320 * Math.cos(LAT0 * Math.PI / 180), UZ = 110574;
const classes = Object.freeze({ trunk: 'p', primary: 'p', trunk_link: 'p', primary_link: 'p', secondary: 's',
  secondary_link: 's', tertiary: 't', tertiary_link: 't', residential: 'r', unclassified: 'r', living_street: 'r', pedestrian: 'w', footway: 'w' });
const townClasses = Object.freeze({ ...classes, motorway: 'p', motorway_link: 'p', service: 'r', track: 'r', path: 'w' });
const sha = b => createHash('sha256').update(b).digest('hex');
export const canonicalJSON = value => JSON.stringify(value, (_key, v) => v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v) + '\n';
export const toXZ = (lon, lat) => {
  const x = (lon - LON0) * UX, z = -(lat - LAT0) * UZ;
  return [x === 0 ? 0 : x, z === 0 ? 0 : z];
};
const round1 = v => Math.round(v * 10) / 10;

function input(value, label) {
  if (!value) throw new Error('Missing OSM ' + label);
  const bytes = typeof value === 'string' ? fs.readFileSync(value) : Buffer.from(canonicalJSON(value));
  const data = typeof value === 'string' ? JSON.parse(bytes) : value;
  if (!Array.isArray(data.elements)) throw new Error('OSM ' + label + ' requires elements');
  return { data, nodes: new Map(data.elements.filter(e => e.type === 'node').map(e => [e.id, e])), source: { path: 'osm/' + (typeof value === 'string' ? path.basename(value) : label + '.json'),
    sha256: sha(bytes), timestamp_osm_base: data.osm3s?.timestamp_osm_base ?? null } };
}
function geometry(way, source) {
  if (way.geometry?.length) return way.geometry;
  if (!way.nodes?.length) return [];
  return way.nodes.map(id => {
    const node = source.nodes.get(id);
    if (!node) throw new Error('Missing OSM node ' + id + ' in way ' + way.id);
    return node;
  });
}

// Clip each segment to the AOI and subtract the 9.9 km disk, including a segment
// whose endpoints are both outside the disk. Never join disconnected fragments.
function pieces(a, b) {
  const d = [b[0] - a[0], b[1] - a[1]], A = DOSON_AOI;
  let lo = 0, hi = 1;
  for (const [p, q] of [[-d[0], a[0] - A.minX], [d[0], A.maxX - a[0]], [-d[1], a[1] - A.minZ], [d[1], A.maxZ - a[1]]]) {
    if (!p) { if (q < 0) return []; }
    else if (p < 0) lo = Math.max(lo, q / p);
    else hi = Math.min(hi, q / p);
  }
  if (lo >= hi) return [];
  const aa = d[0] ** 2 + d[1] ** 2;
  if (!aa) return [];
  const bb = 2 * (a[0] * d[0] + a[1] * d[1]), cc = a[0] ** 2 + a[1] ** 2 - 9900.08 ** 2;
  const disc = bb * bb - 4 * aa * cc, ranges = [];
  if (disc > 0) {
    const t0 = (-bb - Math.sqrt(disc)) / (2 * aa), t1 = (-bb + Math.sqrt(disc)) / (2 * aa);
    if (lo < Math.min(hi, t0)) ranges.push([lo, Math.min(hi, t0)]);
    if (Math.max(lo, t1) < hi) ranges.push([Math.max(lo, t1), hi]);
  } else if (Math.hypot(a[0] + lo * d[0], a[1] + lo * d[1]) >= 9900) ranges.push([lo, hi]);
  return ranges.map(range => range.map(t => [round1(a[0] + t * d[0]), round1(a[1] + t * d[1])]));
}
function clipped(geometry) {
  const pts = geometry.map(p => toXZ(p.lon, p.lat));
  if (pts.some(p => p.some(v => !Number.isFinite(v)))) throw new Error('Non-finite OSM coordinates');
  const fragments = [];
  for (let i = 1; i < pts.length; i++) for (const [a, b] of pieces(pts[i - 1], pts[i])) {
    if (a[0] === b[0] && a[1] === b[1]) continue;
    const last = fragments.at(-1), end = last?.at(-1);
    if (end && end[0] === a[0] && end[1] === a[1]) last.push(b);
    else fragments.push([a, b]);
  }
  return fragments;
}

export function extractDoson({ roads, coast, hw = null }) {
  const roadInput = input(roads, 'roads'), coastInput = input(coast, 'coast');
  const roadInputs = hw == null ? [roadInput] : [roadInput, input(hw, 'hw')];
  const extracted = [], shoreline = [], seen = new Set();
  for (const source of roadInputs) for (const way of source.data.elements) {
    const tags = way.tags ?? {}, c = (source === roadInput ? classes : townClasses)[tags.highway];
    if (way.type !== 'way' || !c || seen.has(way.id)) continue;
    const points = geometry(way, source);
    if (points.length < 2) continue;
    seen.add(way.id);
    const lanes = /^\d+$/.test(tags.lanes ?? '') ? Number(tags.lanes) : null;
    const oneway = tags.oneway === '-1' ? -1 : ['yes', '1', 'true'].includes(tags.oneway) ? 1 : 0;
    const bridge = Boolean(tags.bridge && !['no', '0', 'false'].includes(tags.bridge));
    const layer = /^-?\d+$/.test(tags.layer ?? '') ? Number(tags.layer) : 0;
    for (const pts of clipped(points)) extracted.push({ id: way.id, c, lanes, oneway, bridge, layer, pts });
  }
  for (const way of coastInput.data.elements) if (way.type === 'way' && way.tags?.natural === 'coastline') {
    for (const pts of clipped(geometry(way, coastInput))) shoreline.push({ id: way.id, pts });
  }
  const sorted = (a, b) => a.id - b.id || a.pts[0][0] - b.pts[0][0] || a.pts[0][1] - b.pts[0][1];
  return { schema: 'hp.doson.osm/1', sources: [...roadInputs, coastInput].map(i => i.source).sort((a, b) => a.path.localeCompare(b.path)),
    roads: extracted.sort(sorted), coast: shoreline.sort(sorted) };
}

// The M1a raw extracts are not shipped. Supplement their normalized package
// without reprojecting its rounded coordinates or replacing its source hashes.
function extraction(args) {
  if (!args.base) return extractDoson(args);
  if (!args.hw || args.roads || args.coast) throw new Error('--base requires --hw and excludes --roads/--coast');
  const base = readDosonOsm(args.base);
  const added = extractDoson({ roads: { elements: [] }, coast: { elements: [] }, hw: args.hw });
  const source = added.sources.find(row => row.path === 'osm/' + path.basename(args.hw));
  const oldSource = base.sources.find(row => row.path === source.path);
  if (oldSource && oldSource.sha256 !== source.sha256) throw new Error('Conflicting OSM source ' + source.path);
  const seen = new Set(base.roads.map(row => row.id));
  return { ...base,
    roads: [...base.roads, ...added.roads.filter(row => !seen.has(row.id))].sort((a, b) => a.id - b.id || a.pts[0][0] - b.pts[0][0] || a.pts[0][1] - b.pts[0][1]),
    sources: [...base.sources.filter(row => row.path !== source.path), source].sort((a, b) => a.path.localeCompare(b.path)) };
}

export function readDosonOsm(file) {
  const bytes = fs.readFileSync(file), raw = bytes[0] === 31 && bytes[1] === 139 ? gunzipSync(bytes) : bytes;
  const value = JSON.parse(raw);
  if (value.schema !== 'hp.doson.osm/1' || !Array.isArray(value.roads) || !Array.isArray(value.coast) || !Array.isArray(value.sources)) throw new Error('Invalid Đồ Sơn OSM schema');
  if (Object.keys(value).some(k => !['schema', 'sources', 'roads', 'coast'].includes(k))) throw new Error('Unexpected OSM field');
  for (const source of value.sources) if (!source.path || !/^[a-f0-9]{64}$/.test(source.sha256)) throw new Error('Invalid OSM source hash');
  for (const row of [...value.roads, ...value.coast]) {
    if (!Number.isSafeInteger(row.id) || !Array.isArray(row.pts) || row.pts.length < 2 || row.pts.some(p => !Array.isArray(p) || p.length !== 2 || p.some(v => !Number.isFinite(v)))) throw new Error('Invalid Đồ Sơn OSM way');
    const allowed = row.c ? ['id', 'c', 'lanes', 'oneway', 'bridge', 'layer', 'pts'] : ['id', 'pts'];
    if (Object.keys(row).some(k => !allowed.includes(k))) throw new Error('Unexpected OSM tag');
  }
  for (const row of value.roads) if (!Object.values(classes).includes(row.c) || ![-1, 0, 1].includes(row.oneway) || typeof row.bridge !== 'boolean'
    || !Number.isInteger(row.layer) || !(row.lanes === null || Number.isSafeInteger(row.lanes) && row.lanes > 0)) throw new Error('Invalid OSM road tags');
  return value;
}

function main(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!['--base', '--roads', '--coast', '--hw', '--out', '--check'].includes(argv[i]) || !argv[i + 1]) throw new Error('Usage: --roads <json> --coast <json> [--hw <json>] | --base <json.gz> --hw <json>; --out <json.gz> | --check <json.gz>');
    args[argv[i].slice(2)] = argv[i + 1];
  }
  if (args.check) {
    const value = args.base || args.roads || args.coast ? extraction(args) : readDosonOsm(args.check);
    const rebuilt = gzipSync(Buffer.from(canonicalJSON(value)), { level: 9, mtime: 0 });
    if (!rebuilt.equals(fs.readFileSync(args.check))) throw new Error('Đồ Sơn OSM byte comparison failed');
    const source = JSON.parse(fs.readFileSync(path.join(path.dirname(args.check), 'SOURCE.json')));
    if (source.output.sha256 !== sha(rebuilt)) throw new Error('Đồ Sơn OSM SOURCE hash mismatch');
    console.log('DOSON_OSM_CHECK OK ' + sha(rebuilt));
    return;
  }
  if (!args.out) throw new Error('Missing --out');
  const data = extraction(args), packed = gzipSync(Buffer.from(canonicalJSON(data)), { level: 9, mtime: 0 });
  if (packed.length > 1024 * 1024) throw new Error('Đồ Sơn OSM exceeds 1 MiB');
  fs.mkdirSync(path.dirname(args.out), { recursive: true });
  fs.writeFileSync(args.out, packed);
  const sourceFile = path.join(path.dirname(args.base ?? args.roads), 'SOURCE.json');
  const sourceBytes = fs.existsSync(sourceFile) ? fs.readFileSync(sourceFile) : null;
  const attached = sourceBytes ? JSON.parse(sourceBytes) : { copyright: 'Copyright OpenStreetMap contributors.', license: 'ODbL 1.0', attribution: 'https://www.openstreetmap.org/copyright' };
  const inputs = data.sources.map(s => ({ ...(attached.inputs?.find(i => i.path === s.path) ?? {}), ...s }));
  fs.writeFileSync(path.join(path.dirname(args.out), 'SOURCE.json'), canonicalJSON({ ...attached, inputs,
    attachedSourceSha256: args.base ? attached.attachedSourceSha256 : sourceBytes ? sha(sourceBytes) : null,
    ...(args.base ? { baseSourceSha256: sourceBytes ? sha(sourceBytes) : null } : {}),
    output: { path: path.basename(args.out), sha256: sha(packed), bytes: packed.length } }));
  console.log('DOSON_OSM ' + canonicalJSON({ roads: data.roads.length, coast: data.coast.length, bytes: packed.length, sha256: sha(packed) }).trim());
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
