#!/usr/bin/env node
// Offline D5 projection. Nothing in this tool is imported by a browser rule.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const HEADER = '// SINH TỰ ĐỘNG bởi tools/v2/gen_g6_design.mjs — ĐỪNG SỬA TAY.\n';
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const json = value => JSON.stringify(value, null, 2) + '\n';
const clone = value => JSON.parse(JSON.stringify(value));
const NUM = '(\\d+(?:[.,]\\d+)?)';
const has = (value, key) => Object.hasOwn(value, key);
const fail = (source, message) => { throw new Error(`${source.file}#${source.pointer}: ${message}`); };
// Immutable G6a facts, as consumed by NX128. Later map/water authoring is a
// separate projection update, not part of the RGCLEAN3b wording change.
const AUTHORING_COMMIT = 'c77bdf3495f90a2ba839ac80c8a05d753ca75177';
const AUTHORING_INPUTS = Object.freeze({
  'js/mapdata.js': 'd46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0',
  'js/shared/fish_spots.js': '6eeae5b92d9bc91f43f2ea190663a2b9baea6624a15a1ec70ef73182958f7e4b',
});

// These are the missing service pairs in the authored pack and provisional musician row.
const SERVICE_EN = [
  ["/rows/0/loop/0", { expectedVi: "Nhận đơn có đề", en: "Receive a photo assignment with a brief" }],
  ["/rows/0/loop/1", { expectedVi: "Tới chỗ chụp", en: "Go to the photo location" }],
  ["/rows/0/loop/2", { expectedVi: "Xếp dáng khách", en: "Pose the client" }],
  ["/rows/0/loop/3", { expectedVi: "Chọn chỗ đứng, tiêu cự, canh khung", en: "Choose position, focal length, and framing" }],
  ["/rows/0/loop/4", { expectedVi: "Bấm máy (tối đa 5 kiểu)", en: "Take photos (up to 5 shots)" }],
  ["/rows/0/loop/5", { expectedVi: "Chọn ảnh giao khách", en: "Choose a photo to deliver" }],
  ["/rows/1/loop/0", { expectedVi: "Đón đoàn", en: "Meet the group" }],
  ["/rows/1/loop/1", { expectedVi: "Đi theo tuyến", en: "Follow the route" }],
  ["/rows/1/loop/2", { expectedVi: "Giữ đoàn", en: "Keep the group together" }],
  ["/rows/1/loop/3", { expectedVi: "Kể chuyện ở điểm dừng", en: "Tell a story at the stop" }],
  ["/rows/1/loop/4", { expectedVi: "Trả lời câu hỏi", en: "Answer questions" }],
  ["/rows/1/loop/5", { expectedVi: "Về điểm cuối, nhận boa", en: "Reach the final stop and receive a tip" }],
  ["/rows/2/loop/0", { expectedVi: "Nghe tiếng máy, xem triệu chứng", en: "Listen to the engine and check symptoms" }],
  ["/rows/2/loop/1", { expectedVi: "Chọn chỗ hỏng", en: "Choose the faulty part" }],
  ["/rows/2/loop/2", { expectedVi: "Tháo theo thứ tự", en: "Disassemble in order" }],
  ["/rows/2/loop/3", { expectedVi: "Thay / sửa", en: "Replace / repair" }],
  ["/rows/2/loop/4", { expectedVi: "Lắp lại, siết đúng lực", en: "Reassemble and tighten to the correct torque" }],
  ["/rows/2/loop/5", { expectedVi: "Chạy thử", en: "Run a test" }],
  ["/rows/3/loop/0", { expectedVi: "Bày hàng", en: "Display the goods" }],
  ["/rows/3/loop/1", { expectedVi: "Chào khách", en: "Greet customers" }],
  ["/rows/3/loop/2", { expectedVi: "Mặc cả", en: "Bargain" }],
  ["/rows/3/loop/3", { expectedVi: "Cân", en: "Weigh" }],
  ["/rows/3/loop/4", { expectedVi: "Gói, thu tiền", en: "Pack and collect payment" }],
  ["/rows/4/loop/0", { expectedVi: "Đọc nước", en: "Read the water" }],
  ["/rows/4/loop/1", { expectedVi: "Câu (giữ cơ chế cũ)", en: "Fish (keep the existing mechanics)" }],
  ["/rows/4/loop/2", { expectedVi: "Quăng chài", en: "Cast the net" }],
  ["/rows/4/loop/3", { expectedVi: "Chờ chài chìm", en: "Wait for the net to sink" }],
  ["/rows/4/loop/4", { expectedVi: "Kéo thu, gỡ cá", en: "Haul in the net and remove the fish" }],
  ["/rows/4/loop/5", { expectedVi: "Kéo lưới đêm (Thợ cả, 2–4 người)", en: "Haul the night net (Foreperson, 2–4 people)" }],
  ["/rows/5/loop/0", { expectedVi: "Gõ theo nhịp", en: "Tap to the rhythm" }],
  ["/rows/5/loop/1", { expectedVi: "Cất đàn", en: "Put away the instrument" }],
  ["/props/reflector_disc", { expectedVi: "Tấm hắt sáng", en: "Light reflector" }],
  ["/props/pose_marks", { expectedVi: "Dấu đứng", en: "Standing marks" }],
  ["/props/guide_flag", { expectedVi: "Cờ dẫn đoàn", en: "Tour guide flag" }],
  ["/props/stop_marker", { expectedVi: "Vòng điểm dừng", en: "Stop marker ring" }],
  ["/props/moto_on_stand", { expectedVi: "Xe máy trên chân chống", en: "Motorbike on a stand" }],
  ["/props/car_on_lift", { expectedVi: "Ô tô trên cầu nâng", en: "Car on a lift" }],
  ["/props/parts_tray", { expectedVi: "Khay đồ", en: "Parts tray" }],
  ["/props/torque_wrench", { expectedVi: "Cần siết lực", en: "Torque wrench" }],
  ["/props/socket_set", { expectedVi: "Bộ khẩu", en: "Socket set" }],
  ["/props/water_basin", { expectedVi: "Chậu nước tìm lỗ", en: "Water basin for finding holes" }],
  ["/props/tube_patch_kit", { expectedVi: "Bộ vá săm", en: "Inner tube patch kit" }],
  ["/props/air_hose", { expectedVi: "Vòi bơm", en: "Air hose" }],
  ["/props/spare_parts", { expectedVi: "Linh kiện thay", en: "Spare parts" }],
  ["/props/scale_dial", { expectedVi: "Cân đồng hồ", en: "Dial scale" }],
  ["/props/plastic_bags", { expectedVi: "Túi ni-lông", en: "Plastic bags" }],
  ["/props/price_slate", { expectedVi: "Bảng giá nhỏ", en: "Small price board" }],
  ["/props/cast_net", { expectedVi: "Chài", en: "Cast net" }],
  ["/props/night_net", { expectedVi: "Lưới đêm", en: "Night net" }],
  ["/props/storm_lantern", { expectedVi: "Đèn bão", en: "Storm lantern" }],
  ["/props/wooden_river_boat", { expectedVi: "thuyền gỗ", en: "wooden river boat" }],
  ["/props/fish_basket", { expectedVi: "Giỏ cá", en: "Fish basket" }],
  ["/props/bait_tin", { expectedVi: "Hộp mồi", en: "Bait tin" }],
  ["/props/water_cues", { expectedVi: "Dấu hiệu đàn cá", en: "Signs of a fish school" }],
  ["/groupTasks/tour_photo", { expectedVi: "Tour có thợ ảnh", en: "Tour with a photographer" }],
  ["/groupTasks/stall_pair", { expectedVi: "Sạp hai người", en: "Two-person stall" }],
  ["/groupTasks/night_net", { expectedVi: "Kéo lưới đêm", en: "Haul the night net" }],
];

/** Add only reviewed translations, refusing drift and unconsumed pointers. */
export function applyServiceTranslations(value, entries = SERVICE_EN) {
  const translations = new Map();
  for (const [pointer, pair] of entries) {
    if (typeof pointer !== 'string' || !/^(?:\/(?:[^~/]|~[01])*)+$/.test(pointer) ||
        !pair || typeof pair.expectedVi !== 'string' || typeof pair.en !== 'string' || !pair.en.trim()) {
      throw Error(`Invalid service translation: ${pointer}`);
    }
    if (translations.has(pointer)) throw Error(`Duplicate service translation pointer: ${pointer}`);
    translations.set(pointer, pair);
  }
  const used = new Set();
  const pointerKey = key => String(key).replaceAll('~', '~0').replaceAll('/', '~1');
  function visit(node, pointer) {
    if (Array.isArray(node)) return node.map((child, i) => visit(child, `${pointer}/${i}`));
    if (!node || typeof node !== 'object') return node;
    const pair = translations.get(pointer);
    if (pair) {
      if (node.vi !== pair.expectedVi || Object.hasOwn(node, 'en')) {
        throw Error(`Service translation source drift: ${pointer}`);
      }
      used.add(pointer);
    }
    const fields = [];
    for (const [key, child] of Object.entries(node)) {
      fields.push([key, visit(child, `${pointer}/${pointerKey(key)}`)]);
      if (pair && key === 'vi') fields.push(['en', pair.en]);
    }
    return Object.fromEntries(fields);
  }
  const result = visit(value, '');
  const unused = [...translations.keys()].filter(pointer => !used.has(pointer));
  if (unused.length) throw Error(`Unused service translation pointers: ${unused.join(', ')}`);
  return result;
}

/** Parse the complete grammar of D5 service tol strings. Full-string matches only. */
export function parseTolerance(raw, source) {
  if (typeof raw !== 'string') fail(source, 'unparseable tolerance (expected text)');
  const operands = [], predicates = [];
  const number = (name, token, unit, scale = 1) => {
    if (!/^\d+(?:[.,]\d+)?$/.test(token)) fail(source, `unparsed numeric operand ${token}`);
    const value = Number(token.replace(',', '.')) * scale;
    if (!Number.isFinite(value)) fail(source, `nonfinite operand ${token}`);
    operands.push({ name, raw: token, value, unit, source }); return value;
  };
  const pred = (op, metric, value, extra = {}) => predicates.push({ op, metric, ...(value === undefined ? {} : { value }), ...extra, source });
  let m;
  if ((m = raw.match(new RegExp(`^all brief rows \\+ subject ${NUM}[–-]${NUM} % \\+ horizon ±${NUM}°$`)))) {
    pred('truthy', 'allBriefRows');
    pred('between', 'subjectFill', undefined, { min: number('subjectMin', m[1], 'ratio', .01), max: number('subjectMax', m[2], 'ratio', .01) });
    pred('abs_lte', 'horizonDeg', number('horizonDeg', m[3], 'degrees'));
  } else if (raw === 'subject + time rows') { pred('truthy', 'subjectRow'); pred('truthy', 'timeRow');
  } else if (raw === 'entry tagged for this stop') pred('truthy', 'taggedStop');
  else if (raw === 'same zone') pred('truthy', 'sameZone');
  else if ((m = raw.match(new RegExp(`^all inside ring within ${NUM} s$`)))) {
    pred('truthy', 'allInsideRing'); pred('lte', 'gatherMs', number('gatherMs', m[1], 'ms', 1000));
  } else if (raw === 'right part first try' || raw === 'second try') {
    const value = raw === 'second try' ? 2 : 1;
    operands.push({ name: 'attempt', raw: raw === 'second try' ? 'second' : 'first', value, unit: 'ordinal', source });
    pred('eq', 'attempt', value); pred('truthy', 'rightPart');
  } else if ((m = raw.match(new RegExp(`^arc centre ±${NUM}°$`)))) pred('abs_lte', 'torqueErrorDeg', number('torqueErrorDeg', m[1], 'degrees'));
  else if (raw === 'inside the arc') pred('truthy', 'insideArc');
  else if ((m = raw.match(new RegExp(`^price in the top ${NUM} % of the band and mood ≥ Phân vân$`)))) {
    const top = number('topBandFraction', m[1], 'ratio', .01);
    if (top > 1) fail(source, 'top-band fraction outside [0,1]');
    pred('gte', 'priceBand', 1 - top);
    pred('enum_gte', 'mood', 'phan_van', { order: ['bo_di', 'ngai', 'phan_van', 'thich', 'vui'] });
  } else if (raw === 'deal made') pred('truthy', 'dealMade');
  else if ((m = raw.match(new RegExp(`^±${NUM} %$`)))) pred('abs_lte', 'relativeWeightError', number('relativeWeightError', m[1], 'ratio', .01));
  else if ((m = raw.match(new RegExp(`^${NUM}[–-]${NUM} %$`)))) pred('between', 'powerRatio', undefined, { min: number('powerMin', m[1], 'ratio', .01), max: number('powerMax', m[2], 'ratio', .01) });
  else if ((m = raw.match(new RegExp(`^±${NUM} ms → spread ≥ ${NUM} round$`)))) {
    pred('abs_lte', 'timingErrorMs', number('timingErrorMs', m[1], 'ms'));
    pred('gte', 'spreadRatio', number('spreadRatio', m[2], 'ratio'));
  } else if ((m = raw.match(new RegExp(`^±${NUM} ms(?: in sync)?$`)))) pred('abs_lte', 'timingErrorMs', number('timingErrorMs', m[1], 'ms'));
  else fail(source, `unparseable D5 tolerance: ${JSON.stringify(raw)}`);
  for (const p of predicates) if (p.op === 'between' && p.min > p.max) fail(source, 'reversed tolerance range');
  return { raw, source, predicates, operands };
}

export function assertRiverIcon({ id, icon, mappedIcon, d2Ids, gapIds, reserved }) {
  if (reserved.includes(icon)) throw Error(`Reserved sea icon forbidden: ${id}/${icon}`);
  if (icon !== mappedIcon || (!d2Ids.includes(icon) && !gapIds.includes(icon))) throw Error(`Missing/mismatched river icon: ${id}/${icon}`);
  return true;
}

/** Check all outputs before any write; --check reports missing AND byte drift. */
export function verifyOutputs(outputs, { root, check }) {
  const missing = [], drift = [];
  for (const [rel, bytes] of outputs) {
    const file = path.join(root, rel);
    if (!fs.existsSync(file)) missing.push(rel);
    else if (!fs.readFileSync(file).equals(Buffer.from(bytes))) drift.push(rel);
  }
  if (check) {
    if (missing.length || drift.length) throw Error([missing.length ? `missing: ${missing.join(', ')}` : '', drift.length ? `drift: ${drift.join(', ')}` : ''].filter(Boolean).join('; '));
    return;
  }
  for (const [rel, bytes] of outputs) {
    const file = path.join(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    // Stable content also keeps mtimes stable on a no-op generation.
    if (!fs.existsSync(file) || !fs.readFileSync(file).equals(Buffer.from(bytes))) fs.writeFileSync(file, bytes);
  }
}

function envelope(body) {
  return { version: 1, owner: 'G6', schema: Object.fromEntries(Object.entries(body).map(([key, value]) => [key, Array.isArray(value) ? 'array' : typeof value])), rowOwners: { rows: 'G6', sources: 'respective source owners', proposals: 'G6 proposal; editable, not owner decision' }, ...body };
}

const fishFile = 'content/v2/fish.json';
const notebookFile = 'content/v2/so/ca.json';
const indexFile = 'content/v2/so_index.json';

function riverSpecies(design, slot, entry, indexRow, rulesSource, identitySource) {
  if (!design || !entry || design.id !== slot.id || design.soId !== slot.soId || slot.soId !== 'so.ca.' + entry.id
    || slot.water !== entry.water || slot.rare !== entry.rare || slot.legacy !== entry.legacy
    || indexRow?.interimId !== entry.id || indexRow.unlockKind !== 'fish' || !indexRow.countsTowardProgress
    || !/^[A-Z][a-z]+ [a-z]+$/.test(slot.scientificName)
    || ['vi', 'en'].some(lang => !slot.name[lang] || slot.name[lang] !== entry.name[lang]
      || slot.name[lang] !== entry.title[lang] || slot.name[lang] !== indexRow.title[lang])) {
    throw Error('Fish/Sổ species mismatch: ' + slot.id);
  }
  const { id, soId, weightG, art, look, mesh, tex, icon, source, weightStatus } = design;
  const catchRules = { water: entry.water, bestPeriods: entry.bestPeriods, bestWeather: entry.bestWeather };
  return { id, soId, rare: slot.rare, weightG, catchRules, art, look, mesh, tex, icon, price: slot.legacy ? slot.price : null,
    source, rulesSource, identitySource, weightStatus, scientificName: slot.scientificName };
}

function checkRiverSpecies(rows) {
  for (const key of ['id', 'soId', 'scientificName']) {
    if (rows.length !== 16 || new Set(rows.map(row => row[key])).size !== 16) throw Error('Expected sixteen distinct river ' + key);
  }
}

function runtimeCode(runtime, fishRows, tourEntries) {
  return `${HEADER}import { freezeData } from '../../econ.js';\nexport const SERVICE_DESIGN = freezeData(${JSON.stringify(runtime)});\nexport const RIVER_FISH = freezeData(${JSON.stringify(fishRows)});\nexport const TOUR_ENTRIES = freezeData(${JSON.stringify(tourEntries)});\n`;
}

// A notebook edit needs only the published D5 art/geometry and the three live G0/G13 tables.
// Use the full --input path when changing the D5 design itself.
async function refreshRiver() {
  const read = file => fs.readFileSync(path.join(ROOT, file));
  const river = JSON.parse(read('content/v2/fish_river.json'));
  const service = JSON.parse(read('content/v2/jobs_service.json'));
  const { SERVICE_DESIGN, TOUR_ENTRIES } = await import('../../js/shared/v2/jobs/service/design.js');
  const updatedSources = {};
  function content(file) {
    const bytes = read(file);
    updatedSources['repo:' + file] = { sha256: sha(bytes) };
    return JSON.parse(bytes);
  }
  const fish = content(fishFile), notebook = content(notebookFile), index = content(indexFile);
  const ref = (file, pointer) => ({ file: 'repo:' + file, pointer, ...updatedSources['repo:' + file] });
  const media = new Map(river.rows.map(row => [row.id, row]));
  if (media.size !== 16 || river.rows.length !== 16) throw Error('Expected sixteen D5 river slots');
  const rows = fish.rows.map((slot, i) => {
    const j = notebook.entries.findIndex(entry => 'so.ca.' + entry.id === slot.soId);
    return riverSpecies(media.get(slot.id), slot, notebook.entries[j], index.rows.find(row => row.id === slot.soId),
      ref(notebookFile, '/entries/' + j), ref(fishFile, '/rows/' + i));
  });
  checkRiverSpecies(rows);
  const withSources = table => ({ ...table, sources: { ...table.sources, ...updatedSources } });
  return new Map([
    ['content/v2/jobs_service.json', Buffer.from(json(withSources(service)))],
    ['content/v2/fish_river.json', Buffer.from(json(withSources({ ...river, rows })))],
    ['js/shared/v2/jobs/service/design.js', Buffer.from(runtimeCode(withSources(SERVICE_DESIGN), rows, TOUR_ENTRIES))],
  ]);
}

export function buildDesign({ input, root = ROOT }) {
  input = path.resolve(input); root = path.resolve(root);
  const outputs = new Map(), sources = {};
  const index = JSON.parse(fs.readFileSync(path.join(input, 'SOURCE_INDEX.json'), 'utf8'));
  const declared = new Map(index.files.map(row => [row.file, row]));
  // Verify the entire pack, even unused inputs, without shell execution or downloads.
  const sums = fs.readFileSync(path.join(input, 'SHA256SUMS'), 'utf8').trim().split(/\r?\n/);
  for (const line of sums) {
    const m = line.match(/^([a-f0-9]{64})\s+\*?(.+)$/);
    if (!m || m[2].split(/[\\/]/).includes('..') || path.isAbsolute(m[2])) throw Error('Invalid SHA256SUMS entry');
    const file = path.join(input, m[2]);
    if (!fs.existsSync(file) || sha(fs.readFileSync(file)) !== m[1]) throw Error(`input hash mismatch: ${m[2]}`);
  }
  function read(file, repo = false) {
    const bytes = repo && has(AUTHORING_INPUTS, file)
      ? execFileSync('git', ['-C', root, 'show', `${AUTHORING_COMMIT}:${file}`], { timeout: 30000, maxBuffer: 32 * 1024 * 1024 })
      : fs.readFileSync(path.join(repo ? root : input, file));
    if (repo && has(AUTHORING_INPUTS, file) && sha(bytes) !== AUTHORING_INPUTS[file]) throw Error(`authoring hash mismatch: ${file}`);
    const key = repo ? `repo:${file}` : file;
    sources[key] = { sha256: sha(bytes), ...(declared.has(file) && !repo ? { upstreamSha256: declared.get(file).sourceSha256, selection: declared.get(file).pointers || declared.get(file).mode } : {}) };
    return bytes;
  }
  const data = file => JSON.parse(read(file));
  const repoData = file => JSON.parse(read(file, true));
  const ref = (file, pointer, repo = false) => ({ file: repo ? `repo:${file}` : file, pointer, sha256: sources[repo ? `repo:${file}` : file].sha256 });
  read('SOURCE_INDEX.json'); read('SHA256SUMS'); read('APPROACH_G6.md'); read('D5/SERVICE_EXTRACT.md'); read('plans/OWNER_UPDATE.md');
  const d5 = data('D5/data/minigames.json'), fishD5 = data('D5/data/fish.json');
  const propsD5 = data('D5/data/job_props.json'), port = data('D5/data/port_props.json');
  const ids = data('D5/data/id_map.json'), icons = data('D5/data/icons_d5.json');
  const budgets = data('D5/data/budgets.json'), sounds = data('D5/data/sound_cues.json');
  const gaps = data('D5/data/d2_icons_add.json'), d2 = data('D2/icons.json');
  const activities = data('activities3d/fish/fish.json');
  const jobs = repoData('content/v2/jobs.json'), fish = repoData(fishFile);
  const ca = repoData(notebookFile), buildings = repoData('content/v2/so/cong_trinh.json'), stories = repoData('content/v2/so/chuyen_cu.json');
  const soIndex = repoData(indexFile);
  const sourceLookup = (page, interimId) => {
    const matches = soIndex.rows.filter(r => r.interimId === interimId && r.interimFile === `content/v2/so/${page}.json`);
    if (matches.length !== 1) throw Error(`Sổ namespace mismatch: ${page}/${interimId}`);
    return matches[0].id;
  };
  // Evaluate only the static data declarations. Never import landmarks/renderer code.
  const mapText = read('js/mapdata.js', true).toString();
  const map = {};
  for (const name of ['LM', 'LM_FACE', 'EXTRAS']) {
    const match = mapText.match(new RegExp(`^export const ${name} = (.+);$`, 'm'));
    if (!match) throw Error(`Cannot extract map data ${name}`);
    map[name] = JSON.parse(match[1]);
  }
  const landmarkText = read('js/landmarks.js', true).toString();
  const end = landmarkText.indexOf('\n];', landmarkText.indexOf('export const LANDMARKS'));
  if (end < 0) throw Error('Unparseable LANDMARKS data boundary');
  const landmarkData = landmarkText.slice(0, end + 3).replace(/^import[^\n]*\n/gm, '').replace('export const LANDMARKS', 'const LANDMARKS');
  const landmarks = clone(vm.runInNewContext(`${landmarkData}\nLANDMARKS.map(({id,x,z,name})=>({id,x,z,name}))`, map, { timeout: 1000 }));
  if (landmarks.some(l => typeof l.id !== 'string' || !Number.isFinite(l.x) || !Number.isFinite(l.z) || !l.name?.vi)) throw Error('Invalid LANDMARKS facts');
  const nearText = read('js/shared/v2/story/places.js', true).toString();
  const nearMatch = nearText.match(/export const NEAR_LANDMARKS = freezeData\((\{[\s\S]*?\})\);/);
  if (!nearMatch) throw Error('Unparseable NEAR_LANDMARKS');
  const near = clone(vm.runInNewContext(`(${nearMatch[1]})`, {}, { timeout: 1000 }));
  const listDeclaration = (file, name) => {
    const text = read(file, true).toString();
    const start = text.indexOf(`export const ${name} = Object.freeze([`);
    const stop = text.indexOf('\n]);', start);
    if (start < 0 || stop < 0) throw Error(`Unparseable ${name}`);
    const literal = text.slice(start, stop + 4).replace(`export const ${name} = `, '');
    return clone(vm.runInNewContext(literal, {}, { timeout: 1000 }));
  };
  const checkins = listDeclaration('js/shared/life2.js', 'CHECKINS').map(({ id, x, z, night = false }) => ({ id, x, z, night }));
  const fishingSpots = listDeclaration('js/shared/fish_spots.js', 'FISHING_SPOTS').map(({ id, x, z, water, kind, cx, cz, yaw, waterY }) => {
    let pool;
    if (kind === 'lake') pool = ['ho'];
    else if (water === 'Sông Tam Bạc') pool = ['song_tam_bac'];
    else if (water === 'Sông Cấm') pool = ['song_cam', 'cua_song'];
    else if (['Sông Đào Hạ Lý', 'Sông Lạch Tray'].includes(water)) pool = ['song_cam', 'song_tam_bac', 'cua_song'];
    else throw Error(`Unknown fishing-spot water: ${id}/${water}`);
    return { id, x, z, water, kind, cx, cz, yaw, waterY, pool };
  });
  const approachSource = ref('APPROACH_G6.md', '/§5.10');
  const proposal = (value, rationale, pointer = '/§5.10') => ({ status: 'proposal', value, rationale, source: ref('APPROACH_G6.md', pointer) });
  const proposals = {
    gradeValues: proposal({ perfect: 1.25, good: 1, ok: .9, miss: .8, soft_fail: .8 }, 'Cross-group grade contract', '/§3.2b'),
    beatWeights: proposal(1, 'Equal beat weights until design review'),
    catchWeights: proposal({ common: 10, rare: 1, bestPeriodMultiplier: 2, bestWeatherMultiplier: 2 }, 'Relative catch weights'),
    catchesPerShift: proposal([{ below: .9, count: 1 }, { below: 1.05, count: 2 }, { below: 1.2, count: 3 }, { below: null, count: 4 }], 'Final G0 quality selects catch count'),
    dawnDuskExtra: proposal(1, 'Only the job dawn/dusk windows, not every best period'),
    rareLimit: proposal(1, 'At most one rare per shift'),
    periodHours: proposal({ sang_som: [4, 7], sang: [7, 11], trua: [11, 14], chieu: [14, 18], toi: [18, 22] }, 'Half-open hours; uncovered hours have no best-period bonus'),
    weatherMap: proposal({ mua: { states: ['drizzle', 'showers', 'thunderstorm'] }, suong_mu: { states: ['fog'] }, lanh: { states: ['cold'] }, nong: { states: ['humid'] }, nang: { states: ['clear'] }, gio: { minWind: .6 } }, 'World weather aliases'),
    stimulusToleranceMs: proposal(50, 'Consistency tolerance, not a replacement for G0 minimum reaction'),
    marketBands: proposal([0, 1], 'Normalized display-only band; no authored money exists'),
    newFishPrice: proposal(null, 'Records only; not saleable inventory'),
    musicianLook: proposal({ layout: 'T-RHYTHM', lanes: 2, cueLeadMs: 1200, firstTargetMs: 2000, finaleGapMs: 1000, countByRank: { hoc_viec: 32, tho: 48 }, spacingRange: [.7, 1.3] }, 'Provisional rhythm lane; D5 has no musician look', '/§3.3'),
    logEventBytes: proposal(256, 'G2.md:35 upstream promise; authority total limits must be verified by G6f', '/§6'),
  };
  const assetCopies = [];
  const copy = (source, output) => {
    const bytes = read(source);
    const original = declared.get(source);
    if (!original || original.sourceSha256 !== sha(bytes)) throw Error(`Missing asset/source hash mismatch: ${source}`);
    outputs.set(output, bytes);
    assetCopies.push({ source, pointer: '/', output, sha256: sha(bytes) });
    return { path: output, sha256: sha(bytes) };
  };
  const serviceGlyphs = icons.icons.filter(i => /^(pose-|light-|fresh-leaf$|wilt-leaf$)/.test(i.id));
  if (serviceGlyphs.length !== 17) throw Error('Expected 12 pose + 3 light + 2 freshness glyphs');
  for (const icon of serviceGlyphs) copy(`D5/${icon.file}`, `assets/v2/d5/service/${path.basename(icon.file)}`);
  const d2Icons = new Map(d2.icons.map(i => [i.id, i])), gapIcons = new Map(gaps.icons.filter(i => i.group === 'fish').map(i => [i.id, i]));
  const reservedSeaIcons = ids.d2Unused.fish;
  if (reservedSeaIcons.length !== 6 || gapIcons.size !== 6) throw Error('Wrong reserved/gap fish glyph count');
  const riverIcons = Object.values(ids.fish).map(r => r.icon);
  if (new Set(riverIcons).size !== 16) throw Error('Duplicate/missing river icon mappings');
  const fishRows = fish.rows.map((row, i) => {
    const so = ca.entries.find(e => `so.ca.${e.id}` === row.soId);
    const mapping = ids.fish[row.id], authored = fishD5.species.find(s => s.row === row.id);
    if (!mapping || !so || sourceLookup('ca', so.id) !== row.soId || so.water !== row.water || so.rare !== row.rare || mapping.rare !== row.rare) throw Error(`Fish/Sổ/id_map mismatch: ${row.id}`);
    const icon = authored?.icon || mapping.icon;
    assertRiverIcon({ id: row.id, icon, mappedIcon: mapping.icon, d2Ids: [...d2Icons.keys()], gapIds: [...gapIcons.keys()], reserved: reservedSeaIcons });
    if (gapIcons.has(icon) && gapIcons.get(icon).row !== row.id) throw Error(`D5 gap icon row mismatch: ${row.id}/${icon}`);
    let art, weightG, look, mesh, tex, source;
    if (row.legacy) {
      if (authored) throw Error(`D5 overrides legacy ${row.id}`);
      const a = activities.species.find(s => s.itemId === row.id && s.existingItem);
      if (!a) throw Error(`Missing legacy design: ${row.id}`);
      const file = `assets/uikit/activities/fish/fish-${a.id}-256.png`;
      art = { path: file, sha256: sha(read(file, true)), readOnly: true };
      weightG = a.weightG; look = { lengthCm: a.lengthCm, weightG };
      mesh = { module: 'js/hobby/fish_mesh.js', owner: 'legacy', readOnly: true };
      tex = { module: 'js/hobby/fish_mesh.js', owner: 'legacy', readOnly: true };
      source = ref('activities3d/fish/fish.json', `/species/${activities.species.indexOf(a)}`);
    } else {
      if (!authored || authored.soId !== row.soId || authored.rare !== row.rare || authored.water !== row.water || authored.slot !== row.slot) throw Error(`D5 fish identity mismatch: ${row.id}`);
      if (authored.illustration.png256 !== `assets/fish/fish-${row.id}-256.png`) throw Error(`D5 fish asset id mismatch: ${row.id}`);
      art = copy(`D5/${authored.illustration.png256}`, `assets/v2/d5/fish/${path.basename(authored.illustration.png256)}`);
      ({ look, mesh, tex } = authored); weightG = look.weightG;
      source = ref('D5/data/fish.json', `/species/${fishD5.species.indexOf(authored)}`);
    }
    if (!Array.isArray(weightG) || weightG.length !== 2 || weightG.some(n => !Number.isSafeInteger(n) || n <= 0) || weightG[0] > weightG[1]) throw Error(`Invalid fish weight: ${row.id}`);
    const glyph = d2Icons.get(icon) || gapIcons.get(icon);
    return riverSpecies({ id: row.id, soId: row.soId, weightG, art, look, mesh, tex,
      icon: { id: icon, symbol: glyph.symbol, sprite: 'assets/v2/d2-icons.svg', owner: gapIcons.has(icon) ? 'G16a/D5-gap' : 'G16a/D2', pendingMerge: true },
      source, weightStatus: 'design range; not survey data or owner economy' },
      row, so, soIndex.rows.find(r => r.id === row.soId), ref(notebookFile, `/entries/${ca.entries.indexOf(so)}`, true), ref(fishFile, `/rows/${i}`, true));
  });
  checkRiverSpecies(fishRows);
  if (fishRows.filter(r => r.rare).length !== 4 || fishD5.species.length !== 12) throw Error('River species count mismatch');
  const serviceIds = ['chup_anh', 'huong_dan', 'sua_xe', 'ban_hang_cho', 'ngu_dan_song'];
  if (d5.jobs.length !== serviceIds.length || serviceIds.some(id => !d5.jobs.some(j => j.id === id))) throw Error('D5 service job id mismatch');
  const rows = d5.jobs.map((authored, i) => {
    const { layoutSvg, ...rest } = authored;
    const base = jobs.rows.find(j => j.id === authored.id);
    if (!base || base.group !== 'service' || ids.jobs[authored.id]?.icon !== authored.icon) throw Error(`D5 job/id_map mismatch: ${authored.id}`);
    if (!d5.frame.layouts[authored.controls.touch.layout] || !d2Icons.has(authored.icon)) throw Error(`Missing D5 layout/icon: ${authored.id}`);
    for (const p of authored.props) if (!has(propsD5.props, p)) throw Error(`Missing prop: ${authored.id}/${p}`);
    for (const id of authored.sfx) if (!sounds.cues.some(s => s.id === id)) throw Error(`Missing sound brief: ${authored.id}/${id}`);
    const file = `D5/${authored.layoutSvg}`, layoutBytes = read(file);
    const referencePng = `D5/reference/${authored.id}.png`; read(referencePng);
    const beats = authored.beats.map((beat, k) => ({ ...beat, tolerances: Object.fromEntries(Object.entries(beat.tol || {}).map(([grade, text]) => [grade, parseTolerance(text, ref('D5/data/minigames.json', `/jobs/${i}/beats/${k}/tol/${grade}`))])), weight: proposal(1, 'Equal weight until design review'), source: ref('D5/data/minigames.json', `/jobs/${i}/beats/${k}`) }));
    return { ...rest, rankCap: base.rankCap, venueKind: base.venueKind, shiftMinutes: base.shiftMinutes, name: base.name,
      beats, layout: { source: file, sha256: sha(layoutBytes), referencePng, shipping: false }, source: ref('D5/data/minigames.json', `/jobs/${i}`), jobSource: ref('content/v2/jobs.json', `/rows/${jobs.rows.indexOf(base)}`, true) };
  });
  // Other tunings explicitly read from D5 text; never guessed on a failed match.
  const parameters = {};
  function extract(jobId, area, id, pattern, names, key = id, fieldOverride) {
    const ji = d5.jobs.findIndex(j => j.id === jobId), list = d5.jobs[ji][area], ki = list.findIndex(g => g.id === id);
    const field = fieldOverride || (area === 'gauges' ? 'what' : 'stimulus');
    const text = list[ki]?.[field]; const source = ref('D5/data/minigames.json', `/jobs/${ji}/${area}/${ki}/${field}`);
    const m = text?.match(pattern); if (!m) fail(source, `unparseable D5 parameter ${id}`);
    parameters[key] = { raw: text, source, operands: names.map(([name, unit, scale = 1], i) => ({ name, value: Number(m[i + 1].replace(',', '.')) * scale, unit, raw: m[i + 1], source })) };
  }
  extract('sua_xe', 'gauges', 'torque', /(0) → (\d+)° in (\d+(?:[.,]\d+)?) s.*green arc (\d+)°/, [['startDeg', 'degrees'], ['rotationDeg', 'degrees'], ['rotationMs', 'ms', 1000], ['arcWidthDeg', 'degrees']]);
  extract('huong_dan', 'gauges', 'ring', /radius (\d+) m/, [['radiusM', 'metres']]);
  extract('huong_dan', 'beats', 'lost', /^straggler > (\d+) m for (\d+) s$/, [['distanceM', 'metres'], ['durationMs', 'ms', 1000]]);
  extract('ban_hang_cho', 'gauges', 'appeal', /segmented (\d+)/, [['segments', 'count']]);
  extract('ban_hang_cho', 'gauges', 'scale', /±(\d+) g/, [['targetG', 'grams']]);
  extract('chup_anh', 'loop', 'bam', /tối đa (\d+) kiểu/, [['maxShots', 'count']], 'photoShots', 'vi');
  extract('chup_anh', 'gauges', 'zoom', /\((\d+)[–-](\d+) equivalent\)/, [['minMm', 'mm'], ['maxMm', 'mm']], 'photoZoom');
  extract('huong_dan', 'loop', 'don', /^(\d+)[–-](\d+) tourists/, [['minTourists', 'count'], ['maxTourists', 'count']], 'tourGroup', 'what');
  extract('ban_hang_cho', 'loop', 'bay', /the (\d+) counter slots/, [['slots', 'count']], 'marketSlots', 'what');
  extract('ban_hang_cho', 'loop', 'ca', /(\d+)[–-](\d+) rounds/, [['minRounds', 'count'], ['maxRounds', 'count']], 'marketRounds', 'what');
  extract('ban_hang_cho', 'gauges', 'mood', /^(\d+)-segment arc/, [['steps', 'count']], 'marketMood');
  extract('ngu_dan_song', 'loop', 'chim', /^(\d+(?:[.,]\d+)?) s\.$/, [['sinkMs', 'ms', 1000]], 'netSink', 'what');
  extract('ngu_dan_song', 'loop', 'luoi', /(\d+)[–-](\d+) người/, [['minPullers', 'count'], ['maxPullers', 'count']], 'nightNet', 'vi');
  const rankNumber = (row, rank, pattern, names) => {
    const ji = d5.jobs.findIndex(j => j.id === row.id), raw = row.ranks[rank], source = ref('D5/data/minigames.json', `/jobs/${ji}/ranks/${rank}`);
    const m = raw.match(pattern); if (!m) fail(source, 'unparseable D5 rank operands');
    const operands = names.map((name, i) => ({ name, raw: m[i + 1], value: Number(m[i + 1]), unit: 'count', source }));
    parameters[`${row.id}_${rank}`] = { raw, source, operands };
    return Object.fromEntries(operands.map(o => [o.name, o.value]));
  };
  for (const row of rows) {
    row.rankContent = Object.fromEntries(['hoc_viec', 'tho', 'tho_ca'].map(rank => [rank, { source: ref('D5/data/minigames.json', `/jobs/${d5.jobs.findIndex(j => j.id === row.id)}/ranks/${rank}`) }]));
    row.rankContent.chu = { useRank: 'tho_ca', venueTask: false, source: ref('APPROACH_G6.md', '/§5.3') };
    if (row.id === 'huong_dan') for (const rank of ['hoc_viec', 'tho']) Object.assign(row.rankContent[rank], rankNumber(row, rank, /^Tour (\d+) điểm\.$/, ['stops']));
    if (row.id === 'chup_anh') {
      const one = rankNumber(row, 'hoc_viec', /: (\d+) người, ban ngày/, ['count']);
      const group = rankNumber(row, 'tho', /: (\d+)[–-](\d+) người/, ['min', 'max']);
      row.rankContent.hoc_viec.subjects = [one.count, one.count]; row.rankContent.tho.subjects = [group.min, group.max];
    }
  }
  const musicianBase = jobs.rows.find(j => j.id === 'nghe_si');
  if (!musicianBase || musicianBase.rankCap !== 'tho' || musicianBase.venueKind !== 'none') throw Error('Musician rank/venue contract differs');
  const pull = rows.find(j => j.id === 'ngu_dan_song').beats.find(b => b.id === 'pull');
  rows.push({ id: musicianBase.id, group: 'service', name: musicianBase.name, rankCap: musicianBase.rankCap, venueKind: musicianBase.venueKind, shiftMinutes: musicianBase.shiftMinutes,
    provisional: true, loop: [{ id: 'play', vi: 'Gõ theo nhịp', what: 'Provisional rhythm lane' }, { id: 'complete', vi: 'Cất đàn', what: 'Complete the scheduled finale' }],
    gauges: [{ id: 'rhythm', kind: 'G2', what: 'Advance visual cue, then timing target' }], beats: [{ id: 'tap', stimulus: 'advance rhythm cue', action: 'tap', tolerances: clone(pull.tolerances), weight: proposal(1, 'Reference musician beat weight'), source: pull.source }],
    controls: { pc: [{ key: 'F / J', action: 'Gõ nhịp trái / phải' }, { key: 'Enter', action: 'Cất đàn' }], touch: { layout: 'T-RHYTHM', map: { left: 'Nhịp trái', right: 'Nhịp phải' } } },
    ranks: { hoc_viec: 'Gõ theo nhịp', tho: 'Thêm nhịp' }, rankContent: { hoc_viec: { beatCount: proposals.musicianLook.value.countByRank.hoc_viec, status: 'proposal' }, tho: { beatCount: proposals.musicianLook.value.countByRank.tho, status: 'proposal' } }, props: [], sfx: [], budget: 'outdoor', layout: { status: 'proposal', fallback: 'T-RHYTHM' }, source: ref('APPROACH_G6.md', '/§3.3') });
  const props = Object.fromEntries(Object.entries(propsD5.props).map(([id, p]) => [id, { ...p, injectable: Boolean(p.ref), source: ref('D5/data/job_props.json', `/props/${id}`) }]));
  if (props.river_boat_ghe.ref !== 'port.river_boat_ghe' || !port.props.river_boat_ghe) throw Error('Missing river_boat_ghe port reference');
  props.river_boat_ghe = { ...props.river_boat_ghe, ...port.props.river_boat_ghe, injectable: true, bowEye: { owner: 'D7/G5f', port: 'bowEye', shippingAssetHere: false }, boatSource: ref('D5/data/port_props.json', '/props/river_boat_ghe') };
  // RGCLEAN3b projects a generic live ID; D5 pointers/hashes above remain immutable provenance.
  // Exact sRGB from the BASE consuming STREET_KIT.colours / street/parts.js colour().
  const neutralCaneColour = '#C9A86A';
  const projectedProps = Object.fromEntries(Object.entries(props).map(([id, p]) => {
    if (id === 'river_boat_ghe') return ['wooden_river_boat', { ...p, vi: 'thuyền gỗ', ref: 'port.wooden_river_boat',
      parts: p.parts.map(part => part[0] === 'canopy' ? [part[0], part[1], neutralCaneColour, ...part.slice(3)] : part) }];
    if (id === 'fish_basket') return [id, { ...p, colour: neutralCaneColour }];
    return [id, p];
  }));
  for (const row of rows) row.props = row.props.map(id => id === 'river_boat_ghe' ? 'wooden_river_boat' : id);
  const tourEntries = [...buildings.entries.map(e => ({ id: sourceLookup('cong_trinh', e.id), zone: e.zone, landmarkId: has(near, e.near) ? near[e.near] : null })), ...stories.entries.filter(e => e.guideFact).map(e => ({ id: sourceLookup('chuyen_cu', e.id), zone: e.zone, landmarkId: null }))];
  for (const entry of tourEntries) if (entry.landmarkId && !landmarks.some(l => l.id === entry.landmarkId)) throw Error(`Unknown landmark mapping: ${entry.id}/${entry.landmarkId}`);
  const tourStops = tourEntries.filter(e => e.id.startsWith('so.cong_trinh.') && ['K1', 'K2', 'K3'].includes(e.zone) && e.landmarkId !== null);
  if (tourStops.length < 5) throw Error('Insufficient explicit K1–K3 tour stops');
  const market = rows.find(j => j.id === 'ban_hang_cho'), mechanic = rows.find(j => j.id === 'sua_xe');
  const marketGoods = { source: market.source, ref: props.goods_cards.ref, normalizedBand: proposals.marketBands.value, displayOnly: true, currency: null, missingPrice: true, missingPriceNote: 'D5 supplies a goods prop reference, not authored goods/đ prices; normalized display bands only. Inject owned goods/prices; never use these as payments.' };
  const symptomText = mechanic.gauges.find(g => g.id === 'symptoms').what;
  const symptomMatch = symptomText.match(/^Symptom chips: (.+)\.$/);
  if (!symptomMatch) throw Error('Unparseable D5 mechanic symptom vocabulary');
  const mechanicFaults = { parts: mechanic.parts, symptomLabels: symptomMatch[1].split(' · '), mappings: [], missingMapping: true, source: ref('D5/data/minigames.json', `/jobs/${d5.jobs.findIndex(j => j.id === 'sua_xe')}/gauges/0`), note: 'D5 names parts and symptoms but supplies no fault-to-symptom/order rows. Consumer proposals must be explicit; no fabricated authored rows.' };
  const frame = d5.frame;
  const service = envelope({ rows, frame, props: projectedProps, sfx: sounds.cues.filter(s => s.usedBy.some(id => [...serviceIds, 'feedback'].includes(id))), budgets, groupTasks: d5.groupTasks, tourStops, tourEntries, landmarks, checkins, fishingSpots, parameters, marketGoods, mechanicFaults,
    weatherMap: proposals.weatherMap.value, periodHours: proposals.periodHours.value, proposals, assetCopies, sources,
    provenance: { tolerances: 'Each predicate and numeric operand carries its exact source pointer and attachment sha256. SOURCE_INDEX records the original source hash/selection.', sharedFrame: ref('D5/data/minigames.json', '/frame'), rankContent: 'rows[].source + /ranks/<rank>; Chủ active content is Thợ cả except musician (locked)', catchMapping: approachSource } });
  const river = envelope({ rows: fishRows, key: 'id', riverIcons, reservedSeaIcons, sources });
  // Runtime projection contains just rule/UI models, no original Sổ prose or authoring instructions.
  const cleanRule = rule => ({ predicates: rule.predicates.map(({ source: _source, ...p }) => p) });
  const runtime = { version: 1, sources, rows: rows.map(r => ({ id: r.id, name: r.name, rankCap: r.rankCap, venueKind: r.venueKind, shiftMinutes: r.shiftMinutes, provisional: Boolean(r.provisional),
    beats: r.beats.map(b => ({ id: b.id, weight: b.weight.value, tolerances: Object.fromEntries(Object.entries(b.tolerances).map(([g, rule]) => [g, cleanRule(rule)])) })),
    controls: r.controls, props: r.props, camera: r.camera || null, budget: r.budget, rankContent: r.rankContent })),
    validation: jobs.validation, scoring: { grades: proposals.gradeValues.value }, stimulusToleranceMs: proposals.stimulusToleranceMs.value, musician: proposals.musicianLook.value,
    logEventBytes: proposals.logEventBytes.value, periodHours: proposals.periodHours.value, weatherMap: proposals.weatherMap.value,
    catchModel: { ...proposals.catchWeights.value, countBands: proposals.catchesPerShift.value, dawnDuskExtra: proposals.dawnDuskExtra.value, maxRare: proposals.rareLimit.value, dawnDuskHours: jobs.rows.find(j => j.id === 'ngu_dan_song').peakHours },
    parameters: Object.fromEntries(Object.entries(parameters).map(([id, p]) => [id, Object.fromEntries(p.operands.map(o => [o.name, o.value]))])),
    frame: { slots: Object.fromEntries(Object.entries(frame.hud.slots).map(([id, s]) => [id, Object.fromEntries(Object.entries(s).filter(([k]) => ['pc', 'land', 'port'].includes(k)))])),
      feedback: Object.fromEntries(Object.entries(frame.feedback.beats).map(([id, b]) => [id, Object.fromEntries(Object.entries(b).filter(([k]) => ['word', 'shape', 'token', 'sfx'].includes(k)))])),
      layouts: Object.fromEntries(Object.entries(frame.layouts).map(([id, l]) => [id, { elements: Object.fromEntries(Object.entries(l.elements || {}).map(([id, e]) => [id, Object.fromEntries(Object.entries(e).filter(([k]) => ['kind', 'port', 'land'].includes(k)))])) }])) },
    budgets, checkins, fishingSpots, tourStops, landmarks,
    marketGoods: { normalizedBand: marketGoods.normalizedBand, displayOnly: true, currency: null, missingPrice: true },
    mechanicFaults: { parts: mechanicFaults.parts, symptomLabels: mechanicFaults.symptomLabels, mappings: [], missingMapping: true },
    props: Object.fromEntries(Object.entries(projectedProps).map(([id, p]) => [id, Object.fromEntries(Object.entries(p).filter(([key]) => ['ref', 'dims', 'tris', 'calls', 'injectable', 'bowEye'].includes(key)))])),
  };
  const code = runtimeCode(runtime, fishRows, tourEntries);
  if (/\bdocument\b|\bwindow\b|\bfetch\b|localStorage|node:|Date\.now|Math\.random/.test(code)) throw Error('Forbidden ambient term in runtime projection');
  outputs.set('content/v2/jobs_service.json', Buffer.from(json(applyServiceTranslations(service))));
  outputs.set('content/v2/fish_river.json', Buffer.from(json(river)));
  outputs.set('js/shared/v2/jobs/service/design.js', Buffer.from(code));
  return outputs;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2), mode = args.filter(arg => arg !== '--check');
    const riverOnly = mode.length === 1 && mode[0] === '--river-only';
    if (!riverOnly && !(mode.length === 2 && mode[0] === '--input' && mode[1])) throw Error('Use --river-only or --input INPUT [--check]');
    const outputs = riverOnly ? await refreshRiver() : buildDesign({ input: mode[1] });
    verifyOutputs(outputs, { root: ROOT, check: args.includes('--check') });
    console.log(JSON.stringify({ mode: args.includes('--check') ? 'check' : 'generate', outputs: outputs.size, sha256: Object.fromEntries([...outputs].map(([file, bytes]) => [file, sha(bytes)])) }, null, 2));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
