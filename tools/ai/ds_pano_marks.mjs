// ds_pano_marks.mjs — DeepSeek-V4.1-Flash (vision) đọc VẠCH SƠN + MẶT LÁT VỈA HÈ trên ảnh Street View thật (Đợt 6 W6-B, 21/10/2026).
// Đề ngắn tools/ai/pano_marks_prompt.md (chỉ con đường camera đang đi). Mỗi pano: tìm đoạn way GẦN NHẤT (js/mapdata.js ROADS_DT,
// ≤ 20 m) → hướng trục đường → chọn ≤ 2 view (h000…h315) lệch trục ≤ 30° (một mỗi chiều). Kết quả <out>/<pano>_hHHH.json + _index.json/_index.csv
// (gộp theo pano: tim/mép/zebra/vỉa hè). Ảnh = NỬA DƯỚI khung viewer rộng ~110° (cropLow — thấy mặt đường sát camera).
// tools/gen_roadmarks.mjs đọc _index.json → js/roadmarks.js.
// Chạy tiếp được (khoá cấu hình theo băm đề), trần song song 48.
//
// usage: node tools/ai/ds_pano_marks.mjs --out audit/pano_marks_v1 [ids… | all] [--concurrency 48] [--force] [--no-thinking]
//          [--limit N] [--index-only] [--plan-only] [--dump-crop dir]
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { chat } from './ds_min.mjs';
import { parseArgs, pool, extractJson } from './ds_lib.mjs';
import { REAL_DIR, BAD_VIEWS, MAX_CONC, cleanNote } from './ds_pano_read.mjs';
import { ROADS_DT } from '../../js/mapdata.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
export const CENTRE = ['none', 'yellow_dashed', 'yellow_solid', 'double_yellow', 'yellow_solid_dashed', 'white_dashed', 'white_solid'];
export const PAVE = ['grey_tile', 'red_grey_checker', 'red_tile', 'grey_interlocking', 'granite', 'mixed_patched', 'none', 'not_visible'];
const ROADTYPE = ['street', 'alley', 'bridge', 'yard_or_plaza', 'unknown'];
const SURF = ['asphalt', 'concrete', 'paver_brick', 'mixed'];
const RANK = { p: 5, s: 4, t: 3, r: 2, w: 1, h: 0 };

export function loadPrompt(file = path.join(HERE, 'pano_marks_prompt.md')) {
  const s = fs.readFileSync(file, 'utf8');
  const m = s.match(/<!-- PROMPT START -->\s*([\s\S]*?)\s*<!-- PROMPT END -->/);
  if (!m) throw new Error(`${file}: thiếu dấu PROMPT START/END`);
  return { text: m[1], version: (s.match(/PROMPT_VERSION:\s*(\S+)/) || [])[1] || '?', hash: crypto.createHash('sha1').update(m[1]).digest('hex').slice(0, 10) };
}

// ---------- chọn view dọc trục đường ----------
// toạ độ pano: tools/pano_loop/list_full_551.json (X đông, Z nam; cùng hệ js/mapdata.js). Hướng la bàn h (0 = bắc, 90 = đông)
// ↔ vector (sin h, −cos h).
export function nearestWay(x, z, maxD = 20) {
  let best = null, bs = Infinity;
  ROADS_DT.forEach((w, wi) => {
    const P = w.pts;
    for (let k = 0; k < P.length - 1; k++) {
      const [ax, az] = P[k], [bx, bz] = P[k + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz; if (l2 < 1e-6) continue;
      let t = ((x - ax) * dx + (z - az) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d > maxD) continue;
      const sc = d - 0.2 * (RANK[w.c] ?? 0);
      if (sc < bs) { bs = sc; best = { wi, c: w.c, d: +d.toFixed(1), hdg: ((Math.atan2(dx, -dz) * 180 / Math.PI) + 360) % 360 }; }
    }
  });
  return best;
}
const angDiff = (a, b) => { const d = Math.abs(((a - b) % 360 + 360) % 360); return d > 180 ? 360 - d : d; };
export function planViews(panoIds) {
  const POS = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/pano_loop/list_full_551.json'), 'utf8')).map((e) => [e.id, e]));
  const avail = new Set(fs.readdirSync(REAL_DIR).filter((f) => /^pano_\d+_h\d{3}_p0\.jpg$/.test(f)).map((f) => f.slice(0, -7)));
  const plan = [];
  for (const id of panoIds) {
    const p = POS[id]; if (!p) continue;
    const w = nearestWay(p.X, p.Z);
    if (!w) { plan.push({ pano: id, way: null, views: [] }); continue; }
    const views = [];
    for (const axis of [w.hdg, (w.hdg + 180) % 360]) {
      let bv = null, bd = 31;
      for (let h = 0; h < 360; h += 45) {
        const v = `${id}_h${String(h).padStart(3, '0')}`;
        if (!avail.has(v) || BAD_VIEWS.includes(v)) continue;
        const d = angDiff(h, axis); if (d < bd) { bd = d; bv = v; }
      }
      if (bv && !views.includes(bv)) views.push(bv);
    }
    plan.push({ pano: id, way: w, views });
  }
  return plan;
}

// ---------- chuẩn hoá ----------
const bool = (v) => (v === true || v === 'true' ? true : v === false || v === 'false' ? false : null);
const pick = (v, allowed, dflt = null) => { const s = String(v ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_'); return allowed.includes(s) ? s : dflt; };
export function normalizeMarks(o) {
  if (!o || typeof o !== 'object' || !('centre' in o || 'center' in o)) throw new Error('thiếu centre');
  return { roadVisible: bool(o.roadVisible) ?? true, roadType: pick(o.roadType, ROADTYPE, 'unknown'),
    centre: pick(o.centre ?? o.center, CENTRE, 'none'), centreFaded: bool(o.centreFaded) ?? false, laneLines: bool(o.laneLines) ?? false,
    edgeLeft: bool(o.edgeLeft) ?? false, edgeRight: bool(o.edgeRight) ?? false, crossing: bool(o.crossing) ?? false,
    stopLine: bool(o.stopLine) ?? false, median: bool(o.median) ?? false, surface: pick(o.surface, SURF, null),
    sidewalkLeft: pick(o.sidewalkLeft, PAVE, 'not_visible'), sidewalkRight: pick(o.sidewalkRight, PAVE, 'not_visible'),
    confidence: Number.isFinite(+o.confidence) ? +Math.max(0, Math.min(1, +o.confidence)).toFixed(2) : null, notes: cleanNote(o.notes, 80) };
}

// ---------- ảnh: NỬA DƯỚI khung viewer, rộng ~110° ----------
// Hộp cắt FOV game (cropReal, FOV dọc 60°) CẮT MẤT mặt đường 0–6 m trước camera — chỗ thấy rõ tim/mép nhất (pano_214 h000:
// tim vàng đứt chỉ hiện ở hàng 700–800 của viewer 843 → đề đọc trên ảnh FOV game trả 'none'). Ở đây: x từ 500 (qua bản đồ nhỏ của
// cả 2 kiểu trang) tới W − 80 (qua nút phải), y từ chân trời − 40 px tới đáy viewer − 25 (qua dòng chữ chân), phóng lên rộng 1800.
// KHÔNG che mũi tên điều hướng (hộp ARROWS của pano_pair.py rộng 300 px phủ đúng tim đường sát camera — pano_214); đề dặn bỏ qua.
const PY_LOW = `
import sys, io, base64
sys.path.insert(0, sys.argv[1])
import pano_pair as P
from PIL import Image
f, OW, dump = sys.argv[2], int(sys.argv[3]), sys.argv[4]
R = Image.open(f).convert('RGB')
lay = P.LAYOUTS.get(R.size)
if lay is None: raise SystemExit('layout_unknown %s' % (R.size,))
W, vb = R.size[0], lay['vb']
cx, cy = W / 2, vb / 2
box = (500, round(cy - 40), W - 80, vb - 25)
im = R.crop(box)
OH = round(OW * im.size[1] / im.size[0])
im = im.resize((OW, OH), Image.LANCZOS)
b = io.BytesIO(); im.save(b, 'JPEG', quality=90)
if dump != '-': open(dump, 'wb').write(b.getvalue())
print(base64.b64encode(b.getvalue()).decode())
`;
export function cropLow(file, outW = 1800, dump = '-') {
  return new Promise((resolve, reject) => {
    const ch = spawn('python', ['-I', '-c', PY_LOW, path.join(ROOT, 'tools', 'qa'), file, String(outW), dump], { windowsHide: true });
    let out = '', err = '';
    ch.stdout.on('data', (d) => (out += d)); ch.stderr.on('data', (d) => (err += d));
    ch.on('error', reject);
    ch.on('close', (code) => {
      const b = out.trim();
      if (code !== 0 || !b || /\s/.test(b)) return reject(new Error(`cropLow ${path.basename(file)}: ${err.trim().slice(-300) || 'code ' + code}`));
      resolve(`data:image/jpeg;base64,${b}`);
    });
  });
}

export async function readMarks(vid, { prompt, thinking = true, tag = 'marks', dumpDir = null }) {
  const url = await cropLow(path.join(REAL_DIR, vid + '_p0.jpg'), 1800, dumpDir ? path.join(dumpDir, vid + '.jpg') : '-');
  const [pano, h] = vid.split('_h');
  const messages = [
    { role: 'system', content: prompt.text },
    { role: 'user', content: [
      { type: 'text', text: `View ${pano}, compass heading ${+h}°. Report the road paint and sidewalk paving. JSON only.` },
      { type: 'image_url', image_url: { url } },
    ] },
  ];
  let usd = 0, lastErr; const usage = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await chat({ messages, json: true, thinking, maxTokens: thinking ? 16000 : 2000, tag: `${tag}:${vid}` });
    usd += r.usd; usage.push({ in: r.usage?.prompt_tokens, hit: r.usage?.prompt_cache_hit_tokens, out: r.usage?.completion_tokens });
    try {
      let o; try { o = JSON.parse(r.text); } catch { o = extractJson(r.text, 'centre'); }
      return { id: vid, pano, heading: +h, ...normalizeMarks(o), usd: +usd.toFixed(6), usage };
    } catch (e) { lastErr = e; }
  }
  throw new Error(`${vid}: JSON hỏng sau 3 lần (${lastErr?.message})`);
}

// ---------- gộp theo pano ----------
// tim: phiếu theo view (bỏ view roadVisible=false); hoà → ưu tiên có vạch nếu confidence ≥ 0,6 ở view thấy vạch.
// mép: có nếu ≥ 1 view thấy mép ở ≥ 1 bên VÀ không view nào (thấy đường) nói cả 2 bên đều không — trừ khi view thấy mép có
// confidence cao hơn. Ghi lại phiếu thô để generator tự quyết.
export function aggregate(rows) {
  const by = new Map();
  for (const r of rows) { if (!by.has(r.pano)) by.set(r.pano, []); by.get(r.pano).push(r); }
  const out = [];
  for (const [pano, L] of [...by.entries()].sort()) {
    const vis = L.filter((r) => r.roadVisible && r.roadType !== 'yard_or_plaza');
    // chiều đơn nhiều làn: model hay xếp vạch trắng đứt giữa lòng vào laneLines, tim 'none' (pano_349 ảnh: 1 chiều 2 làn
    // trắng đứt + mép) → coi là tim trắng (nhãn người W)
    const eff = (r) => (r.centre === 'none' && r.laneLines ? 'white_dashed' : r.centre);
    const cv = {}; for (const r of vis) cv[eff(r)] = (cv[eff(r)] || 0) + (r.confidence ?? 0.5);
    // 'none' CHỈ khi MỌI view thấy đường đều nói none: kiểm 169 nhãn người — 'none' khi view kia thấy vạch đúng 4/18,
    // 'none' cả 2 view đúng 28/38 (sót chủ yếu là vạch trắng 1 chiều) ⇒ có view thấy vạch thì lấy vạch (phiếu theo confidence)
    let centre = null;
    if (vis.length) {
      const lines = Object.entries(cv).filter(([k]) => k !== 'none').sort((a, b) => b[1] - a[1]);
      centre = lines.length ? lines[0][0] : 'none';
    }
    const edgeViews = vis.map((r) => (r.edgeLeft ? 1 : 0) + (r.edgeRight ? 1 : 0));
    const pave = []; for (const r of L) for (const s of [r.sidewalkLeft, r.sidewalkRight]) if (s && s !== 'not_visible' && s !== 'none') pave.push(s);
    const pc = {}; for (const s of pave) pc[s] = (pc[s] || 0) + 1;
    out.push({ pano, views: L.map((r) => r.id), nVis: vis.length, centre, centreVotes: cv,
      faded: vis.some((r) => r.centreFaded), lanes: vis.some((r) => r.laneLines),
      fadedFrac: (() => { const c = vis.filter((r) => eff(r) !== 'none'); return c.length ? +(c.filter((r) => r.centreFaded).length / c.length).toFixed(2) : null; })(),
      edge: vis.length ? (edgeViews.reduce((a, b) => a + b, 0) / (2 * vis.length)) : null,
      crossing: vis.some((r) => r.crossing), median: vis.some((r) => r.median),
      roadType: [...new Set(L.map((r) => r.roadType))].join(' '), surface: [...new Set(vis.map((r) => r.surface).filter(Boolean))].join(' '),
      pave: Object.entries(pc).sort((a, b) => b[1] - a[1]).map(([k, n]) => k + ':' + n).join(' ') });
  }
  return out;
}

const csvCell = (v) => { const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function writeIndex(outDir, plan = null) {
  const rows = fs.readdirSync(outDir).filter((f) => /^pano_\d+_h\d{3}\.json$/.test(f)).sort()
    .map((f) => { try { return JSON.parse(fs.readFileSync(path.join(outDir, f), 'utf8')); } catch { return null; } }).filter(Boolean);
  const panos = aggregate(rows);
  if (plan) { const W = Object.fromEntries(plan.map((p) => [p.pano, p.way])); for (const p of panos) p.way = W[p.pano] || null; }
  else { const old = fs.existsSync(path.join(outDir, '_index.json')) ? JSON.parse(fs.readFileSync(path.join(outDir, '_index.json'), 'utf8')) : null;
    const W = Object.fromEntries((old?.panos || []).map((p) => [p.pano, p.way])); for (const p of panos) p.way = W[p.pano] ?? null; }
  const head = ['pano', 'views', 'nVis', 'centre', 'centreVotes', 'faded', 'fadedFrac', 'lanes', 'edge', 'crossing', 'median', 'roadType', 'surface', 'pave', 'way'];
  fs.writeFileSync(path.join(outDir, '_index.csv'), [head.join(','), ...panos.map((r) => head.map((k) => csvCell(r[k])).join(','))].join('\n') + '\n');
  const usd = rows.reduce((s, r) => s + (r.usd || 0), 0);
  fs.writeFileSync(path.join(outDir, '_index.json'), JSON.stringify({ v: 1,
    note: 'Đợt 6 W6-B: vạch sơn + mặt lát vỉa hè đọc từ ảnh Street View thật (DeepSeek-V4.1-Flash vision, tools/ai/ds_pano_marks.mjs + '
      + 'tools/ai/pano_marks_prompt.md), ≤ 2 view/pano dọc trục way gần nhất. panos[].centre = phiếu theo view (trọng số confidence); '
      + 'edge = tỉ lệ bên có vạch mép trên các view thấy đường; way = {wi (chỉ số ROADS_DT), c, d, hdg}. tools/gen_roadmarks.mjs đọc tệp này.',
    rows: rows.length, usd: +usd.toFixed(3), prompts: [...new Set(rows.map((r) => r.promptVersion))], panos }));
  return { rows: rows.length, panos: panos.length, usd };
}

async function main() {
  const a = parseArgs();
  if (!a.out) { console.error('usage: node tools/ai/ds_pano_marks.mjs --out <dir> [ids…|all] [--concurrency 48] [--force] [--no-thinking] [--limit N] [--index-only] [--plan-only]'); process.exitCode = 2; return; }
  const outDir = path.resolve(a.out);
  if (/[\\/]Temp[\\/]/i.test(outDir)) console.error('CẢNH BÁO: --out nằm trong %TEMP% — dữ liệu bền phải ở repo (audit/…) hoặc C:/Users/Admin/hp-world-work/');
  fs.mkdirSync(outDir, { recursive: true });
  const allP = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/pano_loop/list_full_551.json'), 'utf8')).map((e) => e.id).sort();
  let ids = !a._.length || a._[0] === 'all' ? allP
    : a._.flatMap((t) => (t.endsWith('.json') ? JSON.parse(fs.readFileSync(t, 'utf8')).map(String) : [t])).map((t) => (t.startsWith('pano_') ? t.slice(0, 8) : 'pano_' + t.padStart(3, '0')));
  ids = [...new Set(ids)];
  const plan = planViews(ids);
  if (a['plan-only']) { console.log(JSON.stringify({ panos: plan.length, noWay: plan.filter((p) => !p.way).length, views: plan.reduce((s, p) => s + p.views.length, 0), plan })); return; }
  if (a['index-only']) { console.log(JSON.stringify(writeIndex(outDir, planViews(allP)))); return; }
  const prompt = loadPrompt(a.prompt ? path.resolve(a.prompt) : undefined);
  const thinking = !a['no-thinking'];
  const cfg = `${prompt.hash}|low1800|t${thinking ? 1 : 0}`;
  const dumpDir = a['dump-crop'] ? path.resolve(a['dump-crop']) : null; if (dumpDir) fs.mkdirSync(dumpDir, { recursive: true });
  const conc = Math.min(MAX_CONC, Math.max(1, +(a.concurrency || MAX_CONC)));
  const todo = []; let skipped = 0;
  for (const v of plan.flatMap((p) => p.views)) {
    const f = path.join(outDir, v + '.json');
    if (!a.force && fs.existsSync(f)) { try { if (JSON.parse(fs.readFileSync(f, 'utf8')).cfg === cfg) { skipped++; continue; } } catch { /* làm lại */ } }
    todo.push(v);
  }
  if (a.limit) todo.splice(+a.limit);
  let done = 0, usd = 0; const failed = []; const t0 = Date.now();
  await pool(todo, conc, async (v) => {
    try {
      const r = await readMarks(v, { prompt, thinking, tag: a.tag || 'marks', dumpDir });
      r.cfg = cfg; r.promptVersion = prompt.version; r.at = new Date().toISOString();
      fs.writeFileSync(path.join(outDir, v + '.json'), JSON.stringify(r));
      usd += r.usd; done++;
      if (done % 100 === 0) console.error(`… ${done}/${todo.length} (${Math.round((Date.now() - t0) / 1000)} s, $${usd.toFixed(3)})`);
    } catch (e) { failed.push({ id: v, error: String(e?.message || e).slice(0, 300) }); }
  });
  const ix = writeIndex(outDir, planViews(allP));
  if (failed.length) fs.writeFileSync(path.join(outDir, '_failed.json'), JSON.stringify(failed, null, 1));
  console.log(JSON.stringify({ ok: !failed.length, done, skipped, failed: failed.length, usd: +usd.toFixed(4), totalUsd: +ix.usd.toFixed(3), rows: ix.rows,
    sec: Math.round((Date.now() - t0) / 1000), out: outDir, prompt: prompt.version + '/' + prompt.hash }));
  if (failed.length) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
