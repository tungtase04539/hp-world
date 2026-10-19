// ds_pano_compare.mjs — DeepSeek-V4.1-Flash (vision) chấm từng view REAL ↔ GAME (pano_full: 551 pano × 8 hướng, 19/10/2026).
// Đầu vào: thư mục ảnh ghép của tools/qa/pano_pair.py (<view>.jpg 1928×498: nhãn 22 px | REAL 960×476 | khe 8 | GAME 960×476).
// Công cụ tách 2 khung, phóng ×scale (mặc định 1,75 → ~900 token ảnh mỗi khung; ảnh ghép nguyên chỉ ~575 token cho CẢ cặp),
// gửi đề tools/ai/pano_compare_prompt.md (tin system, cache được) + 2 ảnh. Mỗi view → <out>/<view>.json; tổng hợp <out>/_summary.csv.
// Chạy tiếp được: view đã có JSON cùng băm đề + cùng cấu hình bỏ qua (trừ --force). Trần song song 48.
//
// usage: node tools/ai/ds_pano_compare.mjs --pairs <dir> --out <dir> [ids… | all | ids.json] [--concurrency 48] [--force]
//          [--prompt tools/ai/pano_compare_prompt.md] [--scale 1.75] [--no-thinking] [--samples k] [--limit N] [--tag x]
//        id = pano_100_h090 | pano_100 (cả 8 hướng có ảnh) ; mặc định all (= mọi <view>.jpg trong --pairs).
// --samples k: k lời gọi độc lập/view (trung bình điểm; giảm nhiễu SD ≈ 4,9/√k điểm %) — chi phí ×k.
// In MỘT dòng JSON trạng thái: {ok, done, skipped, failed, usd, meanPct, out}.
// HIỆU CHUẨN 19/10/2026 (đề v3 + suy luận BẬT = mặc định; 20 pano × 4 hướng × OLD/NEW = 160 view; Opus 0–10, TB 2 người chấm):
//   theo pano (TB 4 hướng): Pearson 0,77 · Spearman 0,71 · MAE 0,36 điểm Opus sau ánh xạ (hằng số: 0,59); giữ riêng 6 pano: r 0,63, MAE 0,45.
//   ÁNH XẠ: opus10 ≈ 0,093·matchPct + 0,23 (≈ matchPct/10) — chỉ đo trong khoảng DS 38–62 %; ≥ 80 % chưa có mẫu.
//   Lặp lại: SD 3,5 điểm %/view, 2,1/pano (tắt suy luận: 4,9/2,7). Lỗi liệt kê: ~95 % đúng khi Opus xem 10 cặp (đề v1: ~82 %).
//   Tin được: XẾP HẠNG / phân loại view tệ–khá, danh sách lỗi để sửa. KHÔNG tin chênh < ~0,5 điểm Opus giữa 2 bản trên 1 pano.
//   Chi tiết: tools/ai/pano_compare_prompt.md, C:/Users/Admin/hp-world-work/pano_full/cal/.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { chat } from './ds_min.mjs';
import { parseArgs, pool, extractJson } from './ds_lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const MAX_CONC = 48;
export const SUBSYSTEMS = ['footprint/building data', 'facade program/atlas', 'hero building kit', 'landmark GLB', 'trees',
  'props/street life', 'road network/markings', 'terrain/water', 'sky/light', 'camera/position'];
export const CATEGORIES = ['layout', 'building', 'facade', 'signage', 'vegetation', 'streetlife', 'markings', 'terrain_water', 'sky_light', 'render_glitch', 'camera'];
export const WHERE = ['left-near', 'left-far', 'centre-near', 'centre-far', 'right-near', 'right-far', 'whole'];
export const COMPONENTS = ['layout', 'buildings', 'facades', 'vegetation', 'streetlife', 'markings', 'light'];
// bố cục ảnh ghép của pano_pair.py
const LABEL_H = 22, PANE_W = 960, PANE_H = 476, GAP = 8;

export function loadPrompt(file = path.join(HERE, 'pano_compare_prompt.md')) {
  const s = fs.readFileSync(file, 'utf8');
  const m = s.match(/<!-- PROMPT START -->\s*([\s\S]*?)\s*<!-- PROMPT END -->/);
  if (!m) throw new Error(`${file}: thiếu dấu PROMPT START/END`);
  const ver = (s.match(/PROMPT_VERSION:\s*(\S+)/) || [])[1] || '?';
  return { text: m[1], version: ver, hash: crypto.createHash('sha1').update(m[1]).digest('hex').slice(0, 10) };
}

const clampInt = (v, lo = 0, hi = 100) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, Math.round(+v))) : null);
const pick = (v, allowed, dflt) => { const s = String(v ?? '').trim(); const hit = allowed.find((a) => a.toLowerCase() === s.toLowerCase()); return hit ?? dflt; };

// chuẩn hoá + kiểm câu trả lời; ném lỗi nếu không dùng được (để thử lại)
export function normalizeVerdict(o) {
  if (!o || typeof o !== 'object') throw new Error('không có JSON');
  const matchPct = clampInt(o.matchPct);
  if (matchPct === null) throw new Error('thiếu matchPct');
  const components = {};
  for (const k of COMPONENTS) components[k] = clampInt(o.components?.[k]);
  const issues = (Array.isArray(o.issues) ? o.issues : []).slice(0, 10).filter((x) => x && x.what).map((x) => ({
    what: String(x.what).slice(0, 400), where: pick(x.where, WHERE, 'whole'), category: pick(x.category, CATEGORIES, 'building'),
    severity: clampInt(x.severity, 1, 5) ?? 2, likelySubsystem: pick(x.likelySubsystem, SUBSYSTEMS, 'footprint/building data'),
    fix: String(x.fix ?? '').slice(0, 400),
  }));
  const conf = Number.isFinite(+o.confidence) ? Math.max(0, Math.min(1, +o.confidence)) : null;
  return { matchPct, components, issues, realUsable: o.realUsable !== false, gameBroken: o.gameBroken === true, confidence: conf,
    summary: String(o.summary ?? '').slice(0, 400) };
}

// tách khung REAL/GAME từ ảnh ghép, phóng ×scale, trả 2 data URL (Python + Pillow, chạy cách ly -I)
const PY_SPLIT = `
import sys, io, base64
from PIL import Image
f, s = sys.argv[1], float(sys.argv[2])
L, W, H, G = ${LABEL_H}, ${PANE_W}, ${PANE_H}, ${GAP}
im = Image.open(f).convert('RGB')
if im.size != (2 * W + G, H + L): raise SystemExit('pair size %s' % (im.size,))
for x0 in (0, W + G):
    p = im.crop((x0, L, x0 + W, L + H))
    if s != 1: p = p.resize((round(W * s), round(H * s)), Image.LANCZOS)
    b = io.BytesIO(); p.save(b, 'JPEG', quality=90); print(base64.b64encode(b.getvalue()).decode())
`;
export function splitPair(file, scale = 1.75) {
  return new Promise((resolve, reject) => {
    const ch = spawn('python', ['-I', '-c', PY_SPLIT, file, String(scale)], { windowsHide: true });
    let out = '', err = '';
    ch.stdout.on('data', (d) => (out += d)); ch.stderr.on('data', (d) => (err += d));
    ch.on('error', reject);
    ch.on('close', (code) => {
      const lines = out.trim().split(/\r?\n/);
      if (code !== 0 || lines.length !== 2) return reject(new Error(`splitPair ${path.basename(file)}: ${err.trim().slice(-300) || 'code ' + code}`));
      resolve(lines.map((b) => `data:image/jpeg;base64,${b}`));
    });
  });
}

export function expandIds(tokens, pairsDir) {
  const avail = fs.readdirSync(pairsDir).filter((f) => /^pano_\d+_h\d{3}\.jpg$/.test(f)).map((f) => f.slice(0, -4)).sort();
  if (!tokens.length || (tokens.length === 1 && tokens[0] === 'all')) return avail;
  const out = [];
  for (const t of tokens) {
    if (t.endsWith('.json')) { out.push(...expandIds(JSON.parse(fs.readFileSync(t, 'utf8')).map((x) => String(x.id ?? x)), pairsDir)); continue; }
    if (/_h\d{3}$/.test(t)) { out.push(t); continue; }
    const pid = t.startsWith('pano_') ? t : 'pano_' + t.padStart(3, '0');
    out.push(...avail.filter((v) => v.startsWith(pid + '_h')));
  }
  return [...new Set(out)];
}

export async function judgeView(vid, { pairsDir, prompt, scale = 1.75, thinking = false, samples = 1, manifest = {}, tag = 'pano' }) {
  const file = path.join(pairsDir, vid + '.jpg');
  const [realUrl, gameUrl] = await splitPair(file, scale);
  const [pano, h] = vid.split('_h');
  const flags = manifest[vid]?.flags || [];
  const note = flags.includes('real_dark') ? ' Note: the REAL photo was flagged as possibly unusable (dark top band) — check realUsable.' : '';
  const messages = [
    { role: 'system', content: prompt.text },
    { role: 'user', content: [
      { type: 'text', text: `View ${pano}, compass heading ${+h}°. IMAGE 1 = REAL photo, IMAGE 2 = GAME render.${note} Reply with the JSON object only.` },
      { type: 'text', text: 'IMAGE 1 (REAL):' }, { type: 'image_url', image_url: { url: realUrl } },
      { type: 'text', text: 'IMAGE 2 (GAME):' }, { type: 'image_url', image_url: { url: gameUrl } },
    ] },
  ];
  let usd = 0, usage = [], attempts = 0;
  // một mẫu: thử tối đa 3 lần (JSON hỏng, hoặc < 3 lỗi khi điểm < 90 — đề bắt ≥ 3; lần cuối nhận bản tốt nhất có được)
  async function once() {
    let lastErr, best = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      attempts++;
      const r = await chat({ messages, json: true, thinking, maxTokens: thinking ? 32000 : 4000, tag: `${tag}:${vid}` });
      usd += r.usd; usage.push(r.usage);
      try {
        let o; try { o = JSON.parse(r.text); } catch { o = extractJson(r.text, 'matchPct'); }
        const v = normalizeVerdict(o);
        if (v.issues.length >= 3 || v.matchPct >= 90) return v;
        if (!best || v.issues.length > best.issues.length) best = v;
        lastErr = new Error(`chỉ ${v.issues.length} lỗi`);
      } catch (e) { lastErr = e; }
    }
    if (best) return { ...best, fewIssues: true };
    throw new Error(`${vid}: JSON hỏng sau 3 lần (${lastErr?.message})`);
  }
  const vs = [];
  for (let k = 0; k < samples; k++) vs.push(once());
  const got = await Promise.all(vs);
  return { id: vid, pano, heading: +h, ...combineSamples(got), flags, samples: got.length, attempts, usd: +usd.toFixed(6), usage };
}

// gộp k mẫu: điểm + thành phần = trung bình; danh sách lỗi/tóm tắt lấy từ mẫu có điểm gần trung vị nhất
export function combineSamples(vs) {
  if (vs.length === 1) return vs[0];
  const avg = (f) => { const a = vs.map(f).filter((x) => x !== null && x !== undefined); return a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length * 10) / 10 : null; };
  const pcts = vs.map((v) => v.matchPct).sort((a, b) => a - b), med = pcts[Math.floor((pcts.length - 1) / 2)];
  const rep = vs.find((v) => v.matchPct === med);
  const components = {}; for (const c of COMPONENTS) components[c] = avg((v) => v.components[c]);
  return { ...rep, matchPct: avg((v) => v.matchPct), components, confidence: avg((v) => v.confidence), sampleScores: vs.map((v) => v.matchPct),
    realUsable: vs.filter((v) => v.realUsable).length * 2 >= vs.length, gameBroken: vs.filter((v) => v.gameBroken).length * 2 > vs.length };
}

const csvCell = (v) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function writeSummary(outDir) {
  const rows = fs.readdirSync(outDir).filter((f) => /^pano_.*\.json$/.test(f)).map((f) => { try { return JSON.parse(fs.readFileSync(path.join(outDir, f), 'utf8')); } catch { return null; } }).filter(Boolean);
  rows.sort((a, b) => a.id.localeCompare(b.id));
  const head = ['id', 'pano', 'heading', 'matchPct', ...COMPONENTS.map((c) => 'c_' + c), 'confidence', 'realUsable', 'gameBroken', 'nIssues', 'maxSeverity', 'topIssue', 'topSubsystem', 'flags', 'usd', 'promptVersion'];
  const lines = [head.join(',')];
  for (const r of rows) {
    const top = r.issues?.[0];
    lines.push([r.id, r.pano, r.heading, r.matchPct, ...COMPONENTS.map((c) => r.components?.[c]), r.confidence, r.realUsable, r.gameBroken,
      r.issues?.length ?? 0, Math.max(0, ...(r.issues || []).map((i) => i.severity)), top?.what, top?.likelySubsystem, (r.flags || []).join(' '), r.usd, r.promptVersion].map(csvCell).join(','));
  }
  fs.writeFileSync(path.join(outDir, '_summary.csv'), lines.join('\n') + '\n');
  return rows;
}

async function main() {
  const a = parseArgs();
  if (!a.pairs || !a.out) { console.error('usage: node tools/ai/ds_pano_compare.mjs --pairs <dir> --out <dir> [ids…|all|ids.json] [--concurrency 48] [--force] [--scale 1.75] [--no-thinking] [--samples k]'); process.exitCode = 2; return; }
  const pairsDir = path.resolve(a.pairs), outDir = path.resolve(a.out);
  if (/[\\/]Temp[\\/]/i.test(outDir)) console.error('CẢNH BÁO: --out nằm trong %TEMP% — dữ liệu bền nên ở C:/Users/Admin/hp-world-work/');
  const prompt = loadPrompt(a.prompt ? path.resolve(a.prompt) : undefined);
  const scale = a.scale ? +a.scale : 1.75, thinking = !a['no-thinking'], samples = Math.max(1, Math.min(5, +(a.samples || 1)));
  const conc = Math.min(MAX_CONC, Math.max(1, +(a.concurrency || MAX_CONC)));
  const cfg = `${prompt.hash}|s${scale}|t${thinking ? 1 : 0}|k${samples}`;
  let manifest = {};
  try { for (const m of JSON.parse(fs.readFileSync(path.join(pairsDir, '_manifest.json'), 'utf8'))) manifest[m.id] = m; } catch { /* không có manifest */ }
  fs.mkdirSync(outDir, { recursive: true });
  let ids = expandIds(a._, pairsDir);
  const missing = ids.filter((v) => !fs.existsSync(path.join(pairsDir, v + '.jpg')));
  ids = ids.filter((v) => !missing.includes(v) && !(manifest[v]?.flags || []).includes('no_game'));
  const todo = [], skipped = [];
  for (const v of ids) {
    const f = path.join(outDir, v + '.json');
    if (!a.force && fs.existsSync(f)) { try { if (JSON.parse(fs.readFileSync(f, 'utf8')).cfg === cfg) { skipped.push(v); continue; } } catch { /* làm lại */ } }
    todo.push(v);
  }
  if (a.limit) todo.splice(+a.limit);
  let done = 0, failed = [], usd = 0;
  const t0 = Date.now();
  await pool(todo, conc, async (v) => {
    try {
      const r = await judgeView(v, { pairsDir, prompt, scale, thinking, samples, manifest, tag: a.tag || 'pano' });
      r.cfg = cfg; r.promptVersion = prompt.version; r.at = new Date().toISOString();
      fs.writeFileSync(path.join(outDir, v + '.json'), JSON.stringify(r, null, 1));
      usd += r.usd; done++;
      if (done % 25 === 0) console.error(`… ${done}/${todo.length} (${Math.round((Date.now() - t0) / 1000)} s, $${usd.toFixed(3)})`);
    } catch (e) { failed.push({ id: v, error: String(e?.message || e).slice(0, 300) }); }
  });
  const rows = writeSummary(outDir);
  if (failed.length) fs.writeFileSync(path.join(outDir, '_failed.json'), JSON.stringify(failed, null, 1));
  const mean = rows.length ? rows.reduce((s, r) => s + r.matchPct, 0) / rows.length : null;
  console.log(JSON.stringify({ ok: failed.length === 0, done, skipped: skipped.length, failed: failed.length, missing: missing.length, usd: +usd.toFixed(4),
    meanPct: mean === null ? null : +mean.toFixed(1), rows: rows.length, sec: Math.round((Date.now() - t0) / 1000), out: outDir, prompt: prompt.version + '/' + prompt.hash }));
  if (failed.length) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
