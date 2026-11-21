// SITE1 (21/11/2026): bốn trang ngoài (cẩm nang, nhật ký, góp ý, tải về) — có tệp, được đóng gói, qua lưới nội dung,
// cùng khung đầu/chân trang + nút nhóm cộng đồng; trang đầu có liên kết tới cả bốn.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { compileRules, selectFiles, checkContent, releaseText, denyReason } from '../tools/build_pages.mjs';
import { scanBrandText, validateAllowlist } from '../tools/ci_brand_grep.mjs';
import { brandHead } from '../tools/ui3_brand_head.mjs';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const manifest = JSON.parse(read('tools/pages_manifest.json'));
const rules = compileRules(manifest);
const PAGES = { 'cam-nang/index.html': ['../', 'guide'], 'nhat-ky/index.html': ['../', 'devlog'], 'gop-y/index.html': ['../', 'ideas'], 'download.html': ['', 'download'] };
const CODE = ['js/guide.js', 'js/site/chrome.js', 'js/site/names.js', 'js/site/guide_data.js', 'js/site/devlog.js', 'js/site/devlog_data.js',
  'js/site/ideas.js', 'js/site/ideas_page.js', 'js/site/install.js', 'js/site/install_data.js', 'css/site.css', 'css/guide.css'];
const GROUP = 'https://zalo.me/g/nr7g3gvgb2w59fsbzvia';

test('SITE1 page and code files exist and are selected by the release manifest', () => {
  const files = [...Object.keys(PAGES), ...CODE];
  for (const f of files) assert.ok(fs.existsSync(new URL('../' + f, import.meta.url)), f);
  const selected = selectFiles(files, rules);
  assert.deepEqual(selected.refused, []);
  assert.deepEqual(selected.files.sort(), files.sort());
  for (const f of files) assert.equal(denyReason(f, rules), null, f);
});

test('SITE1 files pass the shipped-content guard (provenance, sign text, secrets) after release stripping', () => {
  for (const f of [...Object.keys(PAGES), ...CODE, 'index.html', 'js/brand.js']) {
    const src = read(f);
    assert.deepEqual(checkContent(f, releaseText(f, src).check, rules, src).errors, [], f);
  }
});

test('SITE1 JS passes the brand-name gate with the committed allowlist (names only in js/site/names.js)', () => {
  const allow = validateAllowlist(JSON.parse(read('tools/data/brand_grep_allow.json')));
  for (const f of CODE.filter(f => f.endsWith('.js'))) assert.deepEqual(scanBrandText(f, read(f), allow).hits, [], f);
  for (const f of CODE.filter(f => f.endsWith('.js') && f !== 'js/site/names.js')) assert.doesNotMatch(read(f), /zalo|samsung|iphone|ipad/i, f);
});

for (const [file, [prefix, key]] of Object.entries(PAGES)) test('SITE1 shared header, footer and group button: ' + file, () => {
  const html = read(file);
  assert.ok(html.includes(brandHead(prefix)), 'brand head');
  const theme = html.indexOf('js/ui3/theme.js');
  assert.ok(theme > html.indexOf('charset=') && theme < html.indexOf('rel="stylesheet"'), 'theme before CSS');
  assert.equal((html.match(/css\/ui3\/fonts\.css/g) || []).length, 1);
  assert.match(html, /css\/site\.css/);
  assert.match(html, /<title>[^<]+<\/title>/); assert.match(html, /name="description" content="[^"]{40,}"/);
  const nav = html.match(/<nav class="site-nav"[\s\S]*?<\/nav>/)?.[0] || '';
  for (const [k, href] of [['guide', 'cam-nang/'], ['devlog', 'nhat-ky/'], ['ideas', 'gop-y/'], ['download', 'download.html']]) {
    assert.ok(nav.includes(`data-s="${k}"`), k);
    assert.ok(nav.includes(`href="${k === key && file === 'cam-nang/index.html' ? './' : prefix + href}"`), k + ' href');
  }
  const foot = html.match(/<footer class="site-foot"[\s\S]*?<\/footer>/)?.[0] || '';
  for (const k of ['guide', 'devlog', 'ideas', 'download', 'group', 'privacy', 'terms']) assert.ok(foot.includes(`data-s="${k}"`), 'footer ' + k);
  assert.ok(foot.includes(`href="${GROUP}" target="_blank" rel="noopener noreferrer"`));
  assert.match(html, new RegExp('class="zalo-fab" href="' + GROUP.replace(/[./]/g, '\\$&') + '" target="_blank" rel="noopener noreferrer"'));
  assert.match(html, /<a class="logo" href="(\.\.\/|\.\/)"/, 'logo goes home');
  assert.doesNotMatch(html, /noindex/);
});

test('SITE1 home page nav, phone menu and footer link to all four pages (tiny edit only)', () => {
  const html = read('index.html');
  const nav = html.match(/<div class="brand-nav-links" id="brandNavLinks">[\s\S]*?<\/div>/)[0];
  assert.deepEqual([...nav.matchAll(/href="([^"]+)"/g)].map(m => m[1]), ['cam-nang/', 'nhat-ky/', 'gop-y/', 'download.html', '#brandCommunity']);
  const foot = html.match(/<footer class="brand-footer"[\s\S]*?<\/footer>/)[0];
  for (const href of ['cam-nang/', 'nhat-ky/', 'gop-y/', 'download.html']) assert.ok(foot.includes(`href="${href}"`), href);
  assert.match(foot, /data-community="zalo"/);
  const brand = read('js/brand.js');
  assert.match(brand, /devlog:'Nhật ký', ideas:'Góp ý'/); assert.match(brand, /devlog:'Updates', ideas:'Ideas'/);
});

test('SITE1 new CSS uses UI3 colour tokens only', () => {
  const css = read('css/site.css');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  const tokens = read('css/ui3/tokens.css');
  for (const [, name] of css.matchAll(/var\(--([\w-]+)/g)) assert.ok(tokens.includes(`--${name}:`), 'undeclared token ' + name);
  const guideAdd = read('css/guide.css').split('/* SITE1')[1] || '';
  assert.ok(guideAdd.length > 100); assert.doesNotMatch(guideAdd, /#[0-9a-f]{3,8}\b|rgba?\(/i);
});

test('SITE1 guide keeps GPU help, audio credits and the two slow-load links', () => {
  const guide = read('js/guide.js');
  assert.match(guide, /mountGpuGuide\(root,toc,lang\)/);
  assert.equal((guide.match(/mountGpuGuideLink\(p,lang\)/g) || []).length, 2);
  assert.ok(guide.split('\n').some(l => l.includes('const cc0=') && l.includes("'100 CC0 SFX #2'")));
  assert.doesNotMatch(guide, /lesson=|spots\.json/, 'old lesson links and job catalogue are not shown on the public guide');
});
