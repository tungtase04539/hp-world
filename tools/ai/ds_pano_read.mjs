// ds_pano_read.mjs — DeepSeek-V4.1-Flash (vision) ĐỌC từng ảnh Street View thật thành dữ liệu có cấu trúc (Đợt 6, 21/10/2026):
// loại cảnh + camera trên đường công cộng, vạch sơn, MỌI mặt tiền (khung x0..x1, tầng, màu, kiểu… = trường fp_json W4-A + ghi chú
// cho gen_herokit), cây, đời sống phố, đất trống/tường/rào, ánh sáng. Đề: tools/ai/pano_read_prompt.md.
//
// Ảnh gửi = VÙNG GIỮA ảnh thật cắt ĐÚNG FOV/tâm camera game (hộp cắt + che xám của tools/qa/pano_pair.py → x của model khớp
// x trên ảnh game 1280×634, nửa FOV ngang 49,4°), cắt từ ảnh gốc (1114×552 px) rồi phóng lên --w (mặc định 1680 → ~900 token
// ảnh; API cắt ~1.000 token/ảnh). Mỗi view → <out>/<pano>_hHHH.json (gọn, không suy luận); tổng hợp <out>/_index.json + _index.csv.
// Chạy tiếp được: view đã có JSON cùng cấu hình bỏ qua (trừ --force). Trần song song 64. Tiến độ: <out>/_status.json
// {done, total, failed, startedAt, finishedAt, usd} ghi lúc bắt đầu, mỗi 25 view và lúc xong (agent khác thăm dò tệp này). View ảnh hỏng (stats.json excluded
// của lượt so sánh 19/10, 23 view) bỏ qua; --include-bad để đọc cả.
//
// usage: node tools/ai/ds_pano_read.mjs --out audit/pano_read_v1 [ids… | all | ids.json] [--concurrency 64] [--force]
//          [--prompt tools/ai/pano_read_prompt.md] [--w 1680] [--no-thinking] [--limit N] [--index-only] [--dump-crop dir]
//        id = pano_100_h090 | pano_100 (8 hướng) | 100 ; mặc định all (mọi pano_XXX_hHHH_p0.jpg trong audit/550_pano_…).
// In MỘT dòng JSON trạng thái: {ok, done, skipped, failed, usd, rows, out}.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { chat } from './ds_min.mjs';
import { parseArgs, pool, extractJson } from './ds_lib.mjs';
import { FP_ENUMS } from '../../js/buildings_data.js';
import { BRAND_WATCH } from '../../js/brands.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
export const REAL_DIR = path.join(ROOT, 'audit', '550_pano_dai_trung_tam_hai_phong');
export const MAX_CONC = 64;   // 21/10: 64 song song đã duyệt (DeepSeek chịu được); chạy lô lớn CHỈ giờ thấp điểm (--stop-at, KNOWLEDGE §8b)
// 23 view ảnh thật hỏng (hp-world-work/pano_full/report/stats.json → excluded, docs/audit/SO_SANH_PANO_2026-10.md §2)
export const BAD_VIEWS = ['pano_001_h000', 'pano_001_h315', 'pano_002_h000', 'pano_263_h000', 'pano_263_h045', 'pano_263_h090', 'pano_263_h180',
  'pano_263_h225', 'pano_263_h270', 'pano_263_h315', 'pano_264_h000', 'pano_264_h045', 'pano_264_h090', 'pano_264_h135', 'pano_264_h180',
  'pano_264_h225', 'pano_264_h270', 'pano_264_h315', 'pano_439_h270', 'pano_516_h225', 'pano_535_h045', 'pano_535_h090', 'pano_546_h180'];

export const E = {
  scene: ['open_street', 'narrow_alley', 'covered_passage', 'vacant_lot', 'inside_gate_yard', 'riverside', 'bridge', 'plaza', 'market', 'other'],
  viewContent: ['buildings', 'vegetation', 'open_ground', 'water', 'road_vista', 'mixed'],
  roadWidth: ['none', 'alley_lt4m', 'narrow_4_7m', 'medium_7_12m', 'wide_12_20m', 'boulevard_gt20m'],
  sidewalk: ['none', 'narrow', 'wide', 'occupied'],
  lineColour: ['white', 'yellow', 'none'],
  linePattern: ['dashed', 'solid', 'double_solid', 'solid_dashed', 'none'],
  surface: ['asphalt', 'concrete', 'paver_brick', 'dirt_gravel', 'mixed', 'not_visible'],
  condition: ['good', 'worn', 'patched', 'broken', 'not_visible'],
  depth: ['near', 'mid', 'far'],
  side: ['left', 'right', 'ahead'],
  species: ['broadleaf_street', 'sau_like', 'bang', 'flame_tree', 'palm', 'pruned_stump', 'young_staked', 'bamboo', 'shrub_potted', 'conifer', 'other'],
  canopy: ['small', 'medium', 'large'],
  wires: ['none', 'few', 'many', 'dense_tangle'],
  furniture: ['bench', 'planter', 'bollard', 'bin', 'railing', 'bus_stop', 'traffic_light', 'road_sign', 'billboard_standalone', 'kiosk', 'barrier', 'other'],
  ground: ['vacant_lot', 'construction_site', 'rubble', 'parking_lot', 'park_green', 'plaza_paved', 'water', 'embankment', 'wall_masonry',
    'fence_iron', 'hoarding_tin', 'gate', 'sports_field', 'other'],
  weather: ['sunny', 'overcast', 'hazy', 'rain'],
  ...Object.fromEntries(Object.entries(FP_ENUMS).map(([k, v]) => ['fp_' + k, v])),
};

export function loadPrompt(file = path.join(HERE, 'pano_read_prompt.md')) {
  const s = fs.readFileSync(file, 'utf8');
  const m = s.match(/<!-- PROMPT START -->\s*([\s\S]*?)\s*<!-- PROMPT END -->/);
  if (!m) throw new Error(`${file}: thiếu dấu PROMPT START/END`);
  const ver = (s.match(/PROMPT_VERSION:\s*(\S+)/) || [])[1] || '?';
  return { text: m[1], version: ver, hash: crypto.createHash('sha1').update(m[1]).digest('hex').slice(0, 10) };
}

// ---------------- chuẩn hoá ----------------
const int = (v, lo = 0, hi = 99) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.max(lo, Math.min(hi, Math.round(+v))) : null);
const num = (v, lo, hi, d = 3) => (Number.isFinite(+v) && v !== null && v !== '' ? +Math.max(lo, Math.min(hi, +v)).toFixed(d) : null);
const bool = (v) => (v === true || v === 'true' ? true : v === false || v === 'false' ? false : null);
const pick = (v, allowed, dflt = null) => { const s = String(v ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_'); return allowed.includes(s) ? s : dflt; };
const hex = (v) => (typeof v === 'string' && /^#?[0-9a-f]{6}$/i.test(v.trim()) ? '#' + v.trim().replace('#', '').toLowerCase() : null);
// ghi chú: KHÔNG tên thương hiệu / chữ trên biển (luật chủ dự án) — xoá mọi đoạn trong nháy (model hay chép chữ biển vào nháy)
// + xoá mọi token thương hiệu của js/brands.js BRAND_WATCH (danh sách dùng chung với bộ sinh biển); đếm vào SCRUB.n
const _BRX = BRAND_WATCH.map((b) => new RegExp('(^|[^\\p{L}\\p{N}])' + b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=[^\\p{L}\\p{N}]|$)', 'giu'));
export const SCRUB = { n: 0 };
export function cleanNote(v, max = 120) {
  let s = String(v ?? '').replace(/[\r\n\t]+/g, ' ');
  s = s.replace(/["“”«»„][^"“”«»„]{0,60}["“”«»„]/g, '').replace(/(^|\s)'[^']{1,40}'(?=\s|[,.;]|$)/g, '$1').replace(/["“”«»„]/g, '');
  for (const re of _BRX) { re.lastIndex = 0; if (re.test(s)) { SCRUB.n++; re.lastIndex = 0; s = s.replace(re, '$1'); } }
  return s.replace(/\s{2,}/g, ' ').replace(/\s+([,.;])/g, '$1').trim().slice(0, max);
}
function span(o) {
  let x0 = num(o?.x0, 0, 1), x1 = num(o?.x1, 0, 1);
  if (x0 === null || x1 === null) return null;
  if (x1 < x0) [x0, x1] = [x1, x0];
  return x1 - x0 >= 0.005 ? { x0, x1 } : null;
}
const sideOf = (v, sp) => pick(v, E.side) ?? (sp ? ((sp.x0 + sp.x1) / 2 < 0.4 ? 'left' : (sp.x0 + sp.x1) / 2 > 0.6 ? 'right' : 'ahead') : null);

export function normalizeRead(o) {
  if (!o || typeof o !== 'object') throw new Error('không có JSON');
  if (!('buildings' in o) && !('scene' in o)) throw new Error('thiếu buildings/scene');
  const st = { droppedBuildings: 0, droppedGround: 0, droppedTrees: 0, badEnum: 0, brandScrub: 0 }, scrub0 = SCRUB.n;
  const en = (v, list, dflt) => { const r = pick(v, list, undefined); if (r === undefined) { if (v != null && v !== '') st.badEnum++; return dflt; } return r; };
  const sc = o.scene || {};
  const scene = { type: en(sc.type, E.scene, 'other'), onPublicRoad: bool(sc.onPublicRoad), viewContent: en(sc.viewContent, E.viewContent, null), roadWidth: en(sc.roadWidth, E.roadWidth, null),
    sidewalkLeft: en(sc.sidewalkLeft, E.sidewalk, null), sidewalkRight: en(sc.sidewalkRight, E.sidewalk, null),
    junctionAhead: bool(sc.junctionAhead), notes: cleanNote(sc.notes, 100) };
  const mk = o.markings || {}, cl = mk.centreLine || mk.centerLine || {};
  const markings = { roadVisible: bool(mk.roadVisible),
    centreLine: { present: bool(cl.present) ?? false, colour: en(cl.colour ?? cl.color, E.lineColour, 'none'), pattern: en(cl.pattern, E.linePattern, 'none') },
    laneLines: bool(mk.laneLines), edgeLines: bool(mk.edgeLines), crossing: bool(mk.crossing), stopLine: bool(mk.stopLine), arrows: bool(mk.arrows),
    noneVisible: bool(mk.noneVisible), surface: en(mk.surface, E.surface, null), condition: en(mk.condition, E.condition, null) };
  if (!markings.centreLine.present) markings.centreLine = { present: false, colour: 'none', pattern: 'none' };
  const buildings = [];
  for (const b of (Array.isArray(o.buildings) ? o.buildings : []).slice(0, 60)) {
    const sp = span(b); if (!sp) { st.droppedBuildings++; continue; }
    const sg = b.sign && typeof b.sign === 'object' ? b.sign : {};
    const fl = int(b.floors, 1, 60);
    buildings.push({ ...sp, depth: en(b.depth, E.depth, null), side: sideOf(b.side, sp), floors: fl, floorsSure: bool(b.floorsSure) ?? fl !== null,
      widthM: num(b.widthM, 0.5, 400, 1), wall: hex(b.wall), style: en(b.style, FP_ENUMS.style, null), balcony: en(b.balcony, FP_ENUMS.balcony, null),
      windows: en(b.windows, FP_ENUMS.windows, null), ground: en(b.ground, FP_ENUMS.ground, null),
      sign: { present: bool(sg.present) ?? false, bg: hex(sg.bg), fg: hex(sg.fg), size: en(sg.size, FP_ENUMS.size, null), floorSpan: int(sg.floorSpan, 0, 9) },
      awning: en(b.awning, FP_ENUMS.awning, null), roof: en(b.roof, FP_ENUMS.roof, null), age: en(b.age, FP_ENUMS.age, null),
      notes: cleanNote(b.notes ?? b.note, 120) });
  }
  buildings.sort((a, b) => a.x0 - b.x0 || a.x1 - b.x1);
  const tr = o.trees || {}, groups = [];
  for (const g of (Array.isArray(tr.groups) ? tr.groups : []).slice(0, 40)) {
    const sp = span(g); const c = int(g.count, 0, 200);
    if (!c) { st.droppedTrees++; continue; }
    groups.push({ ...(sp || { x0: null, x1: null }), side: sideOf(g.side, sp), depth: en(g.depth, E.depth, null), count: c,
      species: en(g.species, E.species, 'other'), canopy: en(g.canopy, E.canopy, null) });
  }
  const trees = { total: groups.reduce((s, g) => s + g.count, 0), groups };
  const sl = o.streetLife || {};
  const lr = (v) => ({ left: int(v?.left) ?? 0, right: int(v?.right) ?? 0, ahead: int(v?.ahead) ?? 0 });
  const streetLife = { parkedMotorbikes: lr(sl.parkedMotorbikes), parkedCars: lr(sl.parkedCars), movingMotorbikes: int(sl.movingMotorbikes) ?? 0,
    movingCars: int(sl.movingCars) ?? 0, trucksBuses: int(sl.trucksBuses) ?? 0, stalls: int(sl.stalls) ?? 0, umbrellas: int(sl.umbrellas) ?? 0,
    plasticStools: bool(sl.plasticStools) ?? false, people: int(sl.people) ?? 0, wires: en(sl.wires, E.wires, null), utilityPoles: int(sl.utilityPoles) ?? 0,
    streetLights: int(sl.streetLights) ?? 0,
    furniture: [...new Set((Array.isArray(sl.furniture) ? sl.furniture : []).map((f) => pick(f, E.furniture, 'other')))],
    notes: cleanNote(sl.notes, 100) };
  const openGround = [];
  for (const g of (Array.isArray(o.openGround) ? o.openGround : []).slice(0, 30)) {
    const sp = span(g); if (!sp) { st.droppedGround++; continue; }
    openGround.push({ ...sp, side: sideOf(g.side, sp), depth: en(g.depth, E.depth, null), kind: en(g.kind, E.ground, 'other'),
      heightM: num(g.heightM, 0, 30, 1), notes: cleanNote(g.notes, 80) });
  }
  openGround.sort((a, b) => a.x0 - b.x0);
  const li = o.light || {};
  const usable = o.usable !== false;
  return { usable, unusableReason: usable ? '' : cleanNote(o.unusableReason, 120), scene, markings, buildings, trees, streetLife, openGround,
    light: { weather: en(li.weather, E.weather, null), sunShadows: bool(li.sunShadows) },
    confidence: num(o.confidence, 0, 1, 2), norm: { ...st, brandScrub: SCRUB.n - scrub0 } };
}

// ---------------- ảnh: cắt đúng FOV game (dùng chung hàm của pano_pair.py) ----------------
const PY_CROP = `
import sys, io, base64
sys.path.insert(0, sys.argv[1])
import pano_pair as P
from PIL import Image, ImageDraw
f, OW, dump = sys.argv[2], int(sys.argv[3]), sys.argv[4]
R = Image.open(f).convert('RGB')
lay = P.LAYOUTS.get(R.size)
if lay is None: raise SystemExit('layout_unknown %s' % (R.size,))
W, vb = R.size[0], lay['vb']
box, cx, cy = P.real_crop_box(W, vb)
OH = round(OW * P.PANE_H / P.PANE_W)
im = R.crop(tuple(round(v) for v in box)).resize((OW, OH), Image.LANCZOS)
s = OW / P.PANE_W
d = ImageDraw.Draw(im)
for b in P.masks_pane(W, vb, lay): d.rectangle(tuple(round(v * s) for v in b), fill=P.GRAY)
b = io.BytesIO(); im.save(b, 'JPEG', quality=90)
if dump != '-': open(dump, 'wb').write(b.getvalue())
print(base64.b64encode(b.getvalue()).decode())
`;
export function cropReal(file, outW = 1680, dump = '-') {
  return new Promise((resolve, reject) => {
    const ch = spawn('python', ['-I', '-c', PY_CROP, path.join(ROOT, 'tools', 'qa'), file, String(outW), dump], { windowsHide: true });
    let out = '', err = '';
    ch.stdout.on('data', (d) => (out += d)); ch.stderr.on('data', (d) => (err += d));
    ch.on('error', reject);
    ch.on('close', (code) => {
      const b = out.trim();
      if (code !== 0 || !b || /\s/.test(b)) return reject(new Error(`cropReal ${path.basename(file)}: ${err.trim().slice(-300) || 'code ' + code}`));
      resolve(`data:image/jpeg;base64,${b}`);
    });
  });
}

export function expandIds(tokens, realDir = REAL_DIR) {
  const avail = fs.readdirSync(realDir).filter((f) => /^pano_\d+_h\d{3}_p0\.jpg$/.test(f)).map((f) => f.slice(0, -7)).sort();
  if (!tokens.length || (tokens.length === 1 && tokens[0] === 'all')) return avail;
  const out = [];
  for (const t of tokens) {
    if (t.endsWith('.json')) { out.push(...expandIds(JSON.parse(fs.readFileSync(t, 'utf8')).map((x) => String(x.id ?? x)), realDir)); continue; }
    if (/_h\d{3}$/.test(t)) { out.push(t); continue; }
    const pid = t.startsWith('pano_') ? t : 'pano_' + t.padStart(3, '0');
    out.push(...avail.filter((v) => v.startsWith(pid + '_h')));
  }
  return [...new Set(out)];
}

export async function readView(vid, { prompt, outW = 1680, thinking = true, tag = 'read', dumpDir = null }) {
  const file = path.join(REAL_DIR, vid + '_p0.jpg');
  const url = await cropReal(file, outW, dumpDir ? path.join(dumpDir, vid + '.jpg') : '-');
  const [pano, h] = vid.split('_h');
  const messages = [
    { role: 'system', content: prompt.text },
    { role: 'user', content: [
      { type: 'text', text: `View ${pano}, compass heading ${+h}°. Extract the facts from this photo. Reply with the JSON object only.` },
      { type: 'image_url', image_url: { url } },
    ] },
  ];
  let usd = 0, attempts = 0, lastErr; const usage = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    attempts++;
    const r = await chat({ messages, json: true, thinking, maxTokens: thinking ? 32000 : 8000, tag: `${tag}:${vid}` });
    usd += r.usd; usage.push({ in: r.usage?.prompt_tokens, hit: r.usage?.prompt_cache_hit_tokens, out: r.usage?.completion_tokens });
    try {
      let o; try { o = JSON.parse(r.text); } catch { o = extractJson(r.text, 'buildings'); }
      const v = normalizeRead(o);
      return { id: vid, pano, heading: +h, ...v, attempts, usd: +usd.toFixed(6), usage };
    } catch (e) { lastErr = e; }
  }
  throw new Error(`${vid}: JSON hỏng sau 3 lần (${lastErr?.message})`);
}

// ---------------- chỉ mục ----------------
const csvCell = (v) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function writeIndex(outDir) {
  const rows = fs.readdirSync(outDir).filter((f) => /^pano_\d+_h\d{3}\.json$/.test(f)).sort()
    .map((f) => { try { return JSON.parse(fs.readFileSync(path.join(outDir, f), 'utf8')); } catch { return null; } }).filter(Boolean);
  const idx = rows.map((r) => {
    const sl = r.streetLife || {}, mk = r.markings || {}, B = r.buildings || [];
    const near = B.filter((b) => b.depth === 'near');
    return { id: r.id, usable: r.usable, scene: r.scene?.type, onPublicRoad: r.scene?.onPublicRoad, viewContent: r.scene?.viewContent, roadWidth: r.scene?.roadWidth,
      centreLine: mk.centreLine?.present ? `${mk.centreLine.colour}_${mk.centreLine.pattern}` : 'none', crossing: mk.crossing, edgeLines: mk.edgeLines,
      noPaint: mk.noneVisible, surface: mk.surface, nBuildings: B.length, nNear: near.length,
      medFloorsNear: near.length ? near.map((b) => b.floors).filter((x) => x).sort((a, b) => a - b)[Math.floor(near.length / 2)] ?? null : null,
      nSigns: B.filter((b) => b.sign?.present).length, trees: r.trees?.total ?? 0,
      bikes: (sl.parkedMotorbikes?.left || 0) + (sl.parkedMotorbikes?.right || 0) + (sl.parkedMotorbikes?.ahead || 0),
      cars: (sl.parkedCars?.left || 0) + (sl.parkedCars?.right || 0) + (sl.parkedCars?.ahead || 0), stalls: sl.stalls, umbrellas: sl.umbrellas,
      people: sl.people, wires: sl.wires, nOpen: (r.openGround || []).length,
      openKinds: [...new Set((r.openGround || []).map((g) => g.kind))].join(' '), weather: r.light?.weather, confidence: r.confidence, prompt: r.promptVersion };
  });
  const head = Object.keys(idx[0] || { id: 0 });
  fs.writeFileSync(path.join(outDir, '_index.csv'), [head.join(','), ...idx.map((r) => head.map((k) => csvCell(r[k])).join(','))].join('\n') + '\n');
  const usd = rows.reduce((s, r) => s + (r.usd || 0), 0);
  const meta = { v: 1, note: 'Đợt 6: dữ liệu đọc ảnh Street View thật (DeepSeek-V4.1-Flash vision, tools/ai/ds_pano_read.mjs + tools/ai/pano_read_prompt.md). '
    + 'Mỗi view một tệp <pano>_hHHH.json; x0..x1 = khung ẢNH GAME (FOV ngang 98,8°, x 0 trái → 1 phải). buildings dùng trường fp_json W4-A '
    + '(tools/gen_facade_fp.mjs collectFP đọc thẳng thư mục này). Chất lượng từng trường: KNOWLEDGE §8b "Đọc ảnh thật".',
    enums: E, rows: rows.length, usd: +usd.toFixed(3), prompts: [...new Set(rows.map((r) => r.promptVersion))], skippedBad: BAD_VIEWS };
  fs.writeFileSync(path.join(outDir, '_index.json'), JSON.stringify({ ...meta, views: idx }));
  return { rows: rows.length, usd };
}

async function main() {
  const a = parseArgs();
  if (!a.out) { console.error('usage: node tools/ai/ds_pano_read.mjs --out <dir> [ids…|all|ids.json] [--concurrency 64] [--force] [--w 1680] [--no-thinking] [--limit N] [--index-only]'); process.exitCode = 2; return; }
  const outDir = path.resolve(a.out);
  if (/[\\/]Temp[\\/]/i.test(outDir)) console.error('CẢNH BÁO: --out nằm trong %TEMP% — dữ liệu bền phải ở repo (audit/…) hoặc C:/Users/Admin/hp-world-work/');
  fs.mkdirSync(outDir, { recursive: true });
  if (a.rescrub) {   // chạy lại bộ lọc ghi chú (nháy + thương hiệu) trên MỌI tệp đã có — sau khi js/brands.js thêm tên
    let files = 0;
    for (const f of fs.readdirSync(outDir).filter((x) => /^pano_\d+_h\d{3}\.json$/.test(x))) {
      const p = path.join(outDir, f), r = JSON.parse(fs.readFileSync(p, 'utf8')), before = SCRUB.n;
      for (const k of ['scene', 'streetLife']) if (r[k]) r[k].notes = cleanNote(r[k].notes, 100);
      for (const b of r.buildings || []) b.notes = cleanNote(b.notes, 120);
      for (const g of r.openGround || []) g.notes = cleanNote(g.notes, 80);
      if (SCRUB.n > before) { r.norm = { ...(r.norm || {}), brandScrub: (r.norm?.brandScrub || 0) + SCRUB.n - before }; fs.writeFileSync(p, JSON.stringify(r)); files++; }
    }
    console.log(JSON.stringify({ rescrub: SCRUB.n, files, ...writeIndex(outDir) })); return;
  }
  if (a['index-only']) { console.log(JSON.stringify(writeIndex(outDir))); return; }
  const prompt = loadPrompt(a.prompt ? path.resolve(a.prompt) : undefined);
  const outW = a.w ? +a.w : 1680, thinking = !a['no-thinking'];
  const conc = Math.min(MAX_CONC, Math.max(1, +(a.concurrency || MAX_CONC)));
  const cfg = `${prompt.hash}|w${outW}|t${thinking ? 1 : 0}`;
  const dumpDir = a['dump-crop'] ? path.resolve(a['dump-crop']) : null; if (dumpDir) fs.mkdirSync(dumpDir, { recursive: true });
  let ids = expandIds(a._);
  const bad = a['include-bad'] ? [] : BAD_VIEWS;
  ids = ids.filter((v) => !bad.includes(v) && fs.existsSync(path.join(REAL_DIR, v + '_p0.jpg')));
  const todo = [], skipped = [];
  for (const v of ids) {
    const f = path.join(outDir, v + '.json');
    if (!a.force && fs.existsSync(f)) { try { if (JSON.parse(fs.readFileSync(f, 'utf8')).cfg === cfg) { skipped.push(v); continue; } } catch { /* làm lại */ } }
    todo.push(v);
  }
  if (a.limit) todo.splice(+a.limit);
  let done = 0, usd = 0; const failed = [];
  const t0 = Date.now();
  const startedAt = new Date().toISOString();
  // --stop-at <ISO>: DỪNG ÊM (không nhận view mới sau mốc — giờ cao điểm DeepSeek giá ×2), trạng thái 'paused' + --next-start
  const stopAt = a['stop-at'] ? Date.parse(a['stop-at']) : Infinity; let deferred = 0;
  // HTTP 402 (hết số dư DeepSeek — 21/10 04:00 UTC: 3.831 view lỗi trong 4 phút) = DỪNG cả lượt, các view còn lại để lượt sau
  // (state 'paused' + blocked = lý do); chỉ chủ dự án nạp tiền được
  let blocked = null;
  const status = (fin) => fs.writeFileSync(path.join(outDir, '_status.json'), JSON.stringify({ done: skipped.length + done, total: skipped.length + todo.length,
    failed: failed.length, state: !fin ? 'running' : deferred ? 'paused' : 'finished', nextStartUtc: fin && deferred ? (a['next-start'] || null) : null,
    blocked, startedAt, finishedAt: fin ? new Date().toISOString() : null, usd: +usd.toFixed(3), prompt: prompt.version + '/' + prompt.hash, conc }));
  status(false);
  await pool(todo, conc, async (v) => {
    if (blocked || Date.now() >= stopAt) { deferred++; return; }
    try {
      const r = await readView(v, { prompt, outW, thinking, tag: a.tag || 'read', dumpDir });
      r.cfg = cfg; r.promptVersion = prompt.version; r.at = new Date().toISOString();
      fs.writeFileSync(path.join(outDir, v + '.json'), JSON.stringify(r));
      usd += r.usd; done++;
      if (done % 50 === 0) console.error(`… ${done}/${todo.length} (${Math.round((Date.now() - t0) / 1000)} s, $${usd.toFixed(3)})`);
      if (done % 25 === 0) status(false);
    } catch (e) {
      const msg = String(e?.message || e);
      if (/HTTP 402|Insufficient Balance/i.test(msg)) { if (!blocked) { blocked = 'HTTP 402 hết số dư DeepSeek'; console.error('DỪNG: ' + msg.slice(0, 200)); } deferred++; return; }
      failed.push({ id: v, error: msg.slice(0, 300) });
    }
  });
  const ix = writeIndex(outDir);
  status(true);
  if (failed.length) fs.writeFileSync(path.join(outDir, '_failed.json'), JSON.stringify(failed, null, 1));
  console.log(JSON.stringify({ ok: failed.length === 0 && !blocked, done, skipped: skipped.length, deferred, blocked, failed: failed.length, usd: +usd.toFixed(4), totalUsd: +ix.usd.toFixed(3),
    rows: ix.rows, sec: Math.round((Date.now() - t0) / 1000), out: outDir, prompt: prompt.version + '/' + prompt.hash }));
  if (failed.length || blocked) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
