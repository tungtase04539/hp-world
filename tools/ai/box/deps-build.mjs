// deps-build.mjs — chạy TRONG container dựng phụ thuộc của box_codex --deps (tools/ai/box_deps.mjs, KNOWLEDGE §8d "Phụ thuộc").
// Container: node:24-bookworm-slim (ghim digest như Dockerfile.2), mạng --internal hp-box-deps-net, lối ra DUY NHẤT là proxy CONNECT
// danh sách trắng hp-box-deps-proxy (registry npm + GitHub cho tarball ghim), uid 1000, rootfs chỉ đọc, KHÔNG bí mật, KHÔNG repo,
// KHÔNG bind ghi được — /src (chỉ đọc) chỉ có package.json + package-lock.json (máy chủ đã kiểm: chỉ tarball registry/ghim + sha512)
// + script này; /b là tmpfs 2g.
//   0. Thăm dò cô lập: DNS ngoài/host.docker.internal không phân giải, TCP thẳng ra Internet không tới, proxy từ chối host khác và
//      host.docker.internal, proxy mở tới registry.npmjs.org:443. Trượt bất kỳ ⇒ thoát 6 TRƯỚC khi tải/chạy gì.
//   1. npm ci --ignore-scripts (không chạy script cài đặt nào của gói).
//   2. Gói có `hasInstallScript` trong lockfile ⇒ `npm rebuild --foreground-scripts <tên>` CHỈ các gói đó. Gói nhị phân dạng
//      optionalDependencies theo os/cpu (sharp ≥ 0.33) không cần script — npm ci đã chọn đúng bản linux-x64 glibc.
//   3. Liệt kê mọi tệp thường của node_modules: cỡ + OID blob git (sha1 "blob <n>\0" + nội dung) — máy chủ dùng để TỪ CHỐI patch chép
//      nguyên một tệp phụ thuộc vào repo; cỡ tmpfs (làm tròn trang 4 KiB) cho cổng /work + RAM.
//   4. tar (posix) node_modules → /b, rồi ra STDOUT: <tar><manifest JSON>"\nHPDEPS1 <16 chữ số độ dài manifest>\n". Mọi nhật ký (kể cả
//      của npm/script gói) đi stderr. Máy chủ ghi stdout có trần cỡ, tách và kiểm sha256.
import fs from 'fs';
import path from 'path';
import net from 'net';
import dns from 'dns/promises';
import crypto from 'crypto';
import { spawnSync } from 'child_process';

const B = '/b';
const TRAILER = (n) => `\nHPDEPS1 ${String(n).padStart(16, '0')}\n`;
const sh = (cmd, a) => {
  const r = spawnSync(cmd, a, { cwd: B, stdio: ['ignore', 2, 2], env: process.env }); // stdout của con → stderr: stdout chỉ chở kết quả
  if (r.status !== 0) { console.error(`deps-build: ${cmd} ${a.join(' ')} thoát ${r.status}${r.error ? ' ' + r.error.message : ''}`); process.exit(3); }
};

// ---- 0. thăm dò cô lập ----
const T = 4000;
const look = (h) => Promise.race([dns.lookup(h).then((a) => `RESOLVED ${a.address}`, (e) => e.code || 'ERR'), new Promise((r) => setTimeout(() => r('TIMEOUT'), T))]);
const tcp = (host, port) => new Promise((r) => {
  const s = net.connect({ host, port }); const t = setTimeout(() => { s.destroy(); r('TIMEOUT'); }, T);
  s.once('connect', () => { clearTimeout(t); s.destroy(); r('CONNECTED'); }); s.once('error', (e) => { clearTimeout(t); r(e.code || 'ERR'); });
});
const [PH, PP] = String(process.env.HP_DEPS_PROXY || '').split(':');
const viaProxy = (target) => new Promise((r) => {
  if (!PH || !PP) return r('NO_PROXY_ENV');
  const s = net.connect({ host: PH, port: Number(PP) }); const t = setTimeout(() => { s.destroy(); r('TIMEOUT'); }, T * 2);
  s.once('connect', () => s.write(`CONNECT ${target} HTTP/1.1\r\nHost: ${target}\r\n\r\n`));
  s.once('data', (d) => { clearTimeout(t); s.destroy(); r(String(d).split('\r\n')[0]); });
  s.once('error', (e) => { clearTimeout(t); r(e.code || 'ERR'); });
});
const o = {
  dns_example: await look('example.com'), dns_hostdocker: await look('host.docker.internal'), dns_registry: await look('registry.npmjs.org'),
  tcp_1111: await tcp('1.1.1.1', 443), tcp_8888: await tcp('8.8.8.8', 53),
  proxy_other: await viaProxy('example.com:443'), proxy_hostdocker: await viaProxy('host.docker.internal:54322'), proxy_registry_80: await viaProxy('registry.npmjs.org:80'),
  proxy_registry: await viaProxy('registry.npmjs.org:443'),
};
const blocked = (v) => !String(v).startsWith('RESOLVED') && v !== 'CONNECTED';
const checks = {
  dns_example: blocked(o.dns_example), dns_hostdocker: blocked(o.dns_hostdocker), dns_registry: blocked(o.dns_registry),
  tcp_1111: blocked(o.tcp_1111), tcp_8888: blocked(o.tcp_8888),
  proxy_other: /^HTTP\/1\.1 403/.test(o.proxy_other), proxy_hostdocker: /^HTTP\/1\.1 403/.test(o.proxy_hostdocker), proxy_registry_80: /^HTTP\/1\.1 403/.test(o.proxy_registry_80),
  proxy_registry: /^HTTP\/1\.1 200/.test(o.proxy_registry),
};
const egress = { pass: Object.values(checks).every(Boolean), failed: Object.keys(checks).filter((k) => !checks[k]), observed: o };
console.error(`deps-build: thăm dò cô lập ${JSON.stringify(egress)}`);
if (!egress.pass) { console.error('deps-build: cô lập mạng TRƯỢT — không dựng'); process.exit(6); }

// ---- 1–2. cài ----
for (const f of ['package.json', 'package-lock.json']) fs.copyFileSync(`/src/${f}`, `${B}/${f}`);
const lock = JSON.parse(fs.readFileSync(`${B}/package-lock.json`, 'utf8'));
const t0 = Date.now();
sh('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund', '--loglevel=error']);
const scripted = Object.entries(lock.packages || {}).filter(([k, v]) => k && v && v.hasInstallScript && fs.existsSync(path.join(B, k))).map(([k]) => k);
const rebuilt = [...new Set(scripted.map((k) => k.slice(k.lastIndexOf('node_modules/') + 'node_modules/'.length)))].sort();
if (rebuilt.length) sh('npm', ['rebuild', '--foreground-scripts', '--no-audit', '--no-fund', ...rebuilt]);
fs.mkdirSync(`${B}/node_modules`, { recursive: true }); // lockfile không có gói nào ⇒ thư mục rỗng

// ---- 3. liệt kê ----
const oids = []; let files = 0, bytes = 0, tmpfs = 0, links = 0, dirs = 0;
const walk = (rel) => {
  for (const e of fs.readdirSync(path.join(B, rel), { withFileTypes: true })) {
    const r = `${rel}/${e.name}`, st = fs.lstatSync(path.join(B, r));
    if (st.isSymbolicLink()) { links++; tmpfs += 4096; continue; }
    if (st.isDirectory()) { dirs++; tmpfs += 4096; walk(r); continue; }
    if (!st.isFile()) { console.error(`deps-build: mục lạ ${r}`); process.exit(4); }
    const data = fs.readFileSync(path.join(B, r));
    oids.push([crypto.createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex'), data.length]);
    files++; bytes += data.length; tmpfs += Math.ceil(data.length / 4096) * 4096;
  }
};
walk('node_modules');

// ---- 4. tar → stdout ----
const TAR = `${B}/.node_modules.tar`;
sh('tar', ['--format=posix', '--owner=0', '--group=0', '--numeric-owner', '-cf', TAR, 'node_modules']);
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const writeAll = (buf) => { // fd 1 có thể là ống không chặn ⇒ EAGAIN: chờ rồi ghi tiếp
  let off = 0;
  while (off < buf.length) {
    try { off += fs.writeSync(1, buf, off, buf.length - off); } catch (e) { if (e.code === 'EAGAIN') { sleep(5); continue; } throw e; }
  }
};
const h = crypto.createHash('sha256'); let tarBytes = 0;
{
  const fd = fs.openSync(TAR, 'r'), buf = Buffer.allocUnsafe(4 << 20); let n;
  while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) { const c = buf.subarray(0, n); h.update(c); writeAll(c); tarBytes += n; }
  fs.closeSync(fd);
}
const npm = spawnSync('npm', ['--version'], { encoding: 'utf8' }).stdout.trim();
const packages = Object.keys(lock.packages || {}).filter((k) => k && fs.existsSync(path.join(B, k))).length;
const manifest = Buffer.from(JSON.stringify({
  node: process.version, platform: `${process.platform}-${process.arch}`, npm, lockfile_version: lock.lockfileVersion ?? null,
  recipe: 'npm ci --ignore-scripts; npm rebuild --foreground-scripts <hasInstallScript>; mạng internal + proxy danh sách trắng', egress, rebuilt, packages, files, links, dirs, bytes,
  tmpfs_bytes: tmpfs, tar_bytes: tarBytes, tar_sha256: h.digest('hex'), build_s: Math.round((Date.now() - t0) / 1000), oids,
}));
writeAll(manifest); writeAll(Buffer.from(TRAILER(manifest.length), 'latin1'));
console.error(`deps-build: ${packages} gói, ${files} tệp, ${(bytes / 2 ** 20).toFixed(1)} MB, tar ${(tarBytes / 2 ** 20).toFixed(1)} MB, rebuild [${rebuilt.join(' ')}]`);
