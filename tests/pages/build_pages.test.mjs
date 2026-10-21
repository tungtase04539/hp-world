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
  assert.ok((p.signKnown['js/world.js'] || 0) > 0, 'tên biển thật đã biết trong world.js phải được ĐẾM và cảnh báo (chờ gỡ)');
  assert.equal(p.provenanceHits['js/world.js'], rules.provenanceAck.get('js/world.js'));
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

test('js/assets.js ASSET_SRC: github.io → cdn; *.pages.dev / tên miền riêng / IP LAN / host lạ → pages (cùng origin; cờ ?assetsrc bị bỏ qua); localhost → local, cờ chỉ có tác dụng ở đây', () => {
  const isLocal = assetsJs.match(/^const IS_LOCAL = .*$/m)[0];
  const block = assetsJs.slice(assetsJs.indexOf('const CDN_HOST'), assetsJs.indexOf('})();', assetsJs.indexOf('export const ASSET_SRC')) + 5)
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
  assert.equal(decide('https://evil.example/?assetsrc=cdn'), 'pages');
  assert.equal(decide('https://game.haiphong3d.vn/'), 'pages', 'tên miền riêng: GLB cùng origin, không cần sửa mã');
  assert.equal(decide('http://192.168.1.20:8080/'), 'pages', 'điện thoại thử qua LAN');
  assert.equal(decide('https://github.io.evil.example/'), 'pages');
  assert.equal(decide('https://abc.github.io/hp-world/?assetsrc=local'), 'cdn');
  assert.equal(decide('http://127.0.0.1:8471/index.html'), 'local');
  assert.equal(decide('http://127.0.0.1:8471/index.html?assetsrc=pages'), 'pages');
  assert.equal(decide('http://localhost:8471/?assetsrc=cdn'), 'cdn');
  assert.match(assetsJs, /ASSET_SRC === 'pages' \? u \+ '\?v=' \+ ASSETS_SHA/);
});

// ---------- vòng sửa 1 (phản biện 21/10/2026) ----------
import { checkContent } from '../../tools/build_pages.mjs';
import { genericSign, isAllowedSignText, FALLBACK_SIGNS, LANDMARK_SIGNS } from '../../tools/pano_loop/sign_generic.mjs';
import { parseProjectDomain, parseDeployDomain, resolveSite } from '../../tools/deploy_pages.mjs';
import { checkGone, cdnUrls } from '../../tools/check_cdn_gone.mjs';

test('lưới nội dung: khoá / ảnh base64 / máy chủ ảnh Google / C:/Users → cấm; ảnh thử 1×1 nhỏ thì qua', () => {
  const bad = {
    'js/a.js': "const k = 'AIza" + 'x'.repeat(35) + "';",
    'js/b.js': "const k = 'sk-ant-" + 'a'.repeat(30) + "';",
    'js/c.js': "const t = 'ghp_" + 'A'.repeat(36) + "';",
    'js/d.js': 'const img = "data:image/jpeg;base64,' + 'A'.repeat(2000) + '";',
    'js/e.js': "fetch('https://lh5.googleusercontent.com/p/x=w800')",
    'js/f.js': "// nguồn: https://streetviewpixels-pa.googleapis.com/v1/thumbnail",
    'js/g.js': '// bảng ở ' + ['C:', 'Users', 'Admin', 'hp-world-work', 'x.json'].join(String.fromCharCode(92)),
    'js/g2.js': '// bảng ở C:/Users/Admin/hp-world-work/x.json',
    'css/h.css': '-----BEGIN RSA PRIVATE KEY-----',
  };
  for (const [p, src] of Object.entries(bad)) assert.ok(checkContent(p, src, rules).errors.length, `phải cấm: ${p}`);
  const ok = { 'js/a.js': "image.src = 'data:image/avif;base64," + 'A'.repeat(430) + "';", 'js/b.js': "const desk-top = 1; const task = 'sk-1';" };
  for (const [p, src] of Object.entries(ok)) assert.deepEqual(checkContent(p, src, rules).errors, [], p);
});

test('lưới nội dung: dấu vết audit/ / Street View chỉ qua ở tệp đã ghi trong provenanceAcknowledged (và được đánh dấu)', () => {
  const src = '// GENERATED từ audit/audit_enriched.json (551 pano Street View)\nexport const X = 1;';
  assert.match(checkContent('js/new_table.js', src, rules).errors[0], /provenanceAcknowledged/);
  const c = checkContent('js/facade_evidence.js', src.replace(' (551 pano Street View)', ''), rules);   // maxHits 1
  assert.deepEqual(c.errors, []);
  assert.equal(c.provenance, 1);
  assert.equal(checkContent('js/facade_evidence.js', 'export const X = 1;', rules).provenance, 0);
});

// ---------- vòng sửa 2 (phản biện 21/10/2026) ----------
import { signLikeLiterals, signFindings, signHash, nextSignBaseline, parseSignBaseline, SIGN_BASELINE_PATH } from '../../tools/build_pages.mjs';

test('provenanceAcknowledged theo SỐ LẦN NHẮC (maxHits), không miễn cả tệp: thêm ghi chú Street View mới vào world.js → từ chối', () => {
  for (const r of MANIFEST.provenanceAcknowledged) assert.ok(Number.isInteger(r.maxHits) && r.maxHits >= 1, `${r.path}: thiếu maxHits`);
  const max = rules.provenanceAck.get('js/world.js');
  const at = (n) => Array.from({ length: n }, (_, i) => `// ${i}: đối chiếu Street View`).join('\n');
  const ok = checkContent('js/world.js', at(max), rules);
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.provenance, max);
  assert.match(checkContent('js/world.js', at(max + 1), rules).errors.join('\n'), /maxHits/);
  // manifest cũ không ghi maxHits → coi là 0 → mọi lần nhắc bị chặn
  const r0 = compileRules({ ...MANIFEST, provenanceAcknowledged: [{ path: 'js/world.js' }] });
  assert.match(checkContent('js/world.js', at(1), r0).errors.join('\n'), /maxHits 0/);
});

test('chữ giống biển hiệu trong MỌI tệp mã: tên cửa hàng thật MỚI → từ chối; từ chung / đã biết / được duyệt → qua', () => {
  const src = [
    "s.add(dlSign('PHỞ QUANG TRUNG', '#b3241c', '#ffd54a', 40));",
    "s.add(dlSign('PHỞ', '#b3241c', '#ffd54a', 40));",
    "const SHOWROOMS = ['TOẢN AUTO', 'Ô TÔ'];",
    "const k = 'DEPTH_TEST', u = 'Xin chào', t = `${name} AUTO`, e = 'HTTP';",
  ].join('\n');
  assert.deepEqual(signLikeLiterals(src), ['PHỞ QUANG TRUNG', 'PHỞ', 'TOẢN AUTO', 'Ô TÔ']);
  const r1 = checkContent('js/new_district.js', src, rules);
  assert.match(r1.errors.join('\n'), /2 chữ MỚI giống chữ biển hiệu.*'PHỞ QUANG TRUNG' \| 'TOẢN AUTO'/);
  // đã biết (baseline băm, theo TỪNG tệp) → không lỗi, đếm vào cảnh báo
  const rb = { ...rules, signBaseline: parseSignBaseline({ files: { 'js/new_district.js': [signHash('PHỞ QUANG TRUNG'), signHash('TOẢN AUTO')] } }) };
  const r2 = checkContent('js/new_district.js', src, rb);
  assert.deepEqual(r2.errors, []);
  assert.equal(r2.signKnown, 2);
  assert.ok(checkContent('js/other.js', src, rb).errors.length, 'baseline của tệp khác không miễn cho tệp này');
  // chủ dự án duyệt cụm từ chung / khẩu hiệu
  const ra = compileRules({ ...MANIFEST, signTextAllowed: ['PHỞ QUANG TRUNG', 'TOẢN  AUTO'] });
  assert.deepEqual(checkContent('js/new_district.js', src, ra).errors, []);
  // tệp không phải mã (.json, .css) không quét chữ biển
  assert.deepEqual(checkContent('manifest.json', '{"name": "HẢI PHÒNG QUÁN"}', rules).errors, []);
});

test('pages_sign_baseline.json: chỉ BĂM (không chép tên thật), chỉ THU NHỎ, có tên thật đã biết của world.js', () => {
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, SIGN_BASELINE_PATH), 'utf8'));
  const all = Object.values(j.files).flat();
  assert.ok(all.length > 0);
  for (const h of all) assert.match(h, /^[0-9a-f]{12}$/);
  assert.ok(new Set(j.files['js/world.js']).has(signHash('TOẢN AUTO')), 'tên thật world.js:1837 phải nằm trong danh sách ĐÃ BIẾT (cảnh báo), không bị coi là sạch');
  assert.ok(!Object.values(j.files).flat().includes(signHash('PHỞ')), 'từ chung không vào baseline');
  const old = { files: { 'js/a.js': [signHash('A B'), signHash('C D')] } };
  assert.deepEqual(nextSignBaseline(old, { 'js/a.js': ['C D', 'E F'], 'js/b.js': ['G H'] }), { 'js/a.js': [signHash('C D')] }, 'không bao giờ thêm');
  assert.deepEqual(nextSignBaseline(null, { 'js/a.js': ['E F'] }), { 'js/a.js': [signHash('E F')] }, 'khởi tạo');
  // mã nguồn hiện tại ⊆ baseline (nếu không, build từ chối — test ở planBuild HEAD)
  const world = fs.readFileSync(path.join(ROOT, 'js/world.js'), 'utf8');
  const sf = signFindings('js/world.js', world, { ...rules, signBaseline: parseSignBaseline(j) });
  assert.ok(sf.known.includes('TOẢN AUTO'));
});

test('ghi công trong game: không nói "ghi công các tác giả" khi chưa có tên tác giả; không nói mọi mô hình từ Commons', () => {
  const i18n = fs.readFileSync(path.join(ROOT, 'js/i18n.js'), 'utf8');
  assert.ok(!/ghi công các tác giả ảnh|credit to the photo authors/.test(i18n));
  assert.match(i18n, /phần lớn từ Wikimedia Commons/);
  assert.match(i18n, /mostly from Wikimedia Commons/);
});

test('biển hiệu: tên kinh doanh / tên người → từ chung theo loại; địa danh công cộng giữ; js/shopsigns.js chỉ có từ chung', () => {
  assert.equal(genericSign('PHỞ QUANG TRUNG'), 'PHỞ');
  assert.equal(genericSign('PHÒNG RĂNG MINH QUANG'), 'NHA KHOA');
  assert.equal(genericSign('PHÚC TRUNG HAIR DESIGNER'), 'SALON TÓC');
  assert.equal(genericSign('TOẢN AUTO'), 'Ô TÔ');
  assert.equal(genericSign('BƯU ĐIỆN VIỆT NAM'), 'BƯU ĐIỆN');
  assert.equal(genericSign('CÀ PHÊ SƠN HÀ'), 'CÀ PHÊ');
  assert.equal(genericSign('TÀO PHỚ CÔ VÀNG'), 'CHÈ');
  assert.ok(FALLBACK_SIGNS.includes(genericSign('KIM THANH')), 'tên người trần → từ chung dự phòng');
  assert.equal(genericSign('KIM THANH'), genericSign('KIM THANH'), 'ổn định giữa các lần sinh');
  assert.equal(genericSign('GA HẢI PHÒNG'), 'GA HẢI PHÒNG');
  for (const t of LANDMARK_SIGNS) assert.ok(!/SHOP|HAIR|COFFEE|NHÀ THUỐC|SALON/.test(t), `LANDMARK_SIGNS chỉ là công trình công cộng: ${t}`);
  const shopsigns = fs.readFileSync(path.join(ROOT, 'js/shopsigns.js'), 'utf8');
  assert.deepEqual(checkContent('js/shopsigns.js', shopsigns, rules).errors, []);
  const named = shopsigns.replace('"TẠP HÓA"', '"PHỞ QUANG TRUNG"');
  assert.match(checkContent('js/shopsigns.js', named, rules).errors.join('\n'), /KHÔNG phải từ chung/);
  assert.ok(!isAllowedSignText('THẨM MỸ MẮT ĐẸP BS. CHIẾN'));
});

test('deploy_pages: tên miền THẬT của dự án (tên trùng → có đuôi), không kiểm theo url manifest khi không biết', () => {
  const table = [
    '┌──────────────┬───────────────────────────────┬──────────────┬───────────────┐',
    '│ Project Name │ Project Domains               │ Git Provider │ Last Modified │',
    '├──────────────┼───────────────────────────────┼──────────────┼───────────────┤',
    '│ haiphong3d-x │ haiphong3d-x.pages.dev        │ No           │ 1 day ago     │',
    '│ haiphong3d   │ haiphong3d-7ux.pages.dev, game.example.vn │ No │ 1 minute ago │',
    '└──────────────┴───────────────────────────────┴──────────────┴───────────────┘',
  ].join('\n');
  assert.equal(parseProjectDomain(table, 'haiphong3d'), 'haiphong3d-7ux.pages.dev');
  assert.equal(parseProjectDomain(table, 'khac'), null);
  assert.equal(parseProjectDomain('| haiphong3d | haiphong3d.pages.dev | No |', 'haiphong3d'), 'haiphong3d.pages.dev');
  assert.equal(parseDeployDomain('✨ Deployment complete! Take a peek over at https://1a2b3c4d.haiphong3d-7ux.pages.dev'), 'haiphong3d-7ux.pages.dev');
  assert.equal(parseDeployDomain('không có địa chỉ'), null);
  assert.deepEqual(resolveSite('https://haiphong3d.pages.dev/', 'haiphong3d.pages.dev'), { url: 'https://haiphong3d.pages.dev/', mismatch: false });
  assert.deepEqual(resolveSite('https://haiphong3d.pages.dev/', 'haiphong3d-7ux.pages.dev'), { url: 'https://haiphong3d-7ux.pages.dev/', mismatch: true });
  assert.deepEqual(resolveSite('https://haiphong3d.pages.dev/', null), { url: null, mismatch: false });
});

test('check_cdn_gone: repo công khai / không rõ → không hỏi jsDelivr; riêng tư → báo URL còn phát', async () => {
  const urls = ['https://cdn.jsdelivr.net/gh/a/b@1234567/assets/x.glb', 'https://cdn.jsdelivr.net/gh/a/b@1234567/assets/y.glb'];
  const mk = (apiStatus, served) => { const seen = []; return { seen, f: async (u) => { seen.push(u); return { status: u.includes('api.github.com') ? apiStatus : (served.includes(u) ? 200 : 404) }; } }; };
  let m = mk(200, []);
  let r = await checkGone({ urls, fetchImpl: m.f });
  assert.equal(r.publicRepo, true); assert.equal(m.seen.length, 1, 'repo công khai: không hỏi jsDelivr');
  m = mk(403, []);
  r = await checkGone({ urls, fetchImpl: m.f });
  assert.equal(r.unknown, true); assert.equal(m.seen.length, 1, 'GitHub API 403: không đoán là riêng tư');
  m = mk(404, [urls[1]]);
  r = await checkGone({ urls, fetchImpl: m.f });
  assert.deepEqual(r.served, [urls[1]]);
  assert.equal(r.publicRepo, false);
  if (haveAssets) {
    const all = cdnUrls(ROOT, [parseAssetsSha(assetsJs)]);
    assert.ok(all.some((u) => /@[0-9a-f]{7}\/assets\/baotang\.glb$/.test(u)), 'gồm cả GLB IP_REMOVED (đã phát qua jsDelivr trước đây)');
    assert.ok(all.some((u) => /assets_lite\//.test(u)));
  }
});

test('mirror GitHub Pages: bỏ tools/ docs/ tests/ *.md ảnh; commit mirror không có cha', () => {
  const yml = fs.readFileSync(path.join(ROOT, '.github/workflows/deploy-pages.yml'), 'utf8');
  assert.match(yml, /git rm -r -q --cached --ignore-unmatch -- tools docs tests proto \.claude/);
  assert.match(yml, /:\(glob\)\*\*\/\*\.md/);
  assert.match(yml, /:\(glob\)\*\*\/\*\.\[jJ\]\[pP\]\[gG\]/);
  assert.ok(!/commit-tree "\$TREE" -p HEAD/.test(yml), 'không kéo lịch sử (blob audit/) vào gh-pages');
});
