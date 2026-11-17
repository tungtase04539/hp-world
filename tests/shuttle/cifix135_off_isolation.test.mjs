await import('../net/register.mjs');
const {test} = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const {registerHooks} = await import('node:module');

test('CIFIX135 shuttle UI loads without entering the disabled NQ feature', async () => {
  const nqRoot = new URL('../../js/nq/', import.meta.url).href;
  const loaded = new Set();
  const hook = registerHooks({
    resolve(specifier, context, nextResolve) {
      const result = nextResolve(specifier, context);
      if (result.url.startsWith(nqRoot)) loaded.add(result.url.slice(nqRoot.length));
      return result;
    },
  });
  try {
    await import('../../js/ui3/shuttle-modes.js');
    await import('../../js/ui3/shuttle-net2d.js');
    assert.deepEqual([...loaded], [], 'daily, duo and 2D court UI must stay outside js/nq');
  } finally {
    hook.deregister();
  }
});

test('CIFIX135 daily and duo names retain moderation, UiText and bilingual fallback', async () => {
  const {playerText, bText, bNode} = await import('../../js/ui3/shuttle-modes.js');
  const {isUiText, uiPlain} = await import('../../js/shared/ui_text.js');
  const {withTestDOM} = await import('../../tools/qa/i1d_test_support.mjs');
  await withTestDOM(() => {
    for (const lang of ['vi', 'en']) {
      for (const raw of ['An', 'Nguyễn Văn An'.normalize('NFD')]) {
        const text = playerText(raw, lang);
        assert.equal(isUiText(text), true);
        assert.equal(uiPlain(text), raw.normalize('NFC'));
        assert.equal(bNode('strong', text).textContent, raw.normalize('NFC'));
      }
      for (const raw of ['NQSCHOOL', 'https://example.com', 'x'.repeat(141)]) {
        assert.equal(playerText(raw, lang), null, 'blocked names cannot become UiText');
      }
      for (const raw of ['', '   ', null, undefined]) {
        const text = playerText(raw, lang);
        assert.equal(isUiText(text), true);
        assert.equal(uiPlain(text), uiPlain(bText('partner', null, lang)));
        assert.equal(bNode('strong', text).textContent, uiPlain(bText('partner', null, lang)));
      }
      assert.throws(() => bNode('strong', 'unmoderated name'), /ui_text/);
    }
  });
});
