// ds_pano_ab.mjs — WP7-E: giám khảo PAIRED REAL | IMAGE X | IMAGE Y cho DeepSeek-V4.1-Flash (vision).
//
// Ý tưởng: cùng một ảnh REAL, hai bản render game (BEFORE và AFTER của sóng 7) đặt cạnh nhau theo thứ tự NGẪU NHIÊN
// (seed). Model chỉ nói bản nào gần REAL hơn theo từng thành phần; công cụ giải mã thứ tự từ _key.json rồi mới quyết
// định. Nhờ vậy nhiễu theo view của giám khảo tuyệt đối (SD ~5 điểm) không còn là trở ngại: so sánh là trong cùng một
// lời gọi.
//
// Đầu vào: --before / --after (thư mục PNG game), --real (mặc định pano_pair.REAL_DIR), ids như pano_pair.expand.
// Quy trình: (1) make_triptych.py build → <out>/trip/<id>_s<s>.jpg + _key.json; (2) tách 3 khung, gửi prompt v3-ab;
// (3) lưu <out>/calls/<id>_s<s>.json (CHỈ vị trí X/Y, không có thứ tự đã giải); (4) summary giải mã _key.json, gộp mẫu,
// thống kê theo set/thành phần/stratum và quyết định.
//
// Chạy tiếp được: unit (view, mẫu) có call file cùng cfg (băm đề + scale + thinking + seed) thì bỏ qua; --force làm lại.
// Trần song song 48. Không bao giờ truyền model; mọi lời gọi qua ds_min.chat() (deepseek-flash + lá chắn bí mật + chờ thấp điểm).
//
// usage:
//   node tools/ai/ds_pano_ab.mjs run --before DIR --after DIR --out DIR [--real DIR] [all | <id …> | ids.json]
//        [--samples 2] [--seed 7] [--concurrency 48] [--scale 1.75] [--no-thinking]
//        [--prompt tools/ai/pano_ab_prompt.md] [--limit N] [--force] [--tag ab]
//   node tools/ai/ds_pano_ab.mjs summary --out DIR [--min-win 0.55] [--stratum-min 0.45]
//        [--min-stratum-nonties 20] [--strata strata.json]
//
// Stub cho test offline: đặt HPW_AB_CHAT_STUB=<tệp .mjs export default function> → dùng hàm giả, cfg thêm "|stub".
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';
import { fileURLToPath, pathToFileURL } from 'url';
import { chat } from './ds_min.mjs';
import { parseArgs, pool, extractJson, isMain } from './ds_lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const TRIPTYCH_PY = path.join(HERE, '..', 'qa', 'make_triptych.py');
export const MAX_CONC = 48;
export const AB_COMPONENTS = ['facades', 'buildings', 'layout', 'overall'];
export const PRIMARY = ['facades', 'buildings'];
// Thành phần TUỲ CHỌN (đợt 7 phần còn lại, 22/10/2026): chỉ có khi đề trả về (đề `pano_ab_veg_prompt.md` thêm 'vegetation'); vắng
// thì mọi đầu ra y như 4 thành phần cũ. Cổng theo nó: `summary --primary vegetation`.
export const AB_OPTIONAL = ['vegetation'];
const compsIn = (objs) => [...AB_COMPONENTS, ...AB_OPTIONAL.filter((c) => objs.some((o) => o && typeof o === 'object' && c in o))];

// bố cục triptych của make_triptych.py / pano_pair.py
const LABEL_H = 22, PANE_W = 960, PANE_H = 476, GAP = 8;
const TRIP_W = PANE_W * 3 + GAP * 2;   // 2896
const TRIP_H = PANE_H + LABEL_H;       // 498

// --------------------------------------------------------------------------------------------------------------
// đề
export function loadAbPrompt(file = path.join(HERE, 'pano_ab_prompt.md')) {
  const s = fs.readFileSync(file, 'utf8');
  const m = s.match(/<!-- PROMPT START -->\s*([\s\S]*?)\s*<!-- PROMPT END -->/);
  if (!m) throw new Error(`${file}: thiếu dấu PROMPT START/END`);
  const ver = (s.match(/PROMPT_VERSION:\s*(\S+)/) || [])[1] || '?';
  return { text: m[1], version: ver, hash: crypto.createHash('sha1').update(m[1]).digest('hex').slice(0, 10) };
}

// --------------------------------------------------------------------------------------------------------------
// chuẩn hoá câu trả lời
const PICK_MAP = {
  x: 'X', y: 'Y',
  same: 'same', tie: 'same', equal: 'same', neither: 'same', both: 'same', none: 'same',
};

export function normalizeAb(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('normalizeAb: cần một object JSON');
  const out = {};
  for (const c of compsIn([o])) {
    if (!(c in o)) throw new Error(`normalizeAb: thiếu thành phần "${c}"`);
    const v = o[c];
    let pickRaw, strengthRaw;
    if (typeof v === 'string') { pickRaw = v; strengthRaw = undefined; }
    else if (v && typeof v === 'object' && !Array.isArray(v)) { pickRaw = v.pick; strengthRaw = v.strength; }
    else throw new Error(`normalizeAb: thành phần "${c}" không hợp lệ`);
    const key = String(pickRaw ?? '').trim().toLowerCase();
    const pick = PICK_MAP[key];
    if (!pick) throw new Error(`normalizeAb: ${c} có pick không hợp lệ "${pickRaw}"`);
    let strength;
    if (pick === 'same') strength = 0;
    else {
      const n = Number(strengthRaw);
      strength = Number.isFinite(n) ? Math.max(1, Math.min(3, Math.round(n))) : 1;
    }
    out[c] = { pick, strength };
  }
  return { ...out, realUsable: o.realUsable !== false, reason: String(o.reason ?? '').slice(0, 400) };
}

// --------------------------------------------------------------------------------------------------------------
// giải mã thứ tự + gộp mẫu
export function decodeCall(raw, xSource) {
  if (xSource !== 'after' && xSource !== 'before') throw new Error(`decodeCall: xSource phải là 'after' hoặc 'before', nhận "${xSource}"`);
  const other = xSource === 'after' ? 'before' : 'after';
  const out = {};
  for (const c of compsIn([raw])) {
    const v = raw?.[c];
    if (!v || typeof v !== 'object') throw new Error(`decodeCall: thiếu thành phần "${c}"`);
    const pick = v.pick === 'X' ? xSource : v.pick === 'Y' ? other : v.pick;
    out[c] = { pick, strength: v.strength };
  }
  return out;
}

export function combineView(decoded) {
  const list = Array.isArray(decoded) ? decoded : [];
  const out = {};
  for (const c of compsIn(list)) {
    let after = 0, before = 0, same = 0, score = 0;
    const picks = [];
    for (const d of list) {
      const v = (d && d[c]) || { pick: 'same', strength: 0 };
      picks.push(v.pick);
      if (v.pick === 'after') { after++; score += Number(v.strength) || 0; }
      else if (v.pick === 'before') { before++; score -= Number(v.strength) || 0; }
      else same++;
    }
    const mean = list.length ? score / list.length : 0;
    out[c] = {
      after, before, same,
      score: Math.round(mean * 100) / 100,
      verdict: after > before ? 'after' : before > after ? 'before' : 'tie',
      consistent: picks.length > 0 && picks.every((p) => p === picks[0]),
      regression: picks.length > 0 && picks.every((p) => p === 'before'),
    };
  }
  return out;
}

// --------------------------------------------------------------------------------------------------------------
// thống kê
let LOGFACT = new Float64Array(1);   // LOGFACT[i] = log(i!)
function ensureLogFact(n) {
  if (LOGFACT.length > n) return;
  const next = new Float64Array(n + 1);
  next.set(LOGFACT);
  for (let i = LOGFACT.length; i <= n; i++) next[i] = next[i - 1] + Math.log(i);
  LOGFACT = next;
}

// p hai phía CHÍNH XÁC của kiểm định dấu: min(1, 2·min(P[X≤k], P[X≥k])), X ~ Bin(n, ½).
export function signTestP(k, n) {
  n = Math.round(Number(n)); k = Math.round(Number(k));
  if (!Number.isFinite(n) || !Number.isFinite(k) || n <= 0) return 1;
  if (k < 0) k = 0;
  if (k > n) k = n;
  ensureLogFact(n);
  const lf = LOGFACT;
  const logPmf = (i) => lf[n] - lf[i] - lf[n - i] - n * Math.LN2;
  const logSum = (a, b) => {
    let max = -Infinity;
    for (let i = a; i <= b; i++) { const v = logPmf(i); if (v > max) max = v; }
    if (!Number.isFinite(max)) return -Infinity;
    let s = 0;
    for (let i = a; i <= b; i++) s += Math.exp(logPmf(i) - max);
    return max + Math.log(s);
  };
  const lo = logSum(0, k), hi = logSum(k, n);
  return Math.min(1, 2 * Math.exp(Math.min(lo, hi)));
}

export function wilson(k, n, z = 1.959964) {
  n = Number(n); k = Number(k);
  if (!Number.isFinite(n) || n <= 0) return [null, null];
  const phat = k / n;
  const z2 = z * z;
  const den = 1 + z2 / n;
  const centre = (phat + z2 / (2 * n)) / den;
  const half = (z * Math.sqrt((phat * (1 - phat)) / n + z2 / (4 * n * n))) / den;
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}

const numOr = (v, d) => (v === undefined || v === null || v === '' || v === true ? d : (Number.isFinite(+v) ? +v : d));

function compStats(views, c, params) {
  const n = views.length;
  let after = 0, before = 0, tie = 0, scoreSum = 0, regressions = 0;
  for (const v of views) {
    const comp = v.components?.[c] || {};
    if (comp.verdict === 'after') after++;
    else if (comp.verdict === 'before') before++;
    else tie++;
    scoreSum += Number(comp.score) || 0;
    if (comp.regression) regressions++;
  }
  const nonTies = after + before;
  const winRate = nonTies ? after / nonTies : null;
  const [ciLow, ciHigh] = wilson(after, nonTies);
  const p = signTestP(after, nonTies);
  const tieRate = n ? tie / n : null;
  const meanScore = n ? Math.round((scoreSum / n) * 1000) / 1000 : null;
  let decision = 'inconclusive';
  if (nonTies > 0) {
    if (after / nonTies >= params.minWin && ciLow > 0.5) decision = 'improved';
    else if (before / nonTies >= params.minWin && ciHigh < 0.5) decision = 'regressed';
  }
  return { n, after, before, tie, nonTies, winRate, ciLow, ciHigh, p, tieRate, meanScore, regressions, decision };
}

export function aggregate(views, params = {}) {
  const p = {
    minWin: numOr(params.minWin, 0.55),
    stratumMin: numOr(params.stratumMin, 0.45),
    minStratumNonTies: numOr(params.minStratumNonTies, 20),
    primary: Array.isArray(params.primary) && params.primary.length ? params.primary : PRIMARY,
  };
  const bySet = new Map();
  for (const v of views || []) {
    const s = v.set ?? 'affected';
    if (!bySet.has(s)) bySet.set(s, []);
    bySet.get(s).push(v);
  }
  const sets = {}, strata = {};
  const COMPS = compsIn((views || []).map((v) => v.components));
  for (const s of [...bySet.keys()].sort()) {
    const vs = bySet.get(s);
    const components = {};
    for (const c of COMPS) components[c] = compStats(vs, c, p);
    sets[s] = { n: vs.length, components };
    const keys = new Set();
    for (const v of vs) for (const k of Object.keys(v.strata || {})) keys.add(k);
    strata[s] = {};
    for (const key of [...keys].sort()) {
      const byVal = new Map();
      for (const v of vs) {
        if (!v.strata || !(key in v.strata)) continue;
        const val = String(v.strata[key]);
        if (!byVal.has(val)) byVal.set(val, []);
        byVal.get(val).push(v);
      }
      strata[s][key] = {};
      for (const val of [...byVal.keys()].sort()) {
        const vv = byVal.get(val);
        const comps = {};
        for (const c of COMPS) comps[c] = compStats(vv, c, p);
        strata[s][key][val] = { n: vv.length, components: comps };
      }
    }
  }

  let controlsOk = null;
  if (sets.control) {
    controlsOk = true;
    for (const c of p.primary) {
      const st = sets.control.components[c];
      if (!(st.nonTies === 0 || (st.ciLow <= 0.5 && st.ciHigh >= 0.5))) controlsOk = false;
    }
    for (const c of COMPS) {
      const st = sets.control.components[c];
      st.controlDev = st.winRate == null ? null : Math.abs(st.winRate - 0.5);
    }
  }

  const strataFails = [];
  const affStrata = strata.affected || {};
  for (const key of Object.keys(affStrata).sort()) {
    for (const val of Object.keys(affStrata[key]).sort()) {
      for (const c of p.primary) {
        const st = affStrata[key][val].components[c];
        if (st.nonTies >= p.minStratumNonTies && st.winRate < p.stratumMin) {
          strataFails.push({ key, value: val, component: c, winRate: st.winRate, nonTies: st.nonTies });
        }
      }
    }
  }
  const strataOk = strataFails.length === 0;

  const anyImproved = p.primary.some((c) => sets.affected?.components?.[c]?.decision === 'improved');
  const anyRegressed = Object.keys(sets).some((s) => p.primary.some((c) => sets[s].components[c].decision === 'regressed'));
  const accepted = !!anyImproved && !anyRegressed && controlsOk !== false && strataOk;

  const warnings = [];
  if (!sets.control) warnings.push('no controls');
  else for (const c of p.primary) {
    const st = sets.control.components[c];
    if (st.nonTies < p.minStratumNonTies) warnings.push(`controls short: ${c} non-ties ${st.nonTies} < ${p.minStratumNonTies}`);
  }
  if (!strataOk) warnings.push(`strata below ${p.stratumMin} with >= ${p.minStratumNonTies} non-ties: ${strataFails.length}`);

  return { sets, strata, controlsOk, strataOk, strataFails, accepted, warnings };
}

export function orderBias(rawCalls) {
  const raws = (rawCalls || [])
    .map((c) => (c && typeof c === 'object' && c.raw && typeof c.raw === 'object' ? c.raw : c))
    .filter((o) => o && typeof o === 'object');
  const out = {};
  for (const c of compsIn(raws)) {
    let x = 0, y = 0, same = 0;
    for (const r of raws) {
      const pick = r?.[c]?.pick;
      if (pick === 'X') x++;
      else if (pick === 'Y') y++;
      else if (pick === 'same') same++;
    }
    const tot = x + y;
    const pX = tot ? x / tot : null;
    const p = signTestP(x, tot);
    out[c] = { x, y, same, pX, p, flag: p < 0.01 && pX !== null && Math.abs(pX - 0.5) > 0.1 };
  }
  return out;
}

// --------------------------------------------------------------------------------------------------------------
// ảnh: tách 3 khung (Python + Pillow, chạy cách ly -I)
const PY_SPLIT = `
import sys, io, base64
from PIL import Image
f, s = sys.argv[1], float(sys.argv[2])
L, W, H, G = ${LABEL_H}, ${PANE_W}, ${PANE_H}, ${GAP}
im = Image.open(f).convert('RGB')
if im.size != (3 * W + 2 * G, H + L): raise SystemExit('triptych size %s' % (im.size,))
for x0 in (0, W + G, 2 * (W + G)):
    p = im.crop((x0, L, x0 + W, L + H))
    if s != 1: p = p.resize((round(W * s), round(H * s)), Image.LANCZOS)
    b = io.BytesIO(); p.save(b, 'JPEG', quality=90); print(base64.b64encode(b.getvalue()).decode())
`;
export function splitTriptych(file, scale = 1.75) {
  return new Promise((resolve, reject) => {
    const ch = spawn('python', ['-I', '-c', PY_SPLIT, file, String(scale)], { windowsHide: true });
    let out = '', err = '';
    ch.stdout.on('data', (d) => (out += d)); ch.stderr.on('data', (d) => (err += d));
    ch.on('error', reject);
    ch.on('close', (code) => {
      const lines = out.trim().split(/\r?\n/);
      if (code !== 0 || lines.length !== 3) {
        return reject(new Error(`splitTriptych ${path.basename(file)}: ${err.trim().slice(-300) || 'code ' + code}`));
      }
      resolve(lines.map((b) => `data:image/jpeg;base64,${b}`));
    });
  });
}

function runPython(args) {
  return new Promise((resolve, reject) => {
    const ch = spawn('python', ['-I', ...args], { windowsHide: true });
    let out = '', err = '';
    ch.stdout.on('data', (d) => (out += d)); ch.stderr.on('data', (d) => (err += d));
    ch.on('error', reject);
    ch.on('close', (code) => resolve({ code, out, err }));
  });
}

// --------------------------------------------------------------------------------------------------------------
// ids
function listPngIds(dir) {
  try {
    return fs.readdirSync(dir).filter((f) => f.endsWith('.png') && !f.endsWith('.tmp.png')).map((f) => f.slice(0, -4));
  } catch { return []; }
}

function expandToken(t) {
  const s = String(t);
  if (s.includes('_h')) return [s];
  const pid = s.startsWith('pano_') ? s : 'pano_' + s.padStart(3, '0');
  return Array.from({ length: 8 }, (_, i) => `${pid}_h${String(i * 45).padStart(3, '0')}`);
}

// → [{id, set?, strata?}] (set/strata chỉ có khi người gọi đưa vào)
function normalizeIdSpecs(idsArg, beforeDir, afterDir) {
  const all = () => {
    const a = new Set(listPngIds(beforeDir)), b = new Set(listPngIds(afterDir));
    return [...a].filter((x) => b.has(x)).sort();
  };
  if (idsArg == null) return all();
  const arr = Array.isArray(idsArg) ? idsArg : [idsArg];
  if (!arr.length) return all();
  if (arr.length === 1 && arr[0] === 'all') return all();
  const out = [];
  let avail = null;   // token pano (không có _h) → chỉ những hướng có khung ở CẢ HAI thư mục (khỏi 8 view lỗi no_before)
  const add = (xs) => {
    for (const x of xs) {
      if (x && typeof x === 'object') { if (x.id != null) out.push({ id: String(x.id), set: x.set, strata: x.strata }); }
      else if (String(x).includes('_h')) out.push({ id: String(x) });
      else { avail ??= new Set(all()); for (const id of expandToken(x)) if (avail.has(id)) out.push({ id }); }
    }
  };
  for (const x of arr) {
    if (typeof x === 'string' && x.endsWith('.json')) {
      let data = [];
      try { data = JSON.parse(fs.readFileSync(x, 'utf8')); } catch { data = []; }
      add(Array.isArray(data) ? data : []);
    } else add([x]);
  }
  return out;
}

function writeIds(outDir, specs) {
  const f = path.join(outDir, '_ids.json');
  const map = new Map();
  try {
    for (const x of JSON.parse(fs.readFileSync(f, 'utf8'))) {
      if (x && x.id != null) map.set(String(x.id), { id: String(x.id), set: x.set ?? 'affected', strata: x.strata ?? {} });
    }
  } catch { /* chưa có */ }
  for (const x of specs) {
    const old = map.get(x.id);
    map.set(x.id, {
      id: x.id,
      set: x.set ?? old?.set ?? 'affected',
      strata: x.strata && typeof x.strata === 'object' ? { ...(old?.strata || {}), ...x.strata } : (old?.strata || {}),
    });
  }
  const arr = [...map.values()].sort((a, b) => a.id.localeCompare(b.id));
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(f, JSON.stringify(arr, null, 1));
  return arr;
}

// --------------------------------------------------------------------------------------------------------------
// một unit (view, mẫu)
function readCall(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}

function writeCall(outDir, id, sample, obj) {
  const dir = path.join(outDir, 'calls');
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, `${id}_s${sample}.json`);
  const tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 1));
  fs.renameSync(tmp, f);
}

async function judgeUnit(unit, ctx) {
  const urls = await splitTriptych(path.join(ctx.tripDir, `${unit.id}_s${unit.sample}.jpg`), ctx.scale);
  const [pano, h] = unit.id.split('_h');
  const hdg = Number.isFinite(+h) ? +h : 0;
  const messages = [
    { role: 'system', content: ctx.prompt.text },
    { role: 'user', content: [
      { type: 'text', text: `View ${pano}, heading ${hdg}°. IMAGE 1 = REAL photo, IMAGE X and IMAGE Y = two game renders of the same shot. Reply with the JSON object only.` },
      { type: 'text', text: 'IMAGE 1 (REAL):' }, { type: 'image_url', image_url: { url: urls[0] } },
      { type: 'text', text: 'IMAGE X:' }, { type: 'image_url', image_url: { url: urls[1] } },
      { type: 'text', text: 'IMAGE Y:' }, { type: 'image_url', image_url: { url: urls[2] } },
    ] },
  ];
  let attempts = 0, usd = 0, lastErr = null;
  const usage = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    attempts++;
    let r;
    try {
      r = await ctx.chatFn({ messages, json: true, thinking: ctx.thinking, maxTokens: ctx.thinking ? 32000 : 4000,
        tag: `${ctx.tag}:${unit.id}_s${unit.sample}` });
    } catch (e) { lastErr = e; continue; }
    usd += Number(r?.usd) || 0;
    usage.push(r?.usage);
    try {
      let o;
      try { o = JSON.parse(r.text); } catch { o = extractJson(r.text, 'facades'); }
      const raw = normalizeAb(o);
      const call = {
        id: unit.id, sample: unit.sample, cfg: ctx.cfg, raw, attempts,
        usd: Math.round(usd * 1e6) / 1e6, usage, promptVersion: ctx.prompt.version, at: new Date().toISOString(),
      };
      writeCall(ctx.outDir, unit.id, unit.sample, call);
      return { ok: true, call, requests: attempts, usd };
    } catch (e) { lastErr = e; }
  }
  return { ok: false, error: String(lastErr?.message || lastErr || 'lỗi không rõ').slice(0, 500), requests: attempts, usd };
}

// --------------------------------------------------------------------------------------------------------------
// runAb
export async function runAb(opts = {}) {
  if (!opts.before) throw new Error('runAb: thiếu --before');
  if (!opts.after) throw new Error('runAb: thiếu --after');
  if (!opts.out) throw new Error('runAb: thiếu --out');
  const before = path.resolve(opts.before), afterDir = path.resolve(opts.after), outDir = path.resolve(opts.out);
  const samples = Math.max(1, Math.min(4, Math.round(numOr(opts.samples, 2))));
  const seed = Math.round(numOr(opts.seed, 7));
  const concurrency = Math.max(1, Math.min(MAX_CONC, Math.round(numOr(opts.concurrency, MAX_CONC))));
  const scale = numOr(opts.scale, 1.75);
  const thinking = opts.thinking !== false;
  const force = !!opts.force;
  const tag = opts.tag || 'ab';
  const limit = opts.limit !== undefined && opts.limit !== null && opts.limit !== true && Number.isFinite(+opts.limit) && +opts.limit > 0
    ? Math.floor(+opts.limit) : null;
  const prompt = loadAbPrompt(opts.prompt ? path.resolve(opts.prompt) : undefined);

  let chatFn = opts.chatFn || chat;
  let stub = !!opts.stub;
  if (process.env.HPW_AB_CHAT_STUB) {
    const mod = await import(pathToFileURL(path.resolve(process.env.HPW_AB_CHAT_STUB)).href);
    chatFn = mod.default || mod.chatFn;
    if (typeof chatFn !== 'function') throw new Error('HPW_AB_CHAT_STUB: tệp không export default function');
    stub = true;
  }
  const cfg = `${prompt.hash}|s${scale}|t${thinking ? 1 : 0}|seed${seed}${stub ? '|stub' : ''}`;
  fs.mkdirSync(path.join(outDir, 'calls'), { recursive: true });

  const ids = writeIds(outDir, normalizeIdSpecs(opts.ids, before, afterDir));

  // (1) dựng triptych MỘT lần cho cả lượt
  const tripDir = path.join(outDir, 'trip');
  const pyArgs = [TRIPTYCH_PY, 'build', '--before', before, '--after', afterDir, '--out', tripDir,
    '--seed', String(seed), '--samples', String(samples)];
  if (opts.real) pyArgs.push('--real', path.resolve(opts.real));
  pyArgs.push(path.join(outDir, '_ids.json'));
  const br = await runPython(pyArgs);
  if (br.code !== 0) {
    const msg = `${br.err}\n${br.out}`.trim().slice(-1500);
    throw new Error(`make_triptych build thất bại (code ${br.code}): ${msg}`);
  }

  // (2) hàng đợi unit (view, mẫu) chưa có call file cùng cfg
  const todo = [];
  let skipped = 0;
  for (const spec of ids) {
    for (let s = 1; s <= samples; s++) {
      if (!force) {
        const c = readCall(path.join(outDir, 'calls', `${spec.id}_s${s}.json`));
        if (c && c.cfg === cfg) { skipped++; continue; }
      }
      todo.push({ id: spec.id, sample: s });
    }
  }
  if (limit != null) todo.splice(limit);

  // (3) gọi song song có trần
  let calls = 0, requests = 0, usd = 0;
  const failed = [];
  const t0 = Date.now();
  await pool(todo, Math.min(MAX_CONC, concurrency), async (unit) => {
    let r;
    try {
      r = await judgeUnit(unit, { tripDir, outDir, prompt, scale, thinking, cfg, tag, chatFn });
    } catch (e) {
      r = { ok: false, error: String(e?.message || e).slice(0, 500), requests: 0, usd: 0 };
    }
    requests += r.requests || 0;
    usd += r.usd || 0;
    if (r.ok) calls++;
    else failed.push({ id: unit.id, sample: unit.sample, error: r.error });
  });

  const usdR = Math.round(usd * 1e6) / 1e6;
  const usdPerCall = Math.round((usdR / Math.max(1, calls)) * 1e6) / 1e6;

  fs.writeFileSync(path.join(outDir, '_failed.json'), JSON.stringify(failed, null, 1));
  fs.writeFileSync(path.join(outDir, '_run.json'), JSON.stringify({ cfg, promptVersion: prompt.version, seed, samples }, null, 1));
  fs.appendFileSync(path.join(outDir, '_cost.jsonl'),
    JSON.stringify({ at: new Date().toISOString(), calls, requests, usd: usdR, usdPerCall, promptVersion: prompt.version, stub }) + '\n');

  try { summarizeAb({ out: outDir }); } catch (e) { console.error(`summary: ${e?.message || e}`); }

  return {
    ok: failed.length === 0,
    views: ids.length,
    calls,
    requests,
    skipped,
    failed: failed.length,
    usd: usdR,
    usdPerCall,
    out: outDir,
    prompt: `${prompt.version}/${prompt.hash}`,
    stub,
    sec: Math.round((Date.now() - t0) / 1000),
  };
}

// --------------------------------------------------------------------------------------------------------------
// summary (ĐỒNG BỘ — chỉ fs.*Sync)
const csvCell = (v) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function summarizeAb(opts = {}) {
  const outDir = path.resolve(opts.out || '.');
  const params = {
    minWin: numOr(opts.minWin, 0.55),
    stratumMin: numOr(opts.stratumMin, 0.45),
    minStratumNonTies: numOr(opts.minStratumNonTies, 20),
    primary: Array.isArray(opts.primary) && opts.primary.length ? opts.primary : PRIMARY,
  };
  const run = readCall(path.join(outDir, '_run.json'));
  const key = readCall(path.join(outDir, 'trip', '_key.json')) || { version: 1, seed: null, samples: 0, views: {} };
  const idList = readCall(path.join(outDir, '_ids.json')) || [];
  const callsDir = path.join(outDir, 'calls');
  const callFiles = fs.existsSync(callsDir) ? fs.readdirSync(callsDir).filter((f) => /_s\d+\.json$/.test(f)) : [];
  const allCalls = [];
  for (const f of callFiles) {
    const c = readCall(path.join(callsDir, f));
    if (!c || typeof c !== 'object') continue;
    const m = f.match(/^(.*)_s(\d+)\.json$/);   // tệp là nguồn chuẩn khi thiếu id/sample
    if (c.id == null && m) c.id = m[1];
    if (c.sample == null && m) c.sample = +m[2];
    if (c.id != null && c.cfg) allCalls.push(c);
  }
  let cfg = run?.cfg || null;
  if (!cfg) {
    const counts = new Map();
    for (const c of allCalls) counts.set(c.cfg, (counts.get(c.cfg) || 0) + 1);
    let best = null, bestN = -1;
    for (const k of [...counts.keys()].sort()) {
      const n = counts.get(k);
      if (n > bestN) { best = k; bestN = n; }
    }
    cfg = best;
  }
  const used = cfg ? allCalls.filter((c) => c.cfg === cfg) : [];
  const staleCalls = allCalls.length - used.length;
  const callMap = new Map();
  for (const c of used) callMap.set(`${c.id}|${c.sample}`, c);

  const K = Number(key.samples) || 0;
  const views = [];
  let incomplete = 0, excludedUnusable = 0, nCalls = 0, usd = 0;
  for (const spec of idList) {
    if (!spec || spec.id == null) continue;
    const id = String(spec.id);
    const xSources = key.views?.[id] || [];
    const cs = [];
    let missing = false;
    for (let s = 1; s <= K; s++) {
      const c = callMap.get(`${id}|${s}`);
      if (!c || !xSources[s - 1]) { missing = true; break; }
      cs.push(c);
    }
    if (missing || K === 0) { incomplete++; continue; }
    const bad = cs.filter((c) => c.raw?.realUsable === false).length;
    if (bad * 2 > K) { excludedUnusable++; continue; }
    const decoded = cs.map((c, i) => decodeCall(c.raw, xSources[i]));
    const rec = {
      id,
      set: spec.set ?? 'affected',
      strata: spec.strata ?? {},
      samples: K,
      xSources: xSources.slice(0, K),
      calls: cs.map((c, i) => ({ sample: c.sample ?? i + 1, xIs: xSources[i], raw: c.raw })),
      components: combineView(decoded),
      realUsable: true,
    };
    views.push(rec);
    nCalls += cs.length;
    for (const c of cs) usd += Number(c.usd) || 0;
  }
  views.sort((a, b) => a.id.localeCompare(b.id));

  // --strata / opts.strata: {id: {key: value}} phủ lên strata từ _ids.json
  if (opts.strata && typeof opts.strata === 'object') {
    for (const v of views) if (opts.strata[v.id]) v.strata = { ...(v.strata || {}), ...opts.strata[v.id] };
  }

  const agg = aggregate(views, params);
  const usdR = Math.round(usd * 1e6) / 1e6;
  const summary = {
    version: 1,
    out: outDir,
    promptVersion: run?.promptVersion || used[0]?.promptVersion || null,
    cfg,
    nViews: views.length,
    nCalls,
    incomplete,
    excludedUnusable,
    staleCalls,
    usd: usdR,
    usdPerCall: Math.round((usdR / Math.max(1, nCalls)) * 1e6) / 1e6,
    params,
    ...agg,
  };
  summary.orderBias = orderBias(used);
  summary.warnings = [...(agg.warnings || [])];
  for (const c of Object.keys(summary.orderBias)) {
    const ob = summary.orderBias[c];
    if (ob.flag) summary.warnings.push(`order bias: ${c} pX=${ob.pX.toFixed(3)} p=${ob.p.toExponential(2)}`);
  }
  if (incomplete) summary.warnings.push(`incomplete views: ${incomplete}`);
  if (excludedUnusable) summary.warnings.push(`unusable real photo: ${excludedUnusable} view(s)`);
  if (staleCalls) summary.warnings.push(`stale calls: ${staleCalls}`);

  // ghi đĩa
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, '_ab_views.json'), JSON.stringify(views, null, 1));
  const strataKeys = [...new Set(views.flatMap((v) => Object.keys(v.strata || {})))].sort();
  const CC = compsIn(views.map((v) => v.components));
  const head = ['id', 'set', ...CC, ...CC.map((c) => 's_' + c), ...strataKeys];
  const lines = [head.join(',')];
  for (const v of views) {
    lines.push([v.id, v.set, ...CC.map((c) => v.components[c]?.verdict ?? ''),
      ...CC.map((c) => v.components[c]?.score ?? ''), ...strataKeys.map((k) => v.strata?.[k] ?? '')].map(csvCell).join(','));
  }
  fs.writeFileSync(path.join(outDir, '_ab_views.csv'), lines.join('\n') + '\n');
  fs.writeFileSync(path.join(outDir, '_ab_summary.json'), JSON.stringify(summary, null, 1));
  return summary;
}

// --------------------------------------------------------------------------------------------------------------
// CLI
const USAGE = `usage:
  node tools/ai/ds_pano_ab.mjs run --before DIR --after DIR --out DIR [--real DIR] [all | <id …> | ids.json]
       [--samples 2] [--seed 7] [--concurrency 48] [--scale 1.75] [--no-thinking]
       [--prompt tools/ai/pano_ab_prompt.md] [--limit N] [--force] [--tag ab]
  node tools/ai/ds_pano_ab.mjs summary --out DIR [--min-win 0.55] [--stratum-min 0.45]
       [--min-stratum-nonties 20] [--strata strata.json] [--primary facades,buildings | vegetation]`;

async function main() {
  const a = parseArgs();
  const cmd = a._[0];
  if (cmd === 'run') {
    if (!a.before || !a.after || !a.out) {
      console.error(USAGE);
      process.exitCode = 2;
      return;
    }
    if (/[\\/]temp[\\/]/i.test(path.resolve(a.out))) {
      console.error('CẢNH BÁO: --out nằm trong %TEMP% — dữ liệu bền nên ở C:/Users/Admin/hp-world-work/');
    }
    let status;
    try {
      status = await runAb({
        before: a.before, after: a.after, real: a.real, out: a.out,
        ids: a._.slice(1),
        samples: a.samples, seed: a.seed, concurrency: a.concurrency, scale: a.scale,
        thinking: !a['no-thinking'], prompt: a.prompt, force: !!a.force, limit: a.limit, tag: a.tag,
      });
    } catch (e) {
      console.error(String(e?.message || e));
      process.exitCode = 1;
      return;
    }
    console.log(JSON.stringify(status));
    if (!status.ok) process.exitCode = 1;
    return;
  }
  if (cmd === 'summary') {
    if (!a.out) {
      console.error(USAGE);
      process.exitCode = 2;
      return;
    }
    let strata;
    if (a.strata) strata = JSON.parse(fs.readFileSync(path.resolve(a.strata), 'utf8'));
    const s = summarizeAb({
      out: a.out,
      minWin: a['min-win'], stratumMin: a['stratum-min'], minStratumNonTies: a['min-stratum-nonties'], strata,
      primary: a.primary ? String(a.primary).split(',').map((c) => c.trim()).filter(Boolean) : undefined,
    });
    console.log(JSON.stringify(s));
    return;
  }
  console.error(USAGE);
  process.exitCode = 2;
}

if (isMain(import.meta.url)) await main();
