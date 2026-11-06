#!/usr/bin/env node
// D7 input is read-only. Never execute its host noibo/gen_d7 entry points.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { offsetDrivePath, normalizeDrivePath, localPoint, pathMeasure, pathPoint } from '../../js/shared/v2/world/geo.js';
import { busPlan, ferryPlan } from '../../js/shared/v2/world/schedule.js';
import { validateStreetEvent } from '../../js/shared/v2/events.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DEFAULT_INPUT = '/work/attach/G15a-in/d7';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const encode = value => JSON.stringify(value, null, 2) + '\n';
const allowed = new Set(['content/v2/transit.json', 'content/v2/objects.json', 'content/v2/events.json',
  'content/v2/transit_geo.json', 'content/v2/world_v2.json', 'js/shared/benches.js', 'tests/v2/content_tables.test.mjs']);
const sizes = { bench: [1.05, .55], tea_stall: [1.25, .85], vending: [.55, .45], public_tap: [.4, .4], ward_board: [1.05, .3], fuel: [8, 6], chess_table: [1.4, 1.4], court: [7, 4] };
const modelFor = { bench: 'bench_stone', tea_stall: 'tea_stall', vending: 'vending', public_tap: 'public_tap', ward_board: 'ward_board', fuel: 'fuel_station', chess_table: 'chess_table', court: 'court_da_cau' };
const issue = (id, code, detail = {}) => ({ id, code, ...detail });

export function junctionIssues(stops, graph) {
  const junctions = graph.nodes.map((n, index) => ({ ...n, index })).filter(n => n.out.length >= 3);
  return stops.flatMap(stop => {
    const n = junctions.reduce((best, n) => {
      const distanceM = Math.hypot(n.x - stop.halt.x, n.z - stop.halt.z);
      return !best || distanceM < best.distanceM ? { nodeIndex: n.index, x: n.x, z: n.z, degree: n.out.length, distanceM } : best;
    }, null);
    return n && n.distanceM < 22 ? [issue(stop.id, 'junction_clearance', n)] : [];
  });
}

export function requestKeyProof(rows) {
  const purchaseKind = { bus_stop: 'bus', ferry: 'ferry', tea_stall: 'tea', vending: 'vending', public_tap: 'tap', fuel: 'fuel' };
  const keys = rows.filter(r => purchaseKind[r.kind]).map(r => {
    const kind = purchaseKind[r.kind], key = `w15:${kind}:${r.id}:${'r'.repeat(80)}`;
    return { objectId: r.id, kind, length: key.length, syntaxOk: /^[a-z0-9_.:-]+$/.test(key) };
  });
  // All object ids also fit with the longest accepted kind ('vending'). This
  // bound does not make non-purchasable ids valid purchase targets.
  const allIds = rows.map(r => ({ objectId: r.id, upperBoundLength: `w15:vending:${r.id}:${'r'.repeat(80)}`.length }));
  return { ok: keys.every(k => k.length <= 128 && k.syntaxOk) && allIds.every(k => k.upperBoundLength <= 128), reqIdLength: 80,
    maximumLength: Math.max(0, ...keys.map(k => k.length)), allIdsMaximumLength: Math.max(0, ...allIds.map(k => k.upperBoundLength)), allIds, keys };
}

/** No output is touched if ANY validation failed. --check never mkdirs/writes. */
export function publishFiles(outputs, { root = ROOT, check = false, issues = [] } = {}) {
  if (issues.length) return { ok: false, code: 'placement_stop', issues };
  if ([...outputs.keys()].some(f => !allowed.has(f))) return { ok: false, code: 'forbidden_output' };
  const drift = [...outputs].filter(([name, text]) => !fs.existsSync(path.join(root, name)) || !fs.readFileSync(path.join(root, name)).equals(Buffer.from(text))).map(([name]) => name);
  if (check) return drift.length ? { ok: false, code: 'generated_drift', files: drift } : { ok: true, files: outputs.size, changed: [] };
  for (const [name, text] of outputs) if (drift.includes(name)) {
    const file = path.join(root, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text);
  }
  return { ok: true, files: outputs.size, changed: drift };
}

async function loadCurrentMap(root) {
  const names = ['js/mapdata.js', 'js/buildings_real.js', 'js/buildings_data.js', 'js/xsection.js', 'js/landmark_polys.js', 'js/roadgraph.js', 'js/shared/benches.js', 'js/shared/spawns.js', 'js/shared/constants.js', 'js/shared/move.js'];
  const [M, BR, BD, XS, LP, RG, BEN, SPW, CST, MOVE] = await Promise.all(names.map(f => import(pathToFileURL(path.join(root, f)).href)));
  const terrain = fs.readFileSync(path.join(root, 'js/terrain.js'), 'utf8');
  const match = terrain.match(/export const LAKE_POLY = (\[[\s\S]*?\]);/);
  if (!match) throw new Error('missing current terrain LAKE_POLY');
  const LAKE_POLY = JSON.parse(match[1].replace(/,\s*\]$/, ']'));
  return { M, BR, BD, XS, LP, RG, BEN, SPW, CST, MOVE, LAKE_POLY };
}

function sourceInputs(input, root) {
  const files = ['data/transit.json', 'data/transit_rows.json', 'data/objects.json', 'data/objects_rows.json', 'data/street_objects_kit.json', 'data/zones.json',
    'data/fronts.json', 'data/cart_hotspots.json', 'src/geo.mjs', 'src/place.mjs', 'src/route.mjs', 'src/sites.mjs'];
  const manifest = json(path.join(input, '../MANIFEST.json'));
  const inputSha256 = {}, issues = [];
  for (const file of files) {
    const key = `d7/${file}`, actual = hash(fs.readFileSync(path.join(input, file)));
    inputSha256[key] = actual;
    if (manifest.files[key] !== actual) issues.push(issue(key, 'input_hash_mismatch'));
  }
  const ownerFile = path.join(input, '../OWNER_DEFAULTS.json');
  inputSha256['OWNER_DEFAULTS.json'] = hash(fs.readFileSync(ownerFile));
  if (manifest.files['OWNER_DEFAULTS.json'] !== inputSha256['OWNER_DEFAULTS.json']) issues.push(issue('OWNER_DEFAULTS.json', 'input_hash_mismatch'));
  const geometry = ['js/mapdata.js', 'js/buildings_real.js', 'js/buildings_data.js', 'js/landmark_polys.js', 'js/xsection.js', 'js/roadgraph.js', 'js/terrain.js', 'js/shared/move.js', 'js/shared/constants.js', 'content/gfx/street_kit.json'];
  const geometrySha256 = Object.fromEntries(geometry.map(file => [file, hash(fs.readFileSync(path.join(root, file)))]));
  const legacy = fs.readFileSync(path.join(root, 'js/shared/benches.js'), 'utf8').match(/export const BENCHES = Object\.freeze\(\[[\s\S]*?\]\.map\(\(b\) => Object\.freeze\(b\)\)\);/)?.[0];
  if (!legacy) issues.push(issue('BENCHES', 'missing_legacy_block'));
  else geometrySha256['js/shared/benches.js::BENCHES'] = hash(legacy);
  return { provenance: { generator: 'tools/v2/gen_world_rows.mjs', inputSha256, geometrySha256 }, issues, owner: json(ownerFile) };
}

function defaults(owner) {
  return { version: 1, owner: 'G15', busesPerRoute: owner.busesPerRoute, lowTierIndices: owner.lowTierIndices,
    streetSeed: owner.streetSeed, bus: { dwellS: 20, rampS: 4, run24Hours: owner.busesRun24HoursDefault },
    vending: [{ id: 'water', name: { vi: 'Nước lọc', en: 'Water' }, price: owner.vendingPriceDefaults[0] },
      { id: 'tea', name: { vi: 'Trà đóng chai', en: 'Bottled tea' }, price: owner.vendingPriceDefaults[1] },
      { id: 'juice', name: { vi: 'Nước trái cây', en: 'Fruit juice' }, price: owner.vendingPriceDefaults[2] }],
    fuel: { authority: 'G9', classMap: { motorbike: 'motorbike', car: 'car', small_truck: 'small_truck', ba_gac: owner.fuel.ba_gacRateClass, container_tractor: null } },
    ferryService: owner.ferryService,
    interaction: { teaRadiusM: 3, vendingFrontM: 1.2, vendingRadiusM: 1.2, tapRadiusM: 1, boardRadiusM: 1.5, fuelRadiusM: 8 } };
}

export function compileDriveRoute(route, solution, BG, stops) {
  const errors = [], ways = [];
  for (let i = 0; i < solution.seq.length; i++) {
    const de = solution.seq[i], edge = BG.edge(de), previous = solution.seq[(i + solution.seq.length - 1) % solution.seq.length];
    if (!BG.allowed(de >> 1, de & 1)) errors.push(issue(route.id, 'illegal_direction', { osmWay: edge.osmId, de }));
    if ((de >> 1) === (previous >> 1)) errors.push(issue(route.id, 'u_turn', { osmWay: edge.osmId }));
    const w = { osmWay: edge.osmId, dir: de & 1 ? 'b→a' : 'a→b', from: BG.pts(de)[0].map(v => Math.round(v * 10) / 10) };
    if (!ways.length || ways.at(-1).osmWay !== w.osmWay || ways.at(-1).dir !== w.dir) ways.push(w);
  }
  const pinnedWays = route.ways.map(({ osmWay, dir, from }) => ({ osmWay, dir, from }));
  if (JSON.stringify(ways) !== JSON.stringify(pinnedWays)) errors.push(issue(route.id, 'directed_way_mismatch'));
  const currentPath = solution.line.map(p => p.map(v => Math.round(v * 10) / 10));
  if (JSON.stringify(currentPath) !== JSON.stringify(route.path)) errors.push(issue(route.id, 'dispatch_path_mismatch'));
  const lane = offsetDrivePath(solution.line, solution.segE.map(de => BG.edge(de).hw), 2);
  if (!Array.isArray(lane)) return { issues: [...errors, issue(route.id, lane.code)] };
  const sourceStops = route.stops.map(id => stops.find(s => s.id === id));
  const normalized = normalizeDrivePath(lane, sourceStops);
  if (normalized.ok === false) return { issues: [...errors, issue(route.id, normalized.code, { stopIds: route.stops })] };
  return { issues: errors, route: { id: route.id, name: route.name, colour: route.colour, colourHex: route.colourHex,
    loop: true, sourcePath: route.path, ways: route.ways,
    directedEdges: solution.seq.map(de => { const e = BG.edge(de); return { edgeIndex: de >> 1, osmWay: e.osmId, dir: de & 1, hw: e.hw, fromNode: BG.from(de), toNode: BG.to(de) }; }),
    ...normalized } };
}

function obbFor(G, o, legacy = false) {
  const half = legacy && o.kind === 'tea_stall' ? [1.25, 1.25] : sizes[o.kind];
  return G.obb([o.x, o.z], [Math.cos(o.yaw), -Math.sin(o.yaw)], ...half);
}

export function placementIssues({ W, G, P, objects, transit, fronts, hotspots }) {
  const problems = [], all = [], newRows = Object.values(objects.new).flat();
  for (const o of newRows) {
    if (o.error || !sizes[o.kind]) { problems.push(issue(o.id, 'invalid_d7_object')); continue; }
    const footprint = obbFor(G, o);
    const opts = o.kind === 'fuel' ? { bPad: .5, roadPad: 1, step: 1 } : ['chess_table', 'court'].includes(o.kind) ? { bPad: 1, roadPad: 1.5, step: 1 } : { bPad: .15, roadPad: .25 };
    const code = P.groundOk(W, footprint, opts);
    if (code) problems.push(issue(o.id, `footprint_${code}`));
    if (G.obbSamples(footprint, opts.step || .5).some(p => !W.N.MOVE.inPlayDisc(...p) || !W.N.MOVE.landOk(...p))) problems.push(issue(o.id, 'land_movement_rejected'));
    if (hotspots.some(h => Math.hypot(h.x - o.x, h.z - o.z) < 6)) problems.push(issue(o.id, 'hotspot_clearance'));
    if (o.street && !['lake', 'open_side'].includes(o.setting) && !['fuel', 'chess_table', 'court'].includes(o.kind)) {
      const rd = G.nearestRoad(W, [o.x, o.z], 30, s => s.name === o.street);
      const remaining = rd ? rd.s.sw - (2 * footprint.hn + .05) : -1;
      if (remaining < 1.2) problems.push(issue(o.id, 'sidewalk_clearance', { remainingM: remaining }));
    }
    if (o.kind === 'fuel' && G.obbSamples(footprint, 2).some(p => G.inPark(W, p))) problems.push(issue(o.id, 'fuel_in_park'));
    if (['chess_table', 'court'].includes(o.kind) && G.nearestTreeDist(W, [o.x, o.z], footprint.hu + 4) < footprint.hu + 1.5) problems.push(issue(o.id, 'tree_clearance'));
    all.push({ id: o.id, kind: o.kind, footprint, legacy: false });
  }
  for (const o of objects.existing.rows) all.push({ id: `obj.${o.id}`, kind: o.kind, footprint: obbFor(G, o, true), legacy: true });
  const spacing = { bench: 25, tea_stall: 60, vending: 70, public_tap: 140, ward_board: 300 };
  for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) {
    const a = all[i], b = all[j];
    if (a.legacy && b.legacy) continue;
    if (G.obbOverlap(a.footprint, b.footprint)) problems.push(issue(a.id, 'footprint_overlap', { otherId: b.id }));
    if (a.kind === b.kind && spacing[a.kind] && G.dist(a.footprint.c, b.footprint.c) < spacing[a.kind]) problems.push(issue(a.id, 'kind_spacing', { otherId: b.id, minimumM: spacing[a.kind] }));
  }
  const exclusions = fronts.map(f => ({ id: f.id, box: f.doorZone }));
  for (const stop of transit.stops) {
    const box = { ...stop.stopZone, n: [-stop.stopZone.u[1], stop.stopZone.u[0]] };
    const code = P.groundOk(W, box, { bPad: .05, roadPad: -.15 });
    if (code) problems.push(issue(stop.id, `stop_zone_${code}`));
    if (!W.N.MOVE.landOk(stop.x, stop.z) || G.inBuilding(W, [stop.x, stop.z]) || G.onCarriageway(W, [stop.x, stop.z])) problems.push(issue(stop.id, 'invalid_wait_point'));
    exclusions.push({ id: stop.id, box: stop.stopZone });
  }
  const A = transit.ferry.options.A;
  for (const side of ['south', 'north']) {
    const pier = A[side], id = `ferry.ben_binh.${side}`;
    const shed = { ...pier.shed, n: [-pier.shed.u[1], pier.shed.u[0]] };
    const code = P.groundOk(W, shed, { bPad: .2, roadPad: .1 });
    if (code) problems.push(issue(id, `shed_${code}`));
    const deck = { ...pier.pontoon, n: [-pier.pontoon.u[1], pier.pontoon.u[0]] };
    if (G.obbSamples(deck, 1).some(p => !G.inWater(W, p) || !W.N.MOVE.waterOk(...p))) problems.push(issue(id, 'pontoon_not_water'));
    if (!W.N.MOVE.inPlayDisc(...pier.bank)) problems.push(issue(id, 'pier_outside_disc'));
    const a = pier.gangway.from, b = pier.gangway.to, length = G.dist(a, b);
    exclusions.push({ id: `${id}.shed`, box: pier.shed }, { id: `${id}.gangway`, box: G.obb(G.mul(G.add(a, b), .5), G.norm(G.sub(b, a)), length / 2, 1) });
  }
  for (const item of all) for (const excluded of exclusions) {
    const box = excluded.box.n ? excluded.box : { ...excluded.box, n: [-excluded.box.u[1], excluded.box.u[0]] };
    if (G.obbOverlap(item.footprint, box)) problems.push(issue(item.id, 'exclusion_overlap', { otherId: excluded.id }));
  }
  for (let i = 0; i < exclusions.length; i++) for (let j = 0; j < i; j++) {
    const a = exclusions[i], b = exclusions[j];
    if (a.id.startsWith('ferry.') && b.id.startsWith('ferry.')) continue; // D7 joined ferry assembly.
    const frame = box => ({ ...box, n: box.n || [-box.u[1], box.u[0]] });
    if (G.obbOverlap(frame(a.box), frame(b.box))) problems.push(issue(a.id, 'exclusion_pair_overlap', { otherId: b.id }));
  }
  for (const p of A.route) {
    if (!G.inWater(W, p) || !W.N.MOVE.waterOk(...p)) problems.push(issue('ferry.A', 'route_not_water', { point: p }));
    for (const r of W.M.ROADS_DT.filter(r => /Cầu Hoàng Văn Thụ/.test(r.name || ''))) for (let i = 1; i < r.pts.length; i++) if (G.segDist(p, r.pts[i - 1], r.pts[i]).d < 60) problems.push(issue('ferry.A', 'bridge_clearance'));
  }
  return problems;
}

function objectGeometry(objects, rows, G, world) {
  const details = [...Object.values(objects.new).flat(), ...objects.existing.rows.map(o => ({ ...o, id: `obj.${o.id}` }))];
  return rows.filter(o => sizes[o.kind]).map(row => {
    const source = details.find(o => o.id === row.id), footprint = obbFor(G, row, row.existing);
    const radii = { tea_stall: world.interaction.teaRadiusM, vending: world.interaction.vendingRadiusM, public_tap: world.interaction.tapRadiusM, ward_board: world.interaction.boardRadiusM, fuel: world.interaction.fuelRadiusM };
    const front = row.kind === 'vending' ? world.interaction.vendingFrontM : 0;
    const socket = localPoint(row, 0, front);
    return { ...source, ...row, source: { file: 'd7/data/objects.json', id: source.benchRow || source.id },
      modelId: modelFor[row.kind], footprint, interaction: radii[row.kind] ? { ...socket, radiusM: radii[row.kind] } : null,
      render: { modelId: modelFor[row.kind], pose: { x: row.x, z: row.z, yaw: row.yaw }, existingGeometry: row.existing === true } };
  });
}

function fixedTransitGeometry(W, G, P, transit, kit, root) {
  const A = transit.ferry.options.A, errors = [], fixedProps = [];
  const poseOf = box => ({ x: box.c[0], z: box.c[1], yaw: Math.atan2(-box.u[1], box.u[0]) });
  for (const stop of transit.stops) {
    const modelId = stop.kind === 'shelter' ? 'bus_stop_shelter' : 'bus_stop_pole';
    const [width, depth] = kit.models[modelId].footprint;
    const footprint = G.obb([stop.x, stop.z], [Math.cos(stop.yaw), -Math.sin(stop.yaw)], width / 2, depth / 2);
    const code = P.groundOk(W, footprint, { bPad: .05, roadPad: .25 });
    if (code) errors.push(issue(stop.id, `shelter_${code}`));
    fixedProps.push({ id: `${stop.id}.prop`, sourceId: stop.id, modelId, pose: { x: stop.x, z: stop.z, yaw: stop.yaw }, footprint,
      interaction: { stopId: stop.id, stopZone: stop.stopZone } });
    fixedProps.push({ id: `${stop.id}.bay`, sourceId: stop.id, modelId: 'bus_bay_marking', pose: poseOf(stop.bayMarking), footprint: stop.bayMarking, surface: 'carriageway_decal' });
  }
  for (const side of ['south', 'north']) {
    const pier = A[side], id = `ferry.ben_binh.${side}`;
    fixedProps.push({ id: `${id}.pontoon`, sourceId: id, modelId: 'ferry_pontoon', pose: poseOf(pier.pontoon), footprint: pier.pontoon, surface: 'water_deck',
      interaction: { pier: side, pontoon: pier.pontoon }, renderSockets: kit.models.ferry_pontoon.parts.filter(p => p.id === 'lamp_post').map(p => ({ id: p.id, local: p.p, reference: p.ref })) });
    fixedProps.push({ id: `${id}.shed`, sourceId: id, modelId: 'ferry_shed', pose: poseOf(pier.shed), footprint: pier.shed, surface: 'land',
      renderSockets: kit.models.ferry_shed.parts.filter(p => p.id === 'lamp' || p.id === 'ticket_booth').map(p => ({ id: p.id, local: p.p })) });
    const a = pier.gangway.from, b = pier.gangway.to, u = G.norm(G.sub(b, a));
    fixedProps.push({ id: `${id}.gangway`, sourceId: id, modelId: 'ferry_gangway', pose: { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, yaw: Math.atan2(u[0], u[1]) },
      footprint: G.obb(G.mul(G.add(a, b), .5), u, G.dist(a, b) / 2, kit.models.ferry_gangway.footprint[0] / 2), surface: 'bank_water_access', from: a, to: b });
  }
  // SPEC §3 requires north access + two posts; its road reference is pinned.
  // Derive the connection from shed's outer edge to that CURRENT road's edge.
  const north = A.north, roadId = A.accessNorthRoad?.osmWay;
  const rd = G.nearestRoad(W, north.shed.c, 120, s => s.id === roadId);
  let northAccess = null;
  if (!rd) errors.push(issue('ferry.ben_binh.north.access', 'missing_north_access_road', { osmWay: roadId }));
  else {
    const out = G.norm(G.sub(north.shed.c, north.bank));
    const a = G.add(north.shed.c, G.mul(out, north.shed.hn));
    const b = G.add(rd.q, G.mul(G.norm(G.sub(a, rd.q)), rd.s.hw));
    const u = G.norm(G.sub(b, a)), widthM = kit.models.ferry_gangway.footprint[0];
    const footprint = G.obb(G.mul(G.add(a, b), .5), u, G.dist(a, b) / 2, widthM / 2);
    const code = P.groundOk(W, footprint, { bPad: 0, allowRoad: true, step: .5 });
    if (code) errors.push(issue('ferry.ben_binh.north.access', `footpath_${code}`));
    northAccess = { id: 'ferry.ben_binh.north.access', source: { file: 'd7/data/transit.json', id: 'ferry.options.A.accessNorthRoad', osmWay: roadId },
      derivation: 'north shed outer land edge to referenced road edge', from: a, to: b, widthM, footprint, sourceAccessM: A.accessNorthM };
    fixedProps.push({ ...northAccess, modelId: 'footpath_decal', surface: 'land_access' });
    const pole = json(path.join(root, 'content/gfx/street_kit.json')).items.find(i => i.id === 'pole_round_10_lamp');
    const base = pole?.parts.find(p => p.t === 'c' && p.p[1] < 1);
    if (!base) errors.push(issue('ferry.ben_binh.north.lamps', 'missing_lamp_base'));
    else {
      const radiusM = Math.max(base.s[0], base.s[1]) * .5;
      for (let i = 1; i <= 2; i++) {
        const q = G.add(G.add(a, G.mul(G.sub(b, a), i / 3)), G.mul([-u[1], u[0]], widthM / 2 + radiusM));
        const box = G.obb(q, u, radiusM, radiusM), id = `ferry.ben_binh.north.lamp.${i}`;
        const code = P.groundOk(W, box, { bPad: .15, roadPad: .25 });
        if (code) errors.push(issue(id, `lamp_${code}`));
        fixedProps.push({ id, sourceId: northAccess.id, modelId: 'pole_round_10_lamp', modelSource: 'content/gfx/street_kit.json', scale: .5,
          derivation: `third ${i}/3, right edge of north access`, pose: { x: q[0], z: q[1], yaw: Math.atan2(u[0], u[1]) }, footprint: box });
      }
    }
  }
  return { fixedProps, northAccess, issues: errors };
}

export function generatedBenches(text, objects) {
  let base = text.replace(/\n?\/\/ <g15:benches>[\s\S]*?\/\/ <\/g15:benches>\n?/g, '\n').trimEnd() + '\n';
  base = base.replace('const b = BENCHES[i];', 'const b = activeBenches()[i];')
    .replace('i < BENCHES.length', 'i < activeBenches().length').replace('const seats = BENCHES[i].seats;', 'const seats = activeBenches()[i].seats;');
  const rows = [...objects.new.bench, ...objects.new.tea_stall].map(o => `  bench(${JSON.stringify(o.id)}, ${JSON.stringify(o.zone)}, ${JSON.stringify(o.kind === 'bench' ? 'stone' : 'tea')}, ${o.x}, ${o.z}, ${o.yaw}),`);
  return base + '\n// <g15:benches>\n// Generated by tools/v2/gen_world_rows.mjs; original indices 0..15 are permanent.\nexport const BENCHES_V2 = Object.freeze([\n  ...BENCHES,\n' + rows.join('\n') + '\n]);\nlet benchesV2On = false;\nexport function setBenchesV2(on) { benchesV2On = on === true; return activeBenches(); }\nexport function activeBenches() { return benchesV2On ? BENCHES_V2 : BENCHES; }\nObject.freeze(setBenchesV2);\nObject.freeze(activeBenches);\n// </g15:benches>\n';
}

export async function compileWorldRows(input = DEFAULT_INPUT, root = ROOT) {
  const pins = sourceInputs(input, root), errors = [...pins.issues], read = file => json(path.join(input, 'data', `${file}.json`));
  if (errors.length) return { report: { provenance: pins.provenance, counts: null, issues: errors, result: 'STOP' }, outputs: new Map(), tables: null, issues: errors };
  const T = read('transit'), TR = read('transit_rows'), O = read('objects'), OR = read('objects_rows'), kit = read('street_objects_kit'), zones = read('zones');
  const fronts = read('fronts').fronts, hotspots = read('cart_hotspots').hotspots;
  const [N, G, P, R, S] = await Promise.all([loadCurrentMap(root), ...['geo', 'place', 'route', 'sites'].map(n => import(pathToFileURL(path.join(input, 'src', `${n}.mjs`)).href))]);
  const W = G.buildWorld(N), BG = R.busGraph(W);
  const current = Object.fromEntries(['transit', 'objects', 'events'].map(n => [n, json(path.join(root, 'content/v2', `${n}.json`))]));
  const kinds = Object.fromEntries(current.objects.rows.map(r => [r.id, 0]));
  for (const row of OR.positions) { if (!Object.hasOwn(kinds, row.kind)) errors.push(issue(row.id, 'unknown_kind')); else kinds[row.kind]++; }
  const expected = { bench: 52, tea_stall: 30, vending: 20, public_tap: 10, ward_board: 8, fuel: 4, chess_table: 2, court: 1, bus_stop: 23, ferry: 1 };
  for (const [kind, count] of Object.entries(expected)) if (kinds[kind] !== count) errors.push(issue(kind, 'p0_kind_count', { expected: count, actual: kinds[kind] }));
  if (T.stops.length !== 23 || new Set(T.stops.map(s => s.id)).size !== 23 || TR.positions.length !== 25 || OR.positions.length !== 151 || new Set(OR.positions.map(o => o.id)).size !== 151) errors.push(issue('P0', 'row_counts'));
  if (T.routes.map(r => r.stops.length).join('/') !== '9/8/7') errors.push(issue('P0', 'route_memberships'));
  if (pins.owner.ferryRoute !== 'A') errors.push(issue('ferry', 'unsupported_owner_route'));
  for (const b of N.BEN.BENCHES) {
    const row = O.existing.rows.find(o => o.benchRow === b.id);
    if (!row || row.x !== b.x || row.z !== b.z || row.yaw !== b.yaw || row.kind !== (b.kind === 'tea' ? 'tea_stall' : 'bench')) errors.push(issue(b.id, 'legacy_bench_mismatch'));
  }
  const routes = [];
  for (const source of T.routes) {
    const solution = BG.loop(S.LOOPS[source.id].vias.map(([x, z, street]) => ({ p: [x, z], street })));
    const result = compileDriveRoute(source, solution, BG, T.stops); errors.push(...result.issues);
    if (result.route) routes.push(result.route);
  }
  for (const route of routes) {
    const measure = pathMeasure(route.drivePath), samples = Math.ceil(measure.lengthM / 2);
    for (let i = 0; i < samples; i++) {
      const p = pathPoint(measure, i * measure.lengthM / samples);
      if (!N.MOVE.inPlayDisc(p.x, p.z) || !N.MOVE.landOk(p.x, p.z)) {
        errors.push(issue(route.id, 'drive_movement_rejected', { arcM: i * measure.lengthM / samples, x: p.x, z: p.z })); break;
      }
    }
  }
  errors.push(...junctionIssues(T.stops, BG.G), ...placementIssues({ W, G, P, objects: O, transit: T, fronts, hotspots }));
  const fixed = fixedTransitGeometry(W, G, P, T, kit, root); errors.push(...fixed.issues);
  const keyProof = requestKeyProof(OR.positions); if (!keyProof.ok) errors.push(issue('request_keys', 'wallet_key_limit'));
  const world = defaults(pins.owner), A = T.ferry.options.A;
  const transit = structuredClone(current.transit);
  for (const route of transit.routes) route.stops = TR.routes.find(r => r.id === route.id).stops;
  transit.positions = TR.positions; transit.ferry.route = A.route;
  transit.ferry.pos = { south: A.south.pontoon.c, north: A.north.pontoon.c };
  const geo = { version: 1, owner: 'G15', provenance: pins.provenance, playRadiusM: N.CST.PLAY_RADIUS,
    zones: zones.zones, routes, stops: T.stops,
    ferry: { ...A, id: T.ferry.id, selectedRoute: 'A', pierNames: T.ferry.pierNames, northAccess: fixed.northAccess },
    fixedProps: fixed.fixedProps, objects: objectGeometry(O, OR.positions, G, world), kit: { frame: kit.frame, batching: kit.batching, materials: kit.materials, textRule: kit.textRule, models: kit.models } };
  const tables = { transit, transit_geo: geo, world_v2: world };
  const timing = routes.map(r => {
    const plan = busPlan(tables, r.id);
    if (plan.ok === false) { errors.push(issue(r.id, plan.code)); return { routeId: r.id, code: plan.code }; }
    return { routeId: r.id, count: plan.count, cycleS: plan.cycleS, driveLengthM: plan.lengthM, cruiseMs: plan.cruiseMs,
      actualPeakSpeedsMs: plan.segments.map(s => s.peakMs), segmentDurationsS: plan.segments.map(s => s.durationS),
      haltDistancesM: r.halts.map(h => ({ stopId: h.stopId, distanceM: h.haltDistanceM })) };
  });
  const ferry = ferryPlan(tables);
  const report = { provenance: pins.provenance, counts: { distinctStops: T.stops.length, transitPositions: TR.positions.length, objects: OR.positions.length, routeMemberships: T.routes.map(r => r.stops.length), kinds }, requestKeyProof: keyProof,
    busTiming: timing, ferryTiming: ferry.ok ? { ...ferry, measure: undefined } : ferry, fixedPropCount: geo.fixedProps.length, issues: errors, result: errors.length ? 'STOP' : 'PASS' };
  const outputs = new Map();
  if (!errors.length) {
    const events = structuredClone(current.events);
    events.positions = current.events.rows.flatMap(type => zones.zones.filter(z => type.zoneWeights[z.id] > 0).map(z => ({ id: `event.${type.id}.${z.lotZone}`, typeId: type.id, zone: z.id, x: z.seeds[0][0], z: z.seeds[0][1], source: { file: 'd7/data/zones.json', id: z.id, seedIndex: 0 } })));
    events.variants = fs.existsSync(path.join(root, 'content/v2/world_copy.json')) ? json(path.join(root, 'content/v2/world_copy.json')).variants : [];
    if (events.rows.some(r => validateStreetEvent(r) !== true)) errors.push(issue('events', 'invalid_g0_event'));
    outputs.set('content/v2/transit.json', encode(transit)); outputs.set('content/v2/objects.json', encode({ ...current.objects, positions: OR.positions }));
    outputs.set('content/v2/events.json', encode(events)); outputs.set('content/v2/transit_geo.json', encode(geo)); outputs.set('content/v2/world_v2.json', encode(world));
    outputs.set('js/shared/benches.js', generatedBenches(fs.readFileSync(path.join(root, 'js/shared/benches.js'), 'utf8'), O));
    const tests = fs.readFileSync(path.join(root, 'tests/v2/content_tables.test.mjs'), 'utf8')
      .replace('assert.deepEqual(t.objects.positions,[]);', '').replace('assert.deepEqual(t.events.positions,[]);', '').replace('assert.deepEqual(t.events.variants,[]);', '')
      .replace('assert.deepEqual(route.stops,[])', 'assert.ok(route.stops.length>0)').replace('assert.deepEqual(t.transit.ferry.route,[])', 'assert.ok(t.transit.ferry.route.length>=2)');
    outputs.set('tests/v2/content_tables.test.mjs', tests);
  }
  return { report, outputs, tables, issues: errors };
}

export async function generate({ input = DEFAULT_INPUT, root = ROOT, check = false } = {}) {
  const { report, outputs, issues } = await compileWorldRows(path.resolve(input), root);
  const publication = publishFiles(outputs, { root, check, issues });
  return { ...report, result: publication.ok ? 'PASS' : 'STOP', publication };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2), options = {}; let reportFile = null;
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--check') options.check = true;
      else if (args[i] === '--input' && args[i + 1]) options.input = args[++i];
      else if (args[i] === '--report' && args[i + 1]) reportFile = path.resolve(args[++i]);
      else throw new Error(`unknown or incomplete argument: ${args[i]}`);
    }
    if (reportFile && !reportFile.startsWith('/work/evidence/')) throw new Error('--report must be under /work/evidence/');
    const report = await generate(options), text = encode(report);
    if (reportFile) { fs.mkdirSync(path.dirname(reportFile), { recursive: true }); fs.writeFileSync(reportFile, text); }
    process.stdout.write(text);
    if (!report.publication.ok) { process.stderr.write(`STOP: ${report.publication.code}; ${report.issues.map(i => `${i.id}:${i.code}`).join(', ')}\n`); process.exitCode = 1; }
  } catch (error) { process.stderr.write(`STOP: ${error.message}\n`); process.exitCode = 1; }
}
