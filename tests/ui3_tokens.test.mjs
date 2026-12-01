import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DEFAULT_SOURCE, DEFAULT_OUTPUT, generateTokens } from '../tools/gen_ui3_tokens.mjs';
import { compileRules, selectFiles, soloPage } from '../tools/build_pages.mjs';

const ds = JSON.parse(fs.readFileSync(DEFAULT_SOURCE, 'utf8'));
const css = fs.readFileSync(DEFAULT_OUTPUT, 'utf8').replace(/\r\n/g, '\n');

test('committed UI3 CSS exactly matches the approved design token source', () => {
  assert.equal(css, generateTokens(ds));
  const day = css.match(/:root, \[data-theme="day"\] \{([^}]+)\}/)[1];
  const night = css.match(/\[data-theme="night"\] \{([^}]+)\}/)[1];
  for (const section of ['color', 'spacing', 'radius', 'shadow', 'zIndex']) {
    for (const { name, value } of ds[section].tokens) {
      if (typeof value === 'object') {
        assert.ok(day.includes(`--${name}: ${value.day};`), `${name} day`);
        assert.ok(night.includes(`--${name}: ${value.night};`), `${name} night`);
      } else assert.ok(css.includes(`--${name}: ${value};`), name);
    }
  }
  for (const group of ds.type.groups) for (const s of group.styles) {
    assert.ok(css.includes(`.u3-${s.name} {`));
    assert.ok(css.includes(`--${s.name}-size: ${s.fontSize};`));
    assert.ok(css.includes(`--${s.name}-line: ${s.lineHeight};`));
    assert.ok(css.includes(`--${s.name}-weight: ${s.fontWeight};`));
  }
});

test('map palette tokens match the approved Phone Map day/night artboards', () => {
  const expected = {
    'map-land': ['#F4ECDA', '#111F2D'],
    'map-water': ['#A8D6DB', '#0B3346'],
    'map-water-edge': ['#8FC6CC', '#16506A'],
    'map-park': ['#B4D6A4', '#1B4A40'],
    'map-park-soft': ['#CFE5C2', '#143630'],
    'map-building': ['#EADBC1', '#1A2D42'],
    'map-building-alt': ['#E6D3B0', '#2B4560'],
    'map-road-casing': ['#E3D2B2', '#0C1824'],
    'map-road': ['#FFFFFF', '#28435E'],
    'map-route': ['#1B7A80', '#FFB347'],
    'map-label-water': ['#155A5F', '#7FC4D4'],
  };
  const tokens = new Map(ds.color.tokens.map(({ name, value }) => [name, value]));
  for (const [name, [day, night]] of Object.entries(expected)) {
    assert.deepEqual(tokens.get(name), { day, night }, name);
    assert.match(css, new RegExp(`--${name}: ${day};`));
    assert.match(css, new RegExp(`--${name}: ${night};`));
  }
});

test('UI3 component colours come only from generated variables; animations are scoped', () => {
  const components = fs.readFileSync(new URL('../css/ui3/components.css', import.meta.url), 'utf8');
  assert.doesNotMatch(components, /#[\da-f]{3,8}\b|rgba?\(|hsla?\(/i);
  for (const [, name] of components.matchAll(/var\(--([\w-]+)/g)) {
    assert.ok(css.includes(`--${name}:`) || name.startsWith('u3-'), `undeclared token ${name}`);
  }
  assert.doesNotMatch(components, /(?:^|\})\s*(?:body|html|button|input|kbd|\.btn|\.row|\.tab)\s*[{,:]/m);
  assert.doesNotMatch(components, /@keyframes (?!u3-)/);
  for (const name of ['button', 'chip', 'toggle', 'bento-tile', 'toast', 'hud-pill', 'tabs', 'tab', 'list-row', 'sheet-header', 'badge', 'keycap', 'progress', 'input', 'field-error', 'glass']) assert.ok(components.includes(`.u3-${name}`), name);
});

test('early UI3 loading covers every public HTML source; QA gallery stays out of releases', () => {
  for (const name of ['index.html', 'terms.html', 'privacy.html', 'download.html', 'cam-nang/index.html']) {
    const html = fs.readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
    const themeAt = html.indexOf('js/ui3/theme.js');
    assert.ok(themeAt > html.toLowerCase().indexOf('charset='));
    assert.ok(themeAt < html.indexOf('rel="stylesheet"'));
    assert.match(html, /css\/ui3\/tokens.css/);
    assert.match(html, /css\/ui3\/components.css/);
  }
  const manifest = JSON.parse(fs.readFileSync(new URL('../tools/pages_manifest.json', import.meta.url), 'utf8'));
  const selected = selectFiles(['qa/ui3-gallery.html', 'css/ui3/tokens.css', 'css/ui3/components.css', 'js/ui3/theme.js'], compileRules(manifest));
  assert.deepEqual(selected.files.sort(), ['css/ui3/components.css', 'css/ui3/tokens.css', 'js/ui3/theme.js']);
  for (const kind of ['terms', 'privacy', 'download']) {
    const html = soloPage(kind, true);
    assert.ok(html.indexOf('js/ui3/theme.js') < html.indexOf('rel="stylesheet"'));
    assert.match(html, /css\/ui3\/tokens.css/);
  }
});

function rgb(value) {
  if (value.startsWith('#')) return [...value.slice(1).matchAll(/../g)].map(x => parseInt(x[0], 16));
  return value.match(/[\d.]+/g).map(Number);
}
function composite(fg, bg) { return fg.length < 4 ? fg : fg.slice(0, 3).map((v, i) => v * fg[3] + bg[i] * (1 - fg[3])); }
function luminance(c) { return c.map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0); }

test('text pairs used by the library meet 4.5:1 in both themes', () => {
  for (const theme of ['day', 'night']) {
    const colors = Object.fromEntries(ds.color.tokens.map(t => [t.name, rgb(t.value[theme])]));
    const pairs = [
      ['ink', 'bg'], ['ink-2', 'bg'], ['ink', 'card'], ['ink-2', 'card'],
      ['ink', 'glass-solid'], ['ink-2', 'glass-solid'], ['on-accent', 'accent'],
      ['on-alert', 'alert'], ['on-sun', 'sun'], ['ink', 'teal-soft'], ['ink', 'green-soft'],
      ['ink', 'sun-soft'], ['accent-ink', 'accent-soft'], ['alert', 'card'], ['ink-2', 'fill-quiet']
    ];
    for (const [text, ground] of pairs) {
      const bg = composite(colors[ground], colors.bg), fg = composite(colors[text], bg);
      const a = luminance(fg), b = luminance(bg), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      assert.ok(ratio >= 4.5, `${theme} ${text}/${ground}: ${ratio.toFixed(3)}`);
    }
  }
});
