await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const hobbyFile = 'css/ui3/act-hobby.css';
const css = read(hobbyFile);
const scopeSource = read('tests/j11_phone_fit.test.mjs');
const start = scopeSource.indexOf("test('every J11 CSS rule excludes the desktop HUD'");
const end = scopeSource.indexOf("\ntest('F2:", start);
assert.ok(start >= 0 && end > start, 'replay the complete existing J11 scope assertion');
const scope = Function('test', 'assert', 'read', 'portrait', scopeSource.slice(start, end));
function checkScope(source) {
  scope((_name, check) => check({diagnostic() {}}), assert,
    file => file === hobbyFile ? source : read(file),
    '#phone.phoneNative[data-phone-layout=portrait]');
}

// These gradients mask by alpha: replacing black with an opaque token must
// preserve the visible tabs in both themes, including the prefixed fallback.
function checkCue(source) {
  const rules = [...source.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, , body]) => /(?:^|;)\s*(?:-webkit-)?mask-image:/.test(body));
  assert.equal(rules.length, 1, 'retain the bag/shop scroll cue');
  const [, selector, body] = rules[0];
  assert.equal(selector.trim(), '.act-hobby .hobby-shell:is([data-leisure=bag],[data-leisure=shop])>.hobby-tabs',
    'the cue belongs only to the bag/shop tab strip');
  const masks = [...body.matchAll(/(?:^|;)\s*((?:-webkit-)?mask-image):([^;]+)/g)];
  assert.deepEqual(masks.map(([, property]) => property).sort(), ['-webkit-mask-image', 'mask-image']);
  const tokens = read('css/ui3/tokens.css');
  for (const [, property, value] of masks) {
    const gradient = value.match(/^linear-gradient\(90deg,var\((--[\w-]+)\) calc\(100% - 24px\),transparent\)$/);
    assert.ok(gradient, property + ' keeps the 24px fade using a generated token');
    for (const theme of ['day', 'night']) {
      const block = [...tokens.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .find(([, header]) => header.includes(`[data-theme="${theme}"]`));
      assert.ok(block, theme + ' tokens exist');
      const color = block[2].match(new RegExp(gradient[1] + ':\\s*([^;]+);'));
      assert.ok(color, theme + ' defines the mask token');
      assert.match(color[1], /^#[\da-f]{6}$/i, theme + ' mask token is fully opaque');
    }
  }
}

test('CIFIX126 the scroll cue coexists with the real J11 scope guard', () => {
  checkScope(css);
  const cue = [...css.matchAll(/([^{}]+)\{([^{}]*mask-image:[^{}]*)\}/g)];
  assert.equal(cue.length, 1);
  const rule = cue[0][0];
  // Reintroduce the actual ownership regression without changing any oracle.
  assert.throws(() => checkScope(css.replace(rule, '') + '\n' + rule),
    /J11 guard: css\/ui3\/act-hobby\.css:.*hobby-tabs/);
});

test('CIFIX126 the token mask keeps opaque tabs and the 24px scroll fade in both themes', () => {
  checkCue(css);
  const token = css.match(/mask-image:linear-gradient\(90deg,var\((--[\w-]+)\)/)[1];
  assert.throws(() => checkCue(css.replaceAll(`var(${token}) calc(100% - 24px)`,
    'var(--line) calc(100% - 24px)')), /mask token is fully opaque/);
  assert.throws(() => checkCue(css.replaceAll(/(?:-webkit-)?mask-image:[^;}]+;?/g, '')),
    /retain the bag\/shop scroll cue/);
});
