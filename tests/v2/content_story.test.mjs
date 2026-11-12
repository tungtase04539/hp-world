import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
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

const ROOT = path.resolve(import.meta.dirname, '../..');
const STORY_DIR = path.join(ROOT, 'content/v2/story');
const ORIGINS = ['sinh_vien', 'dan_chai', 'van_phong', 'tho_cang', 'bep_que', 'tai_xe'];
const CHAPTER_IDS = [...ORIGINS.map(origin => `ch0_${origin}`), ...[1, 2, 3, 4, 5, 6].map(chapter => `ch${chapter}`)];
const JSON_FILES = [...CHAPTER_IDS.map(id => `${id}.json`), 'story_index.json', '_schema.json', '_voice_G13b.json', 'unlock_copy.json'];
const NPC = new Map(NPC_TABLE.map(row => [row[0], row]));
const ZONES = ['K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'K7', 'K8'];
const JOBS = ['boc_xep', 'lai_cau', 'hoa_tieu', 'tho_han', 'phu_bep', 'banh_da_cua', 'nem_cua_be', 'banh_mi_que', 'tra_da', 'ca_phe', 'xe_om', 'giao_hang', 'taxi', 'xe_tai_cang', 'chup_anh', 'huong_dan_vien', 'sua_xe', 'ban_hang_cho', 'ngu_dan_song', 'nghe_si'];
const EVENTS = ['mua_rao', 'tau_vao', 'xe_chet_may', 'khach_lac', 'dam_cuoi', 'cho_phien', 'ca_ve_ben', 'ket_xe', 'mat_dien', 'le_den_dinh', 'chim_song_long', 'dem_nhac'];
const SO = ['dia_danh', 'cong_trinh', 'chuyen_cu', 'am_thuc', 'ca', 'dieu', 'do_hiem', 'anh'];
const SIDES = ['s_tuan_dau_linh', ...['n02_chi_thao','n07_bac_toan','n04_chi_mai','n05_co_ba','n10_bac_tu','n20_ba_quynh','n11_bac_nghiem','n15_ong_son','n16_hieu','n19_vy','n29_ong_mui','n23_co_thoa','n25_bao','n30_thu','n21_chi_yen','n37_ong_khai','n31_bac_hai','n33_co_hoa','n36_chu_phong','n38_ngoc','n46_chi_hue','n47_kien','n45_anh_dat','n49_ong_luan','n50_xuan','n52_bac_bay','n59_ong_long','n54_chi_trang','n56_chi_duyen','n60_sang','n62_ong_nam_dinh','n61_co_kim','n63_ha','n69_ba_sen','n70_cu_thinh','n71_chi_phuong','n79_ong_bon','n73_ong_trung','n74_hau','n80_khoa'].map(id => `s_${id}`)];
const RARES = ['r01_thu_cu_that_lac','r02_tem_buu_dien_cu','r03_dong_ho_qua_quyt','r04_hai_do_cu','r05_chia_khoa_co','r06_ve_tau_cu','r07_quan_co_sut','r08_anh_cuoi_den_trang','r09_canh_hoa_ep','r10_mo_neo_nho','r11_phao_luoi_go','r12_bua_dong_thuyen','r13_the_cong_cang_cu','r14_moc_cau_mo_hinh','r15_kinh_han_cu','r16_cap_long_com_ca','r17_den_bao_cau_cang','r18_khung_dieu_tre','r19_dui_trong_le','r20_qua_cau_long_ga','r21_so_chep_tay_bep','r22_mam_go_ban_xoi','r23_long_chim_tre','r24_dia_than_cu','r25_chuong_xich_lo','r26_ve_xem_hat_cu','r27_ban_do_ve_tay','r28_bien_go_quan_cu','r29_noi_dat_bep_phuong','r30_ngoi_mai_cu'];
const GUIDES = {sinh_vien:'n08_minh', dan_chai:'n22_chu_loc', van_phong:'n12_chi_hong', tho_cang:'n51_chu_thang', bep_que:'n09_co_nu', tai_xe:'n44_chu_lam'};
const KNOWN = {sinh_vien:['n80_khoa','n06_anh_phuc','n03_bac_truc'], dan_chai:['n33_co_hoa','n31_bac_hai','n25_bao'], van_phong:['n13_anh_quang','n20_ba_quynh','n17_chi_lan'], tho_cang:['n53_anh_manh','n56_chi_duyen','n52_bac_bay'], bep_que:['n05_co_ba','n28_chi_nga','n61_co_kim'], tai_xe:['n43_chi_binh','n42_anh_hien','n45_anh_dat']};
const START_ZONES = {sinh_vien:'K1',dan_chai:'K3',van_phong:'K2',tho_cang:'K6',bep_que:'K1',tai_xe:'K5'};
const RANGES = [[20,30],[21,29],[26,34],[26,34],[30,40],[30,40],[30,40]];
const SYSTEMS = [
  ['appearance','phone','job_shift','room','needs','talent_trial'],
  ['so','map','bench_tea','job_board','rent_vehicle','second_job','street_events','goal'],
  ['own_vehicle_in_job','regulars','night_shift'], ['personal_stories','rep_boards'],
  ['group_jobs','port_high_ranks'], ['rank_chu','shop_helper','passive_income'], ['goal_nguoi_hai_phong','goal_chu_goc_pho']
];
const TALENTS = [['chọn nhánh thử'],['Buôn bán','Giao tế'],['Nghệ sĩ đường phố'],['Dân phố cổ'],['Tay lái','Sông nước'],['Bếp & khéo tay'],['Thể thao & trí tuệ']];
const round = number => Math.round((number + Number.EPSILON) * 10) / 10;
const json = file => JSON.parse(fs.readFileSync(path.join(STORY_DIR, file), 'utf8'));
const schema = json('_schema.json');
const storyIndex = json('story_index.json');
const voice = json('_voice_G13b.json');
const chapters = CHAPTER_IDS.map(id => json(`${id}.json`));
const chapterById = new Map(chapters.map(chapter => [chapter.id, chapter]));

function exactKeys(value, required, optional = []) {
  const keys = Object.keys(value);
  for (const key of required) assert.ok(keys.includes(key), `missing ${key} in ${JSON.stringify(value)}`);
  for (const key of keys) assert.ok(required.includes(key) || optional.includes(key), `unexpected ${key} in ${JSON.stringify(value)}`);
}

function allBeats(beats) {
  return beats.flatMap(beat => [beat, ...(beat.type === 'if' ? allBeats([...beat.then, ...beat.else]) : beat.type === 'by_origin' ? Object.values(beat.variants).flatMap(allBeats) : [])]);
}

function sceneLines(scene) {
  return allBeats(scene.beats).flatMap(beat => beat.type === 'line' ? [beat.line] : beat.type === 'choice' ? beat.options.map(option => option.reply) : []);
}

function sceneTalkSeconds(beats) {
  return beats.reduce((total, beat) => {
    if (beat.type === 'line') return total + beat.line.estSec + 1.5;
    if (beat.type === 'choice') return total + Math.max(...beat.options.map(option => option.reply.estSec + 1.5));
    if (beat.type === 'if') return total + Math.max(sceneTalkSeconds(beat.then), sceneTalkSeconds(beat.else));
    if (beat.type === 'by_origin') return total + Math.max(...Object.values(beat.variants).map(sceneTalkSeconds));
    return total;
  }, 0);
}

test('complete file set, UTF-8/NFC formatting and both schema entry points', () => {
  assert.deepEqual(fs.readdirSync(STORY_DIR).sort(), [...JSON_FILES].sort());
  for (const file of JSON_FILES) {
    const bytes = fs.readFileSync(path.join(STORY_DIR, file));
    assert.notDeepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf], `${file}: BOM`);
    const source = new TextDecoder('utf-8', {fatal:true}).decode(bytes);
    assert.ok(!source.includes('\r'), `${file}: CR`);
    assert.equal(source, source.normalize('NFC'), `${file}: not NFC`);
    assert.equal(source, `${JSON.stringify(JSON.parse(source), null, 2)}\n`, `${file}: indentation`);
  }
  assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
  for (const chapter of chapters) assert.deepEqual(validate(schema.$defs.chapter, chapter, '$', schema), [], chapter.id);
  assert.deepEqual(validate(schema.$defs.index, storyIndex, '$', schema), []);
  assert.deepEqual(validate(schema.$defs.voice, voice, '$', schema), []);
});

test('fixed chapters, exact gates and unlock tables', () => {
  assert.equal(NPC_TABLE.length, 80);
  assert.equal(NPC.size, 80);
  assert.deepEqual(chapters.map(chapter => chapter.id), CHAPTER_IDS);
  const pairs = [['cang','am_thuc'],['cang','van_tai'],['cang','dich_vu'],['am_thuc','van_tai'],['am_thuc','dich_vu'],['van_tai','dich_vu']];
  const expectedRequires = [[],[{kind:'chapter_done',id:'ch0'}],[{kind:'rank',rank:'tho'}],[{kind:'rel_count',level:'quen',count:3},{kind:'quality_shifts',min:1,count:10}],[{kind:'any',of:[{kind:'rank',rank:'tho_ca'},...pairs.map(groups => ({kind:'rank',rank:'tho',groups}))]}],[{kind:'rank',rank:'tho_ca'},{kind:'any',of:[{kind:'owns',what:'cart'},{kind:'owns',what:'stall'}]}],[{kind:'reputation',min:1000},{kind:'shop_level',min:2}]];
  const expectedZones = [null,['K3'],['K2','K5'],['K7','K8'],['K6','K4'],ZONES,[]];
  for (const chapter of chapters) {
    assert.equal(chapter.scenes.length, chapter.chapter === 0 ? 3 : chapter.chapter === 1 ? 4 : 5, chapter.id);
    assert.equal(chapter.origin, chapter.chapter === 0 ? chapter.id.slice(4) : null, chapter.id);
    assert.deepEqual(chapter.requires, expectedRequires[chapter.chapter], chapter.id);
    assert.deepEqual(chapter.unlocks.systems, SYSTEMS[chapter.chapter], chapter.id);
    assert.deepEqual(chapter.unlocks.talentBranch, TALENTS[chapter.chapter], chapter.id);
    const start = START_ZONES[chapter.origin];
    assert.deepEqual(chapter.unlocks.zones, chapter.chapter === 0 ? (start === 'K1' ? ['K1'] : [start,'K1']) : expectedZones[chapter.chapter], chapter.id);
  }
});

function checkText(value, location) {
  if (Array.isArray(value)) return value.forEach((entry, index) => checkText(entry, `${location}[${index}]`));
  if (!value || typeof value !== 'object') return;
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === 'string' && ['vi','en','near','note','title','body'].includes(key)) {
      assert.deepEqual(brandHits(entry), [], `${location}.${key}: ${entry}`);
      assert.equal(entry, entry.normalize('NFC'), `${location}.${key}: NFC`);
      if (key === 'vi' || key === 'en') assert.doesNotMatch(entry, /[{}<>\[\]#@*_]/u, `${location}.${key}`);
      if (key === 'en' && typeof value.vi === 'string') {
        const letters = [...entry.matchAll(/\p{L}/gu)].length;
        const marked = (entry.match(VI_MARK) || []).length;
        assert.ok(letters >= 2 && marked / letters <= 0.15 && entry !== value.vi, `${location}: EN ${marked}/${letters}: ${entry}`);
      }
    }
    checkText(entry, `${location}.${key}`);
  }
}

function withinHours(scene, speaker) {
  if (!scene.hours) return true;
  const schedule = NPC.get(speaker)[5];
  if (schedule === 'theo ca' || schedule.startsWith('0–24')) return true;
  return [...schedule.matchAll(/(\d{1,2})–(\d{1,2})/gu)].some(match => {
    const start = Number(match[1]);
    const end = Number(match[2]);
    return end > start ? scene.hours.from >= start && scene.hours.to <= end : (scene.hours.from >= start || scene.hours.to <= end);
  });
}

function checkFlow(beats, incoming, location) {
  let tails = incoming;
  for (const beat of beats) {
    if (beat.type === 'line') tails = tails.map(count => count + 1);
    if (beat.type === 'note' || beat.type === 'step') tails = [0];
    if (beat.type === 'choice') tails = [1];
    if (beat.type === 'if') tails = [...checkFlow(beat.then, tails, location), ...checkFlow(beat.else, tails, location)];
    if (beat.type === 'by_origin') tails = Object.values(beat.variants).flatMap(branch => checkFlow(branch, tails, location));
    assert.ok(tails.every(count => count <= 14), `${location}: too many lines in a row`);
  }
  return tails;
}

function checkStep(step, location) {
  const fields = {
    go:[['kind','zone'],['near']], talk:[['kind','npc'],[]], job:[['kind','job','rank','anyJob'],['count']],
    eat:[['kind','zone'],['near']], rent:[['kind','what'],[]], buy:[['kind','what'],[]], ride:[['kind','what'],[]],
    so:[['kind','category'],['count']], photo:[['kind','subject'],['hours']], event:[['kind','event'],[]],
    wait:[['kind','hours'],[]], fish:[['kind'],['count']], gift:[['kind','npc'],[]], group:[['kind','job','players'],[]]
  };
  assert.ok(fields[step.kind], `${location}: unknown step ${step.kind}`);
  exactKeys(step, ...fields[step.kind]);
  if ('zone' in step) assert.ok(ZONES.includes(step.zone), location);
  if ('npc' in step) assert.ok(NPC.has(step.npc), location);
  if ('job' in step) assert.ok(JOBS.includes(step.job), location);
  if (step.kind === 'job') assert.equal(step.anyJob, true, location);
  if (step.kind === 'event') assert.ok(EVENTS.includes(step.event), location);
  if (step.kind === 'so') assert.ok(SO.includes(step.category), location);
  if (step.kind === 'rent') assert.ok(['room','cart','stall','front'].includes(step.what), location);
  if (step.kind === 'buy') assert.ok(['vehicle','gift','ingredient','decor'].includes(step.what), location);
  if (step.kind === 'ride') assert.ok(['bus','ferry','xe_om'].includes(step.what), location);
  if (step.kind === 'wait') assert.ok(step.hours >= 1 && step.hours <= 6, location);
  if (step.kind === 'group') assert.ok(step.players >= 2 && step.players <= 4, location);
}

function checkEffect(effect, chapter, location) {
  const fields = {flag:['kind','id'],rel:['kind','npc','delta'],regular:['kind','npc'],helper:['kind','npc'],unlock_side:['kind','id'],item:['kind','id']};
  assert.ok(fields[effect.kind], `${location}: unknown effect ${effect.kind}`);
  exactKeys(effect, fields[effect.kind]);
  if ('npc' in effect) assert.ok(NPC.has(effect.npc), location);
  if (effect.kind === 'flag') assert.match(effect.id, new RegExp(`^f_ch${chapter.chapter}_[a-z0-9_]+$`, 'u'), location);
  if (effect.kind === 'rel') assert.ok(Number.isInteger(effect.delta) && effect.delta >= 1 && effect.delta <= 10, location);
  if (effect.kind === 'helper') assert.equal(chapter.chapter, 5, location);
  if (effect.kind === 'unlock_side') assert.ok(SIDES.includes(effect.id), location);
  if (effect.kind === 'item') assert.ok(RARES.includes(effect.id), location);
}

test('scene shapes, all identifiers, cast, speaker roles, schedules and choice mechanics', () => {
  const ids = new Set();
  const texts = new Map();
  const regulars = [];
  const helpers = [];
  const unique = (id, location) => { assert.ok(!ids.has(id), `${location}: repeated ${id}`); ids.add(id); };
  for (const chapter of chapters) {
    unique(chapter.id, chapter.id);
    let pureTalk = 0;
    let chapterChoices = 0;
    for (const [sceneIndex, scene] of chapter.scenes.entries()) {
      const location = `${chapter.id}.s${String(sceneIndex + 1).padStart(2, '0')}`;
      assert.equal(scene.id, location);
      unique(scene.id, location);
      assert.equal(new Set(scene.cast).size, scene.cast.length, location);
      assert.ok(scene.cast.every(id => NPC.has(id)), location);
      assert.ok(ZONES.includes(scene.place.zone), location);
      if (scene.hours) assert.ok(scene.hours.from < scene.hours.to, `${location}: invalid hours`);
      if (!scene.beats.some(beat => beat.type === 'step')) pureTalk++;
      assert.ok(scene.beats.filter(beat => beat.type === 'note').length <= 2, location);
      assert.ok(scene.playMin >= 0, location);
      if (scene.beats.some(beat => beat.type === 'step' && beat.step.kind !== 'wait')) assert.ok(scene.playMin > 0, location);
      if (scene.weather) assert.ok(scene.beats.some(beat => beat.type === 'note'), `${location}: weather needs fallback note`);
      let lineNumber = 0;
      let choiceNumber = 0;
      function checkLine(line) {
        const expected = `${location}.l${String(++lineNumber).padStart(3, '0')}`;
        assert.equal(line.id, expected);
        unique(line.id, location);
        assert.ok(NPC.has(line.speaker), line.id);
        assert.ok(scene.cast.includes(line.speaker), line.id);
        const row = NPC.get(line.speaker);
        assert.equal(line.voiceRole, row[3], line.id);
        assert.equal(line.estSec, estSec(line.vi), line.id);
        assert.ok([...line.vi].length <= 120 && [...line.en].length <= 160, line.id);
        assert.equal(line.ctx.kind, 'story', line.id);
        if (line.nl_intentional.length) {
          assert.equal(row[4], 'hp', line.id);
          assert.ok(!row[3].endsWith('_elder'), line.id);
          assert.ok(line.nl_intentional.every(word => line.vi.includes(word)), line.id);
        }
        const recording = (location === 'ch0_bep_que.s02' && line.speaker === 'n28_chi_nga') || (location === 'ch0_tai_xe.s02' && line.speaker === 'n45_anh_dat');
        assert.ok(recording || withinHours(scene, line.speaker), `${line.id}: outside ${row[5]}`);
        assert.ok(!texts.has(line.vi), `${line.id}: duplicate ${texts.get(line.vi)}`);
        texts.set(line.vi, line.id);
      }
      function checkBeats(beats, insideBranch = false) {
        for (const beat of beats) {
          if (insideBranch) assert.ok(['line','note'].includes(beat.type), `${location}: nested beat ${beat.type}`);
          if (beat.type === 'line') { exactKeys(beat, ['type','line']); checkLine(beat.line); }
          if (beat.type === 'note') {
            exactKeys(beat, ['type','text']);
            assert.ok([...beat.text.vi].length <= 100 && [...beat.text.en].length <= 160, location);
          }
          if (beat.type === 'step') { exactKeys(beat, ['type','step']); checkStep(beat.step, location); }
          if (beat.type === 'choice') {
            exactKeys(beat, ['type','id','options']);
            const choiceId = `${location}.c${++choiceNumber}`;
            assert.equal(beat.id, choiceId); unique(beat.id, location); chapterChoices++;
            for (const [optionIndex, option] of beat.options.entries()) {
              assert.equal(option.id, `${choiceId}.${'abc'[optionIndex]}`); unique(option.id, location);
              assert.ok([...option.text.vi].length <= 80 && [...option.text.en].length <= 160, option.id);
              for (const effect of option.effects) {
                checkEffect(effect, chapter, option.id);
                if (effect.kind === 'regular') regulars.push([chapter.chapter, effect.npc, beat.id]);
                if (effect.kind === 'helper') helpers.push([chapter.chapter, effect.npc, beat.id]);
              }
              checkLine(option.reply);
            }
          }
          if (beat.type === 'if') {
            exactKeys(beat, ['type','flag','then','else']);
            assert.ok(beat.then.length <= 6 && beat.else.length <= 6, location);
            checkBeats(beat.then, true); checkBeats(beat.else, true);
          }
          if (beat.type === 'by_origin') {
            exactKeys(beat, ['type','variants']);
            assert.notEqual(chapter.chapter, 0, location);
            assert.deepEqual(Object.keys(beat.variants).sort(), [...ORIGINS].sort());
            for (const branch of Object.values(beat.variants)) {
              assert.ok(branch.length >= 1 && branch.length <= 6, location);
              checkBeats(branch, true);
            }
          }
        }
      }
      checkBeats(scene.beats);
      checkFlow(scene.beats, [0], location);
      if (chapter.chapter === 0) {
        assert.ok(scene.cast.includes(GUIDES[chapter.origin]), location);
        assert.ok(sceneLines(scene).some(line => line.speaker === GUIDES[chapter.origin]), location);
      }
    }
    assert.ok(pureTalk <= 1, chapter.id);
    assert.ok(chapterChoices >= 1 && chapterChoices <= 3, chapter.id);
    const spoken = chapter.scenes.flatMap(sceneLines).map(line => line.speaker);
    if (chapter.chapter === 0) for (const id of KNOWN[chapter.origin]) assert.ok(spoken.includes(id), `${chapter.id}: ${id} never speaks`);
    else assert.ok(spoken.includes('n01_linh'), `${chapter.id}: Linh absent`);
  }
  assert.ok(regulars.length >= 2 && regulars.length <= 3);
  assert.equal(new Set(regulars.map(entry => entry[2])).size, 1);
  assert.ok(regulars.every(([number,id]) => number === 2 && ['K2','K5'].includes(NPC.get(id)[1])));
  assert.ok(helpers.length >= 2 && helpers.length <= 3);
  assert.equal(new Set(helpers.map(entry => entry[2])).size, 1);
});

test('all authored prose has clean brands, complete English and no duplicate or near-duplicate voiced lines', () => {
  for (const chapter of chapters) checkText(chapter, chapter.id);
  checkText(storyIndex, 'story_index');
  const lines = chapters.flatMap(chapter => chapter.scenes.flatMap(sceneLines));
  const wordGrams = text => {
    const words = text.toLocaleLowerCase('vi').normalize('NFC').match(/[\p{L}\p{N}]+/gu) || [];
    return new Set(words.slice(0, -2).map((_, index) => words.slice(index, index + 3).join(' ')));
  };
  const grams = lines.map(line => wordGrams(line.vi));
  const near = [];
  for (let current = 0; current < lines.length; current++) {
    for (let earlier = 0; earlier < current; earlier++) {
      const first = grams[current], second = grams[earlier];
      if (!first.size || !second.size) continue;
      let intersection = 0;
      for (const token of first) if (second.has(token)) intersection++;
      const similarity = intersection / (first.size + second.size - intersection);
      if (similarity >= 0.7) near.push(`${lines[earlier].id} / ${lines[current].id}: ${similarity}`);
    }
  }
  assert.deepEqual(near, []);
});

test('flags are registered, set before use on every origin path and affect later scenes', () => {
  const setFlags = [];
  for (const chapter of chapters) for (const scene of chapter.scenes) for (const beat of allBeats(scene.beats)) {
    if (beat.type !== 'choice') continue;
    for (const option of beat.options) for (const effect of option.effects) {
      if (effect.kind === 'flag') setFlags.push({id:effect.id,setIn:option.id,vi:option.text.vi,en:option.text.en});
    }
  }
  assert.equal(new Set(setFlags.map(flag => flag.id)).size, setFlags.length);
  assert.deepEqual(storyIndex.flags, setFlags);
  for (const origin of ORIGINS) {
    const available = new Set(ORIGINS.map(id => `origin_${id}`));
    for (const chapter of [chapterById.get(`ch0_${origin}`), ...chapters.filter(entry => entry.chapter > 0)]) {
      for (const scene of chapter.scenes) for (const beat of scene.beats) {
        if (beat.type === 'choice') for (const option of beat.options) for (const effect of option.effects) {
          if (effect.kind === 'flag') available.add(effect.id);
        }
        if (beat.type === 'if') assert.ok(available.has(beat.flag), `${origin}: ${scene.id} uses ${beat.flag} too early`);
      }
    }
  }
  const amends = chapterById.get('ch3');
  const amendsFlag = amends.scenes.flatMap(scene => scene.beats).find(beat => beat.type === 'if');
  assert.equal(amendsFlag.flag, 'f_ch3_ghi_lai');
  assert.notDeepEqual(amendsFlag.then, amendsFlag.else);
  assert.ok(amends.scenes.findIndex(scene => scene.beats.some(beat => beat.type === 'choice')) < amends.scenes.findIndex(scene => scene.beats.includes(amendsFlag)));
  const finale = chapterById.get('ch6').scenes.at(-1).beats.find(beat => beat.type === 'if');
  assert.equal(finale.flag, 'f_ch6_giay_nhan');
  assert.notDeepEqual(finale.then, finale.else);
  for (const chapter of chapters.filter(entry => entry.chapter >= 1 && entry.chapter <= 3)) {
    const variants = chapter.scenes.flatMap(scene => scene.beats).filter(beat => beat.type === 'by_origin');
    for (const origin of ORIGINS) assert.ok(variants.some(beat => beat.variants[origin].some(entry => entry.type === 'line' && entry.line.speaker === GUIDES[origin])), `${chapter.id}: ${origin} guide`);
  }
});

test('pacing, line totals, scene and index metadata exactly recompute', () => {
  let totalLines = 0;
  let totalSeconds = 0;
  console.log('chapter | scenes | lines | choices | steps | estMin | estSec');
  for (const chapter of chapters) {
    const lines = chapter.scenes.flatMap(sceneLines);
    const linesSeconds = round(lines.reduce((total, line) => total + line.estSec, 0));
    const viChars = lines.reduce((total, line) => total + [...line.vi].length, 0);
    assert.deepEqual(chapter.meta, {voicedLines:lines.length,viChars,estSec:linesSeconds,writtenBy:'G13b'}, chapter.id);
    const chapterMinutes = round(chapter.scenes.reduce((total, scene) => total + scene.estMin, 0));
    assert.equal(chapter.estMin, chapterMinutes, chapter.id);
    const [min, max] = RANGES[chapter.chapter];
    assert.ok(chapter.estMin >= min && chapter.estMin <= max, `${chapter.id}: ${chapter.estMin}`);
    if (chapter.chapter === 0) assert.ok(lines.length >= 32 && lines.length <= 48, chapter.id);
    else assert.ok(lines.length >= 90 && lines.length <= 130, chapter.id);
    for (const scene of chapter.scenes) {
      assert.equal(scene.talkMin, round(sceneTalkSeconds(scene.beats) / 60), scene.id);
      assert.equal(scene.estMin, round(scene.playMin + scene.talkMin), scene.id);
    }
    const beats = chapter.scenes.flatMap(scene => scene.beats);
    console.log(`${chapter.id} | ${chapter.scenes.length} | ${lines.length} | ${beats.filter(beat => beat.type === 'choice').length} | ${beats.filter(beat => beat.type === 'step').length} | ${chapter.estMin} | ${chapter.meta.estSec}`);
    totalLines += lines.length;
    totalSeconds += chapter.meta.estSec;
  }
  assert.ok(totalLines >= 820 && totalLines <= 1000, `total ${totalLines}`);
  assert.equal(storyIndex.totals.voicedLines, totalLines);
  assert.equal(storyIndex.totals.estSec, round(totalSeconds));
  assert.deepEqual(storyIndex.chapters, chapters.map(chapter => ({id:chapter.id,file:`content/v2/story/${chapter.id}.json`,chapter:chapter.chapter,origin:chapter.origin,estMin:chapter.estMin})));
  const common = chapters.filter(chapter => chapter.chapter > 0).reduce((total, chapter) => total + chapter.estMin, 0);
  for (const origin of ORIGINS) {
    const pathMin = round(chapterById.get(`ch0_${origin}`).estMin + common);
    assert.equal(storyIndex.totals.pathMin[origin], pathMin, origin);
    assert.ok(pathMin >= 195 && pathMin <= 235, `${origin}: ${pathMin}`);
    console.log(`path ${origin} | ${pathMin} min`);
  }
  console.log(`total | ${totalLines} lines | ${round(totalSeconds)} voiced seconds`);
});

test('voice export contains every chapter line exactly once, without drift', () => {
  assert.deepEqual(voice.files, CHAPTER_IDS.map(id => `content/v2/story/${id}.json`));
  const expected = chapters.flatMap(chapter => chapter.scenes.flatMap(scene => sceneLines(scene).map(line => ({
    lineId:line.id, file:`content/v2/story/${chapter.id}.json`, speaker:line.speaker, voiceRole:line.voiceRole,
    emotion:line.emotion, vi:line.vi, en:line.en, estSec:line.estSec, nl_intentional:line.nl_intentional
  }))));
  assert.equal(new Set(voice.lines.map(line => line.lineId)).size, voice.lines.length);
  assert.deepEqual(voice.lines, expected);
});

test('schema rejects missing, extra and out-of-range properties', () => {
  const example = structuredClone(chapters[0]);
  example.meta.writtenBy = 'other';
  example.scenes[0].place.zone = 'K9';
  example.scenes[0].extra = true;
  delete example.id;
  const errors = validate(schema.$defs.chapter, example, '$', schema);
  assert.ok(errors.some(error => error.includes('thiếu') && error.includes('id')));
  assert.ok(errors.some(error => error.includes('K9')));
  assert.ok(errors.some(error => error.includes('thừa') && error.includes('extra')));
  assert.ok(errors.some(error => error.includes('G13b')));
});
