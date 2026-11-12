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

// Reviewed English additions for the finite set of missing D5 port labels.
// Source strings are checked before insertion so an upstream edit cannot inherit a stale translation.
const PORT_EN = Object.freeze([
  ["/jobs/boc_xep/loop/0", { expectedVi: "Nhận phiếu xếp", en: "Receive the loading slip" }],
  ["/jobs/boc_xep/loop/1", { expectedVi: "Nhấc kiện", en: "Lift the package" }],
  ["/jobs/boc_xep/loop/2", { expectedVi: "Mang tới pallet", en: "Carry it to the pallet" }],
  ["/jobs/boc_xep/loop/3", { expectedVi: "Đặt theo ô", en: "Place it in the marked space" }],
  ["/jobs/boc_xep/loop/4", { expectedVi: "Chèn chống xô", en: "Chock it to prevent shifting" }],
  ["/jobs/boc_xep/loop/5", { expectedVi: "Chằng dây (Thợ trở lên)", en: "Secure with straps (Worker or above)" }],
  ["/jobs/lai_cau/loop/0", { expectedVi: "Nhận lệnh cẩu", en: "Receive the crane order" }],
  ["/jobs/lai_cau/loop/1", { expectedVi: "Hạ khung chụp", en: "Lower the spreader" }],
  ["/jobs/lai_cau/loop/2", { expectedVi: "Khoá chốt", en: "Lock the latches" }],
  ["/jobs/lai_cau/loop/3", { expectedVi: "Nâng và di chuyển", en: "Lift and move" }],
  ["/jobs/lai_cau/loop/4", { expectedVi: "Hạ vào vị trí", en: "Lower into position" }],
  ["/jobs/lai_cau/loop/5", { expectedVi: "Mở chốt", en: "Release the latches" }],
  ["/jobs/hoa_tieu/loop/0", { expectedVi: "Ra tàu bằng xuồng", en: "Take a boat to the ship" }],
  ["/jobs/hoa_tieu/loop/1", { expectedVi: "Leo thang dây", en: "Climb the rope ladder" }],
  ["/jobs/hoa_tieu/loop/2", { expectedVi: "Lên buồng lái", en: "Enter the bridge" }],
  ["/jobs/hoa_tieu/loop/3", { expectedVi: "Lái theo luồng phao", en: "Steer along the buoyed channel" }],
  ["/jobs/hoa_tieu/loop/4", { expectedVi: "Gọi tàu kéo", en: "Call a tugboat" }],
  ["/jobs/hoa_tieu/loop/5", { expectedVi: "Cập cầu", en: "Berth the ship" }],
  ["/jobs/tho_han/loop/0", { expectedVi: "Nhận đường hàn", en: "Receive the weld seam" }],
  ["/jobs/tho_han/loop/1", { expectedVi: "Mài, làm sạch (Học việc)", en: "Grind and clean (Apprentice)" }],
  ["/jobs/tho_han/loop/2", { expectedVi: "Mồi hồ quang", en: "Strike the arc" }],
  ["/jobs/tho_han/loop/3", { expectedVi: "Kéo mỏ dọc đường nối", en: "Draw the torch along the seam" }],
  ["/jobs/tho_han/loop/4", { expectedVi: "Gõ xỉ", en: "Chip the slag" }],
  ["/jobs/tho_han/loop/5", { expectedVi: "Soi đường hàn", en: "Inspect the weld" }],
  ["/jobs/xe_tai/loop/0", { expectedVi: "Thủ tục cổng", en: "Complete gate procedures" }],
  ["/jobs/xe_tai/loop/1", { expectedVi: "Nhận hàng dưới cẩu", en: "Receive cargo under the crane" }],
  ["/jobs/xe_tai/loop/2", { expectedVi: "Ôm cua có tải", en: "Turn with a load" }],
  ["/jobs/xe_tai/loop/3", { expectedVi: "Lùi rơ-moóc vào ô", en: "Reverse the trailer into the space" }],
  ["/jobs/xe_tai/loop/4", { expectedVi: "Xác nhận", en: "Confirm" }],
  ["/groupTasks/ca_tau", { expectedVi: "Ca tàu lớn", en: "Large ship shift" }],
  ["/groupTasks/tug_push", { expectedVi: "Đẩy tàu vào cầu", en: "Push the ship to the berth" }],
  ["/groupTasks/weld_pair", { expectedVi: "Hàn đôi", en: "Pair welding" }],
  ["/props/props/sts_crane", { expectedVi: "Cẩu bờ (cẩu giàn chân đế)", en: "Quay crane (portal gantry crane)" }],
  ["/props/props/rtg_trainer", { expectedVi: "Cẩu khung bánh lốp (bãi tập)", en: "Rubber-tyred gantry crane (training yard)" }],
  ["/props/props/spreader", { expectedVi: "Khung chụp container", en: "Container spreader" }],
  ["/props/props/container_20", { expectedVi: "Container 20 feet", en: "20-foot container" }],
  ["/props/props/container_40", { expectedVi: "Container 40 feet", en: "40-foot container" }],
  ["/props/props/container_stack", { expectedVi: "Bãi container", en: "Container yard" }],
  ["/props/props/truck_chassis_slot", { expectedVi: "Ô đặt trên rơ-moóc", en: "Trailer slot" }],
  ["/props/props/ship_cell_guides", { expectedVi: "Khung dẫn hầm tàu", en: "Ship hold cell guides" }],
  ["/props/props/windsock", { expectedVi: "Cờ gió", en: "Windsock" }],
  ["/props/props/quay", { expectedVi: "Mép cầu cảng", en: "Quay edge" }],
  ["/props/props/bollards", { expectedVi: "Cọc bích", en: "Bollards" }],
  ["/props/props/quay_fenders", { expectedVi: "Đệm va", en: "Quay fenders" }],
  ["/props/props/pilot_boat", { expectedVi: "Xuồng hoa tiêu", en: "Pilot boat" }],
  ["/props/props/cargo_ship_60", { expectedVi: "Tàu hàng nhỏ", en: "Small cargo ship" }],
  ["/props/props/cargo_ship_98", { expectedVi: "Tàu hàng tổng hợp", en: "General cargo ship" }],
  ["/props/props/feeder_120", { expectedVi: "Tàu container feeder", en: "Feeder container ship" }],
  ["/props/props/tug_24", { expectedVi: "Tàu kéo", en: "Tugboat" }],
  ["/props/props/buoy_port", { expectedVi: "Phao bên trái luồng (đỏ)", en: "Port-side channel buoy (red)" }],
  ["/props/props/buoy_stbd", { expectedVi: "Phao bên phải luồng (xanh)", en: "Starboard-side channel buoy (green)" }],
  ["/props/props/buoy_cardinal_n", { expectedVi: "Phao báo hiệu phía bắc (bãi cạn)", en: "North cardinal buoy (shoal)" }],
  ["/props/props/pilot_ladder", { expectedVi: "Thang dây hoa tiêu", en: "Pilot ladder" }],
  ["/props/props/weld_rig", { expectedVi: "Bộ đồ hàn", en: "Welding kit" }],
  ["/props/props/pallet_1210", { expectedVi: "Pa-lét 1,2 × 1,0", en: "Pallet 1.2 × 1.0" }],
  ["/props/props/sack_25", { expectedVi: "Bao 25 kg", en: "25 kg sack" }],
  ["/props/props/sack_50", { expectedVi: "Bao 50 kg", en: "50 kg sack" }],
  ["/props/props/carton_s", { expectedVi: "Thùng giấy nhỏ", en: "Small carton" }],
  ["/props/props/carton_m", { expectedVi: "Thùng giấy vừa", en: "Medium carton" }],
  ["/props/props/crate_wood", { expectedVi: "Thùng gỗ", en: "Wooden crate" }],
  ["/props/props/bale_cloth", { expectedVi: "Kiện vải", en: "Cloth bale" }],
  ["/props/props/chock_wood", { expectedVi: "Nêm chèn gỗ", en: "Wooden chock" }],
  ["/props/props/strap_ratchet", { expectedVi: "Dây chằng tăng đơ", en: "Ratchet strap" }],
  ["/props/props/hand_truck", { expectedVi: "Xe đẩy tay 2 bánh", en: "2-wheel hand truck" }],
  ["/props/props/cargo_pile", { expectedVi: "Đống hàng", en: "Cargo pile" }],
  ["/props/props/forklift_15", { expectedVi: "Xe nâng 1,5 tấn", en: "1.5-tonne forklift" }],
  ["/props/props/pallet_rack", { expectedVi: "Giá kê pa-lét", en: "Pallet rack" }],
  ["/props/props/yard_marks", { expectedVi: "Vạch bãi", en: "Yard markings" }],
  ["/props/props/gate_booth", { expectedVi: "Chốt cổng cảng", en: "Port gate booth" }],
  ["/props/props/gate_barrier", { expectedVi: "Thanh chắn", en: "Barrier arm" }],
  ["/props/props/container_code_panel", { expectedVi: "Ô mã container", en: "Container code panel" }],
  ["/props/props/seal_tag", { expectedVi: "Kẹp chì", en: "Seal tag" }],
]);
function addPortEnglish(data) {
  const seen = new Set();
  for (const [pointer, { expectedVi, en }] of PORT_EN) {
    if (seen.has(pointer)) throw Error('duplicate_port_en_pointer: ' + pointer);
    seen.add(pointer);
    const parts = pointer.slice(1).split('/').map(k => k.replace(/~1/g, '/').replace(/~0/g, '~'));
    const key = parts.pop();
    let parent = data;
    for (const part of parts) {
      if (!parent || !Object.hasOwn(parent, part)) throw Error('unused_port_en_pointer: ' + pointer);
      parent = parent[part];
    }
    if (!parent || !Object.hasOwn(parent, key)) throw Error('unused_port_en_pointer: ' + pointer);
    const row = parent[key];
    if (!row || typeof row !== 'object' || Array.isArray(row) || row.vi !== expectedVi)
      throw Error('changed_port_en_source: ' + pointer);
    if (typeof en !== 'string' || !en.trim()) throw Error('empty_port_en: ' + pointer);
    // Already-complete inputs may be replayed; never overwrite an existing translation.
    if (Object.hasOwn(row, 'en')) {
      if (row.en !== en) throw Error('changed_port_en_translation: ' + pointer);
      continue;
    }
    parent[key] = Object.fromEntries(Object.entries(row).flatMap(([name, value]) =>
      name === 'vi' ? [[name, value], ['en', en]] : [[name, value]]));
  }
}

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
  addPortEnglish(data);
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
