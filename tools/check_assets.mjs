// KIỂM ASSET: mọi URL code còn có thể yêu cầu phải có bản full + lite ở ASSETS_SHA,
// kể cả GLB LM_REPLACES cho QA ?lmproc=off. Không dùng danh sách release để kiểm kho.
//   node tools/check_assets.mjs        (cần đã fetch origin/assets-storage)
//   node tools/check_assets.mjs --release [--out <thư mục build_pages>]
// --release kiểm TỪNG tệp thực tế trước khi kiểm kho; không tin riêng marker build.
import fs from 'node:fs';
import path from 'node:path';
import { checkAudioAssets } from './audio_assets.mjs';
import { checkHorizonAssets } from './horizon_assets.mjs';
import { checkKtx2Assets } from './gfx/ktx2_assets.mjs';
import { execFileSync } from 'node:child_process';
import { collectGlbUrls, releaseBanReasons, releaseBanReason, releaseBanErrors, parseAssetsSha, liteOf } from './asset_urls.mjs';
import { DEFAULT_OUT } from './build_pages.mjs';

const root = new URL('..', import.meta.url);
const read = p => fs.readFileSync(new URL(p, root), 'utf8');
const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();

function releasePaths(dir, prefix = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const rel = prefix + entry.name;
    if (entry.isSymbolicLink()) throw new Error(`TỪ CHỐI: ${rel} là symlink trong bản phát hành`);
    return entry.isDirectory() ? releasePaths(path.join(dir, entry.name), rel + '/') : [rel];
  });
}

try {
  const reasons = releaseBanReasons(read);
  if (process.argv.includes('--release')) {
    const outIndex = process.argv.indexOf('--out');
    if (outIndex >= 0 && !process.argv[outIndex + 1]) throw new Error('--out cần đường dẫn bản dựng');
    const out = path.resolve(outIndex >= 0 ? process.argv[outIndex + 1] : DEFAULT_OUT);
    if (!fs.existsSync(out)) throw new Error(`Chưa có bản phát hành ${out}; chạy node tools/build_pages.mjs trước`);
    const paths = releasePaths(out), errors = releaseBanErrors(paths, reasons);
    if (errors.length) throw new Error(errors.join('\n'));
    console.log(`Release guard: ${paths.length} tệp, không có GLB bị cấm (${out})`);
  }

  const urls = collectGlbUrls(read);
  for (const url of urls) {
    const why = releaseBanReason(url, reasons);
    if (why) console.log(`KHÔNG PHÁT HÀNH: ${url} (${why}); vẫn kiểm full/lite tại pin`);
  }
  const sha = parseAssetsSha(read('js/assets.js'));
  if (!sha) throw new Error('Không tìm thấy ASSETS_SHA trong js/assets.js');
  let tree;
  try { tree = git(['ls-tree', '-r', '--name-only', sha]).split('\n'); }
  catch { throw new Error(`git ls-tree thất bại — ASSETS_SHA ${sha} không có ở local? Chạy: git fetch origin assets-storage`); }
  const have = new Set(tree);
  let bad = 0;
  for (const [label, check] of [
    ['Audio storage', () => checkAudioAssets(root)],
    ['Horizon storage', () => checkHorizonAssets(root, sha)],
    ['KTX2 storage', () => checkKtx2Assets(root, sha)],
  ]) {
    try { console.log(label + ':', check()); } catch (e) { console.error(e.message); bad++; }
  }
  for (const u of urls) {
    const ok = have.has(u), okL = have.has(liteOf(u));
    console.log(`${ok ? 'OK  ' : 'MISS'} ${u.padEnd(34)} ${okL ? 'lite OK' : 'lite MISS'}`);
    if (!ok || !okL) bad++;
  }
  const head = git(['rev-parse', '--short', 'origin/assets-storage']);
  console.log(`\nASSETS_SHA ${sha} | origin/assets-storage ${head} ${head.startsWith(sha) || sha.startsWith(head) ? '(khớp)' : '(KHÁC — cập nhật ASSETS_SHA?)'}`);
  console.log(bad ? `==> THIẾU/LỖI ${bad} mục` : '==> ĐỦ');
  process.exitCode = bad ? 1 : 0;
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
