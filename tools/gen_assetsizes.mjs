// tools/gen_assetsizes.mjs — SINH js/assetsizes.js (DOT2_SPEC §D2-12): tổng dung lượng GLB theo bộ asset.
//   node tools/gen_assetsizes.mjs
// Đọc danh sách GLB bằng tools/asset_urls.mjs (cùng nguồn với check_assets/build_pages), TRỪ IP_REMOVED.
// Cỡ lấy từ tệp trong cây làm việc (assets/ + assets_lite/); GLB chưa checkout (nhánh assets-storage) thì lấy cỡ
// blob từ chính commit ASSETS_SHA — cùng con số build_pages phát hành. Kết quả tất định (không ngày giờ, không thứ tự ngẫu nhiên):
// chạy lại cho cùng byte. Bộ lite dùng cho cả máy LITE lẫn điện thoại (device.js: IS_MOBILE → TIER 1) nên mobile = lite.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { collectGlbUrls, parseIpRemoved, parseAssetsSha, liteOf } from './asset_urls.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MiB = 1024 * 1024;
export const OUT_PATH = 'js/assetsizes.js';

const readAt = (root, p) => fs.readFileSync(path.join(root, p), 'utf8');

// GLB game thật sự dùng (đã trừ IP_REMOVED) — mỗi URL bản gốc kèm bản lite cùng tên.
export function glbFiles(root = ROOT) {
  const assetsJs = readAt(root, 'js/assets.js');
  const removed = parseIpRemoved(assetsJs) || new Set();
  const urls = collectGlbUrls((p) => readAt(root, p)).filter((u) => !removed.has(u));
  return { urls, removed };
}

// path → cỡ byte từ tệp ĐÃ CHECKOUT trong cây làm việc (assets/ + assets_lite/).
export function fileSizes(root = ROOT) {
  const sizes = new Map();
  for (const dir of ['assets', 'assets_lite']) {
    let names = [];
    try { names = fs.readdirSync(path.join(root, dir)); } catch (e) { continue; }
    for (const n of names) {
      if (!/\.glb$/i.test(n)) continue;
      try { sizes.set(dir + '/' + n, fs.statSync(path.join(root, dir, n)).size); } catch (e) { }
    }
  }
  return sizes;
}

// path → cỡ byte của blob trong commit ASSETS_SHA (nhánh assets-storage) — repo không commit GLB (.gitignore).
function gitSizes(root, paths) {
  if (!paths.length) return new Map();
  const sha = parseAssetsSha(readAt(root, 'js/assets.js')) || 'assets-storage';
  let out = '';
  try {
    out = execFileSync('git', ['-C', root, 'ls-tree', '-r', '-l', sha, '--', 'assets', 'assets_lite'],
      { encoding: 'utf8', maxBuffer: 16 * MiB });
  } catch (e) {
    throw new Error(`Không đọc được cỡ GLB: thiếu tệp trong cây làm việc và không đọc được commit ${sha} `
      + `(cần nhánh assets-storage: git fetch origin assets-storage). ${(e && e.message) || e}`);
  }
  const map = new Map();
  for (const line of out.split('\n')) {
    const m = /^\d+ blob [0-9a-f]+\s+(\d+)\t(.+)$/.exec(line.trim());
    if (m) map.set(m[2], Number(m[1]));
  }
  const missing = paths.filter((p) => !map.has(p));
  if (missing.length) throw new Error(`thiếu GLB trong commit ${sha}: ${missing.join(', ')}`);
  return map;
}

// Tổng byte + số MB (làm tròn 1 MB) cho ba hồ sơ chất lượng.
export function assetTotals(root = ROOT) {
  const { urls } = glbFiles(root);
  const sizes = fileSizes(root);
  const all = [...new Set(urls.flatMap((u) => [u, liteOf(u)]))];
  const missing = all.filter((p) => !sizes.has(p));
  if (missing.length) for (const [p, n] of gitSizes(root, missing)) sizes.set(p, n);
  let full = 0, lite = 0;
  for (const u of urls) { full += sizes.get(u); lite += sizes.get(liteOf(u)); }
  const mb = (b) => Math.max(1, Math.round(b / MiB));
  return { full: mb(full), lite: mb(lite), mobile: mb(lite), urls: urls.length };
}

export function renderSizes(t = assetTotals()) {
  return '// TỆP SINH TỰ ĐỘNG — chạy node tools/gen_assetsizes.mjs\n'
    + '// Tổng dung lượng GLB người chơi tải (assets/ = full; assets_lite/ = lite, điện thoại cũng dùng bộ lite), đã trừ IP_REMOVED.\n'
    + `export const ASSET_MB = { full: ${t.full}, lite: ${t.lite}, mobile: ${t.mobile} };\n`;
}

export function writeSizes(root = ROOT) {
  const text = renderSizes(assetTotals(root));
  fs.writeFileSync(path.join(root, OUT_PATH), text);
  return text;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const t = assetTotals();
  fs.writeFileSync(path.join(ROOT, OUT_PATH), renderSizes(t));
  console.log(`${OUT_PATH}: full ${t.full} MB · lite ${t.lite} MB · mobile ${t.mobile} MB (${t.urls} GLB)`);
}
