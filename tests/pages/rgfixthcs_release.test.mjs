await import('../net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFileSync } = await import('node:fs');
const { fileURLToPath } = await import('node:url');
const { planBuild, checkContent, checkRefs } = await import('../../tools/build_pages.mjs');
const { publicPlacesFromSources } = await import('../../tools/source_text_context.mjs');
const { LANDMARK_SIGNS, isAllowedSignText } = await import('../../tools/pano_loop/sign_generic.mjs');
const { contentTable, contentText, uiPlain } = await import('../../js/shared/ui_text.js');

const root = new URL('../../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const copyPath = 'content/lm/thcsnq_signs.json';
const copy = contentTable(JSON.parse(read(copyPath)), copyPath);
const fullName = uiPlain(contentText(copy, 'full'));

for (const targetProject of ['phocang', null]) {
  test(`RGFIXTHCS ${targetProject || 'default'} ships the registered school copy without new release findings`, () => {
    const p = planBuild({ repo: fileURLToPath(root), commit: 'HEAD', targetProject });
    const schoolModules = ['js/lm/thcsnq.js', 'js/lm/thcsnq_materials.js'];
    const shippedModules = new Map();
    for (const file of schoolModules) {
      const shipped = p.plan.find(e => e.path === file);
      assert.ok(shipped, file);
      assert.deepEqual(checkContent(file, shipped.content, p.rules, read(file)).errors, [], file);
      shippedModules.set(file, shipped.content);
    }
    assert.deepEqual(checkRefs(shippedModules, new Set(p.plan.map(e => e.path))).missing, []);
    const shipped = p.plan.find(e => e.path === copyPath);
    assert.ok(shipped, 'the sign table must reach the release');
    assert.deepEqual(JSON.parse(shipped.content), JSON.parse(read(copyPath)), 'release keeps every copy byte value');
  });
}

test('RGFIXTHCS uses the existing public-landmark registration for the full school name', () => {
  const places = publicPlacesFromSources({ landmarkSigns: read('tools/pano_loop/sign_generic.mjs') });
  assert.ok(LANDMARK_SIGNS.has(fullName));
  assert.ok(isAllowedSignText(fullName));
  assert.ok(places.has(fullName));
  assert.equal(isAllowedSignText('CỬA HÀNG NGÔ QUYỀN'), false, 'a business name gains no authority');
});

test('RGFIXTHCS metadata and actual sign paint share the registered full copy', async () => {
  const { schoolSnapshot, assertSigns, SURVEY } = await import('../../tools/qa/thcsnq2.mjs');
  const a = await schoolSnapshot();
  const rendered = assertSigns(a);
  assert.equal(a.info.signText, fullName);
  assert.equal(a.info.signText, rendered.words[2]);
  assert.deepEqual(rendered.words, SURVEY.words);
  assert.equal(typeof a.info.signText, 'string', 'worker metadata stays serializable');
});
