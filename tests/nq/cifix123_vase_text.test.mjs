await import('../net/register.mjs');
const {test} = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const {readFileSync} = await import('node:fs');
const {compileRules, checkContent, releaseText} = await import('../../tools/build_pages.mjs');
const {createVaseOverlay} = await import('../../js/nq/vase/overlay.js');
const {contentTable, contentText, uiFormat, uiPlain} = await import('../../js/shared/ui_text.js');
const {default: copy} = await import('../../content/nq/vase.json', {with: {type: 'json'}});

const root = new URL('../../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const table = contentTable(copy, 'content/nq/vase.json');

test('CIFIX123 the shipped vase overlay passes the real release text gate', () => {
  const file = 'js/nq/vase/overlay.js', source = read(file);
  const rules = compileRules(JSON.parse(read('tools/pages_manifest.json')));
  assert.deepEqual(checkContent(file, releaseText(file, source).check, rules, source).errors, []);
});

for (const lang of ['vi', 'en']) {
  test(`CIFIX123 ${lang} vase chips preserve registered copy, updates, hiding and raw-text rejection`, () => {
    const live = new Set(), listeners = new Set();
    const doc = {
      body: {appendChild(node) { live.add(node); }},
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement() {
        return {
          dataset: {}, style: {}, attributes: {}, textContent: '',
          setAttribute(key, value) { this.attributes[key] = value; },
          remove() { live.delete(this); },
        };
      },
    };
    const win = {
      addEventListener(type, listener) { assert.equal(type, 'resize'); listeners.add(listener); },
      removeEventListener(type, listener) { assert.equal(type, 'resize'); listeners.delete(listener); },
    };
    const overlay = createVaseOverlay({win, doc});
    try {
      for (const kind of ['hall', 'yard']) {
        const key = kind === 'hall' ? 'hallChip.cohort' : 'yardLine';
        for (const n of [12, 1000]) {
          const text = uiFormat(contentText(table, key, lang), {n, m: 4});
          overlay[kind](text);
          const chip = [...live].find(node => node.dataset.nqVase === kind);
          assert.equal(chip.textContent, uiPlain(text));
          assert.equal(chip.attributes.role, 'status');
          assert.equal(chip.attributes['aria-live'], 'polite');
          assert.equal([...live].filter(node => node.dataset.nqVase === kind).length, 1);
        }
        const raw = uiPlain(contentText(table, 'yardLineSchool', lang));
        assert.throws(() => overlay[kind](raw), /ui_text_untagged/);
        overlay[kind](null);
        assert.ok([...live].every(node => node.dataset.nqVase !== kind));
      }
      assert.equal(live.size, 0);
    } finally {
      overlay.dispose();
      assert.equal(live.size, 0);
      assert.equal(listeners.size, 0);
    }
  });
}
