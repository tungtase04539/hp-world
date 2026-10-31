// box_deps.mjs — phụ thuộc npm TIN CẬY cho làn hộp: `box_codex.mjs --deps root|server|both` (KNOWLEDGE §8d "Phụ thuộc").
// Hộp không có mạng ra ngoài (chỉ relay qua proxy) ⇒ tác tử không `npm ci` được; test máy chủ (PGlite, ws, uWebSockets.js, sharp…) cần
// node_modules. Máy chủ dựng sẵn node_modules từ package.json + package-lock.json CỦA BASE (git show — không checkout, không mã repo
// nào chạy) trong một container DỰNG RIÊNG, ngắn hạn (node:24-bookworm-slim ghim digest như Dockerfile.2, mạng thường tới registry
// npm công khai, không bí mật, không repo, `npm ci --ignore-scripts` + rebuild đúng các gói hasInstallScript) — cùng mức tin cậy với
// `npm ci` trên máy chủ. Kết quả node_modules.tar được cache theo sha256(lockfile + package.json + bản Node + linux-x64 + công thức)
// trong DEPS_CACHE/<khoá>/ (giữ tối đa DEPS_KEEP mục, theo lần dùng gần nhất), rồi đưa vào hộp qua /in như asset.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const BOX_DIR = path.join(HERE, 'box');
export const DEPS_CACHE = 'C:/Users/Admin/hp-world-work/box-deps-cache';
export const DEPS_DIRS = { root: '', server: 'server' };
export const DEPS_MODES = { none: [], root: ['root'], server: ['server'], both: ['root', 'server'] };
export const DEPS_RECIPE = 'npm ci --ignore-scripts + rebuild hasInstallScript / deps-build v1';
export const DEPS_PLATFORM = 'linux-x64';
export const DEPS_KEEP = 3;
// Tệp phụ thuộc nhỏ hơn ngưỡng này KHÔNG vào danh sách OID cấm: nội dung tầm thường ("{}\n", "module.exports = require('./lib')\n",
// rỗng…) trùng tình cờ với tệp tác tử viết sẽ làm hỏng CẢ patch của một lượt nhiều giờ, mà chép một tệp < 64 byte không phải vendoring.
export const DEP_OID_MIN_BYTES = 64;
export const EMPTY_BLOB = 'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391';
const BUILD_TIMEOUT_MS = 15 * 60 * 1000;

const run = (cmd, a, opt = {}) => { const r = spawnSync(cmd, a, { maxBuffer: 256 << 20, windowsHide: true, ...opt }); if (r.error) throw r.error; return r; };

// Khoá cache: tiền tố độ dài cho từng phần (không mơ hồ khi ghép), gồm lockfile, package.json (npm ci từ chối khi hai tệp lệch nhau),
// bản Node (ABI của nhị phân native), nền tảng và công thức dựng.
export function depsKey({ lock, pkg = '', node, platform = DEPS_PLATFORM, recipe = DEPS_RECIPE }) {
  if (!lock || !node) throw new Error('depsKey: thiếu lockfile hoặc bản Node');
  const h = crypto.createHash('sha256');
  for (const [k, v] of [['lock', lock], ['pkg', pkg], ['node', node], ['platform', platform], ['recipe', recipe]]) {
    const b = Buffer.isBuffer(v) ? v : Buffer.from(String(v));
    h.update(`${k}:${b.length}:`); h.update(b); h.update('\n');
  }
  return h.digest('hex');
}

// Đọc package.json + package-lock.json của base cho từng phần (root = gốc repo, server = server/). Thiếu cả hai tệp ⇒ phần đó vắng
// (both: bỏ qua phần vắng, phải còn ít nhất một; root|server: từ chối). Có package.json mà thiếu lockfile ⇒ từ chối (npm ci cần lockfile).
// Base không được THEO DÕI bất kỳ đường dẫn nào dưới <dir>/node_modules (giải tar không bao giờ đè tệp của cây).
export function readDepsManifests(repo, baseSha, mode) {
  const names = DEPS_MODES[mode];
  if (!names || !names.length) return { reject: `--deps ${mode}: cần root|server|both` };
  const entries = [], missing = [];
  const show = (p) => { const r = run('git', ['-C', repo, 'show', `${baseSha}:${p}`]); return r.status === 0 ? r.stdout : null; };
  for (const name of names) {
    const dir = DEPS_DIRS[name], pre = dir ? `${dir}/` : '';
    const pkg = show(`${pre}package.json`), lock = show(`${pre}package-lock.json`);
    if (!pkg && !lock) { missing.push(name); continue; }
    if (!pkg || !lock) return { reject: `--deps ${name}: base có ${pkg ? 'package.json' : 'package-lock.json'} nhưng thiếu ${pkg ? 'package-lock.json' : 'package.json'} (npm ci cần cả hai)` };
    try { JSON.parse(lock.toString('utf8')); JSON.parse(pkg.toString('utf8')); } catch (e) { return { reject: `--deps ${name}: ${pre}package(-lock).json không phải JSON (${e.message.slice(0, 80)})` }; }
    const tr = run('git', ['-C', repo, 'ls-tree', '-r', '--name-only', '--full-tree', baseSha, '--', `${pre}node_modules`], { encoding: 'utf8' });
    if (tr.status !== 0) return { reject: `git ls-tree ${pre}node_modules: ${String(tr.stderr).trim().slice(-200)}` };
    if (tr.stdout.trim()) return { reject: `--deps ${name}: base THEO DÕI tệp dưới ${pre}node_modules (${tr.stdout.trim().split('\n')[0]}) — không giải đè` };
    if (dir) { const d = run('git', ['-C', repo, 'cat-file', '-t', `${baseSha}:${dir}`], { encoding: 'utf8' }); if (String(d.stdout).trim() !== 'tree') return { reject: `--deps ${name}: ${dir}/ không phải thư mục trong base` }; }
    entries.push({ name, dir, pkg, lock });
  }
  if (!entries.length) return { reject: `--deps ${mode}: base không có package.json + package-lock.json ở ${names.map((n) => DEPS_DIRS[n] || '(gốc)').join(', ')}` };
  if (mode !== 'both' && missing.length) return { reject: `--deps ${mode}: base không có ${DEPS_DIRS[mode] ? DEPS_DIRS[mode] + '/' : ''}package.json + package-lock.json` };
  return { entries, missing };
}

// Ảnh dựng = đúng FROM (ghim digest) của Dockerfile.2 ⇒ cùng Node với hộp hp-box:2.
export function builderImage(dockerfile = path.join(BOX_DIR, 'Dockerfile.2')) {
  const m = fs.readFileSync(dockerfile, 'utf8').match(/^FROM\s+(node:[A-Za-z0-9._-]+@sha256:[0-9a-f]{64})\s*$/m);
  if (!m) throw new Error(`${dockerfile}: không thấy FROM node:…@sha256:… ghim digest`);
  return m[1];
}
// Bản Node của một ảnh (biến NODE_VERSION của ảnh node chính thức) — không chạy container.
export function nodeVersionOfImage(img) {
  const r = run('docker', ['image', 'inspect', img, '--format', '{{range .Config.Env}}{{println .}}{{end}}'], { encoding: 'utf8' });
  if (r.status !== 0) return null;
  const m = r.stdout.match(/^NODE_VERSION=(\d+\.\d+\.\d+)\s*$/m);
  return m ? `v${m[1]}` : null;
}
function ensureBuilderImage(img) {
  if (run('docker', ['image', 'inspect', img], { encoding: 'utf8' }).status === 0) return;
  const p = run('docker', ['pull', img], { encoding: 'utf8', timeout: 10 * 60 * 1000 });
  if (p.status !== 0) throw new Error(`docker pull ${img}: ${String(p.stderr).trim().slice(-300)}`);
}

// Mục cache hợp lệ: manifest đọc được, đúng khoá/Node/nền tảng, tar đúng cỡ (và sha256 khi full).
export function loadCacheEntry(dir, { key, node, full = false } = {}) {
  let m; try { m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')); } catch { return null; }
  if (key && m.key !== key) return null;
  if (node && m.node !== node) return null;
  if (m.platform !== DEPS_PLATFORM || !Array.isArray(m.oids)) return null;
  const tar = path.join(dir, 'node_modules.tar'); let st; try { st = fs.lstatSync(tar); } catch { return null; }
  if (!st.isFile() || st.size !== m.tar_bytes) return null;
  if (full && crypto.createHash('sha256').update(fs.readFileSync(tar)).digest('hex') !== m.tar_sha256) return null;
  return { ...m, dir, tar };
}

// Giữ tối đa `keep` mục (theo lần dùng gần nhất = mtime của manifest.json); không gỡ mục trong `protect`. Dọn thư mục tạm .tmp-* của
// lần dựng đã chết (> 1 giờ). Hộp đang chạy dùng BẢN LIÊN KẾT CỨNG của tar trong in/ của nó ⇒ gỡ mục cache không ảnh hưởng.
export function pruneDepsCache(cache = DEPS_CACHE, { keep = DEPS_KEEP, protect = [] } = {}) {
  let names; try { names = fs.readdirSync(cache); } catch { return []; }
  const gone = [];
  for (const n of names.filter((x) => /^\.tmp-/.test(x))) {
    const p = path.join(cache, n); try { if (Date.now() - fs.statSync(p).mtimeMs > 3600e3) { fs.rmSync(p, { recursive: true, force: true }); gone.push(n); } } catch {}
  }
  const ents = names.filter((x) => /^[0-9a-f]{64}$/.test(x)).map((n) => {
    let t = 0; try { t = fs.statSync(path.join(cache, n, 'manifest.json')).mtimeMs; } catch {}
    return { n, t };
  }).sort((a, b) => b.t - a.t);
  let kept = 0;
  for (const e of ents) {
    if (protect.includes(e.n) || kept < keep) { kept++; continue; }
    fs.rmSync(path.join(cache, e.n), { recursive: true, force: true }); gone.push(e.n);
  }
  return gone;
}

const DOCKER_ENV = () => { const e = {}; for (const k of ['PATH', 'Path', 'SystemRoot', 'USERPROFILE', 'HOME', 'APPDATA', 'LOCALAPPDATA', 'ProgramData', 'ProgramFiles', 'TEMP', 'TMP', 'DOCKER_HOST', 'DOCKER_CONTEXT']) if (process.env[k]) e[k] = process.env[k]; return e; };
// Lệnh docker run của container dựng (xuất ra để test kiểm cờ cô lập/không bí mật).
export function builderArgs({ name, img, srcDir, outDir }) {
  return ['run', '--rm', '--name', name, '--label', 'hp-box=1', '--label', 'hp-box.role=deps-builder', '--platform', 'linux/amd64',
    '--network', 'bridge', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--read-only', '--init', '--user', '1000:1000',
    '--memory', '3g', '--memory-swap', '3g', '--cpus', '4', '--pids-limit', '512', '--log-driver', 'none',
    '--tmpfs', '/b:rw,exec,nosuid,nodev,size=2g,uid=1000,gid=1000,mode=0700', '--tmpfs', '/tmp:rw,exec,nosuid,nodev,size=1g,mode=1777',
    '-e', 'HOME=/tmp', '-e', 'npm_config_cache=/tmp/.npm', '-e', 'npm_config_update_notifier=false', '-e', 'npm_config_fund=false', '-e', 'npm_config_audit=false',
    '--mount', `type=bind,src=${srcDir},dst=/src,readonly`, '--mount', `type=bind,src=${outDir},dst=/out`,
    '--workdir', '/b', '--entrypoint', 'node', img, '/src/deps-build.mjs'];
}

// Lấy (cache) hoặc dựng node_modules.tar cho một phần. Dựng vào DEPS_CACHE/.tmp-<khoá>-<pid>/ rồi đổi tên nguyên khối (hai box_codex
// dựng cùng khoá: bên sau thấy đích đã có ⇒ bỏ bản của mình).
export function ensureDeps({ entry, node, img = builderImage(), cache = DEPS_CACHE, log = () => {}, timeoutMs = BUILD_TIMEOUT_MS }) {
  const key = depsKey({ lock: entry.lock, pkg: entry.pkg, node });
  const final = path.join(cache, key).replace(/\\/g, '/');
  const hit = loadCacheEntry(final, { key, node });
  if (hit) { const now = new Date(); try { fs.utimesSync(path.join(final, 'manifest.json'), now, now); } catch {} return { ...hit, key, cached: true }; }
  fs.mkdirSync(cache, { recursive: true });
  const tmp = path.join(cache, `.tmp-${key.slice(0, 16)}-${process.pid}`).replace(/\\/g, '/');
  fs.rmSync(tmp, { recursive: true, force: true });
  const src = `${tmp}/src`, out = `${tmp}/out`;
  fs.mkdirSync(src, { recursive: true }); fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(`${src}/package.json`, entry.pkg); fs.writeFileSync(`${src}/package-lock.json`, entry.lock);
  fs.copyFileSync(path.join(BOX_DIR, 'deps-build.mjs'), `${src}/deps-build.mjs`);
  ensureBuilderImage(img);
  const name = `hp-box-deps-${key.slice(0, 12)}-${process.pid}`;
  log(`dựng phụ thuộc ${entry.name} (khoá ${key.slice(0, 12)}, ${img.replace(/@sha256:(.{12}).*/, '@$1…')}, npm ci --ignore-scripts)…`);
  const t0 = Date.now();
  const r = run('docker', builderArgs({ name, img, srcDir: src, outDir: out }), { encoding: 'utf8', env: DOCKER_ENV(), timeout: timeoutMs });
  const blog = `${r.stdout || ''}${r.stderr || ''}`.slice(-200000);
  try { fs.writeFileSync(`${out}/build.log`, blog); } catch {}
  if (run('docker', ['container', 'inspect', name], { encoding: 'utf8' }).status === 0) run('docker', ['rm', '-f', name]); // chỉ container dựng của chính lần này
  const bad = (why) => { fs.rmSync(tmp, { recursive: true, force: true }); throw new Error(`dựng phụ thuộc ${entry.name}: ${why}\n${blog.slice(-1500)}`); };
  if (r.error || r.status !== 0) bad(r.error ? r.error.message : `container thoát ${r.status}`);
  let m; try { m = JSON.parse(fs.readFileSync(`${out}/manifest.json`, 'utf8')); } catch { bad('thiếu manifest.json'); }
  if (m.node !== node) bad(`Node trong container ${m.node} ≠ ${node}`);
  if (m.platform !== DEPS_PLATFORM) bad(`nền tảng ${m.platform} ≠ ${DEPS_PLATFORM}`);
  m.key = key; m.name = entry.name; m.built_at = new Date().toISOString(); m.build_wall_s = Math.round((Date.now() - t0) / 1000); m.image = img;
  fs.writeFileSync(`${out}/manifest.json`, JSON.stringify(m));
  if (!loadCacheEntry(out, { key, node, full: true })) bad('node_modules.tar lệch cỡ/sha256 so với manifest');
  try { fs.renameSync(out, final); } catch (e) { if (!loadCacheEntry(final, { key, node })) bad(`đổi tên vào cache: ${e.message}`); }
  fs.rmSync(tmp, { recursive: true, force: true });
  const got = loadCacheEntry(final, { key, node });
  if (!got) throw new Error(`dựng phụ thuộc ${entry.name}: mục cache ${final} không hợp lệ sau khi dựng`);
  log(`phụ thuộc ${entry.name}: ${got.packages} gói, ${got.files} tệp, ${(got.bytes / 2 ** 20).toFixed(1)} MB, tar ${(got.tar_bytes / 2 ** 20).toFixed(1)} MB, ${m.build_wall_s} s, rebuild [${(got.rebuilt || []).join(' ')}]`);
  return { ...got, key, cached: false };
}

// OID blob của các tệp phụ thuộc đủ lớn (bỏ blob rỗng và tệp < DEP_OID_MIN_BYTES) — dùng chung cơ chế từ chối OID với asset.
export function depOidSet(manifests, minBytes = DEP_OID_MIN_BYTES) {
  const s = new Set();
  for (const m of manifests) for (const [oid, size] of m.oids || []) if (size >= minBytes && oid !== EMPTY_BLOB && /^[0-9a-f]{40}$/.test(oid)) s.add(oid);
  return s;
}
// Đường dẫn dưới node_modules (mọi cấp, mọi kiểu chữ: node_modules/, server/node_modules/, tools/qa/Node_Modules/…) KHÔNG BAO GIỜ được
// nhập — repo không theo dõi node_modules nào; không phụ thuộc .gitignore (kiểm trên chính danh sách đường dẫn của patch).
export function depsPathDenied(p) {
  return String(p).split('/').some((c) => c.toLowerCase() === 'node_modules') ? 'đường dẫn dưới node_modules/ (phụ thuộc cài sẵn — không nhập)' : null;
}
