// tools/build_pages.mjs — DỰNG BẢN PHÁT HÀNH cho Cloudflare (Worker tài sản tĩnh *.workers.dev; repo chuyển riêng tư 21/10/2026:
// GitHub Pages, jsDelivr, raw.githubusercontent không còn đọc được → game + GLB phải ở CÙNG một origin).
//
//   node tools/build_pages.mjs [--commit <rev>] [--out <thư mục>] [--json] [--with-cityx]
//     --commit   commit nguồn (mặc định HEAD). Đọc bằng object git (`git ls-tree` / `git cat-file`) — KHÔNG BAO GIỜ đọc
//                cây làm việc (tệp chưa commit, ảnh audit/ chưa theo dõi… không thể lọt vào bản dựng).
//     --out      mặc định C:/Users/Admin/hp-world-work/pages/dist (thư mục bền, không ở %TEMP%)
//     --with-cityx  thêm ô CITYX cho bản dựng QA cục bộ; mặc định không phát hành vùng này
//
// Làm gì:
//  1. Chép CHỈ các tệp khớp tools/pages_manifest.json "include" (đọc manifest từ CHÍNH commit đó). Mã .js/.css/.html được GỠ
//     CHÚ THÍCH bằng esbuild (lib/ giữ chú thích giấy phép) — releaseText/stripHtml bên dưới.
//  2. Thêm GLB từ object git của commit ASSETS_SHA (js/assets.js; nhánh assets-storage): tập URL y như tools/check_assets.mjs
//     (tools/asset_urls.mjs) TRỪ release_ban.json ids, IP_REMOVED và LM_REPLACES; pending vẫn giữ.
//     Mỗi URL cả assets/x.glb lẫn assets_lite/x.glb; kiểm cấm lần nữa trên TOÀN BỘ danh sách đầu ra.
//     Bản gốc trong OVERSIZE (js/assets.js) → phát hành dưới dạng assets/x.glb.part0…partN: cắt NGUYÊN BYTE của blob (không nén
//     lại), mỗi phần GLB_PART_BYTES (đọc từ js/glbparts.js của CHÍNH commit — cùng hằng số client dùng để nối), phần cuối là phần
//     còn lại; kiểm tổng = cỡ blob, part0 bắt đầu bằng magic glTF và header length = cỡ blob (verifyParts). Lite không chia.
//  3. Sinh version.json {sha, date} (như .github/workflows/deploy-pages.yml), _headers (cache + bảo mật + X-Robots-Tag noindex),
//     robots.txt (Disallow: /, thử kín), 404.html (có 404.html thì trả 404 thật cho tệp thiếu thay vì index.html 200 — nếu
//     không, GLB lite thiếu sẽ "tải được" một trang HTML và sw.js cache nó).
//  4. TỪ CHỐI dựng khi: tệp > 25 MiB (trừ bản gốc OVERSIZE — đã chia phần ở bước 2), tổng > 20.000 tệp, đường dẫn khớp danh sách cấm (cứng + manifest), một import/Worker/
//     src/href tương đối trỏ tới tệp không có trong bản dựng, GLB thiếu ở ASSETS_SHA, esbuild không đọc được một tệp.
//     TỪ CHỐI cả khi NỘI DUNG một tệp văn bản phát hành (không phải GLB, SAU khi gỡ chú thích) có: khoá/token, ảnh raster nhúng
//     base64, máy chủ ảnh Google, đường dẫn máy cá nhân (C:/Users/…), chữ biển hiệu không phải từ chung (js/shopsigns.js —
//     tools/pano_loop/sign_generic.mjs), chữ "audit/" / "Street View" / "Google" ngoài cụm đích danh trong manifest
//     "provenanceAcknowledged" (ghi công giấy phép), chữ giống biển hiệu MỚI ở mọi .js/.html không phải từ chung (chữ cũ đã
//     biết trong tools/pages_sign_baseline.json → chỉ cảnh báo kèm số đếm).
//   --sign-baseline  cập nhật tools/pages_sign_baseline.json theo commit (chỉ THU NHỎ; chưa có tệp thì khởi tạo) rồi thoát.
//  5. In bảng tóm tắt (số tệp, MB, tệp lớn nhất).
// Thư mục --out chỉ bị xoá/ghi đè khi có tệp đánh dấu <out>.build.json do chính công cụ này ghi (không xoá thư mục lạ).
import fs from 'node:fs';
import {withPagesPublication, preparePagesCandidate, publishPagesCandidate} from './pages_publish.mjs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire, isBuiltin } from 'node:module';
import { fileURLToPath } from 'node:url';
import { collectGlbUrls, releaseGlbUrls, releaseBanReasons, releaseBanReason, releaseBanErrors, parseAssetsSha, parseIpRemoved, parseOversize, parseGlbPartBytes, splitPlan, GLB_PARTS_FILE, liteOf } from './asset_urls.mjs';
import { GENERIC_SIGN_WORDS, isAllowedSignText } from './pano_loop/sign_generic.mjs';
import { assertProductionState } from './audio_production_gate.mjs';
import { checkReleaseAssetRefs } from './release_asset_refs.mjs';
import { brandHead } from './ui3_brand_head.mjs';
import { scanBrandText, validateAllowlist } from './ci_brand_grep.mjs';
import { classifySourceText, createSourceModules, normalizePlace, publicPlacesFromSources } from './source_text_context.mjs';

export const DEFAULT_OUT = 'C:/Users/Admin/hp-world-work/pages/dist';
export function siteNetworkSource(file, src, site) {
  const server = site?.publicSolo === true ? '' : (site?.defaultServer || '');
  if (server && !/^wss:\/\/[^/]+$/.test(server)) throw new Error('Invalid site defaultServer');
  if (file === 'js/server-config.js') return src.replace(/export const DEFAULT_SERVER\s*=\s*(['"]).*?\1\s*;/, `export const DEFAULT_SERVER = ${JSON.stringify(server)};`);
  if (file === 'js/main.js') return src.replace(/const NET_DEFAULT_ON\s*=\s*(true|false)\s*;/, `const NET_DEFAULT_ON = ${!!server};`);
  return src;
}
export function siteEntrySource(file, src, { entryV2 = false } = {}) {
  return file === 'js/entry_flag.js' && entryV2
    ? src.replace('export const ENTRY_V2_DEFAULT = false;', 'export const ENTRY_V2_DEFAULT = true;') : src;
}
const i1Outputs = ['content/v2/i1_pack.json', 'js/v2/integration/boot.bundle.js'];
const i1Edits = new Map([
  ['js/v2/integration/ports.js', ['export const I1_CONTENT_PACK=null;', `export const I1_CONTENT_PACK='${i1Outputs[0]}';`]],
  ['js/v2/registry.js', ["import('./integration/boot.js')", "import('./integration/boot.bundle.js')"]],
]);
export function i1ReleaseSource(file, src) {
  if (!i1Edits.has(file)) return src;
  const [from, to] = i1Edits.get(file);
  if (src.split(from).length !== 2) throw new Error(file + ': I1 release literal must occur exactly once');
  return src.replace(from, to);
}

// planBuild is synchronous. Run the async content consumers and esbuild in a
// child over a private export of the selected commit and its release edits.
function buildI1Release(inputs, show) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-pages-i1-'));
  function write(file, data) {
    const dst = path.join(root, file);
    fs.mkdirSync(path.dirname(dst), {recursive: true});
    fs.writeFileSync(dst, data);
  }
  try {
    for (const [file, src] of inputs) write(file, src);
    for (const file of ['tools/v2/i1_pack.mjs', 'tools/qa/i1_offgraph.mjs', 'tools/gfx/patch_audit.mjs']) {
      write(file, show(file));
    }
    // Only the installed compiler comes from the host's QA dependencies.
    const qa = path.join(path.dirname(fileURLToPath(import.meta.url)), 'qa');
    const installed = createRequire(path.join(qa, 'package.json')).resolve('esbuild/package.json');
    const deps = path.join(root, 'tools/qa/node_modules');
    fs.mkdirSync(deps);
    fs.symlinkSync(path.dirname(installed), path.join(deps, 'esbuild'), 'junction');
    execFileSync(process.execPath, [path.join(root, 'tools/v2/i1_pack.mjs'), '--release', root], {stdio: ['ignore', 'pipe', 'pipe']});
    const graph=JSON.parse(fs.readFileSync(path.join(root,'i1-graph.json'),'utf8'));
    const callers=new Map((graph.callers??[]).map(file=>{
      if(!inputs.has(file))throw Error('Unknown I1 caller: '+file);
      return [file,fs.readFileSync(path.join(root,file),'utf8')];
    }));
    return {
      entries: i1Outputs.map(file => ({path: file, kind: 'code', content: fs.readFileSync(path.join(root, file), 'utf8')})),
      graph, callers,
      compilerEdits: graph.compilerHashes ? JSON.parse(fs.readFileSync(path.join(root,'i1-compiler-edits.json'),'utf8')) : null,
    };
  } finally { fs.rmSync(root, {recursive: true, force: true}); }
}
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
const isExactSourcePath = (p) => typeof p === 'string' && p === p.trim() &&
  !/[\\*?{}\0\r\n]/.test(p) && p.split('/').every(part => part && part !== '.' && part !== '..');

// ---------- Danh sách cấm CỨNG (manifest không gỡ được) ----------
// exceptExactIncludes: một tệp ghi ĐÍCH DANH (không ký tự đại diện) trong "include" được miễn — dành cho tệp tools/ mà game
// đọc lúc chạy (hiện chưa có) hoặc ảnh tự chụp có giấy phép. Các mục còn lại không có ngoại lệ.
export const HARD_DENY = [
  { glob: 'audit/**', why: 'ảnh Google Street View/Earth (chỉ đối chiếu nội bộ)' },
  { glob: 'server/**', why: 'máy chủ multiplayer' },
  { glob: 'docs/**', why: 'tài liệu nội bộ' },
  { glob: 'tests/**', why: 'fixture và mã kiểm thử chỉ dành cho dev/QA' },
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
  // provenanceAck: đường dẫn → [{ text, maxHits }] — CỤM CHỮ ĐÍCH DANH (trong chuỗi/tên mã còn lại SAU khi gỡ chú thích) được phép
  // chứa từ bị cấm. Mỗi lần nhắc phải nằm trong một cụm đã duyệt và số lần ≤ maxHits (thiếu = 0) — không miễn cả tệp.
  const provenanceAck = new Map((manifest.provenanceAcknowledged || []).map((r) => [r.path,
    (r.tokens || []).map((t) => ({ text: String(t.text || ''), maxHits: Number.isInteger(t.maxHits) ? t.maxHits : 0 })).filter((t) => t.text)]));
  const authenticationAllowed = new Map((manifest.authenticationAllowed || []).map((r) => [r.path,
    (r.tokens || []).map((t) => ({ text: String(t.text || ''), maxHits: Number.isInteger(t.maxHits) ? t.maxHits : 0 })).filter((t) => t.text)]));
  const signTextAllowed = new Set(), signTextScoped = new Map();
  for (const entry of manifest.signTextAllowed || []) {
    if (typeof entry === 'string') { signTextAllowed.add(normSign(entry)); continue; }
    if (!entry || !isExactSourcePath(entry.path) || typeof entry.text !== 'string' || !normSign(entry.text) ||
        typeof entry.reason !== 'string' || !entry.reason.trim()) throw new Error('signTextAllowed: object entry requires an exact path, text and non-empty reason');
    if (/^(?:js\/(?:shopsigns|world)\.js$|js\/lm(?:\/|$))/i.test(entry.path)) throw new Error('signTextAllowed: forbidden sign-producer path ' + entry.path);
    if (!signTextScoped.has(entry.path)) signTextScoped.set(entry.path, new Set());
    signTextScoped.get(entry.path).add(normSign(entry.text));
  }
  const qaOnlyStrip = new Map();
  for (const entry of manifest.qaOnlyStrip || []) {
    if (!entry || !isExactSourcePath(entry.path) || typeof entry.find !== 'string' || !entry.find.trim() ||
        typeof entry.replace !== 'string' || typeof entry.reason !== 'string' || !entry.reason.trim()) throw new Error('qaOnlyStrip: requires an exact path, find, replace and non-empty reason');
    if (/['"`]|import/i.test(entry.replace)) throw new Error('qaOnlyStrip: replacement cannot contain quotes or import: ' + entry.path);
    if (!qaOnlyStrip.has(entry.path)) qaOnlyStrip.set(entry.path, []);
    qaOnlyStrip.get(entry.path).push({...entry});
  }
  return { include, exclude, deny, exact, limits, provenanceAck, authenticationAllowed, signTextAllowed, signTextScoped, qaOnlyStrip, signBaseline: new Map() };
}

// Exact QA blocks are removed before any minification or site-source rewrite.
// A changed source must update its reviewed manifest entry, never silently pass.
export function qaOnlySource(file, source, rules) {
  const edits = (rules.qaOnlyStrip.get(file) || []).map(entry => {
    const at = source.indexOf(entry.find);
    if (at < 0 || source.indexOf(entry.find, at + 1) >= 0) throw new Error(`${file}: qaOnlyStrip find must occur exactly once in original source`);
    return {...entry, at};
  }).sort((a, b) => b.at - a.at);
  let next = source.length;
  for (const {at, ...entry} of edits) {
    if (at + entry.find.length > next) throw new Error(`${file}: qaOnlyStrip entries overlap in original source`);
    source = source.slice(0, at) + entry.replace + source.slice(at + entry.find.length);
    next = at;
  }
  return source;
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
export function checkOutput(entries, rules, releaseBans = new Map()) {
  const errs = releaseBanErrors(entries.map(e => e.path), releaseBans);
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
// Dấu vết nguồn (chủ dự án 21/10/2026): SAU khi gỡ chú thích, chữ "audit/", "Street View", "Google" (mọi dạng hoa/thường) KHÔNG
// được có trong BẤT KỲ tệp phát hành nào (lib/: kiểm trên bản đã gỡ cả chú thích giấy phép). Ngoại lệ DUY NHẤT: cụm chữ đích danh
// trong manifest "provenanceAcknowledged" (vd. ghi công giấy phép "Google Open Buildings" — CC BY 4.0 bắt buộc ghi), đếm ≤ maxHits.
export const PROVENANCE = /\baudit\/|street[ _-]?view|google/i;
// Đuôi tệp NHỊ PHÂN được chép nguyên byte (kind 'bin'). Tệp còn lại xử lý như văn bản UTF-8 (gỡ chú thích, lưới nội dung) —
// tệp không phải UTF-8 hợp lệ mà thiếu ở đây thì planBuild TỪ CHỐI (không lặng lẽ làm hỏng). GLB đi đường riêng (kind 'glb').
export const BINARY_EXT = /\.(?:woff2?|ttf|otf|eot|png|jpe?g|webp|gif|avif|ico|bmp|ktx2|basis|wasm|bin|mp3|ogg|wav|m4a|mp4|webm|zip|gz|br)$/i;
const PROVENANCE_ALL = new RegExp(PROVENANCE.source, 'gi');
const lineOf = (src, idx) => src.slice(0, idx).split('\n').length;

// ---------- Chữ giống BIỂN HIỆU trong mã (tên cửa hàng thật đọc từ ảnh pano — quy tắc chủ dự án 21/10/2026) ----------
// js/shopsigns.js được kiểm chặt riêng (mọi chữ phải là từ chung). Các tệp mã khác (world.js vẽ biển bằng dlSign/w5Sign/
// hbSign/lnBoard, bảng SHOWROOMS/ROW…) cũng mang chữ biển: mọi CHUỖI trong .js/.html "giống chữ biển" (≥ 3 chữ cái, KHÔNG
// có chữ thường, có chữ có dấu/ngoài ASCII hoặc có khoảng trắng; không phải template có ${}) phải là: từ chung/địa danh
// (sign_generic.mjs isAllowedSignText), hoặc cụm chủ dự án duyệt (manifest "signTextAllowed"), hoặc đã có trong
// tools/pages_sign_baseline.json (băm — danh sách ĐÃ BIẾT chờ gỡ, chỉ được THU NHỎ: --sign-baseline). Chuỗi MỚI khác → TỪ CHỐI.
export const normSign = (t) => String(t).normalize('NFC').replace(/\s+/g, ' ').trim();
export const signHash = (t) => createHash('sha1').update(normSign(t)).digest('hex').slice(0, 12);
const STR_RE = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\\n]|\\.)*)`/g;
// Whole SVG path strings only: decimal numbers, no exponent or text suffix.
export function isPathData(t) {
  if (typeof t !== 'string' || !/^[Mm]/.test(t)) return false;
  const token = /[MLHVCSQTAZmlhvcsqtaz]|[-+]?(?:\d+\.?\d*|\.\d+)/y;
  let i = 0, numbers = 0, needsNumber = false, previousNumber = false;
  while (i < t.length) {
    const beforeSpace = i;
    while (t[i] === ' ' || t[i] === ',') i++;
    if (i === t.length) break;
    token.lastIndex = i;
    const m = token.exec(t);
    if (!m) return false;
    if (/^[A-Za-z]/.test(m[0])) {
      if (needsNumber) return false;
      needsNumber = !/^[Zz]$/.test(m[0]);
      previousNumber = false;
    } else {
      if (previousNumber && i === beforeSpace && !/^[+-]/.test(m[0])) return false;
      numbers++;
      needsNumber = false;
      previousNumber = true;
    }
    i = token.lastIndex;
  }
  return numbers >= 4 && !needsNumber;
}
function pathDataLiterals(src, shipped = null) {
  const out = [];
  for (const line of src.split('\n')) for (const m of line.matchAll(STR_RE)) {
    const raw = m[1] ?? m[2] ?? m[3];
    if (shipped != null && !shipped.includes(raw.replace(/\\(['"`\\])/g, '$1'))) continue;
    const t = normSign(raw);
    if (isPathData(t)) out.push(t);
  }
  return out;
}
export function signLikeLiterals(src, shipped = null) {
  const out = [];
  for (const line of src.split('\n')) {
    for (const m of line.matchAll(STR_RE)) {
      const raw = m[1] ?? m[2] ?? m[3];
      // shipped: bản phát hành (đã gỡ chú thích, một dòng) — quét theo dòng trên MÃ GỐC rồi chỉ giữ chuỗi CÒN trong bản phát hành
      // (chuỗi trong chú thích đã bị gỡ; quét trực tiếp bản một dòng dễ ghép nhầm dấu nháy qua regex như /MCDONALD'?S/)
      if (shipped != null && !shipped.includes(raw.replace(/\\(['"`\\])/g, '$1'))) continue;
      const t = normSign(raw);
      if (isPathData(t)) continue;
      if (t.includes('${')) continue;
      if ((t.match(/\p{L}/gu) || []).length < 3) continue;
      if (/\p{Ll}/u.test(t)) continue;
      if (!/[^\x00-\x7f]/.test(t) && !/\s/.test(t)) continue;
      out.push(t);
    }
  }
  return out;
}
// Chữ đưa THẲNG vào hàm vẽ biển (tên hàm kết thúc Sign/Board/Band/Banner: dlSign, w2Sign, v6Board, lnBoard, s3Band…; đối số
// chuỗi đầu tiên, có thể sau một biến như `g`) — quét MỌI kiểu chữ: 'Fan Shop', 'anhtran design', 'A B 3' lọt quy tắc in hoa ở
// trên (vòng sửa 1, 21/10/2026). Bỏ mã màu '#…', template có ${}, < 2 chữ cái. Chấp nhận cả dạng IN HOA của chữ (biển vẽ in hoa).
const SIGN_CALL_RE = /\b[A-Za-z0-9_$]*(?:Sign|Board|Band|Banner)\s*\(\s*(?:[A-Za-z_$][\w$.]*\s*,\s*)?(['"`])((?:(?!\1)[^\\\n]|\\.)*)\1/g;
export function signCallLiterals(src, shipped = null) {
  const out = [];
  for (const line of src.split('\n')) {
    for (const m of line.matchAll(SIGN_CALL_RE)) {
      if (shipped != null && !shipped.includes(m[2].replace(/\\(['"`\\])/g, '$1'))) continue;
      const t = normSign(m[2]);
      if (isPathData(t)) continue;
      if (t.includes('${') || t.startsWith('#')) continue;
      if ((t.match(/\p{L}/gu) || []).length < 2) continue;
      out.push(t);
    }
  }
  return out;
}
const sourceSignOk = (t, rules) => rules.publicPlaces === undefined ? isAllowedSignText(t) : GENERIC_SIGN_WORDS.has(t) || rules.publicPlaces.has(normalizePlace(t));
const globalSignOk = (t, rules) => sourceSignOk(t, rules) || rules.signTextAllowed?.has(t);
const signOk = (p, t, rules) => globalSignOk(t, rules) || rules.signTextScoped?.get(p)?.has(t);
const signCallOk = (p, t, rules) => signOk(p, t, rules) || globalSignOk(t.toLocaleUpperCase('vi'), rules);
// Chuỗi giống chữ biển chưa duyệt của MỘT tệp → { known: [chuỗi có trong baseline], fresh: [chuỗi mới] } (không trùng)
export function signFindings(p, src, rules, shipped = null, context = null) {
  const base = (rules.signBaseline || new Map()).get(p) || new Set();
  const known = new Set(), fresh = new Set();
  context ||= classifySourceText({path: p, source: src, publicPlaces: rules.publicPlaces, modules: rules.sourceModules});
  // Raw helpers remain lexical APIs. Relief belongs only to a particular span;
  // another occurrence of the same text (or a flow into a sign) is still checked.
  const norm = t => normSign(t);
  for (const t of signLikeLiterals(src, shipped)) {
    const occurrences = context.records.filter(r => norm(r.text) === t);
    if (occurrences.length && occurrences.every(r => r.nonSign)) continue;
    if (signOk(p, t, rules)) continue;
    (base.has(signHash(t)) ? known : fresh).add(t);
  }
  if (/\.html?$/i.test(p)) for (const record of context.records) {
    const t = norm(record.text);
    if (record.nonSign || (t.match(/\p{L}/gu) || []).length < 3 || /\p{Ll}/u.test(t) || !/[^\x00-\x7f]|\s/.test(t) || signOk(p, t, rules)) continue;
    (base.has(signHash(t)) ? known : fresh).add(t);
  }
  // Keep the old direct-call coverage, including unsupported source forms.
  for (const t of signCallLiterals(src, shipped)) {
    if (known.has(t) || signCallOk(p, t, rules)) continue;
    (base.has(signHash(t)) ? known : fresh).add(t);
  }
  for (const record of context.signs) {
    // Original-source flow is authoritative: minification may fold constants.
    // Unknown/escaped inputs cannot be approved by a textual allow entry.
    if (record.unknown) continue; // checkContent reports unresolved sinks with locations.
    const t = norm(record.text);
    if (signCallOk(p, t, rules)) continue;
    (base.has(signHash(t)) ? known : fresh).add(t);
  }
  return { known: [...known], fresh: [...fresh] };
}

// p: đường dẫn, src: nội dung văn bản → { errors: [], provenance: số lần nhắc (tệp đã duyệt) | 0, signKnown: số chữ biển đã biết }
// src: bản PHÁT HÀNH (đã gỡ chú thích); orig: mã gốc (quét chữ biển theo dòng, lọc theo src) — mặc định = src
export function checkContent(p, src, rules, orig = null) {
  return checkReleaseContent(p, src, rules, orig, null);
}
function checkReleaseContent(p, src, rules, orig, checkedInputs) {
  const errors = [];


  for (const d of CONTENT_DENY) {
    const m = d.re.exec(src);
    if (m) errors.push(`${p}:${lineOf(src, m.index)}: nội dung bị CẤM (${d.why})`);
  }
  const hits = [...src.matchAll(PROVENANCE_ALL)];
  // For linked code the checked module paths own the same exact phrases.
  // Cap each allowance at its actual occurrences in those checked inputs.
  const phrases = policy => {
    if (!checkedInputs) return policy?.get(p) ?? [];
    const limits = new Map();
    for (const [file, source] of checkedInputs) for (const row of policy?.get(file) ?? []) {
      const count = Math.min(row.maxHits, source.split(row.text).length - 1);
      limits.set(row.text, (limits.get(row.text) ?? 0) + count);
    }
    return [...limits].map(([text, maxHits]) => ({text, maxHits}));
  };
  const tokens = phrases(rules.provenanceAck);
  const authTokens = phrases(rules.authenticationAllowed);
  const spans = [];   // vùng của từng cụm đã duyệt
  for (const t of [...tokens, ...authTokens]) {
    let n = 0;
    for (let i = src.indexOf(t.text); i >= 0; i = src.indexOf(t.text, i + 1)) { spans.push([i, i + t.text.length]); n++; }
    if (n > t.maxHits) errors.push(`${p}: cụm '${t.text}' có ${n} lần > maxHits ${t.maxHits} đã duyệt trong pages_manifest.json ${authTokens.includes(t) ? 'authenticationAllowed' : 'provenanceAcknowledged'} — chỉ nâng khi chủ dự án duyệt`);
  }
  const bad = hits.filter((h) => !spans.some(([a, b]) => h.index >= a && h.index + h[0].length <= b));
  if (bad.length) {
    const h = bad[0];
    errors.push(`${p}:${lineOf(src, h.index)}: còn chữ '${h[0]}' trong tệp phát hành SAU khi gỡ chú thích (${bad.length} lần; gần: …${src.slice(Math.max(0, h.index - 40), h.index + 40).replace(/\s+/g, ' ')}…) — "audit/", "Street View", "Google" không được phát hành (ghi chú nguồn để trong chú thích; đổi tên khoá/chuỗi). Chỉ cụm ghi công giấy phép chủ dự án duyệt mới vào pages_manifest.json provenanceAcknowledged.`);
  }
  const provenance = hits.filter(h => tokens.some(t => {
    const i = src.lastIndexOf(t.text, h.index);
    return i >= 0 && h.index + h[0].length <= i + t.text.length;
  })).length;
  if (p === 'js/shopsigns.js') {
    const m = src.match(/SHOP_SIGNS\s*=\s*(\[[\s\S]*\])\s*;/);
    let arr = null;
    // esbuild in số gọn (-.785) → thêm 0 cho JSON
    try { arr = m && JSON.parse(m[1].replace(/([[,:-])\.(\d)/g, '$10.$2')); } catch (e) { arr = null; }
    if (!Array.isArray(arr)) errors.push(`${p}: không đọc được SHOP_SIGNS (đổi dạng? cập nhật build_pages checkContent)`);
    else {
      const bad = [...new Set(arr.map((e) => e[3]).filter((t) => !sourceSignOk(t, rules)))];
      if (bad.length) errors.push(`${p}: ${bad.length} chữ biển hiệu KHÔNG phải từ chung (tên kinh doanh thật?): ${bad.slice(0, 5).join(' | ')} — chạy lại node tools/pano_loop/gen_shopsigns.mjs`);
    }
  }
  let signKnown = 0;
  if (!checkedInputs && /\.(js|html)$/.test(p)) {
    const source = orig ?? src;
    const context = classifySourceText({path: p, source, publicPlaces: rules.publicPlaces, modules: rules.sourceModules});
    const sf = signFindings(p, source, rules, orig != null ? src : null, context);
    for (const finding of [...context.errors, ...context.signs.filter(s => s.unknown)]) {
      errors.push(`${p}:${finding.line}:${finding.column}: source-context: ${finding.reason}`);
    }
    signKnown = sf.known.length;
    if (sf.fresh.length) errors.push(`${p}: ${sf.fresh.length} chữ MỚI giống chữ biển hiệu nhưng KHÔNG phải từ chung: ${sf.fresh.slice(0, 6).map((t) => `'${t}'`).join(' | ')} — biển hiệu chỉ dùng TỪ CHUNG theo loại (tools/pano_loop/sign_generic.mjs), không tên cửa hàng/người thật. Nếu là từ chung/khẩu hiệu/địa danh công cộng: thêm vào tools/pages_manifest.json "signTextAllowed".`);
  }
  return { errors, provenance, signKnown };
}

// ---------- GỠ CHÚ THÍCH khỏi tệp phát hành (chủ dự án 21/10/2026) ----------
// Dữ liệu dẫn xuất (số tầng, màu tường, cây, vật thể theo góc nhìn: sự kiện, không phải ảnh) được giữ; ghi chú nguồn ("Street
// View", "Google", pano, audit/, C:/Users) KHÔNG được phát hành → gỡ MỌI chú thích bằng bộ phân tích thật (esbuild transform
// từng tệp: ESM vào → ESM ra, không gộp, charset utf8 giữ nguyên chữ có dấu; chỉ allowlist quest bên dưới rút gọn biến nội bộ). lib/ giữ chú thích giấy phép
// (`/*!`, `@license`, `@preserve` — legalComments 'inline'); js/, sw.js, Worker: gỡ hết. HTML: gỡ <!-- --> và chú thích trong
// <script>/<style> nội tuyến (importmap/JSON giữ nguyên). CSS: gỡ hết. esbuild ghim phiên bản trong tools/qa/package.json.
let _esbuild = null;
function esbuild() {
  if (_esbuild) return _esbuild;
  const req = createRequire(path.join(path.dirname(fileURLToPath(import.meta.url)), 'qa', 'package.json'));
  try { _esbuild = req('esbuild'); } catch (e) { throw new Error('Thiếu esbuild (gỡ chú thích bản phát hành): cd tools/qa && npm ci'); }
  return _esbuild;
}
const keepLegal = (p) => p.startsWith('lib/');
// Quest-only ESM compression. Keep the graphics/vehicle/map release transformation unchanged.
const QUEST_COMPACT = new Set([
  'js/dot3q.js', 'js/i18n_dot3q.js', 'js/onboarding3.js', 'js/passport3.js',
  'js/quest3_adapters.js', 'js/quest3_solo.js', 'js/quest_mapbridge.js',
  'js/shared/jobs3.js', 'js/shared/quest3.js', 'js/shared/quest3_catalog.js',
  'js/shared/tutorial3_practice.js', 'js/ui/onboarding3.js', 'js/ui/questbook3.js',
  'js/ui/tutorial3_practice.js',
]);
function tx(p, src, loader, legal) {
  try {
    const compact = QUEST_COMPACT.has(p);
    return esbuild().transformSync(src, { loader, charset: 'utf8', legalComments: legal ? 'inline' : 'none', minifyWhitespace: true,
      ...(compact ? { minifySyntax: true, minifyIdentifiers: true, format: 'esm' } : {}), target: 'esnext', logLevel: 'silent' }).code;
  } catch (e) {
    const m = (e.errors && e.errors[0]) || {};
    throw new Error(`${p}: esbuild không đọc được (${m.text || e.message}${m.location ? ` dòng ${m.location.line}` : ''}) — không thể gỡ chú thích, không dựng`);
  }
}
// HTML: quét tuần tự (không regex trên toàn tệp): <!-- … --> bỏ; <script>/<style> → nội dung qua esbuild (js/css); importmap/
// application/json giữ nguyên (JSON không có chú thích; kiểm JSON.parse). Chú thích nằm trong giá trị thuộc tính: không có trong repo.
export function stripHtml(p, src) {
  let out = '', i = 0;
  const open = /<(script|style)\b([^>]*)>/iy;
  while (i < src.length) {
    if (src.startsWith('<!--', i)) {
      const e = src.indexOf('-->', i + 4);
      if (e < 0) throw new Error(`${p}: chú thích <!-- không đóng`);
      i = e + 3;
      continue;
    }
    open.lastIndex = i;
    const m = src[i] === '<' ? open.exec(src) : null;
    if (!m) { out += src[i++]; continue; }
    const tag = m[1].toLowerCase(), attrs = m[2], bodyStart = i + m[0].length;
    const close = src.toLowerCase().indexOf('</' + tag, bodyStart);
    if (close < 0) throw new Error(`${p}: <${tag}> không đóng`);
    const body = src.slice(bodyStart, close);
    let nb = body;
    if (tag === 'style') nb = body.trim() ? '\n' + tx(p, body, 'css', false) : body;
    else if (/type\s*=\s*["']?(?:importmap|application\/(?:ld\+)?json)/i.test(attrs)) {
      try { JSON.parse(body); } catch (e) { throw new Error(`${p}: <script ${attrs.trim()}> không phải JSON hợp lệ`); }
    } else if (body.trim()) nb = '\n' + tx(p, body, 'js', false);
    out += m[0] + nb;
    i = close;
  }
  return out;
}
// Bản phát hành của một tệp văn bản + bản dùng cho LƯỚI nội dung (lib/: không có cả chú thích giấy phép — chữ "Google" trong
// giấy phép bên thứ ba được phép, trong mã thì không). Tệp khác (json, tệp sinh) giữ nguyên.
export function releaseText(p, src) {
  if (/\.(?:m?js)$/i.test(p)) {
    const out = tx(p, src, 'js', keepLegal(p));
    return { out, check: keepLegal(p) ? tx(p, src, 'js', false) : out };
  }
  if (/\.css$/i.test(p)) { const out = tx(p, src, 'css', false); return { out, check: out }; }
  if (/\.html?$/i.test(p)) { const out = stripHtml(p, src); return { out, check: out }; }
  return { out: src, check: src };
}

// ---------- Đồ thị tham chiếu (import / Worker / src / href) ----------
// Bỏ dòng chú thích (// … đầu dòng, * … trong khối /** */): ví dụ trong chú thích như `import('./js/assets.js')` không được tính.
// KHÔNG gỡ khối /* */ theo regex — chuỗi kiểu '/assets/*' sẽ nuốt mất mã thật.
const stripComments = (src) => src.split('\n').map((l) => (/^\s*(?:\/\/|\*|\/\*)/.test(l) ? '' : l)).join('\n');
function jsRefs(src) {
  const s = stripComments(src), out = [];
  // Parse real import/export edges; documentation strings are not module imports.
  const meta = esbuild().buildSync({ stdin: { contents: src }, write: false,
    metafile: true, format: 'esm', platform: 'browser', logLevel: 'silent' }).metafile;
  for (const output of Object.values(meta.outputs))
    for (const edge of output.imports) out.push({ spec: edge.path, kind: edge.kind });
  // A trailing slash denotes a base URL, not an asset fetched by the caller.
  for (const m of s.matchAll(/new\s+URL\(\s*(['"])([^'"\n]+)\1\s*,\s*import\.meta\.url/g)) if (!m[2].endsWith('/')) out.push({ spec: m[2] }); // Worker/asset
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
// files: Map(path → string nội dung, chỉ .js/.html) ; all: Set mọi đường dẫn trong bản dựng → { missing: [], reached: Set, nodeOnly: [] }
export function checkRefs(files, all) {
  const missing = [], reached = new Set(), nodeOnly = new Map();
  let imports = {};
  for (const [p, src] of files) if (p.endsWith('.html')) { const h = htmlRefs(src); if (h.importmap === 'bad') missing.push(`${p}: importmap hỏng`); else if (h.importmap) imports = { ...imports, ...h.importmap }; }
  const resolve = (from, spec, attr, kind) => {
    if (/^(?:https?:|data:|blob:|mailto:|#|javascript:)/i.test(spec)) return null;
    let s = spec;
    if (attr && !/^[./]/.test(s)) s = './' + s;   // src/href của HTML: luôn tương đối theo trang
    if (!/^[./]/.test(s)) {   // bare specifier của module → importmap
      const nodeEdge = isBuiltin(spec) && (kind === 'require-call' || kind === 'dynamic-import');
      const key = Object.keys(imports).filter((k) => (k.endsWith('/') ? s.startsWith(k) : s === k)).sort((a, b) => b.length - a.length)[0];
      // Explicit importmap mappings still resolve and must ship their targets.
      if (!key && nodeEdge) {
        nodeOnly.set(JSON.stringify([from, spec, kind]), { from, spec, kind });
        return null;
      }
      if (!key) return { bad: `bare specifier '${spec}' không có trong importmap` };
      s = imports[key] + s.slice(key.length);
      from = 'index.html';
    }
    const base = s.startsWith('/') ? '' : path.posix.dirname(from);
    let r = path.posix.join(base, s.split(/[?#]/)[0]);
    if (r === '.' || r.endsWith('/')) r = path.posix.join(r, 'index.html');
    return { path: path.posix.normalize(r).replace(/^\/+/, '') };
  };
  const specsByFile = new Map();
  const specsFor = (p, src) => {
    if (!specsByFile.has(p)) {
      if (p.endsWith('.html')) { const h = htmlRefs(src); specsByFile.set(p, [...h.attrs.map(x => [x, true]), ...h.modules.map(x => [x.spec, false, x.kind])]); }
      else specsByFile.set(p, jsRefs(src).map(x => [x.spec, false, x.kind]));
    }
    return specsByFile.get(p);
  };
  const isTestPath = p => /^tests(?:\/|$)/i.test(p || '');
  // Inspect every shipped module, including modules unreachable from HTML.
  // An exact include of the target cannot authorize a QA fixture reference.
  for (const [p, src] of files) for (const [spec, attr, kind] of specsFor(p, src)) {
    const r = resolve(p, spec, attr, kind);
    if (isTestPath(r?.path)) missing.push(`${p} → ${spec} (${r.path}) tham chiếu tests/ bị CẤM trong bản phát hành`);
  }
  const queue = [...files.keys()].filter((p) => p.endsWith('.html'));
  for (const p of queue) reached.add(p);
  while (queue.length) {
    const p = queue.shift();
    const src = files.get(p);
    if (src == null) continue;
    for (const [spec, attr, kind] of specsFor(p, src)) {
      const r = resolve(p, spec, attr, kind);
      if (!r) continue;
      if (r.bad) { missing.push(`${p}: ${r.bad}`); continue; }
      if (isTestPath(r.path)) continue; // already refused above, even if its target exists
      if (!all.has(r.path)) { missing.push(`${p} → ${spec} (${r.path}) không có trong bản dựng`); continue; }
      if (!reached.has(r.path)) { reached.add(r.path); if (files.has(r.path)) queue.push(r.path); }
    }
  }
  return { missing, reached, nodeOnly: [...nodeOnly].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([, edge]) => edge) };
}

// ---------- Tệp sinh ----------
export function rewriteSiteUrls(src, site) {
  if (!site?.url) return src;
  const url = new URL(site.url);
  return src.replaceAll('https://phocang.app/', url.href)
    .replaceAll('PHOCANG.APP', url.host.toUpperCase())
    // Keep approved service subdomains (for example status.phocang.app) intact;
    // only rewrite the bare site host when producing the active Pages origin.
    .replace(/(?<![.\w@-])phocang\.app/g, url.host);
}
function ui3Head(prefix = '') { return `<script src="${prefix}js/ui3/theme.js"></script><link rel="stylesheet" href="${prefix}css/ui3/tokens.css"><link rel="stylesheet" href="${prefix}css/ui3/components.css">`; }
export function soloPage(kind, options = {}) {
  const branded = typeof options === 'boolean' ? options : options.branded !== false;
  const ui3 = typeof options === 'object' && options.ui3;
  // Historical commits and standalone fixtures can predate the F3 bundle.
  if (!branded) return `<!doctype html><html lang="vi"><head><meta charset="utf-8">${ui3 ? ui3Head() : ''}<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Phố Cảng</title><link rel="icon" href="assets/brand/favicon.png"><link rel="stylesheet" href="css/demo.css"></head><body class="demo-page"><main></main><script type="module">import {renderDemoPage} from './js/demo.js';renderDemoPage('${kind}');</script></body></html>`;
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Phố Cảng</title>${brandHead()}${ui3Head()}<link rel="stylesheet" href="css/demo.css"><link rel="stylesheet" href="css/ui3/fonts.css"><link rel="stylesheet" href="css/ui3/brand.css"></head><body class="demo-page"><header><a class="u3-brand-lockup" href="./" aria-label="Phố Cảng — trang đầu"><img src="assets/brand/mark-128.webp" width="72" height="72" alt=""><span class="u3-brand-name">Phố <span>Cảng</span></span></a></header><main></main><script type="module">import {renderDemoPage} from './js/demo.js';renderDemoPage('${kind}');</script></body></html>`;
}
export const ASSET_REVALIDATE = 'public, max-age=0, must-revalidate';
export const AUDIO_IMMUTABLE = 'public, max-age=31536000, immutable';

function headerRules(text) {
  const rules = []; let rule;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    if (!/^\s/.test(line)) { rule = { pattern: line.trim(), values: [], detach: [] }; rules.push(rule); }
    else if (rule) {
      const value = line.trim();
      if (value.startsWith('! ')) rule.detach.push(value.slice(2).trim().toLowerCase());
      else {
        const colon = value.indexOf(':');
        if (colon > 0) rule.values.push([value.slice(0, colon).toLowerCase(), value.slice(colon + 1).trim()]);
      }
    }
  }
  return rules;
}
function matchingHeaderValues(rules, urlPath) {
  const values = new Map(), detached = new Set();
  const pathname = urlPath.split(/[?#]/)[0];
  for (const rule of rules) {
    const pattern = rule.pattern.split(/(\*|:[A-Za-z_][A-Za-z0-9_]*)/).map(part =>
      part === '*' ? '.*' : part.startsWith(':') ? '[^/]+' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('');
    if (!new RegExp('^' + pattern + '$').test(pathname)) continue;
    for (const [name, value] of rule.values) {
      if (!values.has(name)) values.set(name, []);
      values.get(name).push(value);
    }
    for (const name of rule.detach) detached.add(name);
  }
  for (const name of detached) values.delete(name);
  return values;
}

// Cloudflare combines every matching rule. Keep the underlying values separate
// for validation: commas inside one Cache-Control value are directives, not rules.
export function effectiveHeaders(headersText, urlPath) {
  return Object.fromEntries([...matchingHeaderValues(headerRules(headersText), urlPath)].map(([name, values]) => [name, values.join(', ')]));
}
export function releaseHeaderErrors(headersText, plan, audioManifest) {
  const errors = [], rules = headerRules(headersText), audio = new Map();
  if (rules.length > 100) errors.push(`Cache-Control: _headers has ${rules.length} rules (maximum 100)`);
  for (const [i, line] of headersText.split(/\r?\n/).entries())
    if (line.length > 2000) errors.push(`Cache-Control: _headers line ${i + 1} has ${line.length} characters (maximum 2000)`);
  for (const entry of audioManifest?.entries || []) for (const variant of ['full', 'lite']) {
    const meta = entry[variant];
    if (meta?.path && /^[a-f0-9]{64}$/.test(meta.sha256 || '')) audio.set(meta.path, meta);
  }
  for (const file of plan) {
    if (!/^assets(?:_lite)?\//.test(file.path)) continue;
    const values = matchingHeaderValues(rules, '/' + file.path).get('cache-control') || [];
    if (values.length !== 1) errors.push(`Cache-Control: ${file.path} resolves to ${values.length} values (expected 1)`);
    const isAudio = /^assets(?:_lite)?\/audio\//.test(file.path);
    const expected = isAudio ? AUDIO_IMMUTABLE : ASSET_REVALIDATE;
    if (values.length === 1 && values[0] !== expected) errors.push(`Cache-Control: ${file.path} expected ${expected}, got ${values[0]}`);
    if (isAudio) {
      const meta = audio.get(file.path);
      if (!meta || file.content == null) errors.push(`Cache-Control: unverified audio ${file.path} (catalog path + sha256 required)`);
      else if (Buffer.byteLength(file.content) !== meta.bytes || createHash('sha256').update(file.content).digest('hex') !== meta.sha256)
        errors.push(`Cache-Control: audio ${file.path} does not match catalog bytes/sha256`);
    }
  }
  return errors;
}

export function makeHeaders(files) {
  // Không đặt CSP script/connect: game tạo Worker từ Blob (assets.js, landuse.js, roadtex.js), importmap nội tuyến, và nối
  // WebSocket/HTTP tới máy chủ game do người chơi chọn (?server=) — CSP chặt sẽ làm hỏng. Không đặt COEP (chặn tài nguyên
  // khác origin). Asset rules must not overlap: Cloudflare joins duplicate headers.
  const assetRules = files === undefined ? [
    '/assets/*', '  Cache-Control: public, max-age=0, must-revalidate',
    '/assets_lite/*', '  Cache-Control: public, max-age=0, must-revalidate',
  ] : ['assets', 'assets_lite'].flatMap(root => {
    const subdirs = [...new Set([...files].filter(file => file.startsWith(root + '/'))
      .map(file => file.slice(root.length + 1).split('/')).filter(parts => parts.length > 1).map(parts => parts[0]))].sort();
    return [`/${root}/:name`, '  Cache-Control: ' + ASSET_REVALIDATE,
      ...subdirs.flatMap(subdir => [`/${root}/${subdir}/*`, '  Cache-Control: ' + (subdir === 'audio' ? AUDIO_IMMUTABLE : ASSET_REVALIDATE)])];
  });
  return [
    '/*',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  X-Frame-Options: SAMEORIGIN',
    '  Cross-Origin-Opener-Policy: same-origin',
    '  Permissions-Policy: camera=(), microphone=(self), geolocation=(), payment=(), usb=()',  // mic: thoại Hội/nhóm (quyết định demo 'mic bật')
    '  X-Robots-Tag: noindex, nofollow',
    ...assetRules,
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
// Thử kín (chủ dự án 21/10/2026): không cho máy tìm kiếm lập chỉ mục — robots.txt + X-Robots-Tag mọi đường dẫn (_headers).
export const ROBOTS_TXT = 'User-agent: *\nDisallow: /\n';
const PAGE_404 = '<!DOCTYPE html>\n<html lang="vi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
  + '<title>Không tìm thấy — Phố Cảng</title>' + brandHead('/') + ui3Head('/')
  + '<link rel="stylesheet" href="/css/demo.css"><link rel="stylesheet" href="/css/ui3/tokens.css"><link rel="stylesheet" href="/css/ui3/fonts.css"><link rel="stylesheet" href="/css/ui3/brand.css"></head><body class="demo-page">'
  + '<header><a class="u3-brand-lockup" href="/" aria-label="Phố Cảng — trang đầu"><img src="/assets/brand/mark-128.webp" width="72" height="72" alt=""><span class="u3-brand-name">Phố <span>Cảng</span></span></a></header>'
  + '<main><h1>Không tìm thấy trang này.</h1><p><a href="/">Vào Phố Cảng</a></p></main></body></html>\n';
// buildPages also supports small standalone repositories without the game brand bundle.
// The game always selects PAGE_404 because its release allowlist includes the F3 mark.
const BASIC_404 = '<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Không tìm thấy — Phố Cảng</title></head><body><h1>Không tìm thấy trang này.</h1><a href="/">Vào Phố Cảng</a></body></html>\n';

// ---------- Git ----------
const gitRun = (repo, args, opts = {}) => execFileSync('git', ['-C', repo, ...args], { maxBuffer: 256 * MiB, ...opts });
const gitText = (repo, args) => gitRun(repo, args, { encoding: 'utf8' }).trim();
// Catalog payloads remain Buffers in the public plan. Bound the temporary Git
// output and the backing allocations retained by those Buffers independently
// of the total catalog size, including cat-file's header and trailing newline.
// A single larger blob is read alone (one blob is the unavoidable working set).
const CATALOG_BATCH_BYTES = 8 * MiB;
// Source/output consumers finish each batch before starting the next Git read.
// Include the protocol framing in the bound, just as for catalog payloads.
function readBlobBatches(repo, entries, visit) {
  let start = 0;
  while (start < entries.length) {
    let end = start, framedBytes = 0;
    while (end < entries.length) {
      const e = entries[end];
      const bytes = e.size + e.oid.length + ' blob '.length + String(e.size).length + 2;
      if (framedBytes + bytes > CATALOG_BATCH_BYTES) break;
      framedBytes += bytes; end++;
    }
    const raw = end === start;
    if (raw) end++;
    const batch = entries.slice(start, end);
    let blobs = gitRun(repo, raw ? ['cat-file', 'blob', batch[0].oid] : ['cat-file', '--batch'], {
      input: raw ? undefined : batch.map(e => `${e.oid}\n`).join(''),
    });
    try {
      let offset = 0;
      for (const e of batch) {
        const headerEnd = raw ? -1 : blobs.indexOf(10, offset);
        const match = raw ? null : blobs.subarray(offset, headerEnd).toString().match(/^([0-9a-f]+) blob (\d+)$/);
        const from = raw ? 0 : headerEnd + 1, to = from + e.size;
        if (raw ? blobs.length !== e.size : headerEnd < 0 || !match || match[1] !== e.oid ||
            Number(match[2]) !== e.size || to >= blobs.length || blobs[to] !== 10) {
          throw new Error(`Git blob header mismatch: ${e.path}`);
        }
        visit(e, blobs.subarray(from, to));
        offset = raw ? to : to + 1;
      }
      if (offset !== blobs.length) throw new Error(`Git blob header mismatch: ${batch.at(-1).path}`);
    } finally { blobs = null; }
    start = end;
  }
}
function readCatalogBlobs(repo, catalogs, errors) {
  const loaded = new Set();
  if (!catalogs.some(c => c.entries.length)) return loaded;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-pages-catalog-'));
  try {
    const batches = [];
    // Spawn Git before retaining payloads: a fork can briefly inherit the
    // parent's resident catalog pages even though exec immediately replaces it.
    // Spooling also avoids execFileSync's additional concatenated stdout copy.
    for (const catalog of catalogs) {
      let start = 0;
      while (start < catalog.entries.length) {
        let end = start, framedBytes = 0;
        while (end < catalog.entries.length) {
          const e = catalog.entries[end];
          const bytes = e.size + e.oid.length + ' blob '.length + String(e.size).length + 2;
          if (framedBytes + bytes > CATALOG_BATCH_BYTES) break;
          framedBytes += bytes; end++;
        }
        const raw = end === start;
        if (raw) end++;
        const entries = catalog.entries.slice(start, end), file = path.join(dir, String(batches.length));
        const fd = fs.openSync(file, 'wx', 0o600);
        try {
          gitRun(repo, raw ? ['cat-file', 'blob', entries[0].oid] : ['cat-file', '--batch'], {
            input: raw ? undefined : entries.map(e => `${e.oid}\n`).join(''), stdio: ['pipe', fd, 'pipe'],
          });
        } finally { fs.closeSync(fd); }
        batches.push({ catalog, entries, file, raw }); start = end;
      }
    }
    const failed = new Set();
    for (const { catalog, entries, file, raw } of batches) {
      if (failed.has(catalog)) continue;
      const blobs = fs.readFileSync(file);
      let offset = 0;
      for (const e of entries) {
        const headerEnd = raw ? -1 : blobs.indexOf(10, offset);
        const match = raw ? null : blobs.subarray(offset, headerEnd).toString().match(/^([0-9a-f]+) blob (\d+)$/);
        const start = raw ? 0 : headerEnd + 1, end = start + e.size;
        if (raw ? blobs.length !== e.size : headerEnd < 0 || !match || match[1] !== e.oid ||
            Number(match[2]) !== e.size || end >= blobs.length || blobs[end] !== 10) {
          errors.push(`${catalog.label} blob header mismatch: ${e.path}`); failed.add(catalog); break;
        }
        if (catalog.visit(e, blobs.subarray(start, end)) !== false) loaded.add(e);
        offset = end + 1;
      }
      fs.rmSync(file);
    }
    return loaded;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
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

// tools/pages_sign_baseline.json: { files: { "js/brands.js": ["<sha1 12 hex>", …] } } — chữ giống biển hiệu ĐÃ BIẾT (chưa phải
// từ chung). 21/10/2026: tên thật trong world.js đã gỡ hết → chỉ còn token thương hiệu của DANH SÁCH CHẶN js/brands.js (dùng để
// PHÁT HIỆN, không vẽ lên biển). Chỉ lưu BĂM (không chép lại tên thật). Chỉ được THU NHỎ.
export const SIGN_BASELINE_PATH = 'tools/pages_sign_baseline.json';
export function parseSignBaseline(j) {
  const m = new Map();
  for (const [f, hs] of Object.entries((j && j.files) || {})) m.set(f, new Set(hs));
  return m;
}
// Baseline mới từ kế hoạch dựng: có baseline cũ → GIAO (chỉ bỏ băm không còn trong mã, không bao giờ thêm); chưa có → khởi tạo.
export function nextSignBaseline(old, signLiterals) {
  const files = {};
  const oldMap = old ? parseSignBaseline(old) : null;
  for (const f of Object.keys(signLiterals).sort()) {
    let hs = [...new Set(signLiterals[f].map(signHash))];
    if (oldMap) hs = hs.filter((h) => (oldMap.get(f) || new Set()).has(h));
    if (hs.length) files[f] = hs.sort();
  }
  return files;
}

// Lập kế hoạch (không ghi đĩa): mọi kiểm tra chạy ở đây.
export function planBuild({ repo = repoRoot(), commit = 'HEAD', manifest = null, targetProject = null, signBaseline = null, date = new Date(), withCityx = false, entryV2 = false } = {}) {
  const sha = gitText(repo, ['rev-parse', '--verify', commit + '^{commit}']);
  const tree = lsTree(repo, sha);
  const byPath = new Map(tree.map((e) => [e.path, e]));
  const shown = new Map(), sourceBlobs = new Map();
  const show = (p) => {
    const e = byPath.get(p);
    if (!e) throw new Error(`${p} không có trong commit ${sha.slice(0, 7)}`);
    if (!shown.has(e.oid)) {
      const raw = sourceBlobs.get(e.oid) || gitRun(repo, ['cat-file', 'blob', e.oid]);
      sourceBlobs.set(e.oid, raw);
      shown.set(e.oid, raw.toString('utf8'));
    }
    return shown.get(e.oid);
  };
  if (!manifest) manifest = JSON.parse(show('tools/pages_manifest.json'));
  // CITYX is deliberately absent from the release allowlist. QA may opt in
  // locally, but the default release plan can never copy its cells.
  if (withCityx) manifest = { ...manifest, include: [...(manifest.include || []), {
    glob: 'content/cityx/*.{json,gz,txt}',
    why: 'QA-only CITYX licensed footprint and road cells; never enabled for release'
  }] };
  const site = manifest.sites?.find(s => s.project === (targetProject || manifest.targetProject || 'haiphong3d'));
  const publicSolo = site?.publicSolo === true;
  const rules = compileRules(manifest);
  // danh sách chữ biển ĐÃ BIẾT (băm) — đọc từ CHÍNH commit, như manifest
  if (signBaseline === null) signBaseline = byPath.has(SIGN_BASELINE_PATH) ? JSON.parse(show(SIGN_BASELINE_PATH)) : { files: {} };
  rules.signBaseline = parseSignBaseline(signBaseline);
  const errors = [];
  try {
    const input = {};
    for (const [key, file] of [['landmarkSigns', 'tools/pano_loop/sign_generic.mjs'], ['landmarks', 'js/landmarks.js'], ['soIndex', 'content/v2/so_index.json']]) {
      if (byPath.has(file)) input[key] = show(file);
    }
    rules.publicPlaces = publicPlacesFromSources(input);
  } catch (error) {
    rules.publicPlaces = new Set();
    errors.push('source-context: ' + error.message);
  }
  // Brand policy and source come from the selected commit, never the working
  // tree. Minimal repositories with no policy get zero exceptions.
  let brandAllow = [];
  const brandSeen = new Set(), brandFiles = new Set();
  try {
    const allowPath = 'tools/data/brand_grep_allow.json', baselinePath = 'tools/data/brand_grep_baseline.json';
    brandAllow = validateAllowlist(byPath.has(allowPath) ? JSON.parse(show(allowPath)) : []);
    const baseline = byPath.has(baselinePath) ? JSON.parse(show(baselinePath)) : {version: 1, hits: []};
    if (baseline.version !== 1 || !Array.isArray(baseline.hits) || baseline.hits.length) throw new Error('Retired baseline must contain zero entries');
  } catch (err) { errors.push('brand: ' + err.message); }
  let releaseBans = new Map(), releaseUrls = [], skippedRelease = [];
  try {
    let releaseRead = show;
    // Legacy Pages fixtures have neither policy nor registry. Apply the
    // builder checkout's COMMITTED policy to them instead of disabling bans.
    // If that policy is missing too, git show throws and the build is refused.
    // A game tree with a registry but no policy still fails closed below.
    if (!byPath.has('tools/release_ban.json') && !byPath.has('js/lm/registry.js')) {
      const builderRepo = repoRoot(), builderSha = gitText(builderRepo, ['rev-parse', '--verify', 'HEAD^{commit}']);
      const builderSources = new Map();
      releaseRead = p => {
        if (!['tools/release_ban.json', 'js/lm/registry.js'].includes(p)) return show(p);
        if (!builderSources.has(p)) builderSources.set(p, gitRun(builderRepo, ['show', `${builderSha}:${p}`]).toString('utf8'));
        return builderSources.get(p);
      };
    }
    releaseBans = releaseBanReasons(releaseRead);
    releaseUrls = releaseGlbUrls(releaseRead);
    skippedRelease = collectGlbUrls(show).filter(u => releaseBanReason(u, releaseBans));
  } catch (e) { errors.push(e.message); }
  // Audio metadata lives on the code branch; approved recordings are copied from
  // the independently pinned audio storage tree when production is enabled.
  let audioManifest = null;
  if (byPath.has('content/audio/manifest.json')) {
    audioManifest = JSON.parse(show('content/audio/manifest.json'));
    const approval = byPath.has('content/audio/production_approval.json') ? JSON.parse(show('content/audio/production_approval.json')) : null;
    try { assertProductionState(audioManifest, approval); } catch (e) { errors.push(e.message); }
    for (const e of tree) if (/^(?:assets|assets_lite)\/audio\/.+\.ogg$/.test(e.path)) errors.push(`Audio binary on code branch: ${e.path}`);
    if (byPath.has('js/audio_catalog.js')) {
      const generated = show('js/audio_catalog.js');
      if (!generated.includes(JSON.stringify(audioManifest))) errors.push('Audio manifest/catalog mismatch; run package_audio');
    }
  }

  // 1. mã nguồn
  const blobs = tree.filter((e) => e.type === 'blob' && e.mode !== '120000');   // bỏ symlink
  const { files, refused } = selectFiles(blobs.map((e) => e.path), rules);
  const i1Inputs = files.includes('js/v2/i1_pack.js') ? new Map() : null;
  let i1Bundle = null;
  for (const r of refused) errors.push(`${r.path}: khớp include nhưng bị CẤM (${r.why})`);
  // tệp NHỊ PHÂN (phông, PNG…) → kind 'bin': chép NGUYÊN BYTE từ blob git, không qua chuỗi UTF-8 (trước 22/10/2026 mọi tệp
  // không phải GLB là 'code' → toString('utf8') + Buffer.from() thay byte lạ bằng U+FFFD: woff2/PNG trên site hỏng, ~1,8× cỡ)
  const plan = files.map((p) => ({ path: p, oid: byPath.get(p).oid, size: byPath.get(p).size, kind: BINARY_EXT.test(p) ? 'bin' : 'code' }));
  // The provider and the existing source inspection share original blob bytes.
  // Deduplicate by OID too: several shipped paths may contain the same object.
  const readSourceBlobs = (entries, visit) => {
    const missing = new Map(entries.filter(e => !sourceBlobs.has(e.oid)).map(e => [e.oid, e]));
    readBlobBatches(repo, [...missing.values()], (e, raw) => sourceBlobs.set(e.oid, Buffer.from(raw)));
    for (const e of entries) visit(e, sourceBlobs.get(e.oid));
  };
  const modulePaths = new Set(files.filter(p => /\.(?:m?js|html)$/i.test(p)));
  rules.sourceModules = createSourceModules({list: () => modulePaths, read: p => {
    if (!modulePaths.has(p)) return null;
    if (!sourceBlobs.has(byPath.get(p).oid)) readSourceBlobs([byPath.get(p)], () => {});
    return show(p);
  }});
  for (const file of rules.qaOnlyStrip.keys()) {
    if (!plan.some(e => e.path === file && e.kind === 'code')) errors.push(`${file}: qaOnlyStrip target is not a selected code file`);
  }

  // 2. GLB từ ASSETS_SHA
  const assetsJs = show('js/assets.js');
  const aSha = parseAssetsSha(assetsJs);
  const ipRemoved = parseIpRemoved(assetsJs);
  if (!aSha) errors.push('Không tìm thấy ASSETS_SHA trong js/assets.js');
  if (!ipRemoved) errors.push('Không đọc được IP_REMOVED trong js/assets.js (đổi dạng khai báo? cập nhật tools/asset_urls.mjs)');
  const oversize = parseOversize(assetsJs);
  if (!oversize) errors.push('Không đọc được OVERSIZE trong js/assets.js (đổi dạng khai báo? cập nhật tools/asset_urls.mjs)');
  const partBytes = byPath.has(GLB_PARTS_FILE) ? parseGlbPartBytes(show(GLB_PARTS_FILE)) : null;
  if (!partBytes) errors.push(`Không đọc được GLB_PART_BYTES trong ${GLB_PARTS_FILE} (client nối GLB chia phần theo hằng số này)`);
  else if (partBytes > rules.limits.maxFileBytes) errors.push(`GLB_PART_BYTES ${partBytes} > giới hạn ${rules.limits.maxFileBytes} byte/tệp`);
  let glbs = [], skippedIp = [], split = [], aFull = null;
  const catalogs = [], catalogEntries = new Set();
  if (aSha && ipRemoved && oversize && partBytes && partBytes <= rules.limits.maxFileBytes) {
    try { aFull = gitText(repo, ['rev-parse', '--verify', aSha + '^{commit}']); }
    catch (e) { errors.push(`ASSETS_SHA ${aSha} không có ở local — chạy: git fetch origin assets-storage`); }
    if (aFull) {
      const aTree = new Map(lsTree(repo, aFull).map((e) => [e.path, e]));
      if(byPath.has('content/horizon/manifest.json')) {
        const horizon=JSON.parse(show('content/horizon/manifest.json'));
        const entries=[];
        for(const f of horizon.files) {
          if(!/^(assets|assets_lite)\/horizon\/(land\.png|classes\.png|(?:core|-?\d+_-?\d+)\.bin\.gz)$/.test(f.path)){errors.push('Unsafe HLOD asset path');continue;}
          const e=aTree.get(f.path);
          if(!e||e.size!==f.bytes){errors.push(`HLOD asset missing/mismatched: ${f.path}`);continue;}
          entries.push({path:f.path,oid:e.oid,size:e.size,kind:'hlod',sha256:f.sha256});
        }
        // Verify immutable bytes once, retaining only bounded batch backings.
        // Small HLOD files still share Git startups instead of one per tile.
        for (const e of entries) { glbs.push(e); catalogEntries.add(e); }
        catalogs.push({ entries, label: 'HLOD', visit: (e, content) => {
          e.content = content;
          if(createHash('sha256').update(e.content).digest('hex')!==e.sha256)errors.push(`HLOD hash mismatch: ${e.path}`);
          if(e.path.endsWith('.png'))errors.push(...checkContent(e.path,e.content.toString('latin1'),rules).errors);
        } });
      }
      skippedIp = skippedRelease.filter(u => ipRemoved.has(u));
      for (const u of releaseUrls) {
        for (const p of [u, liteOf(u)]) {
          const e = aTree.get(p);
          if (!e) { errors.push(`${p} thiếu ở ASSETS_SHA ${aSha} (chạy node tools/check_assets.mjs)`); continue; }
          if (p === u && oversize.has(u)) {
            // bản gốc quá khổ → các phần <p>.part<i> (js/glbparts.js nối lại ở trình duyệt; chỉ chế độ 'pages')
            const parts = splitPlan(p, e.size, partBytes);
            const errs = verifyParts(gitRun(repo, ['cat-file', 'blob', e.oid]), parts, rules.limits.maxFileBytes);
            if (errs.length) { errors.push(...errs.map((x) => `${p}: ${x}`)); continue; }
            for (const pt of parts) glbs.push({ path: pt.path, oid: e.oid, size: pt.size, kind: 'glb', range: [pt.start, pt.end], whole: e.size, of: p });
            split.push({ path: p, bytes: e.size, parts: parts.map((pt) => [pt.path, pt.size]) });
            continue;
          }
          glbs.push({ path: p, oid: e.oid, size: e.size, kind: 'glb' });
        }
      }
      if (audioManifest?.production === true) {
        const audioEntries = [];
        let audioTree = null;
        try {
          const audioSha = gitText(repo, ['rev-parse', '--verify', audioManifest.storageSha + '^{commit}']);
          audioTree = audioSha === aFull ? aTree : new Map(lsTree(repo, audioSha).map((e) => [e.path, e]));
        } catch {
          errors.push(`Audio storageSha ${audioManifest.storageSha} không có ở local`);
        }
        for (const entry of audioManifest.entries || []) for (const variant of ['full', 'lite']) {
          const meta = entry[variant], e = audioTree?.get(meta?.path);
          if (!meta || !e) { errors.push(`Audio ${meta?.path || variant} thiếu ở storageSha ${audioManifest.storageSha}`); continue; }
          if (e.size !== meta.bytes) { errors.push(`Audio size mismatch: ${meta.path}`); continue; }
          audioEntries.push({ path: meta.path, oid: e.oid, size: e.size, kind: 'audio', sha256: meta.sha256 });
        }
        for (const e of audioEntries) { glbs.push(e); catalogEntries.add(e); }
        catalogs.push({ entries: audioEntries, label: 'Audio', visit: (e, content) => {
          e.content = content;
          if (createHash('sha256').update(e.content).digest('hex') !== e.sha256) { errors.push(`Audio hash mismatch: ${e.path}`); return false; }
          delete e.sha256;
        } });
      }
    }
  }
  plan.push(...glbs);

  const headers = makeHeaders(plan.map(e => e.path));

  // 3. tệp sinh
  const version = JSON.stringify({ sha, date: date.toISOString().replace(/\.\d{3}Z$/, 'Z') });
  const generated = [
    { path: 'version.json', content: version },
    { path: '_headers', content: headers },
    { path: '404.html', content: files.includes('assets/brand/mark-128.webp') ? PAGE_404 : (files.includes('js/ui3/theme.js') ? BASIC_404.replace('</head>', ui3Head('/') + '</head>') : BASIC_404) },
    { path: 'robots.txt', content: ROBOTS_TXT },
  ];
  for (const g of generated) {
    if (byPath.has(g.path) && files.includes(g.path)) errors.push(`${g.path} là tệp SINH — không được có trong include`);
    plan.push({ path: g.path, size: Buffer.byteLength(g.content), kind: 'gen', content: g.content });
  }

  // 5. tham chiếu tương đối phải có trong bản dựng
  const text = new Map(), assetText = new Map(), provenance = [], provenanceHits = {}, signKnown = {}, signLiterals = {}, pathDataSkipped = {};
  const inspect = (e, raw, { checkedInputs = null, rewritten = false } = {}) => {
    if (e.kind === 'glb' || e.kind === 'hlod' || e.kind === 'audio') return;
    if (e.kind === 'bin') {
      // không gán e.content (buildPages chép blob nguyên byte); lưới nội dung chạy trên latin1 (1 byte = 1 ký tự, không mất
      // byte nào) để chuỗi ASCII lộ trong tệp (siêu dữ liệu tEXt của PNG…) vẫn bị quét khoá / "Google" / C:/Users
      const c = checkContent(e.path, raw.toString('latin1'), rules);
      errors.push(...c.errors);
      if (c.provenance) { provenance.push(e.path); provenanceHits[e.path] = c.provenance; }
      return;
    }
    let src;
    if (e.content != null) src = e.content;
    else {
      src = raw.toString('utf8');
      // tệp xử lý như văn bản phải là UTF-8 hợp lệ — nếu không, Buffer.from(src) khi ghi sẽ làm HỎNG byte (nhị phân lọt lưới)
      if (!Buffer.from(src, 'utf8').equals(raw)) { errors.push(`${e.path}: không phải UTF-8 hợp lệ (tệp nhị phân?) — thêm đuôi vào BINARY_EXT trong tools/build_pages.mjs để chép nguyên byte`); return; }
    }
    // ASSET1 scans js/**/*.js, including comments and identifiers. Preserve its
    // coverage and inspect committed source before QA/site/release transforms.
    if (e.kind === 'code' && /^js\/.+\.js$/.test(e.path)) {
      brandFiles.add(e.path);
      try {
        const scan = scanBrandText(e.path, src, brandAllow, {publicPlaces: rules.publicPlaces});
        for (const hit of scan.hits) for (const token of hit.matches) errors.push(`brand: ${hit.file}:${hit.line}: ${token}`);
        for (const entry of scan.seen) brandSeen.add(entry);
      } catch (err) { errors.push('brand: ' + err.message); }
    }
    if (e.kind === 'code') {
      try { src = qaOnlySource(e.path, src, rules); }
      catch (err) { errors.push(err.message); return; }
    }
    src = siteEntrySource(e.path, siteNetworkSource(e.path, src, site), { entryV2 });
    if (!rewritten && i1Inputs && e.kind === 'code' && !i1Outputs.includes(e.path)) {
      src = i1ReleaseSource(e.path, src);
      if (/\.(?:m?js|html)$/.test(e.path) || e.path.startsWith('content/') && e.path.endsWith('.json') || e.path === 'assets/v2/d2-icons.json') {
        i1Inputs.set(e.path, src);
      }
    }
    // 4. mã: GỠ CHÚ THÍCH (esbuild) — bản phát hành là e.content; lưới nội dung chạy trên bản đã gỡ (lib/: gỡ cả giấy phép)
    let check = src;
    const orig = src;
    if (e.kind === 'code') {
      try { const r = releaseText(e.path, src); e.content = r.out; e.size = Buffer.byteLength(r.out); src = r.out; check = r.check; }
      catch (err) { errors.push(err.message); return; }
    }
    if (publicSolo && e.path === 'js/demo_content_online.js') {
      src = "export { SOLO_COPY as COPY } from './solo_content.js'; export const POLICY_VERSION='solo-2026-10-25'; export const COMMUNITY={}; export const DEMO_REWARD={};";
    }
    if (publicSolo && e.path === 'js/site_mode.js') src = 'export const PUBLIC_SOLO_SITE = true;';
    if (publicSolo && /^(privacy|terms|download)\.html$/.test(e.path)) src = soloPage(e.path.split('.')[0], { branded: files.includes('assets/brand/mark-128.webp'), ui3: files.includes('js/ui3/theme.js') });
    if (publicSolo && e.path === 'js/i18n.js') src = src.replace(/chủ dự án/gi, 'bộ phận hỗ trợ');
    if (e.path === 'index.html') src = rewriteSiteUrls(src, site);
    if (src !== e.content) { e.content = src; e.size = Buffer.byteLength(src); check = src; }
    if (/\.(js|html)$/.test(e.path)) text.set(e.path, src);
    if (/\.(js|json|css|html)$/.test(e.path)) assetText.set(e.path, src);
    // 6. lưới nội dung trên MỌI tệp không phải GLB (mã, css, json, tệp sinh)
    const c = checkReleaseContent(e.path, check, rules, e.kind === 'code' ? orig : null, checkedInputs);
    errors.push(...c.errors);
    if (c.provenance) { provenance.push(e.path); provenanceHits[e.path] = c.provenance; }
    if (c.signKnown) signKnown[e.path] = c.signKnown;
    if (!checkedInputs && /\.(js|html)$/.test(e.path)) signLiterals[e.path] = signFindings(e.path, orig, { ...rules, signBaseline: new Map() }, e.kind === 'code' ? check : null).fresh;
    if (/\.(js|html)$/.test(e.path)) {
      const skipped = pathDataLiterals(orig, e.kind === 'code' ? check : null).length;
      if (skipped) pathDataSkipped[e.path] = skipped;
    }
  };
  let inspected = 0;
  readSourceBlobs(plan.filter(e => e.kind === 'bin' || (e.kind === 'code' && e.content == null)), (e, raw) => {
    // Inspect already-materialized entries at their original position too, so
    // all diagnostics and transformations retain the public plan's order.
    while (plan[inspected] !== e) inspect(plan[inspected++]);
    inspect(e, raw); inspected++;
  });
  while (inspected < plan.length) inspect(plan[inspected++]);
  if (i1Inputs) {
    for (const file of i1Edits.keys()) if (!i1Inputs.has(file)) throw new Error('I1 release input missing: ' + file);
    if (i1Outputs.some(file => files.includes(file))) throw new Error('I1 generated output collides with a source file');
    const built = buildI1Release(i1Inputs, show);
    i1Bundle = built.graph;
    for (const [file, content] of built.callers) {
      const entry=plan.find(e=>e.path===file);
      entry.content=content;
      inspect(entry, null, {rewritten:true});
    }
    for (const entry of built.entries) {
      let checkedInputs;
      if (entry.path===i1Outputs[1] && i1Bundle.sources) {
        const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
        const sources=Object.entries(i1Bundle.sources);
        if (sources.length!==new Set(i1Bundle.exclusive).size || sources.length!==i1Bundle.exclusive.length ||
            i1Bundle.exclusive.some(p=>!Object.hasOwn(i1Bundle.sources,p)) ||
            sources.some(([p,digest])=>!text.has(p)||hash(i1Inputs.get(p))!==digest) ||
            hash(entry.content)!==i1Bundle.outputHash) throw Error('I1 bundle source manifest mismatch');
        // inspect() already checked every contributing module at its committed
        // path with the full source-module resolver. Keep byte-level policies,
        // brand checks, stripping and reference checks on the linked output.
        if (built.compilerEdits) {
          const edits=Object.entries(built.compilerEdits);
          if (!Object.hasOwn(built.compilerEdits,entry.path) || edits.length!==Object.keys(i1Bundle.compilerHashes).length)
            throw Error('I1 compiler input manifest mismatch');
          for (const [p,source] of edits) {
            if (p!==entry.path&&!Object.hasOwn(i1Bundle.sources,p) || hash(source)!==i1Bundle.compilerHashes[p])
              throw Error('I1 compiler input mismatch: '+p);
            const released=releaseText(p,source);
            errors.push(...checkContent(p,released.check,rules,source).errors);
          }
        }
        if (sources.length && built.compilerEdits) checkedInputs=sources.map(([p])=>[p,text.get(p)]);
      }
      inspect(entry, null, {checkedInputs});
      plan.push(entry);
    }
    i1Inputs.clear();
  }
  for (const entry of brandAllow) {
    if (brandFiles.has(entry.file) && !brandSeen.has(entry)) errors.push(`brand: ${entry.file}: stale allowlist entry ${entry.token} (${entry.line_sha256 || 'whole file'})`);
  }
  // All source Git reads finish before catalog payloads become resident. Keep
  // the public Buffers, order, hash refusals and exact output bytes unchanged.
  const loadedCatalogs = readCatalogBlobs(repo, catalogs, errors);
  for (let i = plan.length - 1; i >= 0; i--) {
    if (catalogEntries.has(plan[i]) && !loadedCatalogs.has(plan[i])) plan.splice(i, 1);
  }
  const headerEntry = plan.find(e => e.path === '_headers');
  headerEntry.content = makeHeaders(plan.map(e => e.path));
  headerEntry.size = Buffer.byteLength(headerEntry.content);
  errors.push(...releaseHeaderErrors(headerEntry.content, plan, audioManifest));
  const all = new Set(plan.map(e => e.path));
  // giới hạn + cấm trên TOÀN BỘ đầu ra (sau khi gỡ chú thích — cỡ tệp là cỡ phát hành)
  errors.push(...checkOutput(plan, rules, releaseBans));
  const refs = checkRefs(text, all);
  // Loader literals remain for local QA (?lmproc=off); these URLs are intentionally absent from releases.
  const assetRefs = checkReleaseAssetRefs(assetText, all, { ipRemoved: new Set([
    ...(ipRemoved || []), ...[...releaseBans.keys()].map(id => `assets/${id}.glb`), ...skippedRelease,
  ]),
    internalAudio: audioManifest?.production === false });
  errors.push(...assetRefs.missing.filter((e) => !( !withCityx && /content\/cityx\//.test(e) )));
  // CITYX is a deliberate QA-only payload. The runtime probes its manifest
  // only after ?cityx=1; a normal release must be allowed to omit that
  // manifest and let the opt-in path resolve a clean 404.
  const missingRefs = refs.missing.filter((e) => !( !withCityx && /content\/cityx\//.test(e) ));
  errors.push(...missingRefs);
  // tệp mã không ai tham chiếu (thông tin — có thể là mã chết hoặc nạp theo cách bộ quét không thấy, vd. register('./sw.js'))
  const unreferenced = plan.filter((e) => e.kind === 'code' && /\.js$/.test(e.path) && !refs.reached.has(e.path)).map((e) => e.path);

  return { sha, repo, assetsSha: aFull, plan, errors, skippedIp, skippedRelease, split, partBytes, unreferenced, provenance, provenanceHits, signKnown, signLiterals, rules, assetRefs, nodeOnly: refs.nodeOnly, pathDataSkipped, i1Bundle };
}

// Kiểm cách chia một blob GLB (Buffer) theo parts = splitPlan(…): các khoảng liền nhau từ 0, tổng = cỡ blob, mỗi phần ≤ maxBytes,
// phần đầu bắt đầu bằng magic 'glTF' và header length (byte 8–11 LE) = cỡ blob — đúng những gì js/glbparts.js kiểm khi nối.
export function verifyParts(blob, parts, maxBytes) {
  const errs = [];
  if (!parts.length) return ['không có phần nào'];
  let pos = 0;
  for (const pt of parts) {
    if (pt.start !== pos || pt.end <= pt.start || pt.size !== pt.end - pt.start) errs.push(`${pt.path}: khoảng [${pt.start}, ${pt.end}) không liền`);
    if (pt.size > maxBytes) errs.push(`${pt.path}: ${pt.size} byte > ${maxBytes}`);
    pos = pt.end;
  }
  if (pos !== blob.length) errs.push(`tổng các phần ${pos} ≠ cỡ blob ${blob.length}`);
  if (blob.length < 12 || blob.readUInt32LE(0) !== 0x46546c67) errs.push('không bắt đầu bằng magic glTF');
  else if (blob.readUInt32LE(8) !== blob.length) errs.push(`header GLB ghi ${blob.readUInt32LE(8)} byte ≠ cỡ blob ${blob.length}`);
  return errs;
}

export function summarize(plan) {
  const total = plan.reduce((s, e) => s + e.size, 0);
  const largest = plan.reduce((a, e) => (e.size > (a ? a.size : -1) ? e : a), null);
  const by = {};
  for (const e of plan) { const k = e.kind; by[k] = by[k] || { files: 0, bytes: 0 }; by[k].files++; by[k].bytes += e.size; }
  return { files: plan.length, totalBytes: total, totalMB: +(total / MiB).toFixed(1), largest: largest && { path: largest.path, MB: +(largest.size / MiB).toFixed(1) }, by };
}

// Ghi bản dựng. Trả về { ...plan, summary }; ném lỗi (không ghi gì) nếu kế hoạch có lỗi.
export function buildPages({ repo = repoRoot(), commit = 'HEAD', out = DEFAULT_OUT, manifest = null, targetProject = null, withCityx = false, entryV2 = false } = {}) {
  const p = planBuild({ repo, commit, manifest, targetProject, withCityx, entryV2 });
  if (p.errors.length) { const e = new Error('TỪ CHỐI DỰNG:\n  - ' + p.errors.join('\n  - ')); e.errors = p.errors; throw e; }
  return withPagesPublication({out, protectPaths: [repo]}, publication => {
  out = publication.out;
  const marker = out + '.build.json';
  // Keep <out>.tmp and .hpw_pages_tmp under the publication lease.
  const tmp = preparePagesCandidate(publication);
  const write = (e, buf) => {
    const dst = path.join(tmp, ...e.path.split('/'));
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    if (buf.length !== e.size) throw new Error(`${e.path}: cỡ ${buf.length} ≠ ${e.size}`);
    fs.writeFileSync(dst, buf);
  };
  const reads = [], splitHashes = new Map();
  for (let i = 0; i < p.plan.length;) {
    const e = p.plan[i];
    if (e.content != null) { i++; continue; }
    let end = i + 1;
    // Contiguous parts share one whole-blob read and its original-byte hash.
    if (e.range) while (end < p.plan.length && p.plan[end].range &&
        p.plan[end].oid === e.oid && p.plan[end].of === e.of) end++;
    reads.push({ path: e.of || e.path, oid: e.oid, size: e.range ? e.whole : e.size, index: i, end });
    i = end;
  }
  let written = 0;
  const writeContentUntil = end => {
    while (written < end) {
      const e = p.plan[written++];
      write(e, Buffer.isBuffer(e.content) ? e.content : Buffer.from(e.content));
    }
  };
  readBlobBatches(repo, reads, (read, buf) => {
    writeContentUntil(read.index);
    const first = p.plan[written];
    if (first.range) {
      if (buf.length !== first.whole) throw new Error(`${first.of}: cỡ blob ${buf.length} ≠ ${first.whole}`);
      splitHashes.set(first.of, createHash('sha256').update(buf).digest('hex'));
    }
    while (written < read.end) {
      const e = p.plan[written++];
      write(e, e.range ? buf.subarray(e.range[0], e.range[1]) : buf);
    }
  });
  writeContentUntil(p.plan.length);
  // các phần đã ghi nối lại phải TRÙNG TỪNG BYTE bản gốc (băm sha256)
  for (const s of p.split) {
    const h = createHash('sha256');
    for (const [pp] of s.parts) h.update(fs.readFileSync(path.join(tmp, ...pp.split('/'))));
    const want = splitHashes.get(s.path);
    if (h.digest('hex') !== want) throw new Error(`${s.path}: các phần ghi ra nối lại KHÁC bản gốc`);
    s.sha256 = want;
  }
  const summary = { ...summarize(p.plan), nodeOnly: p.nodeOnly, pathDataSkipped: p.pathDataSkipped };
  publishPagesCandidate({publication, out, marker, receipt: JSON.stringify({ sha: p.sha, assetsSha: p.assetsSha, builtAt: new Date().toISOString(), summary, skippedIp: p.skippedIp, skippedRelease: p.skippedRelease, partBytes: p.partBytes, split: p.split, provenance: p.provenance, provenanceHits: p.provenanceHits, signKnown: p.signKnown, files: p.plan.map((e) => [e.path, e.size]) }, null, 1)});
  return { ...p, out, summary };
  });
}

// ---------- CLI ----------
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const get = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
  try {
    if (argv.includes('--sign-baseline')) {
      // Cập nhật tools/pages_sign_baseline.json ở cây làm việc theo commit (mặc định HEAD). Có rồi → chỉ THU NHỎ.
      const repo = repoRoot(), fp = path.join(repo, ...SIGN_BASELINE_PATH.split('/'));
      const old = fs.existsSync(fp) ? JSON.parse(fs.readFileSync(fp, 'utf8')) : null;
      const p = planBuild({ repo, commit: get('commit', 'HEAD'), signBaseline: { files: {} } });
      const files = nextSignBaseline(old, p.signLiterals);
      const n = (o) => Object.values(o || {}).reduce((a, x) => a + x.length, 0);
      fs.writeFileSync(fp, JSON.stringify({ _doc: 'Chữ giống biển hiệu ĐÃ BIẾT trong mã phát hành (tools/build_pages.mjs signFindings): BĂM sha1 12 hex của chuỗi (không chép tên thật). 21/10/2026: tên cửa hàng/người thật trong js/world.js đã đổi hết sang từ chung; chỉ còn token thương hiệu của DANH SÁCH CHẶN js/brands.js (phát hiện, không vẽ lên biển). Chỉ được THU NHỎ: node tools/build_pages.mjs --sign-baseline (giao với mã hiện tại). KHÔNG thêm băm bằng tay — chữ mới phải là từ chung (sign_generic.mjs) hoặc chủ dự án duyệt vào pages_manifest.json signTextAllowed.', files }, null, 1) + '\n');
      console.log(`${SIGN_BASELINE_PATH}: ${old ? n(old.files) : 0} → ${n(files)} băm${old ? ' (chỉ thu nhỏ)' : ' (khởi tạo)'}`);
      process.exit(0);
    }
    const r = buildPages({ commit: get('commit', 'HEAD'), out: get('out', DEFAULT_OUT), targetProject: get('project', null), withCityx: argv.includes('--with-cityx'), entryV2: argv.includes('--entry2') });
    const s = r.summary;
    if (argv.includes('--json')) console.log(JSON.stringify({ sha: r.sha, out: r.out, ...s, skippedIp: r.skippedIp, partBytes: r.partBytes, split: r.split, provenance: r.provenance, provenanceHits: r.provenanceHits, signKnown: r.signKnown }, null, 1));
    else {
      console.log(`Bản dựng Cloudflare Pages: ${r.out}`);
      console.log(`  commit ${r.sha.slice(0, 7)} · GLB từ ASSETS_SHA ${(r.assetsSha || '').slice(0, 7)}`);
      for (const [k, v] of Object.entries(s.by)) console.log(`  ${k.padEnd(5)} ${String(v.files).padStart(5)} tệp  ${(v.bytes / MiB).toFixed(1).padStart(7)} MB`);
      console.log(`  TỔNG  ${String(s.files).padStart(5)} tệp  ${s.totalMB.toFixed(1).padStart(7)} MB · lớn nhất ${s.largest.path} ${s.largest.MB} MB`);
      console.log(`  bỏ (release_ban + IP_REMOVED + LM_REPLACES, không phát hành): ${r.skippedRelease.map((u) => path.posix.basename(u)).join(', ') || '—'}`);
      for (const x of r.split) console.log(`  chia phần (OVERSIZE, ${(r.partBytes / MiB).toFixed(0)} MiB/phần, nguyên byte): ${x.path} ${(x.bytes / MiB).toFixed(1)} MB → ${x.parts.map(([pp, n]) => `${path.posix.basename(pp)} ${(n / MiB).toFixed(1)}`).join(' + ')} · sha256 ${x.sha256.slice(0, 12)}`);
      if (r.unreferenced.length) console.log(`  (thông tin) .js không thấy ai import: ${r.unreferenced.join(', ')}`);
      if (r.provenance.length) console.log(`  (thông tin) cụm chữ đã duyệt trong provenanceAcknowledged (ghi công giấy phép bộ dữ liệu): ${r.provenance.map((f) => `${f} ${r.provenanceHits[f]}`).join(", ")}`);
      const sk = Object.entries(r.signKnown);
      if (sk.length) console.log(`  CẢNH BÁO (quy tắc 21/10: biển chỉ từ chung): ${sk.reduce((a, [, n]) => a + n, 0)} chữ giống biển hiệu CHƯA phải từ chung (đã biết — js/brands.js là danh sách CHẶN thương hiệu, không vẽ lên biển): ${sk.map(([f, n]) => `${f} ${n}`).join(', ')}`);
    }
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
