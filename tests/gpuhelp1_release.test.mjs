await import('./net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const fs = await import('node:fs');
const path = await import('node:path');
const { pathToFileURL } = await import('node:url');
const root = process.env.GPUHELP1_ROOT || process.cwd();
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const files = ['js/ui3/gpu_help.js', 'js/ui3/gpu_help_copy.js', 'js/ui3/gpu_help_card.js', 'js/ui3/gpu_help_guide.js'];
test('GPUHELP1: packaged source passes the real release text gate', async () => {
  const { compileRules, releaseText, checkContent } = await import('../tools/build_pages.mjs');
  const rules = compileRules(JSON.parse(read('tools/pages_manifest.json')));
  for (const f of [...files, 'css/ui3/components.css']) {
    const source = read(f); assert.deepEqual(checkContent(f, releaseText(f, source).check, rules, source).errors, [], f);
  }
});
test('main remains 1798 lines, already asks for high-performance, and only classifier is loaded at city reveal', () => {
  assert.equal(read('js/main.js').split('\n').length - 1, 1798);
  assert.match(read('js/main.js'), /powerPreference: 'high-performance'/);
  assert.match(read('js/brand.js'), /world-started[\s\S]*import\('\.\/ui3\/gpu_help\.js'\)/);
  assert.doesNotMatch(read('js/brand.js'), /gpu_help_(?:card|copy)/);
  assert.match(read('js/ui3/gpu_help.js'), /if \(busy \|\| loading\) return;[\s\S]*import\('\.\/gpu_help_card\.js'\)/);
  assert.match(read('js/guide.js'), /mountGpuGuide\(root,toc,lang\)/);
  assert.match(read('js/ui3/gpu_help_guide.js'), /tang-toc-do-hoa/);
  assert.doesNotMatch(read('js/ui3/gpu_help.js'), /fetch\(|setQualityPref|saveGraphicsSettings/);
  assert.ok(JSON.parse(read('tools/pages_manifest.json')).include.some(row => row.glob === 'js/**/*.js'));
});
test('copy API succeeds and fails gracefully; driver name is short plain text', async () => {
  const { copySettings, shortGpuName } = await import(pathToFileURL(path.join(root, 'js/ui3/gpu_help_card.js')));
  let copied; assert.equal(await copySettings('chrome://settings/system', { writeText: async s => { copied = s; } }), true);
  assert.equal(copied, 'chrome://settings/system'); assert.equal(await copySettings('x', {}), false);
  assert.equal(await copySettings('x', { writeText: async () => { throw Error('denied'); } }), false);
  assert.equal(shortGpuName('ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'NVIDIA GeForce RTX 4060');
});
