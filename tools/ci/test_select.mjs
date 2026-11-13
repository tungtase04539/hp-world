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
// new URL('…', import.meta.url), và chuỗi trỏ tới tệp có thật (tương đối thư mục tệp, mọi thư mục tổ tiên, gốc repo,
// và các "thư mục gốc" của chính tệp = phần tĩnh của chuỗi ghép kết thúc bằng lỗ: read=n=>…'content/v2/'+n …
// read('so16/rows.json'); ghép 'a/'+x+'.json', path.join(root,'a','b.json'); tên không đuôi/dotfile như Dockerfile,
// .env.example khi đúng là tệp có thật). Lỗ cuối 'dir/'+x khớp cả cây dir/** nếu tệp không có tên literal nào dưới dir.
// Đọc tệp (readFileSync/fetch…) là cạnh "read" — dừng ở đích, không lan qua import của đích; tệp có
// spawn/fork/Worker/import(biến) thì chuỗi trỏ tới mã là cạnh "run" (lan tiếp).
// Tệp quét (readdir/opendir/glob; có isDirectory()/recursive:true = quét đệ quy; git ls-files|ls-tree|grep): thư mục
// literal (kể cả tên trần 'js') → mọi tệp dưới nó; pathspec git ('*.css', 'tests') khớp như git; không có pathspec
// tĩnh → mọi thay đổi. Test quét = cạnh "read"; tệp ngoài test quét ngoài thư mục của nó = cạnh "scan": chỉ kéo test
// CHẠY tệp đó (spawn…), không kéo test chỉ import hàm của nó.
// Nhóm root + tests/net chạy với --import ./tests/net/register.mjs: ở chế độ đó js/world.js, js/device.js được thay
// bằng tests/net/stubs/* (giống tests/net/loader.mjs), nên đổi phần sau world.js không kéo theo các test này. Test ở
// thư mục khác tự nạp register (import('../net/register.mjs') hoặc --import … cho tiến trình con) có cả hai chế độ.
// Chạy FULL khi: package*.json (gốc/server), tests/net/register.mjs|loader.mjs, .node-version/.nvmrc, chính tệp này,
// helper/fixture dưới tests/ hoặc server/test/ được > 40 test dùng, hoặc > 50 % số test bị chọn, hoặc không xác định
// được thay đổi (base không tồn tại…).
// --run: concurrency như primer (root+net, v2, server = 1; pages/khác = mặc định của node); serialOnly (mặc định
// + <root>/ci-serial.json) chạy riêng 1 lượt tuần tự sau các tệp khác.
// Primer (box/Mac) = bản sao byte của tệp này trên noibo; làm mới: git -C "$HPW_REPO" show noibo:tools/ci/test_select.mjs > "$HPW_WORK/box-attach/primer/test_select.mjs"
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
const RECUR_RE = /\.isDirectory\s*\(|\brecursive\s*:\s*true\b|\*\*\//;
const DYNLOAD_RE = /\b(?:import|require)\s*\(\s*(?![\s'"`)])|\bnew\s+(?:Shared)?Worker\s*\(\s*(?![\s'"`)]|new\s+URL\s*\(\s*['"`])/;
const GIT_SUB = new Set(['ls-files', 'ls-tree', 'grep']);
const GIT_STR_RE = /(?:^|[\s;&|(])git\s+(?:-[Cc]\s+\S+\s+)*(ls-files|ls-tree|grep)\b([^;&|\n]*)/;
const BARE_FILE_RE = /^(?:\.[\w-][\w.-]{0,62}|[\w-]+(?:\.[\w-]+)*\.[A-Za-z0-9]{7,16}|[A-Z][\w-]{3,40})$/; // .env.example, Dockerfile.dockerignore, Dockerfile
const BARE_WORD_RE = /^[A-Za-z0-9_][\w.-]{0,63}$/; // tên thư mục trần trong tệp quét: walk('js')
export const REGISTER = 'tests/net/register.mjs';
const MAX_GLOB = 400;
const MAX_TREE = 5000;
const MAX_BASES = 8;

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
    this.globMemo = new Map();
    for (const f of this.sorted) {
      const slash = f.lastIndexOf('/');
      let d = slash < 0 ? '' : f.slice(0, slash);
      let a = this.dirFiles.get(d); if (!a) this.dirFiles.set(d, a = []); a.push(f);
      while (d) { const s = d.lastIndexOf('/'); d = s < 0 ? '' : d.slice(0, s); if (!this.dirFiles.has(d)) this.dirFiles.set(d, []); }
      if (!NO_PARSE_RE.test(f)) { const b = f.slice(slash + 1); let l = this.byBase.get(b); if (!l) this.byBase.set(b, l = []); l.push(f); }
    }
  }
  /** pat: đường dẫn chuẩn hoá, '\0' = một đoạn bất kỳ (không chứa '/'). deep: lỗ CUỐI ngay sau '/' ('dir/'+x) khớp
   *  cả cây dir/** (x có thể là 'so16/rows.json'), tối đa MAX_GLOB tệp; nếu không, mẫu không đuôi khớp > 40 tệp → null. */
  glob(pat, deep = false) {
    const k = pat.indexOf('\0');
    const cut = pat.lastIndexOf('/', k);
    if (cut <= 0) return null; // không có thư mục cố định → quá mơ hồ
    if (!this.dirFiles.has(pat.slice(0, cut))) return []; // thư mục cố định không tồn tại (ứng viên tổ tiên/thư mục gốc)
    const key = (deep ? 'D' : 'S') + pat;
    if (this.globMemo.has(key)) return this.globMemo.get(key);
    const r = this.globRaw(pat, k, cut, deep);
    this.globMemo.set(key, r);
    return r;
  }
  globRaw(pat, k, cut, deep) {
    const dir = pat.slice(0, cut + 1);
    const last = pat.lastIndexOf('\0');
    const tail = pat.slice(last + 1);
    const hasExt = /\.[A-Za-z0-9]{1,6}$/.test(tail);
    const parts = pat.split('\0');
    deep = deep && tail === '' && pat[last - 1] === '/';
    let src = '^';
    for (let i = 0; i < parts.length; i++) src += (i ? (deep && i === parts.length - 1 ? '.+' : '[^/]*') : '') + escRe(parts[i]);
    const re = new RegExp(src + '$');
    const res = [];
    if (!deep && !pat.includes('/', k)) { // mọi lỗ nằm ở đoạn cuối → chỉ tệp trực tiếp trong dir
      for (const f of this.dirFiles.get(pat.slice(0, cut)) || []) if (re.test(f)) { res.push(f); if (res.length > MAX_GLOB) return null; }
    } else for (let i = lowerBound(this.sorted, dir); i < this.sorted.length && this.sorted[i].startsWith(dir); i++) {
      if (re.test(this.sorted[i])) { res.push(this.sorted[i]); if (res.length > MAX_GLOB) return null; }
    }
    if (!hasExt && !deep && res.length > 40) return null;
    return res;
  }
  /** mọi tệp dưới thư mục d (đệ quy); null nếu > MAX_TREE */
  under(d) {
    if (!d) return null;
    const pre = d + '/', res = [];
    for (let i = lowerBound(this.sorted, pre); i < this.sorted.length && this.sorted[i].startsWith(pre); i++) { res.push(this.sorted[i]); if (res.length > MAX_TREE) return null; }
    return res;
  }
  /** tệp khớp regex re, chỉ xét tệp bắt đầu bằng pre; null nếu > MAX_TREE */
  match(re, pre = '') {
    const res = [];
    for (let i = pre ? lowerBound(this.sorted, pre) : 0; i < this.sorted.length && this.sorted[i].startsWith(pre); i++) {
      if (re.test(this.sorted[i])) { res.push(this.sorted[i]); if (res.length > MAX_TREE) return null; }
    }
    return res;
  }
}

/** Pathspec git (như git ls-files <spec>, cwd = base): '*.css' ('*' khớp cả '/'), 'tests' (thư mục → mọi tệp dưới
 *  nó), tệp cụ thể. Trả [] nếu không khớp gì, null nếu là cả cây ('.', '') hoặc quá rộng. Bỏ qua :!loại-trừ. */
export function pathspecFiles(ctx, spec, base = '') {
  let s = spec;
  if (s.startsWith(':')) {
    if (/^:(?:!|\^|\([^)]*exclude)/.test(s)) return [];
    if (/^:(?:\/|\([^)]*top)/.test(s)) base = '';
    s = s.replace(/^:(?:\/|\([^)]*\))?/, '');
  }
  s = s.replace(/^(?:\.\/)+/, '').replace(/\/+$/, '');
  if (s === '' || s === '.') return base ? ctx.under(base.replace(/\/+$/, '')) : null;
  const full = P.normalize(base + s);
  if (full.startsWith('../')) return [];
  if (/[*?[]/.test(full)) {
    const k = full.search(/[*?[]/);
    const re = new RegExp('^' + full.split(/(\*+|\?|\[[^\]/]+\])/).map((t) => (/^\*+$/.test(t) ? '.*' : t === '?' ? '.' : /^\[[^\]/]+\]$/.test(t) ? t : escRe(t))).join('') + '$');
    return ctx.match(re, full.slice(0, full.lastIndexOf('/', k) + 1));
  }
  if (ctx.fileSet.has(full)) return [full];
  if (ctx.dirFiles.has(full)) return ctx.under(full);
  return [];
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

/** Ứng viên [đường dẫn, thư mục gốc|null] cho chuỗi v: thư mục tệp, mọi tổ tiên, gốc repo, các thư mục gốc của tệp. */
function candidates(dir, v, o) {
  if (v.startsWith('/')) return [[resolveFrom('', v), null]];
  const out = [[resolveFrom(dir, v), null]];
  if (o.fileOnly) return out;
  // tổ tiên chỉ cho chuỗi có thư mục tĩnh ở đầu ('ops/…', 'src/game/…'); '${x}.json' chỉ tương đối thư mục tệp
  const k = v.indexOf('\0');
  if (k < 0 || v.lastIndexOf('/', k) > 0) for (const a of o.anc) out.push([resolveFrom(a, v), null]);
  out.push([resolveFrom('', v), null]);
  for (const b of o.bases) out.push([resolveFrom(b, v), b]);
  return out;
}
const ownDir = (o, c) => o.inTests || (o.dir && (c === o.dir || c.startsWith(o.dir + '/')));
// Kết quả quét thư mục: .dir (đọc nội dung, trừ khi tệp import(biến) — nạp từng tệp quét được, như registry tính năng);
// .scan nếu tệp ngoài test quét ngoài thư mục của nó.
const asScan = (l, o, c) => { const r = l.slice(); r.dir = true; if (!ownDir(o, c)) r.scan = true; return r; };

/** Thư mục c bị tệp quét đọc → tệp trực tiếp (quét thường) hoặc cả cây (quét đệ quy). Test, hoặc thư mục con của chính
 *  tệp (server/src/db → migrations/): cạnh thường. Tệp ngoài test quét chỗ khác (công cụ quét js/): cạnh "scan". */
function dirHit(ctx, c, o) {
  if (!c || !o.scansDirs || !ctx.dirFiles.has(c)) return null;
  const l = o.scansDirs === 2 ? ctx.under(c) : ctx.dirFiles.get(c);
  if (!l || !l.length || l.length > MAX_TREE) return null;
  return asScan(l, o, c);
}

function resolvePathish(ctx, dir, v, o) {
  if (v.length < 2 || v.length > 300 || /[\n\r\t<>|"]/.test(v) || /^[A-Za-z][A-Za-z0-9+.-]*:/.test(v)) return null;
  const q = v.search(/[?#]/);
  if (q >= 0) v = v.slice(0, q);
  if (!v || (!v.includes('/') && !PATHLIKE_RE.test(v))) return null;
  const star = v.includes('*');
  if (star && (!o.scansDirs || v.includes('\0'))) return null; // mẫu glob chỉ có nghĩa trong tệp quét (globSync('js/**/*.js'))
  const holes = v.includes('\0');
  // khớp cả cây chỉ cho 'thư mục/có/tên/' + x: đúng 1 lỗ, ở cuối, phần tĩnh có tên thư mục thật (không './'+x, `${a}//${b}`)
  const deepLit = holes && v.indexOf('\0') === v.length - 1 && v[v.length - 2] === '/' && /[^./]/.test(v.slice(0, -1));
  for (const [c, base] of candidates(dir, v, o)) {
    if (c == null || c === '') continue;
    if (star) {
      const k = c.indexOf('*');
      const l = ctx.match(globToRe(c), c.slice(0, c.lastIndexOf('/', k) + 1));
      if (l && l.length) return asScan(l, o, c.slice(0, Math.max(0, c.lastIndexOf('/', k))));
      continue;
    }
    if (holes) { const g = ctx.glob(c, deepLit && o.deepOK(c)); if (g && g.length) { if (base) o.baseHit.add(base); return g; } continue; }
    if (ctx.fileSet.has(c)) { if (base) o.baseHit.add(base); return [c]; }
    if (v.includes('/')) { const l = dirHit(ctx, c, o); if (l) return l; }
  }
  if (!holes && !star && !v.includes('/') && o.inTests) { // 'npc4.js' trong mảng tên tệp của test → khớp theo tên tệp (≤ 3 nơi)
    const l = ctx.byBase.get(v);
    if (l && l.length <= 3) return l;
  }
  return null;
}

/** Tên trần không có '/': kind 1 = tên tệp không đuôi/dotfile (Dockerfile, .env.example) — tệp có thật ở thư mục tệp,
 *  tổ tiên, gốc hoặc thư mục gốc của tệp; kind 2 = tên thư mục trong tệp quét (walk('js')) — chỉ thư mục tệp và gốc. */
function resolveBare(ctx, dir, v, kind, o) {
  for (const [c, base] of candidates(dir, v, o)) {
    if (!c) continue;
    if (kind === 1 && ctx.fileSet.has(c)) { if (base) o.baseHit.add(base); return [c]; }
    if (o.scansDirs && !base && (c === v || c === (dir ? dir + '/' + v : v))) { const l = dirHit(ctx, c, o); if (l) return l; }
  }
  return null;
}

/** Thư mục gốc của tệp: phần tĩnh (tới '/' cuối) trước lỗ đầu tiên của mỗi chuỗi ghép/template/join có lỗ —
 *  'content/v2/'+name, `content/v2/${n}`, path.join(SERVER,'ops',f) — nếu là thư mục có thật. */
function basesOf(ctx, dir, anc, ex) {
  const out = new Set();
  const add = (v, fileOnly) => {
    const k = v.indexOf('\0');
    if (k < 0 || out.size >= MAX_BASES) return;
    const p = v.slice(0, v.lastIndexOf('/', k) + 1);
    if (!p || p === '/' || /[*\s]/.test(p)) return;
    const cs = p.startsWith('/') ? [resolveFrom('', p)] : fileOnly ? [resolveFrom(dir, p)] : [resolveFrom(dir, p), ...anc.map((a) => resolveFrom(a, p)), resolveFrom('', p)];
    for (const c of cs) if (c && ctx.dirFiles.has(c)) { out.add(c); break; } // c === '' (gốc) đã là ứng viên sẵn
  };
  for (const [v, meta] of ex.u) add(v, !!meta);
  for (const [v] of ex.c) add(v, false);
  for (const [v] of ex.s) add(v, false); // template thường: readFileSync(`content/v2/${n}`)
  return [...out];
}
const ancestorsOf = (dir) => { const out = []; for (let d = dir; d;) { const s = d.lastIndexOf('/'); d = s < 0 ? '' : d.slice(0, s); if (d) out.push(d); } return out; };

/** Phần chỉ phụ thuộc nội dung tệp (cache được):
 *  i: [[spec, q]] import/require/Worker · u: [[v, meta, run]] new URL · c: [[chuỗi ghép, [thành phần], dyn]] · s: [[chuỗi đơn, dyn]]
 *  b: [[tên trần, kind]] (xem resolveBare) · g: [[lệnh git, [đối số literal]]] git ls-files|ls-tree|grep
 *  x: tệp có spawn/fork/Worker/import(biến) · d: quét thư mục (1 = readdir…, 2 = đệ quy) · r: nhắc net/register.mjs */
export function extract(src) {
  const lits = scanLiterals(src);
  const ex = { i: [], u: [], c: [], s: [], b: [], g: [], x: EXEC_RE.test(src) ? 1 : 0, d: SCANDIR_RE.test(src) ? (RECUR_RE.test(src) ? 2 : 1) : 0, r: 0, y: DYNLOAD_RE.test(src) ? 1 : 0 };
  const used = new Uint8Array(lits.length);
  // 0) git ls-files|ls-tree|grep: execFileSync('git', [..., 'ls-files', '*.css']) hoặc chuỗi lệnh 'git ls-files -- tests'
  for (let i = 0; i < lits.length; i++) {
    const L = lits[i];
    if (L.v.includes('net/register.mjs')) ex.r = 1;
    if (GIT_SUB.has(L.v)) {
      if (!/['"`]git['"`]\s*,\s*\[[^\]]*$/.test(src.slice(Math.max(0, L.s - 160), L.s))) continue;
      const args = [];
      for (let j = i + 1, prev = L; j < lits.length; prev = lits[j], j++) {
        if (/[\])]/.test(src.slice(prev.e, lits[j].s))) break; // hết mảng đối số
        args.push(lits[j].v);
      }
      ex.g.push([L.v, args]);
    } else if (L.v.includes('git') && L.v.length < 400) {
      const m = GIT_STR_RE.exec(L.v);
      if (m) ex.g.push([m[1], m[2].split(/\s+/).filter(Boolean).map((t) => t.replace(/^['"]|['"]$/g, ''))]);
    }
  }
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
      if (nextChar(src, L.e) === '+') continue; // new URL('../content/v2/' + name, …): để bước 2 dựng chuỗi ghép có lỗ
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
  // 3) chuỗi đơn có dạng đường dẫn; tên trần (Dockerfile, .env.example; tên thư mục nếu tệp quét)
  const ss = new Map(), bb = new Map();
  const scanner = ex.d || ex.g.length;
  for (let i = 0; i < lits.length; i++) {
    const v = lits[i].v;
    if (used[i] || v.length < 2) continue;
    if (v.length >= 3 && pathish(v)) {
      const dyn = DYN_PRE_RE.test(src.slice(Math.max(0, lits[i].s - 160), lits[i].s)) ? 1 : 0;
      ss.set(v, (ss.get(v) || 0) | dyn);
    } else if (!v.includes('/') && !bb.has(v)) {
      if (BARE_FILE_RE.test(v)) bb.set(v, 1);
      else if (scanner && BARE_WORD_RE.test(v)) bb.set(v, 2);
    }
  }
  ex.s = [...ss];
  ex.b = [...bb];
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

/** Phân giải phần trích của tệp f trên cây tệp hiện tại → [{t, k:'import'|'read'|'run'|'scan', q}].
 *  Mảng trả về có thể mang .any = 'read'|'scan' (tệp quét cả repo: mọi thay đổi) và .reg (tệp tự nạp register.mjs). */
export function resolveFile(ctx, f, ex) {
  const slash = f.lastIndexOf('/');
  const dir = slash < 0 ? '' : f.slice(0, slash);
  const inTests = inTestTree(f);
  const anc = ancestorsOf(dir);
  const baseHit = new Set();
  const o = { scansDirs: ex.d || 0, inTests, fileOnly: false, dir, anc, bases: [], baseHit, deepOK: () => false };
  o.bases = basesOf(ctx, dir, anc, ex);
  // lỗ cuối 'dir/'+x khớp cả cây dir/** — trừ khi tệp đã có tên literal phân giải được dưới dir (read('so16/rows.json'))
  o.deepOK = (c) => { const k = c.indexOf('\0'); return !baseHit.has(c.slice(0, c.lastIndexOf('/', k))); };
  const oFile = { ...o, fileOnly: true };
  let exec = !!ex.x;
  const edges = [], strT = [], scanT = [], readT = [], seen = new Set();
  const add = (t, k, q = false) => { if (t === f) return; const key = t + '\n' + k + (q ? '?' : ''); if (!seen.has(key)) { seen.add(key); edges.push({ t, k, q }); } };
  const str = (r, dyn) => {
    if (r.scan) { for (const t of r) scanT.push(t); return; }
    if (r.dir) { for (const t of r) (ex.y ? strT : readT).push(t); return; }
    for (const t of r) { if (dyn && CODE_RE.test(t)) add(t, 'import'); else strT.push(t); }
  };
  const rootRun = [];
  for (const [spec, q] of ex.i) {
    if (!spec) continue;
    const r = resolveImport(ctx, dir, spec);
    if (r === null) {
      if (spec.includes('\0')) exec = true; // import(`…${x}`) không khớp được → coi như chạy mã động
      // import('./js/ui.js') trong page.evaluate/mã trang: chạy ở trang phục vụ từ gốc repo → cạnh "run"
      else if (dir && spec.startsWith('./')) { const rr = resolveImport(ctx, '', spec); if (rr) rootRun.push(...rr); }
      continue;
    }
    for (const t of r) add(t, 'import', !!q);
  }
  for (const t of rootRun) add(t, 'run');
  // lượt 1: chuỗi không có lỗ (ghi nhận thư mục gốc nào có tên literal); lượt 2: mẫu có lỗ
  for (const pass of [false, true]) {
    for (const [v, meta, run] of ex.u) {
      if (v.includes('\0') !== pass) continue;
      const r = resolvePathish(ctx, dir, v, meta ? oFile : o);
      if (r) { if (r.scan || r.dir) str(r, 0); else for (const t of r) { if (run && CODE_RE.test(t)) add(t, 'import'); else strT.push(t); } }
    }
    for (const [v, mem, dyn] of ex.c) {
      if (v.includes('\0') !== pass) continue;
      const r = resolvePathish(ctx, dir, v, o);
      if (r) { str(r, dyn); continue; }
      for (const m of mem) { const rm = resolvePathish(ctx, dir, m, o); if (rm) str(rm, dyn); }
    }
    for (const [v, dyn] of ex.s) { if (v.includes('\0') !== pass) continue; const r = resolvePathish(ctx, dir, v, o); if (r) str(r, dyn); }
    if (pass) break;
    for (const [v, kind] of ex.b || []) { const r = resolveBare(ctx, dir, v, kind, o); if (r) str(r, 0); }
  }
  // git ls-files|ls-tree|grep: pathspec literal khớp như git (cwd = gốc repo, hoặc server/ với test server);
  // không pathspec tĩnh nào khớp → cả repo (mọi thay đổi)
  let any = null;
  for (const [sub, args] of ex.g || []) {
    if (sub === 'ls-tree' && args.some((a) => /^[0-9a-f]{7,40}(?::|$)/.test(a))) continue; // cây của commit ghim: không phụ thuộc cây hiện tại
    let cs = args.filter((a) => a && !a.includes('\0'));
    const dd = cs.indexOf('--');
    if (dd >= 0) cs = cs.slice(dd + 1);
    cs = cs.filter((a) => !a.startsWith('-'));
    const hit = [];
    let all = false;
    for (const c of cs) for (const b of f.startsWith('server/') ? ['', 'server/'] : ['']) {
      const r = pathspecFiles(ctx, c, b);
      if (r === null) all = true; else for (const t of r) hit.push(t);
    }
    const kind = inTests ? 'read' : 'scan';
    if (all || !hit.length) { if (any !== 'read') any = kind; continue; }
    for (const t of hit) (inTests ? readT : scanT).push(t); // danh sách tệp git → đọc nội dung, không chạy
  }
  // Tệp có spawn/fork/Worker/import(biến): chuỗi trỏ tới mã chạy được bằng node (tools/, server/, helper tests/…) là
  // cạnh "run". Module trình duyệt js/, lib/ không bị spawn → chỉ là đọc nội dung (trừ khi chuỗi nằm trong import(…)).
  // Tệp *.test.* được nhắc tên (danh sách cho phép, kiểm mã nguồn) = đọc: nếu nó thật sự bị chạy, chính nó cũng là test
  // và tự được chọn khi phụ thuộc của nó đổi.
  for (const t of strT) add(t, exec && CODE_RE.test(t) && !/^(?:js|lib)\//.test(t) && !TEST_RE.test(t) ? 'run' : 'read');
  for (const t of readT) add(t, 'read');
  for (const t of scanT) add(t, 'scan');
  // mã nhúng chạy trong tiến trình node khác (cwd thường là gốc repo) → cạnh "run"
  for (const spec of ex.e || []) {
    const r = resolveImport(ctx, dir, spec);
    for (const t of (r && r.length ? r : resolveImport(ctx, '', spec) || [])) add(t, 'run');
  }
  if (any) edges.any = any;
  if (ex.r || seen.has(REGISTER + '\nimport') || seen.has(REGISTER + '\nrun') || seen.has(REGISTER + '\nread')) edges.reg = true;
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
  const edges = new Map(), any = new Map(), reg = new Set();
  for (const f of code) {
    const ex = exs.get(f);
    if (!ex) continue;
    const e = resolveFile(ctx, f, ex);
    if (e.length) edges.set(f, e);
    if (e.any) any.set(f, e.any);
    if (e.reg) reg.add(f);
  }
  const rev = new Map(); // đích → [{s,k,q}]
  for (const [s, list] of edges) for (const e of list) { let a = rev.get(e.t); if (!a) rev.set(e.t, a = []); a.push({ s, k: e.k, q: e.q }); }
  const tests = ctx.sorted.filter((p) => isTest(p) && fs.existsSync(path.join(root, p)));
  if (useCache && todo.length) {
    try { const cf = cacheFile(root); fs.mkdirSync(path.dirname(cf), { recursive: true }); const tmp = cf + '.' + process.pid; fs.writeFileSync(tmp, JSON.stringify({ tag, root, m: fresh })); fs.renameSync(tmp, cf); } catch { /* cache chỉ để nhanh */ }
  }
  return { root, ctx, edges, rev, any, reg, tests, gitTop, parsed: exs.size, reparsed: todo.length, ms: Math.round(performance.now() - t0) };
}

/** Chế độ chạy của test: R = trong tiến trình có register.mjs (nhóm root/net, hoặc test tự nạp register), P = thường. */
export const modesOf = (t, g) => {
  let m;
  if (/^tests\/[^/]+$/.test(t)) m = PLAIN_TOO_RE.test(t) ? ['R', 'P'] : ['R'];
  else if (t.startsWith('tests/net/')) m = ['R'];
  else m = ['P'];
  if (g && g.reg && g.reg.has(t) && !m.includes('R')) m = [...m, 'R'];
  return m;
};

/** BFS ngược trên trạng thái (tệp, chế độ). P = tiến trình thường, R = tiến trình có register.mjs (world/device →
 *  stub), X = "chạy tệp này như chương trình thì thấy thay đổi" (tệp ngoài test quét thư mục/git): X chỉ lan qua
 *  import (X) và qua cạnh run (→ P/R của tệp chạy nó), không bao giờ tự chọn test. */
export function reach(g, sources) {
  const changed = new Set([...sources].sort());
  const via = new Map();
  const q = [];
  for (const c of changed) for (const m of ['P', 'R']) { const k = m + c; if (!via.has(k)) { via.set(k, null); q.push(k); } }
  const visit = (key, from) => { if (!via.has(key)) { via.set(key, from); q.push(key); } };
  if (changed.size && g.any) { // tệp quét cả repo (git ls-files không pathspec…): mọi thay đổi
    const from = 'P' + [...changed][0];
    for (const [f, k] of g.any) { if (k === 'read') { visit('P' + f, from); visit('R' + f, from); } else visit('X' + f, from); }
  }
  const regRun = (s) => !!(g.reg && g.reg.has(s));
  for (let qi = 0; qi < q.length; qi++) {
    const key = q[qi];
    const m = key[0], n = key.slice(1);
    if (m === 'X') {
      for (const e of g.rev.get(n) || []) {
        if (e.k === 'import') visit('X' + e.s, key);
        else if (e.k === 'run') { visit('P' + e.s, key); visit('R' + e.s, key); }
      }
      continue;
    }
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
        else if (e.k === 'scan') { if (changed.has(n)) visit('X' + e.s, key); }
        // run: tiến trình con thường chạy không register (P); cả R nếu tệp chạy nó truyền --import …register.mjs, hoặc
        // chính tệp bị chạy tự nạp register (tools/lm_check.mjs)
        else if (e.k === 'run') { if (m === 'P' || regRun(e.s) || regRun(n)) { visit('P' + e.s, key); visit('R' + e.s, key); } }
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
const ARROW = { import: ' -> ', run: ' ~> ', read: ' => ', scan: ' =>> ' }; // -> import · ~> chạy (spawn/Worker/import động) · => đọc nội dung · =>> quét (khi chạy như chương trình)
function fmtChain(g, c) {
  const hop = (a, b) => { const e = (g.edges.get(a) || []).find((x) => x.t === b || x.t === STUB_OF[b]); return e ? ARROW[e.k] : g.any && g.any.has(a) ? (g.any.get(a) === 'read' ? ' =>* ' : ' =>>* ') : ' -> '; };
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
  for (const t of g.tests) for (const m of modesOf(t, g)) if (via.has(m + t)) { out.push([t, m]); break; }
  return out;
}

/** Lõi chọn test. changed: đường dẫn tương đối gốc repo. */
export function selectTests(g, changed, opts = {}) {
  changed = [...new Set(changed.map(norm).filter(Boolean))];
  const sources = [...changed].sort();
  const total = g.tests.length;
  const result = { changed, total, selected: [], full: false, selectedBeforeFull: 0, warnings: [] };
  let full = opts.full || false;
  if (!full) for (const c of sources) { for (const [re, why] of GLOBAL_RULES) if (re.test(c)) { full = `${why}: ${c}`; break; } if (full) break; }
  if (!full) for (const c of sources) {
    if (!HELPER_RE.test(c) || isTest(c)) continue;
    const n = testsReached(g, reach(g, [c])).length;
    if (n > HELPER_LIMIT) { full = `${c} được ${n} test dùng (> ${HELPER_LIMIT})`; break; }
  }
  const sel = new Map();
  const via = reach(g, sources);
  const changedSet = new Set(changed);
  for (const t of g.tests) {
    if (changedSet.has(t)) { sel.set(t, 'changed'); continue; }
    for (const m of modesOf(t, g)) {
      const k = m + t;
      if (via.has(k)) { sel.set(t, 'dep: ' + fmtChain(g, chainOf(via, k)) + (m === 'R' ? ' [register]' : '')); break; }
    }
  }
  for (const c of sources) {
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
// Test ghi đè tệp được track trong repo (đọc dở ở test khác → lỗi giả): luôn chạy riêng, tuần tự, sau các tệp khác.
// j12b_spots chạy tools/gen_kite_spots.mjs → ghi lại js/shared/kite_spots.js + js/hobby/kite_obst.js rồi khôi phục.
export const DEFAULT_SERIAL_ONLY = ['tests/j12b_spots.test.mjs'];
// Concurrency mặc định từng nhóm = primer §5 (root+net, v2, server tuần tự; pages/mapdata/khác = mặc định của node, 0).
// Chỉ nâng một nhóm (ci-serial.json "concurrency": {"v2": 4}) sau khi FULL song song trên noibo đạt 2 lần.
export const GROUP_CONCURRENCY = { root: 1, v2: 1, pages: 0, other: 0, server: 1 };

/** Danh sách tuần tự + concurrency theo nhóm: mặc định trong mã, cộng <root>/ci-serial.json (trong repo, box và host
 *  đều thấy) hoặc --serial <tệp>: {"serialOnly": ["glob", …], "concurrency": {"v2": 1, …}}. */
export function loadSerial(root, p) {
  const out = { path: null, res: DEFAULT_SERIAL_ONLY.map(globToRe), conc: {} };
  const c = p || path.join(root, 'ci-serial.json');
  if (!fs.existsSync(c)) { if (p) console.error(`TEST_SELECT_WARN không có tệp --serial ${c}`); return out; }
  try {
    const j = JSON.parse(fs.readFileSync(c, 'utf8'));
    out.path = c;
    out.res.push(...(j.serialOnly || []).map(globToRe));
    for (const [k, v] of Object.entries(j.concurrency || {})) if (k in GROUP_CONCURRENCY && Number.isInteger(v) && v >= 0) out.conc[k] = v;
  } catch (e) { console.error(`TEST_SELECT_WARN đọc ${c} lỗi: ${e.message}`); }
  return out;
}

export function planRuns(root, tests, opts = {}) {
  const serial = opts.serialRes || DEFAULT_SERIAL_ONLY.map(globToRe);
  const reg = fs.existsSync(path.join(root, 'tests/net/register.mjs'));
  const G = [
    { id: 'root', name: 'root+net (register)', cwd: root, pre: reg ? ['--import', './tests/net/register.mjs'] : [], files: [] },
    // 08/11: v2 chạy với register như root/net (đo trong container CI: 194 đạt cả hai cách, 37 chỉ đạt khi có register, 0 đạt thường mà hỏng khi có).
    // Việc CHỌN vẫn tính v2 ở chế độ thường (P) — chọn dư, không chọn thiếu.
    { id: 'v2', name: 'v2', cwd: root, pre: reg ? ['--import', './tests/net/register.mjs'] : [], files: [] },
    { id: 'pages', name: 'pages+wave7+mapdata', cwd: root, pre: [], files: [] },
    { id: 'other', name: 'other', cwd: root, pre: [], files: [] },
    { id: 'server', name: 'server', cwd: path.join(root, 'server'), pre: [], files: [], strip: 'server/' },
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
    const conc = opts.concurrency > 0 ? opts.concurrency : (opts.groupConc && g.id in opts.groupConc ? opts.groupConc[g.id] : GROUP_CONCURRENCY[g.id]);
    // 13/11 MAC_OPT F3: exclusiveRes (chỉ Mac, darwin_tests.json "exclusive" = fixture cổng cố định) chạy riêng, tuần tự, dưới khoá toàn máy.
    const exc = opts.exclusiveRes || [];
    const ex = g.files.filter((f) => exc.some((re) => re.test(f)));
    const ser = g.files.filter((f) => !ex.includes(f) && serial.some((re) => re.test(f)));
    const par = g.files.filter((f) => !ex.includes(f) && !ser.includes(f));
    for (const [list, c, x] of [[par, conc, false], [ser, 1, false], [ex, 1, true]]) {
      let chunk = [], len = 0;
      const flush = () => { if (chunk.length) runs.push({ group: g.name, cwd: g.cwd, pre: g.pre, concurrency: c, files: chunk, ...(x ? { exclusive: true } : {}) }); chunk = []; len = 0; };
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
    const { args, conc } = runArgs(r, opts, dest);
    console.error(`TEST_SELECT_RUN [${r.group}] ${r.files.length} tệp, concurrency=${conc}${r.exclusive ? ' exclusive(fixed-port)' : ''}`);
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT; // nếu chính ta chạy dưới node --test, node --test con phải là bộ chạy độc lập
    const xl = r.exclusive && opts.fixedPortConf ? acquireSlot(opts.fixedPortConf) : null;
    let p;
    try { p = spawnSync(process.execPath, args, { cwd: r.cwd, env, stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true }); } finally { xl?.release(); }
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

// ---------------------------------------------------------------- Mac (darwin): giới hạn song song toàn máy — 13/11 MAC_OPT F1–F3
// F1: tiến trình spawn process.execPath (node thật) ⇒ bỏ qua mac-kit/shim/node ⇒ nhóm concurrency 0 chạy CPUs-1 = 29 worker/lượt.
// Trên darwin (hoặc khi đặt HPW_TEST_CONC) nhóm 0 nhận --test-concurrency=HPW_TEST_CONC (mặc định 4 trên darwin). Linux/VPS không đổi.
export function macTestConc(platform = process.platform, env = process.env) {
  const raw = env.HPW_TEST_CONC != null && env.HPW_TEST_CONC !== '' ? env.HPW_TEST_CONC : (platform === 'darwin' ? '4' : '');
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : 0;
}
export function runArgs(r, opts = {}, dest = 'report.json') {
  const args = [...r.pre, '--test'];
  let conc = 'mặc định';
  if (r.concurrency > 0) { args.push(`--test-concurrency=${r.concurrency}`); conc = String(r.concurrency); }
  else { const n = macTestConc(opts.platform, opts.env); if (n) { args.push(`--test-concurrency=${n}`); conc = `${n}(env)`; } }
  if (opts.testTimeout) args.push(`--test-timeout=${opts.testTimeout}`);
  args.push('--test-reporter=spec', '--test-reporter-destination=stdout', `--test-reporter=${REPORTER_URL}`, `--test-reporter-destination=${dest}`, ...r.files);
  return { args, conc };
}
// F2: semaphore đếm toàn Mac quanh pha --run (17–21 cây test_select cùng lúc làm CPU idle 0 %). Suất = thư mục <locks>/testrun-<k>
// (mkdir nguyên tử + owner.json; chủ chết ⇒ thu hồi qua mutex testrun.reap). N = <locks>/test_slots_override (chỉnh nóng) ‖
// HPW_TEST_SLOTS ‖ 10; giữ 1 suất cho việc găng (macq/crit_ids). Chờ quá HPW_TEST_WAIT_MAX_MS (20′) ⇒ chạy luôn (fail-open, không bao giờ tự gây NO-GO).
const sleepSync = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const pidAlive = (pid) => { if (!Number.isInteger(pid) || pid <= 0) return false; try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const macWork = (env) => env.HPW_MAC_WORK || path.join(os.homedir(), 'hp-world-work');
const readPosInt = (f) => { try { const n = Number(fs.readFileSync(f, 'utf8').trim()); return Number.isInteger(n) && n > 0 ? n : 0; } catch { return 0; } };
export const jobIdOf = (cwd) => (String(cwd).replace(/\\/g, '/').match(/\/(?:macq\/(?:wt|jobs)|jobs-out)\/([^/]+)/) || [])[1] || null; // verify 13/11: + jobs-out/<ID> (worktree base của việc)
const LEASE_MAX_MS = 6 * 3600e3; // pid bị dùng lại sau SIGKILL: suất giữ > 6 giờ coi như mồ côi (gói Mac tối đa 180′)
export function testSlotConf(kind = 'testrun', env = process.env, platform = process.platform, cwd = process.cwd()) {
  if (env.HPW_TEST_SEM_HELD === '1') return null; // test_select lồng trong test_select: suất của cha đã giữ
  if (platform !== 'darwin' && !env.HPW_TEST_SLOTS) return null;
  if (env.HPW_TEST_SLOTS === '0') return null;
  const root = path.resolve(env.HPW_TEST_LOCK_ROOT || env.HPW_MAC_LOCK_ROOT || path.join(macWork(env), '.locks'));
  const job = jobIdOf(cwd);
  let crit = false;
  if (job) try { crit = fs.readFileSync(path.join(macWork(env), 'macq', 'crit_ids'), 'utf8').split(/\s+/).includes(job); } catch { /* không có danh sách găng */ }
  const fixed = kind === 'fixedport';
  const envN = Math.floor(Number(env.HPW_TEST_SLOTS));
  const w = env.HPW_TEST_WAIT_MAX_MS !== undefined && env.HPW_TEST_WAIT_MAX_MS !== '' ? Number(env.HPW_TEST_WAIT_MAX_MS) : NaN;
  return {
    kind, root, job, crit, prefix: fixed ? 'test-fixedport' : 'testrun',
    slots: () => (fixed ? 1 : readPosInt(path.join(root, 'test_slots_override')) || (envN > 0 ? envN : 10)),
    waitMax: Number.isFinite(w) && w >= 0 ? w : (fixed ? 15 : 20) * 60e3,
    pollMs: Math.max(50, Number(env.HPW_TEST_POLL_MS) || 2000),
    log: env.HPW_TEST_SEM_LOG || path.join(macWork(env), 'macq', 'logs', 'testsem.log'),
  };
}
const readOwnerJson = (dir) => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'owner.json'), 'utf8')); } catch { return null; } };
const ownerStale = (own, dir) => {
  if (own) return !pidAlive(own.pid) || Date.now() - Date.parse(own.at || 0) > LEASE_MAX_MS;
  try { return Date.now() - fs.statSync(dir).mtimeMs > 60000; } catch { return false; } // mkdir xong mà chưa kịp ghi owner.json
};
function reclaimStale(conf, dir) {
  const own = readOwnerJson(dir);
  if (!fs.existsSync(dir) || !ownerStale(own, dir)) return;
  const reap = path.join(conf.root, `${conf.prefix}.reap`);
  try { fs.mkdirSync(reap); } catch {
    try { if (Date.now() - fs.statSync(reap).mtimeMs > 30000) fs.rmdirSync(reap); } catch { /* người khác đang dọn */ }
    return;
  }
  try {
    const again = readOwnerJson(dir); // đọc lại trong mutex: chỉ xoá đúng chủ chết đã thấy, không xoá suất vừa có chủ mới
    if (ownerStale(again, dir) && (!own || (again && again.token === own.token))) fs.rmSync(dir, { recursive: true, force: true });
  } finally { try { fs.rmdirSync(reap); } catch { /* bỏ */ } }
}
const semLog = (conf, line) => { try { fs.mkdirSync(path.dirname(conf.log), { recursive: true }); fs.appendFileSync(conf.log, line + '\n'); } catch { /* log không bắt buộc */ } };
export function acquireSlot(conf) {
  const t0 = Date.now();
  try { fs.mkdirSync(conf.root, { recursive: true }); } catch { return null; }
  const tag = conf.kind === 'fixedport' ? 'TEST_SELECT_FIXEDPORT_WAIT' : 'TEST_SELECT_WAIT';
  for (;;) {
    const n = conf.slots();
    const usable = conf.crit || n < 2 ? n : n - 1; // 1 suất dành cho việc găng
    for (let k = 1; k <= usable; k++) {
      const dir = path.join(conf.root, `${conf.prefix}-${k}`);
      for (let attempt = 0; attempt < 2; attempt++) {
        let made = false;
        try { fs.mkdirSync(dir); made = true; } catch (e) { if (e.code !== 'EEXIST') return null; }
        if (made) {
          const own = { pid: process.pid, token: crypto.randomUUID(), job: conf.job, crit: conf.crit, who: 'test_select', at: new Date().toISOString() };
          try { fs.writeFileSync(path.join(dir, 'owner.json'), JSON.stringify(own)); } catch { /* reclaim sau 60 s nếu hỏng */ }
          const wait = Date.now() - t0, held0 = Date.now();
          console.error(`${tag} ${wait} slot=${k}/${n}${conf.crit ? ' crit' : ''}`);
          let done = false;
          const release = () => {
            if (done) return; done = true;
            process.removeListener('exit', release);
            if (readOwnerJson(dir)?.token === own.token) try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* bỏ */ }
            semLog(conf, `${new Date().toISOString()} ${conf.kind} job=${conf.job || '-'} pid=${process.pid} slot=${k}/${n} wait_ms=${wait} held_ms=${Date.now() - held0}${conf.crit ? ' crit' : ''}`);
          };
          process.on('exit', release);
          return { slot: k, n, wait, release };
        }
        if (attempt === 0) reclaimStale(conf, dir); else break;
      }
    }
    const waited = Date.now() - t0;
    // verify 13/11: báo đang xếp hàng (lúc bắt đầu + mỗi 5′) để tác tử không tưởng lệnh treo rồi giết/chạy lại
    if (!conf._qAt || Date.now() - conf._qAt >= 300e3) { conf._qAt = Date.now(); console.error(`${tag}_QUEUED ${waited} slots=${usable}/${n} — chờ suất test toàn Mac (tối đa ${Math.round(conf.waitMax / 60e3)}′ rồi chạy luôn), KHÔNG phải treo`); }
    if (waited >= conf.waitMax) {
      console.error(`${tag}_OVERFLOW ${waited} slots=${usable}/${n} — chạy luôn (fail-open)`);
      semLog(conf, `${new Date().toISOString()} ${conf.kind} job=${conf.job || '-'} pid=${process.pid} OVERFLOW wait_ms=${waited}`);
      return null;
    }
    sleepSync(Math.min(conf.pollMs, conf.waitMax - waited + 1));
  }
}
// F3: mac-kit/darwin_tests.json (chỉ darwin): quarantine = test rò/treo trên macOS (bỏ qua trừ khi chính nó đổi — quy tắc a);
// exclusive = test dựng fixture cổng cố định (chạy tuần tự dưới khoá toàn máy test-fixedport). Mỗi mục {file(glob), reason, fixJob}.
export function loadDarwinTests(env = process.env, platform = process.platform) {
  if (platform !== 'darwin' && !env.HPW_DARWIN_TESTS) return null;
  const f = env.HPW_DARWIN_TESTS || path.join(macWork(env), 'mac-kit', 'darwin_tests.json');
  try {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    const list = (k) => (Array.isArray(j[k]) ? j[k] : []).filter((e) => e && typeof e.file === 'string').map((e) => ({ ...e, re: globToRe(e.file) }));
    return { path: f, quarantine: list('quarantine'), exclusive: list('exclusive') };
  } catch (e) { if (e.code !== 'ENOENT') console.error(`TEST_SELECT_WARN đọc ${f} lỗi: ${e.message}`); return null; }
}
export function applyDarwinQuarantine(files, changed, dl) {
  if (!dl || !dl.quarantine.length) return { keep: files, skipped: [] };
  const ch = new Set(changed), keep = [], skipped = [];
  for (const f of files) {
    const q = !ch.has(f) && dl.quarantine.find((e) => e.re.test(f));
    if (q) skipped.push({ file: f, reason: q.reason || 'darwin leak/hang', fixJob: q.fixJob || '?' }); else keep.push(f);
  }
  return { keep, skipped };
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
  console.error(`TEST_SELECT_SERIAL ${serial.path || 'mặc định trong mã'} (${serial.res.length} mẫu serialOnly${Object.keys(serial.conc).length ? ', concurrency ' + JSON.stringify(serial.conc) : ''})`);
  const dl = loadDarwinTests();
  const { keep: files, skipped } = applyDarwinQuarantine(r.selected.map((s) => s.file), r.changed, dl);
  for (const s of skipped) console.log(`TEST_SELECT_DARWIN_SKIP ${s.file} (${s.reason}, fixed by ${s.fixJob}) — base/env, laptop CI chạy lại trên Linux`);
  const fixedPortConf = dl && dl.exclusive.length ? testSlotConf('fixedport') : null;
  const semConf = files.length ? testSlotConf('testrun') : null;
  const lease = semConf ? acquireSlot(semConf) : null;
  if (semConf) process.env.HPW_TEST_SEM_HELD = '1'; // con cháu (test chạy lại test_select) không xin suất lần nữa
  try {
    return runTests(root, files, { serialRes: serial.res, groupConc: serial.conc, concurrency: o.concurrency, testTimeout: o.testTimeout,
      exclusiveRes: dl ? dl.exclusive.map((e) => e.re) : [], fixedPortConf });
  } finally { lease?.release(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error(e); process.exitCode = 2; });
