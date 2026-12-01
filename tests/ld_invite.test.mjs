import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { gzipSync, gunzipSync } from 'node:zlib';
import { gitHas } from './helpers/env_gate.mjs';
import { execFileSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { rewriteSiteUrls, compileRules, selectFiles } from '../tools/build_pages.mjs';

const html = fs.readFileSync('index.html', 'utf8');
const brand = fs.readFileSync('js/brand.js', 'utf8');
const meta = (kind, key) => html.match(new RegExp(`<meta ${kind}="${key}" content="([^"]+)"`))?.[1];
// OG1: the owner requested seasonal share copy and a fresh image URL; the tab title stays evergreen.
const shareTitle = 'Tri ân thầy cô 20/11 — về thăm Trường THPT Ngô Quyền | Phố Cảng';
const shareDescription = 'Đánh hồi trống trường, viết lời tri ân, tặng thầy cô một bó hoa rồi dạo một vòng Hải Phòng 3D. Mở ngay trên web bằng điện thoại hoặc máy tính, không cần cài đặt.';
const shareImage = 'assets/brand/og-tri-an.jpg';
const brandRefs = markup => {
  const refs = new Set();
  const tags = markup.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .matchAll(/<(?:img|source|meta)\b[^>]*>/gi);
  for (const [tag] of tags) {
    for (const [, kind, , value] of tag.matchAll(/\s(src|srcset|content|data-preview-src|data-preview-srcset)\s*=\s*(["'])([\s\S]*?)\2/gi)) {
      const urls = kind.toLowerCase().endsWith('srcset') ? value.split(',').map(x => x.trim().split(/\s+/)[0]) : [value.trim()];
      for (const url of urls) {
        const path = url.replace(/^https:\/\/phocang\.app\//, '');
        if (path.startsWith('assets/brand/') && !path.endsWith('-')) refs.add(path);
      }
    }
  }
  return refs;
};

test('invitation metadata stays consistent, private, and site-relative in both builds', () => {
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
  assert.equal(title, 'Phố Cảng — Ghé Hải Phòng, dạo một vòng phố');
  assert.equal(shareTitle, meta('property', 'og:title'));
  assert.equal(shareTitle, meta('name', 'twitter:title'));
  assert.equal(meta('property', 'og:description'), meta('name', 'twitter:description'));
  assert.match(meta('name', 'description'), /16 tuổi/);
  assert.doesNotMatch(html, /name="robots"[^>]*noindex/); // 20/11: chủ dự án mở cho mọi trình thu thập
  for (const site of [{url:'https://phocang.app/',publicSolo:false},{url:'https://solo.example/',publicSolo:true}]) {
    const built = rewriteSiteUrls(html, site);
    assert.match(built, new RegExp(`<link rel="canonical" href="${site.url}"`));
    assert.match(built, new RegExp(`<meta property="og:url" content="${site.url}"`));
    assert.ok(built.includes(`<meta property="og:image" content="${site.url}${shareImage}"`));
    assert.ok(built.includes(`<meta name="twitter:image" content="${site.url}${shareImage}"`));
    assert.doesNotMatch(built, /noindex/);
  }
});

test('OG1 seasonal metadata is complete in the crawler first 100 KB', () => {
  const expected = {
    'og:title': shareTitle, 'twitter:title': shareTitle,
    'og:description': shareDescription, 'twitter:description': shareDescription,
    'og:image': `https://phocang.app/${shareImage}`, 'twitter:image': `https://phocang.app/${shareImage}`,
    'og:image:width': '1200', 'og:image:height': '630', 'og:image:type': 'image/jpeg',
    'og:image:alt': 'Tri ân thầy cô — chào mừng Ngày Nhà giáo Việt Nam 20/11. Về thăm Trường THPT Ngô Quyền, dạo phố Hải Phòng 3D.',
    'og:site_name': 'Phố Cảng', 'og:url': 'https://phocang.app/',
    'og:type': 'website', 'og:locale': 'vi_VN', 'twitter:card': 'summary_large_image',
  };
  const first = Buffer.from(html).subarray(0, 100000).toString('utf8');
  for (const [key, value] of Object.entries(expected)) {
    const kind = key.startsWith('og:') ? 'property' : 'name';
    assert.equal(meta(kind, key), value, key);
    assert.equal(first.split(`<meta ${kind}="${key}" content="${value}">`).length, 2, `${key} occurs once before 100 KB`);
    assert.doesNotMatch(value, /game|chơi/iu, key);
  }
});

test('OG1 approved JPEG is explicitly packaged with matching provenance', async () => {
  const manifest = JSON.parse(fs.readFileSync('tools/pages_manifest.json', 'utf8'));
  const rows = manifest.include.filter(x => x.glob === shareImage);
  assert.equal(rows.length, 1, 'one explicit image include');
  assert.match(rows[0].why, /OG1.*docs\/brand\/ui3-out-art\.json/);
  const selected = selectFiles([shareImage, 'assets/brand/og.jpg'], compileRules(manifest));
  assert.deepEqual(selected.refused, []);
  assert.equal(selected.files.length, 2, 'seasonal and evergreen cards remain packageable');
  const bytes = fs.readFileSync(shareImage);
  assert.equal(bytes.length, 188529);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), 'fe17f39bb5db7d806a62f0951575d1b013d9d581aaed8fb27a3c9ae3f9a06bde');
  const entry = JSON.parse(fs.readFileSync('docs/brand/ui3-out-art.json', 'utf8')).assets.find(x => x.file === shareImage);
  assert.equal(entry?.bytes, bytes.length);
  assert.equal(entry.sha256, createHash('sha256').update(bytes).digest('hex'));
  assert.match(entry.generation, /rendered from HTML with project fonts and project art, 19\/11\/2026/);
  const sharp = createRequire(new URL('../server/package.json', import.meta.url))('sharp');
  const info = await sharp(bytes).metadata();
  assert.deepEqual([info.format, info.width, info.height], ['jpeg', 1200, 630]);
});

test('brand refs collect real attributes and srcset candidates, excluding scripts and fragments', () => {
  const refs = brandRefs(`
    <meta content="https://phocang.app/assets/brand/og-tri-an.jpg">
    <img src='assets/brand/mark-128.webp' data-src="assets/brand/unused.webp">
    <source srcset="assets/brand/ui3-out/hero-day.webp 1x, assets/brand/ui3-out/hero-night.webp 2x">
    <script>const preview = '<img src="assets/brand/script.webp">'; img.src="assets/brand/ui3-out/hero-"+theme+".webp";</script>
    <style>p::after { content: '<img src="assets/brand/style.webp">'; }</style>
    <!-- <img src="assets/brand/comment.webp"> -->
    <img src="assets/brand/ui3-out/hero-">
  `);
  assert.deepEqual([...refs], [shareImage, 'assets/brand/mark-128.webp',
    'assets/brand/ui3-out/hero-day.webp', 'assets/brand/ui3-out/hero-night.webp']);
});

test('front door pictures and OG art match approved provenance', t => {
  const ledger = JSON.parse(fs.readFileSync('docs/brand/provenance.json', 'utf8'));
  const entries = new Map(ledger.webDerivatives.map(x => [x.path, x]));
  const f3 = JSON.parse(fs.readFileSync('docs/brand/ui3-f3-provenance.json', 'utf8'));
  const out = JSON.parse(fs.readFileSync('docs/brand/ui3-out-art.json', 'utf8'));
  for (const entry of f3.derivatives) entries.set(entry.path, entry);
  for (const entry of out.assets) entries.set(entry.file, entry);
  const htmlRefs = brandRefs(html);
  // A13 assigns theme URLs synchronously rather than pinning a day src in HTML.
  // Check the actual parser/preload writes in both themes, plus every CSS URL
  // (including image-set candidates) and every deferred preview src/srcset.
  const scripts=[...html.matchAll(/<picture\b[^>]*>[\s\S]*?<img\b[^>]*data-out-hero[^>]*>[\s\S]*?<\/picture><script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length,2);
  const preload=html.match(/<!-- A13:[\s\S]*?<script>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(preload);
  for(const theme of ['day','night'])for(const width of [390,899,900,1280]){
    const capture=value=>{for(const ref of brandRefs(`<img srcset="${value}">`))htmlRefs.add(ref);};
    const image={set src(value){capture(value);},set srcset(value){capture(value);}};
    const document={currentScript:{previousElementSibling:{querySelector:()=>image}},createElement:()=>({}),head:{append:link=>capture(link.href)}};
    const context={document,window:{hp3dTheme:{getTheme:()=>theme}},matchMedia:()=>({matches:width<900})};
    for(const [,script] of scripts)runInNewContext(script,context);
    runInNewContext(preload,context);
  }
  const css=fs.readFileSync('css/ui3/outgame.css','utf8');
  for(const [,url] of css.matchAll(/url\(['"]?(?:\.\.\/)*((?:assets\/brand\/)[^'"\s)]+)['"]?\)/g))htmlRefs.add(url);
  for (const path of [shareImage, 'assets/brand/mark-128.webp',
    'assets/brand/ui3-out/hero-day.webp', 'assets/brand/ui3-out/hero-night.webp']) {
    assert.ok(htmlRefs.has(path), `index.html still references ${path}`);
  }
  assert.ok(htmlRefs.size >= 4, 'index.html yields at least its 4 real brand refs');
  const refs = new Set(htmlRefs);
  for (const entry of out.assets) refs.add(entry.file);
  assert.ok(refs.size >= 8, 'retain at least the 9 base refs minus the one script fragment');
  for (const path of refs) {
    const entry = entries.get(path);
    assert.ok(entry, `${path} needs approved byte/hash provenance`);
    const bytes = fs.readFileSync(path);
    assert.equal(bytes.length, entry.bytes, `${path} byte count`);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.sha256, `${path} hash`);
    t.diagnostic(`${path}: ${bytes.length} bytes, SHA-256 ${entry.sha256} verified`);
  }
  t.diagnostic(`J7 provenance: ${refs.size} real refs checked for byte count and SHA-256 (base: 9 including one script fragment)`);
});

test('invitation uses the site mode and preserves legal, age, identity and boot hooks', () => {
  const soloBlock = brand.match(/if \(PUBLIC_SOLO\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(soloBlock, 'PUBLIC_SOLO invitation block exists');
  assert.match(soloBlock, /Object\.assign\(strings\.vi/);
  assert.match(soloBlock, /Object\.assign\(strings\.en/);
  for (const PUBLIC_SOLO of [false, true]) {
    const statusPage = {hidden:false}, strings = {vi:{serverPending:'online-vi'}, en:{serverPending:'online-en'}};
    runInNewContext(soloBlock, {PUBLIC_SOLO, strings, document:{querySelector(selector) {
      assert.equal(selector, '[data-brand="statusPage"]');
      return statusPage;
    }}});
    assert.equal(statusPage.hidden, PUBLIC_SOLO, 'server status is hidden only in PUBLIC_SOLO');
    assert.equal(strings.vi.serverPending, PUBLIC_SOLO ? 'Độc lập' : 'online-vi');
    assert.equal(strings.en.serverPending, PUBLIC_SOLO ? 'Solo' : 'online-en');
  }
  assert.match(brand, /if \(PUBLIC_SOLO\) \{ if \(!login\)/);
  assert.match(brand, /await import\('\.\/entry\.js'\)/);
  assert.match(brand, /hp3d:boot-ready/);
  assert.match(brand, /phocang:entered/);
  assert.match(brand, /mountGraphicsSettings\(\)/);
  assert.match(brand, /checkBirthYear\(year\)/);
  for (const path of ['privacy.html','terms.html']) assert.match(html, new RegExp(`href="${path}"`));
  assert.doesNotMatch(brand, /from ['"]\.\/net\//);
});

test('first page code transfer delta stays under 10.5 KiB and art references have provenance', () => {
  const base = '4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481';
  const oldSource = (file, name, expected) => {
    const bytes = gunzipSync(fs.readFileSync(new URL(`./fixtures/e10/4c29ddead_${name}.gz`, import.meta.url)));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, file);
    const text = bytes.toString('utf8');
    if (gitHas(`${base}:${file}`)) assert.equal(text, execFileSync('git', ['show', `${base}:${file}`], {encoding:'utf8'}), file);
    return text;
  };
  const oldHtml = oldSource('index.html', 'index.html', '8258e7b4f1b7c02125bddeffbedf23ba8bbbf31ae5f3e132c95c660d12462658');
  const oldBrand = oldSource('js/brand.js', 'brand.js', '8e781bdab52b16ce674370ee05790c492a85981e4f90f2f387d3932e8c88988d');
  const delta = gzipSync(html).length + gzipSync(brand).length - gzipSync(oldHtml).length - gzipSync(oldBrand).length;
  // ZALO1 21/11 (chủ dự án yêu cầu nút nhóm Zalo): nền đã ở 10226 B, nút thêm 55 B ⇒ nới trần 10 KiB → 10,5 KiB.
  assert.ok(delta <= 10.5 * 1024, `gzip transfer increase ${delta} bytes`);
  const assets = text => [...text.matchAll(/assets\/brand\/[\w./-]+\.(?:webp|png|ico|jpg|avif)/g)].map(x => x[0]);
  const f3 = JSON.parse(fs.readFileSync('docs/brand/ui3-f3-provenance.json','utf8'));
  const out = JSON.parse(fs.readFileSync('docs/brand/ui3-out-art.json','utf8'));
  const allowed = new Set([...f3.derivatives.map(x=>x.path),...out.assets.map(x=>x.file)]);
  assert.ok(assets(html).length>0);
  for(const asset of assets(html))assert.ok(allowed.has(asset),`untracked front-door asset ${asset}`);
});
