await import('../net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const fs = await import('node:fs');
const { checkContent, releaseText, compileRules } = await import('../../tools/build_pages.mjs');
const { parse, walk } = await import('../../tools/gfx/patch_audit.mjs');
const { createVaseOverlay } = await import('../../js/nq/vase/overlay.js');
const { contentTable, contentText, uiFormat, uiPlain } = await import('../../js/shared/ui_text.js');
const root = new URL('../../', import.meta.url);
const file = 'js/nq/vase/overlay.js';
const source = fs.readFileSync(new URL(file, root), 'utf8');
const rules = compileRules(JSON.parse(fs.readFileSync(new URL('tools/pages_manifest.json', root), 'utf8')));
const errors = input => {
  const findings = [...checkContent(file, releaseText(file, input).check, rules, input).errors];
  // The host requires setUiText for DOM content. The general checker also
  // accepts uiPlain at textContent, so enforce that stricter sink contract here.
  walk(parse(input), node => {
    if (node.type === 'AssignmentExpression' && node.left.type === 'MemberExpression' &&
        (node.left.computed ? node.left.property.value : node.left.property.name) === 'textContent')
      findings.push(file + ': direct DOM text sink');
  });
  return findings;
};

test('CIFIX124 vase chip text retains provenance through the unchanged release checker', () => {
  assert.deepEqual(errors(source), []);
  for (const sink of [
    "setUiText(chip,typeof text==='string'?text.replace(/(\\d) (bông)/g,'$1 $2'):text)",
    'setUiText(chip,uiPlain(text))',
    'chip.textContent=uiPlain(text)',
    'setUiText(chip,String(text))',
  ]) {
    const changed = source.replace('setUiText(chip,text)', sink)
      .replace('import {setUiText}', 'import {setUiText,uiPlain}');
    assert.notEqual(changed, source, sink);
    assert.ok(errors(changed).length > 0, sink + ' must be refused');
  }
});

test('CIFIX124 real vase chips render registered VI/EN text, remove empty chips and refuse raw text', () => {
  const nodes = [];
  const doc = {
    body: { appendChild(node) { nodes.push(node); } },
    createElement() {
      return {
        dataset: {}, style: {}, attributes: {},
        setAttribute(key, value) { this.attributes[key] = value; },
        remove() { const index = nodes.indexOf(this); if (index >= 0) nodes.splice(index, 1); },
      };
    },
    querySelectorAll: () => [], querySelector: () => null,
  };
  const listeners = new Map();
  const win = {
    addEventListener: (event, callback) => listeners.set(event, callback),
    removeEventListener: event => listeners.delete(event),
  };
  const table = contentTable(JSON.parse(fs.readFileSync(new URL('content/nq/vase.json', root), 'utf8')), 'content/nq/vase.json');
  const overlay = createVaseOverlay({ win, doc });
  try {
    for (const lang of ['vi', 'en']) for (const [key, vars] of [
      ['yardLine', { n: 18, m: 9 }], ['hallChip.school', { n: 1000 }],
    ]) {
      const text = uiFormat(contentText(table, key, lang), vars);
      overlay.yard(text); overlay.hall(text);
      assert.equal(nodes.length, 2);
      for (const node of nodes) {
        assert.equal(node.textContent, uiPlain(text));
        assert.equal(node.attributes.role, 'status');
        assert.equal(node.attributes['aria-live'], 'polite');
      }
    }
    overlay.yard(null); overlay.hall(null);
    assert.equal(nodes.length, 0);
    assert.throws(() => overlay.yard('18 bông'), /ui_text_untagged/);
    assert.throws(() => overlay.hall({ text: '18 bông' }), /ui_text_untagged/);
  } finally { overlay.dispose(); }
  assert.equal(nodes.length, 0);
  assert.equal(listeners.size, 0);
});
