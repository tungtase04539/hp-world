// tests/pages/build_pages.test.mjs — luật CẤM / CHO PHÉP của bản dựng Cloudflare Pages (tools/build_pages.mjs) +
// deploy_pages khi chưa đăng nhập. Chạy: node --test tests/pages/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { globToRegExp, compileRules, denyReason, selectFiles, checkOutput, checkRefs, planBuild, makeHeaders } from '../../tools/build_pages.mjs';
import { parseIpRemoved, parseAssetsSha } from '../../tools/asset_urls.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/pages_manifest.json'), 'utf8'));
const rules = compileRules(MANIFEST);
const MiB = 1024 * 1024;

test('glob: ** nhiều cấp, * một tên, {a,b}, không phân biệt hoa thường', () => {
  assert.ok(globToRegExp('js/**/*.js').test('js/main.js'));
  assert.ok(globToRegExp('js/**/*.js').test('js/net/net.js'));
  assert.ok(!globToRegExp('js/*.js').test('js/net/net.js'));
  assert.ok(globToRegExp('**/*.md').test('README.md'));
  assert.ok(globToRegExp('**/*.md').test('docs/a/b.MD'));
  assert.ok(globToRegExp('**/*.{jpg,png}').test('audit/x/y.PNG'));
  assert.ok(!globToRegExp('index.html').test('xindex.html'));
});

test('cấm cứng: audit/, server/, docs/, .env, khoá, .md, node_modules, .claude, ảnh — dù manifest có cho phép', () => {
  for (const p of ['audit/550_pano_dai_trung_tam_hai_phong/pano_001/0.jpg', 'audit/audit_done.json', 'server/.env', 'server/src/config.js',
    'docs/multiplayer/VAN_HANH.md', 'README.md', 'js/README.md', '.env', 'js/.env.local', 'keys/deploy.pem', 'x/ID_RSA', 'a/id_ed25519.pub',
    'tools/qa/node_modules/x/index.js', '.claude/settings.json', 'js/.claude/x.js', 'tools/build_pages.mjs', 'assets/img_bacho.jpg',
    'css/bg.webp', 'lib/secret_stuff.js', '.github/workflows/deploy-pages.yml', 'server/ops/cloudflared/config.yml']) {
    assert.ok(denyReason(p, rules), `phải cấm: ${p}`);
  }
  for (const p of ['index.html', 'js/main.js', 'js/net/net.js', 'lib/three.module.js', 'assets/nhahat.glb', 'assets_lite/ga.glb', 'version.json', '_headers', '404.html']) {
    assert.equal(denyReason(p, rules), null, `phải cho: ${p}`);
  }
  assert.ok(denyReason('js/../audit/x.jpg', rules), 'đường dẫn có .. bị cấm');
});

test('manifest cho phép audit/** / docs/** / server/** → TỪ CHỐI (refused), không lặng lẽ chép', () => {
  const bad = compileRules({ ...MANIFEST, include: [...MANIFEST.include, { glob: 'audit/**' }, { glob: 'docs/**/*.md' }, { glob: 'server/**' }] });
  const r = selectFiles(['index.html', 'audit/satellite/real_1.png', 'docs/a.md', 'server/.env.example', 'js/main.js'], bad);
  assert.deepEqual(r.files, ['index.html', 'js/main.js']);
  assert.deepEqual(r.refused.map((x) => x.path), ['audit/satellite/real_1.png', 'docs/a.md', 'server/.env.example']);
});

test('tools/ và ảnh: chỉ miễn khi ghi ĐÍCH DANH trong include (glob rộng vẫn bị cấm)', () => {
  const wide = compileRules({ ...MANIFEST, include: [...MANIFEST.include, { glob: 'tools/**/*.json' }] });
  assert.deepEqual(selectFiles(['tools/pages_manifest.json'], wide).refused.map((x) => x.path), ['tools/pages_manifest.json']);
  const exact = compileRules({ ...MANIFEST, include: [...MANIFEST.include, { glob: 'tools/runtime_table.json' }, { glob: 'img/logo.png' }] });
  assert.deepEqual(selectFiles(['tools/runtime_table.json', 'img/logo.png'], exact).files, ['tools/runtime_table.json', 'img/logo.png']);
  // nhưng audit/ không bao giờ được miễn, kể cả đích danh
  const au = compileRules({ ...MANIFEST, include: [...MANIFEST.include, { glob: 'audit/satellite/real_1.png' }] });
  assert.equal(selectFiles(['audit/satellite/real_1.png'], au).files.length, 0);
});

test('exclude: khớp include nhưng cố ý không phát hành (không lỗi)', () => {
  const r = selectFiles(['js/shared/textfilter.js', 'js/shared/codec.js', 'lib/jsm/environments/RoomEnvironment.js'], rules);
  assert.deepEqual(r.files, ['js/shared/codec.js']);
  assert.equal(r.refused.length, 0);
});

test('giới hạn Cloudflare Pages: > 25 MiB/tệp, > 20.000 tệp, trùng tên → lỗi; manifest không nới được', () => {
  assert.equal(checkOutput([{ path: 'assets/a.glb', size: 25 * MiB }], rules).length, 0);
  assert.match(checkOutput([{ path: 'assets/a.glb', size: 25 * MiB + 1 }], rules)[0], /MiB/);
  const many = Array.from({ length: 20001 }, (_, i) => ({ path: `js/x${i}.js`, size: 1 }));
  assert.ok(checkOutput(many, rules).some((e) => /20000/.test(e)));
  const loose = compileRules({ ...MANIFEST, limits: { maxFileBytes: 100 * MiB, maxFiles: 1e6 } });
  assert.equal(loose.limits.maxFileBytes, 25 * MiB);
  assert.equal(loose.limits.maxFiles, 20000);
  assert.ok(checkOutput([{ path: 'js/a.js', size: 1 }, { path: 'JS/A.js', size: 1 }], rules).some((e) => /trùng/.test(e)));
  assert.ok(checkOutput([{ path: 'audit/x.json', size: 1 }], rules).some((e) => /cấm/.test(e)), 'đầu ra cuối cũng qua lưới cấm');
});

test('đồ thị tham chiếu: import thiếu → báo; importmap; chú thích không tính', () => {
  const files = new Map([
    ['index.html', '<script type="importmap">{ "imports": { "three": "./lib/three.module.js", "three/addons/": "./lib/jsm/" } }</script><link href="css/s.css"><script type="module" src="js/main.js"></script>'],
    ['js/main.js', "import * as T from 'three';\nimport { G } from 'three/addons/loaders/G.js';\n// import('./js/ghost.js') trong chú thích\nconst w = new Worker(new URL('./w.js', import.meta.url));\nconst n = await import('./net/net.js');\nconst s = \"from 'srgb-linear'\";"],
    ['js/w.js', ''], ['lib/three.module.js', ''], ['lib/jsm/loaders/G.js', ''],
  ]);
  const all = new Set([...files.keys(), 'css/s.css']);
  const r = checkRefs(files, all);
  assert.deepEqual(r.missing, ['js/main.js → ./net/net.js (js/net/net.js) không có trong bản dựng']);
  assert.ok(r.reached.has('js/w.js') && r.reached.has('lib/jsm/loaders/G.js') && r.reached.has('css/s.css'));
});

test('_headers: GLB cache dài, index/version.json không cache, không có CSP/COEP làm hỏng Worker/WebSocket', () => {
  const h = makeHeaders();
  assert.match(h, /\/assets\/\*\n {2}Cache-Control: public, max-age=31536000, immutable/);
  assert.match(h, /\/assets_lite\/\*\n {2}Cache-Control: public, max-age=31536000, immutable/);
  assert.match(h, /\/index\.html\n {2}Cache-Control: no-cache/);
  assert.match(h, /\/version\.json\n {2}Cache-Control: no-store/);
  assert.ok(!/Content-Security-Policy|Cross-Origin-Embedder-Policy/.test(h));
  assert.match(h, /X-Content-Type-Options: nosniff/);
});

const assetsJs = fs.readFileSync(path.join(ROOT, 'js/assets.js'), 'utf8');
let haveAssets = false;
try { execFileSync('git', ['-C', ROOT, 'cat-file', '-e', parseAssetsSha(assetsJs) + '^{commit}']); haveAssets = true; } catch (e) { }

test('kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD', { skip: !haveAssets && 'thiếu ASSETS_SHA ở local (git fetch origin assets-storage)' }, () => {
  const p = planBuild({ repo: ROOT, commit: 'HEAD', manifest: MANIFEST });
  assert.deepEqual(p.errors, []);
  const paths = p.plan.map((e) => e.path);
  for (const x of paths) assert.equal(denyReason(x, rules), null, x);
  assert.ok(!paths.some((x) => /^(audit|server|docs|tools|tests)\//.test(x) || /\.(md|jpg|png)$/i.test(x)));
  const ip = parseIpRemoved(assetsJs);
  assert.ok(ip && ip.size > 0);
  const glbs = paths.filter((x) => x.endsWith('.glb'));
  assert.ok(glbs.length > 0);
  for (const g of glbs) assert.ok(!ip.has(g.replace(/^assets_lite\//, 'assets/')), `GLB gỡ vì bản quyền lọt vào: ${g}`);
  for (const g of glbs.filter((x) => x.startsWith('assets/'))) assert.ok(paths.includes(g.replace(/^assets\//, 'assets_lite/')), `thiếu lite của ${g}`);
  for (const must of ['index.html', 'js/main.js', 'js/assets.js', 'lib/three.module.js', 'css/style.css', 'sw.js', 'netprobe.html', 'version.json', '_headers', '404.html']) assert.ok(paths.includes(must), must);
  const v = JSON.parse(p.plan.find((e) => e.path === 'version.json').content);
  assert.equal(v.sha, execFileSync('git', ['-C', ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim());
  assert.match(v.date, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
});

test('kế hoạch dựng với manifest cho phép audit/** → có lỗi, buildPages sẽ không ghi', { skip: !haveAssets && 'thiếu ASSETS_SHA' }, () => {
  const p = planBuild({ repo: ROOT, commit: 'HEAD', manifest: { ...MANIFEST, include: [...MANIFEST.include, { glob: 'audit/**' }] } });
  assert.ok(p.errors.some((e) => /^audit\/.*bị CẤM/.test(e)));
});

test('deploy_pages: chưa đăng nhập Cloudflare → in hướng dẫn cho chủ dự án, thoát 2, không in thông tin tài khoản', () => {
  const stub = path.join(ROOT, 'tests/pages/stub_wrangler.mjs');
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/deploy_pages.mjs')], {
    encoding: 'utf8', env: { ...process.env, HPW_WRANGLER: `"${process.execPath}" "${stub}"`, STUB_WHOAMI: 'out' },
  });
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /wrangler@4 login/);
  assert.ok(!/stub-account-id|stub@example/.test(r.stdout + r.stderr));
  const bad = spawnSync(process.execPath, [path.join(ROOT, 'tools/deploy_pages.mjs'), '--project', 'Bad Name;rm'], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /không hợp lệ/);
});

test('js/assets.js ASSET_SRC: *.pages.dev → pages; github.io/host lạ → cdn (cờ ?assetsrc bị bỏ qua); localhost → local, cờ chỉ có tác dụng ở đây', () => {
  const isLocal = assetsJs.match(/^const IS_LOCAL = .*$/m)[0];
  const block = assetsJs.slice(assetsJs.indexOf('const PAGES_HOST'), assetsJs.indexOf('})();', assetsJs.indexOf('export const ASSET_SRC')) + 5)
    .replace('export const ASSET_SRC', 'const ASSET_SRC');
  const decide = (href) => {
    const u = new URL(href);
    // eslint-disable-next-line no-new-func
    return new Function('location', `${isLocal}\n${block}\nreturn ASSET_SRC;`)({ hostname: u.hostname, search: u.search });
  };
  assert.equal(decide('https://haiphong3d.pages.dev/'), 'pages');
  assert.equal(decide('https://abc123.haiphong3d.pages.dev/?assetsrc=cdn'), 'pages');
  assert.equal(decide('https://tungtase04539.github.io/hp-world/'), 'cdn');
  assert.equal(decide('https://tungtase04539.github.io/hp-world/?assetsrc=pages'), 'cdn');
  assert.equal(decide('https://evil.example/?assetsrc=pages'), 'cdn');
  assert.equal(decide('https://pages.dev.evil.example/'), 'cdn');
  assert.equal(decide('http://127.0.0.1:8471/index.html'), 'local');
  assert.equal(decide('http://127.0.0.1:8471/index.html?assetsrc=pages'), 'pages');
  assert.equal(decide('http://localhost:8471/?assetsrc=cdn'), 'cdn');
  assert.match(assetsJs, /ASSET_SRC === 'pages' \? u \+ '\?v=' \+ ASSETS_SHA/);
});
