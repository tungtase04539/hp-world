// tools/deploy_pages.mjs — DỰNG + ĐƯA GAME LÊN Cloudflare Pages (*.pages.dev). Chủ dự án chạy; xem
// docs/multiplayer/VAN_HANH.md mục 17.
//
//   node tools/deploy_pages.mjs [--project haiphong3d] [--commit HEAD] [--out <thư mục>] [--dry-run]
//     --project  tên dự án Pages (mặc định: "project" của site Cloudflare trong tools/pages_manifest.json)
//     --dry-run  chỉ dựng + kiểm đăng nhập, in lệnh deploy, KHÔNG đưa lên
//
// Các bước: (1) `wrangler whoami` — chưa đăng nhập → in hướng dẫn một lần cho chủ dự án, thoát mã 2 (KHÔNG tự `wrangler login`);
// (2) tools/build_pages.mjs (từ object git của commit, không từ cây làm việc); (3) tạo dự án nếu chưa có;
// (4) `wrangler pages deploy <dist> --project-name <tên> --branch main`; (5) lấy TÊN MIỀN THẬT Cloudflare cấp cho dự án (cột
// "Project Domains" của `wrangler pages project list`, dự phòng: địa chỉ bản xem trước trong đầu ra deploy) rồi đọc version.json
// trên đó để xác nhận đúng commit. Tên `haiphong3d` đã có người dùng thì Cloudflare cấp `haiphong3d-xxx.pages.dev`; khi đó
// https://haiphong3d.pages.dev/ là site của NGƯỜI KHÁC — không bao giờ kiểm/báo thành công/gợi ý ALLOWED_ORIGINS theo nó.
// KHÔNG in token: chỉ in kết quả có/không đăng nhập. Wrangler: env HPW_WRANGLER (mặc định "npx --yes wrangler@4").
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildPages, DEFAULT_OUT, repoRoot } from './build_pages.mjs';

// ---------- Tên miền thật của dự án (thuần, có kiểm thử) ----------
// Đầu ra `wrangler pages project list` (bảng │ hoặc |): dòng có ô đầu = tên dự án → tên miền *.pages.dev đầu tiên trong dòng.
export function parseProjectDomain(listOut, project) {
  for (const line of String(listOut || '').split(/\r?\n/)) {
    const cells = line.split(/[│|]/).map((c) => c.trim()).filter(Boolean);
    if (!cells.length || cells[0] !== project) continue;
    const m = line.match(/\b([a-z0-9](?:[a-z0-9-]*[a-z0-9])?)\.pages\.dev\b/i);
    if (m) return m[1].toLowerCase() + '.pages.dev';
  }
  return null;
}
// Đầu ra `wrangler pages deploy`: "https://<mã>.<tên miền dự án>.pages.dev" → "<tên miền dự án>.pages.dev".
export function parseDeployDomain(deployOut) {
  const m = String(deployOut || '').match(/https:\/\/[a-z0-9-]+\.([a-z0-9](?:[a-z0-9-]*[a-z0-9])?)\.pages\.dev\b/i);
  return m ? m[1].toLowerCase() + '.pages.dev' : null;
}
// manifestUrl: url trong tools/pages_manifest.json; domain: tên miền thật (hoặc null) →
// { url: chỗ kiểm version.json (null = không biết → KHÔNG kiểm theo manifest), mismatch: bool }
export function resolveSite(manifestUrl, domain) {
  if (!domain) return { url: null, mismatch: false };
  const url = `https://${domain}/`;
  let mHost = null;
  try { mHost = new URL(manifestUrl).hostname.toLowerCase(); } catch (e) { }
  return { url, mismatch: mHost !== domain };
}

async function main() {
const argv = process.argv.slice(2);
const get = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const DRY = argv.includes('--dry-run');
const WRANGLER = process.env.HPW_WRANGLER || 'npx --yes wrangler@4';
const here = path.dirname(fileURLToPath(import.meta.url));

const manifest = JSON.parse(fs.readFileSync(path.join(here, 'pages_manifest.json'), 'utf8'));
const cfSite = (manifest.sites || []).find((s) => s.project) || {};
const project = get('project', cfSite.project || 'haiphong3d');
if (!/^[a-z0-9][a-z0-9-]{0,56}[a-z0-9]$/.test(project)) { console.error(`Tên dự án không hợp lệ: "${project}" (chỉ a-z, 0-9, dấu -)`); process.exit(1); }
const manifestUrl = (get('project') ? `https://${project}.pages.dev/` : (cfSite.url || `https://${project}.pages.dev/`)).replace(/\/?$/, '/');

// Chạy wrangler; KHÔNG in đầu ra thô của whoami (có email/ID tài khoản). Đối số chỉ gồm giá trị đã kiểm (tên dự án, đường dẫn).
const q = (s) => (/^[A-Za-z0-9_\-./:@=]+$/.test(s) ? s : '"' + String(s).replace(/"/g, '') + '"');
function wrangler(args, { show = false } = {}) {
  const cmd = WRANGLER + ' ' + args.map(q).join(' ');
  const r = spawnSync(cmd, { shell: true, encoding: 'utf8', stdio: show ? 'inherit' : 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
  return { code: r.status == null ? 1 : r.status, out: (r.stdout || '') + (r.stderr || '') };
}

const OWNER_STEPS = `
CHƯA ĐĂNG NHẬP Cloudflare. Làm MỘT LẦN (chủ dự án, trên máy này):
  1. Mở PowerShell trong C:\\Users\\Admin\\hp-world
  2. Gõ:  npx --yes wrangler@4 login
     → trình duyệt mở trang Cloudflare → đăng nhập tài khoản Cloudflare của anh → bấm "Allow".
  3. Chạy lại:  node tools/deploy_pages.mjs
(Hướng dẫn đầy đủ: docs/multiplayer/VAN_HANH.md mục 17.)`;

// 1. đăng nhập?
const who = wrangler(['whoami']);
const loggedIn = who.code === 0 && !/not authenticated|not logged in|You are not|wrangler login/i.test(who.out);
if (!loggedIn) {
  console.error(OWNER_STEPS);
  if (!DRY) process.exit(2);
} else console.log('Cloudflare: đã đăng nhập.');

// 2. dựng
let r;
try { r = buildPages({ repo: repoRoot(), commit: get('commit', 'HEAD'), out: get('out', DEFAULT_OUT) }); }
catch (e) { console.error(e.message); process.exit(1); }
console.log(`Đã dựng ${r.out}: ${r.summary.files} tệp, ${r.summary.totalMB} MB (lớn nhất ${r.summary.largest.path} ${r.summary.largest.MB} MB), commit ${r.sha.slice(0, 7)}`);

const deployArgs = ['pages', 'deploy', r.out, '--project-name', project, '--branch', 'main',
  '--commit-hash', r.sha, '--commit-message', 'hp-world ' + r.sha.slice(0, 7), '--commit-dirty=true'];
if (DRY || !loggedIn) {
  console.log('[--dry-run] sẽ chạy: ' + WRANGLER + ' ' + deployArgs.map(q).join(' '));
  process.exit(loggedIn ? 0 : 2);
}

// 3. dự án có chưa?
const list = wrangler(['pages', 'project', 'list']);
if (list.code !== 0) { console.error('Không liệt kê được dự án Pages (mạng? quyền?).'); process.exit(1); }
if (!new RegExp(`(^|[\\s│|])${project}([\\s│|]|$)`, 'm').test(list.out)) {
  console.log(`Tạo dự án Pages "${project}" (nhánh chính: main)…`);
  const c = wrangler(['pages', 'project', 'create', project, '--production-branch', 'main'], { show: true });
  if (c.code !== 0) { console.error(`Không tạo được dự án "${project}" (tên đã có người dùng? thử --project ${project}-hp)`); process.exit(1); }
}

// 4. đưa lên (đầu ra được in lại — không có bí mật — và giữ để đọc địa chỉ bản xem trước)
const d = wrangler(deployArgs);
process.stdout.write(d.out);
if (d.code !== 0) { console.error('wrangler pages deploy THẤT BẠI.'); process.exit(1); }

// 5. tên miền THẬT của dự án → xác nhận version.json ở ĐÓ
const domain = parseProjectDomain(wrangler(['pages', 'project', 'list']).out, project) || parseDeployDomain(d.out);
const site = resolveSite(manifestUrl, domain);
if (!site.url) {
  console.log(`CHÚ Ý: đã đưa lên dự án "${project}" nhưng KHÔNG đọc được tên miền Cloudflare cấp cho nó.`);
  console.log('  Mở dash.cloudflare.com → Workers & Pages → dự án này để xem địa chỉ *.pages.dev, báo lập trình viên sửa');
  console.log('  tools/pages_manifest.json. KHÔNG thêm địa chỉ nào vào ALLOWED_ORIGINS khi chưa thấy tận mắt trong tài khoản của anh.');
  process.exit(3);
}
const siteUrl = site.url;
if (site.mismatch) {
  console.log(`CHÚ Ý: Cloudflare cấp cho dự án "${project}" địa chỉ ${siteUrl} — KHÁC ${manifestUrl} trong tools/pages_manifest.json`);
  console.log(`  (tên đã có người dùng: ${manifestUrl} là trang của NGƯỜI KHÁC — đừng mở, đừng thêm vào ALLOWED_ORIGINS).`);
}
let seen = null;
for (let i = 0; i < 12 && seen !== r.sha; i++) {
  try {
    const res = await fetch(siteUrl + 'version.json?t=' + Date.now(), { cache: 'no-store' });
    if (res.ok) seen = (await res.json()).sha || null;
  } catch (e) { /* DNS/SSL của dự án mới có thể mất 1-2 phút */ }
  if (seen !== r.sha) await new Promise((ok) => setTimeout(ok, 10000));
}
if (seen === r.sha && !site.mismatch) console.log(`XONG: ${siteUrl} đang chạy bản ${r.sha.slice(0, 7)}.`);
else if (seen === r.sha) {
  console.log(`ĐÃ LÊN: ${siteUrl} đang chạy bản ${r.sha.slice(0, 7)} — NHƯNG tools/pages_manifest.json còn ghi ${manifestUrl}.`);
  console.log(`  Báo lập trình viên sửa "url" của site Cloudflare thành ${siteUrl} rồi commit. Ở VAN_HANH mục 17 (bước 3-5 và`);
  console.log(`  ALLOWED_ORIGINS) dùng ${siteUrl.replace(/\/$/, '')} thay cho haiphong3d.pages.dev.`);
  process.exitCode = 3;
} else {
  console.log(`CHÚ Ý: ${siteUrl}version.json chưa báo bản ${r.sha.slice(0, 7)} (đọc được: ${seen || 'không'}).`);
  console.log('  Dự án mới cần 1-2 phút cho DNS: đợi rồi chạy lại lệnh.');
  process.exitCode = 3;
}
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
