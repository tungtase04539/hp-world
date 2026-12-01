// ab_select.mjs — WP7-E: chọn view "bị ảnh hưởng" cho giám khảo paired (ds_pano_ab) mà KHÔNG cần DeepSeek.
//
// Với mỗi view: diff = trung bình trên các pixel trong MASK của (|ΔR|+|ΔG|+|ΔB|)/3/255 giữa khung game --base và --after.
//   Mask: nếu có <mask>/<id>.png → pixel xám ≥ 128 (không loại gì thêm).
//   Không có mask → heuristic: các hàng y < horizon + 0.15·H với horizon = H/2 − (H/2)/tan(30°)·tan(0.02)
//   (shoot.mjs: FOV dọc 60°, pitch 0,02 nhìn xuống), TRỪ pixel trời ở CẢ HAI khung (trời chỉ ở một khung = toà nhà
//   xuất hiện/biến mất → vẫn tính).
// Kết quả: các view có diff > ngưỡng (mặc định 2 %) — nếu quá --cap thì lấy mẫu phân tầng theo --stratify — cộng một
// mẫu đối chứng ngẫu nhiên có seed trong số view gần như không đổi (diff ≤ --control-max).
//
// Toàn bộ pixel chạy trong MỘT tiến trình `python -I -c` (Pillow + numpy), ids đẩy qua stdin, mỗi view một dòng JSON.
//
// usage:
//   node tools/qa/ab_select.mjs --base DIR --after DIR --out ids.json [--threshold 0.02] [--cap 600]
//        [--controls 150] [--control-max 0.002] [--seed 7] [--mask DIR] [--strata strata.json]
//        [--stratify district] [--exclude ids.json] [all | <id …> | ids.json]
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { parseArgs, isMain } from '../ai/ds_lib.mjs';

// --------------------------------------------------------------------------------------------------------------
// PRNG có seed (mulberry32) + Fisher–Yates
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= (t + Math.imul(t ^ (t >>> 7), t | 61)) >>> 0;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(arr, rnd) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
  }
  return arr;
}

const num = (v, d) => (v === undefined || v === null || v === '' || v === true ? d : (Number.isFinite(+v) ? +v : d));
const int = (v, d) => Math.max(0, Math.round(num(v, d)));
const byId = (a, b) => String(a.id).localeCompare(String(b.id));

// Hàm THUẦN, tất định: rows [{id, diff, strata?}] → {affected, control, affectedTotal, controlsShort}
export function selectViews(rows, opts = {}) {
  const o = {
    threshold: num(opts.threshold, 0.02),
    cap: Math.max(1, int(opts.cap, 600)),
    controls: int(opts.controls, 150),
    controlMax: num(opts.controlMax, 0.002),
    seed: Math.round(num(opts.seed, 7)),
    stratify: opts.stratify ? String(opts.stratify) : 'district',
  };
  const valid = (rows || []).filter((r) => r && r.id != null && r.diff !== null && r.diff !== undefined && Number.isFinite(+r.diff));

  const affectedAll = valid.filter((r) => +r.diff > o.threshold);
  const affectedTotal = affectedAll.length;
  let chosen;
  if (affectedAll.length <= o.cap) {
    chosen = [...affectedAll];
  } else {
    // chia nhóm theo strata[stratify]; thiếu khoá → nhóm '' ; duyệt nhóm theo khoá đã sắp xếp
    const groups = new Map();
    for (const r of [...affectedAll].sort(byId)) {
      const val = r.strata && r.strata[o.stratify] !== undefined ? String(r.strata[o.stratify]) : '';
      if (!groups.has(val)) groups.set(val, []);
      groups.get(val).push(r);
    }
    const keys = [...groups.keys()].sort();
    const total = affectedAll.length;
    const quotas = new Map();
    const rema = [];
    let assigned = 0;
    for (const k of keys) {
      const exact = (o.cap * groups.get(k).length) / total;
      const q = Math.floor(exact);
      quotas.set(k, q);
      assigned += q;
      rema.push([exact - q, k]);
    }
    rema.sort((a, b) => (b[0] - a[0]) || a[1].localeCompare(b[1]));
    let leftover = o.cap - assigned;
    for (let i = 0; i < rema.length && leftover > 0; i++, leftover--) {
      quotas.set(rema[i][1], quotas.get(rema[i][1]) + 1);
    }
    const rnd = mulberry32(o.seed);
    chosen = [];
    for (const k of keys) {
      const arr = shuffle([...groups.get(k)], rnd);
      chosen.push(...arr.slice(0, quotas.get(k)));
    }
  }

  const cand = valid.filter((r) => +r.diff <= o.controlMax).sort(byId);
  const want = o.controls;
  const controlsShort = cand.length < want;
  const ctrl = cand.length <= want ? [...cand] : shuffle([...cand], mulberry32(o.seed)).slice(0, want);

  const pack = (r, set) => {
    const x = { id: r.id, set, diff: r.diff };
    if (r.strata != null) x.strata = r.strata;
    return x;
  };
  return {
    affected: chosen.map((r) => pack(r, 'affected')).sort(byId),
    control: ctrl.map((r) => pack(r, 'control')).sort(byId),
    affectedTotal,
    controlsShort,
  };
}

// --------------------------------------------------------------------------------------------------------------
// tiến trình Python duy nhất
const PY_CODE = String.raw`
import sys, json, math, os
import numpy as np
from PIL import Image

def is_sky(a):
    r = a[..., 0].astype(np.int32)
    g = a[..., 1].astype(np.int32)
    b = a[..., 2].astype(np.int32)
    return (b >= r + 20) & (b >= g) & ((r + g + b) >= 420)

for line in sys.stdin:
    line = line.rstrip('\n')
    if not line:
        continue
    parts = line.split('\t')
    vid, bp, ap = parts[0], parts[1], parts[2]
    mp = parts[3] if len(parts) > 3 else ''
    try:
        if not (os.path.exists(bp) and os.path.exists(ap)):
            print(json.dumps({'id': vid, 'missing': True}))
            continue
        B = Image.open(bp).convert('RGB')
        A = Image.open(ap).convert('RGB')
        if B.size != A.size:
            print(json.dumps({'id': vid, 'missing': True}))
            continue
        b = np.asarray(B)
        a = np.asarray(A)
        H, W = b.shape[:2]
        mask = None
        if mp and os.path.exists(mp):
            M = Image.open(mp).convert('L')
            if M.size == B.size:
                mask = np.asarray(M) >= 128
        if mask is None:
            horizon = H / 2.0 - (H / 2.0) / math.tan(math.radians(30.0)) * math.tan(0.02)
            rows = np.arange(H)[:, None] < (horizon + 0.15 * H)
            mask = np.broadcast_to(rows, (H, W)) & ~(is_sky(b) & is_sky(a))
        n = int(mask.sum())
        if n == 0:
            diff = 0.0
        else:
            d = np.abs(b.astype(np.int32) - a.astype(np.int32)).astype(np.float64)
            diff = float(d[mask, 0].mean() + d[mask, 1].mean() + d[mask, 2].mean()) / 3.0 / 255.0
        print(json.dumps({'id': vid, 'diff': round(diff, 5)}))
    except Exception as e:
        print(json.dumps({'id': vid, 'missing': True, 'error': str(e)[:200]}))
`;

function runDiff(baseDir, afterDir, maskDir, ids) {
  return new Promise((resolve) => {
    const ch = spawn('python', ['-I', '-c', PY_CODE], { windowsHide: true });
    let out = '', err = '';
    ch.stdout.on('data', (d) => (out += d));
    ch.stderr.on('data', (d) => (err += d));
    ch.stdin.on('error', () => { /* python chết sớm — lỗi đã bắt ở 'error'/'close' */ });
    ch.on('error', () => resolve({ rows: new Map(), err: String('spawn error') }));
    ch.on('close', () => {
      const rows = new Map();
      for (const line of out.split(/\r?\n/)) {
        if (!line.trim()) continue;
        try {
          const o = JSON.parse(line);
          if (o && o.id != null) rows.set(String(o.id), o);
        } catch { /* dòng hỏng */ }
      }
      resolve({ rows, err });
    });
    for (const id of ids) {
      const bp = path.join(baseDir, id + '.png');
      const ap = path.join(afterDir, id + '.png');
      const mp = maskDir ? path.join(maskDir, id + '.png') : '';
      ch.stdin.write(`${id}\t${bp}\t${ap}\t${mp}\n`);
    }
    ch.stdin.end();
  });
}

// --------------------------------------------------------------------------------------------------------------
// ids như pano_pair.expand, nhưng 'all' = PNG trong --base
function listBaseIds(dir) {
  return fs.readdirSync(dir).filter((f) => f.endsWith('.png') && !f.endsWith('.tmp.png')).map((f) => f.slice(0, -4)).sort();
}

function expandIds(tokens, baseDir) {
  if (!tokens.length || (tokens.length === 1 && tokens[0] === 'all')) return listBaseIds(baseDir);
  const out = [];
  for (const t of tokens) {
    if (t.endsWith('.json')) {
      const data = JSON.parse(fs.readFileSync(t, 'utf8'));
      for (const x of data) out.push(String(x && typeof x === 'object' ? x.id : x));
      continue;
    }
    if (t.includes('_h')) { out.push(t); continue; }
    const pid = t.startsWith('pano_') ? t : 'pano_' + String(t).padStart(3, '0');
    for (let i = 0; i < 8; i++) out.push(`${pid}_h${String(i * 45).padStart(3, '0')}`);
  }
  return [...new Set(out)];
}

async function main() {
  const a = parseArgs();
  if (!a.base || !a.after || !a.out) {
    console.error('usage: node tools/qa/ab_select.mjs --base DIR --after DIR --out ids.json [--threshold 0.02] [--cap 600] '
      + '[--controls 150] [--control-max 0.002] [--seed 7] [--mask DIR] [--strata strata.json] [--stratify district] '
      + '[--exclude ids.json] [all | <id …> | ids.json]');
    process.exitCode = 2;
    return;
  }
  const baseDir = path.resolve(a.base), afterDir = path.resolve(a.after);
  const maskDir = a.mask ? path.resolve(a.mask) : null;
  const outFile = path.resolve(a.out);
  const threshold = num(a.threshold, 0.02);

  let ids = expandIds(a._.length ? a._ : ['all'], baseDir);
  if (a.exclude) {
    const ex = new Set(JSON.parse(fs.readFileSync(path.resolve(a.exclude), 'utf8')).map((x) => String(x && typeof x === 'object' ? x.id : x)));
    ids = ids.filter((id) => !ex.has(id));
  }
  ids = [...new Set(ids)].sort();

  let strataMap = {};
  if (a.strata) strataMap = JSON.parse(fs.readFileSync(path.resolve(a.strata), 'utf8'));

  const { rows, err } = await runDiff(baseDir, afterDir, maskDir, ids);
  if (err) console.error(`python: ${String(err).slice(0, 300)}`);
  const scannedRows = [];
  let missing = 0;
  for (const id of ids) {
    const r = rows.get(id);
    if (!r || r.missing || !Number.isFinite(+r.diff)) { missing++; continue; }
    const row = { id, diff: +r.diff };
    if (strataMap[id] && typeof strataMap[id] === 'object') row.strata = strataMap[id];
    scannedRows.push(row);
  }
  const sel = selectViews(scannedRows, {
    threshold, cap: a.cap, controls: a.controls, controlMax: a['control-max'], seed: a.seed, stratify: a.stratify,
  });
  const out = [...sel.affected, ...sel.control];
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
  console.log(JSON.stringify({
    ok: missing === 0,
    scanned: scannedRows.length,
    missing,
    affected: sel.affected.length,
    affectedTotal: sel.affectedTotal,
    controls: sel.control.length,
    controlsShort: sel.controlsShort,
    threshold,
    out: outFile,
  }));
}

if (isMain(import.meta.url)) await main();
