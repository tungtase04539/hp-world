await import('./net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const fs = await import('node:fs');
const path = await import('node:path');
const vm = await import('node:vm');
const { El } = await import('./net/dom_stub.mjs');
const root = process.env.GPUHELP2_ROOT || process.cwd();
const source = fs.readFileSync(path.join(root, 'js/boot_dialog.js'), 'utf8');

test('GPUHELP2 both actual boot dialogs retain Retry/Lite and GPU fallback when both lazy imports reject', async () => {
  for (const reason of ['loop', 'failure']) for (const lang of ['vi', 'en']) {
    let reloads = 0, starts = 0, picked = 0, failures = 0;
    const doc = { documentElement: { lang }, createElement(tag) {
      const el = new El(tag); el.isConnected = true; el.focus = () => { doc.activeElement = el; }; el.getClientRects = () => [{}]; return el;
    } };
    doc.body = doc.createElement('body'); doc.getElementById = id => doc.body.descendants().find(x => x.id === id);
    const context = { document: doc, navigator: { userAgent: 'Windows NT 10.0 Chrome/145.0' }, URLSearchParams,
      location: { search: '', reload() { reloads++; } }, localStorage: { getItem() { return null; } },
      bootSession: () => ({ fail() {}, retry() {} }), pickBootLite() { picked++; }, start() { starts++; },
      loadTranslations: () => Promise.reject(Error('offline translations')), loadGpu: () => { failures++; return Promise.reject(Error('offline help')); } };
    const script = source.replace(/^import .*;\r?\n/gm, '').replace(/^export /gm, '').replace("import('./i18n.js')", 'loadTranslations()').replace("import('./ui3/gpu_help_block.js')", 'loadGpu()');
    vm.runInNewContext(script + '\nshowLoopDialog(' + JSON.stringify(reason) + ', start);', context);
    const box = doc.getElementById('bootLoopDialog'); assert.ok(box);
    assert.equal(doc.activeElement.id, 'bootLoopRetry');
    const help = box.querySelector('.u3-gpu-check'); assert.ok(help, 'both Lite notices include GPU help');
    const details = help.querySelector('details'); details.open = true;
    for (const fn of details._listeners.get('toggle')) fn();
    await new Promise(resolve => setImmediate(resolve)); assert.equal(failures, 1);
    assert.match(help.textContent, lang === 'vi' ? /Chưa xác định được GPU/ : /Could not determine GPU/);
    assert.equal(box.getAttribute('role'), 'alertdialog');
    doc.getElementById('bootLoopLite').click(); assert.equal(picked, 1);
    assert.equal(reason === 'failure' ? reloads : starts, 1);
  }
});
