// deps-build.mjs — chạy TRONG container dựng phụ thuộc của box_codex --deps (tools/ai/box_deps.mjs, KNOWLEDGE §8d "Phụ thuộc").
// Container: node:24-bookworm-slim (ghim digest như Dockerfile.2), mạng thường (registry npm công khai), uid 1000, rootfs chỉ đọc,
// KHÔNG bí mật, KHÔNG repo — /src (chỉ đọc) chỉ có package.json + package-lock.json + script này; /out (ghi) nhận kết quả.
// Không phải ảnh hp-box và KHÔNG chạy mã do relay viết: cùng mức tin cậy với `npm ci` trên máy chủ.
//   1. npm ci --ignore-scripts (không chạy script cài đặt nào của gói).
//   2. Gói có `hasInstallScript` trong lockfile (vd gói tự biên dịch nhị phân native) ⇒ `npm rebuild --foreground-scripts <tên>` CHỈ
//      các gói đó (bản Linux đúng nền tảng). Gói nhị phân dạng optionalDependencies theo os/cpu (sharp ≥ 0.33: @img/sharp-linux-x64 +
//      @img/sharp-libvips-linux-x64) không cần script — npm ci đã chọn đúng bản linux-x64 glibc.
//   3. Liệt kê mọi tệp thường của node_modules: cỡ + OID blob git (sha1 "blob <n>\0" + nội dung) — máy chủ dùng để TỪ CHỐI patch chép
//      nguyên một tệp phụ thuộc vào repo; cỡ tmpfs (làm tròn trang 4 KiB) cho cổng /work + RAM.
//   4. tar (posix) node_modules → /out/node_modules.tar; /out/manifest.json.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawnSync } from 'child_process';

const B = '/b', OUT = '/out';
const sh = (cmd, a) => {
  const r = spawnSync(cmd, a, { cwd: B, stdio: ['ignore', 'inherit', 'inherit'], env: process.env });
  if (r.status !== 0) { console.error(`deps-build: ${cmd} ${a.join(' ')} thoát ${r.status}${r.error ? ' ' + r.error.message : ''}`); process.exit(3); }
};
for (const f of ['package.json', 'package-lock.json']) fs.copyFileSync(`/src/${f}`, `${B}/${f}`);
const lock = JSON.parse(fs.readFileSync(`${B}/package-lock.json`, 'utf8'));
const t0 = Date.now();
sh('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund', '--loglevel=error']);
const scripted = Object.entries(lock.packages || {}).filter(([k, v]) => k && v && v.hasInstallScript && fs.existsSync(path.join(B, k))).map(([k]) => k);
const rebuilt = [...new Set(scripted.map((k) => k.slice(k.lastIndexOf('node_modules/') + 'node_modules/'.length)))].sort();
if (rebuilt.length) sh('npm', ['rebuild', '--foreground-scripts', '--no-audit', '--no-fund', ...rebuilt]);
fs.mkdirSync(`${B}/node_modules`, { recursive: true }); // lockfile không có gói nào ⇒ thư mục rỗng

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
sh('tar', ['--format=posix', '--owner=0', '--group=0', '--numeric-owner', '-cf', `${OUT}/node_modules.tar`, 'node_modules']);
const tar = fs.readFileSync(`${OUT}/node_modules.tar`);
const npm = spawnSync('npm', ['--version'], { encoding: 'utf8' }).stdout.trim();
const packages = Object.keys(lock.packages || {}).filter((k) => k && fs.existsSync(path.join(B, k))).length;
fs.writeFileSync(`${OUT}/manifest.json`, JSON.stringify({
  node: process.version, platform: `${process.platform}-${process.arch}`, npm, lockfile_version: lock.lockfileVersion ?? null,
  recipe: 'npm ci --ignore-scripts; npm rebuild --foreground-scripts <hasInstallScript>', rebuilt, packages, files, links, dirs, bytes,
  tmpfs_bytes: tmpfs, tar_bytes: tar.length, tar_sha256: crypto.createHash('sha256').update(tar).digest('hex'), build_s: Math.round((Date.now() - t0) / 1000), oids,
}));
console.log(`deps-build: ${packages} gói, ${files} tệp, ${(bytes / 2 ** 20).toFixed(1)} MB, tar ${(tar.length / 2 ** 20).toFixed(1)} MB, rebuild [${rebuilt.join(' ')}]`);
