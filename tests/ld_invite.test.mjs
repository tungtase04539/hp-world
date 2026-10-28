import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { rewriteSiteUrls } from '../tools/build_pages.mjs';

const html = fs.readFileSync('index.html', 'utf8');
const brand = fs.readFileSync('js/brand.js', 'utf8');
const meta = (kind, key) => html.match(new RegExp(`<meta ${kind}="${key}" content="([^"]+)"`))?.[1];

test('invitation metadata stays consistent, private, and site-relative in both builds', () => {
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
  assert.equal(title, meta('property', 'og:title'));
  assert.equal(title, meta('name', 'twitter:title'));
  assert.equal(meta('property', 'og:description'), meta('name', 'twitter:description'));
  assert.match(meta('name', 'description'), /16 tuổi/);
  assert.equal(meta('name', 'robots'), 'noindex,nofollow');
  for (const site of [{url:'https://phocang.app/',publicSolo:false},{url:'https://solo.example/',publicSolo:true}]) {
    const built = rewriteSiteUrls(html, site);
    assert.match(built, new RegExp(`<link rel="canonical" href="${site.url}"`));
    assert.match(built, new RegExp(`<meta property="og:url" content="${site.url}"`));
    assert.match(built, new RegExp(`<meta property="og:image" content="${site.url}assets/brand/og.jpg"`));
    assert.match(built, /noindex,nofollow/);
  }
});

test('front door pictures and OG art match approved provenance', () => {
  const ledger = JSON.parse(fs.readFileSync('docs/brand/provenance.json', 'utf8'));
  const entries = new Map(ledger.webDerivatives.map(x => [x.path, x]));
  const f3 = JSON.parse(fs.readFileSync('docs/brand/ui3-f3-provenance.json', 'utf8'));
  const out = JSON.parse(fs.readFileSync('docs/brand/ui3-out-art.json', 'utf8'));
  for (const entry of f3.derivatives) entries.set(entry.path, entry);
  for (const entry of out.assets) entries.set(entry.file, {...entry, bytes:fs.statSync(entry.file).size});
  const refs = new Set([...html.matchAll(/(?:src|srcset|content)="(?:https:\/\/phocang\.app\/)?(assets\/brand\/[^" ]+)"/g)].map(x => x[1]));
  for (const entry of out.assets) refs.add(entry.file);
  for (const path of refs) {
    const entry = entries.get(path);
    const bytes = fs.readFileSync(path);
    if (!entry) {
      assert.match(path, /^assets\/brand\/fullbleed-(wide|ultra|mobile)\.(avif|webp)$/);
      assert.match(fs.readFileSync('docs/brand/D7b.md', 'utf8'), /fullbleed-\{wide,ultra,mobile\}/);
      assert.ok(bytes.length > 0);
      continue;
    }
    assert.equal(bytes.length, entry.bytes, `${path} byte count`);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.sha256, `${path} hash`);
  }
});

test('invitation uses the site mode and preserves legal, age, identity and boot hooks', () => {
  assert.match(brand, /if \(PUBLIC_SOLO\) \{\s*Object\.assign\(strings\.vi/);
  assert.match(brand, /Object\.assign\(strings\.en/);
  assert.match(brand, /if \(PUBLIC_SOLO\) \{ if \(!login\)/);
  assert.match(brand, /await import\('\.\/entry\.js'\)/);
  assert.match(brand, /hp3d:boot-ready/);
  assert.match(brand, /phocang:entered/);
  assert.match(brand, /mountGraphicsSettings\(\)/);
  assert.match(brand, /year>now-17/);
  for (const path of ['privacy.html','terms.html']) assert.match(html, new RegExp(`href="${path}"`));
  assert.doesNotMatch(brand, /from ['"]\.\/net\//);
});

test('first page code transfer delta stays under 10 KiB and art references have provenance', () => {
  const base = '4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481';
  const oldHtml = execFileSync('git', ['show', `${base}:index.html`], {encoding:'utf8'});
  const oldBrand = execFileSync('git', ['show', `${base}:js/brand.js`], {encoding:'utf8'});
  const delta = gzipSync(html).length + gzipSync(brand).length - gzipSync(oldHtml).length - gzipSync(oldBrand).length;
  assert.ok(delta <= 10 * 1024, `gzip transfer increase ${delta} bytes`);
  const assets = text => [...text.matchAll(/assets\/brand\/[\w./-]+\.(?:webp|png|ico|jpg|avif)/g)].map(x => x[0]);
  const f3 = JSON.parse(fs.readFileSync('docs/brand/ui3-f3-provenance.json','utf8'));
  const out = JSON.parse(fs.readFileSync('docs/brand/ui3-out-art.json','utf8'));
  const allowed = new Set([...f3.derivatives.map(x=>x.path),...out.assets.map(x=>x.file)]);
  assert.ok(assets(html).length>0);
  for(const asset of assets(html))assert.ok(allowed.has(asset),`untracked front-door asset ${asset}`);
});
