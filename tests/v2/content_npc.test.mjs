// G13a — kiểm nội dung NPC v2 (định dạng tạm hp.v2.interim.npc/1; bộ chuyển G0 sẽ đổi sang hợp đồng G0).
// Tệp này GIỐNG HỆT nhau ở G13a1..G13a4 (đề chép nguyên văn) để 4 nhánh gộp không xung đột.
// Chạy: node --test tests/v2/content_npc.test.mjs   (HPW_V2_NPC_ALL=1 → đòi đủ 80 NPC)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { brandHits } from '../../tools/ci_brand_grep.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const dir = path.join(root, 'content/v2/npc');
const schema = JSON.parse(fs.readFileSync(path.join(dir, '_schema.json'), 'utf8'));

// [npc_id, khu, giữ, voiceRole, giọng, giờ làm GDD §9.5] — bảng chung G13a/b/c/d, chép nguyên văn
const NPC_TABLE = [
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
  ['n40_ba_nam', 'K4', 1, 'f_elder', 'hp', '06–17'], ['n41_co_man', 'K5', 1, 'f_middle', 'hp', '05–14'], ['n42_anh_hien', 'K5', 1, 'f_adult', 'hp', '06–22'],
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
const BY_ID = new Map(NPC_TABLE.map(([id, zone, kept, voiceRole, accent, hours], i) => [id, { row: i + 1, zone, kept: !!kept, voiceRole, accent, hours }]));
const FREE_HOURS = new Set(['n46_chi_hue', 'n52_bac_bay', 'n54_chi_trang']); // '0–24' / 'theo ca': chỉ đòi ≥ 8 giờ work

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
const hoursOf = spec => { // '04–10, 16–21' → Set giờ nguyên; '18–04' quấn qua nửa đêm
  const set = new Set();
  for (const m of spec.matchAll(/(\d{1,2})–(\d{1,2})/g)) { let a = +m[1]; const b = +m[2]; while (a !== b) { set.add(a); a = (a + 1) % 24; } }
  return set;
};
const allLines = p => [...p.lines, ...Object.values(p.relLines).flat(), ...Object.values(p.giftLines).flat()];

const files = fs.readdirSync(dir).filter(f => /^n\d{2}_.+\.json$/.test(f)).sort();
const profiles = files.map(f => ({ f, p: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) }));
const voiceFiles = fs.readdirSync(dir).filter(f => /^_voice_G13a[1-4]\.json$/.test(f)).sort();

test('có ít nhất một tệp NPC và một tệp xuất giọng', () => {
  assert.ok(profiles.length > 0, 'không có content/v2/npc/n??_*.json');
  assert.ok(voiceFiles.length > 0, 'không có content/v2/npc/_voice_G13a?.json');
  if (process.env.HPW_V2_NPC_ALL === '1') assert.equal(profiles.length, 80);
});

test('schema: mọi hồ sơ hợp lệ theo _schema.json', () => {
  const errs = profiles.flatMap(({ f, p }) => validate(schema, p).map(e => `${f} ${e}`));
  assert.deepEqual(errs.slice(0, 40), []);
});

test('id, hàng, khu, giữ, giờ, voiceRole, giọng khớp bảng chung; tên tệp = id', () => {
  for (const { f, p } of profiles) {
    const row = BY_ID.get(p.id);
    assert.ok(row, `${f}: id ${p.id} không có trong bảng 80`);
    assert.equal(f, `${p.id}.json`);
    assert.equal(p.row, row.row, `${p.id} row`); assert.equal(p.zone, row.zone, `${p.id} zone`);
    assert.equal(p.kept, row.kept, `${p.id} kept`); assert.equal(p.hours, row.hours, `${p.id} hours`);
    assert.equal(p.voiceRole, `${p.gender}_${p.ageBand}`, `${p.id} voiceRole = gender_ageBand`);
    assert.equal(p.voiceRole, row.voiceRole, `${p.id} voiceRole theo bảng chung`); assert.equal(p.accent, row.accent, `${p.id} accent theo bảng chung`);
    for (const k of p.knows) { assert.ok(BY_ID.has(k.npc), `${p.id} knows ${k.npc} không có`); assert.notEqual(k.npc, p.id); }
    if (!p.kept) assert.equal(p.legacyHint, undefined, `${p.id}: legacyHint chỉ cho NPC giữ`);
  }
});

test('lịch: liền mạch 0→24, giờ work khớp đúng giờ làm GDD', () => {
  for (const { p } of profiles) {
    let h = 0;
    for (const b of p.schedule) { assert.equal(b.from, h, `${p.id} lịch hở/chồng tại ${h}`); assert.ok(b.to > b.from, `${p.id} ${b.from}>${b.to}`); h = b.to; }
    assert.equal(h, 24, `${p.id} lịch không kết thúc ở 24`);
    const work = new Set(p.schedule.filter(b => b.activity === 'work').flatMap(b => Array.from({ length: b.to - b.from }, (_, i) => b.from + i)));
    if (FREE_HOURS.has(p.id)) { assert.ok(work.size >= 8, `${p.id} ít hơn 8 giờ work`); continue; }
    const want = hoursOf(p.hours);
    assert.deepEqual([...work].sort((a, b) => a - b), [...want].sort((a, b) => a - b), `${p.id} giờ work ≠ ${p.hours}`);
    assert.ok(p.schedule.some(b => b.activity === 'home' || b.activity === 'sleep'), `${p.id} không có giờ ở nhà`);
  }
});

test('câu thoại: id duy nhất, voiceRole, estSec, EN đủ, không ký hiệu chèn, không trùng VI', () => {
  const ids = new Set(); const vis = new Map();
  for (const { p } of profiles) {
    for (const l of allLines(p)) {
      assert.ok(l.id.startsWith(p.id + '.'), `${l.id} không thuộc ${p.id}`);
      assert.ok(!ids.has(l.id), `trùng id ${l.id}`); ids.add(l.id);
      assert.equal(l.voiceRole, p.voiceRole, `${l.id} voiceRole`);
      assert.equal(l.estSec, estSec(l.vi), `${l.id} estSec phải = ${estSec(l.vi)}`);
      for (const s of [l.vi, l.en]) assert.ok(!/[{}<>\[\]#@*_]/.test(s), `${l.id}: ký hiệu chèn/markup trong câu`);
      const letters = (l.en.match(/\p{L}/gu) || []).length, marks = (l.en.match(VI_MARK) || []).length;
      assert.ok(letters >= 2 && marks / letters <= 0.15, `${l.id}: EN có vẻ chưa dịch: ${l.en}`);
      assert.notEqual(l.en.trim(), l.vi.trim(), `${l.id}: EN = VI`);
      for (const w of l.nl_intentional) assert.ok(l.vi.includes(w), `${l.id}: nl_intentional '${w}' không có trong VI`);
      const key = l.vi.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
      assert.ok(!vis.has(key), `${l.id}: VI trùng với ${vis.get(key)}`); vis.set(key, l.id);
    }
  }
});

test('độ phủ ngữ cảnh mỗi NPC (GDD §9.4)', () => {
  for (const { p } of profiles) {
    const L = p.lines, c = k => L.filter(l => l.ctx.kind === k).length;
    assert.ok(L.every(l => /\.d\d\d$/.test(l.id)), `${p.id}: lines dùng .dNN`);
    assert.ok(Object.values(p.relLines).flat().every(l => /\.r\d\d$/.test(l.id) && l.ctx.kind === 'rel' && l.ctx.rel), `${p.id}: relLines dùng .rNN, kind rel, ctx.rel`);
    for (const [lv, arr] of Object.entries(p.relLines)) assert.ok(arr.every(l => l.ctx.rel === lv), `${p.id}: relLines.${lv} ctx.rel`);
    assert.ok(Object.values(p.giftLines).flat().every(l => /\.g\d\d$/.test(l.id) && l.ctx.kind === 'gift'), `${p.id}: giftLines dùng .gNN, kind gift`);
    assert.ok(c('greet') >= 4 && c('bye') >= 2 && c('tip') >= 3 && c('event') >= 2 && c('work') >= 3, `${p.id}: thiếu greet≥4/bye≥2/tip≥3/event≥2/work≥3`);
    const periods = new Set(L.map(l => l.ctx.period).filter(Boolean)); assert.ok(periods.size >= 3, `${p.id}: < 3 buổi khác nhau`);
    const wx = L.filter(l => l.ctx.weather); assert.ok(wx.length >= 4 && wx.filter(l => l.ctx.weather === 'mua').length >= 2, `${p.id}: thời tiết ≥4, mưa ≥2`);
    const aft = new Set(L.map(l => l.ctx.after).filter(Boolean)); assert.ok(aft.size >= 3, `${p.id}: after_job ≥ 3 nghề/nhóm khác nhau`);
    const all = allLines(p);
    assert.equal(p.meta.lineCount, all.length, `${p.id} meta.lineCount`);
    assert.equal(p.meta.viChars, all.reduce((s, l) => s + [...l.vi].length, 0), `${p.id} meta.viChars`);
    assert.equal(p.meta.estSec, Math.round(all.reduce((s, l) => s + l.estSec, 0) * 10) / 10, `${p.id} meta.estSec`);
  }
});

test('không tên thương hiệu thật (tools/ci_brand_grep.mjs brandHits) trong mọi chuỗi', () => {
  const hits = [];
  const KEYS = new Set(['vi', 'en', 'near', 'note']);
  const walk = (v, at, k = '') => { if (typeof v === 'string') { if (!KEYS.has(k)) return; const h = brandHits(v); if (h.length) hits.push(`${at}: ${h.map(x => x.text).join(',')}`); } else if (v && typeof v === 'object') for (const [kk, x] of Object.entries(v)) walk(x, `${at}.${kk}`, Array.isArray(v) ? k : kk); };
  for (const { f, p } of profiles) walk(p, f);
  assert.deepEqual(hits, []);
});

test('tệp xuất giọng _voice_G13a?.json khớp đúng câu trong hồ sơ', () => {
  const byId = new Map(profiles.flatMap(({ p }) => allLines(p).map(l => [l.id, { l, p }])));
  const seen = new Set();
  for (const vf of voiceFiles) {
    const v = JSON.parse(fs.readFileSync(path.join(dir, vf), 'utf8'));
    assert.equal(v.format, 'hp.v2.interim.voice/1'); assert.equal(v.job, vf.slice(7, -5));
    for (const id of v.npcIds) assert.ok(profiles.some(({ p }) => p.id === id), `${vf}: npcIds ${id} chưa có hồ sơ`);
    for (const e of v.lines) {
      const hit = byId.get(e.lineId); assert.ok(hit, `${vf}: ${e.lineId} không có trong hồ sơ`);
      assert.ok(v.npcIds.includes(hit.p.id), `${vf}: ${e.lineId} ngoài npcIds`);
      assert.ok(!seen.has(e.lineId), `${e.lineId} xuất 2 lần`); seen.add(e.lineId);
      assert.deepEqual([e.speaker, e.voiceRole, e.emotion, e.vi, e.en, e.estSec, JSON.stringify(e.nl_intentional)],
        [hit.p.id, hit.l.voiceRole, hit.l.emotion, hit.l.vi, hit.l.en, hit.l.estSec, JSON.stringify(hit.l.nl_intentional)], `${e.lineId} lệch hồ sơ`);
      assert.equal(e.file, `content/v2/npc/${hit.p.id}.json`);
    }
  }
  assert.deepEqual([...byId.keys()].filter(id => !seen.has(id)).slice(0, 20), [], 'câu chưa xuất giọng');
});
