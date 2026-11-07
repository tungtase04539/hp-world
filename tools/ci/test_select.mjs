#!/usr/bin/env node
// tools/ci/test_select.mjs — chọn các test bị ảnh hưởng bởi một thay đổi (thay cho chạy FULL suite trong mỗi job).
// Chủ dự án duyệt 07/11/2026: job chỉ chạy test bị ảnh hưởng; FULL suite chạy 1 lần mỗi lần gộp vào noibo.
//
// Chạy ở gốc repo (cwd), Node 24 thuần, không cần npm, Windows + Linux:
//   node tools/ci/test_select.mjs --base <ref|sha> [--merge-base] --list|--json|--run
//   node tools/ci/test_select.mjs --files js/a.js,content/x.json --json      (hoặc --files-from <tệp, mỗi dòng 1 đường dẫn>)
//   node tools/ci/test_select.mjs --base-dir <cây base nguyên vẹn> --run       (snapshot 1 commit, không lịch sử)
//   node tools/ci/test_select.mjs --run                                         (không base: git status so với HEAD)
// Tuỳ chọn: --full (ép chạy hết) · --serial <json> · --concurrency <n> · --test-timeout <ms> · --root <thư mục> · --no-cache
//
// Quy tắc chọn: test được chọn nếu (a) chính nó đổi, (b) bao đóng phụ thuộc của nó chứa tệp đổi, (c) tên gốc
// (stem) của tệp không-phải-test bị đổi nằm trong tên tệp test (js/npc4.js → tests/*npc4*).
// Cạnh phụ thuộc: import/export-from tĩnh, import('…') (cả template `…${x}…` → khớp mẫu), require('…'), Worker,
// new URL('…', import.meta.url), và chuỗi trỏ tới tệp có thật (tương đối tệp, rồi tương đối gốc repo; ghép
// 'a/'+x+'.json' và path.join(root,'a','b.json')). Đọc tệp (readFileSync/fetch…) là cạnh "read" — dừng ở đích,
// không lan qua import của đích; tệp có spawn/fork/Worker/import(biến) thì chuỗi trỏ tới mã là cạnh "run" (lan tiếp).
// Nhóm root + tests/net chạy với --import ./tests/net/register.mjs: ở chế độ đó js/world.js, js/device.js được thay
// bằng tests/net/stubs/* (giống tests/net/loader.mjs), nên đổi phần sau world.js không kéo theo các test này.
// Chạy FULL khi: package*.json (gốc/server), tests/net/register.mjs|loader.mjs, .node-version/.nvmrc, chính tệp này,
// helper/fixture dưới tests/ hoặc server/test/ được > 40 test dùng, hoặc > 50 % số test bị chọn, hoặc không xác định
// được thay đổi (base không tồn tại…).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';

const P = path.posix;
const TEST_RE = /\.test\.(?:mjs|cjs|js)$/;
const CODE_RE = /\.(?:mjs|cjs|js)$/;
const NO_PARSE_RE = /^(?:audit|assets)\/|(?:^|\/)node_modules\//;
const WALK_SKIP = new Set(['.git', 'node_modules']);
export const TEST_ROOTS = ['tests/', 'server/test/'];
export const STUBS = { 'js/world.js': 'tests/net/stubs/world.js', 'js/device.js': 'tests/net/stubs/device.js' };
const STUB_OF = Object.fromEntries(Object.entries(STUBS).map(([a, b]) => [b, a]));
const GLOBAL_RULES = [
  [/^(?:server\/)?package(?:-lock)?\.json$/, 'package.json/package-lock.json đổi'],
  [/^(?:server\/)?\.(?:node-version|nvmrc)$/, 'phiên bản Node (.node-version/.nvmrc) đổi'],
  [/^tests\/net\/(?:register|loader)\.mjs$/, 'bộ nạp tests/net (register.mjs/loader.mjs) đổi'],
  [/^tools\/ci\/test_select\.mjs$/, 'chính bộ chọn test đổi'],
];
const HELPER_RE = /^(?:tests|server\/test)\/(?:[^/]+\/)*(?:helpers|fixtures)\//;
export const HELPER_LIMIT = 40;
export const FULL_SHARE = 0.5;
const STEM_MIN = 3;
const STEM_STOP = new Set(['index', 'readme', 'license', 'knowledge', 'claude', 'agents', 'gate', 'package', 'package-lock', 'notes', 'todo', 'test', 'tests']);
// wave7*/mapdata_repro: primer chạy cả trong lệnh root (có register) lẫn lệnh pages/mapdata (thường).
const PLAIN_TOO_RE = /^tests\/(?:wave7[^/]*\.test\.mjs|mapdata_repro\.test\.mjs)$/;
const KW_BEFORE_EXPR = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await', 'export', 'default', 'extends', 'import']);
const EXEC_RE = /\b(?:spawn|spawnSync|execFile|execFileSync|execSync|fork)\s*\(|\bnew\s+(?:Shared)?Worker\s*\(|\bimport\s*\(\s*(?![\s'"`)])/;
const SCANDIR_RE = /\b(?:readdirSync|readdir|opendirSync|opendir|globSync|glob)\s*\(/;
const MAX_GLOB = 400;
const MAX_DIR = 400;

export const isTest = (p) => TEST_RE.test(p) && TEST_ROOTS.some((r) => p.startsWith(r));
const inTestTree = (p) => TEST_ROOTS.some((r) => p.startsWith(r));
const norm = (p) => String(p).trim().replace(/\\/g, '/').replace(/^(?:\.\/)+/, '');

// ---------------------------------------------------------------- lexer: string literal + template (bỏ comment/regex)
const isIdent = (c) => (c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c === 95 || c === 36 || c > 127;

/** Trả về [{s,e,v,h}] — v là giá trị chuỗi; với template, mỗi `${…}` thành '\0' (h=true). */
export function scanLiterals(src) {
  const out = [];
  const n = src.length;
  const tpl = (i) => {
    let j = i + 1, v = '', seg = j, h = false;
    while (j < n) {
      const ch = src.charCodeAt(j);
      if (ch === 92) { v += src.slice(seg, j) + (src[j + 1] ?? ''); j += 2; seg = j; continue; }
      if (ch === 96) break;
      if (ch === 36 && src.charCodeAt(j + 1) === 123) { v += src.slice(seg, j) + '\0'; h = true; j = scan(j + 2, true) + 1; seg = j; continue; }
      j++;
    }
    v += src.slice(seg, Math.min(j, n));
    out.push({ s: i, e: j + 1, v, h });
    return j + 1;
  };
  const scan = (i, inExpr) => {
    let prevW = false, depth = 0;
    while (i < n) {
      const c = src.charCodeAt(i);
      if (c === 32 || c === 10 || c === 13 || c === 9) { i++; continue; }
      if (c === 47) { // '/'
        const d = src.charCodeAt(i + 1);
        if (d === 47) { const j = src.indexOf('\n', i + 2); i = j < 0 ? n : j; continue; }
        if (d === 42) { const j = src.indexOf('*/', i + 2); i = j < 0 ? n : j + 2; continue; }
        if (prevW) { i++; prevW = false; continue; }
        let j = i + 1, cls = false; // regex literal
        while (j < n) {
          const ch = src.charCodeAt(j);
          if (ch === 92) { j += 2; continue; }
          if (ch === 10) break;
          if (cls) { if (ch === 93) cls = false; } else if (ch === 91) cls = true; else if (ch === 47) break;
          j++;
        }
        i = j + 1;
        while (i < n && isIdent(src.charCodeAt(i))) i++;
        prevW = true; continue;
      }
      if (c === 34 || c === 39) {
        let j = i + 1, v = '', seg = j;
        while (j < n) {
          const ch = src.charCodeAt(j);
          if (ch === 92) { v += src.slice(seg, j) + (src[j + 1] ?? ''); j += 2; seg = j; continue; }
          if (ch === c || ch === 10) break;
          j++;
        }
        v += src.slice(seg, Math.min(j, n));
        out.push({ s: i, e: j + 1, v, h: false });
        i = j + 1; prevW = true; continue;
      }
      if (c === 96) { i = tpl(i); prevW = true; continue; }
      if (isIdent(c)) {
        let j = i + 1;
        while (j < n && isIdent(src.charCodeAt(j))) j++;
        prevW = !KW_BEFORE_EXPR.has(src.slice(i, j));
        i = j; continue;
      }
      if (c === 123) { depth++; prevW = false; i++; continue; }
      if (c === 125) { if (inExpr && depth === 0) return i; depth--; prevW = false; i++; continue; }
      if (c === 41 || c === 93) { prevW = true; i++; continue; }
      prevW = false; i++;
    }
    return i;
  };
  let start = 0;
  if (src.startsWith('#!')) { const j = src.indexOf('\n'); start = j < 0 ? n : j; }
  scan(start, false);
  return out;
}

// ---------------------------------------------------------------- liệt kê tệp
function git(root, args, enc = 'utf8') {
  const r = spawnSync('git', ['-c', 'core.quotepath=false', ...args], { cwd: root, encoding: enc, maxBuffer: 1 << 29, windowsHide: true });
  if (r.error || r.status !== 0) return null;
  return r.stdout;
}
const samePath = (a, b) => {
  const f = (p) => path.resolve(p).replace(/\\/g, '/').replace(/\/+$/, '');
  return process.platform === 'win32' ? f(a).toLowerCase() === f(b).toLowerCase() : f(a) === f(b);
};
export function isGitTop(root) {
  const o = git(root, ['rev-parse', '--show-toplevel']);
  return !!o && samePath(o.trim(), root);
}
function walk(root, withStat = false) {
  const out = withStat ? new Map() : [];
  const rec = (abs, rel) => {
    let ents;
    try { ents = fs.readdirSync(abs, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (WALK_SKIP.has(e.name)) continue;
      const r = rel ? rel + '/' + e.name : e.name;
      const a = path.join(abs, e.name);
      if (e.isDirectory()) rec(a, r);
      else if (e.isFile() || e.isSymbolicLink()) {
        if (!withStat) out.push(r);
        else { try { const st = fs.statSync(a); if (st.isFile()) out.set(r, st); } catch { /* bỏ */ } }
      }
    }
  };
  rec(root, '');
  return out;
}
export function listFiles(root, gitTop = isGitTop(root)) {
  if (gitTop) {
    const o = git(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']);
    if (o != null) return [...new Set(o.split('\0').filter(Boolean))];
  }
  return walk(root);
}
function statusPaths(root) {
  const o = git(root, ['status', '--porcelain=v1', '-z', '--untracked-files=all']);
  if (o == null) return null;
  const parts = o.split('\0');
  const res = [];
  for (let i = 0; i < parts.length; i++) {
    const ent = parts[i];
    if (!ent) continue;
    const xy = ent.slice(0, 2);
    res.push(ent.slice(3));
    if (/[RC]/.test(xy)) { const orig = parts[++i]; if (orig) res.push(orig); }
  }
  return res;
}

// ---------------------------------------------------------------- đồ thị
const lowerBound = (arr, x) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < x) lo = m + 1; else hi = m; } return lo; };
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const resolveFrom = (dir, spec) => {
  const r = spec.startsWith('/') ? P.normalize(spec.slice(1)) : P.normalize(P.join(dir || '.', spec));
  if (r === '..' || r.startsWith('../') || r === '/' ) return null;
  return r === '.' ? '' : r.replace(/\/+$/, '');
};

class Ctx {
  constructor(files) {
    this.sorted = [...files].sort();
    this.fileSet = new Set(this.sorted);
    this.dirFiles = new Map();
    this.byBase = new Map();
    for (const f of this.sorted) {
      const slash = f.lastIndexOf('/');
      let d = slash < 0 ? '' : f.slice(0, slash);
      let a = this.dirFiles.get(d); if (!a) this.dirFiles.set(d, a = []); a.push(f);
      while (d) { const s = d.lastIndexOf('/'); d = s < 0 ? '' : d.slice(0, s); if (!this.dirFiles.has(d)) this.dirFiles.set(d, []); }
      if (!NO_PARSE_RE.test(f)) { const b = f.slice(slash + 1); let l = this.byBase.get(b); if (!l) this.byBase.set(b, l = []); l.push(f); }
    }
  }
  glob(pat) { // pat: đường dẫn chuẩn hoá, '\0' = một đoạn bất kỳ (không chứa '/')
    const k = pat.indexOf('\0');
    const cut = pat.lastIndexOf('/', k);
    if (cut <= 0) return null; // không có thư mục cố định → quá mơ hồ
    const dir = pat.slice(0, cut + 1);
    const tail = pat.slice(pat.lastIndexOf('\0') + 1);
    const hasExt = /\.[A-Za-z0-9]{1,6}$/.test(tail);
    const re = new RegExp('^' + pat.split('\0').map(escRe).join('[^/]*') + '$');
    const res = [];
    for (let i = lowerBound(this.sorted, dir); i < this.sorted.length && this.sorted[i].startsWith(dir); i++) {
      if (re.test(this.sorted[i])) { res.push(this.sorted[i]); if (res.length > MAX_GLOB) return null; }
    }
    if (!hasExt && res.length > 40) return null;
    return res;
  }
}

const IMPORT_PRE_RE = /(?:\bfrom|\bimport|\bimport\s*\(|\brequire\s*\(|\b(?:Shared)?Worker\s*\()\s*$/;
const NEWURL_PRE_RE = /\bnew\s+URL\s*\(\s*$/;
const RUNURL_PRE_RE = /(?:\bimport|\bWorker)\s*\(\s*new\s+URL\s*\(\s*$/;
const CAT_HOLE_GAP_RE = /^\s*\+\s*[\w$.]+(?:\[[^\]\n]{0,40}\]|\([^()\n]{0,40}\))*(?:\.[\w$]+)*\s*\+\s*$/;
const JOIN_PRE_RE = /\b(?:join|resolve)\s*\(\s*(?:[\w$.]+(?:\([^()\n]{0,40}\))?\s*,\s*)*$/;
const PATHLIKE_RE = /\.[A-Za-z0-9]{1,6}(?:[?#]|$)/;
const DYN_PRE_RE = /\b(?:import|Worker)\s*\([^;]{0,160}$/; // chuỗi nằm trong import(…)/Worker(…) → nạp mã thật

const isWs = (c) => c === 32 || c === 10 || c === 13 || c === 9 || c === 11 || c === 12 || c === 0xa0 || c === 0xfeff;
function prevChar(src, s) { let i = s - 1; while (i >= 0 && isWs(src.charCodeAt(i))) i--; return i < 0 ? '' : src[i]; }
function nextChar(src, e) { let i = e; while (i < src.length && isWs(src.charCodeAt(i))) i++; return i < src.length ? src[i] : ''; }
const pathish = (v) => v.length >= 2 && v.length <= 300 && (v.includes('/') || PATHLIKE_RE.test(v));

function resolveImport(ctx, dir, spec) {
  if (spec === 'three') return ['lib/three.module.js'];
  if (spec.startsWith('three/addons/')) spec = '/lib/jsm/' + spec.slice(13);
  else if (!(spec.startsWith('.') || spec.startsWith('/'))) return spec.includes('\0') ? null : []; // node:, gói npm → bỏ (package*.json là trigger toàn cục)
  const r = resolveFrom(dir, spec);
  if (r == null) return [];
  if (r.includes('\0')) { const gl = ctx.glob(/\.(?:m|c)?js$/.test(r) ? r : r + '.js'); return gl && gl.length ? gl : null; }
  for (const c of [r, r + '.js', r + '.mjs', r + '.cjs', r + '/index.js', r + '/index.mjs']) if (ctx.fileSet.has(c)) return [c];
  return null;
}

function resolvePathish(ctx, dir, v, o) {
  if (v.length < 2 || v.length > 300 || /[\n\r\t<>|"*]/.test(v) || /^[A-Za-z][A-Za-z0-9+.-]*:/.test(v)) return null;
  const q = v.search(/[?#]/);
  if (q >= 0) v = v.slice(0, q);
  if (!v || (!v.includes('/') && !PATHLIKE_RE.test(v))) return null;
  const holes = v.includes('\0');
  const cands = [];
  if (v.startsWith('/')) cands.push(resolveFrom('', v));
  else { cands.push(resolveFrom(dir, v)); if (!o.fileOnly) cands.push(resolveFrom('', v)); }
  for (const c of cands) {
    if (c == null || c === '') continue;
    if (holes) { const g = ctx.glob(c); if (g && g.length) return g; continue; }
    if (ctx.fileSet.has(c)) return [c];
    // Thư mục bị quét (readdir…) → mọi tệp trực tiếp trong đó. Với tệp ngoài tests/: chỉ thư mục con của chính nó
    // (server/src/db → migrations/); công cụ quét cả cây (ci_brand_grep → js/) thường chỉ ở chế độ CLI, test chỉ gọi hàm.
    if (o.scansDirs && v.includes('/') && ctx.dirFiles.has(c) && (o.inTests || (o.dir && (c === o.dir || c.startsWith(o.dir + '/'))))) {
      const l = ctx.dirFiles.get(c);
      if (l.length && l.length <= MAX_DIR) return l;
    }
  }
  if (!holes && !v.includes('/') && o.inTests) { // 'npc4.js' trong mảng tên tệp của test → khớp theo tên tệp (≤ 3 nơi)
    const l = ctx.byBase.get(v);
    if (l && l.length <= 3) return l;
  }
  return null;
}

/** Phần chỉ phụ thuộc nội dung tệp (cache được):
 *  i: [[spec, q]] import/require/Worker · u: [[v, meta, run]] new URL · c: [[chuỗi ghép, [thành phần], dyn]] · s: [[chuỗi đơn, dyn]]
 *  x: tệp có spawn/fork/Worker/import(biến) · d: tệp có quét thư mục (readdir…) */
export function extract(src) {
  const lits = scanLiterals(src);
  const ex = { i: [], u: [], c: [], s: [], x: EXEC_RE.test(src) ? 1 : 0, d: SCANDIR_RE.test(src) ? 1 : 0 };
  const used = new Uint8Array(lits.length);
  // 1) import tĩnh/động, require, Worker, new URL
  for (let i = 0; i < lits.length; i++) {
    const L = lits[i];
    const pc = prevChar(src, L.s);
    if (pc !== '(' && pc !== 'm' && pc !== 't') continue;
    const pre = src.slice(Math.max(0, L.s - 64), L.s);
    if (IMPORT_PRE_RE.test(pre)) {
      used[i] = 1;
      const k = L.v.search(/[?#]/);
      ex.i.push([k >= 0 ? L.v.slice(0, k) : L.v, k >= 0 ? 1 : 0]);
    } else if (NEWURL_PRE_RE.test(pre)) {
      used[i] = 1;
      if (pathish(L.v)) ex.u.push([L.v, /^\s*,\s*import\.meta\.url\b/.test(src.slice(L.e, L.e + 40)) ? 1 : 0, RUNURL_PRE_RE.test(src.slice(Math.max(0, L.s - 96), L.s)) ? 1 : 0]);
    }
  }
  // 2) chuỗi ghép: 'a/' + x + '.json', `a/${x}.json` (đã là '\0'), path.join(root, 'a', 'b.json'), 'dir/' + name
  for (let i = 0; i < lits.length;) {
    let j = i, v = lits[i].v;
    const pc = prevChar(src, lits[i].s);
    const isJoin = (pc === ',' || pc === '(') && JOIN_PRE_RE.test(src.slice(Math.max(0, lits[i].s - 80), lits[i].s));
    while (j + 1 < lits.length) {
      const nc = nextChar(src, lits[j].e);
      if (nc !== '+' && !(isJoin && nc === ',')) break;
      const gap = src.slice(lits[j].e, lits[j + 1].s);
      if (gap.length > 120) break;
      if (/^\s*\+\s*$/.test(gap)) v += lits[j + 1].v;
      else if (CAT_HOLE_GAP_RE.test(gap)) v += '\0' + lits[j + 1].v;
      else if (isJoin && /^\s*,\s*$/.test(gap)) v += '/' + lits[j + 1].v;
      else if (isJoin && /^\s*,\s*[\w$.]+\s*,\s*$/.test(gap)) v += '/\0/' + lits[j + 1].v;
      else break;
      j++;
    }
    const nc = nextChar(src, lits[j].e);
    if (nc === '+' || (isJoin && nc === ',')) {
      const post = src.slice(lits[j].e, lits[j].e + 40);
      if (/^\s*\+\s*[\w$(]/.test(post)) v += '\0';
      else if (isJoin && /^\s*,\s*[\w$]/.test(post)) v += '/\0';
    }
    if ((j > i || v !== lits[i].v) && !used[i] && pathish(v)) {
      const mem = [];
      for (let k = i; k <= j; k++) if (!used[k]) { used[k] = 1; if (lits[k].v.length >= 3 && pathish(lits[k].v)) mem.push(lits[k].v); }
      ex.c.push([v, mem, DYN_PRE_RE.test(src.slice(Math.max(0, lits[i].s - 160), lits[i].s)) ? 1 : 0]);
    }
    i = j + 1;
  }
  // 3) chuỗi đơn có dạng đường dẫn
  const ss = new Map();
  for (let i = 0; i < lits.length; i++) {
    if (used[i] || lits[i].v.length < 3 || !pathish(lits[i].v)) continue;
    const dyn = DYN_PRE_RE.test(src.slice(Math.max(0, lits[i].s - 160), lits[i].s)) ? 1 : 0;
    ss.set(lits[i].v, (ss.get(lits[i].v) || 0) | dyn);
  }
  ex.s = [...ss];
  // 4) mã nhúng trong chuỗi (node -e / --input-type=module / vm): import('./js/x.js') bên trong một template
  const emb = new Set();
  for (const L of lits) {
    if (L.v.length < 12 || !/\b(?:import|require)\b/.test(L.v)) continue;
    for (const m of L.v.matchAll(EMBED_RE)) emb.add(m[2].replace(/[?#].*$/, ''));
  }
  ex.e = [...emb];
  return ex;
}
const EMBED_RE = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*)(['"`])([^'"`\n\0]+)\1/g;

/** Phân giải phần trích của tệp f trên cây tệp hiện tại → [{t, k:'import'|'read'|'run', q}] */
export function resolveFile(ctx, f, ex) {
  const slash = f.lastIndexOf('/');
  const dir = slash < 0 ? '' : f.slice(0, slash);
  const o = { scansDirs: !!ex.d, inTests: inTestTree(f), fileOnly: false, dir };
  let exec = !!ex.x;
  const edges = [], strT = [], seen = new Set();
  const add = (t, k, q = false) => { if (t === f) return; const key = t + '\n' + k + (q ? '?' : ''); if (!seen.has(key)) { seen.add(key); edges.push({ t, k, q }); } };
  const str = (t, dyn) => { if (dyn && CODE_RE.test(t)) add(t, 'import'); else strT.push(t); };
  for (const [spec, q] of ex.i) {
    if (!spec) continue;
    const r = resolveImport(ctx, dir, spec);
    if (r === null) { if (spec.includes('\0')) exec = true; continue; } // import(`…${x}`) không khớp được → coi như chạy mã động
    for (const t of r) add(t, 'import', !!q);
  }
  for (const [v, meta, run] of ex.u) {
    const r = resolvePathish(ctx, dir, v, meta ? { ...o, fileOnly: true } : o);
    if (r) for (const t of r) { if (run && CODE_RE.test(t)) add(t, 'import'); else strT.push(t); }
  }
  for (const [v, mem, dyn] of ex.c) {
    const r = resolvePathish(ctx, dir, v, o);
    if (r) { for (const t of r) str(t, dyn); continue; }
    for (const m of mem) { const rm = resolvePathish(ctx, dir, m, o); if (rm) for (const t of rm) str(t, dyn); }
  }
  for (const [v, dyn] of ex.s) { const r = resolvePathish(ctx, dir, v, o); if (r) for (const t of r) str(t, dyn); }
  // Tệp có spawn/fork/Worker/import(biến): chuỗi trỏ tới mã chạy được bằng node (tools/, server/, tests/…) là cạnh
  // "run". Module trình duyệt js/, lib/ không bị spawn → chỉ là đọc nội dung (trừ khi chuỗi nằm trong import(…)).
  for (const t of strT) add(t, exec && CODE_RE.test(t) && !/^(?:js|lib)\//.test(t) ? 'run' : 'read');
  // mã nhúng chạy trong tiến trình node khác (cwd thường là gốc repo) → cạnh "run"
  for (const spec of ex.e || []) {
    const r = resolveImport(ctx, dir, spec);
    for (const t of (r && r.length ? r : resolveImport(ctx, '', spec) || [])) add(t, 'run');
  }
  return edges;
}

let SELF_TAG = null;
const selfTag = () => SELF_TAG ??= (() => { try { return crypto.createHash('sha1').update(fs.readFileSync(new URL(import.meta.url))).digest('hex').slice(0, 12); } catch { return 'x'; } })();
const cacheFile = (root) => path.join(os.tmpdir(), 'hp_test_select', crypto.createHash('sha1').update(path.resolve(root).replace(/\\/g, '/').toLowerCase()).digest('hex').slice(0, 16) + '.json');

/** Dựng đồ thị. opts: files (danh sách tệp), extra (tệp đổi/xoá vẫn coi là có), cache:false, gitTop. */
export async function buildGraph(root, opts = {}) {
  const t0 = performance.now();
  root = path.resolve(root);
  const gitTop = opts.gitTop ?? isGitTop(root);
  const files = opts.files ?? listFiles(root, gitTop);
  const ctx = new Ctx(opts.extra ? [...new Set([...files, ...opts.extra])] : files);
  const code = ctx.sorted.filter((f) => CODE_RE.test(f) && !NO_PARSE_RE.test(f));
  const useCache = opts.cache !== false;
  const tag = selfTag();
  let cache = null;
  if (useCache) try { const j = JSON.parse(fs.readFileSync(cacheFile(root), 'utf8')); if (j.tag === tag) cache = j.m; } catch { /* chưa có cache */ }
  const fresh = {}, exs = new Map(), todo = [];
  for (const f of code) {
    let st;
    try { st = fs.statSync(path.join(root, f)); } catch { continue; }
    const c = cache && cache[f];
    if (c && c[0] === st.size && c[1] === st.mtimeMs) { exs.set(f, c[2]); fresh[f] = c; } else todo.push([f, st]);
  }
  // Đọc song song: trên Windows mỗi lần mở tệp tốn ~1 ms (quét virus), đọc tuần tự 3 400 tệp mất ~4 s.
  let k = 0;
  const worker = async () => {
    while (k < todo.length) {
      const [f, st] = todo[k++];
      let src;
      try { src = await fs.promises.readFile(path.join(root, f), 'utf8'); } catch { continue; }
      const ex = extract(src);
      exs.set(f, ex);
      fresh[f] = [st.size, st.mtimeMs, ex];
    }
  };
  await Promise.all(Array.from({ length: 32 }, worker));
  const edges = new Map();
  for (const [f, ex] of exs) { const e = resolveFile(ctx, f, ex); if (e.length) edges.set(f, e); }
  const rev = new Map(); // đích → [{s,k,q}]
  for (const [s, list] of edges) for (const e of list) { let a = rev.get(e.t); if (!a) rev.set(e.t, a = []); a.push({ s, k: e.k, q: e.q }); }
  const tests = ctx.sorted.filter((p) => isTest(p) && fs.existsSync(path.join(root, p)));
  if (useCache && todo.length) {
    try { const cf = cacheFile(root); fs.mkdirSync(path.dirname(cf), { recursive: true }); const tmp = cf + '.' + process.pid; fs.writeFileSync(tmp, JSON.stringify({ tag, root, m: fresh })); fs.renameSync(tmp, cf); } catch { /* cache chỉ để nhanh */ }
  }
  return { root, ctx, edges, rev, tests, gitTop, parsed: exs.size, reparsed: todo.length, ms: Math.round(performance.now() - t0) };
}

export const modesOf = (t) => {
  if (/^tests\/[^/]+$/.test(t)) return PLAIN_TOO_RE.test(t) ? ['R', 'P'] : ['R'];
  if (t.startsWith('tests/net/')) return ['R'];
  return ['P'];
};

/** BFS ngược trên trạng thái (tệp, chế độ P|R). R = tiến trình chạy với register.mjs (world/device → stub). */
export function reach(g, sources) {
  const changed = new Set(sources);
  const via = new Map();
  const q = [];
  for (const c of changed) for (const m of ['P', 'R']) { const k = m + c; if (!via.has(k)) { via.set(k, null); q.push(k); } }
  const visit = (key, from) => { if (!via.has(key)) { via.set(key, from); q.push(key); } };
  for (let qi = 0; qi < q.length; qi++) {
    const key = q[qi];
    const m = key[0], n = key.slice(1);
    const lists = [[n, g.rev.get(n)]];
    if (m === 'R' && STUB_OF[n]) lists.push([STUB_OF[n], g.rev.get(STUB_OF[n])]); // import js/world.js nạp stub
    for (const [orig, list] of lists) {
      if (!list) continue;
      for (const e of list) {
        if (e.k === 'import') {
          if (m === 'R') {
            const stubbed = STUBS[orig] && !e.q;
            if (orig === n && stubbed && !(changed.has(n) && isTest(e.s))) continue; // chế độ R: import này nạp stub (test import trực tiếp tệp đổi vẫn chọn)
            if (orig !== n && !stubbed) continue;
          } else if (orig !== n) continue;
          visit(m + e.s, key);
        } else if (orig !== n) continue;
        else if (e.k === 'read') { if (changed.has(n)) { visit('P' + e.s, key); visit('R' + e.s, key); } }
        else if (e.k === 'run') { if (m === 'P') { visit('P' + e.s, key); visit('R' + e.s, key); } }
      }
    }
  }
  return via;
}

function chainOf(via, key) {
  const out = [];
  for (let k = key, guard = 0; k != null && guard < 64; k = via.get(k), guard++) out.push(k.slice(1));
  return out;
}
const ARROW = { import: ' -> ', run: ' ~> ', read: ' => ' }; // -> import · ~> chạy (spawn/Worker/import động) · => đọc nội dung
function fmtChain(g, c) {
  const hop = (a, b) => { const e = (g.edges.get(a) || []).find((x) => x.t === b || x.t === STUB_OF[b]); return e ? ARROW[e.k] : ' -> '; };
  const idx = c.length <= 6 ? c.map((_, i) => i) : [0, 1, 2, -1, c.length - 2, c.length - 1];
  let out = '';
  for (let j = 0; j < idx.length; j++) {
    const i = idx[j];
    if (i < 0) { out += ' … '; continue; }
    if (j && idx[j - 1] >= 0) out += hop(c[idx[j - 1]], c[i]);
    out += c[i];
  }
  return out;
}

export function stemOf(p) {
  const b = p.slice(p.lastIndexOf('/') + 1).toLowerCase();
  const d = b.indexOf('.');
  return d > 0 ? b.slice(0, d) : b;
}
export function stemHits(stem, testPath) {
  if (stem.length < STEM_MIN || STEM_STOP.has(stem)) return false;
  const name = testPath.slice(testPath.lastIndexOf('/') + 1).toLowerCase().replace(TEST_RE, '');
  for (let i = name.indexOf(stem); i >= 0; i = name.indexOf(stem, i + 1)) {
    const c = i ? name.charCodeAt(i - 1) : 0;
    if (!(c >= 97 && c <= 122)) return true; // biên trái: đầu tên hoặc ký tự không phải chữ thường
  }
  return false;
}

function testsReached(g, via) {
  const out = [];
  for (const t of g.tests) for (const m of modesOf(t)) if (via.has(m + t)) { out.push([t, m]); break; }
  return out;
}

/** Lõi chọn test. changed: đường dẫn tương đối gốc repo. */
export function selectTests(g, changed, opts = {}) {
  changed = [...new Set(changed.map(norm).filter(Boolean))];
  const total = g.tests.length;
  const result = { changed, total, selected: [], full: false, selectedBeforeFull: 0, warnings: [] };
  let full = opts.full || false;
  if (!full) for (const c of changed) { for (const [re, why] of GLOBAL_RULES) if (re.test(c)) { full = `${why}: ${c}`; break; } if (full) break; }
  if (!full) for (const c of changed) {
    if (!HELPER_RE.test(c) || isTest(c)) continue;
    const n = testsReached(g, reach(g, [c])).length;
    if (n > HELPER_LIMIT) { full = `${c} được ${n} test dùng (> ${HELPER_LIMIT})`; break; }
  }
  const sel = new Map();
  const via = reach(g, changed);
  const changedSet = new Set(changed);
  for (const t of g.tests) {
    if (changedSet.has(t)) { sel.set(t, 'changed'); continue; }
    for (const m of modesOf(t)) {
      const k = m + t;
      if (via.has(k)) { sel.set(t, 'dep: ' + fmtChain(g, chainOf(via, k)) + (m === 'R' ? ' [register]' : '')); break; }
    }
  }
  for (const c of changed) {
    if (isTest(c)) continue;
    const stem = stemOf(c);
    if (stem.length < STEM_MIN || STEM_STOP.has(stem)) continue;
    for (const t of g.tests) if (!sel.has(t) && stemHits(stem, t)) sel.set(t, `name: '${stem}' (${c})`);
  }
  result.selectedBeforeFull = sel.size;
  if (!full && total && sel.size > total * FULL_SHARE) full = `${sel.size}/${total} test bị chọn (> ${Math.round(FULL_SHARE * 100)} %)`;
  if (full) { result.full = full; result.selected = g.tests.map((file) => ({ file, reason: 'full' })); }
  else result.selected = [...sel].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([file, reason]) => ({ file, reason }));
  return result;
}

// ---------------------------------------------------------------- xác định tệp đổi
function sameFile(a, b) {
  let sa, sb;
  try { sa = fs.statSync(a); } catch { sa = null; }
  try { sb = fs.statSync(b); } catch { sb = null; }
  if (!sa || !sb) return !sa && !sb;
  if (sa.size !== sb.size) return false;
  try { return fs.readFileSync(a).equals(fs.readFileSync(b)); } catch { return false; }
}
function lsStage(root) {
  const o = git(root, ['ls-files', '-s', '-z']);
  if (o == null) return null;
  const m = new Map();
  for (const ent of o.split('\0')) { if (!ent) continue; const tab = ent.indexOf('\t'); m.set(ent.slice(tab + 1), ent.slice(0, tab).split(' ')[1]); }
  return m;
}
export function changedFromBaseDir(root, baseDir) {
  if (isGitTop(root) && isGitTop(baseDir)) {
    const a = lsStage(root), b = lsStage(baseDir), da = statusPaths(root), db = statusPaths(baseDir);
    if (a && b && da && db) {
      const ch = new Set();
      for (const [p, sha] of a) if (b.get(p) !== sha) ch.add(p);
      for (const p of b.keys()) if (!a.has(p)) ch.add(p);
      for (const p of new Set([...da, ...db])) { ch.delete(p); if (!sameFile(path.join(root, p), path.join(baseDir, p))) ch.add(p); }
      return [...ch].sort();
    }
  }
  const A = walk(root, true), B = walk(baseDir, true), ch = [];
  for (const [p, sa] of A) {
    const sb = B.get(p);
    if (!sb || sa.size !== sb.size) { ch.push(p); continue; }
    if (sa.mtimeMs === sb.mtimeMs) continue; // giống rsync: cùng cỡ + cùng mtime → coi như không đổi
    if (!sameFile(path.join(root, p), path.join(baseDir, p))) ch.push(p);
  }
  for (const p of B.keys()) if (!A.has(p)) ch.push(p);
  return ch.sort();
}

export function detectChanged(root, opts) {
  if (opts.files) return { base: 'files', changed: opts.files };
  const gitTop = isGitTop(root);
  if (opts.base) {
    const ok = gitTop && git(root, ['rev-parse', '--verify', '--quiet', opts.base + '^{commit}']);
    if (ok) {
      let ref = ok.trim();
      if (opts.mergeBase) { const mb = git(root, ['merge-base', ref, 'HEAD']); if (mb) ref = mb.trim(); }
      const d = git(root, ['diff', '--name-only', '--no-renames', '-z', ref]);
      const st = statusPaths(root);
      if (d != null && st != null) return { base: ref, changed: [...new Set([...d.split('\0').filter(Boolean), ...st])].sort() };
    }
    if (!opts.baseDir) return { base: opts.base, changed: gitTop ? statusPaths(root) || [] : [], full: `không tìm thấy base '${opts.base}' trong repo` };
  }
  if (opts.baseDir) {
    if (!fs.existsSync(opts.baseDir)) return { base: 'dir:' + opts.baseDir, changed: [], full: `không có --base-dir ${opts.baseDir}` };
    return { base: 'dir:' + path.resolve(opts.baseDir), changed: changedFromBaseDir(root, opts.baseDir) };
  }
  if (gitTop) { const st = statusPaths(root); if (st) return { base: 'HEAD', changed: st.sort() }; }
  return { base: null, changed: [], full: 'không xác định được tệp đổi (không phải git, không --base/--base-dir/--files)' };
}

// ---------------------------------------------------------------- chạy test
const REPORTER = 'export default async function*(s){const c={pass:0,fail:0,skip:0,files:new Set()};for await(const e of s){if(e.type!=="test:pass"&&e.type!=="test:fail")continue;const d=e.data;if(d.details&&d.details.type==="suite")continue;if(d.skip||d.todo){c.skip++;continue}if(e.type==="test:pass")c.pass++;else{c.fail++;if(d.file)c.files.add(d.file)}}yield JSON.stringify({pass:c.pass,fail:c.fail,skip:c.skip,failedFiles:[...c.files]})+"\\n"}';
const REPORTER_URL = 'data:text/javascript;base64,' + Buffer.from(REPORTER).toString('base64');

export function globToRe(g) {
  return new RegExp('^' + norm(g).split(/(\*\*\/?|\*)/).map((s) => (s === '**' || s === '**/' ? '.*' : s === '*' ? '[^/]*' : escRe(s))).join('') + '$');
}
export function loadSerial(root, p) {
  const cands = p ? [p] : [path.join(root, 'ci-serial.json'), 'C:/Users/Admin/hp-world-work/ci/serial.json'];
  for (const c of cands) {
    if (!fs.existsSync(c)) { if (p) console.error(`TEST_SELECT_WARN không có tệp --serial ${c}`); continue; }
    try { const j = JSON.parse(fs.readFileSync(c, 'utf8')); return { path: c, res: (j.serialOnly || []).map(globToRe) }; }
    catch (e) { console.error(`TEST_SELECT_WARN đọc ${c} lỗi: ${e.message}`); }
  }
  return { path: null, res: [] };
}

export function planRuns(root, tests, opts = {}) {
  const serial = opts.serialRes || [];
  const conc = Math.max(1, opts.concurrency || Math.min(8, os.availableParallelism ? os.availableParallelism() : os.cpus().length));
  const reg = fs.existsSync(path.join(root, 'tests/net/register.mjs'));
  const G = [
    { name: 'root+net (register)', cwd: root, pre: reg ? ['--import', './tests/net/register.mjs'] : [], files: [] },
    { name: 'v2', cwd: root, pre: [], files: [] },
    { name: 'pages+wave7+mapdata', cwd: root, pre: [], files: [] },
    { name: 'other', cwd: root, pre: [], files: [] },
    { name: 'server', cwd: path.join(root, 'server'), pre: [], files: [], strip: 'server/' },
  ];
  for (const t of tests) {
    if (t.startsWith('server/test/')) G[4].files.push(t);
    else if (t.startsWith('tests/v2/')) G[1].files.push(t);
    else if (t.startsWith('tests/pages/')) G[2].files.push(t);
    else if (t.startsWith('tests/net/') || /^tests\/[^/]+$/.test(t)) { G[0].files.push(t); if (PLAIN_TOO_RE.test(t)) G[2].files.push(t); }
    else G[3].files.push(t);
  }
  const runs = [];
  for (const g of G) {
    if (!g.files.length) continue;
    const ser = g.files.filter((f) => serial.some((re) => re.test(f)));
    const par = g.files.filter((f) => !ser.includes(f));
    for (const [list, c] of [[par, conc], [ser, 1]]) {
      let chunk = [], len = 0;
      const flush = () => { if (chunk.length) runs.push({ group: g.name, cwd: g.cwd, pre: g.pre, concurrency: c, files: chunk }); chunk = []; len = 0; };
      for (const f of list) { const a = g.strip ? f.slice(g.strip.length) : f; if (len + a.length > 20000) flush(); chunk.push(a); len += a.length + 1; }
      flush();
    }
  }
  return runs;
}

export function runTests(root, tests, opts = {}) {
  const t0 = Date.now();
  const runs = planRuns(root, tests, opts);
  let pass = 0, fail = 0, skip = 0;
  const failed = new Set();
  for (const [i, r] of runs.entries()) {
    const dest = path.join(os.tmpdir(), `test_select_${process.pid}_${i}.json`);
    const args = [...r.pre, '--test', `--test-concurrency=${r.concurrency}`];
    if (opts.testTimeout) args.push(`--test-timeout=${opts.testTimeout}`);
    args.push('--test-reporter=spec', '--test-reporter-destination=stdout', `--test-reporter=${REPORTER_URL}`, `--test-reporter-destination=${dest}`, ...r.files);
    console.error(`TEST_SELECT_RUN [${r.group}] ${r.files.length} tệp, concurrency=${r.concurrency}`);
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT; // nếu chính ta chạy dưới node --test, node --test con phải là bộ chạy độc lập
    const p = spawnSync(process.execPath, args, { cwd: r.cwd, env, stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true });
    let rep = null;
    try { rep = JSON.parse(fs.readFileSync(dest, 'utf8').trim().split('\n').pop()); } catch { /* không có báo cáo */ }
    try { fs.rmSync(dest, { force: true }); } catch { /* bỏ */ }
    if (rep) { pass += rep.pass; fail += rep.fail; skip += rep.skip; for (const f of rep.failedFiles) failed.add(norm(path.relative(root, f.startsWith('file:') ? fileURLToPath(f) : f))); }
    if (p.status !== 0 && (!rep || rep.fail === 0)) { fail++; failed.add(`[${r.group}] node thoát ${p.status ?? p.signal ?? p.error?.message}`); }
  }
  const files = new Set(tests).size;
  for (const f of [...failed].sort()) console.log(`TEST_SELECT_FAILED ${f}`);
  console.log(`TEST_SELECT pass=${pass} fail=${fail} files=${files} ms=${Date.now() - t0}${skip ? ` skip=${skip}` : ''}`);
  return fail ? 1 : 0;
}

// ---------------------------------------------------------------- CLI
function parseArgs(argv) {
  const o = { out: 'list' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => { const v = argv[++i]; if (v == null) throw new Error(`thiếu giá trị cho ${a}`); return v; };
    if (a === '--base') o.base = val();
    else if (a === '--base-dir') o.baseDir = val();
    else if (a === '--files') o.files = [...(o.files || []), ...val().split(',').map(norm).filter(Boolean)];
    else if (a === '--files-from') o.files = [...(o.files || []), ...fs.readFileSync(val(), 'utf8').split(/\r?\n/).map(norm).filter(Boolean)];
    else if (a === '--merge-base') o.mergeBase = true;
    else if (a === '--list') o.out = 'list';
    else if (a === '--json') o.out = 'json';
    else if (a === '--run') o.out = 'run';
    else if (a === '--full') o.full = 'ép --full';
    else if (a === '--serial') o.serial = val();
    else if (a === '--concurrency') o.concurrency = Number(val());
    else if (a === '--test-timeout') o.testTimeout = Number(val());
    else if (a === '--root') o.root = val();
    else if (a === '--no-cache') o.noCache = true;
    else if (a === '-h' || a === '--help') o.help = true;
    else throw new Error(`tham số lạ: ${a}`);
  }
  return o;
}

export async function main(argv) {
  let o;
  try { o = parseArgs(argv); } catch (e) { console.error(`test_select: ${e.message}`); return 2; }
  if (o.help) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 12).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); return 0; }
  const root = path.resolve(o.root || process.cwd());
  const det = detectChanged(root, o);
  const g = await buildGraph(root, { extra: det.changed, cache: !o.noCache });
  const r = selectTests(g, det.changed, { full: o.full || det.full });
  const info = `TEST_SELECT_INFO base=${det.base} changed=${r.changed.length} selected=${r.full ? r.total : r.selected.length}/${r.total} full=${r.full ? JSON.stringify(r.full) : 'no'} graph_ms=${g.ms} parsed=${g.parsed} reparsed=${g.reparsed}`;
  console.error(info);
  if (o.out === 'json') {
    process.stdout.write(JSON.stringify({ base: det.base, changed: r.changed, selected: r.selected, full: r.full, total: r.total, selectedBeforeFull: r.selectedBeforeFull, graphMs: g.ms, parsed: g.parsed, reparsed: g.reparsed }, null, 1) + '\n');
    return 0;
  }
  if (o.out === 'list') { if (r.selected.length) process.stdout.write(r.selected.map((s) => s.file).join('\n') + '\n'); return 0; }
  if (r.full) console.error(`TEST_SELECT FULL: ${r.full}`);
  const serial = loadSerial(root, o.serial);
  if (serial.path) console.error(`TEST_SELECT_SERIAL ${serial.path} (${serial.res.length} mẫu)`);
  return runTests(root, r.selected.map((s) => s.file), { serialRes: serial.res, concurrency: o.concurrency, testTimeout: o.testTimeout });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error(e); process.exitCode = 2; });
