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
    for (const m of src.matchAll(/['"`](assets\/[A-Za-z0-9_/\-.]+\.glb)['"`]/g)) urls.add(m[1]);
    for (const m of src.matchAll(/HERO_FILES\s*=\s*\[([^\]]+)\]/g)) for (const x of m[1].matchAll(/['"]([^'"]+\.glb)['"]/g)) urls.add('assets/' + x[1]);
    for (const m of src.matchAll(/HERO_BED_FILE\s*=\s*['"]([^'"]+\.glb)['"]/g)) urls.add('assets/' + m[1]);
  }
  // Optional in historical commits and minimal build fixtures; required by the N4 catalog test when present.
  let npc4 = ''; try { npc4 = read('content/npc4/expand.json'); } catch (_) { /* pre-N4 tree */ }
  for (const m of (npc4 || '').matchAll(/['"`](assets\/[A-Za-z0-9_/\-.]+\.glb)['"`]/g)) urls.add(m[1]);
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

// Đọc dữ liệu registry, KHÔNG import module game (location/QA không thuộc công cụ build).
export function parseLmReplaces(registryJs) {
  const src = registryJs.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  const m = src.match(/\bLM_REPLACES\s*=\s*\{([^{}]*)\}\s*;/);
  if (!m) return null;
  const urls = new Set();
  const rest = m[1].replace(/(?:[A-Za-z0-9_]+|['"][A-Za-z0-9_-]+['"])\s*:\s*(['"])(assets\/[A-Za-z0-9_/-]+\.glb)\1\s*(?:,|$)/g,
    (_, quote, url) => { urls.add(url); return ''; });
  return rest.trim() ? null : urls;
}

// IDs are independent of code references: a removed loader cannot erase a ban.
export function releaseBanReasons(read) {
  const policy = JSON.parse(read('tools/release_ban.json'));
  if (!policy || !Array.isArray(policy.ids) || policy.ids.some(id => typeof id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(id)) ||
      typeof policy.fromIpRemoved !== 'boolean' || typeof policy.fromLmReplaces !== 'boolean' ||
      !policy.pending || typeof policy.pending !== 'object' || Array.isArray(policy.pending)) {
    throw new Error('Không đọc được tools/release_ban.json: ids, fromIpRemoved, fromLmReplaces, pending không hợp lệ');
  }
  const reasons = new Map();
  const add = (id, why) => {
    id = id.toLowerCase();
    reasons.set(id, reasons.has(id) ? reasons.get(id) + '; ' + why : why);
  };
  for (const id of policy.ids) add(id, 'tools/release_ban.json ids');
  for (const [enabled, urls, why] of [
    [policy.fromIpRemoved, () => parseIpRemoved(read('js/assets.js')), 'IP_REMOVED: gỡ vì bản quyền'],
    [policy.fromLmReplaces, () => parseLmReplaces(read('js/lm/registry.js')), 'LM_REPLACES: đã thay bằng thủ tục'],
  ]) {
    if (!enabled) continue;
    const parsed = urls();
    if (!parsed) throw new Error(`Không đọc được ${why.split(':')[0]} (cập nhật tools/asset_urls.mjs)`);
    for (const url of parsed) add(url.slice(url.lastIndexOf('/') + 1, -4), why);
  }
  // pending chỉ ghi tiến độ; tuyệt đối không dùng nó để trừ URL hoặc miễn ids đã cấm.
  return reasons;
}

export function releaseBanReason(url, reasons) {
  const m = String(url).replace(/\\/g, '/').match(/(?:^|\/)([A-Za-z0-9_-]+)\.glb(?:\.part\d+)?(?:[?#].*)?$/i);
  return m ? reasons.get(m[1].toLowerCase()) || null : null;
}

// Chạy trên TOÀN BỘ danh sách đầu ra, gồm cả tệp manifest và phần GLB chia nhỏ.
export function releaseBanErrors(paths, reasons) {
  return [...paths].flatMap(url => {
    const why = releaseBanReason(url, reasons);
    return why ? [`TỪ CHỐI: ${url} bị cấm phát hành (${why})`] : [];
  });
}

export function releaseGlbUrls(read) {
  const reasons = releaseBanReasons(read);
  return collectGlbUrls(read).filter(url => !releaseBanReason(url, reasons));
}

// OVERSIZE trong js/assets.js: bản gốc quá khổ — bản dựng Cloudflare phát hành dưới dạng <tệp>.part<i> (js/glbparts.js).
// Dạng trong code: const OVERSIZE = new Set(['assets/baotang.glb', …]);
export function parseOversize(assetsJs) {
  const m = assetsJs.match(/const OVERSIZE\s*=\s*new Set\(\[([^\]]*)\]\)/);
  if (!m) return null;
  return new Set([...m[1].matchAll(/'(assets\/[A-Za-z0-9_/\-.]+\.glb)'/g)].map((x) => x[1]));
}

// GLB_PART_BYTES trong js/glbparts.js (dạng `a * b * …`, số nguyên dương) — cỡ mỗi phần; client và bản dựng dùng CÙNG giá trị.
export const GLB_PARTS_FILE = 'js/glbparts.js';
export function parseGlbPartBytes(glbPartsJs) {
  const m = glbPartsJs.match(/export const GLB_PART_BYTES\s*=\s*(\d+(?:\s*\*\s*\d+)*)\s*;/);
  if (!m) return null;
  const v = m[1].split('*').reduce((a, x) => a * Number(x.trim()), 1);
  return Number.isSafeInteger(v) && v > 0 ? v : null;
}

// Cắt một tệp `size` byte thành các phần `part` byte (phần cuối là phần còn lại): [{ i, path, start, end, size }] (end loại trừ).
export function splitPlan(p, size, part) {
  if (!(part > 0) || !(size > 0)) throw new Error(`splitPlan ${p}: cỡ ${size} / phần ${part} không hợp lệ`);
  const n = Math.ceil(size / part), r = [];
  for (let i = 0; i < n; i++) {
    const start = i * part, end = Math.min(size, start + part);
    r.push({ i, path: `${p}.part${i}`, start, end, size: end - start });
  }
  return r;
}

export const liteOf =(u) => u.replace(/^assets\//, 'assets_lite/');
