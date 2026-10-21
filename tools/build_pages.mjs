// tools/build_pages.mjs — DỰNG BẢN PHÁT HÀNH cho Cloudflare Pages (repo chuyển riêng tư 21/10/2026: GitHub Pages, jsDelivr,
// raw.githubusercontent không còn đọc được → game + GLB phải ở CÙNG một origin *.pages.dev).
//
//   node tools/build_pages.mjs [--commit <rev>] [--out <thư mục>] [--json]
//     --commit   commit nguồn (mặc định HEAD). Đọc bằng object git (`git ls-tree` / `git cat-file`) — KHÔNG BAO GIỜ đọc
//                cây làm việc (tệp chưa commit, ảnh audit/ chưa theo dõi… không thể lọt vào bản dựng).
//     --out      mặc định C:/Users/Admin/hp-world-work/pages/dist (thư mục bền, không ở %TEMP%)
//
// Làm gì:
//  1. Chép CHỈ các tệp khớp tools/pages_manifest.json "include" (đọc manifest từ CHÍNH commit đó).
//  2. Thêm GLB từ object git của commit ASSETS_SHA (js/assets.js; nhánh assets-storage): tập URL y như tools/check_assets.mjs
//     (tools/asset_urls.mjs) TRỪ IP_REMOVED; mỗi URL cả assets/x.glb lẫn assets_lite/x.glb.
//  3. Sinh version.json {sha, date} (như .github/workflows/deploy-pages.yml), _headers (Cloudflare Pages), 404.html (có
//     404.html thì Pages trả 404 thật cho tệp thiếu thay vì index.html 200 — nếu không, GLB lite thiếu sẽ "tải được" một
//     trang HTML và sw.js cache nó).
//  4. TỪ CHỐI dựng khi: tệp > 25 MiB, tổng > 20.000 tệp, đường dẫn khớp danh sách cấm (cứng + manifest), một import/Worker/
//     src/href tương đối trỏ tới tệp không có trong bản dựng, GLB thiếu ở ASSETS_SHA.
//     TỪ CHỐI cả khi NỘI DUNG một tệp văn bản (không phải GLB) có: khoá/token, ảnh raster nhúng base64, máy chủ ảnh Google
//     (googleusercontent/ggpht/maps.googleapis/streetviewpixels…), đường dẫn máy cá nhân (C:/Users/…), chữ biển hiệu không phải
//     từ chung (js/shopsigns.js — tools/pano_loop/sign_generic.mjs), hoặc dấu vết nguồn audit/ / Street View / Google Earth ở tệp
//     KHÔNG có trong manifest "provenanceAcknowledged" (danh sách tệp đã biết, chờ chủ dự án quyết — in cảnh báo mỗi lần dựng).
//  5. In bảng tóm tắt (số tệp, MB, tệp lớn nhất).
// Thư mục --out chỉ bị xoá/ghi đè khi có tệp đánh dấu <out>.build.json do chính công cụ này ghi (không xoá thư mục lạ).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { collectGlbUrls, parseAssetsSha, parseIpRemoved, liteOf } from './asset_urls.mjs';
import { isAllowedSignText } from './pano_loop/sign_generic.mjs';

export const DEFAULT_OUT = 'C:/Users/Admin/hp-world-work/pages/dist';
const MiB = 1024 * 1024;

// ---------- Glob ----------
function expandBraces(g) {
  const m = g.match(/\{([^{}]*)\}/);
  if (!m) return [g];
  return m[1].split(',').flatMap((alt) => expandBraces(g.slice(0, m.index) + alt + g.slice(m.index + m[0].length)));
}
export function globToRegExp(glob) {
  const parts = expandBraces(glob).map((g) => {
    let re = '';
    for (let i = 0; i < g.length; i++) {
      const c = g[i];
      if (c === '*' && g[i + 1] === '*') {
        if (g[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
      } else if (c === '*') re += '[^/]*';
      else if (c === '?') re += '[^/]';
      else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
    return re;
  });
  return new RegExp('^(?:' + parts.join('|') + ')$', 'i');   // không phân biệt hoa thường: Windows + chặn .MD/.JPG
}
const isExact = (glob) => !/[*?{]/.test(glob);

// ---------- Danh sách cấm CỨNG (manifest không gỡ được) ----------
// exceptExactIncludes: một tệp ghi ĐÍCH DANH (không ký tự đại diện) trong "include" được miễn — dành cho tệp tools/ mà game
// đọc lúc chạy (hiện chưa có) hoặc ảnh tự chụp có giấy phép. Các mục còn lại không có ngoại lệ.
export const HARD_DENY = [
  { glob: 'audit/**', why: 'ảnh Google Street View/Earth (chỉ đối chiếu nội bộ)' },
  { glob: 'server/**', why: 'máy chủ multiplayer' },
  { glob: 'docs/**', why: 'tài liệu nội bộ' },
  { glob: '**/.claude/**', why: 'cấu hình Claude' },
  { glob: '**/node_modules/**', why: 'node_modules' },
  { glob: '**/.git/**', why: 'git' },
  { glob: '.github/**', why: 'workflow' },
  { glob: '**/*.md', why: 'tài liệu .md' },
  { glob: '**/.env', why: 'bí mật' },
  { glob: '**/.env.*', why: 'bí mật' },
  { glob: '**/.dev.vars', why: 'bí mật wrangler' },
  { glob: '**/.npmrc', why: 'token npm' },
  { glob: '**/*.{pem,key,p12,pfx,jks,keystore,crt,der,asc,gpg}', why: 'khoá/chứng chỉ' },
  { glob: '**/id_{rsa,dsa,ecdsa,ed25519}*', why: 'khoá SSH' },
  { glob: '**/*credential*', why: 'thông tin đăng nhập' },
  { glob: '**/*secret*', why: 'bí mật' },
  { glob: 'tools/**', why: 'công cụ dev', exceptExactIncludes: true },
  { glob: '**/*.{jpg,jpeg,png,webp,gif,bmp,tif,tiff,heic,avif}', why: 'ảnh raster', exceptExactIncludes: true },
];

export function compileRules(manifest) {
  if (!manifest || !Array.isArray(manifest.include) || !manifest.include.length) throw new Error('pages_manifest.json: thiếu "include"');
  const include = manifest.include.map((r) => ({ ...r, re: globToRegExp(r.glob) }));
  // exclude: khớp include nhưng CỐ Ý không phát hành (mã chỉ máy chủ/bot dùng, addon three không ai import) — bỏ qua, không lỗi.
  // Nếu game sau này import một tệp bị exclude, checkRefs báo thiếu → không dựng (an toàn).
  const exclude = (manifest.exclude || []).map((r) => ({ ...r, re: globToRegExp(r.glob) }));
  const exact = new Set(manifest.include.filter((r) => isExact(r.glob)).map((r) => r.glob.toLowerCase()));
  const deny = [...HARD_DENY, ...(manifest.deny || [])].map((r) => ({ ...r, re: globToRegExp(r.glob) }));
  const limits = { maxFileBytes: 25 * MiB, maxFiles: 20000, ...(manifest.limits || {}) };
  // manifest không được NỚI giới hạn của Cloudflare Pages (25 MiB/tệp, 20.000 tệp)
  limits.maxFileBytes = Math.min(limits.maxFileBytes, 25 * MiB);
  limits.maxFiles = Math.min(limits.maxFiles, 20000);
  const provenanceAck = new Set((manifest.provenanceAcknowledged || []).map((r) => r.path));
  return { include, exclude, deny, exact, limits, provenanceAck };
}

// Lý do cấm (chuỗi) hoặc null.
export function denyReason(p, rules) {
  const rel = p.replace(/\\/g, '/').replace(/^\.\//, '');
  if (rel.split('/').some((s) => s === '..' || s === '')) return 'đường dẫn bất thường';
  for (const d of rules.deny) {
    if (!d.re.test(rel)) continue;
    if (d.exceptExactIncludes && rules.exact.has(rel.toLowerCase())) continue;
    return `${d.glob} — ${d.why || ''}`.trim();
  }
  return null;
}

// paths: mọi tệp trong commit → { files: tệp sẽ chép, refused: [{path, why}] (khớp include NHƯNG bị cấm → không dựng) }
export function selectFiles(paths, rules) {
  const files = [], refused = [];
  for (const p of paths) {
    if (!rules.include.some((r) => r.re.test(p))) continue;
    if ((rules.exclude || []).some((r) => r.re.test(p))) continue;
    const why = denyReason(p, rules);
    if (why) refused.push({ path: p, why }); else files.push(p);
  }
  return { files, refused };
}

// entries: [{path, size}] (bản dựng cuối, gồm GLB + tệp sinh) → danh sách lỗi
export function checkOutput(entries, rules) {
  const errs = [];
  if (entries.length > rules.limits.maxFiles) errs.push(`${entries.length} tệp > giới hạn ${rules.limits.maxFiles}`);
  const seen = new Set();
  for (const e of entries) {
    const k = e.path.toLowerCase();
    if (seen.has(k)) errs.push(`trùng đường dẫn: ${e.path}`);
    seen.add(k);
    if (e.size > rules.limits.maxFileBytes) errs.push(`${e.path}: ${(e.size / MiB).toFixed(1)} MiB > ${(rules.limits.maxFileBytes / MiB).toFixed(0)} MiB`);
    const why = denyReason(e.path, rules);
    if (why) errs.push(`${e.path}: khớp danh sách cấm (${why})`);
  }
  return errs;
}

// ---------- Lưới NỘI DUNG (luật đường dẫn không đủ: một tệp js/ sinh tự động có thể mang dữ liệu/khoá/ảnh) ----------
export const CONTENT_DENY = [
  { re: /AIza[0-9A-Za-z_-]{35}/, why: 'khoá Google API' },
  { re: /(?<![A-Za-z0-9])sk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}/, why: 'khoá API dạng sk-…' },
  { re: /\bgh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,}/, why: 'token GitHub' },
  { re: /\bxox[abpr]-[A-Za-z0-9-]{10,}/, why: 'token Slack' },
  { re: /\bAKIA[0-9A-Z]{16}\b/, why: 'khoá AWS' },
  { re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/, why: 'khoá riêng' },
  { re: /data:image\/(?:png|jpe?g|webp|gif|avif|bmp|tiff?);base64,[A-Za-z0-9+/=]{1024,}/i, why: 'ảnh raster nhúng base64 (≥ 1024 ký tự; ảnh thử 1×1 của GLTFLoader ~430 ký tự được qua)' },
  { re: /googleusercontent\.com|ggpht\.com|maps\.googleapis\.com|streetviewpixels|khms\d*\.google|\bmt\d\.google\.com|earth\.google\.com/i, why: 'máy chủ ảnh Google' },
  { re: /\b[A-Za-z]:[\\/]+Users[\\/]/, why: 'đường dẫn máy cá nhân (C:/Users/…)' },
];
// Dấu vết nguồn dữ liệu nội bộ: chỉ cho qua ở tệp đã ghi đích danh trong manifest "provenanceAcknowledged".
export const PROVENANCE = /\baudit\/|street ?view|google ?earth/i;
const lineOf = (src, idx) => src.slice(0, idx).split('\n').length;
// p: đường dẫn, src: nội dung văn bản → { errors: [], provenance: bool }
export function checkContent(p, src, rules) {
  const errors = [];
  for (const d of CONTENT_DENY) {
    const m = d.re.exec(src);
    if (m) errors.push(`${p}:${lineOf(src, m.index)}: nội dung bị CẤM (${d.why})`);
  }
  const pm = PROVENANCE.exec(src);
  const ack = (rules.provenanceAck || new Set()).has(p);
  if (pm && !ack) errors.push(`${p}:${lineOf(src, pm.index)}: nhắc '${pm[0]}' (dữ liệu/ghi chú từ ảnh Google nội bộ) — tệp này KHÔNG có trong pages_manifest.json "provenanceAcknowledged" (bỏ dữ liệu đó khỏi tệp phát hành, hoặc chủ dự án duyệt rồi mới thêm)`);
  if (p === 'js/shopsigns.js') {
    const m = src.match(/SHOP_SIGNS\s*=\s*(\[[\s\S]*\])\s*;/);
    let arr = null;
    try { arr = m && JSON.parse(m[1]); } catch (e) { arr = null; }
    if (!Array.isArray(arr)) errors.push(`${p}: không đọc được SHOP_SIGNS (đổi dạng? cập nhật build_pages checkContent)`);
    else {
      const bad = [...new Set(arr.map((e) => e[3]).filter((t) => !isAllowedSignText(t)))];
      if (bad.length) errors.push(`${p}: ${bad.length} chữ biển hiệu KHÔNG phải từ chung (tên kinh doanh thật?): ${bad.slice(0, 5).join(' | ')} — chạy lại node tools/pano_loop/gen_shopsigns.mjs`);
    }
  }
  return { errors, provenance: !!pm && ack };
}

// ---------- Đồ thị tham chiếu (import / Worker / src / href) ----------
// Bỏ dòng chú thích (// … đầu dòng, * … trong khối /** */): ví dụ trong chú thích như `import('./js/assets.js')` không được tính.
// KHÔNG gỡ khối /* */ theo regex — chuỗi kiểu '/assets/*' sẽ nuốt mất mã thật.
const stripComments = (src) => src.split('\n').map((l) => (/^\s*(?:\/\/|\*|\/\*)/.test(l) ? '' : l)).join('\n');
function jsRefs(src) {
  const s = stripComments(src), out = [];
  // import … from '…' / export … from '…' (đầu câu lệnh; [^'"`;]* không vượt qua chuỗi khác)
  for (const m of s.matchAll(/(?:^|[;}])\s*(?:import|export)\b[^'"`;]*?\bfrom\s*(['"])([^'"\n]+)\1/gm)) out.push(m[2]);
  for (const m of s.matchAll(/^\s*import\s*(['"])([^'"\n]+)\1/gm)) out.push(m[2]);                 // import './x.js'
  for (const m of s.matchAll(/\bimport\s*\(\s*(['"])([^'"\n]+)\1\s*\)/g)) out.push(m[2]);          // import('./x.js')
  for (const m of s.matchAll(/new\s+URL\(\s*(['"])([^'"\n]+)\1\s*,\s*import\.meta\.url/g)) out.push(m[2]); // Worker/asset
  return out;
}
function htmlRefs(src) {
  const out = { attrs: [], modules: [], importmap: null };
  for (const m of src.matchAll(/\s(?:src|href)\s*=\s*(["'])([^"']+)\1/g)) out.attrs.push(m[2]);
  for (const m of src.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/type\s*=\s*["']?importmap/.test(m[1])) { try { out.importmap = JSON.parse(m[2]).imports || null; } catch (e) { out.importmap = 'bad'; } }
    else out.modules.push(...jsRefs(m[2]));
  }
  return out;
}
// files: Map(path → string nội dung, chỉ .js/.html) ; all: Set mọi đường dẫn trong bản dựng → { missing: [], reached: Set }
export function checkRefs(files, all) {
  const missing = [], reached = new Set();
  let imports = {};
  for (const [p, src] of files) if (p.endsWith('.html')) { const h = htmlRefs(src); if (h.importmap === 'bad') missing.push(`${p}: importmap hỏng`); else if (h.importmap) imports = { ...imports, ...h.importmap }; }
  const resolve = (from, spec, attr) => {
    if (/^(?:https?:|data:|blob:|mailto:|#|javascript:)/i.test(spec)) return null;
    let s = spec;
    if (attr && !/^[./]/.test(s)) s = './' + s;   // src/href của HTML: luôn tương đối theo trang
    if (!/^[./]/.test(s)) {   // bare specifier của module → importmap
      const key = Object.keys(imports).filter((k) => (k.endsWith('/') ? s.startsWith(k) : s === k)).sort((a, b) => b.length - a.length)[0];
      if (!key) return { bad: `bare specifier '${spec}' không có trong importmap` };
      s = imports[key] + s.slice(key.length);
      from = 'index.html';
    }
    const base = s.startsWith('/') ? '' : path.posix.dirname(from);
    let r = path.posix.join(base, s.split(/[?#]/)[0]);
    if (r === '.' || r.endsWith('/')) r = path.posix.join(r, 'index.html');
    return { path: path.posix.normalize(r).replace(/^\/+/, '') };
  };
  const queue = [...files.keys()].filter((p) => p.endsWith('.html'));
  for (const p of queue) reached.add(p);
  while (queue.length) {
    const p = queue.shift();
    const src = files.get(p);
    if (src == null) continue;
    let specs;
    if (p.endsWith('.html')) { const h = htmlRefs(src); specs = [...h.attrs.map((x) => [x, true]), ...h.modules.map((x) => [x, false])]; }
    else specs = jsRefs(src).map((x) => [x, false]);
    for (const [spec, attr] of specs) {
      const r = resolve(p, spec, attr);
      if (!r) continue;
      if (r.bad) { missing.push(`${p}: ${r.bad}`); continue; }
      if (!all.has(r.path)) { missing.push(`${p} → ${spec} (${r.path}) không có trong bản dựng`); continue; }
      if (!reached.has(r.path)) { reached.add(r.path); if (files.has(r.path)) queue.push(r.path); }
    }
  }
  return { missing, reached };
}

// ---------- Tệp sinh ----------
export function makeHeaders() {
  // Không đặt CSP script/connect: game tạo Worker từ Blob (assets.js, landuse.js, roadtex.js), importmap nội tuyến, và nối
  // WebSocket/HTTP tới máy chủ game do người chơi chọn (?server=) — CSP chặt sẽ làm hỏng. Không đặt COEP (chặn tài nguyên
  // khác origin). GLB/assets_lite: URL trong chế độ Pages luôn kèm ?v=<ASSETS_SHA> (js/assets.js) → cache bất biến an toàn.
  return [
    '/*',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  X-Frame-Options: SAMEORIGIN',
    '  Cross-Origin-Opener-Policy: same-origin',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    '/assets/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '/assets_lite/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '/',
    '  Cache-Control: no-cache',
    '/index.html',
    '  Cache-Control: no-cache',
    '/netprobe.html',
    '  Cache-Control: no-cache',
    '/version.json',
    '  Cache-Control: no-store',
    '/sw.js',
    '  Cache-Control: no-cache',
    '',
  ].join('\n');
}
const PAGE_404 = '<!DOCTYPE html>\n<html lang="vi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
  + '<title>Không tìm thấy — Hải Phòng 3D</title></head><body style="font-family:sans-serif;background:#1a1a1f;color:#eee;padding:2em">'
  + '<p>Không tìm thấy trang này.</p><p><a style="color:#ff8a80" href="./">Vào game Hải Phòng 3D</a></p></body></html>\n';

// ---------- Git ----------
const gitRun = (repo, args, opts = {}) => execFileSync('git', ['-C', repo, ...args], { maxBuffer: 256 * MiB, ...opts });
const gitText = (repo, args) => gitRun(repo, args, { encoding: 'utf8' }).trim();
function lsTree(repo, rev) {
  const out = gitRun(repo, ['ls-tree', '-r', '-z', '--long', rev]).toString('utf8');
  const r = [];
  for (const rec of out.split('\0')) {
    if (!rec) continue;
    const tab = rec.indexOf('\t');
    const [mode, type, oid, size] = rec.slice(0, tab).trim().split(/\s+/);
    r.push({ path: rec.slice(tab + 1), mode, type, oid, size: size === '-' ? 0 : +size });
  }
  return r;
}

export function repoRoot() {
  return gitText(path.dirname(fileURLToPath(import.meta.url)), ['rev-parse', '--show-toplevel']);
}

// Lập kế hoạch (không ghi đĩa): mọi kiểm tra chạy ở đây.
export function planBuild({ repo = repoRoot(), commit = 'HEAD', manifest = null, date = new Date() } = {}) {
  const sha = gitText(repo, ['rev-parse', '--verify', commit + '^{commit}']);
  const tree = lsTree(repo, sha);
  const byPath = new Map(tree.map((e) => [e.path, e]));
  const show = (p) => { const e = byPath.get(p); if (!e) throw new Error(`${p} không có trong commit ${sha.slice(0, 7)}`); return gitRun(repo, ['cat-file', 'blob', e.oid]).toString('utf8'); };
  if (!manifest) manifest = JSON.parse(show('tools/pages_manifest.json'));
  const rules = compileRules(manifest);
  const errors = [];

  // 1. mã nguồn
  const blobs = tree.filter((e) => e.type === 'blob' && e.mode !== '120000');   // bỏ symlink
  const { files, refused } = selectFiles(blobs.map((e) => e.path), rules);
  for (const r of refused) errors.push(`${r.path}: khớp include nhưng bị CẤM (${r.why})`);
  const plan = files.map((p) => ({ path: p, oid: byPath.get(p).oid, size: byPath.get(p).size, kind: 'code' }));

  // 2. GLB từ ASSETS_SHA
  const assetsJs = show('js/assets.js');
  const aSha = parseAssetsSha(assetsJs);
  const ipRemoved = parseIpRemoved(assetsJs);
  if (!aSha) errors.push('Không tìm thấy ASSETS_SHA trong js/assets.js');
  if (!ipRemoved) errors.push('Không đọc được IP_REMOVED trong js/assets.js (đổi dạng khai báo? cập nhật tools/asset_urls.mjs)');
  let glbs = [], skippedIp = [], aFull = null;
  if (aSha && ipRemoved) {
    try { aFull = gitText(repo, ['rev-parse', '--verify', aSha + '^{commit}']); }
    catch (e) { errors.push(`ASSETS_SHA ${aSha} không có ở local — chạy: git fetch origin assets-storage`); }
    if (aFull) {
      const aTree = new Map(lsTree(repo, aFull).map((e) => [e.path, e]));
      for (const u of collectGlbUrls(show)) {
        if (ipRemoved.has(u)) { skippedIp.push(u); continue; }
        for (const p of [u, liteOf(u)]) {
          const e = aTree.get(p);
          if (!e) { errors.push(`${p} thiếu ở ASSETS_SHA ${aSha} (chạy node tools/check_assets.mjs)`); continue; }
          glbs.push({ path: p, oid: e.oid, size: e.size, kind: 'glb' });
        }
      }
    }
  }
  plan.push(...glbs);

  // 3. tệp sinh
  const version = JSON.stringify({ sha, date: date.toISOString().replace(/\.\d{3}Z$/, 'Z') });
  const generated = [
    { path: 'version.json', content: version },
    { path: '_headers', content: makeHeaders() },
    { path: '404.html', content: PAGE_404 },
  ];
  for (const g of generated) {
    if (byPath.has(g.path) && files.includes(g.path)) errors.push(`${g.path} là tệp SINH — không được có trong include`);
    plan.push({ path: g.path, size: Buffer.byteLength(g.content), kind: 'gen', content: g.content });
  }

  // 4. giới hạn + cấm trên TOÀN BỘ đầu ra
  errors.push(...checkOutput(plan, rules));

  // 5. tham chiếu tương đối phải có trong bản dựng
  const all = new Set(plan.map((e) => e.path));
  const text = new Map(), provenance = [];
  for (const e of plan) {
    if (e.kind === 'glb') continue;
    const src = e.content != null ? e.content : gitRun(repo, ['cat-file', 'blob', e.oid]).toString('utf8');
    if (/\.(js|html)$/.test(e.path)) text.set(e.path, src);
    // 6. lưới nội dung trên MỌI tệp không phải GLB (mã, css, json, tệp sinh)
    const c = checkContent(e.path, src, rules);
    errors.push(...c.errors);
    if (c.provenance) provenance.push(e.path);
  }
  const refs = checkRefs(text, all);
  errors.push(...refs.missing);
  // tệp mã không ai tham chiếu (thông tin — có thể là mã chết hoặc nạp theo cách bộ quét không thấy, vd. register('./sw.js'))
  const unreferenced = plan.filter((e) => e.kind === 'code' && /\.js$/.test(e.path) && !refs.reached.has(e.path)).map((e) => e.path);

  return { sha, repo, assetsSha: aFull, plan, errors, skippedIp, unreferenced, provenance, rules };
}

export function summarize(plan) {
  const total = plan.reduce((s, e) => s + e.size, 0);
  const largest = plan.reduce((a, e) => (e.size > (a ? a.size : -1) ? e : a), null);
  const by = {};
  for (const e of plan) { const k = e.kind; by[k] = by[k] || { files: 0, bytes: 0 }; by[k].files++; by[k].bytes += e.size; }
  return { files: plan.length, totalBytes: total, totalMB: +(total / MiB).toFixed(1), largest: largest && { path: largest.path, MB: +(largest.size / MiB).toFixed(1) }, by };
}

// Ghi bản dựng. Trả về { ...plan, summary }; ném lỗi (không ghi gì) nếu kế hoạch có lỗi.
export function buildPages({ repo = repoRoot(), commit = 'HEAD', out = DEFAULT_OUT, manifest = null } = {}) {
  const p = planBuild({ repo, commit, manifest });
  if (p.errors.length) { const e = new Error('TỪ CHỐI DỰNG:\n  - ' + p.errors.join('\n  - ')); e.errors = p.errors; throw e; }
  out = path.resolve(out);
  const marker = out + '.build.json';
  if (fs.existsSync(out) && !fs.existsSync(marker)) throw new Error(`${out} đã có nhưng không do build_pages tạo (thiếu ${marker}) — không xoá. Chọn --out khác.`);
  // Dựng vào <out>.tmp TRƯỚC, chỉ khi xong mới thay bản cũ — bản cũ không bị mất nếu dựng lỗi giữa chừng.
  const tmp = out + '.tmp';
  if (fs.existsSync(tmp)) {
    if (!fs.existsSync(path.join(tmp, '.hpw_pages_tmp'))) throw new Error(`${tmp} đã có nhưng không do build_pages tạo — không xoá.`);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  fs.mkdirSync(tmp, { recursive: true });
  fs.writeFileSync(path.join(tmp, '.hpw_pages_tmp'), '');
  for (const e of p.plan) {
    const dst = path.join(tmp, ...e.path.split('/'));
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    const buf = e.content != null ? Buffer.from(e.content) : gitRun(repo, ['cat-file', 'blob', e.oid]);
    if (buf.length !== e.size) throw new Error(`${e.path}: cỡ ${buf.length} ≠ ${e.size}`);
    fs.writeFileSync(dst, buf);
  }
  if (fs.existsSync(out)) {
    // Windows: thư mục đang là thư mục làm việc của tiến trình khác (vd. `python -m http.server` chạy TRONG dist) → EPERM.
    try { fs.rmSync(out, { recursive: true, force: true }); }
    catch (e) { throw new Error(`Không xoá được bản cũ ${out} (${e.code}) — tắt chương trình đang dùng thư mục này (vd. http.server chạy trong dist; dùng: python -m http.server <cổng> --directory <dist>) rồi chạy lại. Bản mới nằm ở ${tmp}.`); }
  }
  fs.renameSync(tmp, out);
  fs.rmSync(path.join(out, '.hpw_pages_tmp'));
  const summary = summarize(p.plan);
  fs.writeFileSync(marker, JSON.stringify({ sha: p.sha, assetsSha: p.assetsSha, builtAt: new Date().toISOString(), summary, skippedIp: p.skippedIp, provenance: p.provenance, files: p.plan.map((e) => [e.path, e.size]) }, null, 1));
  return { ...p, out, summary };
}

// ---------- CLI ----------
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const get = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
  try {
    const r = buildPages({ commit: get('commit', 'HEAD'), out: get('out', DEFAULT_OUT) });
    const s = r.summary;
    if (argv.includes('--json')) console.log(JSON.stringify({ sha: r.sha, out: r.out, ...s, skippedIp: r.skippedIp, provenance: r.provenance }, null, 1));
    else {
      console.log(`Bản dựng Cloudflare Pages: ${r.out}`);
      console.log(`  commit ${r.sha.slice(0, 7)} · GLB từ ASSETS_SHA ${(r.assetsSha || '').slice(0, 7)}`);
      for (const [k, v] of Object.entries(s.by)) console.log(`  ${k.padEnd(5)} ${String(v.files).padStart(5)} tệp  ${(v.bytes / MiB).toFixed(1).padStart(7)} MB`);
      console.log(`  TỔNG  ${String(s.files).padStart(5)} tệp  ${s.totalMB.toFixed(1).padStart(7)} MB · lớn nhất ${s.largest.path} ${s.largest.MB} MB`);
      console.log(`  bỏ (IP_REMOVED, không phát hành): ${r.skippedIp.map((u) => path.posix.basename(u)).join(', ') || '—'}`);
      if (r.unreferenced.length) console.log(`  (thông tin) .js không thấy ai import: ${r.unreferenced.join(', ')}`);
      if (r.provenance.length) console.log(`  CẢNH BÁO (chờ chủ dự án quyết, KNOWLEDGE §9): ${r.provenance.length} tệp phát hành mang dữ liệu/ghi chú dẫn xuất từ ảnh Street View/Google Earth nội bộ: ${r.provenance.join(', ')}`);
    }
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
