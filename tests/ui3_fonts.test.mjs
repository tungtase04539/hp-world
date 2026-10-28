import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const read = p => fs.readFileSync(p, 'utf8');
const manifest = JSON.parse(read('docs/brand/ui3-fonts.json'));
const css = read('css/ui3/fonts.css');
const faces = [...css.matchAll(/@font-face\s*\{([^}]+)\}/g)].map(m => m[1]);
const expected = { 'Baloo 2': [600, 700, 800], 'Be Vietnam Pro': [400, 500, 600, 700], 'Saira Condensed': [600, 700] };

test('every UI3 family/weight has all three unicode subsets and swap WOFF2', () => {
  assert.equal(faces.length, 28);
  const chess=faces.filter(s=>s.includes("font-family: 'Noto Serif TC Chess'"));
  assert.equal(chess.length,1);
  const subset=JSON.parse(read('docs/brand/ui3-chess-font.json'));
  assert.deepEqual([...chess[0].matchAll(/U\+([0-9A-F]+)/g)].map(m=>parseInt(m[1],16)),subset.codepoints);
  assert.match(chess[0],/font-weight: 900/);
  assert.match(chess[0],/font-display: swap/);
  for (const [family, weights] of Object.entries(expected)) for (const weight of weights) {
    const group = faces.filter(s => s.includes(`font-family: '${family}'`) && s.includes(`font-weight: ${weight};`));
    assert.equal(group.length, 3, `${family}/${weight}`);
    for (const subset of ['vietnamese', 'latin-ext', 'latin']) {
      const face = group.find(s => s.includes(`-${subset}-${weight}-normal.woff2`));
      assert.ok(face, `${family}/${weight}/${subset}`);
      assert.match(face, /font-display: swap/);
      assert.match(face, /unicode-range: U\+/);
      assert.match(face, /font-style: normal/);
      assert.doesNotMatch(face, /https?:|local\(|\.woff["')]/);
      if (subset === 'vietnamese') assert.match(face, /U\+1EA0-1EF9/);
    }
  }
});

test('published font and license bytes match provenance; no broken immutable URLs', () => {
  const shipped = JSON.parse(read('tools/pages_manifest.json')).include;
  assert.ok(shipped.some(e => e.glob === 'assets/fonts/LICENSES/*.txt'));
  assert.equal(manifest.packages.length, 3);
  for (const pkg of manifest.packages) {
    assert.match(read(pkg.license), /SIL OPEN FONT LICENSE Version 1.1/);
    assert.equal(createHash('sha256').update(fs.readFileSync(pkg.license)).digest('hex'), pkg.licenseSha256);
    for (const entry of pkg.files) {
      const bytes = fs.readFileSync(entry.path);
      assert.equal(bytes.toString('ascii', 0, 4), 'wOF2');
      assert.equal(bytes.length, entry.bytes);
      assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.sha256);
      assert.ok(css.includes(`${path.basename(entry.path)}?v=2`));
    }
  }
});

test('font faces have one owner and public pages load it once', () => {
  const tracked = execFileSync('git', ['ls-files', '*.css', '*.html'], { encoding: 'utf8' }).trim().split(/\r?\n/);
  for (const p of tracked) if (p !== 'css/ui3/fonts.css' && fs.existsSync(p)) assert.doesNotMatch(read(p), /@font-face\s*\{/, p);
  for (const p of ['index.html', 'privacy.html', 'terms.html', 'download.html', 'cam-nang/index.html']) {
    assert.equal((read(p).match(/href="(?:\.\.\/)?css\/ui3\/fonts\.css"/g) || []).length, 1, p);
    assert.doesNotMatch(read(p), /fonts\.(?:googleapis|gstatic)\.com/);
  }
  const preloads = [...read('index.html').matchAll(/<link[^>]+as="font"[^>]*>/g)];
  assert.equal(preloads.length, 2);
  for (const [link] of preloads) {
    assert.match(link, /be-vietnam-pro-(?:vietnamese|latin)-400-normal\.woff2\?v=2/);
    assert.match(link, /type="font\/woff2" crossorigin/);
  }
  assert.doesNotMatch(read('tools/gen_uikit.py'), /font\.index\('@font-face'\)/);
});
