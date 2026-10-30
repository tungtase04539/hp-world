// tools/deploy_pages.mjs — DỰNG + ĐƯA GAME LÊN Cloudflare (Worker chỉ có tài sản tĩnh, địa chỉ *.workers.dev). Chủ dự án chạy;
// xem docs/multiplayer/VAN_HANH.md mục 17.
//
//   node tools/deploy_pages.mjs [--project haiphong3d] [--commit HEAD] [--out <thư mục>] [--dry-run] [--with-cityx]
//     --project  tên Worker (mặc định: "project" của site Cloudflare trong tools/pages_manifest.json)
//     --dry-run  chỉ dựng + kiểm đăng nhập + ghi cấu hình wrangler, in lệnh deploy, KHÔNG đưa lên
//
// Vì sao không còn `wrangler pages …`: từ wrangler 4.15x lệnh `pages project create` in "Delegating to the latest version of
// Cloudflare Pages, now part of Cloudflare Workers" rồi đưa thư mục lên thành WORKER có static assets (KNOWLEDGE §10).
// Các bước: (1) `wrangler whoami` — chưa đăng nhập → in hướng dẫn một lần cho chủ dự án, thoát mã 2 (KHÔNG tự `wrangler login`);
// (2) tools/build_pages.mjs (từ object git của commit, không từ cây làm việc); (3) ghi <thư mục cha của dist>/wrangler.jsonc
// (name = dự án, assets.directory = dist, not_found_handling 404-page, workers_dev, tắt observability); (4) `wrangler deploy
// --config <tệp đó>` (cwd = thư mục cha → .wrangler/ không rơi vào repo); (5) đọc ĐỊA CHỈ THẬT trong đầu ra deploy
// (https://<tên>.<subdomain tài khoản>.workers.dev và/hoặc tên miền riêng) rồi đọc version.json ở đó để xác nhận đúng commit.
// Địa chỉ khác "url" của site Cloudflare trong tools/pages_manifest.json (chủ dự án đổi subdomain / thêm tên miền riêng) → in rõ,
// thoát 3. KHÔNG in token / đầu ra whoami: chỉ in có/không đăng nhập. Wrangler: env HPW_WRANGLER (mặc định "npx --yes wrangler@4").
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildPages, DEFAULT_OUT, repoRoot } from './build_pages.mjs';

export const COMPAT_DATE = '2026-10-19';

// ---------- cấu hình wrangler (thuần, có kiểm thử) ----------
// distDir → { file: <thư mục cha>/wrangler.jsonc, config }; assets.directory tương đối với tệp cấu hình (wrangler hiểu như vậy).
export function wranglerConfig(project, distDir) {
  const abs = path.resolve(distDir);
  return {
    file: path.join(path.dirname(abs), 'wrangler.jsonc'),
    config: {
      name: project, compatibility_date: COMPAT_DATE, observability: { enabled: false }, workers_dev: true,
      assets: { directory: './' + path.basename(abs), not_found_handling: '404-page' },
    },
  };
}

// ---------- địa chỉ thật trong đầu ra `wrangler deploy` (thuần, có kiểm thử) ----------
// Danh sách host theo ưu tiên: tên miền riêng (dòng "<host> (custom domain)") trước, rồi <tên>.<sub>.workers.dev.
// workers.dev chỉ nhận khi nhãn đầu ĐÚNG tên dự án (bỏ địa chỉ xem trước <phiên bản>-<tên>.<sub>.workers.dev).
export function parseDeployHosts(deployOut, project) {
  const out = String(deployOut || '');
  const custom = [], workers = [];
  for (const line of out.split(/\r?\n/)) {
    const c = line.match(/^\s*(?:https?:\/\/)?([a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,})\/?\s*\(custom domain\)/i);
    if (c && !/\.workers\.dev$/i.test(c[1])) custom.push(c[1].toLowerCase());
  }
  const re = /https:\/\/([a-z0-9-]+)\.([a-z0-9](?:[a-z0-9-]*[a-z0-9])?)\.workers\.dev\b/gi;
  for (let m; (m = re.exec(out));) if (m[1].toLowerCase() === project) workers.push(`${project}.${m[2].toLowerCase()}.workers.dev`);
  return [...new Set([...custom, ...workers])];
}
// manifestUrl: url site Cloudflare trong tools/pages_manifest.json (null = manifest không mô tả dự án này); hosts: parseDeployHosts →
// { url: chỗ kiểm version.json (null = không đọc được địa chỉ), mismatch: bool }. Manifest trùng một host đã in → dùng host đó.
export function resolveSite(manifestUrl, hosts) {
  if (!hosts || !hosts.length) return { url: null, mismatch: false };
  let mHost = null;
  try { mHost = new URL(manifestUrl).hostname.toLowerCase(); } catch (e) { }
  if (mHost && hosts.includes(mHost)) return { url: `https://${mHost}/`, mismatch: false };
  return { url: `https://${hosts[0]}/`, mismatch: true };
}

async function main() {
const argv = process.argv.slice(2);
const get = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const DRY = argv.includes('--dry-run');
// Tác tử (tools/ai/oa_codex.mjs đặt HPW_NO_DEPLOY=1) không được phát hành — chỉ phiên chính Claude, khi chủ dự án bảo.
if (!DRY && process.env.HPW_NO_DEPLOY === '1') { console.error('deploy_pages: TỪ CHỐI — HPW_NO_DEPLOY=1 (tác tử không được phát hành)'); process.exit(9); }
const WRANGLER = process.env.HPW_WRANGLER || 'npx --yes wrangler@4';
const here = path.dirname(fileURLToPath(import.meta.url));

const manifest = JSON.parse(fs.readFileSync(path.join(here, 'pages_manifest.json'), 'utf8'));
const requestedProject = get('project', null);
const cfSite = (manifest.sites || []).find((s) => s.project === (requestedProject || manifest.targetProject || 'haiphong3d')) || {};
const project = requestedProject || cfSite.project || 'haiphong3d';
if (!/^[a-z0-9][a-z0-9-]{0,56}[a-z0-9]$/.test(project)) { console.error(`Tên dự án không hợp lệ: "${project}" (chỉ a-z, 0-9, dấu -)`); process.exit(1); }
if (!cfSite.project) { console.error(`Không có cấu hình site cho project "${project}" trong tools/pages_manifest.json`); process.exit(1); }
const manifestUrl = cfSite.url ? cfSite.url.replace(/\/?$/, '/') : null;

// Chạy wrangler; KHÔNG in đầu ra thô của whoami (có email/ID tài khoản). Đối số chỉ gồm giá trị đã kiểm (tên dự án, đường dẫn).
const q = (s) => (/^[A-Za-z0-9_\-./:@=]+$/.test(s) ? s : '"' + String(s).replace(/"/g, '') + '"');
function wrangler(args, { cwd } = {}) {
  const cmd = WRANGLER + ' ' + args.map(q).join(' ');
  const r = spawnSync(cmd, { shell: true, cwd, encoding: 'utf8', stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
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
try { r = buildPages({ repo: repoRoot(), commit: get('commit', 'HEAD'), out: get('out', DEFAULT_OUT), targetProject: project, withCityx: argv.includes('--with-cityx') }); }
catch (e) { console.error(e.message); process.exit(1); }
console.log(`Đã dựng ${r.out}: ${r.summary.files} tệp, ${r.summary.totalMB} MB (lớn nhất ${r.summary.largest.path} ${r.summary.largest.MB} MB), commit ${r.sha.slice(0, 7)}`);

// 3. cấu hình wrangler CẠNH dist (không nằm trong dist → không bị phát hành)
const wc = wranglerConfig(project, r.out);
fs.writeFileSync(wc.file, JSON.stringify(wc.config, null, 2) + '\n');
console.log(`Cấu hình wrangler: ${wc.file} (Worker "${project}", tài sản tĩnh ${wc.config.assets.directory})`);
const deployArgs = ['deploy', '--config', wc.file, '--message', 'hp-world ' + r.sha.slice(0, 7)];
if (DRY || !loggedIn) {
  console.log('[--dry-run] sẽ chạy: ' + WRANGLER + ' ' + deployArgs.map(q).join(' '));
  process.exit(loggedIn ? 0 : 2);
}

// 4. đưa lên (đầu ra deploy không có bí mật — in lại và giữ để đọc địa chỉ)
const d = wrangler(deployArgs, { cwd: path.dirname(wc.file) });
process.stdout.write(d.out);
if (d.code !== 0) { console.error('wrangler deploy THẤT BẠI.'); process.exit(1); }

// 5. địa chỉ THẬT → xác nhận version.json ở ĐÓ
const site = resolveSite(manifestUrl, parseDeployHosts(d.out, project));
if (!site.url) {
  console.log(`CHÚ Ý: đã đưa lên Worker "${project}" nhưng KHÔNG đọc được địa chỉ trong đầu ra wrangler.`);
  console.log('  Mở dash.cloudflare.com → Workers & Pages → Worker này để xem địa chỉ *.workers.dev / tên miền riêng, báo lập trình viên');
  console.log('  sửa tools/pages_manifest.json. KHÔNG thêm địa chỉ nào vào ALLOWED_ORIGINS khi chưa thấy tận mắt trong tài khoản của anh.');
  process.exit(3);
}
const siteUrl = site.url;
if (site.mismatch) {
  console.log(`CHÚ Ý: Cloudflare phục vụ Worker "${project}" ở ${siteUrl} — KHÁC ${manifestUrl || '(manifest không có site cho dự án này)'} trong tools/pages_manifest.json.`);
}
let seen = null;
for (let i = 0; i < 12 && seen !== r.sha; i++) {
  try {
    const res = await fetch(siteUrl + 'version.json?t=' + Date.now(), { cache: 'no-store' });
    if (res.ok) seen = (await res.json()).sha || null;
  } catch (e) { /* địa chỉ mới có thể mất 1-2 phút */ }
  if (seen !== r.sha) await new Promise((ok) => setTimeout(ok, 10000));
}
if (seen === r.sha && !site.mismatch) console.log(`XONG: ${siteUrl} đang chạy bản ${r.sha.slice(0, 7)}.`);
else if (seen === r.sha) {
  console.log(`ĐÃ LÊN: ${siteUrl} đang chạy bản ${r.sha.slice(0, 7)} — NHƯNG tools/pages_manifest.json còn ghi ${manifestUrl || '(không có)'}.`);
  console.log(`  Báo lập trình viên sửa "url" của site Cloudflare thành ${siteUrl} rồi commit; ở VAN_HANH mục 17 và`);
  console.log(`  ALLOWED_ORIGINS (server/.env) dùng ${siteUrl.replace(/\/$/, '')} thay cho địa chỉ cũ.`);
  process.exitCode = 3;
} else {
  console.log(`CHÚ Ý: ${siteUrl}version.json chưa báo bản ${r.sha.slice(0, 7)} (đọc được: ${seen || 'không'}).`);
  console.log('  Địa chỉ mới cần 1-2 phút: đợi rồi chạy lại lệnh.');
  process.exitCode = 3;
}
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
