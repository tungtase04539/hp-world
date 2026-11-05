// G5 transport data. Inputs are licensed project D5/D7 design data and the
// existing OSM-derived map (ODbL). No external roads or reference artwork ship.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { ROADS_DT, LM } from '../../js/mapdata.js';
import { SPEED } from '../../js/shared/constants.js';

const sourceRoot = fileURLToPath(new URL('../../', import.meta.url));
const jobIds = ['xe_om', 'giao_hang', 'taxi', 'xe_tai'];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const readJSON = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const key = p => p.join(',');
const requireThat = (ok, message) => { if (!ok) throw Error(message); };

function projection(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  const x = a[0] + t * dx, z = a[1] + t * dz;
  return { t, x, z, distanceM: Math.hypot(p[0] - x, p[1] - z) };
}

// Pinned endpoints/junctions divide RDP into independent intervals. Choosing the
// first furthest source index makes equal-distance ties platform-independent.
function simplify(points, shared, tolerance) {
  const kept = new Set([0, points.length - 1]);
  for (let i = 0; i < points.length; i++) if (shared.get(key(points[i])) > 1) kept.add(i);
  const pins = [...kept].sort((a, b) => a - b), stack = [];
  for (let i = 1; i < pins.length; i++) stack.push([pins[i - 1], pins[i]]);
  while (stack.length) {
    const [start, end] = stack.pop();
    let at = -1, maximum = tolerance;
    for (let i = start + 1; i < end; i++) {
      const distance = projection(points[i], points[start], points[end]).distanceM;
      if (distance > maximum) { at = i; maximum = distance; }
    }
    if (at !== -1) { kept.add(at); stack.push([start, at], [at, end]); }
  }
  return [...kept].sort((a, b) => a - b).map(i => [...points[i]]);
}

// Iterative Kosaraju avoids recursion depth limits on larger map snapshots.
function components(segments) {
  const forward = new Map(), reverse = new Map();
  const vertex = id => { if (!forward.has(id)) { forward.set(id, []); reverse.set(id, []); } };
  const edge = (a, b) => { forward.get(a).push(b); reverse.get(b).push(a); };
  for (const r of segments) {
    const nodes = r.points.map(key); nodes.forEach(vertex);
    for (let i = 1; i < nodes.length; i++) {
      if (r.oneway !== -1) edge(nodes[i - 1], nodes[i]);
      if (r.oneway !== 1) edge(nodes[i], nodes[i - 1]);
    }
  }
  const visited = new Set(), order = [];
  for (const start of forward.keys()) {
    if (visited.has(start)) continue;
    const stack = [[start, 0]]; visited.add(start);
    while (stack.length) {
      const frame = stack.at(-1), neighbours = forward.get(frame[0]);
      if (frame[1] === neighbours.length) { order.push(frame[0]); stack.pop(); continue; }
      const next = neighbours[frame[1]++];
      if (!visited.has(next)) { visited.add(next); stack.push([next, 0]); }
    }
  }
  const groups = []; visited.clear();
  for (const start of order.reverse()) {
    if (visited.has(start)) continue;
    const group = [], stack = [start]; visited.add(start);
    while (stack.length) {
      const node = stack.pop(); group.push(node);
      for (const next of reverse.get(node)) if (!visited.has(next)) { visited.add(next); stack.push(next); }
    }
    groups.push(group.sort(compare));
  }
  groups.sort((a, b) => b.length - a.length || compare(a[0], b[0]));
  return groups;
}

export function simplifyRoads(source, toleranceM = 1) {
  requireThat(Number.isFinite(toleranceM) && toleranceM >= 0, 'invalid road tolerance');
  const shared = new Map();
  for (const r of source) for (const p of r.pts) shared.set(key(p), (shared.get(key(p)) || 0) + 1);
  const segments = source.map(r => {
    requireThat(r.pts.length >= 2 && [-1, 0, 1].includes(r.traffic?.oneway ?? 0), `invalid road ${r.id}`);
    return { id: r.id, roadClass: r.c, name: r.name || '', oneway: r.traffic?.oneway ?? 0,
      points: simplify(r.pts, shared, toleranceM) };
  });
  const full = components(segments), membership = new Map();
  full.forEach((group, i) => group.forEach(p => membership.set(p, `c${i}`)));
  // A whole polyline may leave an SCC. Excluding that row can split the SCC
  // again, so recompute until selected roads are sufficient on their own.
  let selected = segments, selectedNodes = new Set();
  while (selected.length) {
    selectedNodes = new Set(components(selected)[0]);
    const next = selected.filter(r => r.points.every(p => selectedNodes.has(key(p))));
    if (next.length === selected.length) break;
    selected = next;
  }
  if (!selected.length) selectedNodes.clear();
  for (const p of selectedNodes) membership.set(p, 'main');
  const selectedIds = new Set(selected.map(r => r.id));
  return { source: 'js/mapdata.js:ROADS_DT', license: 'ODbL-1.0; OpenStreetMap contributors',
    toleranceM, selectionComponent: 'main', segments: segments.map(r => ({ ...r,
      componentIds: r.points.map(p => membership.get(key(p))), selectable: selectedIds.has(r.id) })) };
}

function zoneAt(x, z, zones) {
  const choices = zones.map(zone => ({ id: zone.lotZone,
    d: Math.min(...zone.seeds.map(([sx, sz]) => (x - sx) ** 2 + (z - sz) ** 2)) }));
  choices.sort((a, b) => a.d - b.d || compare(a.id, b.id));
  return choices[0].id;
}

function accessFor(x, z, osmWay, roads) {
  const r = roads.segments.find(r => r.id === osmWay);
  requireThat(r, `unknown anchor road ${osmWay}`);
  let best;
  for (let i = 1; i < r.points.length; i++) {
    const p = projection([x, z], r.points[i - 1], r.points[i]);
    if (!best || p.distanceM < best.distanceM) best = { roadId: r.id, segmentIndex: i - 1, ...p,
      componentId: r.componentIds[i - 1] === r.componentIds[i] ? r.componentIds[i] : null };
  }
  return { access: best, roadSelectable: r.selectable };
}

function anchorsFrom(input, roads, maxAccessM) {
  const zones = readJSON(path.join(input, 'd7/data/zones.json')).zones;
  const decorate = (row, source, point = row) => {
    requireThat(zoneAt(point.x, point.z, zones) === row.zone, `zone mismatch ${row.id}`);
    const { access, roadSelectable } = accessFor(point.x, point.z, row.osmWay, roads);
    return { ...row, x: point.x, z: point.z, source, access,
      selectable: roadSelectable && access.distanceM <= maxAccessM };
  };
  const stops = readJSON(path.join(input, 'd7/data/transit.json')).stops.map(s =>
    decorate(s, { path: 'd7/data/transit.json', id: s.id }));
  requireThat(stops.length === 23 && !stops.some(s => s.slug === 'viet_tiep'), 'expected patched 23 D7 stops');
  const sourceFronts = readJSON(path.join(input, 'd7/data/fronts.json')).fronts;
  requireThat(sourceFronts.length === 120, 'expected 120 D7 fronts');
  const numbered = new Map(), counts = new Map();
  for (const f of [...sourceFronts].sort((a, b) => compare(a.street, b.street) || compare(a.id, b.id))) {
    const n = (counts.get(f.street) || 0) + 1; counts.set(f.street, n); numbered.set(f.id, n);
  }
  const fronts = sourceFronts.map(f => ({ ...decorate(f, { path: 'd7/data/fronts.json', id: f.id }, f.door),
    address: { number: numbered.get(f.id), fictional: true,
      label: { vi: `${numbered.get(f.id)} ${f.street}`, en: `${numbered.get(f.id)} ${f.street}` } } }));
  const places = readJSON(path.join(sourceRoot, 'content/v2/places.json'));
  const pickups = [['cho_sat', 'market', 'cho_sat_hall'], ['ga_hai_phong', 'station'],
    ['nha_hat_lon', 'opera'], ['cang_hoang_dieu', 'port']].map(([slug, landmark, placeId]) => {
    const s = stops.find(s => s.slug === slug);
    requireThat(s && LM[landmark] && (!placeId || places.special.some(p => p.id === placeId)), `unknown pickup ${slug}`);
    return decorate({ id: `pickup.${slug}`, name: s.name, zone: s.zone, osmWay: s.osmWay, yaw: s.halt.yaw },
      { path: 'd7/data/transit.json', id: s.id, stopId: s.id, landmark,
        landmarkPosition: [...LM[landmark]], ...(placeId ? { placeId } : {}) }, s.halt);
  });
  const ids = [...stops, ...fronts, ...pickups].map(a => a.id);
  requireThat(new Set(ids).size === 147, 'duplicate anchor IDs');
  return { zones, stops, fronts, pickups };
}

const bilingual = (vi, en) => ({ vi, en });
const copy = {
  xe_om: { name: bilingual('Xe ôm', 'Motorbike taxi'),
    steps: ['Accept ride', 'Reach pickup', 'Give helmet', 'Give rain poncho', 'Drive to destination', 'Drop off passenger'],
    gauges: [['Độ êm', 'Comfort'], ['Tình huống', 'Road events'], ['Còn lại', 'Remaining'], ['Ổ gà', 'Potholes']],
    ranks: ['Rental motorbike.', 'Own vehicle; returning customers.', 'Convoy of up to three vehicles.', 'Fleet management.'],
    primary: ['Đưa mũ', 'Give helmet'], secondary: ['Đường đi', 'Route'] },
  giao_hang: { name: bilingual('Giao hàng', 'Delivery'),
    steps: ['Accept 3–6 orders', 'Plan the route', 'Load bulky parcels', 'Drive', 'Find the house number', 'Deliver'],
    gauges: [['Kiện hàng', 'Parcels'], ['Giờ giao', 'Time windows'], ['Lộ trình', 'Route']],
    ranks: ['Walk or cycle to three nearby stops.', 'Motorbike; four to five stops.', 'Combined orders and bulky loads; five to six stops.', 'Delivery fleet.'],
    primary: ['Giao hàng', 'Deliver'], secondary: ['Lộ trình', 'Route'] },
  taxi: { name: bilingual('Taxi', 'Taxi'),
    steps: ['Pick up passenger', 'Ask the preference', 'Start the meter', 'Drive safely', 'Arrive and stop the meter'],
    gauges: [['Đồng hồ', 'Meter'], ['Ý khách', 'Preference'], ['Tâm trạng', 'Mood'], ['Vi phạm', 'Violations']],
    ranks: ['Rent a car for the shift.', 'Own car.', 'Pre-booked pickup within one real minute.', 'Taxi fleet.'],
    primary: ['Đồng hồ', 'Meter'], secondary: ['Góc nhìn', 'View'] },
  xe_tai: { name: bilingual('Xe tải', 'Truck'),
    steps: ['Check the gate slip', 'Collect under the crane', 'Drive with the load', 'Reverse into the bay', 'Confirm'],
    gauges: [['Phiếu cổng', 'Gate slip'], ['Đường lùi', 'Reverse path'], ['Góc móc', 'Articulation'], ['Khoảng cách', 'Distance'], ['Độ nghiêng', 'Load tilt']],
    ranks: ['Three-wheel market truck; tie the load; no trailer.', 'Small truck; reverse into a loading dock.', 'Tractor and trailer; gate slip, crane and bay.', 'Truck fleet.'],
    primary: ['Đóng dấu', 'Stamp'], secondary: ['Camera lùi', 'Rear view'] },
};

function detailsFrom(input, design) {
  const props = readJSON(path.join(input, 'd5/data/job_props.json')).props;
  const rankNames = new Map(readJSON(path.join(sourceRoot, 'content/v2/ranks.json')).rows.map(r => [r.id, r.name]));
  const propEnglish = {
    passenger_n1_seated: 'Rear-seat passenger', helmet_spare: 'Passenger helmet', rain_poncho_spare: 'Passenger rain poncho',
    pothole_decals: 'Potholes', delivery_box: 'Delivery box', parcel_s: 'Small parcel', parcel_m: 'Medium parcel',
    parcel_l: 'Bulky parcel', thermal_bag: 'Insulated bag', heavy_sack: 'Heavy sack', envelope: 'Envelope',
    flower_wrap: 'Paper-wrapped flowers', house_number_plate: 'House number plate', taxi_meter: 'Fare meter',
    luggage_s: 'Small suitcase', delivery_slip: 'Delivery slip', bay_markings: 'Parking bay markings',
    wheel_stops: 'Wheel stops', crane_lane_marks: 'Crane pickup bay',
  };
  const beatEnglish = { 'Êm ru': 'Smooth ride', 'Khá': 'Good', 'Đúng hẹn': 'On time', 'Trễ hẹn': 'Late',
    'Đúng ý khách': 'Just as requested', 'Vào ô chuẩn': 'Perfectly parked', 'Lệch ô': 'Outside the bay' };
  const budgets = readJSON(path.join(input, 'd5/data/budgets.json')).jobs;
  const cues = readJSON(path.join(input, 'd5/data/sound_cues.json')).cues;
  const vehicleRanks = {
    xe_om: [['motorbike'], ['motorbike'], ['motorbike'], []],
    giao_hang: [['walk', 'bike'], ['motorbike'], ['motorbike'], []],
    taxi: [['car'], ['car'], ['car'], []],
    xe_tai: [['ba_gac'], ['small_truck'], ['container_tractor'], []],
  };
  const tolerances = {
    xe_om: { hardBrakeMps2: 4.5, cornerLeanDeg: 28, potholeSpeedKmh: 15, pickupRadiusM: 3, potholesPer100m: [0, 3], convoyGapM: [6, 20], maxConvoyVehicles: 3 },
    giao_hang: { comfortJob: 'xe_om', parcelKinds: ['fragile', 'hot', 'heavy'], relayRadiusM: 3, stopCount: [3, 6] },
    taxi: { comfortJob: 'xe_om', wants: ['fast', 'smooth'], perfectViolations: 0, goodViolations: 1, bookingToleranceS: 60 },
    xe_tai: { slipFields: ['container', 'seal', 'plate', 'size', 'bay'], slipMismatches: [0, 2], goodCorrections: 1,
      parkPerfectM: .25, parkPerfectDeg: 3, parkGoodM: .6, parkGoodDeg: 8, craneStopM: 1 },
  };
  return Object.fromEntries(jobIds.map(id => {
    const source = design.jobs.find(j => j.id === id), words = copy[id];
    requireThat(source && source.consumer === 'G5', `missing D5 job ${id}`);
    const layoutBytes = fs.readFileSync(path.join(input, `d5/assets/layouts/${id}.svg`));
    const svg = layoutBytes.toString('utf8'), viewBox = /viewBox="([^"]+)"/.exec(svg)?.[1].split(/\s+/).map(Number);
    requireThat(viewBox?.length === 4 && viewBox.every(Number.isFinite), `invalid layout ${id}`);
    const ranks = Object.fromEntries(Object.entries(source.ranks).map(([rank, vi], i) => [rank, {
      name: rankNames.get(rank), description: bilingual(vi, words.ranks[i]), vehicleKinds: vehicleRanks[id][i],
      ...(id === 'giao_hang' && i < 3 ? { stopCount: [[3, 3], [4, 5], [5, 6]][i] } : {}),
      ...(i === 0 && ['xe_om', 'taxi'].includes(id) ? { rental: true } : {}),
    }]));
    const pc = [{ key: id === 'xe_tai' ? 'Enter' : 'E', actionId: 'primary', label: bilingual(...words.primary) },
      { key: id === 'giao_hang' ? 'M' : id === 'xe_om' ? 'Tab' : 'C', actionId: 'secondary', label: bilingual(...words.secondary) }];
    if (id === 'xe_tai') pc.push({ key: 'F', actionId: 'primary', label: bilingual('Móc / buộc hàng', 'Hitch / tie load') });
    if (id === 'giao_hang') pc.push({ key: 'Tab', actionId: 'camera', label: bilingual('Góc nhìn', 'View') });
    const sounds = source.sfx.map(sound => {
      const cue = cues.find(s => s.id === sound); requireThat(cue, `unknown sound ${sound}`); return cue;
    });
    return [id, { id, name: words.name, icon: source.icon, outfit: source.outfit,
      orientation: source.orientation, camera: source.camera,
      steps: source.loop.map((s, i) => ({ id: s.id, label: bilingual(s.vi, words.steps[i]), note: s.what })),
      gauges: source.gauges.map((g, i) => ({ ...g, label: bilingual(...words.gauges[i]) })),
      beats: source.beats.map(b => ({ ...b, ...(b.words ? { words: Object.fromEntries(Object.entries(b.words).map(([grade, vi]) => {
        requireThat(beatEnglish[vi], `missing beat translation ${vi}`); return [grade, bilingual(vi, beatEnglish[vi])];
      })) } : {}) })), tolerances: tolerances[id], ranks,
      controls: { pc, touch: { ...source.controls.touch, labels: { C1: bilingual(...words.primary), C2: bilingual(...words.secondary) } } },
      props: Object.fromEntries(source.props.map(p => {
        requireThat(props[p] && (!props[p].vi || propEnglish[p]), `unknown prop or translation ${p}`);
        return [p, { ...props[p], ...(props[p].vi ? { en: propEnglish[p] } : {}) }];
      })),
      budget: budgets[id], sounds, layout: { source: `d5/assets/layouts/${id}.svg`, sha256: sha256(layoutBytes),
        viewBox, elementCount: (svg.match(/<[A-Za-z][\w:-]*(?=[\s/>])/g) || []).length },
      ...(source.routeSheet ? { routeSheet: source.routeSheet } : {}),
      source: { path: 'd5/data/minigames.json', id } }];
  }));
}

function defaultsFrom(input, design) {
  const defaults = readJSON(path.join(input, 'defaults.json'));
  const vehicles = readJSON(path.join(input, 'd7/data/vehicles.json')).vehicles;
  defaults.vehicles = Object.fromEntries(['ba_gac', 'small_truck', 'container_tractor'].map(kind => {
    const handling = vehicles[kind].handling, wireKind = kind === 'ba_gac' ? 'motorbike' : 'car';
    return [kind, { ...handling, wireKind, vmax: Math.min(handling.maxSpeedMs, wireKind === 'motorbike' ? SPEED.moto : SPEED.car) }];
  }));
  defaults.telemetry = { minIntervalMs: 1000 / 3, minReactionMs: 250, reactionToleranceMs: 1,
    minBeatReactionMs: 120, maxEvents: 2000, maxEventBytes: 256, maxRequestBytes: 256 * 1024, finishRadiusM: 30,
    speedToleranceMps: 4, headingToleranceDeg: 50, stationaryDistanceM: .05, stationaryHeadingToleranceDeg: 3,
    wrongWayRoadRadiusM: 20, parkSpeedMps: .2, gravityMps2: 9.81,
    replayPositionToleranceM: .5, replayHeadingToleranceDeg: 3, replayArticulationToleranceDeg: 3 };
  defaults.data = { simplifyM: 1, roadsMaxBytes: 400 * 1024, maxAccessM: 40 };
  defaults.frame = {
    cameras: Object.fromEntries(['cam.chase_vehicle', 'cam.reverse_high', 'cam.door', 'cam.cockpit'].map(id => [id, design.frame.cameras[id]])),
    hudReference: design.frame.hud, touchReference: design.frame.layouts['T-DRIVE'],
    blendMs: 350, fitMargin: 1.08, occluderOpacity: .25, reverseRadiusM: 30, keycapShifts: 3,
    minInsetPx: 12, pcInsetPx: 24, gapPx: 8, driveGapPx: 12, primaryPx: 56, secondaryPx: 44,
    layout: { pcJobW: 280, phoneJobW: 240, pcTimerW: 132, phoneTimerW: 112, pcRowH: 40, phoneRowH: 36,
      stepW: 200, leaveW: 104, qualityW: 132, pcQualityH: 176, phoneQualityH: 44,
      pcGaugeW: 176, pcGaugeH: 180, landGaugeW: 170, landGaugeH: 66, portGaugeH: 72,
      hintW: 300, hintH: 40, keycapsW: 440, keycapsH: 28, pcHintBottom: 92, pcKeysBottom: 44, landHintBottom: 78 },
  };
  return defaults;
}

function inventory(defaults) {
  const rows = [];
  const add = (value, at, source, status) => rows.push({ path: `$.defaults.${at}`, value, source, status });
  for (const [name, value] of Object.entries(defaults)) {
    if (name === 'status') continue;
    if (name === 'telemetry') {
      const fixed = new Set(['minIntervalMs', 'minReactionMs', 'reactionToleranceMs', 'minBeatReactionMs', 'maxEvents', 'maxEventBytes', 'maxRequestBytes', 'finishRadiusM']);
      for (const [k, v] of Object.entries(value)) add(v, `telemetry.${k}`, fixed.has(k) ? 'COMMON.md / G5_TRANSPORT event contract' : 'G5a measurement proposal', fixed.has(k) ? 'contract' : 'default; owner review');
    } else if (name === 'frame') {
      for (const [k, v] of Object.entries(value)) {
        if (['hudReference', 'touchReference'].includes(k)) continue;
        add(v, `frame.${k}`, k === 'layout' ? 'G5a responsive label-space proposal; D5 §1.2/1.4' : 'D5 §1.1–1.4 / APPROACH_G5 §5.7', k === 'layout' ? 'default; owner review' : 'design');
      }
    } else add(value, name, name === 'vehicles' ? 'D7 vehicles.json handling; shared/constants.js SPEED; APPROACH_G5 §5.8' :
      name === 'data' ? 'APPROACH_G5 §3.3; G5a access-radius proposal' : 'defaults.json / APPROACH_G5 §5', 'default; G9 policy wins running costs');
  }
  return rows;
}

export function generateTransportData(input) {
  const manifestBytes = fs.readFileSync(path.join(input, 'SHA256SUMS')), inputs = {};
  for (const line of manifestBytes.toString('utf8').trim().split(/\r?\n/)) {
    const match = /^([a-f0-9]{64})\s+\*?(.+)$/.exec(line);
    requireThat(match && !path.isAbsolute(match[2]) && !match[2].split(/[\\/]/).includes('..'), 'invalid manifest path');
    const bytes = fs.readFileSync(path.join(input, match[2]));
    requireThat(sha256(bytes) === match[1], `input hash mismatch: ${match[2]}`); inputs[match[2]] = match[1];
  }
  const design = readJSON(path.join(input, 'd5/data/minigames.json'));
  const defaults = defaultsFrom(input, design), roads = simplifyRoads(ROADS_DT, defaults.data.simplifyM);
  requireThat(Buffer.byteLength(JSON.stringify(roads)) <= defaults.data.roadsMaxBytes, 'roads exceed 400 KiB');
  const mapBytes = fs.readFileSync(path.join(sourceRoot, 'js/mapdata.js'));
  const sources = Object.fromEntries(['content/v2/places.json', 'content/v2/ranks.json', 'js/shared/constants.js'].map(file => [file, sha256(fs.readFileSync(path.join(sourceRoot, file)))]));
  return { version: 1, owner: 'G5', schema: { transportDetails: 'object', anchors: 'object', roads: 'object', defaults: 'object', provenance: 'object' },
    rowOwners: Object.fromEntries(jobIds.map(id => [id, 'G5'])), transportDetails: detailsFrom(input, design),
    anchors: anchorsFrom(input, roads, defaults.data.maxAccessM), roads, defaults,
    provenance: { inputs: Object.fromEntries(Object.entries(inputs).sort(([a], [b]) => compare(a, b))),
      manifestSha256: sha256(manifestBytes), generatorSha256: sha256(fs.readFileSync(fileURLToPath(import.meta.url))),
      noibo: readJSON(path.join(input, 'PROVENANCE.json')).noibo,
      map: { path: 'js/mapdata.js', sha256: sha256(mapBytes), blob: createHash('sha1').update(`blob ${mapBytes.length}\0`).update(mapBytes).digest('hex') },
      sources, defaults: inventory(defaults), attribution: 'OpenStreetMap contributors (ODbL-1.0); project-authored D5/D7 design. Layout artwork is reference-only.' } };
}

// Keep the road section compact in the emitted file as well as in memory.
function serialize(table) {
  return '{\n' + Object.entries(table).map(([k, v]) => `  ${JSON.stringify(k)}: ` +
    JSON.stringify(v, null, k === 'roads' ? 0 : 2).replaceAll('\n', '\n  ')).join(',\n') + '\n}\n';
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  try {
    const args = process.argv.slice(2); let input = '/work/attach/G5a-in', outRoot = sourceRoot, check = false;
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--check') check = true;
      else if (['--input', '--out-root'].includes(args[i]) && args[i + 1]) {
        const flag = args[i++]; if (flag === '--input') input = args[i]; else outRoot = args[i];
      } else throw Error(`unknown or incomplete argument: ${args[i]}`);
    }
    const text = serialize(generateTransportData(path.resolve(input))), output = path.resolve(outRoot, 'content/v2/jobs_transport.json');
    const current = fs.existsSync(output) ? fs.readFileSync(output, 'utf8') : null;
    if (check) requireThat(current === text, 'stale content/v2/jobs_transport.json; regenerate with the same verified inputs');
    else if (current !== text) { fs.mkdirSync(path.dirname(output), { recursive: true }); fs.writeFileSync(output, text); }
    console.log(`${check ? 'CHECK' : 'GENERATED'} jobs_transport.json sha256=${sha256(text)} bytes=${Buffer.byteLength(text)}`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
