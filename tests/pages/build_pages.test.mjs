// tests/pages/build_pages.test.mjs — luật CẤM / CHO PHÉP của bản dựng Cloudflare Pages (tools/build_pages.mjs) +
// deploy_pages khi chưa đăng nhập. Chạy: node --test tests/pages/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { ROBOTS_TXT, releaseText, stripHtml } from '../../tools/build_pages.mjs';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { globToRegExp, compileRules, denyReason, selectFiles, checkOutput, checkRefs, planBuild, buildPages, makeHeaders } from '../../tools/build_pages.mjs';
import { parseIpRemoved, parseAssetsSha } from '../../tools/asset_urls.mjs';
import { envSkip, gitHas } from '../helpers/env_gate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/pages_manifest.json'), 'utf8'));
const rules = compileRules(MANIFEST);
const MiB = 1024 * 1024;

// REL2: exact self-made activities3d PNGs; every admitted byte is pinned.
const ACTIVITY_PNGS = new Map([
  ["assets/uikit/activities/fish/fish-ca-doi-256.png",{"bytes": 19019,"size": [256,256],"sha256": "58eaef5ae421a3cbb16d7b9ace233c0fc5d932bd5248b322fac33ddbd4d549e9"}],
  ["assets/uikit/activities/fish/fish-ca-ro-phi-256.png",{"bytes": 23997,"size": [256,256],"sha256": "d8e646b72e52ae6d6a13e5c4a57a03e21795772bd85fd20045459f3e7a16f341"}],
  ["assets/uikit/activities/fish/fish-ca-chep-256.png",{"bytes": 18497,"size": [256,256],"sha256": "0d479e332b4a5ce8c8c1361d7923cb72fa11bfd82c95b2fbf29ce9263f892358"}],
  ["assets/uikit/activities/fish/fish-ca-bong-256.png",{"bytes": 15552,"size": [256,256],"sha256": "436cc91773b3f888d500c052ef929aabab06b4793486cca8610ab624df27f865"}],
  ["assets/uikit/activities/kite-canh-en-512.png",{"bytes": 48862,"size": [512,512],"sha256": "8092dea96906de85c1d00d71c13ab7f3ba8e76fdf0fb8ffbdc098b9dd8ccb8c9"}],
  ["assets/uikit/activities/kite-canh-en-256.png",{"bytes": 21522,"size": [256,256],"sha256": "6e12017a3bf3d6509e7d08137d69a82c226d375ce27e4fa81a09d41b5f03bb06"}],
  ["assets/uikit/activities/kite-canh-phuong-512.png",{"bytes": 91772,"size": [512,512],"sha256": "9d0dc8170393eb0b2ec3ff72e266357f21f8e4fdb7c8191945e49d2be3934741"}],
  ["assets/uikit/activities/kite-canh-phuong-256.png",{"bytes": 35770,"size": [256,256],"sha256": "5e495f3f242424223a0eba169bec4b08d93a55a8358a334628d2fe0223cb434a"}]
]);
function checkedActivityPng(file, bytes, rules) {
  const record = ACTIVITY_PNGS.get(file);
  if (!record) return false;
  assert.ok(rules.exact.has(file.toLowerCase()), file + ': activity PNG needs an exact include');
  assert.equal(bytes.length, record.bytes, file);
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', file);
  assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], record.size, file);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), record.sha256, file);
  return true;
}
// REL2 activity PNG guard end.

test('REL2 approved activity PNGs have exact includes, provenance, dimensions and immutable bytes', () => {
  const provenance = fs.readFileSync(path.join(ROOT, 'assets/uikit/activities/PROVENANCE.md'), 'utf8');
  assert.match(provenance, /self-made.*Source: activities3d/);
  const tracked = execFileSync('git', ['-C', ROOT, 'ls-files', '-z'], {encoding: 'utf8'}).split('\0').filter(Boolean);
  const selected = new Set(selectFiles(tracked, rules).files);
  for (const file of ACTIVITY_PNGS.keys()) {
    const bytes = fs.readFileSync(path.join(ROOT, file));
    assert.equal(checkedActivityPng(file, bytes, rules), true);
    assert.ok(selected.has(file), file);
    assert.ok(MANIFEST.include.find(e => e.glob === file)?.why.includes('assets/uikit/activities/PROVENANCE.md'), file);
    const altered = Buffer.from(bytes); altered[altered.length - 1] ^= 1;
    assert.throws(() => checkedActivityPng(file, altered, rules), {code: 'ERR_ASSERTION'}, 'changed artwork must not inherit the approved hash');
  }
  assert.equal(checkedActivityPng('assets/unapproved.png', Buffer.alloc(24), rules), false);
});

test('quest release compression preserves the public ESM API and practice observations', async () => {
  const file = 'js/shared/tutorial3_practice.js';
  const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const original = await import('../../js/shared/tutorial3_practice.js');
  const released = await import(`data:text/javascript;base64,${Buffer.from(releaseText(file, source).out).toString('base64')}`);
  assert.deepEqual(Object.keys(released).sort(), Object.keys(original).sort());
  assert.deepEqual(released.PRACTICE_POINTS, original.PRACTICE_POINTS);
  assert.deepEqual(released.SAFETY_ANSWERS, original.SAFETY_ANSWERS);
  const a = original.createTutorialPractice(), b = released.createTutorialPractice();
  const observations = [
    ['T1', 'appearance', 0, 1000, true],
    ['T7', 'sample', 0, 1000, false],
    ['T7', 'sample', 12, 2000, false],
    ['T7', 'sample', 24, 3000, true],
    ['T13', 'passport', 0, 4000, true],
  ];
  for (const [step, action, x, now, expected] of observations) {
    const sample = { x, z: 0, now, epoch: 1, station: { x: 0, z: 0 }, stationStamped: true };
    assert.equal(a.observe(step, sample, action), expected);
    assert.equal(b.observe(step, sample, action), expected);
  }
});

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
  assert.deepEqual(r.files, ['js/shared/textfilter.js', 'js/shared/codec.js']);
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

test('_headers: assets revalidate, index/version.json không cache, không có CSP/COEP làm hỏng Worker/WebSocket', () => {
  const h = makeHeaders(['assets/a.glb','assets_lite/a.glb','assets/audio/a.ogg','assets_lite/audio/a.ogg','assets/brand/a.webp']);
  assert.match(h, /\/assets\/:name\n {2}Cache-Control: public, max-age=0, must-revalidate/);
  assert.match(h, /\/assets_lite\/:name\n {2}Cache-Control: public, max-age=0, must-revalidate/);
  assert.match(h, /\/assets\/audio\/\*\n {2}Cache-Control: public, max-age=31536000, immutable/);
  assert.match(h, /\/assets_lite\/audio\/\*\n {2}Cache-Control: public, max-age=31536000, immutable/);
  assert.match(h, /\/index\.html\n {2}Cache-Control: no-cache/);
  assert.match(h, /\/version\.json\n {2}Cache-Control: no-store/);
  assert.ok(!/Content-Security-Policy|Cross-Origin-Embedder-Policy/.test(h));
  assert.match(h, /X-Content-Type-Options: nosniff/);
  // thoại online cần mic cùng origin; microphone=() chặn getUserMedia toàn site (lỗi lần mở 28/10)
  assert.match(h, /Permissions-Policy: [^\n]*microphone=\(self\)/);
  // thử kín: không lập chỉ mục — X-Robots-Tag trong khối /* (mọi đường dẫn) + robots.txt chặn hết
  const all = h.split('\n/assets/*')[0];
  assert.ok(all.startsWith('/*\n') && all.includes('\n  X-Robots-Tag: noindex, nofollow'), all);
  assert.equal(ROBOTS_TXT, 'User-agent: facebookexternalhit\nUser-agent: Facebot\nUser-agent: Twitterbot\nUser-agent: TelegramBot\nUser-agent: Discordbot\nUser-agent: WhatsApp\nUser-agent: LinkedInBot\nUser-agent: Slackbot\nUser-agent: ZaloBot\nUser-agent: Zalo\nAllow: /\n\nUser-agent: *\nDisallow: /\n');
});

const assetsJs = fs.readFileSync(path.join(ROOT, 'js/assets.js'), 'utf8');
let haveAssets = false;
try { execFileSync('git', ['-C', ROOT, 'cat-file', '-e', parseAssetsSha(assetsJs) + '^{commit}']); haveAssets = true; } catch (e) { }

test('kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD', { skip: !haveAssets && 'thiếu ASSETS_SHA ở local (git fetch origin assets-storage)' }, () => {
  const commit = execFileSync('git', ['-C', ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const p = planBuild({ repo: ROOT, commit, manifest: MANIFEST });
  assert.deepEqual(p.errors, []);
  const audioManifest=JSON.parse(fs.readFileSync(path.join(ROOT,'content/audio/manifest.json'),'utf8'));
  const recordings=p.plan.filter(e=>e.kind==='audio');
  assert.equal(recordings.length,audioManifest.production?audioManifest.entries.length*2:0);
  for(const entry of audioManifest.entries)for(const variant of ['full','lite']){
    if(!audioManifest.production)continue;
    const meta=entry[variant],file=recordings.find(e=>e.path===meta.path);
    assert.ok(file,meta.path);assert.equal(file.size,meta.bytes);
    assert.equal(createHash('sha256').update(file.content).digest('hex'),meta.sha256);
  }
  const releasedIndex = p.plan.find(e => e.path === 'index.html').content;
  assert.match(releasedIndex, /https:\/\/haiphong3d\.legendarytvst-d1d\.workers\.dev\//);
  assert.doesNotMatch(releasedIndex, /https:\/\/phocang\.app/);
  assert.ok(!p.plan.some(e => e.path === 'netprobe.html'));
  for (const e of p.plan.filter(e => /^(privacy|terms|download)\.html$|^js\/demo_content_online\.js$/.test(e.path))) {
    assert.doesNotMatch(e.content, /Bản nháp|chủ dự án|pha kinh tế/i);
  }

  assert.ok(!('js/world.js' in p.signKnown), 'world.js không còn tên biển thật đã biết (đã đổi sang từ chung 21/10/2026)');
  assert.deepEqual(Object.keys(p.signKnown), ['js/brands.js'], 'chỉ danh sách chặn thương hiệu brands.js còn được đếm');
  assert.equal(p.provenanceHits['js/i18n.js'], 2, 'chỉ cụm ghi công giấy phép đã duyệt');
  assert.ok(!('js/world.js' in p.provenanceHits) && !('js/facade_evidence.js' in p.provenanceHits));
  assert.equal(p.plan.find((e) => e.path === 'robots.txt').content, ROBOTS_TXT);
  assert.match(p.plan.find((e) => e.path === '_headers').content, /X-Robots-Tag: noindex, nofollow/);
  // bản phát hành đã GỠ CHÚ THÍCH: không còn chữ cấm (trừ cụm đã duyệt; lib/ trừ chú thích giấy phép), lib/ còn giấy phép three.js
  for (const e of p.plan.filter((x) => x.kind === 'code')) {
    // Mark acknowledged ranges in the ORIGINAL text: sequential deletion breaks overlapping exact phrases.
    let t = e.content;
    // D9/BUILDGUARD separates approved authentication phrases from image provenance.
    // Both maps are exact and bounded by the unchanged planner checked above.
    for (const token of [...(rules.provenanceAck.get(e.path) || []), ...(rules.authenticationAllowed.get(e.path) || [])]) {
      for (let i = e.content.indexOf(token.text); i >= 0; i = e.content.indexOf(token.text, i + 1)) {
        t = t.slice(0,i) + ' '.repeat(token.text.length) + t.slice(i+token.text.length);
      }
    }
    if (e.path.startsWith('lib/')) t = t.replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(!/\baudit\/|street ?view|google|[A-Za-z]:[\\/]+Users[\\/]/i.test(t), e.path);
  }
  assert.match(p.plan.find((e) => e.path === 'lib/three.module.js').content, /@license/);
  const w = p.plan.find((e) => e.path === 'js/world.js');
  assert.ok(w.size < fs.statSync(path.join(ROOT, 'js/world.js')).size * 0.9 && !w.content.includes('// '), 'world.js đã gỡ chú thích');
  const paths = p.plan.map((e) => e.path);
  for (const x of paths) assert.equal(denyReason(x, rules), null, x);
  // NGOẠI LỆ ĐÍCH DANH duy nhất cho ảnh chụp: chân dung Chủ tịch Hồ Chí Minh trên Nhà hát lớn tự dựng (LMPROC đợt 2, 23/10/2026 —
  // chủ dự án giao "giữ chân dung Bác màu như GLB… làm ảnh riêng", chấp nhận rủi ro như bản dập trong nhahat.glb; KNOWLEDGE §5.6/§10)
  const PHOTO_OK = new Set(['assets/nhahat_portrait.jpg', 'assets/nq/school_photos/school_wall.jpg', 'assets/nq/namesakes/hoang_ngoc_phach.jpg']);
  // D7: owner-authorized original/generated web derivatives, individually allowlisted and hashed.
  // Keep arbitrary photos/raw originals forbidden; this is an explicit provenance ledger, not a directory exemption.
  const provenance = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/brand/provenance.json'), 'utf8'));
  // F3 deliberately replaces existing PWA/favicon/OG URLs. Preserve the original
  // D7 ledger and its limits; verify the replacement against its current ledger.
  const f3 = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/brand/ui3-f3-provenance.json'), 'utf8'));
  const replacements = new Map(f3.derivatives.map(record => [record.path, record]));
  const BRAND_IMAGES = new Set();
  assert.ok(provenance.conservativeEstimateUsd <= provenance.budgetUsd && provenance.budgetUsd === 10);
  for (const original of provenance.webDerivatives) {
    const record = replacements.get(original.path) || original;
    if (!/\.(png|jpe?g|avif|webp)$/.test(record.path)) continue;
    assert.match(record.path, /^assets\/brand\/[^/]+$/);
    assert.ok(record.bytes <= 500000 && rules.exact.has(record.path.toLowerCase()), record.path);
    const bytes = execFileSync('git', ['-C', ROOT, 'show', `HEAD:${record.path}`], { maxBuffer: 1 << 26 });
    assert.equal(bytes.length, record.bytes, record.path);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), record.sha256, record.path);
    assert.ok(paths.includes(record.path), record.path);
    BRAND_IMAGES.add(record.path); PHOTO_OK.add(record.path);
  }
  // The explicitly requested 1024px transparent mark is larger than the old
  // social/icon derivatives. Require exact recorded bytes and release limits,
  // plus the dimensions/transparency/safe-circle checks in ui3_brand.test.mjs.
  for (const record of f3.derivatives.filter(record => !BRAND_IMAGES.has(record.path))) {
    assert.match(record.path, /^assets\/brand\/(?:mark-(?:1024|512|256|128|64|32)\.(?:png|webp)|favicon-(?:16|32|48)\.png|favicon\.ico|maskable-192\.png)$/);
    assert.ok(rules.exact.has(record.path.toLowerCase()), record.path);
    const bytes = execFileSync('git', ['-C', ROOT, 'show', `HEAD:${record.path}`], { maxBuffer: 1 << 26 });
    assert.equal(bytes.length, record.bytes, record.path);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), record.sha256, record.path);
    assert.ok(paths.includes(record.path), record.path);
    BRAND_IMAGES.add(record.path); PHOTO_OK.add(record.path);
  }
  // D7b outpainted covers and D12a original UI illustrations have exact,
  // hashed provenance too. Keep the same strict checks as brand images.
  for (const [file,prefix] of [['docs/art/CDE_runtime.json','assets/art/cde/'],['docs/brand/d7b-provenance.json','assets/brand/fullbleed-'],['docs/uikit/provenance.json','assets/uikit/art/']]) {
    const evidence=JSON.parse(fs.readFileSync(path.join(ROOT,file),'utf8'));
    for (const record of evidence.webDerivatives) {
      assert.ok(record.path.startsWith(prefix) && rules.exact.has(record.path.toLowerCase()),record.path);
      const bytes=execFileSync('git',['-C',ROOT,'show',`HEAD:${record.path}`],{maxBuffer:1<<26});
      assert.equal(bytes.length,record.bytes,record.path);
      assert.equal(createHash('sha256').update(bytes).digest('hex'),record.sha256,record.path);
      assert.ok(paths.includes(record.path),record.path);
      PHOTO_OK.add(record.path);BRAND_IMAGES.add(record.path);
    }
  }
  // P-APPS4 renders Vietnamese photo labels as HTML typography, then ships four
  // exact lossless atlases. Verify the committed bytes against their ledger;
  // this does not allow arbitrary UI3 images or raw artwork.
  const labels = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/ui3/photo-labels.json'), 'utf8'));
  const expectedLabels = ['day-en', 'day-vi', 'night-en', 'night-vi'].map(v => `assets/ui3/photo-labels-${v}.webp`);
  assert.deepEqual(labels.outputs.map(record => record.file).sort(), expectedLabels);
  for (const record of labels.outputs) {
    assert.ok(rules.exact.has(record.file.toLowerCase()) && paths.includes(record.file), record.file);
    assert.ok(record.bytes > 0 && record.bytes <= 65536, record.file);
    const entry = p.plan.find(e => e.path === record.file);
    const bytes = execFileSync('git', ['-C', ROOT, 'cat-file', 'blob', entry.oid], { maxBuffer: 65536 });
    assert.equal(bytes.length, record.bytes, record.file);
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', record.file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), record.sha256, record.file);
    PHOTO_OK.add(record.file);
  }
  // UI3 wallpapers are the two owner-commissioned, hashed derivatives only.
  const wallpapers = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/brand/ui3-phone-wallpapers.json'), 'utf8')).assets;
  assert.deepEqual(wallpapers.map(r => r.path).sort(), ['assets/ui3/wall-day.webp', 'assets/ui3/wall-night.webp']);
  for (const record of wallpapers) {
    assert.ok(rules.exact.has(record.path.toLowerCase()), record.path);
    assert.ok(record.bytes <= 500000 && record.prompt && record.model === 'gpt-image-2.5-sunburst', record.path);
    const entry = p.plan.find(e => e.path === record.path);
    const bytes = execFileSync('git', ['-C', ROOT, 'cat-file', 'blob', entry.oid], { maxBuffer: 1 << 26 });
    assert.equal(bytes.length, record.bytes, record.path);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), record.sha256, record.path);
    assert.ok(paths.includes(record.path), record.path);
    PHOTO_OK.add(record.path); BRAND_IMAGES.add(record.path);
  }
  const outArt = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/brand/ui3-out-art.json'), 'utf8')).assets;
  for (const record of outArt) {
    assert.ok(rules.exact.has(record.file.toLowerCase()) && paths.includes(record.file), record.file);
    const entry = p.plan.find(e => e.path === record.file);
    const bytes = execFileSync('git', ['-C', ROOT, 'cat-file', 'blob', entry.oid], { maxBuffer: 1 << 26 });
    assert.equal(bytes.length, fs.statSync(path.join(ROOT, record.file)).size, record.file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), record.sha256, record.file);
    PHOTO_OK.add(record.file); BRAND_IMAGES.add(record.file);
  }
  assert.ok(!paths.some((x) => !PHOTO_OK.has(x) && (/^(audit|server|docs|tools|tests)\//.test(x) || /\.(md|jpe?g|webp|gif|bmp|tiff?|heic|avif)$/i.test(x))));
  // PNG đã duyệt: bốn atlas/mask nhóm A đích danh, cùng biểu tượng PWA tự dựng.
  // Biểu tượng vẫn phải trùng TỪNG BYTE bản tools/gen_icons.mjs sinh ra.
  const facadePngs = new Map([
    ['assets/facades/full.png', [2048, 3584]], ['assets/facades/full-mask.png', [2048, 3584]],
    ['assets/facades/lite.png', [1024, 1792]], ['assets/facades/lite-mask.png', [1024, 1792]],
  ]);
  const pngs = paths.filter((x) => /\.png$/i.test(x) && !BRAND_IMAGES.has(x));
  for (const x of facadePngs.keys()) assert.ok(paths.includes(x), `Thiếu atlas/mask đã duyệt: ${x}`);
  if (pngs.length) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-icons-'));
    try {
      execFileSync(process.execPath, [path.join(ROOT, 'tools/gen_icons.mjs'), tmp]);
      for (const x of pngs) {
        assert.ok(rules.exact.has(x.toLowerCase()), `PNG ngoài danh sách đích danh: ${x}`);
        const entry = p.plan.find(e => e.path === x);
        const shipped = execFileSync('git', ['-C', ROOT, 'cat-file', 'blob', entry.oid], { maxBuffer: 1 << 27 });
        if (entry.kind === 'hlod') {
          assert.match(x, /^(assets|assets_lite)\/horizon\/(land|classes)\.png$/);
          const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/horizon/manifest.json'), 'utf8'));
          const record = catalog.files.find(f => f.path === x);
          assert.ok(record, x);
          assert.equal(shipped.length, record.bytes, x);
          assert.equal(createHash('sha256').update(shipped).digest('hex'), record.sha256, x);
          continue;
        }
        if (facadePngs.has(x)) {
          assert.equal(shipped.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', x);
          assert.deepEqual([shipped.readUInt32BE(16), shipped.readUInt32BE(20)], facadePngs.get(x), x);
          continue;
        }
        if (checkedActivityPng(x, shipped, rules)) continue;
        assert.ok(/^assets\/icons\/[^/]+\.png$/.test(x), `PNG ngoài atlas/biểu tượng: ${x}`);
        assert.ok(shipped.equals(fs.readFileSync(path.join(tmp, path.basename(x)))), `${x} không phải bản tools/gen_icons.mjs sinh ra`);
      }
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  }
  const ip = parseIpRemoved(assetsJs);
  assert.ok(ip && ip.size > 0);
  const glbs = paths.filter((x) => x.endsWith('.glb'));
  assert.ok(glbs.length > 0);
  for (const g of glbs) assert.ok(!ip.has(g.replace(/^assets_lite\//, 'assets/')), `GLB gỡ vì bản quyền lọt vào: ${g}`);
  for (const g of glbs.filter((x) => x.startsWith('assets/'))) assert.ok(paths.includes(g.replace(/^assets\//, 'assets_lite/')), `thiếu lite của ${g}`);
  for (const must of ['index.html', 'js/main.js', 'js/assets.js', 'lib/three.module.js', 'css/style.css', 'sw.js', 'version.json', '_headers', '404.html', 'robots.txt']) assert.ok(paths.includes(must), must);
  const v = JSON.parse(p.plan.find((e) => e.path === 'version.json').content);
  assert.equal(v.sha, commit);
  assert.match(v.date, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
});

test('kế hoạch dựng từ HEAD: phông woff2 + biểu tượng PNG là kind \'bin\' (chép nguyên byte, không qua chuỗi UTF-8)', { skip: !haveAssets && 'thiếu ASSETS_SHA' }, () => {
  const p = planBuild({ repo: ROOT, commit: 'HEAD', manifest: MANIFEST });
  const bins = p.plan.filter((e) => /\.(woff2|png)$/i.test(e.path));
  assert.ok(bins.some((e) => e.path.endsWith('.woff2')) && bins.some((e) => e.path.endsWith('.png')));
  for (const e of bins) {
    assert.equal(e.kind, /^(assets|assets_lite)\/horizon\/(land|classes)\.png$/.test(e.path) ? 'hlod' : 'bin', e.path);
    if (e.kind === 'hlod') {
      assert.ok(Buffer.isBuffer(e.content), `${e.path}: payload HLOD giữ buffer đã kiểm hash`);
      assert.equal(e.content.length, e.size, e.path);
    } else assert.equal(e.content, undefined, `${e.path}: không được có bản chuỗi`);
    assert.equal(e.size, Number(execFileSync('git', ['-C', ROOT, 'cat-file', '-s', e.oid], { encoding: 'utf8' }).trim()), `${e.path}: cỡ = blob git`);
  }
});

test('URL phông tập trung có ?v=<n> ≥ 2 (cache immutable cũ), cùng stylesheet ở game và privacy, tệp có thật', () => {
  for (const p of ['index.html', 'privacy.html']) {
    const html = fs.readFileSync(path.join(ROOT, p), 'utf8');
    assert.match(html, /href="css\/ui3\/fonts\.css"/);
    assert.doesNotMatch(html, /@font-face/);
  }
  const vs = new Set();
  for (const [f, base] of [['css/ui3/fonts.css', 'css/ui3']]) {
    const urls = [...fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/url\("([^"]+\.woff2[^"]*)"\)/g)].map((m) => m[1]);
    assert.ok(urls.length >= 6, f);
    for (const u of urls) {
      const m = u.match(/^([^?]+)\?v=(\d+)$/);
      assert.ok(m && +m[2] >= 2, `${f}: ${u} thiếu ?v=<n≥2>`);
      vs.add(m[2]);
      assert.ok(fs.existsSync(path.join(ROOT, base, m[1])), `${f}: ${u} không có tệp`);
    }
  }
  assert.equal(vs.size, 1, 'cùng một v cho mọi URL phông');
});

test('buildPages (repo git tạm): tệp nhị phân trong dist TRÙNG TỪNG BYTE blob git; tệp không UTF-8 với đuôi lạ → TỪ CHỐI', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-bin-'));
  try {
    const repo = path.join(dir, 'r');
    const g = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    fs.mkdirSync(repo);
    execFileSync('git', ['init', '-q', repo]);
    g('config', 'user.email', 't@example.invalid'); g('config', 'user.name', 't'); g('config', 'core.autocrlf', 'false');
    const glb = Buffer.alloc(64); glb.writeUInt32LE(0x46546c67, 0); glb.writeUInt32LE(2, 4); glb.writeUInt32LE(64, 8);
    fs.mkdirSync(path.join(repo, 'assets')); fs.mkdirSync(path.join(repo, 'assets_lite'));
    fs.writeFileSync(path.join(repo, 'assets/a.glb'), glb); fs.writeFileSync(path.join(repo, 'assets_lite/a.glb'), glb);
    g('add', '-A'); g('commit', '-qm', 'assets');
    const aSha = g('rev-parse', '--short=7', 'HEAD');
    g('rm', '-rq', 'assets', 'assets_lite');
    // byte giả ngẫu nhiên (xác định) gồm mọi giá trị 0x80–0xFF → chắc chắn KHÔNG phải UTF-8 hợp lệ
    const bin = (n, seed) => { const b = Buffer.alloc(n); let x = seed; for (let i = 0; i < n; i++) { x = (x * 1103515245 + 12345) >>> 0; b[i] = x >>> 24; } return b; };
    const font = Buffer.concat([Buffer.from('wOF2'), bin(3000, 7)]);
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), bin(2000, 9)]);
    fs.mkdirSync(path.join(repo, 'js')); fs.mkdirSync(path.join(repo, 'assets/fonts'), { recursive: true }); fs.mkdirSync(path.join(repo, 'assets/icons'));
    fs.writeFileSync(path.join(repo, 'assets/fonts/f.woff2'), font);
    fs.writeFileSync(path.join(repo, 'assets/icons/i.png'), png);
    fs.writeFileSync(path.join(repo, 'assets/fonts/x.dat'), bin(500, 11));
    fs.writeFileSync(path.join(repo, 'index.html'), '<!DOCTYPE html><html><head><title>t</title><link rel="icon" href="assets/icons/i.png"></head><body><script type="module" src="js/main.js"></script></body></html>\n');
    fs.writeFileSync(path.join(repo, 'js/main.js'), "import './assets.js';\nimport './world.js';\nimport './vehicles.js';\n");
    fs.writeFileSync(path.join(repo, 'js/world.js'), "export const W = ['assets/a.glb'];\n");
    fs.writeFileSync(path.join(repo, 'js/vehicles.js'), 'export const V = 1;\n');
    fs.writeFileSync(path.join(repo, 'js/glbparts.js'), 'export const GLB_PART_BYTES = 1000;\n');
    fs.writeFileSync(path.join(repo, 'js/assets.js'), [
      "import './glbparts.js';",
      `const ASSETS_SHA = '${aSha}';`,
      'const OVERSIZE = new Set([]);',
      "export const IP_REMOVED = new Set([].map((n) => 'assets/' + n + '.glb'));",
      'export const U = [OVERSIZE, ASSETS_SHA];', ''].join('\n'));
    g('add', '-A'); g('commit', '-qm', 'code');
    const base = [{ glob: 'index.html' }, { glob: 'js/**/*.js' }, { glob: 'assets/fonts/*.woff2' }, { glob: 'assets/icons/i.png' }];
    // đuôi lạ, không phải UTF-8 → planBuild từ chối thay vì lặng lẽ thay byte bằng U+FFFD
    const bad = planBuild({ repo, commit: 'HEAD', manifest: { include: [...base, { glob: 'assets/fonts/x.dat' }] } });
    assert.ok(bad.errors.some((e) => /^assets\/fonts\/x\.dat: không phải UTF-8 hợp lệ/.test(e)), bad.errors.join('\n'));
    const out = path.join(dir, 'dist');
    const r = buildPages({ repo, commit: 'HEAD', out, manifest: { include: base } });
    assert.equal(r.plan.find((e) => e.path === 'assets/fonts/f.woff2').kind, 'bin');
    assert.ok(fs.readFileSync(path.join(out, 'assets/fonts/f.woff2')).equals(font), 'woff2 trong dist = blob git từng byte');
    assert.ok(fs.readFileSync(path.join(out, 'assets/icons/i.png')).equals(png), 'PNG trong dist = blob git từng byte');
    const marker = JSON.parse(fs.readFileSync(out + '.build.json', 'utf8'));
    assert.deepEqual(marker.files.find(([f]) => f === 'assets/fonts/f.woff2'), ['assets/fonts/f.woff2', font.length]);
    fs.mkdirSync(path.join(repo, 'css')); fs.mkdirSync(path.join(repo, 'content'));
    fs.writeFileSync(path.join(repo, 'css/runtime.css'), 'body{background:url(assets/missing.png)}');
    fs.writeFileSync(path.join(repo, 'content/runtime.json'), '{"image":"assets/missing.webp"}');
    g('add', '-A'); g('commit', '-qm', 'missing runtime catalog assets');
    const missing = planBuild({ repo, manifest: { include: [...base, { glob: 'css/runtime.css' }, { glob: 'content/runtime.json' }] } });
    for (const file of ['css/runtime.css', 'content/runtime.json']) {
      assert.ok(missing.errors.some(e => e.startsWith(file + ' → assets/missing.')), file + ': release gate must inspect non-ESM text');
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('kế hoạch dựng với manifest cho phép audit/** → có lỗi, buildPages sẽ không ghi', { skip: !haveAssets && 'thiếu ASSETS_SHA' }, () => {
  const p = planBuild({ repo: ROOT, commit: 'HEAD', manifest: { ...MANIFEST, include: [...MANIFEST.include, { glob: 'audit/**' }] } });
  assert.ok(p.errors.some((e) => /^audit\/.*bị CẤM/.test(e)));
});

test('deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản', { skip: envSkip('REL1 deploy inputs', {
  missing: [parseAssetsSha(assetsJs), JSON.parse(fs.readFileSync(path.join(ROOT, 'content/audio/manifest.json'), 'utf8')).storageSha].filter(sha => !gitHas(sha + '^{commit}')).map(sha => `Git storage commit ${sha}`),
  owner: 'REL1', hint: 'restore pinned game and audio storage commits; the login check uses stub_wrangler, not a Cloudflare account',
}) }, (t) => {
  // Parallel worktrees must not build into the shared production-default pages/dist.tmp.
  const tmpRoot = path.resolve(os.tmpdir());
  const dir = fs.mkdtempSync(path.join(tmpRoot, 'hp-deploy-test-'));
  t.after(() => {
    const resolved = path.resolve(dir);
    if (path.dirname(resolved) !== tmpRoot) throw new Error('Unexpected deploy test cleanup path');
    fs.rmSync(resolved, { recursive: true, force: true });
  });
  const stub = path.join(ROOT, 'tests/pages/stub_wrangler.mjs');
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/deploy_pages.mjs'), '--dry-run', '--out', path.join(dir, 'dist')], {
    encoding: 'utf8', env: { ...process.env, HPW_WRANGLER: `"${process.execPath}" "${stub}"`, STUB_WHOAMI: 'out' },
  });
  if (process.env.HPW_NO_DEPLOY === '1') {
    const denied = spawnSync(process.execPath, [path.join(ROOT, 'tools/deploy_pages.mjs')], {
      encoding: 'utf8', env: { ...process.env, HPW_WRANGLER: `"${process.execPath}" "${stub}"`, STUB_WHOAMI: 'out' },
    });
    assert.equal(denied.status, 9, denied.stdout + denied.stderr);
    assert.match(denied.stderr, /HPW_NO_DEPLOY=1/);
  }
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /wrangler@4 login/);
  assert.ok(!/stub-account-id|stub@example/.test(r.stdout + r.stderr));
  const bad = spawnSync(process.execPath, [path.join(ROOT, 'tools/deploy_pages.mjs'), '--dry-run', '--project', 'Bad Name;rm'], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /không hợp lệ/);
});

test('js/assets.js ASSET_SRC: github.io → cdn; *.workers.dev / *.pages.dev / tên miền riêng / IP LAN / host lạ → pages (cùng origin; cờ ?assetsrc bị bỏ qua); localhost → local, cờ chỉ có tác dụng ở đây', () => {
  const isLocal = assetsJs.match(/^const IS_LOCAL = .*$/m)[0];
  const block = assetsJs.slice(assetsJs.indexOf('const CDN_HOST'), assetsJs.indexOf('})();', assetsJs.indexOf('export const ASSET_SRC')) + 5)
    .replace('export const ASSET_SRC', 'const ASSET_SRC');
  const decide = (href) => {
    const u = new URL(href);
    // eslint-disable-next-line no-new-func
    return new Function('location', `${isLocal}\n${block}\nreturn ASSET_SRC;`)({ hostname: u.hostname, search: u.search });
  };
  assert.equal(decide('https://haiphong3d.legendarytvst-d1d.workers.dev/'), 'pages');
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
import { wranglerConfig, parseDeployHosts, resolveSite, COMPAT_DATE } from '../../tools/deploy_pages.mjs';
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
  const ok = { 'js/a.js': "image.src = 'data:image/avif;base64," + 'A'.repeat(430) + "';", 'js/b.js': "const deskTop = 1; const task = 'sk-1';" };
  for (const [p, src] of Object.entries(ok)) assert.deepEqual(checkContent(p, src, rules).errors, [], p);
  // The short sk-1 token is safe; a malformed identifier must still fail closed.
  assert.match(checkContent('js/b.js', "const desk-top = 1; const task = 'sk-1';", rules).errors.join('\n'), /JavaScript parse error/);
});

test('lưới nội dung: SAU khi gỡ chú thích "audit/" / Street View / Google bị cấm ở MỌI tệp; chỉ cụm ghi công đã duyệt qua', () => {
  for (const src of ['export const SRC = "audit/x.json";', 'export const K = { streetView: 1 };', 'const t = "Google Earth";', 'export const FLAG = { GOOGLE: 4 };'])
    assert.match(checkContent('js/new_table.js', src, rules).errors.join('\n'), /SAU khi gỡ chú thích/, src);
  // cụm ghi công giấy phép đã duyệt → qua, đếm; thêm "Google" ngoài cụm hoặc vượt maxHits → từ chối
  const i18n = 'const a = "Overture Maps (Google Open Buildings CC BY 4.0)", b = "Google Open Buildings";';
  const c = checkContent('js/i18n.js', i18n, rules);
  assert.deepEqual(c.errors, []);
  assert.equal(c.provenance, 2);
  assert.match(checkContent('js/i18n.js', i18n + ' const x = "Google Earth";', rules).errors.join('\n'), /SAU khi gỡ chú thích/);
  assert.match(checkContent('js/i18n.js', i18n + ' const y = "Google Open Buildings";', rules).errors.join('\n'), /maxHits 2/);
  for (const r of MANIFEST.provenanceAcknowledged) for (const t of r.tokens) assert.ok(Number.isInteger(t.maxHits) && t.maxHits >= 1 && t.text, r.path);
  assert.ok(!MANIFEST.provenanceAcknowledged.some((r) => r.tokens.some((t) => /street ?view|earth|audit/i.test(t.text))), 'không bao giờ duyệt ghi chú nguồn Street View/Earth');
});

test('gỡ chú thích bằng esbuild: js gỡ hết (giữ chuỗi giống chú thích), lib/ giữ giấy phép, HTML gỡ <!-- --> + chú thích script/style nội tuyến', () => {
  const js = [
    '// đối chiếu Street View pano_014',
    'import { A } from "./a.js"; /* Google Earth */',
    "export const S = \"// không phải chú thích\", U = '/* chuỗi */', G = `${A} // x`;",
    '/*! giữ-hay-bỏ */',
    'export const N = [1, -0.785];',
  ].join('\n');
  const r = releaseText('js/x.js', js);
  assert.ok(!/Street View|Google Earth|giữ-hay-bỏ/.test(r.out), r.out);
  assert.ok(r.out.includes('"// không phải chú thích"'));
  assert.ok(r.out.includes('/* chuỗi */'));
  assert.ok(r.out.includes('${A} // x'));
  assert.match(r.out, /from\s*"\.\/a\.js"/);
  assert.equal(r.check, r.out);
  const lib = releaseText('lib/three.module.js', ['/**', ' * @license', ' * Copyright 2010-2026 Three.js Authors', ' * SPDX-License-Identifier: MIT', ' */', '// ghi chú thường', 'export const R = 1;'].join('\n'));
  assert.match(lib.out, /@license[\s\S]*MIT/);
  assert.ok(!lib.out.includes('ghi chú thường'));
  assert.ok(!lib.check.includes('@license'), 'lưới nội dung kiểm lib/ trên bản đã gỡ cả giấy phép');
  const html = '<!DOCTYPE html><!-- Street View --><html><head><style>/* Google */ body{color:red}</style>'
    + '<script type="importmap">{ "imports": { "three": "./lib/three.module.js" } }</script></head>'
    + '<body><script type="module">// pano audit/x\nimport "./js/main.js";</script><p>xin chào</p></body></html>';
  const h = stripHtml('index.html', html);
  assert.ok(!/Street View|Google|audit\//.test(h), h);
  assert.ok(h.includes('{ "imports": { "three": "./lib/three.module.js" } }'), 'importmap giữ nguyên');
  assert.match(h, /import\s*"\.\/js\/main\.js"/);
  assert.ok(h.includes('<p>xin chào</p>'));
  assert.throws(() => releaseText('js/bad.js', 'export const = ;'), /esbuild không đọc được/);
  // chữ biển chỉ còn trong CHÚ THÍCH → không tính (đã gỡ khỏi bản phát hành)
  const orig = "// biển cũ: 'PHỞ QUANG TRUNG'\nexport const B = 'TOẢN AUTO';";
  assert.deepEqual(signLikeLiterals(orig, releaseText('js/n.js', orig).out), ['TOẢN AUTO']);
});

// ---------- vòng sửa 2 (phản biện 21/10/2026) ----------
import { signLikeLiterals, signCallLiterals, signFindings, signHash, nextSignBaseline, parseSignBaseline, SIGN_BASELINE_PATH } from '../../tools/build_pages.mjs';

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

test('vòng sửa 1 (21/10): chữ THƯỜNG/ASCII đưa vào hàm vẽ biển cũng bị quét (Fan Shop, anhtran design, A B 3)', () => {
  const src = [
    "v6Board(g, 'Fan Shop', '#22252a', '#ffffff', 6, 8, 4.4, 30);",
    "lnBoard(g, 'A B 3', '#ffffff', '#1c4a5a', W, D, H, 40);",
    "x.w2Sign(\"anhtran design\", c); dlSign('#fff'); dlSign(`${n} 1`);",
    "v2Sign('Ngõ 20 Cát Cụt', '#fff'); s1Sign('LỐP XE', '#000'); foo('Fan Shop2');",
  ].join('\n');
  assert.deepEqual(signCallLiterals(src), ['Fan Shop', 'A B 3', 'anhtran design', 'Ngõ 20 Cát Cụt', 'LỐP XE']);
  const ra = compileRules({ ...MANIFEST, signTextAllowed: ['NGÕ 20 CÁT CỤT'] });
  const sf = signFindings('js/new_district.js', src, ra);
  assert.deepEqual(sf.fresh.sort(), ['A B 3', 'Fan Shop', 'anhtran design'], 'từ chung / dạng IN HOA được duyệt → qua');
  const world = fs.readFileSync(path.join(ROOT, 'js/world.js'), 'utf8');
  for (const t of ['Fan Shop', 'anhtran design', 'A B 3', 'MẸ 81', 'LỐP XE HÀNG HIỆU CỦA ĐỨC', 'Chiang Mai', 'Tea-Coffee', 'NASV'])
    assert.ok(!world.includes(`'${t}'`), `tên thật '${t}' không được quay lại world.js`);
});

test('pages_sign_baseline.json: chỉ BĂM (không chép tên thật), chỉ THU NHỎ; world.js SẠCH, chỉ còn danh sách chặn brands.js', () => {
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, SIGN_BASELINE_PATH), 'utf8'));
  const all = Object.values(j.files).flat();
  for (const h of all) assert.match(h, /^[0-9a-f]{12}$/);
  // 21/10/2026: mọi tên cửa hàng/người/thương hiệu thật trên biển world.js đã đổi sang từ chung → không còn băm nào của world.js
  // (thêm lại = lùi bước). Còn lại DUY NHẤT js/brands.js: danh sách CHẶN thương hiệu (regex/token để phát hiện), không vẽ lên biển.
  assert.deepEqual(Object.keys(j.files), ['js/brands.js'], 'chỉ brands.js (danh sách chặn) còn trong baseline');
  assert.ok(new Set(j.files['js/brands.js']).has(signHash('LOUIS VUITTON')));
  assert.ok(!Object.values(j.files).flat().includes(signHash('PHỞ')), 'từ chung không vào baseline');
  const old = { files: { 'js/a.js': [signHash('A B'), signHash('C D')] } };
  assert.deepEqual(nextSignBaseline(old, { 'js/a.js': ['C D', 'E F'], 'js/b.js': ['G H'] }), { 'js/a.js': [signHash('C D')] }, 'không bao giờ thêm');
  assert.deepEqual(nextSignBaseline(null, { 'js/a.js': ['E F'] }), { 'js/a.js': [signHash('E F')] }, 'khởi tạo');
  // mã nguồn hiện tại ⊆ baseline (nếu không, build từ chối — test ở planBuild HEAD)
  const world = fs.readFileSync(path.join(ROOT, 'js/world.js'), 'utf8');
  const sf = signFindings('js/world.js', world, { ...rules, signBaseline: parseSignBaseline(j) });
  assert.deepEqual(sf.known, [], 'world.js không còn chữ biển "đã biết" (tên thật)');
  // (chữ MỚI trong bản PHÁT HÀNH — đã gỡ chú thích — được kiểm ở test planBuild HEAD: p.errors rỗng)
  for (const t of ['TOẢN AUTO', 'GARA ĐẠI PHÁT', 'NHÀ THUỐC HOA ĐIỆP — BS. ĐIỆP', 'PHÒNG KHÁM 253 — PGS.TS KHÚC THỊ NHỤN', 'PATE CỘT ĐÈN'])
    assert.ok(!world.includes(`'${t}'`), `tên thật '${t}' không được quay lại world.js`);
});

test('ghi công trong game: không nói "ghi công các tác giả" khi chưa có tên tác giả; không nói mọi mô hình từ Commons', () => {
  const i18n = fs.readFileSync(path.join(ROOT, 'js/i18n.js'), 'utf8');
  assert.ok(!/ghi công các tác giả ảnh|credit to the photo authors/.test(i18n));
  assert.doesNotMatch(i18n, /phần lớn từ Wikimedia Commons|mostly from Wikimedia Commons/);
  assert.match(i18n, /hồ sơ nguồn ảnh của một số tài sản chưa đầy đủ/);
  assert.match(i18n, /some image source records remain incomplete/);
  assert.match(i18n, /content\/horizon\/LICENSE\.txt/);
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

test('deploy_pages: cấu hình wrangler cạnh dist + địa chỉ THẬT trong đầu ra wrangler deploy (workers.dev / tên miền riêng)', () => {
  const wc = wranglerConfig('haiphong3d', 'C:/x/pages/dist');
  assert.equal(path.resolve(wc.file), path.resolve('C:/x/pages/wrangler.jsonc'));
  assert.deepEqual(wc.config, { name: 'haiphong3d', compatibility_date: COMPAT_DATE, observability: { enabled: false }, workers_dev: true,
    assets: { directory: './dist', not_found_handling: '404-page' } });
  const out = [
    'Uploaded haiphong3d (3.10 sec)', 'Deployed haiphong3d triggers (0.80 sec)',
    '  https://haiphong3d.legendarytvst-d1d.workers.dev', 'Current Version ID: 1234',
    'Version Preview URL: https://ab12cd34-haiphong3d.legendarytvst-d1d.workers.dev',
  ].join('\n');
  assert.deepEqual(parseDeployHosts(out, 'haiphong3d'), ['haiphong3d.legendarytvst-d1d.workers.dev'], 'bỏ địa chỉ xem trước');
  assert.deepEqual(parseDeployHosts(out, 'khac'), []);
  assert.deepEqual(parseDeployHosts(out + '\n  game.example.vn (custom domain)', 'haiphong3d'), ['game.example.vn', 'haiphong3d.legendarytvst-d1d.workers.dev']);
  assert.deepEqual(parseDeployHosts('không có địa chỉ', 'haiphong3d'), []);
  const W = 'haiphong3d.legendarytvst-d1d.workers.dev';
  assert.deepEqual(resolveSite('https://' + W + '/', [W]), { url: 'https://' + W + '/', mismatch: false });
  assert.deepEqual(resolveSite('https://' + W + '/', ['game.example.vn', W]), { url: 'https://' + W + '/', mismatch: false }, 'manifest trùng host đã in');
  assert.deepEqual(resolveSite('https://' + W + '/', ['haiphong3d.moi.workers.dev']), { url: 'https://haiphong3d.moi.workers.dev/', mismatch: true }, 'đổi subdomain');
  assert.deepEqual(resolveSite(null, [W]), { url: 'https://' + W + '/', mismatch: true }, 'manifest không mô tả dự án này');
  assert.deepEqual(resolveSite('https://' + W + '/', []), { url: null, mismatch: false });
  assert.equal(MANIFEST.sites.find((x) => x.project).url, 'https://' + W + '/');
  assert.ok(!MANIFEST.sites.some((x) => /pages\.dev/.test(x.url)), 'manifest không còn pages.dev');
  const dp = fs.readFileSync(path.join(ROOT, 'tools/deploy_pages.mjs'), 'utf8');
  assert.ok(!/'pages',\s*'(?:project|deploy)'/.test(dp), 'không còn wrangler pages project create / pages deploy');
});

test('stub wrangler deploy: đọc cấu hình, in địa chỉ workers.dev mà deploy_pages đọc được', () => {
  const stub = path.join(ROOT, 'tests/pages/stub_wrangler.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hpw-dp-'));
  try {
    const wc = wranglerConfig('haiphong3d', path.join(dir, 'dist'));
    fs.writeFileSync(wc.file, JSON.stringify(wc.config));
    const r = spawnSync(process.execPath, [stub, 'deploy', '--config', wc.file], { encoding: 'utf8', env: { ...process.env, STUB_SUBDOMAIN: 'abc-d1d' } });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(parseDeployHosts(r.stdout, 'haiphong3d'), ['haiphong3d.abc-d1d.workers.dev']);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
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
    assert.ok(all.some((u) => /@[0-9a-f]{7,40}\/assets\/baotang\.glb$/.test(u)), 'gồm cả GLB IP_REMOVED (đã phát qua jsDelivr trước đây)');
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


test('BUILDGUARD authentication phrases are bounded, file scoped and separate from provenance', () => {
  const p = 'js/demo_content_online.js';
  for (const t of MANIFEST.authenticationAllowed[0].tokens) {
    const src = JSON.stringify(t.text);
    assert.deepEqual(checkContent(p, src, rules).errors, []);
    assert.equal(checkContent(p, src, rules).provenance, 0);
    assert.ok(checkContent('js/unlisted.js', src, rules).errors.length);
    assert.ok(checkContent(p, Array(t.maxHits + 1).fill(src).join(';'), rules).errors.length);
    for (const bad of ['Street View', 'Google Maps', 'ảnh Google', 'audit/photo.jpg', 'Google'])
      assert.ok(checkContent(p, src + ';' + JSON.stringify(bad), rules).errors.length, bad);
  }
  assert.ok(!MANIFEST.provenanceAcknowledged.some(r => /demo_content/.test(r.path)));
});


test('SDK Node instruction strings are not imports; real ws imports are blocked', () => {
  const sdk = 'lib/supabase/supabase-2.79.0.js';
  const files = new Map([['index.html', `<script src="${sdk}"></script>`],
    [sdk, fs.readFileSync(path.join(ROOT, sdk), 'utf8')]]);
  assert.deepEqual(checkRefs(files, new Set(files.keys())).missing, []);
  for (const source of ["import ws from 'ws';", "import('ws');", "export {default} from 'ws';"]) {
    files.set(sdk, source);
    assert.match(checkRefs(files, new Set(files.keys())).missing.join(' '), /bare specifier 'ws'/);
  }
});

test('REL1 new URL directory bases are not file edges; file URLs and HTML directory links still are', () => {
  const files = new Map([
    ['index.html', '<script type="module" src="js/main.js"></script><a href="./missing/">directory</a><a href="./">home</a>'],
    ['js/main.js', "const a=new URL('../',import.meta.url), b=new URL('./nested/',import.meta.url), c=new URL('./x.js',import.meta.url);"],
  ]);
  assert.deepEqual(checkRefs(files, new Set(files.keys())).missing, [
    'index.html → ./missing/ (missing/index.html) không có trong bản dựng',
    'js/main.js → ./x.js (js/x.js) không có trong bản dựng',
  ]);
});

// NX106: append-only witnesses. The original repository-source assertions and
// storage guards above stay intact; unavailable pinned history is not coverage.
const NX106_BATCH_BYTES = 8 * MiB;
const NX106_BLOB_BYTES = 4 * MiB;
const NX106_SIZES = [64, 192];
const NX106_DATE = '2000-01-01T00:00:00Z';

function nx106CatalogFixture(storageMiB) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-nx106-catalog-'));
  const repo = path.join(dir, 'r');
  fs.mkdirSync(repo);
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000,
    env: { ...process.env, GIT_AUTHOR_DATE: NX106_DATE, GIT_COMMITTER_DATE: NX106_DATE },
  }).trim();
  const write = (file, bytes) => {
    const dst = path.join(repo, file);
    fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.writeFileSync(dst, bytes);
  };
  try {
    git('init', '-q', '--initial-branch=fixture');
    git('config', 'user.email', 'fixture@example.invalid'); git('config', 'user.name', 'fixture');
    git('config', 'core.autocrlf', 'false');
    const horizon = { files: [] }, audio = { production: true, entries: [] };
    // One builder buffer; deterministic, distinct, self-made bytes. No asset
    // downloads, copied repository binaries, or concurrent storage sizes.
    const bytes = Buffer.alloc(NX106_BLOB_BYTES);
    let seed = 0;
    const blob = file => {
      let x = ++seed;
      for (let i = 0; i < bytes.length; i += 4) {
        x ^= x << 13; x ^= x >>> 17; x ^= x << 5; bytes.writeUInt32LE(x >>> 0, i);
      }
      write(file, bytes);
      return { path: file, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
    };
    const pairs = storageMiB * MiB / (4 * NX106_BLOB_BYTES);
    for (let i = 0; i < pairs; i++) {
      for (const root of ['assets', 'assets_lite']) horizon.files.push(blob(`${root}/horizon/${i}_0.bin.gz`));
      audio.entries.push({ id: `fixture_${i}`, kind: i === 0 ? 'voice' : 'sfx', role: 'V05',
        full: blob(`assets/audio/fixture_${i}.ogg`), lite: blob(`assets_lite/audio/fixture_${i}.ogg`) });
    }
    git('add', '-A'); git('commit', '-qm', 'fixture storage');
    const storageSha = git('rev-parse', 'HEAD');
    git('rm', '-rq', 'assets', 'assets_lite');
    audio.storageSha = storageSha;
    write('index.html', '<!doctype html><script type="module" src="js/main.js"></script>\n');
    write('js/main.js', "import './assets.js'; import './world.js'; import './vehicles.js';\n");
    write('js/world.js', 'export const W = [];\n'); write('js/vehicles.js', 'export const V = [];\n');
    write('js/glbparts.js', 'export const GLB_PART_BYTES = 24 * 1024 * 1024;\n');
    write('js/assets.js', `import './glbparts.js';\nconst ASSETS_SHA = '${storageSha}';\nconst OVERSIZE = new Set([]);\nexport const IP_REMOVED = new Set([].map((n) => 'assets/' + n + '.glb'));\nexport const U = [ASSETS_SHA, OVERSIZE];\n`);
    write('content/horizon/manifest.json', JSON.stringify(horizon));
    write('content/audio/manifest.json', JSON.stringify(audio));
    write('content/audio/production_approval.json', JSON.stringify({ schema: 1, enabled: true,
      approver: 'self-made fixture', approvedAt: NX106_DATE, scope: 'all', approvedRoles: ['V05'], approvedKinds: ['voice', 'sfx'] }));
    const manifest = { include: [{ glob: 'index.html' }, { glob: 'js/**/*.js' }, { glob: 'content/**/*.json' }] };
    write('tools/pages_manifest.json', JSON.stringify(manifest));
    git('add', '-A'); git('commit', '-qm', 'fixture code');
    const commit = git('rev-parse', 'HEAD');
    const expected = [...horizon.files, ...audio.entries.flatMap(e => [e.full, e.lite])];
    const payloadBytes = expected.reduce((n, e) => n + e.bytes, 0);
    assert.equal(payloadBytes, storageMiB * MiB);
    for (const entries of [horizon.files, audio.entries.flatMap(e => [e.full, e.lite])]) {
      const framed = entries.reduce((n, e) => n + e.bytes + 41 + ' blob '.length + String(e.bytes).length + 2, 0);
      assert.ok(framed < 256 * MiB, 'unchanged cat-file batch including framing must fit gitRun');
    }
    fs.writeFileSync(path.join(dir, 'expected.json'), JSON.stringify({ expected, commit, storageSha, payloadBytes }));
    // The selected committed tree, including its pin, must win over edits.
    write('js/assets.js', 'uncommitted and invalid pin\n');
    write('content/horizon/manifest.json', '{"files":[]}');
    return { dir, repo, commit, storageSha, payloadBytes,
      inputSha256: createHash('sha256').update(fs.readFileSync(path.join(dir, 'expected.json'))).digest('hex') };
  } catch (error) { fs.rmSync(dir, { recursive: true, force: true }); throw error; }
}

async function nx106CatalogWorker(fixture, consumer) {
  const { spawn } = await import('node:child_process');
  // Measured child imports the REAL production module. Fixture construction and
  // Git compression happen before it starts, not inside the measured workload.
  const source = `
    import fs from 'node:fs'; import assert from 'node:assert/strict';
    import { createHash } from 'node:crypto'; import path from 'node:path';
    import { planBuild, buildPages, ROBOTS_TXT } from ${JSON.stringify(new URL('../../tools/build_pages.mjs', import.meta.url).href)};
    const [dir, consumer] = process.argv.slice(1), repo = path.join(dir, 'r');
    const meta = JSON.parse(fs.readFileSync(path.join(dir, 'expected.json')));
    const out = path.join(dir, 'dist');
    const result = consumer === 'plan' ? planBuild({ repo, commit: 'HEAD' }) : buildPages({ repo, commit: 'HEAD', out });
    assert.deepEqual(result.errors, []); assert.equal(result.sha, meta.commit); assert.equal(result.assetsSha, meta.storageSha);
    assert.equal(result.plan.filter(e => e.kind === 'hlod' || e.kind === 'audio').length, meta.expected.length);
    const backing = new Set(); let largestBackingBytes = 0;
    const emitted = Buffer.alloc(4 * 1024 * 1024);
    for (const expected of meta.expected) {
      const e = result.plan.find(e => e.path === expected.path); assert.ok(e, expected.path);
      assert.equal(e.size, expected.bytes); assert.ok(Buffer.isBuffer(e.content));
      assert.equal(createHash('sha256').update(e.content).digest('hex'), expected.sha256);
      assert.equal(e.kind, expected.path.includes('/horizon/') ? 'hlod' : 'audio');
      if (e.kind === 'hlod') assert.equal(e.sha256, expected.sha256);
      backing.add(e.content.buffer); largestBackingBytes = Math.max(largestBackingBytes, e.content.buffer.byteLength);
      if (consumer === 'build') {
        const fd = fs.openSync(path.join(out, e.path), 'r');
        try {
          assert.equal(fs.fstatSync(fd).size, expected.bytes);
          let offset = 0; const hash = createHash('sha256');
          while (offset < expected.bytes) {
            const length = Math.min(emitted.length, expected.bytes - offset);
            const got = fs.readSync(fd, emitted, 0, length, offset);
            assert.equal(got, length); assert.ok(emitted.subarray(0, got).equals(e.content.subarray(offset, offset + got)), e.path);
            hash.update(emitted.subarray(0, got)); offset += got;
          }
          assert.equal(hash.digest('hex'), expected.sha256);
        } finally { fs.closeSync(fd); }
      }
    }
    assert.equal(result.plan.find(e => e.path === 'robots.txt').content, ROBOTS_TXT);
    const headers = result.plan.find(e => e.path === '_headers').content;
    assert.match(headers, /X-Robots-Tag: noindex, nofollow/); assert.match(headers, /immutable/);
    assert.equal(JSON.parse(result.plan.find(e => e.path === 'version.json').content).sha, meta.commit);
    assert.deepEqual(result.unreferenced, []);
    if (consumer === 'build') {
      const marker = JSON.parse(fs.readFileSync(out + '.build.json'));
      assert.equal(marker.sha, meta.commit); assert.equal(marker.assetsSha, meta.storageSha);
      for (const expected of meta.expected) assert.deepEqual(marker.files.find(([p]) => p === expected.path), [expected.path, expected.bytes]);
    }
    console.log(JSON.stringify({ consumer, payloadBytes: meta.payloadBytes, largestBackingBytes,
      retainedBackingBytes: [...backing].reduce((n, b) => n + b.byteLength, 0), selfPeakRssKiB: process.resourceUsage().maxRSS }));
  `;
  const child = spawn(process.execPath, ['--input-type=module', '-e', source, fixture.dir, consumer], {
    stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32',
  });
  let stdout = '', stderr = '', treePeakRssKiB = 0, maxSampleGapMs = 0, last = performance.now();
  child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
  child.stdout.on('data', s => { stdout += s; }); child.stderr.on('data', s => { stderr += s; });
  const sample = () => {
    const now = performance.now(); maxSampleGapMs = Math.max(maxSampleGapMs, now - last); last = now;
    if (process.platform !== 'linux') return;
    const seen = new Set(); let sum = 0;
    const visit = pid => {
      if (seen.has(pid)) return; seen.add(pid);
      try {
        const status = fs.readFileSync(`/proc/${pid}/status`, 'utf8');
        sum += Number(status.match(/^VmRSS:\s+(\d+)/m)?.[1] || 0);
        for (const s of fs.readFileSync(`/proc/${pid}/task/${pid}/children`, 'utf8').trim().split(/\s+/)) if (s) visit(Number(s));
      } catch (error) { if (!['ENOENT', 'ESRCH'].includes(error.code)) throw error; }
    };
    visit(child.pid); treePeakRssKiB = Math.max(treePeakRssKiB, sum);
  };
  const timer = setInterval(sample, 10);
  const kill = () => {
    try { if (process.platform === 'win32') child.kill('SIGKILL'); else process.kill(-child.pid, 'SIGKILL'); }
    catch (error) { if (error.code !== 'ESRCH') throw error; }
  };
  const deadline = setTimeout(kill, 150000);
  try {
    const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('close', resolve); });
    assert.equal(code, 0, `NX106 ${consumer} worker failed: ${stderr}\n${stdout}`);
    const result = JSON.parse(stdout.trim());
    return { ...result, treePeakRssKiB: Math.max(treePeakRssKiB, result.selfPeakRssKiB), maxSampleGapMs,
      treeAccounting: process.platform === 'linux' ? 'sampled worker and descendants, 10 ms target; shared RSS counted per process' : 'self maxRSS only; Linux evidence supplies tree accounting',
      storageSha: fixture.storageSha, commit: fixture.commit, inputSha256: fixture.inputSha256 };
  } finally { clearInterval(timer); clearTimeout(deadline); kill(); }
}

test('NX106 scaled committed catalog consumers: 64/192 MiB, bounded batch overhead and exact bytes', async t => {
  const observations = [];
  for (const size of NX106_SIZES) {
    const fixture = nx106CatalogFixture(size);
    try {
      for (const consumer of ['plan', 'build']) observations.push(await nx106CatalogWorker(fixture, consumer));
    } finally { fs.rmSync(fixture.dir, { recursive: true, force: true }); }
  }
  // Always publish both matched sizes, even when the unchanged consumer is red.
  for (const row of observations) t.diagnostic('NX106_MEMORY ' + JSON.stringify(row));
  const failures = [];
  for (const row of observations) {
    if (row.largestBackingBytes > NX106_BATCH_BYTES) failures.push(`${row.consumer}/${row.payloadBytes / MiB}: backing ${row.largestBackingBytes} > batch ${NX106_BATCH_BYTES}`);
    if (row.treePeakRssKiB * 1024 > row.payloadBytes + 24 * NX106_BATCH_BYTES)
      failures.push(`${row.consumer}/${row.payloadBytes / MiB}: tree RSS ${row.treePeakRssKiB} KiB exceeds payload + 24 batches`);
  }
  for (const consumer of ['plan', 'build']) {
    const [small, large] = observations.filter(row => row.consumer === consumer);
    if ((large.treePeakRssKiB - small.treePeakRssKiB) * 1024 > large.payloadBytes - small.payloadBytes + 8 * NX106_BATCH_BYTES)
      failures.push(`${consumer}: RSS growth exceeds payload growth + 8 batches`);
  }
  assert.deepEqual(failures, [], 'NX106 frozen memory criterion (public payload retained; transient/backing overhead bounded)');
});

// Complement the frozen scaling witness with mixed batch sizes and catalog
// refusal paths. This adds coverage; it does not alter its bytes or thresholds.
test('NX106 catalog batches preserve large blobs, small shared backings and hash/size/missing refusals', async t => {
  const { spawn } = await import('node:child_process');
  const { once } = await import('node:events');
  const { setTimeout: delay } = await import('node:timers/promises');
  const realTmp = os.tmpdir(), tmpRoot = fs.mkdtempSync(path.join(realTmp, 'hp-nx106-tmp-'));
  const tmpKeys = ['TMPDIR', 'TMP', 'TEMP'], previousTmp = tmpKeys.map(key => process.env[key]);
  const foreignPrefix = `hp-pages-catalog-foreign-${path.basename(tmpRoot)}-`;
  // Keep a foreign catalog present continuously: create the next name before
  // removing the previous one. It lives outside this test's private census.
  const foreign = spawn(process.execPath, ['--input-type=module', '-e', `
    import fs from 'node:fs'; import path from 'node:path';
    const [root, prefix] = process.argv.slice(1);
    const started = Date.now(); let current, rotations = 0, last = started, maxGapMs = 0;
    const rotate = () => {
      const now = Date.now(); maxGapMs = Math.max(maxGapMs, now - last); last = now;
      const next = path.join(root, prefix + ++rotations); fs.mkdirSync(next);
      const previous = current; current = next;
      if (previous) fs.rmSync(previous, { recursive: true });
    };
    rotate(); const timer = setInterval(rotate, 100);
    const proof = () => process.send({ pid: process.pid, ppid: process.ppid, cwd: process.cwd(),
      started, elapsedMs: Date.now() - started, rotations, maxGapMs, current });
    process.on('message', proof);
    process.on('SIGTERM', () => {
      clearInterval(timer); fs.rmSync(current, { recursive: true, force: true }); process.exit(0);
    });
    proof();
  `, realTmp, foreignPrefix], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
  const foreignClosed = new Promise(resolve => foreign.once('close', (code, signal) => resolve({ code, signal })));
  const foreignMessage = async () => {
    const result = await Promise.race([once(foreign, 'message'), foreignClosed.then(() => [])]);
    assert.ok(result.length, 'foreign catalog helper must remain alive until cleanup');
    return result[0];
  };
  const scratchNames = () => fs.readdirSync(tmpRoot).filter(n => n.startsWith('hp-pages-catalog-')).sort();
  const beforeScratch = scratchNames();
  const assertScratchClean = () => assert.deepEqual(scratchNames(), beforeScratch, 'catalog scratch is cleaned after refusals');
  let foreignReady;
  try {
    foreignReady = await foreignMessage();
    for (const key of tmpKeys) process.env[key] = tmpRoot;
    // os.tmpdir() must re-read TMPDIR on POSIX and TEMP/TMP on Windows.
    assert.equal(os.tmpdir(), tmpRoot, 'os.tmpdir() must use the switched environment on every call');
    assert.deepEqual(beforeScratch, []);
    const leak = path.join(tmpRoot, 'hp-pages-catalog-leak');
    fs.mkdirSync(leak);
    try {
      assert.throws(assertScratchClean, error => {
        assert.equal(error.code, 'ERR_ASSERTION');
        assert.deepEqual(error.actual, ['hp-pages-catalog-leak']);
        assert.deepEqual(error.expected, beforeScratch);
        return true;
      });
    } finally { fs.rmSync(leak, { recursive: true, force: true }); }
    assertScratchClean();
    t.diagnostic('NX106 negative witness: the refusal census detects hp-pages-catalog-leak');
    const fixture = nx106CatalogFixture(64);
    const { repo, dir } = fixture;
    const git = (...args) => execFileSync('git', ['-C', repo, ...args], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000,
      env: { ...process.env, GIT_AUTHOR_DATE: NX106_DATE, GIT_COMMITTER_DATE: NX106_DATE },
    }).trim();
    const write = (file, bytes) => {
      const dst = path.join(repo, file); fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.writeFileSync(dst, bytes);
    };
    const commit = message => { git('add', '-A'); git('commit', '-qm', message); return git('rev-parse', 'HEAD'); };
    git('restore', '--worktree', '.');
    const horizon = JSON.parse(fs.readFileSync(path.join(repo, 'content/horizon/manifest.json')));
    const audio = JSON.parse(fs.readFileSync(path.join(repo, 'content/audio/manifest.json')));
    git('switch', '-q', '--detach', fixture.storageSha);
    const added = [];
    for (const [name, size, seed] of [['core', 12 * MiB, 37], ['100_0', MiB, 41], ['101_0', MiB, 43], ['102_0', MiB, 47]]) {
      const bytes = Buffer.alloc(size, seed), file = `assets/horizon/${name}.bin.gz`;
      write(file, bytes); added.push({ path: file, bytes: size, sha256: createHash('sha256').update(bytes).digest('hex') });
    }
    const storageSha = commit('fixture mixed catalog sizes');
    git('switch', '-q', '--detach', fixture.commit);
    const originalAssets = fs.readFileSync(path.join(repo, 'js/assets.js'), 'utf8');
    write('js/assets.js', originalAssets.replace(fixture.storageSha, storageSha));
    horizon.files = [...added.slice(1), added[0], ...horizon.files];
    audio.storageSha = storageSha;
    write('content/horizon/manifest.json', JSON.stringify(horizon));
    write('content/audio/manifest.json', JSON.stringify(audio));
    const validCommit = commit('fixture mixed catalog code');
    const p = planBuild({ repo, commit: 'HEAD' });
    assert.deepEqual(p.errors, []); assert.equal(p.sha, validCommit); assert.equal(p.assetsSha, storageSha);
    for (const record of added) {
      const e = p.plan.find(e => e.path === record.path);
      assert.ok(Buffer.isBuffer(e.content)); assert.equal(e.content.length, record.bytes);
      assert.equal(createHash('sha256').update(e.content).digest('hex'), record.sha256);
      if (record.bytes <= NX106_BATCH_BYTES) assert.ok(e.content.buffer.byteLength <= NX106_BATCH_BYTES);
      else assert.equal(e.content.buffer.byteLength, record.bytes, 'one larger blob is the working set');
    }
    const small = added.slice(1).map(r => p.plan.find(e => e.path === r.path));
    assert.equal(small[0].content.buffer, small[1].content.buffer, 'small files still share a bounded Git batch');
    const out = path.join(dir, 'dist'), built = buildPages({ repo, commit: 'HEAD', out });
    assert.deepEqual(built.errors, []);
    for (const record of added) assert.equal(createHash('sha256').update(fs.readFileSync(path.join(out, record.path))).digest('hex'), record.sha256);
    const originalMarker = fs.readFileSync(out + '.build.json');
    const refuse = (file, value, pattern) => {
      git('restore', '--source=' + validCommit, '--worktree', '.');
      write(file, JSON.stringify(value)); commit('fixture refused catalog');
      const bad = planBuild({ repo, commit: 'HEAD' }); assert.match(bad.errors.join('\n'), pattern);
      assert.throws(() => buildPages({ repo, commit: 'HEAD', out }), pattern);
      assert.ok(fs.readFileSync(out + '.build.json').equals(originalMarker));
      assertScratchClean();
      return bad;
    };
    const clone = x => JSON.parse(JSON.stringify(x));
    const badHorizon = clone(horizon); badHorizon.files[0].sha256 = '0'.repeat(64);
    const hashFailure = refuse('content/horizon/manifest.json', badHorizon, /HLOD hash mismatch/);
    assert.ok(Buffer.isBuffer(hashFailure.plan.find(e => e.path === badHorizon.files[0].path).content), 'HLOD refusal retains its inspected Buffer as before');
    const badAudio = clone(audio); badAudio.entries[0].full.sha256 = '0'.repeat(64);
    const audioFailure = refuse('content/audio/manifest.json', badAudio, /Audio hash mismatch/);
    assert.ok(!audioFailure.plan.some(e => e.path === badAudio.entries[0].full.path), 'audio hash failure excludes the recording');
    const wrongSize = clone(horizon); wrongSize.files[0].bytes--;
    refuse('content/horizon/manifest.json', wrongSize, /HLOD asset missing\/mismatched/);
    const missing = clone(horizon); missing.files[0].path = 'assets/horizon/999_999.bin.gz';
    refuse('content/horizon/manifest.json', missing, /HLOD asset missing\/mismatched/);
    assertScratchClean();
  } finally {
    for (const [i, key] of tmpKeys.entries()) {
      if (previousTmp[i] === undefined) delete process.env[key]; else process.env[key] = previousTmp[i];
    }
    try {
      if (foreignReady) await delay(Math.max(0, 30020 - (Date.now() - foreignReady.started)));
      // Ask for a fresh ownership proof immediately before signalling our child.
      const freshProof = foreignMessage(); foreign.send('proof');
      const owned = await freshProof;
      assert.equal(owned.pid, foreign.pid); assert.equal(owned.ppid, process.pid); assert.equal(owned.cwd, ROOT);
      foreign.kill('SIGTERM');
      const foreignEnd = await foreignClosed;
      assert.ok(foreignEnd.code === 0 || (process.platform === 'win32' && foreignEnd.signal === 'SIGTERM'), 'foreign helper is reaped');
      assert.ok(owned.elapsedMs >= 30000, 'foreign catalogs rotate for at least 30 seconds');
      assert.ok(owned.maxGapMs <= 500, 'foreign catalogs rotate at least every 500 ms');
      t.diagnostic('NX106_FOREIGN ' + JSON.stringify(owned));
    } finally {
      for (const name of fs.readdirSync(realTmp).filter(name => name.startsWith(foreignPrefix)))
        fs.rmSync(path.join(realTmp, name), { recursive: true, force: true });
      fs.rmSync(tmpRoot, { recursive: true, force: true });
      assert.deepEqual(tmpKeys.map(key => process.env[key]), previousTmp, 'temporary environment is restored exactly');
      assert.equal(os.tmpdir(), realTmp, 'os.tmpdir() re-reads the restored environment');
      assert.equal(fs.existsSync(tmpRoot), false, 'private temporary root is removed');
    }
  }
});
