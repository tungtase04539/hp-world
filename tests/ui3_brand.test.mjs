import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { hash, MARK_SIZES, ico } from '../tools/gen_ui3_brand.mjs';
import { brandHead } from '../tools/ui3_brand_head.mjs';
import { soloPage, compileRules, denyReason, checkContent, releaseText } from '../tools/build_pages.mjs';
const require = createRequire(new URL('../server/package.json', import.meta.url));
const sharp = require('sharp');
const read = p => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const provenance = JSON.parse(read('docs/brand/ui3-f3-provenance.json'));
const manifest = JSON.parse(read('manifest.json'));

test('approved F3 source prompts and hashes are retained; every derivative matches its recorded bytes', () => {
  assert.equal(provenance.sources.length, 2);
  for (const source of provenance.sources) {
    assert.equal(source.model, 'gpt-image-2.5-sunburst');
    assert.match(source.sha256, /^[0-9a-f]{64}$/);
    assert.ok(source.prompt.length > 100);
  }
  for (const entry of provenance.derivatives) {
    const bytes = fs.readFileSync(entry.path);
    assert.equal(bytes.length, entry.bytes, entry.path);
    assert.equal(hash(bytes), entry.sha256, entry.path);
  }
});

test('PNG/WebP marks retain transparency, correct dimensions and identical approved artwork', async () => {
  const original = fs.readFileSync('assets/brand/mark-1024.png');
  for (const size of MARK_SIZES) for (const ext of ['png', 'webp']) {
    const actual = sharp(`assets/brand/mark-${size}.${ext}`);
    const meta = await actual.metadata();
    assert.equal(meta.width, size); assert.equal(meta.height, size); assert.equal(meta.hasAlpha, true);
    const expected = await sharp(original).resize(size, size).raw().toBuffer();
    const pixels = await actual.raw().toBuffer();
    // WebP may discard RGB under fully transparent pixels. Visible pixels must match.
    let mismatch = -1;
    for (let p = 0; p < pixels.length; p += 4) {
      if (pixels[p + 3] !== expected[p + 3] || (expected[p + 3] &&
          (pixels[p] !== expected[p] || pixels[p + 1] !== expected[p + 1] || pixels[p + 2] !== expected[p + 2]))) { mismatch = p; break; }
    }
    assert.equal(mismatch, -1, `${size}.${ext}: approved visible artwork must not change`);
  }
});

test('favicon ICO directory contains decodable 16/32/48 PNG frames', async () => {
  const bytes = fs.readFileSync('assets/brand/favicon.ico');
  assert.equal(bytes.readUInt16LE(2), 1); assert.equal(bytes.readUInt16LE(4), 3);
  for (const [i, size] of [16, 32, 48].entries()) {
    const p = 6 + i * 16, length = bytes.readUInt32LE(p + 8), offset = bytes.readUInt32LE(p + 12);
    assert.equal(bytes[p], size); assert.equal(bytes[p + 1], size);
    const frame = bytes.subarray(offset, offset + length);
    assert.deepEqual(frame, fs.readFileSync(`assets/brand/favicon-${size}.png`));
    assert.equal((await sharp(frame).metadata()).width, size);
  }
  const empty = ico([]); assert.equal(empty.length, 6); assert.equal(empty.readUInt16LE(4), 0);
});

test('PWA icons have correct dimensions, rounded any corners, opaque masks and a safe maskable foreground', async () => {
  assert.equal(manifest.id, './'); assert.equal(manifest.start_url, './'); assert.equal(manifest.scope, './');
  assert.equal(manifest.theme_color, '#0E1B2A'); assert.equal(manifest.background_color, '#0E1B2A');
  assert.equal(manifest.icons.length, 4);
  for (const entry of [...manifest.icons, { src: 'assets/brand/apple-touch.png', sizes: '180x180' }]) {
    const size = Number(entry.sizes.split('x')[0]);
    const { data, info } = await sharp(entry.src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.width, size); assert.equal(info.height, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const p = (y * size + x) * 4;
      if (entry.purpose !== 'any') assert.equal(data[p + 3], 255);
      if (entry.purpose === 'maskable' && Math.hypot(x + .5 - size / 2, y + .5 - size / 2) > size * .4) {
        assert.deepEqual([...data.subarray(p, p + 3)], [14, 27, 42], `foreground outside safe circle at ${x},${y}`);
      }
    }
    if (entry.purpose === 'any') {
      assert.equal(data[3], 0, 'regular application icon has rounded corners');
      assert.equal(data[(Math.floor(size / 2) * size + Math.floor(size / 2)) * 4 + 3], 255);
    }
  }
});

test('all entry pages use F3 favicons, Apple icon, manifest and accessible OG metadata', () => {
  for (const file of ['index.html', 'terms.html', 'privacy.html', 'download.html', 'cam-nang/index.html']) {
    const html = read(file), prefix = file.includes('/') ? '../' : '';
    // OG1 owner decision: only the landing share card is seasonal; retain every other head assertion.
    const expectedHead = file === 'index.html' ? brandHead(prefix)
      .replaceAll('assets/brand/og.jpg', 'assets/brand/og-tri-an.jpg')
      .replace('<meta property="og:image:height" content="630">', '<meta property="og:image:height" content="630">\n<meta property="og:image:type" content="image/jpeg">')
      .replace('Phố Cảng — Ghé Hải Phòng, dạo một vòng phố', 'Tri ân thầy cô — chào mừng Ngày Nhà giáo Việt Nam 20/11. Về thăm Trường THPT Ngô Quyền, dạo phố Hải Phòng 3D.') : brandHead(prefix);
    assert.ok(html.includes(expectedHead), file);
    assert.match(html, /u3-brand-lockup/); assert.doesNotMatch(html, /logo-1-light-760\.png/);
    assert.match(html, /Phố <span>Cảng<\/span>/);
    assert.doesNotMatch(html, /Ph\? C\?ng/);
  }
  for (const kind of ['terms', 'privacy', 'download']) {
    const html = soloPage(kind);
    assert.ok(html.includes(brandHead())); assert.match(html, /mark-128.webp/);
    assert.ok(html.includes(`renderDemoPage('${kind}')`));
  }
  const build = read('tools/build_pages.mjs');
  assert.match(build, /brandHead\('\/'\)/);
  assert.match(build, /Không tìm thấy — Phố Cảng/);
  assert.match(build, /href="\/">Vào Phố Cảng/);
});

test('brand assets and HTML/CSS pass the unchanged release allowlist and content guards', () => {
  const pages = JSON.parse(read('tools/pages_manifest.json')), rules = compileRules(pages);
  for (const entry of provenance.derivatives) assert.equal(denyReason(entry.path, rules), null, entry.path);
  for (const file of ['css/ui3/brand.css', 'index.html', 'terms.html', 'privacy.html', 'download.html', 'cam-nang/index.html']) {
    const source = read(file);
    assert.equal(denyReason(file, rules), null, file);
    assert.deepEqual(checkContent(file, releaseText(file, source).check, rules, source).errors, [], file);
  }
  assert.doesNotMatch(read('css/ui3/brand.css'), /#[0-9a-f]{3,8}\b|rgba?\(/i);
  assert.doesNotMatch(read('docs/brand/og.html'), /<svg|<canvas|<text\b/);
});

test('OG is an actual 1200 by 630 browser-rendered image with an HTML source', async () => {
  const meta = await sharp('assets/brand/og.jpg').metadata();
  assert.equal(meta.width, 1200); assert.equal(meta.height, 630);
  const source = read('docs/brand/og.html');
  assert.match(source, /Phố <span>Cảng<\/span>/);
  assert.match(source, /Ghé Hải Phòng, dạo một vòng phố/);
});
