// box_deps.mjs — phụ thuộc npm cho làn hộp: `box_codex.mjs --deps root|server|both` (KNOWLEDGE §8d "Phụ thuộc").
// Hộp không có mạng ra ngoài (chỉ relay qua proxy) ⇒ tác tử không `npm ci` được; test máy chủ (PGlite, ws, uWebSockets.js, sharp…) cần
// node_modules. Máy chủ dựng sẵn node_modules từ package.json + package-lock.json CỦA BASE (git show — không checkout, không mã repo
// nào chạy) trong một container DỰNG RIÊNG, ngắn hạn (node:24-bookworm-slim ghim digest như Dockerfile.2, không bí mật, không repo,
// `npm ci --ignore-scripts` + rebuild đúng các gói hasInstallScript). Kết quả node_modules.tar được cache theo sha256(lockfile +
// package.json + bản Node + linux-x64 + công thức) trong DEPS_CACHE/<khoá>/ (giữ tối đa DEPS_KEEP mục), rồi đưa vào hộp qua /in như asset.
// MANIFEST LÀ ĐẦU VÀO KHÔNG TIN CẬY (phản biện 31/10: base có thể là nhánh box/* hoặc chứa sửa lockfile do relay viết đã gộp; bộ dựng
// cũ chạy script cài đặt của gói với mạng bridge tới host.docker.internal/LAN/Internet và bind /out không trần):
//  1. validateDepsManifest: mọi gói tải từ https://registry.npmjs.org/ (hoặc tarball GHIM URL + integrity trong DEPS_PINNED_TARBALLS),
//     integrity MỘT sha512, khoá gói đúng dạng node_modules/(@scope/)tên lồng nhau, không link/git/file/http/workspaces; spec trong
//     package.json là khoảng semver (hoặc đúng URL ghim).
//  2. depsBaseRefReject + depsTrust: base không chỉ nằm trên refs/heads/box/*; lịch sử package(-lock).json trong base không có commit
//     nhập từ hộp (tác giả/người commit "hp-box agent"/box@localhost hoặc trailer Box-Tag) — trừ khi blob đúng OID đó được duyệt tay
//     bằng --deps-reviewed <oid>.
//  3. Container dựng ở mạng --internal hp-box-deps-net (không IP cổng); lối ra DUY NHẤT là proxy CONNECT danh sách trắng
//     hp-box-deps-proxy (ảnh hp-box:proxy1, DEPS_PROXY_ALLOW = registry npm + GitHub cho tarball ghim, IP phải công khai) ⇒
//     host.docker.internal, cổng đã publish của máy chủ, LAN, Internet khác đều không tới được; deps-build tự thăm dò cô lập TRƯỚC
//     `npm ci` (trượt ⇒ thoát 6, không dựng).
//  4. Không bind ghi được: kết quả ra stdout (tar + manifest + đuôi HPDEPS1), máy chủ ghi vào tệp với TRẦN DEPS_MAX_STREAM_MB (vượt ⇒
//     giết container, bỏ), rồi tách + kiểm cỡ/sha256 trước khi đổi tên vào cache.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawnSync, spawn } from 'child_process';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const BOX_DIR = path.join(HERE, 'box');
export const DEPS_CACHE = `${process.env.HP_WORK || 'C:/Users/Admin/hp-world-work'}/box-deps-cache`; // HP_WORK: trại hộp VPS
export const DEPS_DIRS = { root: '', server: 'server' };
export const DEPS_MODES = { none: [], root: ['root'], server: ['server'], both: ['root', 'server'] };
export const DEPS_RECIPE = 'npm ci --ignore-scripts + rebuild hasInstallScript / deps-build v2 (lockfile đã kiểm, proxy danh sách trắng, ra stdout)';
export const DEPS_PLATFORM = 'linux-x64';
export const DEPS_KEEP = 3;
export const DEPS_REGISTRY = 'https://registry.npmjs.org/';
// Tarball ngoài registry được phép: URL CHÍNH XÁC + integrity CHÍNH XÁC (server/package.json ghim uWebSockets.js theo tag GitHub).
export const DEPS_PINNED_TARBALLS = Object.freeze({
  'https://github.com/uNetworking/uWebSockets.js/archive/refs/tags/v20.71.0.tar.gz': 'sha512-7n0nRfAdZVKODssGRteboZwxd3aGTYHN+ZR+BJiCosYDuya7u9kDnLMWPYnKgOfjWpPe1lY07JxYF2iDHFv5IA==',
});
// 05/11: kiểm mạng hp-box* bằng JSON của `docker network inspect --format '{{json .}}'` thay vì so nguyên chuỗi — mỗi bản Docker in
// IPAM.Config khác nhau (Docker 29 thêm IPRange/Gateway rỗng: VPS1 04/11 rồi VPS2 05/11 đều dừng mọi hộp). Chỉ xét các trường quyết định
// an toàn: bridge, --internal, nhãn hp-box=1, inhibit_ipv4=true, đúng MỘT subnet và KHÔNG có IP cổng/IPRange/AuxAddress.
export function hpNetOk(json) {
  let n; try { n = typeof json === 'string' ? JSON.parse(json) : json; } catch { return false; }
  const cfg = (n && n.IPAM && Array.isArray(n.IPAM.Config)) ? n.IPAM.Config : [];
  const empty = (v) => v === undefined || v === null || v === '' || (typeof v === 'object' && !Object.keys(v).length);
  return !!n && n.Driver === 'bridge' && n.Internal === true && !!n.Labels && n.Labels['hp-box'] === '1' && !!n.Options && n.Options['com.docker.network.bridge.inhibit_ipv4'] === 'true'
    && cfg.length === 1 && /^[0-9.]+\/\d{1,2}$/.test(cfg[0].Subnet || '') && empty(cfg[0].Gateway) && empty(cfg[0].IPRange) && empty(cfg[0].AuxiliaryAddresses);
}
export const hpNetSummary = (json) => { try { const n = JSON.parse(json); return JSON.stringify({ Driver: n.Driver, Internal: n.Internal, hpbox: n.Labels && n.Labels['hp-box'], inhibit: n.Options && n.Options['com.docker.network.bridge.inhibit_ipv4'], IPAM: n.IPAM && n.IPAM.Config }); } catch { return String(json).slice(0, 300); } };
export const DEPS_NET = 'hp-box-deps-net', DEPS_PROXY = 'hp-box-deps-proxy', DEPS_PROXY_PORT = 3128;
export const DEPS_PROXY_ALLOW = 'registry.npmjs.org:443,github.com:443,codeload.github.com:443'; // github.com/…/archive → 302 codeload
export const DEPS_MAX_STREAM_MB = 1536; // trần luồng stdout của container dựng (tar + manifest) ghi lên ổ C: (/b của container 2g)
export const DEPS_TRAILER_LEN = 26; // "\nHPDEPS1 <16 chữ số = độ dài manifest>\n"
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

// ---------- (1) kiểm NỘI DUNG manifest (không tin cậy) ----------
const SEG = '[A-Za-z0-9_~-][A-Za-z0-9._~-]{0,213}'; // tên gói npm: không bắt đầu bằng '.', không '/', không '..'
const LOCK_KEY = new RegExp(`^node_modules/(@${SEG}/)?${SEG}(/node_modules/(@${SEG}/)?${SEG})*$`);
const REG_URL = new RegExp(`^https://registry\\.npmjs\\.org/(@${SEG}/)?${SEG}/-/${SEG}\\.tgz$`);
const SHA512 = /^sha512-[A-Za-z0-9+/]{86}==$/;
const RANGE_TOKEN = /^(?:[<>]=?|=|\^|~>?)?v?(?:\d+|[xX*])(?:\.(?:\d+|[xX*])){0,2}(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const RANGE_OP = /^(?:\|\||-|[<>]=?|=|\^|~>?)$/;
// Khoảng semver (1.2.3, ^1.2, ~1, >=1 <2, 1.x, *, a || b, 1.0.0 - 2.0.0, 1.0.0-rc.1, "") — KHÔNG URL/git/github:/file:/link:/npm:/
// đường dẫn/thẻ dist (latest…). Tách theo khoảng trắng rồi so từng mảnh (tuyến tính, không backtracking).
export function isSemverRange(spec) {
  if (typeof spec !== 'string' || spec.length > 256) return false;
  return spec.split(/\s+/).filter(Boolean).every((t) => RANGE_TOKEN.test(t) || RANGE_OP.test(t) || t === '*' || t === '||');
}
export function validateDepsManifest({ name = '?', pkg, lock }) {
  const why = (m) => `--deps ${name}: ${m}`;
  let L, P; try { L = JSON.parse(String(lock)); P = JSON.parse(String(pkg)); } catch (e) { return why(`package(-lock).json không phải JSON (${e.message.slice(0, 80)})`); }
  if (!P || typeof P !== 'object' || Array.isArray(P)) return why('package.json không phải object');
  if (!L || typeof L !== 'object' || ![2, 3].includes(L.lockfileVersion) || !L.packages || typeof L.packages !== 'object' || Array.isArray(L.packages)) return why('lockfile cần lockfileVersion 2|3 có "packages"');
  const root = L.packages[''];
  if (!root || typeof root !== 'object' || root.link || root.resolved != null) return why('lockfile thiếu gói gốc "" hợp lệ');
  if (P.workspaces != null || root.workspaces != null) return why('workspaces không được hỗ trợ (gói link)');
  for (const [k, v] of Object.entries(L.packages)) {
    if (k === '') continue;
    const q = JSON.stringify(k).slice(0, 120);
    if (!LOCK_KEY.test(k)) return why(`khoá gói lạ ${q} (cần node_modules/(@scope/)tên lồng nhau — không .., không đường dẫn ngoài node_modules)`);
    if (!v || typeof v !== 'object' || Array.isArray(v)) return why(`${q}: mục không phải object`);
    if (v.link) return why(`${q}: gói link (link:true) không được phép`);
    if (v.inBundle === true && v.resolved == null && v.integrity == null) continue; // gói kèm: nằm trong tarball cha (đã kiểm integrity)
    const url = v.resolved, integ = v.integrity;
    if (typeof url !== 'string' || typeof integ !== 'string') return why(`${q}: thiếu resolved/integrity`);
    if (Object.hasOwn(DEPS_PINNED_TARBALLS, url)) { if (integ !== DEPS_PINNED_TARBALLS[url]) return why(`${q}: integrity của tarball ghim ${url} không khớp`); continue; }
    if (!REG_URL.test(url)) return why(`${q}: resolved ${JSON.stringify(url).slice(0, 160)} không phải tarball ${DEPS_REGISTRY} (git/http/file/link/URL khác bị từ chối)`);
    if (!SHA512.test(integ)) return why(`${q}: integrity phải là MỘT sha512 (${JSON.stringify(integ).slice(0, 40)})`);
  }
  for (const sec of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    const d = P[sec]; if (d == null) continue;
    if (typeof d !== 'object' || Array.isArray(d)) return why(`package.json ${sec} không phải object`);
    for (const [n, spec] of Object.entries(d)) {
      if (!(isSemverRange(spec) || (typeof spec === 'string' && Object.hasOwn(DEPS_PINNED_TARBALLS, spec)))) return why(`package.json ${sec}.${n} = ${JSON.stringify(spec).slice(0, 120)} không phải khoảng semver (hay URL ghim)`);
    }
  }
  return null;
}

// ---------- (2) NGUỒN GỐC manifest: không do hộp (relay) viết ----------
export const BOX_AUTHOR = Object.freeze({ name: 'hp-box agent', email: 'box@localhost' });
// Base phải nằm trên ít nhất một nhánh/thẻ KHÔNG thuộc refs/heads/box/; tên --base dạng box/… bị từ chối thẳng.
export function depsBaseRefReject(repo, baseSha, baseRef = '') {
  if (/^(refs\/heads\/|refs\/remotes\/[^/]+\/|heads\/)?box\//.test(String(baseRef))) return `--deps: --base ${baseRef} là nhánh hộp (mã relay) — manifest không tin cậy`;
  const r = run('git', ['-C', repo, 'for-each-ref', '--contains', baseSha, '--format=%(refname)', 'refs/heads', 'refs/tags'], { encoding: 'utf8' });
  if (r.status !== 0) return `--deps: git for-each-ref --contains: ${String(r.stderr).trim().slice(-200)}`;
  const refs = r.stdout.split('\n').map((x) => x.trim()).filter(Boolean);
  if (!refs.some((x) => !x.startsWith('refs/heads/box/'))) return `--deps: base ${baseSha.slice(0, 12)} không nằm trên nhánh/thẻ nào ngoài box/* (${refs.slice(0, 3).join(' ') || 'không ref nào'}) — manifest không tin cậy`;
  return null;
}
// Mọi commit chạm package(-lock).json của phần trong base (đơn giản hoá lịch sử mặc định của git log = các commit tạo nên nội dung
// hiện tại; nhánh hộp được gộp mà kết quả trùng bên hộp vẫn hiện commit hộp). Commit nhập từ hộp ⇒ từ chối, trừ khi OID blob hiện tại
// có trong `reviewed` (--deps-reviewed <oid>: người/Claude đã đọc tay đúng nội dung đó).
export function depsTrust(repo, baseSha, entry, reviewed = []) {
  const pre = entry.dir ? `${entry.dir}/` : '';
  for (const f of ['package.json', 'package-lock.json']) {
    const p = pre + f;
    const lg = run('git', ['-C', repo, 'log', '--format=%H%x1f%an%x1f%ae%x1f%cn%x1f%ce%x1f%B%x1e', baseSha, '--', p], { encoding: 'utf8' });
    if (lg.status !== 0) return `--deps ${entry.name}: git log ${p}: ${String(lg.stderr).trim().slice(-200)}`;
    const box = lg.stdout.split('\x1e').map((x) => x.replace(/^\s+/, '')).filter(Boolean).map((x) => x.split('\x1f')).find(([, an, ae, cn, ce, body]) =>
      an === BOX_AUTHOR.name || ae === BOX_AUTHOR.email || cn === BOX_AUTHOR.name || ce === BOX_AUTHOR.email || /^Box-Tag: /m.test(body || ''));
    if (!box) continue;
    const oid = run('git', ['-C', repo, 'rev-parse', `${baseSha}:${p}`], { encoding: 'utf8' }).stdout.trim();
    if (oid && reviewed.includes(oid)) continue;
    return `--deps ${entry.name}: ${p} của base có commit nhập từ hộp ${box[0].slice(0, 12)} trong lịch sử (mã relay) — đọc kỹ nội dung rồi duyệt đúng blob bằng --deps-reviewed ${oid}`;
  }
  return null;
}

// Đọc package.json + package-lock.json của base cho từng phần (root = gốc repo, server = server/). Thiếu cả hai tệp ⇒ phần đó vắng
// (both: bỏ qua phần vắng, phải còn ít nhất một; root|server: từ chối). Có package.json mà thiếu lockfile ⇒ từ chối (npm ci cần lockfile).
// Base không được THEO DÕI bất kỳ đường dẫn nào dưới <dir>/node_modules (giải tar không bao giờ đè tệp của cây). Mỗi phần qua
// validateDepsManifest; có `baseRef`/`reviewed` (box_codex luôn truyền) thì thêm depsBaseRefReject + depsTrust.
export function readDepsManifests(repo, baseSha, mode, { baseRef = null, reviewed = [] } = {}) {
  const names = DEPS_MODES[mode];
  if (!names || !names.length) return { reject: `--deps ${mode}: cần root|server|both` };
  if (baseRef != null) { const why = depsBaseRefReject(repo, baseSha, baseRef); if (why) return { reject: why }; }
  const entries = [], missing = [];
  const show = (p) => { const r = run('git', ['-C', repo, 'show', `${baseSha}:${p}`]); return r.status === 0 ? r.stdout : null; };
  for (const name of names) {
    const dir = DEPS_DIRS[name], pre = dir ? `${dir}/` : '';
    const pkg = show(`${pre}package.json`), lock = show(`${pre}package-lock.json`);
    if (!pkg && !lock) { missing.push(name); continue; }
    if (!pkg || !lock) return { reject: `--deps ${name}: base có ${pkg ? 'package.json' : 'package-lock.json'} nhưng thiếu ${pkg ? 'package-lock.json' : 'package.json'} (npm ci cần cả hai)` };
    try { JSON.parse(lock.toString('utf8')); JSON.parse(pkg.toString('utf8')); } catch (e) { return { reject: `--deps ${name}: ${pre}package(-lock).json không phải JSON (${e.message.slice(0, 80)})` }; }
    const bad = validateDepsManifest({ name, pkg, lock }); if (bad) return { reject: bad };
    const tr = run('git', ['-C', repo, 'ls-tree', '-r', '--name-only', '--full-tree', baseSha, '--', `${pre}node_modules`], { encoding: 'utf8' });
    if (tr.status !== 0) return { reject: `git ls-tree ${pre}node_modules: ${String(tr.stderr).trim().slice(-200)}` };
    if (tr.stdout.trim()) return { reject: `--deps ${name}: base THEO DÕI tệp dưới ${pre}node_modules (${tr.stdout.trim().split('\n')[0]}) — không giải đè` };
    if (dir) { const d = run('git', ['-C', repo, 'cat-file', '-t', `${baseSha}:${dir}`], { encoding: 'utf8' }); if (String(d.stdout).trim() !== 'tree') return { reject: `--deps ${name}: ${dir}/ không phải thư mục trong base` }; }
    if (baseRef != null) { const why = depsTrust(repo, baseSha, { name, dir }, reviewed); if (why) return { reject: why }; }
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

// ---------- (3) mạng của bộ dựng: --internal + proxy danh sách trắng ----------
// Mạng hp-box-deps-net (--internal, không IP cổng như hp-box-net) + container hp-box-deps-proxy (ảnh proxy của làn hộp, BOX_ALLOW =
// DEPS_PROXY_ALLOW). Chỉ tạo/sửa thứ mang nhãn hp-box=1 của chính làn này; lệch cấu hình mà không phải của mình ⇒ dừng, không đụng.
export function ensureDepsInfra(proxyImage = 'hp-box:proxy1') {
  const dk = (a) => run('docker', a, { encoding: 'utf8' });
  const ok = (a) => { const r = dk(a); if (r.status !== 0) throw new Error(`docker ${a.slice(0, 3).join(' ')}: ${String(r.stderr).trim().slice(-300)}`); return r.stdout.trim(); };
  let n = dk(['network', 'inspect', DEPS_NET, '--format', '{{json .}}']);
  if (n.status !== 0) { ok(['network', 'create', '--internal', '--label', 'hp-box=1', '--label', 'hp-box.role=deps-net', '-o', 'com.docker.network.bridge.inhibit_ipv4=true', DEPS_NET]); n = dk(['network', 'inspect', DEPS_NET, '--format', '{{json .}}']); }
  if (!hpNetOk(n.stdout)) throw new Error(`${DEPS_NET} tồn tại nhưng không đúng cấu hình (${hpNetSummary(n.stdout)}) — dừng, không tự sửa`);
  const pimgId = ok(['image', 'inspect', proxyImage, '--format', '{{.Id}}']);
  const c = dk(['container', 'inspect', DEPS_PROXY, '--format', '{{.State.Running}} {{.Image}} {{index .Config.Labels "hp-box"}} {{range .Config.Env}}{{if eq (index (split . "=") 0) "BOX_ALLOW"}}{{.}}{{end}}{{end}}']);
  if (c.status === 0) {
    const [running, img, lab, allow] = c.stdout.trim().split(' ');
    if (lab !== '1') throw new Error(`container ${DEPS_PROXY} tồn tại nhưng không có nhãn hp-box — không đụng`);
    const nets = ok(['container', 'inspect', DEPS_PROXY, '--format', '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}']).split(' ').filter(Boolean).sort().join(',');
    if (running === 'true' && img === pimgId && allow === `BOX_ALLOW=${DEPS_PROXY_ALLOW}` && nets === `bridge,${DEPS_NET}`) return;
    ok(['rm', '-f', DEPS_PROXY]); // container CỦA MÌNH (nhãn hp-box=1), cũ/lệch
  }
  ok(['run', '-d', '--name', DEPS_PROXY, '--label', 'hp-box=1', '--label', 'hp-box.role=deps-proxy', '--restart', 'unless-stopped', '--network', 'bridge',
    '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--read-only', '--pids-limit', '64', '--cpus', '0.5', '--memory', '128m', '--log-driver', 'json-file',
    '--log-opt', 'max-size=5m', '--log-opt', 'max-file=1', '-e', `BOX_ALLOW=${DEPS_PROXY_ALLOW}`, '-e', 'BOX_IDLE_MS=600000', proxyImage]);
  ok(['network', 'connect', DEPS_NET, DEPS_PROXY]);
}

// Mục cache hợp lệ: manifest đọc được, đúng khoá/Node/nền tảng, tar đúng cỡ (và sha256 khi full).
export function sha256File(f) {
  const h = crypto.createHash('sha256'), fd = fs.openSync(f, 'r'), buf = Buffer.allocUnsafe(8 << 20);
  try { let n; while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) h.update(buf.subarray(0, n)); } finally { fs.closeSync(fd); }
  return h.digest('hex');
}
export function loadCacheEntry(dir, { key, node, full = false } = {}) {
  let m; try { m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')); } catch { return null; }
  if (!m || typeof m !== 'object') return null;
  if (key && m.key !== key) return null;
  if (node && m.node !== node) return null;
  if (m.platform !== DEPS_PLATFORM || !Array.isArray(m.oids) || !Number.isFinite(m.tmpfs_bytes) || !Number.isFinite(m.files)) return null;
  const tar = path.join(dir, 'node_modules.tar'); let st; try { st = fs.lstatSync(tar); } catch { return null; }
  if (!st.isFile() || st.size !== m.tar_bytes) return null;
  if (full && sha256File(tar) !== m.tar_sha256) return null;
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
// Lệnh docker run của container dựng (xuất ra để test kiểm cờ cô lập/không bí mật). Mount DUY NHẤT: /src chỉ đọc. Không /out.
export function builderArgs({ name, img, srcDir }) {
  const px = `http://${DEPS_PROXY}:${DEPS_PROXY_PORT}`;
  return ['run', '--rm', '--name', name, '--label', 'hp-box=1', '--label', 'hp-box.role=deps-builder', '--platform', 'linux/amd64',
    '--network', DEPS_NET, '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--read-only', '--init', '--user', '1000:1000',
    '--memory', '3g', '--memory-swap', '3g', '--cpus', '4', '--pids-limit', '512', '--log-driver', 'none',
    '--tmpfs', '/b:rw,exec,nosuid,nodev,size=2g,uid=1000,gid=1000,mode=0700', '--tmpfs', '/tmp:rw,exec,nosuid,nodev,size=1g,mode=1777',
    '-e', 'HOME=/tmp', '-e', 'npm_config_cache=/tmp/.npm', '-e', 'npm_config_update_notifier=false', '-e', 'npm_config_fund=false', '-e', 'npm_config_audit=false',
    '-e', `npm_config_registry=${DEPS_REGISTRY}`, '-e', `npm_config_https_proxy=${px}`, '-e', `npm_config_proxy=${px}`, '-e', 'npm_config_noproxy=',
    '-e', `HP_DEPS_PROXY=${DEPS_PROXY}:${DEPS_PROXY_PORT}`,
    '--mount', `type=bind,src=${srcDir},dst=/src,readonly`,
    '--workdir', '/b', '--entrypoint', 'node', img, '/src/deps-build.mjs'];
}

// Chạy lệnh, stdout → tệp với TRẦN byte (vượt ⇒ onKill + giết), stderr giữ đuôi 200 KB; hết giờ ⇒ onKill + giết.
export function runCapped(cmd, args, { outFile, capBytes, timeoutMs, env, onKill = () => {} }) {
  return new Promise((resolve) => {
    const fd = fs.openSync(outFile, 'w');
    let bytes = 0, over = false, timedOut = false, err = '', killed = false, closed = false;
    const ch = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, env });
    const kill = () => { if (killed) return; killed = true; try { onKill(); } catch {} try { ch.kill(); } catch {} };
    const timer = setTimeout(() => { timedOut = true; kill(); }, timeoutMs);
    ch.stdout.on('data', (b) => { if (over) return; bytes += b.length; if (bytes > capBytes) { over = true; kill(); return; } fs.writeSync(fd, b); });
    ch.stderr.on('data', (b) => { err = (err + b.toString('utf8')).slice(-200000); });
    const done = (code, signal, error) => { if (closed) return; closed = true; clearTimeout(timer); try { fs.closeSync(fd); } catch {} resolve({ code, signal, error, bytes, over, timedOut, stderr: err }); };
    ch.on('error', (e) => done(null, null, e));
    ch.on('close', (code, signal) => done(code, signal, null));
  });
}

// Luồng của deps-build: <node_modules.tar><manifest JSON>"\nHPDEPS1 <16 chữ số độ dài manifest>\n". Tách: đọc đuôi + manifest, kiểm
// tar_bytes = phần còn lại, cắt tệp còn đúng tar rồi đổi tên thành tarFile. Không đọc cả tar vào RAM.
export function splitDepsStream(streamFile, tarFile) {
  const fd = fs.openSync(streamFile, 'r+'); let man;
  try {
    const size = fs.fstatSync(fd).size;
    if (size < DEPS_TRAILER_LEN + 2) return { reject: `luồng quá ngắn (${size} B)` };
    const t = Buffer.alloc(DEPS_TRAILER_LEN); fs.readSync(fd, t, 0, DEPS_TRAILER_LEN, size - DEPS_TRAILER_LEN);
    const m = t.toString('latin1').match(/^\nHPDEPS1 (\d{16})\n$/); if (!m) return { reject: 'thiếu đuôi HPDEPS1' };
    const mlen = Number(m[1]);
    if (!(mlen >= 2 && mlen <= 64 << 20 && mlen <= size - DEPS_TRAILER_LEN)) return { reject: `độ dài manifest lạ (${mlen})` };
    const tarBytes = size - DEPS_TRAILER_LEN - mlen;
    const mb = Buffer.alloc(mlen); fs.readSync(fd, mb, 0, mlen, tarBytes);
    try { man = JSON.parse(mb.toString('utf8')); } catch { return { reject: 'manifest không phải JSON' }; }
    if (!man || typeof man !== 'object' || Array.isArray(man)) return { reject: 'manifest không phải object' };
    if (man.tar_bytes !== tarBytes) return { reject: `tar_bytes ${man.tar_bytes} ≠ ${tarBytes} B trong luồng` };
    fs.ftruncateSync(fd, tarBytes);
  } finally { fs.closeSync(fd); }
  fs.renameSync(streamFile, tarFile);
  return { manifest: man };
}

// Lấy (cache) hoặc dựng node_modules.tar cho một phần. Dựng vào DEPS_CACHE/.tmp-<khoá>-<pid>/ rồi đổi tên nguyên khối (hai box_codex
// dựng cùng khoá: bên sau thấy đích đã có ⇒ bỏ bản của mình). `entry` phải đã qua readDepsManifests (kiểm nội dung + nguồn gốc).
export async function ensureDeps({ entry, node, img = builderImage(), cache = DEPS_CACHE, log = () => {}, timeoutMs = BUILD_TIMEOUT_MS, maxMb = DEPS_MAX_STREAM_MB, proxyImage = 'hp-box:proxy1' }) {
  const bad0 = validateDepsManifest(entry); if (bad0) throw new Error(bad0); // phòng gọi thẳng không qua readDepsManifests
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
  ensureDepsInfra(proxyImage);
  const name = `hp-box-deps-${key.slice(0, 12)}-${process.pid}`;
  log(`dựng phụ thuộc ${entry.name} (khoá ${key.slice(0, 12)}, ${img.replace(/@sha256:(.{12}).*/, '@$1…')}, mạng ${DEPS_NET} qua ${DEPS_PROXY}, npm ci --ignore-scripts)…`);
  const t0 = Date.now();
  const rmName = () => { if (run('docker', ['container', 'inspect', name], { encoding: 'utf8' }).status === 0) run('docker', ['rm', '-f', name]); }; // chỉ container dựng của chính lần này
  const r = await runCapped('docker', builderArgs({ name, img, srcDir: src }), { outFile: `${out}/stream.bin`, capBytes: maxMb * 2 ** 20, timeoutMs, env: DOCKER_ENV(), onKill: rmName });
  const blog = r.stderr || '';
  try { fs.writeFileSync(`${tmp}/build.log`, blog); } catch {}
  rmName();
  const bad = (why) => { fs.rmSync(tmp, { recursive: true, force: true }); throw new Error(`dựng phụ thuộc ${entry.name}: ${why}\n${blog.slice(-1500)}`); };
  if (r.over) bad(`luồng ra vượt trần ${maxMb} MB — đã giết container, bỏ`);
  if (r.timedOut) bad(`quá ${Math.round(timeoutMs / 60000)} phút — đã giết container`);
  if (r.error || r.code !== 0) bad(r.error ? r.error.message : `container thoát ${r.code}${r.code === 6 ? ' (thăm dò cô lập mạng TRƯỢT)' : ''}`);
  const sp = splitDepsStream(`${out}/stream.bin`, `${out}/node_modules.tar`);
  if (sp.reject) bad(`luồng ra hỏng: ${sp.reject}`);
  const m = sp.manifest;
  if (m.node !== node) bad(`Node trong container ${m.node} ≠ ${node}`);
  if (m.platform !== DEPS_PLATFORM) bad(`nền tảng ${m.platform} ≠ ${DEPS_PLATFORM}`);
  if (!m.egress || m.egress.pass !== true) bad('manifest không có kết quả thăm dò cô lập đạt');
  m.key = key; m.name = entry.name; m.built_at = new Date().toISOString(); m.build_wall_s = Math.round((Date.now() - t0) / 1000); m.image = img;
  fs.writeFileSync(`${out}/manifest.json`, JSON.stringify(m));
  if (!loadCacheEntry(out, { key, node, full: true })) bad('node_modules.tar lệch cỡ/sha256 so với manifest');
  try { fs.renameSync(out, final); } catch (e) { if (!loadCacheEntry(final, { key, node })) bad(`đổi tên vào cache: ${e.message}`); }
  fs.rmSync(tmp, { recursive: true, force: true });
  const got = loadCacheEntry(final, { key, node });
  if (!got) throw new Error(`dựng phụ thuộc ${entry.name}: mục cache ${final} không hợp lệ sau khi dựng`);
  log(`phụ thuộc ${entry.name}: ${got.packages} gói, ${got.files} tệp, ${(got.bytes / 2 ** 20).toFixed(1)} MB, tar ${(got.tar_bytes / 2 ** 20).toFixed(1)} MB, ${m.build_wall_s} s, rebuild [${(got.rebuilt || []).join(' ')}], cô lập đạt`);
  return { ...got, key, cached: false };
}

// OID blob của các tệp phụ thuộc đủ lớn (bỏ blob rỗng và tệp < DEP_OID_MIN_BYTES) — dùng chung cơ chế từ chối OID với asset.
export function depOidSet(manifests, minBytes = DEP_OID_MIN_BYTES) {
  const s = new Set();
  for (const m of manifests) for (const [oid, size] of m.oids || []) if (size >= minBytes && oid !== EMPTY_BLOB && /^[0-9a-f]{40}$/.test(oid)) s.add(oid);
  return s;
}
// Tên ngắn 8.3 của Windows (NODE_M~1, ASSETS~1, GIT~1, NODE_M~2.JS…): trên ổ có 8.3 (C: của máy chủ), Git for Windows checkout
// `server/NODE_M~1/x.js` TẠO server/node_modules/x.js (đo 31/10, Git 2.49) ⇒ mọi thành phần dạng <gốc>~<số>[.<≤3>] bị coi là bí danh.
export const SHORT_NAME_83 = /^[^.]+~\d+(\.[^.]{0,3})?$/;
// Đường dẫn dưới node_modules (mọi cấp, mọi kiểu chữ: node_modules/, server/node_modules/, tools/qa/Node_Modules/…) hoặc qua bí danh
// 8.3 KHÔNG BAO GIỜ được nhập — repo không theo dõi node_modules nào; không phụ thuộc .gitignore (kiểm trên chính danh sách đường dẫn).
export function depsPathDenied(p) {
  const parts = String(p).split('/');
  if (parts.some((c) => c.toLowerCase() === 'node_modules')) return 'đường dẫn dưới node_modules/ (phụ thuộc cài sẵn — không nhập)';
  if (parts.some((c) => SHORT_NAME_83.test(c))) return 'tên ngắn 8.3 của Windows (bí danh, vd NODE_M~1 = node_modules) — không nhập';
  return null;
}
