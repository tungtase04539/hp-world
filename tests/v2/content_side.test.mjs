import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { brandHits } from '../../tools/ci_brand_grep.mjs';

// [npc_id, khu, giữ, voiceRole, giọng, giờ làm GDD §9.5] — bảng chung G13a/b/c/d, chép nguyên văn
export const NPC_TABLE = [
  ['n01_linh', 'K1', 1, 'f_young', 'hp', '07–21'], ['n02_chi_thao', 'K1', 1, 'f_adult', 'hp', '06–20'], ['n03_bac_truc', 'K1', 1, 'm_elder', 'hp', '08–20'],
  ['n04_chi_mai', 'K1', 1, 'f_adult', 'hp', '17–23'], ['n05_co_ba', 'K1', 1, 'f_middle', 'hp', '05–14'], ['n06_anh_phuc', 'K1', 1, 'm_adult', 'hp', '08–22'],
  ['n07_bac_toan', 'K1', 1, 'm_elder', 'hp', '06–22'], ['n08_minh', 'K1', 1, 'm_young', 'neutral', '07–22'], ['n09_co_nu', 'K1', 1, 'f_middle', 'hp', '05–13'],
  ['n10_bac_tu', 'K1', 1, 'm_elder', 'hp', '06–20'], ['n11_bac_nghiem', 'K2', 1, 'm_middle', 'hp', '07–17'], ['n12_chi_hong', 'K2', 1, 'f_adult', 'hp', '06–22'],
  ['n13_anh_quang', 'K2', 0, 'm_adult', 'hp', '07–18'], ['n14_co_dieu', 'K2', 0, 'f_middle', 'hp', '08–17'], ['n15_ong_son', 'K2', 0, 'm_elder', 'hp', '08–19'],
  ['n16_hieu', 'K2', 0, 'm_young', 'hp', '07–22'], ['n17_chi_lan', 'K2', 0, 'f_adult', 'hp', '08–20'], ['n18_chu_tam', 'K2', 0, 'm_middle', 'hp', '05–22'],
  ['n19_vy', 'K2', 0, 'f_young', 'hp', '07–19'], ['n20_ba_quynh', 'K2', 0, 'f_elder', 'hp', '08–20'], ['n21_chi_yen', 'K3', 1, 'f_adult', 'hp', '06–23'],
  ['n22_chu_loc', 'K3', 1, 'm_middle', 'hp', '04–10, 16–21'], ['n23_co_thoa', 'K3', 1, 'f_middle', 'hp', '05–17'], ['n24_co_ngan', 'K3', 0, 'f_middle', 'hp', '04–14'],
  ['n25_bao', 'K3', 0, 'm_young', 'hp', '04–12'], ['n26_di_hanh', 'K3', 0, 'f_middle', 'hp', '05–18'], ['n27_chu_dung', 'K3', 0, 'm_middle', 'hp', '06–20'],
  ['n28_chi_nga', 'K3', 0, 'f_adult', 'hp', '15–23'], ['n29_ong_mui', 'K3', 0, 'm_elder', 'hp', '07–11, 15–19'], ['n30_thu', 'K3', 0, 'f_teen', 'hp', '15–20'],
  ['n31_bac_hai', 'K4', 0, 'm_elder', 'hp', '05–20'], ['n32_anh_cuong', 'K4', 0, 'm_adult', 'hp', '06–18'], ['n33_co_hoa', 'K4', 0, 'f_middle', 'hp', '06–16'],
  ['n34_tien', 'K4', 0, 'm_young', 'hp', '18–04'], ['n35_ba_lieu', 'K4', 0, 'f_elder', 'hp', '05–14'], ['n36_chu_phong', 'K4', 0, 'm_middle', 'hp', '07–17'],
  ['n37_ong_khai', 'K4', 1, 'm_elder', 'hp', '06–18'], ['n38_ngoc', 'K4', 0, 'f_young', 'hp', '15–20'], ['n39_chu_tho', 'K4', 0, 'm_middle', 'hp', '05–14'],
  ['n40_ba_nam', 'K4', 1, 'f_elder', 'hp', '06–17'], ['n41_co_man', 'K5', 1, 'f_middle', 'hp', '05–14'], ['n42_anh_hien', 'K5', 1, 'm_adult', 'hp', '06–22'],
  ['n43_chi_binh', 'K5', 1, 'f_adult', 'hp', '06–22'], ['n44_chu_lam', 'K5', 1, 'm_middle', 'hp', '05–22'], ['n45_anh_dat', 'K5', 0, 'm_adult', 'hp', '18–06'],
  ['n46_chi_hue', 'K5', 0, 'f_adult', 'hp', '0–24'], ['n47_kien', 'K5', 0, 'm_young', 'hp', '16–22'], ['n48_co_oanh', 'K5', 0, 'f_middle', 'hp', '05–11'],
  ['n49_ong_luan', 'K5', 0, 'm_elder', 'hp', '07–18'], ['n50_xuan', 'K5', 0, 'f_young', 'neutral', '06–10, 16–20'], ['n51_chu_thang', 'K6', 1, 'm_middle', 'hp', '06–14, 14–22'],
  ['n52_bac_bay', 'K6', 1, 'm_elder', 'hp', '0–24 theo ca'], ['n53_anh_manh', 'K6', 0, 'm_adult', 'hp', '06–22'], ['n54_chi_trang', 'K6', 0, 'f_adult', 'hp', 'theo ca'],
  ['n55_anh_vinh', 'K6', 0, 'm_adult', 'hp', '07–17'], ['n56_chi_duyen', 'K6', 0, 'f_adult', 'hp', '05–21'], ['n57_tung', 'K6', 0, 'm_young', 'hp', '06–22'],
  ['n58_co_bich', 'K6', 0, 'f_middle', 'hp', '06–22'], ['n59_ong_long', 'K6', 0, 'm_elder', 'hp', '05–09, 16–19'], ['n60_sang', 'K6', 0, 'm_young', 'hp', '22–06'],
  ['n61_co_kim', 'K7', 0, 'f_middle', 'hp', '09–21'], ['n62_ong_nam_dinh', 'K7', 0, 'm_elder', 'hp', '06–18'], ['n63_ha', 'K7', 0, 'f_young', 'hp', '08–18'],
  ['n64_bac_bang', 'K7', 0, 'm_elder', 'hp', '06–22'], ['n65_my', 'K7', 0, 'f_young', 'hp', '05–08, 16–19'], ['n66_anh_quoc', 'K7', 0, 'm_adult', 'hp', '07–19'],
  ['n67_chi_tra', 'K7', 0, 'f_adult', 'hp', '06–07, 17–21'], ['n68_hung', 'K7', 0, 'm_adult', 'hp', '15–22'], ['n69_ba_sen', 'K7', 0, 'f_elder', 'hp', '04–09'],
  ['n70_cu_thinh', 'K7', 0, 'm_elder', 'hp', '05–07, 16–18'], ['n71_chi_phuong', 'K8', 0, 'f_adult', 'hp', '10–14, 17–21'], ['n72_hoang', 'K8', 0, 'm_young', 'hp', '18–06'],
  ['n73_ong_trung', 'K8', 0, 'm_elder', 'hp', '07–20'], ['n74_hau', 'K8', 0, 'm_adult', 'hp', '07–19'], ['n75_co_dao', 'K8', 0, 'f_middle', 'hp', '04–09'],
  ['n76_khang', 'K8', 0, 'm_young', 'hp', '05–08, 17–20'], ['n77_chi_loan', 'K8', 0, 'f_adult', 'hp', '09–21'], ['n78_tri', 'K8', 0, 'm_young', 'hp', '07–20'],
  ['n79_ong_bon', 'K8', 0, 'm_elder', 'hp', '06–10, 15–18'], ['n80_khoa', 'K8', 0, 'm_young', 'neutral', '07–23'],
];

// ---- JSON Schema tập con (type, const, enum, pattern, min/maxLength, minimum/maximum, required, properties,
// additionalProperties:false, items, min/maxItems, $ref '#/$defs/x'). Không cần gói npm.
export function validate(s, v, at = '$', rootS = s, out = []) {
  if (s.$ref) return validate(rootS.$defs[s.$ref.replace('#/$defs/', '')], v, at, rootS, out);
  const t = Array.isArray(v) ? 'array' : v === null ? 'null' : Number.isInteger(v) ? 'integer' : typeof v;
  if (s.type && !(s.type === t || (s.type === 'number' && t === 'integer'))) { out.push(`${at}: type ${t} ≠ ${s.type}`); return out; }
  if ('const' in s && v !== s.const) out.push(`${at}: ≠ const ${s.const}`);
  if (s.enum && !s.enum.includes(v)) out.push(`${at}: '${v}' ngoài enum`);
  if (typeof v === 'string') {
    const n = [...v].length;
    if (s.minLength != null && n < s.minLength) out.push(`${at}: ngắn hơn ${s.minLength}`);
    if (s.maxLength != null && n > s.maxLength) out.push(`${at}: dài hơn ${s.maxLength} (${n})`);
    if (s.pattern && !new RegExp(s.pattern, 'u').test(v)) out.push(`${at}: không khớp ${s.pattern}`);
  }
  if (typeof v === 'number') {
    if (s.minimum != null && v < s.minimum) out.push(`${at}: < ${s.minimum}`);
    if (s.maximum != null && v > s.maximum) out.push(`${at}: > ${s.maximum}`);
  }
  if (t === 'array') {
    if (s.minItems != null && v.length < s.minItems) out.push(`${at}: ít hơn ${s.minItems} mục (${v.length})`);
    if (s.maxItems != null && v.length > s.maxItems) out.push(`${at}: nhiều hơn ${s.maxItems} mục (${v.length})`);
    if (s.items) v.forEach((x, i) => validate(s.items, x, `${at}[${i}]`, rootS, out));
  }
  if (t === 'object') {
    for (const k of s.required || []) if (!(k in v)) out.push(`${at}: thiếu '${k}'`);
    for (const [k, x] of Object.entries(v)) {
      if (s.properties?.[k]) validate(s.properties[k], x, `${at}.${k}`, rootS, out);
      else if (s.additionalProperties === false) out.push(`${at}: thừa '${k}'`);
    }
  }
  return out;
}

export const estSec = vi => Math.max(1, Math.round([...vi].length / 15 * 10) / 10); // ~15 ký tự/giây
const VI_MARK = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/giu;

const byNpc = new Map(NPC_TABLE.map(row => [row[0], row]));
const storyOwners = {
  K1: ['n02_chi_thao', 'n07_bac_toan', 'n04_chi_mai', 'n05_co_ba', 'n10_bac_tu'],
  K2: ['n20_ba_quynh', 'n11_bac_nghiem', 'n15_ong_son', 'n16_hieu', 'n19_vy'],
  K3: ['n29_ong_mui', 'n23_co_thoa', 'n25_bao', 'n30_thu', 'n21_chi_yen'],
  K4: ['n37_ong_khai', 'n31_bac_hai', 'n33_co_hoa', 'n36_chu_phong', 'n38_ngoc'],
  K5: ['n46_chi_hue', 'n47_kien', 'n45_anh_dat', 'n49_ong_luan', 'n50_xuan'],
  K6: ['n52_bac_bay', 'n59_ong_long', 'n54_chi_trang', 'n56_chi_duyen', 'n60_sang'],
  K7: ['n62_ong_nam_dinh', 'n61_co_kim', 'n63_ha', 'n69_ba_sen', 'n70_cu_thinh'],
  K8: ['n71_chi_phuong', 'n79_ong_bon', 'n73_ong_trung', 'n74_hau', 'n80_khoa'],
};
const storyIds = new Set(Object.values(storyOwners).flat().map(owner => `s_${owner}`));
const tin = { K1: 'n07_bac_toan', K2: 'n18_chu_tam', K3: 'n21_chi_yen', K4: 'n31_bac_hai', K5: 'n41_co_man', K6: 'n58_co_bich', K7: 'n64_bac_bang', K8: 'n73_ong_trung' };
const rare = {
  n11_bac_nghiem: 'r01_thu_cu_that_lac', n15_ong_son: 'r03_dong_ho_qua_quyt', n37_ong_khai: 'r04_hai_do_cu',
  n49_ong_luan: 'r05_chia_khoa_co', n50_xuan: 'r06_ve_tau_cu', n29_ong_mui: 'r07_quan_co_sut', n19_vy: 'r08_anh_cuoi_den_trang',
  n02_chi_thao: 'r09_canh_hoa_ep', n33_co_hoa: 'r11_phao_luoi_go', n36_chu_phong: 'r12_bua_dong_thuyen', n52_bac_bay: 'r13_the_cong_cang_cu',
  n56_chi_duyen: 'r16_cap_long_com_ca', n59_ong_long: 'r17_den_bao_cau_cang', n63_ha: 'r18_khung_dieu_tre', n62_ong_nam_dinh: 'r19_dui_trong_le',
  n61_co_kim: 'r21_so_chep_tay_bep', n69_ba_sen: 'r22_mam_go_ban_xoi', n79_ong_bon: 'r23_long_chim_tre', n47_kien: 'r24_dia_than_cu',
  n10_bac_tu: 'r25_chuong_xich_lo', n07_bac_toan: 'r26_ve_xem_hat_cu', n30_thu: 'r28_bien_go_quan_cu', n71_chi_phuong: 'r29_noi_dat_bep_phuong',
  n20_ba_quynh: 'r30_ngoi_mai_cu',
};
const fixedTitles = { n02_chi_thao: 'Gian hoa của mẹ', n07_bac_toan: 'Chỗ hẹn đầu tiên', n20_ba_quynh: 'Căn hộ cũ có cửa sổ ra sông', n29_ong_mui: 'Ván cờ dở 30 năm', n46_chi_hue: 'Khách trọ không về', n52_bac_bay: 'Hàng cẩu bên sông', n71_chi_phuong: 'Bếp cho người khó' };
const sideDir = new URL('../../content/v2/side/', import.meta.url);
const taskDir = new URL('../../content/v2/tasks/', import.meta.url);
const rootDir = new URL('../../', import.meta.url);

const round1 = value => Math.round(value * 10) / 10;
const own = (obj, key) => Object.hasOwn(obj, key);
function readJson(url) {
  const bytes = fs.readFileSync(url);
  const raw = bytes.toString('utf8');
  assert.ok(Buffer.from(raw, 'utf8').equals(bytes), `${url}: invalid UTF-8`);
  assert.ok(!raw.startsWith('\uFEFF') && !raw.includes('\r'), `${url}: BOM or CR`);
  assert.equal(raw, raw.normalize('NFC'), `${url}: not NFC`);
  const value = JSON.parse(raw);
  assert.equal(raw, `${JSON.stringify(value, null, 2)}\n`, `${url}: expected two-space JSON and LF`);
  return value;
}
function textCheck(value, key = '') {
  if (Array.isArray(value)) return value.forEach(item => textCheck(item, key));
  if (value && typeof value === 'object') return Object.entries(value).forEach(([name, item]) => textCheck(item, name));
  if (typeof value !== 'string' || !['vi', 'en', 'near', 'note', 'title', 'body'].includes(key)) return;
  assert.deepEqual(brandHits(value), [], `brand in ${key}: ${value}`);
  if (key === 'vi' || key === 'en') assert.doesNotMatch(value, /[{}<>\[\]#@*_]/u, `markup: ${value}`);
  if (key === 'en') {
    const letters = value.match(/\p{L}/gu) || [];
    const marked = value.match(VI_MARK) || [];
    assert.ok(letters.length >= 2 && marked.length / letters.length <= 0.15, `English: ${value}`);
  }
}
function bilingualCheck(value) {
  if (Array.isArray(value)) return value.forEach(bilingualCheck);
  if (!value || typeof value !== 'object') return;
  if (typeof value.vi === 'string' && typeof value.en === 'string') assert.notEqual(value.vi, value.en);
  Object.values(value).forEach(bilingualCheck);
}
function keys(value, required, optional = []) {
  const allowed = new Set([...required, ...optional]);
  for (const key of required) assert.ok(own(value, key), `missing ${key}: ${JSON.stringify(value)}`);
  for (const key of Object.keys(value)) assert.ok(allowed.has(key), `unexpected ${key}: ${JSON.stringify(value)}`);
}
const slots = ({ from, to }) => {
  assert.ok(Number.isInteger(from) && from >= 0 && from < 24 && Number.isInteger(to) && to >= 0 && to <= 24 && from !== to);
  return Array.from({ length: 24 }, (_, hour) => hour).filter(hour => from < to ? hour >= from && hour < to : hour >= from || hour < to);
};
function checkHours(hours, npc) {
  const row = byNpc.get(npc);
  assert.ok(row, `unknown NPC ${npc}`);
  if (row[5] === 'theo ca') return;
  const allowed = new Set();
  for (const match of row[5].matchAll(/(\d{1,2})–(\d{1,2})/gu)) {
    slots({ from: Number(match[1]), to: Number(match[2]) }).forEach(hour => allowed.add(hour));
  }
  for (const hour of slots(hours)) assert.ok(allowed.has(hour), `${npc}: ${hour} outside ${row[5]}`);
}
function checkStep(step) {
  const shapes = {
    go: [['kind', 'zone'], ['near']], talk: [['kind', 'npc'], []], job: [['kind', 'job', 'rank'], ['count', 'anyJob']],
    eat: [['kind', 'zone'], ['near']], rent: [['kind', 'what'], []], buy: [['kind', 'what'], []], ride: [['kind', 'what'], []],
    so: [['kind', 'category'], ['count']], photo: [['kind', 'subject'], ['hours']], event: [['kind', 'event'], []],
    wait: [['kind', 'hours'], []], fish: [['kind'], ['count']], gift: [['kind', 'npc'], []], group: [['kind', 'job', 'players'], []],
  };
  assert.ok(shapes[step.kind], `unknown step ${step.kind}`);
  keys(step, ...shapes[step.kind]);
  if (step.npc) assert.ok(byNpc.has(step.npc), `unknown step NPC ${step.npc}`);
  const whats = { rent: ['room', 'cart', 'stall', 'front'], buy: ['vehicle', 'gift', 'ingredient', 'decor'], ride: ['bus', 'ferry', 'xe_om'] };
  if (whats[step.kind]) assert.ok(whats[step.kind].includes(step.what));
  if (step.kind === 'wait') assert.ok(Number.isInteger(step.hours) && step.hours >= 1 && step.hours <= 6);
  if (step.kind === 'photo' && step.hours) slots(step.hours);
}
function checkEffect(effect, storyId) {
  const shapes = { flag: ['kind', 'id'], rel: ['kind', 'npc', 'delta'], regular: ['kind', 'npc'], helper: ['kind', 'npc'], unlock_side: ['kind', 'id'], item: ['kind', 'id'] };
  assert.ok(shapes[effect.kind], `unknown effect ${effect.kind}`);
  keys(effect, shapes[effect.kind]);
  if (effect.npc) assert.ok(byNpc.has(effect.npc), `unknown effect NPC ${effect.npc}`);
  if (effect.kind === 'flag') assert.match(effect.id, new RegExp(`^f_${storyId}_[a-z0-9_]+$`, 'u'));
  if (effect.kind === 'unlock_side') assert.ok(storyIds.has(effect.id) || effect.id === 's_tuan_dau_linh');
  if (effect.kind === 'item') assert.ok(Object.values(rare).includes(effect.id), `unknown story item ${effect.id}`);
}
function makeState() {
  return { ids: new Set(), texts: new Map(), voice: { side: [], tasks: [] }, activities: new Set(), counts: new Map(), swaps: new Map() };
}
function unique(state, id) {
  assert.ok(!state.ids.has(id), `duplicate id ${id}`);
  state.ids.add(id);
}
function checkLine(line, file, folder, state) {
  unique(state, line.id);
  assert.ok(byNpc.has(line.speaker), `unknown speaker ${line.speaker}`);
  const row = byNpc.get(line.speaker);
  assert.equal(line.voiceRole, row[3], line.id);
  assert.equal(line.ctx.kind, folder === 'side' ? 'side' : 'task', line.id);
  assert.equal(line.estSec, estSec(line.vi), line.id);
  assert.ok(!state.texts.has(line.vi), `duplicate VI: ${line.id} and ${state.texts.get(line.vi)}`);
  state.texts.set(line.vi, line.id);
  state.counts.set(line.speaker, (state.counts.get(line.speaker) || 0) + 1);
  for (const word of line.nl_intentional) {
    assert.ok(row[4] === 'hp' && !row[3].endsWith('_elder'), line.id);
    assert.ok(line.vi.split(/[^\p{L}\p{M}]+/u).includes(word), line.id);
    state.swaps.set(line.speaker, (state.swaps.get(line.speaker) || 0) + 1);
  }
  state.voice[folder].push({ lineId: line.id, file, speaker: line.speaker, voiceRole: line.voiceRole, emotion: line.emotion,
    vi: line.vi, en: line.en, estSec: line.estSec, nl_intentional: line.nl_intentional });
}
function loadFolder(dir, pattern) {
  return fs.readdirSync(dir).filter(name => pattern.test(name)).sort().map(name => ({ name, data: readJson(new URL(name, dir)) }));
}
function checkVoice(folder, entries, state) {
  const dir = folder === 'side' ? sideDir : taskDir;
  const data = readJson(new URL('_voice_G13c.json', dir));
  keys(data, ['format', 'job', 'files', 'lines']);
  assert.equal(data.format, 'hp.v2.interim.voice/1');
  assert.equal(data.job, 'G13c');
  assert.deepEqual(data.files, entries.map(({ name }) => `content/v2/${folder}/${name}`).sort());
  const sort = array => [...array].sort((left, right) => left.lineId.localeCompare(right.lineId, 'en'));
  assert.deepEqual(sort(data.lines), sort(state.voice[folder]), `${folder} voice export`);
}

function checkStory(story, name, schema, state) {
  const errors = validate(schema, story);
  assert.deepEqual(errors, [], `${name}: ${errors.join('; ')}`);
  textCheck(story);
  bilingualCheck(story);
  unique(state, story.id);
  assert.equal(name, `${story.id}.json`);
  assert.ok(storyIds.has(story.id), story.id);
  assert.equal(story.id, `s_${story.owner}`);
  assert.equal(byNpc.get(story.owner)[1], story.zone);
  assert.ok(storyOwners[story.zone].includes(story.owner));
  if (fixedTitles[story.owner]) assert.equal(story.title.vi, fixedTitles[story.owner]);
  assert.deepEqual(story.requires[0], { kind: 'rel', npc: story.owner, level: 'than' });
  assert.ok(story.requires.length <= 2);
  if (story.requires[1]) {
    keys(story.requires[1], ['kind', 'id']);
    assert.equal(story.requires[1].kind, 'chapter_done');
    assert.match(story.requires[1].id, /^ch[1-6]$/u);
  }
  const flags = new Set();
  const allLines = [];
  let choices = 0;
  let minutes = 0;
  for (const [index, scene] of story.scenes.entries()) {
    assert.equal(scene.id, `${story.id}.s${index + 1}`);
    unique(state, scene.id);
    assert.ok(scene.cast.includes(story.owner));
    assert.equal(new Set(scene.cast).size, scene.cast.length);
    scene.cast.forEach(npc => assert.ok(byNpc.has(npc), `unknown cast ${npc}`));
    assert.equal(scene.place.zone, story.zone);
    assert.ok(scene.hours, `${scene.id}: hours needed to keep cast schedules`);
    scene.cast.forEach(npc => checkHours(scene.hours, npc));
    assert.ok(scene.estMin <= slots(scene.hours).length * 5, `${scene.id}: scene exceeds its game-clock window`);
    if (scene.weather) assert.ok(scene.beats.some(beat => beat.type === 'note'), `${scene.id}: missing weather fallback note`);
    let lineNumber = 0;
    let choiceNumber = 0;
    let ownerSpeaks = false;
    let steps = 0;
    const file = `content/v2/side/${name}`;
    const collectLine = line => {
      lineNumber += 1;
      assert.equal(line.id, `${scene.id}.l${String(lineNumber).padStart(2, '0')}`);
      assert.ok(scene.cast.includes(line.speaker), `${line.id}: speaker outside cast`);
      if (line.speaker === story.owner) ownerSpeaks = true;
      allLines.push(line);
      checkLine(line, file, 'side', state);
      return line.estSec + 1.5;
    };
    const walk = (beats, branch = false) => beats.reduce((seconds, beat) => {
      if (branch) assert.ok(['line', 'note'].includes(beat.type), `${scene.id}: nested branch`);
      if (beat.type === 'line') {
        keys(beat, ['type', 'line']);
        return seconds + collectLine(beat.line);
      }
      if (beat.type === 'note') {
        keys(beat, ['type', 'text']);
        return seconds;
      }
      if (beat.type === 'step') {
        keys(beat, ['type', 'step']);
        checkStep(beat.step);
        steps += 1;
        state.activities.add(beat.step.kind === 'job' ? beat.step.job : beat.step.kind);
        return seconds;
      }
      if (beat.type === 'choice') {
        keys(beat, ['type', 'id', 'options']);
        choices += 1;
        choiceNumber += 1;
        assert.equal(beat.id, `${scene.id}.c${choiceNumber}`);
        unique(state, beat.id);
        const optionTimes = beat.options.map(option => {
          assert.ok(option.id.startsWith(`${beat.id}.`));
          unique(state, option.id);
          option.effects.forEach(effect => {
            checkEffect(effect, story.id);
            assert.ok(['flag', 'rel'].includes(effect.kind), `choice effect ${effect.kind}`);
            if (effect.kind === 'flag') flags.add(effect.id);
          });
          return collectLine(option.reply);
        });
        return seconds + Math.max(...optionTimes);
      }
      assert.equal(beat.type, 'if');
      keys(beat, ['type', 'flag', 'then', 'else']);
      assert.ok(flags.has(beat.flag), `${scene.id}: flag not previously set ${beat.flag}`);
      const thenTime = walk(beat.then, true);
      const elseTime = walk(beat.else, true);
      return seconds + Math.max(thenTime, elseTime);
    }, 0);
    const seconds = walk(scene.beats);
    assert.ok(ownerSpeaks, `${scene.id}: owner silent`);
    assert.ok(scene.beats.filter(beat => beat.type === 'note').length <= 2);
    assert.equal(scene.talkMin, round1(seconds / 60), `${scene.id}: talkMin`);
    assert.equal(scene.estMin, round1(scene.playMin + scene.talkMin), `${scene.id}: estMin`);
    assert.ok(steps ? scene.playMin > 0 : scene.playMin === 0, `${scene.id}: playMin`);
    minutes += scene.estMin;
  }
  assert.ok(choices <= 2);
  assert.equal(story.estMin, round1(minutes), story.id);
  let previousEnd = 0;
  let firstStart;
  for (const scene of story.scenes) {
    let interval;
    for (let day = 0; day <= 2; day += 1) {
      const start = scene.hours.from + day * 24;
      const end = scene.hours.to + day * 24 + (scene.hours.to <= scene.hours.from ? 24 : 0);
      const candidate = Math.max(previousEnd, start);
      if (candidate + scene.estMin / 5 <= end + 1e-9) { interval = candidate; break; }
    }
    assert.notEqual(interval, undefined, `${scene.id}: no sequential schedule`);
    firstStart ??= interval;
    previousEnd = interval + scene.estMin / 5;
  }
  assert.ok(previousEnd <= firstStart + 24, `${story.id}: scenes cannot fit in a game day`);
  assert.deepEqual(story.meta, { voicedLines: allLines.length, viChars: allLines.reduce((sum, line) => sum + [...line.vi].length, 0),
    estSec: round1(allLines.reduce((sum, line) => sum + line.estSec, 0)), writtenBy: 'G13c' }, `${story.id}: metadata`);
  assert.deepEqual(story.reward.effects[0], { kind: 'rel', npc: story.owner, delta: 10 });
  story.reward.effects.forEach(effect => checkEffect(effect, story.id));
  for (const effect of story.reward.effects.slice(1)) {
    assert.ok(['item', 'flag', 'rel'].includes(effect.kind));
    if (effect.kind === 'rel') assert.ok(effect.npc !== story.owner && effect.delta <= 6);
  }
  assert.deepEqual(story.reward.effects.filter(effect => effect.kind === 'item').map(effect => effect.id), rare[story.owner] ? [rare[story.owner]] : []);
  return allLines.length;
}
function checkTaskFile(zoneFile, name, schema, state) {
  const errors = validate(schema, zoneFile);
  assert.deepEqual(errors, [], `${name}: ${errors.join('; ')}`);
  textCheck(zoneFile);
  bilingualCheck(zoneFile);
  assert.equal(name, `viec_pho_${zoneFile.zone}.json`);
  const expectedCount = Number(zoneFile.zone.slice(1)) <= 4 ? 8 : 7;
  assert.equal(zoneFile.templates.length, expectedCount);
  const givers = new Set();
  const kinds = new Set();
  let lineCount = 0;
  for (const [index, task] of zoneFile.templates.entries()) {
    assert.equal(task.id, `vp_${zoneFile.zone}_${String(index + 1).padStart(2, '0')}`);
    unique(state, task.id);
    assert.equal(task.zone, zoneFile.zone);
    assert.equal(byNpc.get(task.giver)?.[1], task.zone, `${task.id}: giver zone`);
    assert.ok([...task.title.vi].length <= 50 && [...task.title.en].length <= 50);
    assert.equal(task.payMinutes, Math.round(task.estMin));
    assert.ok(task.hours, `${task.id}: giver needs a schedule`);
    checkHours(task.hours, task.giver);
    assert.ok(task.estMin <= slots(task.hours).length * 5, `${task.id}: task exceeds its game-clock window`);
    givers.add(task.giver);
    kinds.add(task.kind);
    task.steps.forEach(step => {
      checkStep(step);
      if (step.kind === 'talk') checkHours(task.hours, step.npc);
      if (step.kind === 'job') assert.ok(step.anyJob === true || step.rank === 'hoc_viec');
      assert.ok(!['rent', 'buy'].includes(step.kind), `${task.id}: beginner requires purchase`);
    });
    assert.ok(task.steps.some(step => step.kind !== 'talk'), `${task.id}: talk-only task`);
    let taskLines = 0;
    for (const [phase, prefix] of [['offer', 'o'], ['progress', 'p'], ['done', 'd']]) {
      for (const [lineIndex, line] of task.lines[phase].entries()) {
        assert.equal(line.id, `${task.id}.${prefix}${lineIndex + 1}`);
        assert.equal(line.speaker, task.giver);
        checkLine(line, `content/v2/tasks/${name}`, 'tasks', state);
        taskLines += 1;
      }
    }
    assert.ok(taskLines >= 3 && taskLines <= 5);
    lineCount += taskLines;
  }
  assert.ok(givers.size >= 4, `${zoneFile.zone}: too few givers`);
  assert.ok(kinds.size >= 4, `${zoneFile.zone}: too few kinds`);
  assert.ok(zoneFile.templates.filter(task => task.giver === tin[zoneFile.zone]).length >= 2, `${zoneFile.zone}: tin phố giver`);
  return { givers: givers.size, kinds: kinds.size, lines: lineCount };
}

test('individual finished content, schema, semantics, and voice exports', () => {
  const sideSchema = readJson(new URL('_schema.json', sideDir));
  const taskSchema = readJson(new URL('_schema.json', taskDir));
  const stories = loadFolder(sideDir, /^s_.*\.json$/u);
  const tasks = loadFolder(taskDir, /^viec_pho_.*\.json$/u);
  assert.ok(stories.length && tasks.length, 'no finished story or task batch');
  const state = makeState();
  for (const { name, data } of stories) {
    const lines = checkStory(data, name, sideSchema, state);
    console.log(`STORY ${data.id} scenes=${data.scenes.length} lines=${lines} estMin=${data.estMin} reward=${rare[data.owner] || '-'}`);
  }
  for (const { name, data } of tasks) {
    const info = checkTaskFile(data, name, taskSchema, state);
    console.log(`TASKS ${data.zone} templates=${data.templates.length} givers=${info.givers} kinds=${info.kinds} lines=${info.lines}`);
  }
  for (const [speaker, count] of state.swaps) assert.ok(count / state.counts.get(speaker) <= 0.05, `${speaker}: too many n/l swaps`);
  checkVoice('side', stories, state);
  checkVoice('tasks', tasks, state);
});

test('complete G13c coverage, distribution, and target totals', () => {
  const stories = loadFolder(sideDir, /^s_.*\.json$/u);
  const tasks = loadFolder(taskDir, /^viec_pho_.*\.json$/u);
  assert.deepEqual(stories.map(({ data }) => data.id).sort(), [...storyIds].sort());
  assert.deepEqual(tasks.map(({ data }) => data.zone).sort(), Object.keys(storyOwners).sort());
  assert.equal(tasks.reduce((sum, entry) => sum + entry.data.templates.length, 0), 60);
  assert.ok(tasks.flatMap(entry => entry.data.templates).filter(task => task.needsVehicle).length <= 10);
  assert.ok(stories.filter(({ data }) => data.scenes.some(scene => scene.cast.some(npc => npc !== data.owner))).length >= 20);
  const activities = new Set();
  for (const { data } of stories) for (const scene of data.scenes) for (const beat of scene.beats) if (beat.type === 'step') {
    if (beat.step.kind === 'job') activities.add(beat.step.job);
    else if (['photo', 'fish', 'eat', 'gift', 'so', 'ride'].includes(beat.step.kind)) activities.add(beat.step.kind);
  }
  assert.ok(activities.size >= 14, `only ${activities.size} activities`);
  const sideVoice = readJson(new URL('_voice_G13c.json', sideDir));
  const taskVoice = readJson(new URL('_voice_G13c.json', taskDir));
  assert.ok(sideVoice.lines.length >= 1400 && sideVoice.lines.length <= 1800, `side lines ${sideVoice.lines.length}`);
  assert.ok(taskVoice.lines.length >= 180 && taskVoice.lines.length <= 300, `task lines ${taskVoice.lines.length}`);
  const seconds = voice => round1(voice.lines.reduce((sum, line) => sum + line.estSec, 0));
  console.log(`TOTAL stories=${stories.length} sideLines=${sideVoice.lines.length} sideSec=${seconds(sideVoice)} storyMinutes=${round1(stories.reduce((sum, entry) => sum + entry.data.estMin, 0))}`);
  console.log(`TOTAL templates=60 taskLines=${taskVoice.lines.length} taskSec=${seconds(taskVoice)} activities=${activities.size}`);
});
