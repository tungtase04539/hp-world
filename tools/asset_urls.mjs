// tools/asset_urls.mjs — MỘT chỗ đọc "game cần những GLB nào" từ mã nguồn (dùng chung cho tools/check_assets.mjs và
// tools/build_pages.mjs, để hai công cụ không bao giờ lệch nhau).
//   read(path) → nội dung tệp (từ cây làm việc hoặc từ một commit qua `git show`).
// Không import gì của game, không chạm mạng.

// Các tệp mã có URL GLB (registerModel / loader.load / HERO_FILES …) — giữ đúng danh sách check_assets dùng từ trước.
export const GLB_SOURCE_FILES = ['js/world.js', 'js/vehicles.js', 'js/assets.js'];

// Mọi URL 'assets/x.glb' mà code dùng (bản gốc; bản lite là cùng tên trong assets_lite/).
export function collectGlbUrls(read) {
  const urls = new Set();
  for (const f of GLB_SOURCE_FILES) {
    const src = read(f);
    for (const m of src.matchAll(/['"`](assets\/[A-Za-z0-9_\-.]+\.glb)['"`]/g)) urls.add(m[1]);
    for (const m of src.matchAll(/HERO_FILES\s*=\s*\[([^\]]+)\]/g)) for (const x of m[1].matchAll(/['"]([^'"]+\.glb)['"]/g)) urls.add('assets/' + x[1]);
    for (const m of src.matchAll(/HERO_BED_FILE\s*=\s*['"]([^'"]+\.glb)['"]/g)) urls.add('assets/' + m[1]);
  }
  return [...urls].sort();
}

// ASSETS_SHA ghim trong js/assets.js (commit của nhánh assets-storage).
export function parseAssetsSha(assetsJs) {
  return (assetsJs.match(/ASSETS_SHA = '([0-9a-f]+)'/) || [])[1] || null;
}

// IP_REMOVED trong js/assets.js: GLB gỡ vì bản quyền (21/10/2026) — game không nạp, bản dựng phát hành KHÔNG được chứa.
// Dạng trong code: new Set(['baotang', 'dennghe', …].map((n) => 'assets/' + n + '.glb')).
export function parseIpRemoved(assetsJs) {
  const m = assetsJs.match(/IP_REMOVED\s*=\s*new Set\(\[([\s\S]*?)\]\.map\(\(n\)\s*=>\s*'assets\/'\s*\+\s*n\s*\+\s*'\.glb'\)\)/);
  if (!m) return null;
  return new Set([...m[1].matchAll(/'([A-Za-z0-9_\-]+)'/g)].map((x) => 'assets/' + x[1] + '.glb'));
}

export const liteOf = (u) => u.replace(/^assets\//, 'assets_lite/');
