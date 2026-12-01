import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { icon, resolveIconName, ICON_NAMES, ICON_ALIASES, LEGACY_ICON_MAP } from '../js/ui3/icon.js';

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const manifest = JSON.parse(read('assets/ui3/icons.json'));
const sprite = read('assets/ui3/icons.svg');
const symbols = [...sprite.matchAll(/<symbol\b([^>]*)>(.*?)<\/symbol>/gs)];
const hash = s => createHash('sha256').update(s).digest('hex');

test('UI3 sprite covers every published name with safe, themed 24px geometry', () => {
  assert.equal(new Set(ICON_NAMES).size, ICON_NAMES.length);
  assert.deepEqual(ICON_NAMES, manifest.icons.map(i => i.name));
  assert.equal(symbols.length, ICON_NAMES.length);
  assert.equal(new Set(symbols.map(m => /id="([^"]+)"/.exec(m[1])[1])).size, symbols.length);
  for (const entry of manifest.icons) {
    const symbol = symbols.find(m => m[1].includes(`id="u3-${entry.name}"`));
    assert.ok(symbol, entry.name);
    for (const attr of ['viewBox="0 0 24 24"', 'stroke="currentColor"', 'stroke-width="1.75"', 'fill="none"', 'stroke-linecap="round"', 'stroke-linejoin="round"']) {
      assert.ok(symbol[1].includes(attr), `${entry.name}: ${attr}`);
    }
    assert.equal(hash(symbol[2]), entry.sha256, `${entry.name}: source geometry changed`);
  }
  assert.doesNotMatch(sprite, /<text\b|<script\b|<image\b|<foreignObject\b|\bon\w+=|#[0-9a-f]{3,8}\b|var\(|\p{Extended_Pictographic}/iu);
});

test('all fourteen apps and every legacy port-kit icon resolve to a real symbol', () => {
  assert.equal(manifest.appNames.length, 14);
  for (const name of manifest.appNames) assert.ok(ICON_NAMES.includes(name), name);
  const legacy = JSON.parse(read('assets/uikit/icons.json'));
  assert.deepEqual(Object.keys(LEGACY_ICON_MAP), legacy);
  assert.deepEqual(LEGACY_ICON_MAP, manifest.legacyAliases);
  assert.deepEqual(ICON_ALIASES, manifest.aliases);
  for (const [name, target] of Object.entries(ICON_ALIASES)) {
    assert.equal(resolveIconName(name), target);
    assert.ok(ICON_NAMES.includes(target), name);
  }
});

test('all 24px design SVGs retain their exact child geometry and provenance', () => {
  // Optional external source checkout; the SHA contract above always runs in CI.
  const design = process.env.UI3_DESIGN_DIR || 'C:/Users/Admin/hp-world-work/design/v3/canvas';
  if (!fs.existsSync(design)) return;
  const covered = new Set(manifest.icons.map(i => i.sha256));
  let screens = 0, glyphs = 0;
  for (const file of fs.readdirSync(design).filter(f => f.endsWith('.dc.html'))) {
    screens++;
    const html = fs.readFileSync(`${design}/${file}`, 'utf8');
    for (const m of html.matchAll(/<svg\b([^>]*)>(.*?)<\/svg>/gs)) {
      if (!m[1].includes('viewBox="0 0 24 24"')) continue;
      glyphs++;
      assert.ok(covered.has(hash(m[2].trim().replaceAll('#1A1206', 'currentColor'))), `${file}: missing exact SVG`);
    }
  }
  assert.equal(screens, 32);
  assert.ok(glyphs > 100);
  for (const app of manifest.appNames.filter(n => n !== 'guide')) {
    assert.equal(manifest.icons.find(i => i.name === app).source, 'design/v3/canvas/Phone-Home-Day.dc.html');
  }
});

class Element {
  constructor(ns, tag) { this.namespaceURI = ns; this.tagName = tag; this.attrs = {}; this.children = []; this.style = {}; this.classList = { add: name => { this.className = name; } }; }
  setAttribute(key, value) { this.attrs[key] = value; }
  append(child) { this.children.push(child); }
}

test('helper emits accessible SVG/use nodes and handles hostile labels without HTML parsing', () => {
  const previous = globalThis.document;
  globalThis.document = { createElementNS: (ns, tag) => new Element(ns, tag) };
  try {
    const decorative = icon('quest');
    assert.equal(decorative.className, 'u3-icon');
    assert.equal(decorative.attrs['aria-hidden'], 'true');
    assert.equal(decorative.attrs.focusable, 'false');
    assert.equal(decorative.attrs.width, '24');
    assert.equal(decorative.attrs.height, '24');
    assert.equal(decorative.children[0].tagName, 'use');
    assert.match(decorative.children[0].attrs.href, /assets\/ui3\/icons.svg#u3-flag$/);
    const label = 'Bản đồ <img onerror="alert(1)">';
    const labelled = icon('map', { size: 18, label });
    assert.equal(labelled.attrs.role, 'img');
    assert.equal(labelled.attrs['aria-label'], label);
    assert.equal(labelled.attrs['aria-hidden'], undefined);
    assert.equal(labelled.attrs.width, '18');
    assert.equal(labelled.children.length, 1);
    assert.equal(icon('map', { label: '  ' }).attrs['aria-hidden'], 'true');
    for (const size of [0, -1, Infinity, NaN, '24', null]) assert.throws(() => icon('map', { size }), TypeError);
    assert.throws(() => icon('map', { label: {} }), TypeError);
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});

test('unknown names fail before producing a broken or injected sprite URL', () => {
  for (const name of ['', '../map', 'map#close', 'map" onload="x', 'toString', null, 5]) assert.throws(() => resolveIconName(name), TypeError);
  for (const name of ['not-an-icon', 'constructor']) assert.throws(() => resolveIconName(name), RangeError);
});

test('release allowlist includes sprite, module and excludes QA galleries', () => {
  const pages = JSON.parse(read('tools/pages_manifest.json'));
  assert.ok(pages.include.some(e => e.glob === 'assets/ui3/icons.svg'));
  assert.ok(pages.include.some(e => e.glob === 'js/**/*.js'));
  assert.ok(!pages.include.some(e => e.glob.startsWith('qa/')));
});
