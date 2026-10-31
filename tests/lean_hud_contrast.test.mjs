import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Parse declarations and nested rule blocks without a browser or dependencies.
// Keep enclosing at-rules: a desktop media query must not hide the colour fix.
function rules(css, parents = []) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const result = [];
  let start = 0;
  while (start < css.length) {
    const open = css.indexOf('{', start);
    if (open < 0) break;
    const selector = css.slice(start, open).trim();
    let end = open + 1, depth = 1;
    for (; end < css.length && depth; end++) {
      if (css[end] === '{') depth++;
      if (css[end] === '}') depth--;
    }
    assert.equal(depth, 0, `unclosed CSS block: ${selector}`);
    const body = css.slice(open + 1, end - 1);
    if (selector.startsWith('@')) result.push(...rules(body, [...parents, selector]));
    else {
      const declarations = Object.fromEntries([...body.matchAll(/([\w-]+)\s*:\s*([^;]+)(?:;|$)/g)]
        .map(([, key, value]) => [key, value.trim().replace(/\s*!important$/, '')]));
      result.push({ selector, declarations, parents });
    }
    start = end;
  }
  return result;
}

const read = file => fs.readFileSync(new URL(file, import.meta.url), 'utf8');
const hud = rules(read('../css/lean-hud.css'));
const tokenRules = rules(read('../css/ui3/tokens.css'));
function themeTokens(theme) {
  const tokens = {};
  for (const rule of tokenRules) {
    const selectors = rule.selector.split(',').map(value => value.trim());
    if (selectors.includes(':root') || selectors.includes(`[data-theme="${theme}"]`)) {
      Object.assign(tokens, rule.declarations);
    }
  }
  return tokens;
}
function resolve(value, tokens, seen = []) {
  const variable = /^var\((--[\w-]+)\)$/.exec(value);
  if (!variable) {
    assert.match(value, /^#[\da-f]{6}$/i, `expected an opaque theme colour, got ${value}`);
    return value;
  }
  const name = variable[1];
  assert.ok(!seen.includes(name), `cyclic token: ${[...seen, name].join(' -> ')}`);
  assert.ok(Object.hasOwn(tokens, name), `missing token: ${name}`);
  return resolve(tokens[name], tokens, [...seen, name]);
}
function luminance(hex) {
  return hex.slice(1).match(/../g).map(value => parseInt(value, 16) / 255)
    .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
    .reduce((sum, value, i) => sum + value * [.2126, .7152, .0722][i], 0);
}
function checkColour(rule, theme) {
  const label = `${theme}: ${rule.selector}`;
  const colour = rule.declarations.color;
  assert.ok(colour, `${label} needs its own colour declaration`);
  assert.match(colour, /^var\(--[\w-]+\)$/, `${label} must resolve through UI3 theme tokens`);
  const tokens = themeTokens(theme);
  const a = luminance(resolve(colour, tokens)), b = luminance(resolve('var(--glass-solid)', tokens));
  const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  assert.ok(ratio >= 4.5, `${label}: ${ratio.toFixed(3)}:1 is below 4.5:1`);
}

// Audit every PC glass/transparent surface, including collapsed buttons and
// driving/coach pills, so a new text-bearing pill cannot silently opt out.
const surfaces = hud.filter(rule => rule.selector.includes('body.hud-pc') &&
  /^(?:var\(--glass-solid\)|transparent)$/.test(rule.declarations.background));
const mainSelectors = ['body.hud-pc #hud #hud-top', 'body.hud-pc #hud #clock',
  'body.hud-pc #hud-objective', 'body.hud-pc #hud .u3-pc-money'];
const guidanceSelectors = ['.lean-guide', '.lean-guide-ring', '.lean-guide-copy', '.lean-guide-distance']
  .map(child => `body.hud-pc #hud-objective ${child}`);

test('PC pill and guidance colours apply without viewport or pointer media restrictions', () => {
  assert.ok(surfaces.length >= mainSelectors.length, 'PC surface audit must not be empty');
  for (const selector of [...mainSelectors, ...guidanceSelectors]) {
    const rule = hud.find(rule => rule.selector === selector && rule.declarations.color && !rule.parents.length);
    assert.ok(rule, `${selector} needs an unconditional colour rule`);
    if (mainSelectors.includes(selector)) {
      assert.ok(surfaces.some(surface => surface.selector === selector), `${selector} must be audited`);
    }
  }
});

for (const theme of ['day', 'night']) {
  test(`all PC pill surfaces use theme colours with WCAG contrast >= 4.5:1 (${theme})`, () => {
    assert.ok(surfaces.length, 'PC surface audit must not be empty');
    for (const rule of surfaces) checkColour(rule, theme);
  });
  test(`PC guidance children use theme colours with WCAG contrast >= 4.5:1 (${theme})`, () => {
    for (const selector of guidanceSelectors) {
      const rule = hud.find(rule => rule.selector === selector);
      assert.ok(rule, `missing guidance rule: ${selector}`);
      checkColour(rule, theme);
    }
  });
}

// Review fix (J1): the per-action prompt and notices kept cream text on the
// cream glass pill in small PC windows by day; the E keycap was yellow on it.
const noticeSelector = 'body.hud-pc :is(#prompt, #toast, #banner, #experienceHelp)';
function contrast(fg, bg, tokens) {
  const a = luminance(resolve(fg, tokens)), b = luminance(resolve(bg, tokens));
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
}
test('PC prompt, toast, banner and help pair glass and ink without media restrictions', () => {
  const rule = hud.find(rule => rule.selector === noticeSelector && !rule.parents.length);
  assert.ok(rule, `${noticeSelector} needs an unconditional rule`);
  assert.equal(rule.declarations.background, 'var(--glass-solid)');
  assert.ok(surfaces.includes(rule), 'notice pills must be part of the PC surface audit');
  for (const theme of ['day', 'night']) checkColour(rule, theme);
});
test('PC prompt keycap stays readable on its own keycap in both themes', () => {
  const day = hud.find(rule => rule.selector === 'body.hud-pc #prompt b' && !rule.parents.length);
  const night = hud.find(rule => rule.selector === 'html[data-theme="night"] body.hud-pc #prompt b' && !rule.parents.length);
  assert.ok(day && night, 'keycap needs unconditional day and night rules');
  const dayRatio = contrast(day.declarations.color, day.declarations.background, themeTokens('day'));
  const nightTokens = themeTokens('night');
  const nightRatio = contrast(night.declarations.color, night.declarations.background, nightTokens);
  assert.ok(dayRatio >= 4.5, `day keycap ${dayRatio.toFixed(3)}:1 is below 4.5:1`);
  assert.ok(nightRatio >= 4.5, `night keycap ${nightRatio.toFixed(3)}:1 is below 4.5:1`);
  // The night keycap inherits nothing from the day colour: only background/colour are swapped.
  assert.deepEqual(Object.keys(night.declarations).sort(), ['background', 'color']);
});
