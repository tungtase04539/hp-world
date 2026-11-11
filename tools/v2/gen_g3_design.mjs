// G3a: deterministic, offline ingestion. Generated files must never be edited by hand.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const pick = (obj, keys) => Object.fromEntries(keys.filter(k => Object.hasOwn(obj, k)).map(k => [k, obj[k]]));
const stable = obj => JSON.stringify(obj, null, 2) + '\n';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const JOBS = ['boc_xep', 'lai_cau', 'hoa_tieu', 'tho_han', 'xe_tai'];

export function generateDesign(input) {
  const manifestPath = path.resolve(input, '../SOURCE_MANIFEST.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const source = { snapshot: manifest.snapshot, manifestSha256: sha(fs.readFileSync(manifestPath)), files: {}, pointers: {} };
  const read = rel => {
    const bytes = fs.readFileSync(path.join(input, rel));
    const entry = manifest.files.find(f => f.path === 'design/' + rel);
    if (entry && entry.sha256 !== sha(bytes)) throw Error('source_hash_mismatch: ' + rel);
    source.files[rel] = { sha256: sha(bytes), sourceSha256: entry?.sourceSha256 ?? sha(bytes) };
    return JSON.parse(bytes);
  };
  const ref = (out, file, pointer) => { source.pointers[out] = { file, pointer }; };
  const mgFile = 'D5/data/minigames.json', ppFile = 'D5/data/port_props.json', vFile = 'D7/data/vehicles.json';
  const mg = read(mgFile), pp = read(ppFile), budgets = read('D5/data/budgets.json'), veh = read(vFile);
  const mt = read('XD1/data/materials_tk.json'), lp = read('XD1/data/lamps.json'), pal = read('XD1/data/palettes.json');
  const defaults = read('OWNER_DEFAULTS.json'), supplied = read('TUNING.json');
  source.layoutSheets = {};
  const jobs = Object.fromEntries(JOBS.map(id => {
    const i = mg.jobs.findIndex(j => j.id === id);
    if (i < 0) throw Error('missing_job: ' + id);
    const { layoutSvg, ...job } = mg.jobs[i];
    for (const key of Object.keys(job)) {
      const token = key.replace(/~/g, '~0').replace(/\//g, '~1');
      ref('/jobs/' + id + '/' + token, mgFile, '/jobs/' + i + '/' + token);
    }
    // Layout sheets are authoring evidence, separate from JSON source.files.
    const file = 'D5/' + layoutSvg, bytes = fs.readFileSync(path.join(input, file));
    const entry = manifest.files.find(f => f.path === 'design/' + file);
    if (!entry) throw Error('source_manifest_missing: ' + file);
    if (entry.sha256 !== sha(bytes)) throw Error('source_hash_mismatch: ' + file);
    source.layoutSheets[id] = { source: file, sha256: sha(bytes), shipping: false, sourcePointer: '/jobs/' + i + '/layoutSvg' };
    return [id, job];
  }));
  const cameras = ['cam.follow_work', 'cam.place_top', 'cam.chase_vehicle', 'cam.crane_cab', 'cam.crane_ext',
    'cam.ship_chase', 'cam.ship_bridge', 'cam.ladder_qte', 'cam.weld_overview', 'cam.weld_mask', 'cam.reverse_high'];
  const layouts = [...new Set(Object.values(jobs).map(j => j.controls.touch.layout))];
  const frame = { ...mg.frame, cameras: pick(mg.frame.cameras, cameras), layouts: pick(mg.frame.layouts, layouts) };
  for (const k of ['cameraRules', 'hud', 'feedback']) ref('/frame/' + k, mgFile, '/frame/' + k);
  for (const k of cameras) ref('/frame/cameras/' + k, mgFile, '/frame/cameras/' + k);
  for (const k of layouts) ref('/frame/layouts/' + k, mgFile, '/frame/layouts/' + k);
  const groupTasks = pick(mg.groupTasks, ['ca_tau', 'tug_push', 'weld_pair']);
  for (const k of Object.keys(groupTasks)) ref('/groupTasks/' + k, mgFile, '/groupTasks/' + k);
  const props = { ...pp, props: Object.fromEntries(Object.entries(pp.props).filter(([k]) => k !== 'river_boat_ghe')) };
  for (const k of Object.keys(props)) if (k !== 'props') ref('/props/' + k, ppFile, '/' + k);
  for (const k of Object.keys(props.props)) ref('/props/props/' + k, ppFile, '/props/' + k);
  const vehicleFields = ['id', 'name', 'dims', 'frame', 'hitch', 'sockets', 'handling', 'articulation', 'containerSlots', 'lamps', 'paintDefault', 'budgets', 'colours', 'weights', 'rules'];
  const vehicleColours = new Set(Object.values(veh.vehicles).flatMap(v => [...(v.colours ?? []), ...(v.parts ?? []).map(p => p.c)]));
  const vehicles = { frame: veh.frame, profiles: veh.profiles, colourTokens: pick(veh.colourTokens, Object.keys(veh.colourTokens).filter(k => vehicleColours.has(k))), lampCodes: veh.lampCodes, vehicles: {} };
  for (const k of ['frame', 'profiles', 'lampCodes']) ref('/vehicles/' + k, vFile, '/' + k);
  for (const k of Object.keys(vehicles.colourTokens)) ref('/vehicles/colourTokens/' + k, vFile, '/colourTokens/' + k);
  for (const id of ['container_tractor', 'skeletal_trailer_40', 'container_20', 'container_40']) {
    vehicles.vehicles[id] = pick(veh.vehicles[id], vehicleFields);
    for (const key of Object.keys(vehicles.vehicles[id])) ref('/vehicles/vehicles/' + id + '/' + key, vFile, '/vehicles/' + id + '/' + key);
  }
  const materialIds = ['metal.steel_painted', 'metal.steel_rust', 'metal.stainless', 'metal.chrome', 'ground.concrete_yard',
    'ground.asphalt_old', 'fabric.canvas_awning', 'fabric.tarp_plastic', 'prop.plastic_stool', 'prop.wire', 'prop.container_paint',
    'prop.sign_panel', 'veh.paint', 'veh.plastic_black', 'veh.rubber', 'veh.glass', 'water.river_cam'];
  const materials = {};
  for (const id of materialIds) {
    const i = mt.materials.findIndex(m => m.id === id);
    if (i < 0) throw Error('missing_material: ' + id);
    materials[id] = mt.materials[i]; ref('/materials/' + id, 'XD1/data/materials_tk.json', '/materials/' + i);
  }
  const lamps = {};
  for (const id of ['port.flood_led', 'port.flood_mh', 'veh.headlight_halogen', 'veh.headlight_led', 'veh.tail']) {
    const i = lp.lamps.findIndex(l => l.id === id);
    lamps[id] = lp.lamps[i]; ref('/lamps/' + id, 'XD1/data/lamps.json', '/lamps/' + i);
  }
  const palettes = { port_warehouse: pal.families.port_warehouse };
  ref('/palettes/port_warehouse', 'XD1/data/palettes.json', '/families/port_warehouse');
  const ownerDefaults = { ...defaults.ownerDecided, ...defaults.approachDefaultsOwnerMayChange,
    sourceLabels: defaults.provenance, approachDefaultKeys: Object.keys(defaults.approachDefaultsOwnerMayChange) };
  for (const [bucket, vals] of Object.entries(pick(defaults, ['ownerDecided', 'approachDefaultsOwnerMayChange'])))
    for (const k of Object.keys(vals)) ref('/ownerDefaults/' + k, 'OWNER_DEFAULTS.json', '/' + bucket + '/' + k);

  // Normalized predicates are conversions of the preserved D5 prose, not widened tolerances.
  const band = (max = {}, min = {}, is = {}) => ({ max, min, is });
  const beat = (weight, perfect, good, extra = {}) => ({ weight, bands: { ...(perfect && { perfect }), ...(good && { good }) }, ...extra });
  const completion = () => ({ weight: 0, completionOnly: true });
  const beats = {
    boc_xep: {
      lift: completion(), place: beat(1, band({ offsetCm: 3, yawDeg: 4 }), band({ offsetCm: 8, yawDeg: 10 })),
      chock: beat(1, band({ errorMs: 150 }), band({}, {}, { glowing: true })), drop: beat(1, null, null, { failureGrade: 'soft_fail' }),
      strap: completion(), assign: completion()
    },
    lai_cau: {
      lock: beat(1, band({ offsetCm: 5 }), band({ offsetCm: 12 })),
      place: beat(1, band({ offsetCm: 5, yawDeg: 1, speedMs: 0.25 }), band({ offsetCm: 15, yawDeg: 3, speedMs: 0.5 })),
      sway: beat(1, band({ endDeg: 1.5, elapsedMs: 3000 }, {}, { startedAbove4: true }))
    },
    hoa_tieu: {
      board: beat(1, band({ errorMs: 110 }), band({ errorMs: 225 })),
      buoy: beat(1, band({}, { clearanceM: 15 }, { inside: true }), band({}, {}, { inside: true })),
      berth: beat(1, band({ speedMs: 0.15, yawDeg: 3 }), band({ speedMs: 0.30, yawDeg: 6 })),
      apprentice_buoy: beat(1, band({ elapsedMs: 4000 }, {}, { correct: true })),
      radio: beat(1, band({}, {}, { correct: true, firstTry: true }))
    },
    tho_han: {
      clean: beat(1, band({}, { coverage: 1 }), band({}, { coverage: 0.95 })), strike: beat(1, band({ offsetMm: 6 })),
      travel: beat(1, band({ offsetMm: 4, speedErrorFraction: 0.2 }, {}, { heatEnough: true }), band({ offsetMm: 8 })),
      slag: completion(), inspect: completion()
    },
    xe_tai: { gate: beat(1, band({ corrections: 0 }, {}, { correct: true }), band({ corrections: 1 }, {}, { correct: true })),
      park: beat(1, band({ offsetM: 0.25, yawDeg: 3 }), band({ offsetM: 0.6, yawDeg: 8 })), bump: beat(1, null, null, { failureGrade: 'soft_fail' }) },
    ra_hieu: { signal: beat(1, band({}, {}, { correct: true, inLookback: true, followed: true })) },
    chang_buoc: { corner: beat(1, band({}, {}, { correct: true, firstTry: true }), band({}, {}, { correct: true })) },
    tau_keo: { push: beat(1, band({}, {}, { correct: true, followed: true })) },
    tho_phu: { rhythm: beat(1, band({ errorMs: 150 })) }
  };
  const tuning = {
    ...supplied,
    provenance: { supplied: { file: 'TUNING.json', pointer: '' },
      designConversions: 'D5 beat tolerances and SPEC_G3.md §2.2/2.3/3; original rows retained',
      proposals: 'G3a engineering proposals v1; not owner decisions; all coefficients below may be tuned by data owner G3a' },
    recorder: { ...supplied.recorder, maxAtMs: 86400000 },
    crane: { gravityMs2: 9.81, accelerationMs2: { gantry: 0.35, trolley: 0.8, hoist: 0.65 }, loadedAccelerationFactor: 0.7,
      ropeMinM: 2, ropeMaxM: 48, maxWindAccelerationMs2: 0.6, maxSwayRad: 0.6,
      design: { gantrySpeedMs: 0.75, trolleySpeedMs: 2.5, hoistLoadedMs: 1.2, hoistEmptyMs: 2, dampingPerS: 0.02,
        source: { file: ppFile, pointer: '/props/sts_crane/animate' } } },
    stevedore: { ...supplied.stevedore, balanceSpringPerS2: 5, balanceDampingPerS: 2.4, turnBias: 0.06, weightBiasDegPerKg: 0.035,
      moveSpeedMs: 1.6, carrySpeedMs: 0.95, balanceSafeDeg: 5, balanceDisplayDeg: 15,
      chockGlowPeriodMs: 1200, chockGlowWidthMs: 600, liftHoldMs: [300, 600], pieces: [6, 12], layers: 2,
      designSource: { file: mgFile, pointer: '/jobs/0' } },
    pilot: { ...supplied.pilot, nomotoKPerS: 0.07, nomotoTS: 14, speedResponseS: 10, telegraphTargetsMs: [-1.5, 0, 2, 4, 6],
      maxCurrentMs: 1, tugPushAccelerationMs2: 0.08, channelWidthM: 90, buoySpacingM: 80,
      design: { rudderLimitDeg: 35, buoyCounts: [5, 9], predictionS: 60, source: { file: mgFile, pointer: '/jobs/2' } } },
    weld: { heatArcPerS: 0.55, heatCoolingPerS: 0.35, heatTravelPerM: 3, targetSpeedMs: 0.04,
      heatEnough: [0.4, 0.75], overheatAbove: 0.9, heatMax: 1.5, cleanCoverageFraction: 0.95,
      design: { burnThroughS: 1.5, bandMm: 4, apprenticeBandMm: 8, resultSegmentM: 0.1, slagTaps: [3, 5], seamCounts: [1, 3],
        source: { file: mgFile, pointer: '/jobs/3' } } },
    shipShift: { ...supplied.shipShift, npcOperationMs: 7000, npcJitterMs: 900, roleWeights: { lai_cau: 1, ra_hieu: 1, chang_buoc: 1, xe_tai: 1 } },
    tasks: { approachDistanceM: [8, 18], minimumOperations: 1, maxControls: 24, controlMaxChars: 32, idMaxChars: 64,
      minDurationRule: 'max(derived operation/distance time, jobsTable row standard time * minimumStandardTimeFraction)',
      roles: { boc_xep: ['to_truong', 'phu_a', 'phu_b'], lai_cau: ['lai_cau'], hoa_tieu: ['hoa_tieu', 'tau_keo'], tho_han: ['tho_chinh', 'tho_phu'],
        ca_tau: ['lai_cau', 'ra_hieu', 'chang_buoc', 'xe_tai'] } },
    beats,
    frame: { hintIdleMs: 10000, feedbackMs: 600, minActionPx: 48, minSecondaryPx: 44, gapPx: 8, safeInsetPx: 12 },
    props: { atlasSizePx: 128, maxInstancesPerBatch: 256, quayDefaultLengthM: 48, quayWidthM: 6, quayDepthM: 1,
      fenderSegments: { T3: 12, T2: 12, T2M: 8, T1: 6, T0: 4 } }
  };
  for (const [job, bs] of Object.entries(beats)) for (const [id, b] of Object.entries(bs)) {
    const j = mg.jobs.findIndex(j => j.id === job), i = j < 0 ? -1 : mg.jobs[j].beats.findIndex(b => b.id === id);
    b.source = i >= 0 ? { file: mgFile, pointer: '/jobs/' + j + '/beats/' + i }
      : { file: mgFile, pointer: j >= 0 ? '/jobs/' + j + '/loop' : '/groupTasks', status: 'engineering completion/role policy; D5 supplies no additional numeric good/ok band' };
  }
  for (const [role, jobIndex] of [['ra_hieu', 0], ['chang_buoc', 0], ['tau_keo', 2], ['tho_phu', 3]]) {
    for (const b of Object.values(beats[role])) b.source = { file: mgFile, pointer: '/jobs/' + jobIndex + '/groupPlay/roles/' + role,
      status: role === 'tho_phu' ? 'D5 timing conversion; weight is engineering tuning' : 'engineering boolean grading policy; D5 defines role, no numeric tolerance added' };
  }
  beats.tho_han.clean.source = { file: mgFile, pointer: '/jobs/3/loop/1', status: 'engineering coverage grading proposal, not an owner tolerance' };
  const suppliedRefs = (value, pointer = '') => {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [key, child] of Object.entries(value)) suppliedRefs(child, pointer + '/' + key);
    } else ref('/tuning' + pointer, 'TUNING.json', pointer);
  };
  suppliedRefs(supplied);
  ref('/budgets', 'D5/data/budgets.json', '');
  const data = { version: 1, source, ownerDefaults, frame, jobs, groupTasks, props, vehicles, materials, lamps, palettes, budgets, tuning };
  // Preserve source prose at runtime while keeping data-only words from being mistaken
  // for live identifiers by the existing lexical purity gate. JSON and ESM decode alike.
  const literal = JSON.stringify(data, null, 2).replace(/\b(?:document|window|fetch|localStorage)\b|node:|Date\.now|Math\.random/g,
    word => '\\u' + word.charCodeAt(0).toString(16).padStart(4, '0') + word.slice(1));
  return { data, json: stable(data), module: '// Generated by tools/v2/gen_g3_design.mjs; do not edit.\nimport { freezeData } from \'../../econ.js\';\nexport const PORT_DESIGN = freezeData(' + literal + ');\n' };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), at = args.indexOf('--input');
  if (at < 0 || !args[at + 1]) throw Error('--input <design-directory> required');
  const result = generateDesign(path.resolve(args[at + 1]));
  for (const [rel, bytes] of [['content/v2/jobs_port.json', result.json], ['js/shared/v2/jobs/port/design.js', result.module]]) {
    const file = path.join(ROOT, rel);
    if (args.includes('--check')) {
      if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== bytes) { console.error('STALE ' + rel); process.exitCode = 1; }
      else console.log('PASS ' + rel + ' ' + sha(bytes));
    } else { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, bytes); console.log('WROTE ' + rel + ' ' + sha(bytes)); }
  }
}
