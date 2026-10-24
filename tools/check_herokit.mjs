// tools/check_herokit.mjs — KHOÁ CHỐNG DỮ LIỆU HERO CŨ (Đợt 3 W5-A, phản biện): js/herokit_data.js khoá theo TÂM footprint của
// js/buildings_real.js. Ai sinh lại buildings_real.js (process_buildings / W5-D) mà quên `node tools/rekey_herokit.mjs` (hoặc
// gen_herokit khi có lại fp_json) thì nhà đổi hình MẤT chương trình (hoặc khớp nhầm nhà khác) mà runtime không báo gì → kiểm ở đây:
//   1. HERO_META.rb == số nhà RB, HERO_META.rbHash == FNV-1a(RB_B64)  (dữ liệu sinh trên ĐÚNG bản buildings_real này)
//   2. mọi HERO[i] khớp đúng 1 nhà (heroOfPoly, ≤ 0,6 m)
// usage: node tools/check_herokit.mjs   (thoát 1 nếu lệch) — tools/diag.mjs gọi checkHerokit() trước khi mở trình duyệt.
import fs from 'fs';
import { pathToFileURL, fileURLToPath } from 'url';
import { execFileSync } from 'node:child_process';

function readKeep(name) {
  try { return fs.readFileSync(new URL('../audit/' + name, import.meta.url), 'utf8'); }
  catch (e) {
    if (e.code !== 'ENOENT' || !/^[A-Za-z0-9_.-]+$/.test(name)) throw e;
    // Sparse worktrees deliberately omit audit/. Read the committed input
    // directly, retaining the same hash gate without materializing audit/.
    return execFileSync('git', ['show', `HEAD:audit/${name}`], {
      cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8', maxBuffer: 4e6,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  }
}

// tệp keep (audit/herokit_keep_v1.json {heroes:[…]} hoặc .js cũ 'export const HERO = [') → mảng hero
export function parseHeroKeep(txt) {
  const t = txt.trimStart();
  if (t.startsWith('{')) { const j = JSON.parse(t); if (!Array.isArray(j.heroes)) throw new Error('thiếu mảng heroes'); return j.heroes; }
  const p = txt.split('export const HERO = [');
  if (p.length < 2) throw new Error("không thấy 'export const HERO = ['");
  return JSON.parse('[' + p[1].split('];')[0] + ']');
}
export function rbHash(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); }

export async function checkHerokit() {
  const { RB_B64 } = await import('../js/buildings_real.js');
  const { decodeRB } = await import('../js/buildings_data.js');
  const { HERO, HERO_META } = await import('../js/herokit_data.js');
  const { heroOfPoly } = await import('../js/herokit.js');
  const D = decodeRB(RB_B64), out = [];
  // W6-C (21/10/2026): ghi chú tự do đã CÓ LẠI trong repo (audit/pano_read_v1, đọc 4.385 ảnh) ⇒ đường chuẩn = sinh lại từ ảnh;
  // rekey_herokit vẫn dùng được khi chỉ cần giữ phân loại cũ theo footprint mới
  // Lệnh DUY NHẤT tất định (keep mặc định = audit/herokit_keep_v1.json cam kết). rekey_herokit chỉ dùng để DỰNG LẠI tệp keep khi
  // buildings_real đổi hình nhà hero cũ (KNOWLEDGE §10 W6-C) — không phải cách sửa lỗi ở đây.
  const fix = ' → chạy: node tools/gen_herokit.mjs audit/pano_read_v1 audit/fp_plan.json';
  if (!HERO_META.keepHash) out.push(`herokit: HERO_META thiếu keepHash (sinh bằng gen_herokit cũ / phụ thuộc đầu ra trước)${fix}`);
  else if (HERO_META.keep !== 'none') {
    let kh = null;
    // keep = tên tệp trong audit/ (đầu vào CAM KẾT — keep ngoài repo thì không tái tạo được ⇒ báo lỗi)
    try { kh = rbHash(JSON.stringify(parseHeroKeep(readKeep(HERO_META.keep)))); }
    catch (e) { out.push(`herokit: không đọc được tệp keep audit/${HERO_META.keep} (keep phải là tệp cam kết trong audit/): ${e.message}${fix}`); }
    if (kh && kh !== HERO_META.keepHash) out.push(`herokit: băm tệp keep ${HERO_META.keep} ${kh} ≠ HERO_META.keepHash ${HERO_META.keepHash}${fix}`);
  }
  if (HERO_META.rb !== D.nB) out.push(`herokit: HERO_META.rb ${HERO_META.rb} ≠ buildings_real ${D.nB} nhà${fix}`);
  const h = rbHash(RB_B64);
  if (HERO_META.rbHash !== h) out.push(`herokit: băm buildings_real ${h} ≠ HERO_META.rbHash ${HERO_META.rbHash}${fix}`);
  const hit = new Map();
  for (let b = 0; b < D.nB; b++) { const r = heroOfPoly(D, b); if (r.hi >= 0) hit.set(r.hi, (hit.get(r.hi) || 0) + 1); }
  const miss = HERO.length - hit.size, dup = [...hit.values()].filter((v) => v > 1).length;
  if (miss) out.push(`herokit: ${miss}/${HERO.length} nhà hero không khớp footprint nào${fix}`);
  if (dup) out.push(`herokit: ${dup} nhà hero khớp > 1 footprint${fix}`);
  return { problems: out, n: HERO.length, matched: hit.size, hash: h };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = await checkHerokit();
  console.log(r.problems.length ? 'VẤN ĐỀ:\n' + r.problems.join('\n') : `herokit OK — ${r.matched}/${r.n} khớp, băm ${r.hash}`);
  process.exit(r.problems.length ? 1 : 0);
}
