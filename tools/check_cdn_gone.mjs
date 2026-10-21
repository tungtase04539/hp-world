// tools/check_cdn_gone.mjs — SAU KHI repo chuyển RIÊNG TƯ (VAN_HANH mục 17, bước 6): kiểm jsDelivr CÒN phát GLB cũ không.
//
// Vì sao: game đã tải mọi mô hình qua https://cdn.jsdelivr.net/gh/tungtase04539/hp-world@<ASSETS_SHA>/assets/… (js/assets.js).
// jsDelivr giữ bản sao của URL ghim commit rất lâu, KỂ CẢ khi repo GitHub đã riêng tư/xoá — nên "repo riêng tư" KHÔNG tự gỡ
// các GLB đã phát (gồm các mô hình IP_REMOVED gỡ vì bản quyền). raw.githubusercontent thì ngừng ngay.
//
//   node tools/check_cdn_gone.mjs            kiểm (CHỈ chạy khi repo đã riêng tư — tự kiểm, repo còn công khai → dừng, mã 2)
//   node tools/check_cdn_gone.mjs --list     chỉ in danh sách URL sẽ kiểm (không mạng)
//
// Mã thoát: 0 = jsDelivr không còn phát tệp nào; 1 = còn phát (in danh sách + việc phải làm); 2 = repo còn công khai / lỗi.
// Vì sao phải đợi repo riêng tư: hỏi jsDelivr một URL chưa có trong bộ đệm khi repo còn công khai sẽ làm jsDelivr TẢI VÀ LƯU
// thêm bản sao — đúng điều cần tránh.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseAssetsSha } from './asset_urls.mjs';

export const REPO_SLUG = 'tungtase04539/hp-world';
const git = (repo, args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();

// Mọi ASSETS_SHA từng có trong lịch sử js/assets.js (mỗi giá trị = một bộ URL jsDelivr game đã từng yêu cầu).
export function assetsShasFromHistory(repo) {
  const shas = new Set();
  const commits = git(repo, ['log', '--all', '--format=%H', '-G', 'const ASSETS_SHA', '--', 'js/assets.js']).split('\n').filter(Boolean);
  for (const c of commits) {
    try { const s = parseAssetsSha(git(repo, ['show', `${c}:js/assets.js`])); if (s) shas.add(s); } catch (e) { /* tệp không có ở commit đó */ }
  }
  return [...shas];
}

// URL jsDelivr của mọi GLB (assets/ + assets_lite/) ở từng SHA (+ bí danh nhánh @assets-storage).
export function cdnUrls(repo, shas) {
  const urls = [];
  for (const sha of shas) {
    let files = [];
    try { files = git(repo, ['ls-tree', '-r', '--name-only', sha]).split('\n'); } catch (e) { continue; }
    for (const f of files) if (/^assets(_lite)?\/[^/]+\.glb$/i.test(f)) {
      urls.push(`https://cdn.jsdelivr.net/gh/${REPO_SLUG}@${sha}/${f}`);
      urls.push(`https://cdn.jsdelivr.net/gh/${REPO_SLUG}@assets-storage/${f}`);
    }
  }
  return [...new Set(urls)];
}

// fetchImpl(url, init) → Response-like {status}. Trả { publicRepo, unknown, served: [url], errors: [url] }.
export async function checkGone({ urls, fetchImpl = fetch, parallel = 4 }) {
  const probe = await fetchImpl(`https://api.github.com/repos/${REPO_SLUG}`, { method: 'GET', headers: { 'User-Agent': 'hp-world-check' } });
  // CHỈ 404 (repo riêng tư/không có) mới hỏi jsDelivr; 200 = còn công khai; mã khác (403 hết lượt API…) = chưa biết → dừng.
  if (probe.status !== 404) return { publicRepo: probe.status === 200, unknown: probe.status !== 200, status: probe.status, served: [], errors: [] };
  const served = [], errors = [];
  let i = 0;
  const worker = async () => {
    while (i < urls.length) {
      const u = urls[i++];
      try {
        const r = await fetchImpl(u, { method: 'HEAD', redirect: 'follow' });
        if (r.status >= 200 && r.status < 300) served.push(u);
      } catch (e) { errors.push(u); }
    }
  };
  await Promise.all(Array.from({ length: parallel }, worker));
  return { publicRepo: false, unknown: false, served: served.sort(), errors };
}

async function main() {
  const repo = git(path.dirname(fileURLToPath(import.meta.url)), ['rev-parse', '--show-toplevel']);
  const urls = cdnUrls(repo, assetsShasFromHistory(repo));
  if (process.argv.includes('--list')) { console.log(urls.join('\n')); console.log(`(${urls.length} URL)`); return; }
  const r = await checkGone({ urls });
  if (r.publicRepo) {
    console.error(`Repo ${REPO_SLUG} còn CÔNG KHAI — chưa kiểm (hỏi jsDelivr lúc này sẽ làm nó lưu thêm bản sao). Chạy lại sau bước 6 của VAN_HANH mục 17.`);
    process.exit(2);
  }
  if (r.unknown) { console.error(`Không xác định được repo đã riêng tư chưa (GitHub API trả ${r.status}) — chưa kiểm. Chạy lại sau.`); process.exit(2); }
  if (r.errors.length) console.log(`(không hỏi được ${r.errors.length} URL — mạng? chạy lại sau)`);
  if (!r.served.length) { console.log(`OK: jsDelivr không còn phát GLB nào của ${REPO_SLUG} (${urls.length} URL đã kiểm).`); return; }
  console.log(`CÒN PHÁT: jsDelivr vẫn trả ${r.served.length}/${urls.length} GLB của repo đã riêng tư:`);
  for (const u of r.served) console.log('  ' + u);
  console.log('Việc phải làm: gửi yêu cầu GỠ các URL trên cho jsDelivr theo kênh liên hệ/gỡ nội dung ghi trên trang chính thức');
  console.log('www.jsdelivr.com (dán nguyên danh sách, nói rõ repo đã chuyển riêng tư); chạy lại lệnh này sau khi họ trả lời.');
  process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
