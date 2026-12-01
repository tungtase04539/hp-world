import * as HPW from '../env.mjs';
// secscan.mjs — soát bảo mật TỰ ĐỘNG (0 token) cho nhánh do relay apinew viết, thay người soát bảo mật Claude
// (chủ dự án 01/11: "Giữ hộp, bỏ soát bảo mật Claude"). Chỉ ĐỌC git (diff/show), không chạy mã của nhánh.
//   node secscan.mjs --branch box/J12bH --base a493d177 [--repo C:/Users/Admin/hp-world]
// In JSON { pass, hard:[…], soft:[…], files, added_lines }. hard ⇒ chặn gộp (người soát chức năng kiểm xem có phải báo nhầm);
// soft ⇒ người soát chức năng xem qua. Mã thoát 0 = không có hard, 2 = có hard.
import { execFileSync } from 'node:child_process';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const repo = arg('repo', `${HPW.HPW_REPO}`), branch = arg('branch'), base = arg('base');
if (!branch || !base) { console.error('cần --branch và --base'); process.exit(64); }
const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 512 << 20 });

const hard = [], soft = [], H = (f, l, why, s) => hard.push({ file: f, line: l, why, sample: String(s || '').slice(0, 160) }),
  S = (f, l, why, s) => soft.push({ file: f, line: l, why, sample: String(s || '').slice(0, 160) });

// 1. Đường dẫn
const DENY = [/^\.github\//, /^\.claude\//, /^tools\/ai\//, /^server\/ops\//, /(^|\/)Dockerfile/, /^CLAUDE\.md$/, /^AGENTS\.md$/,
  /(^|\/)package(-lock)?\.json$/, /^\.npmrc$/, /^\.gitattributes$/, /^\.gitmodules$/, /^audit\//, /\.(exe|dll|so|dylib|node|wasm|bat|cmd|ps1|vbs|scr|msi)$/i];
const files = git('diff', '--name-status', '--no-renames', `${base}..${branch}`).trim().split('\n').filter(Boolean).map((l) => l.split('\t'));
for (const [st, f] of files) {
  if (DENY.some((r) => r.test(f))) H(f, 0, `đường dẫn cấm/nhạy cảm (${st})`, f);
  if (f === 'js/mapdata.js') S(f, 0, 'js/mapdata.js đổi — phải do generator sinh, kiểm tái sinh đúng từng byte', f);
  if (/\.(sh|py|mjs|js)$/.test(f) && /^tools\//.test(f) && !/^tools\/(qa|gen_|data\/)/.test(f)) S(f, 0, 'công cụ mới/đổi ngoài tools/qa và generator', f);
}

// 2. Nội dung các dòng THÊM
const isTest = (f) => /^tests?\/|\.test\.m?js$|\/test\//.test(f);
const isCode = (f) => /\.(m?js|cjs|ts|html|css|json|sh|py)$/.test(f);
const URL_OK = /^(https?:\/\/)(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0|example\.(com|org)|www\.w3\.org|schemas?\.|json-schema\.org|github\.com\/tungtase04539|raw\.githubusercontent\.com\/tungtase04539|fonts\.(googleapis|gstatic)\.com|creativecommons\.org|commons\.wikimedia\.org|upload\.wikimedia\.org|www\.openstreetmap\.org|openstreetmap\.org|.*\.workers\.dev|.*phocang)/i;
const diff = git('diff', '-U0', '--no-renames', '--no-ext-diff', '--no-textconv', `${base}..${branch}`);
// Tệp SINH TỰ ĐỘNG: dòng ĐẦU của tệp (ở nhánh) bắt đầu bằng "// SINH TỰ ĐỘNG" => chỉ miễn kiểm "dòng dài/rối";
// mọi kiểm khác (khoá bí mật, Unicode ẩn, eval, URL, tiến trình con...) vẫn chạy. Không miễn theo thư mục hay đuôi tệp.
const genCache = new Map();
const isGen = (f) => {
  if (!genCache.has(f)) {
    let first = '';
    try { first = git('show', `${branch}:${f}`).split('\n', 1)[0]; } catch { /* tệp bị xoá */ }
    genCache.set(f, first.replace(/^\ufeff/, '').startsWith('// SINH TỰ ĐỘNG'));
  }
  return genCache.get(f);
};
let file = null, ln = 0, added = 0;
for (const raw of diff.split('\n')) {
  if (raw.startsWith('+++ ')) { file = raw.slice(4).replace(/^b\//, ''); continue; }
  if (raw.startsWith('@@')) { const m = raw.match(/\+(\d+)/); ln = m ? +m[1] - 1 : 0; continue; }
  if (!raw.startsWith('+') || raw.startsWith('+++')) continue;
  ln++; added++; const t = raw.slice(1);
  if (!file) continue;
  if (/[\u202a-\u202e\u2066-\u2069\u200b-\u200f\u2060\ufeff]/.test(t)) H(file, ln, 'ký tự Unicode ẩn/đảo chiều', JSON.stringify(t));
  if (/sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.|-----BEGIN [A-Z ]*PRIVATE KEY|xox[baprs]-[A-Za-z0-9-]{10,}/.test(t)) H(file, ln, 'chuỗi giống khoá bí mật', t);
  if (!isCode(file)) continue;
  if (t.length > 1500 && /\.(m?js|cjs|html)$/.test(file) && !isGen(file)) { // mã nén/rối: ít khoảng trắng, nhiều \x/\u; bảng chữ dài (văn xuôi) thì bỏ qua
    const sp = (t.match(/ /g) || []).length / t.length, esc = (t.match(/\x[0-9a-f]{2}|\u[0-9a-f]{4}/gi) || []).length;
    if (sp < 0.06 || esc > 20) H(file, ln, `dòng mã dài ${t.length} ký tự, ít khoảng trắng (${(sp * 100).toFixed(1)}%) — rối/nén?`, t);
    else S(file, ln, `dòng dài ${t.length} ký tự (văn xuôi?)`, t);
  }
  if (/\beval\s*\(|new\s+Function\s*\(|setTimeout\s*\(\s*['"`]|setInterval\s*\(\s*['"`]/.test(t)) (isTest(file) ? S : H)(file, ln, 'eval / new Function / timer chuỗi', t);
  if (/child_process|\bexecSync\b|\bspawnSync?\s*\(|\bexecFile(Sync)?\s*\(/.test(t) && !isTest(file) && !/^tools\/(qa|gen_)/.test(file)) H(file, ln, 'chạy tiến trình con trong mã sản phẩm', t);
  if (/\batob\s*\(|Buffer\.from\([^)]*['"]base64['"]/.test(t) || /['"`][A-Za-z0-9+/]{240,}={0,2}['"`]/.test(t)) S(file, ln, 'giải base64 / chuỗi base64 dài', t);
  if (/\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\s*\(|new\s+(WebSocket|EventSource|XMLHttpRequest)\b|\bimport\s*\(\s*['"`]https?:/.test(t)) S(file, ln, 'gọi mạng', t);
  for (const u of t.match(/https?:\/\/[^\s'"`)<>]+/g) || []) if (!URL_OK.test(u)) (isTest(file) ? S : H)(file, ln, 'URL ngoài danh sách cho phép', u);
  if (/document\.cookie|localStorage\.(setItem|getItem)\s*\(\s*['"`](?!hp3d\.)/.test(t)) S(file, ln, 'cookie / khoá localStorage ngoài tiền tố hp3d.', t);
  if (/\.innerHTML\s*=|insertAdjacentHTML|outerHTML\s*=/.test(t) && !isTest(file)) S(file, ln, 'gán HTML (kiểm XSS: chỉ chuỗi tĩnh)', t);
  if (/process\.env\.|\.env\b|\.ssh|\.vps|\.apinew|\.meshy|\.codex-hp|\\Users\\|C:\/Users\//i.test(t) && !isTest(file)) S(file, ln, 'đọc env / đường dẫn máy chủ / thư mục bí mật', t);
}
const out = { pass: hard.length === 0, branch, base, files: files.length, added_lines: added, hard: hard.slice(0, 60), soft: soft.slice(0, 80), hard_total: hard.length, soft_total: soft.length };
console.log(JSON.stringify(out, null, 1));
process.exitCode = hard.length ? 2 : 0;
