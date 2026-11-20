await import('./net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { pathToFileURL } = await import('node:url');
const path = await import('node:path');
const root = process.env.GPUHELP1_ROOT || process.cwd();
const { mountGpuHelp, shortGpuName } = await import(pathToFileURL(path.join(root, 'js/ui3/gpu_help_card.js')));
const { reminderState } = await import(pathToFileURL(path.join(root, 'js/ui3/gpu_help.js')));
const { mountGpuGuide } = await import(pathToFileURL(path.join(root, 'js/ui3/gpu_help_guide.js')));
class Element {
  constructor(tag) { this.tag = tag; this.children = []; this.attributes = {}; this.listeners = {}; }
  append(...nodes) { for (const node of nodes) { node.parent = this; this.children.push(node); } }
  setAttribute(key, value) { this.attributes[key] = value; }
  addEventListener(name, fn) { this.listeners[name] = fn; }
  remove() { this.parent.children = this.parent.children.filter(x => x !== this); }
  contains(node) { return this === node || this.children.some(x => x.contains(node)); }
  all() { return [this, ...this.children.flatMap(x => x.all())]; }
}
const doc = () => ({ body: new Element('body'), createElement: tag => new Element(tag), querySelector: () => null });
const result = (kind = 'software', recheck = false) => ({ kind, recheck, available: true, renderer: kind === 'ok' ? 'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)' : 'SwiftShader', environment: { os: 'windows', browser: 'chrome' } });
test('card is nonmodal, keyboard dismissible, and dismiss detaches once without changing quality', () => {
  const d = doc(), state = reminderState(), log = []; let closed = 0;
  const card = mountGpuHelp({ result: result(), state, doc: d, record: e => log.push(e), onClose: () => closed++ });
  state.shown(); assert.equal(card.attributes.role, 'region'); assert.equal(card.attributes['aria-modal'], undefined);
  assert.equal(card.all().find(x => x.tag === 'code').textContent, 'chrome://settings/system');
  assert.equal(card.all().filter(x => x.tag === 'li').length, 3);
  const e = { key: 'Escape', stopPropagation() {}, preventDefault() {} }; card.listeners.keydown(e); card.listeners.keydown(e);
  assert.equal(closed, 1); assert.equal(d.body.children.length, 0); assert.deepEqual(log, ['dismissed=later']);
  assert.equal(state.shouldShow('software', true), false);
});
test('quiet button persists opt-out; recheck persists intent and reloads only after a click', () => {
  const values = new Map(), store = { getItem: k => values.get(k), setItem: (k,v) => values.set(k,v), removeItem: k => values.delete(k) };
  const state = reminderState(store, store); let reloads = 0;
  const card = mountGpuHelp({ result: result(), state, doc: doc(), record() {}, onClose() {}, reload: () => reloads++ });
  assert.equal(reloads, 0);
  card.all().find(x => x.textContent === 'Tôi đã bật — kiểm tra lại').onclick();
  assert.equal(reloads, 1); assert.equal(reminderState(store, store).recheck, true);
  card.all().find(x => x.textContent === 'Đừng nhắc lại').onclick();
  assert.equal(reminderState(undefined, store).shouldShow('software', true), false);
});
test('Windows protocol link always has a manual path; failed recheck keeps steps and offers explicit Lite navigation', () => {
  const card = mountGpuHelp({ result: result('integrated', true), state: reminderState(), doc: doc(), record() {}, onClose() {} });
  assert.ok(card.all().some(x => x.href === 'ms-settings:display-advancedgraphics'));
  assert.ok(card.all().some(x => x.textContent?.includes('Windows 10/11')));
  assert.ok(card.all().some(x => x.tag === 'h2' && x.textContent === 'Vẫn chưa bật'));
  assert.match(card.all().find(x => x.textContent === 'Vẫn chơi ở chế độ nhẹ').href, /quality=lite/);
  assert.equal(card.all().filter(x => x.tag === 'li').length, 3);
});
test('successful recheck shows the short adapter once and does not show irrelevant steps', () => {
  const card = mountGpuHelp({ result: result('ok', true), state: reminderState(), doc: doc(), record() {}, onClose() {} });
  assert.equal(shortGpuName(result('ok').renderer), 'Apple M2');
  assert.ok(card.all().some(x => x.textContent === ' Apple M2'));
  assert.equal(card.all().filter(x => x.tag === 'li').length, 0);
});
test('card follows the current in-city language even when the landing preference differs', () => {
  const d = doc(); d.documentElement = { lang: 'en' };
  const card = mountGpuHelp({ result: result(), state: reminderState(), doc: d, record() {}, onClose() {} });
  assert.equal(card.lang, 'en');
  assert.ok(card.all().some(x => x.textContent === 'Your computer is rendering graphics in software'));
  assert.ok(card.all().some(x => x.textContent === 'Copy address'));
});
test('guide is static, bilingual, has all three cases and the same browser steps', () => {
  const previous = globalThis.document, d = doc(); globalThis.document = d;
  try {
    for (const lang of ['vi', 'en']) {
      const root = new Element('main'), toc = new Element('nav'), card = mountGpuGuide(root, toc, lang);
      assert.equal(card.id, 'tang-toc-do-hoa'); assert.equal(card.all().filter(x => x.tag === 'h3').length, 3);
      // GPUHELP2: four browser plans plus the shared live-check disclosure.
      // The live-check block adds one Windows-only disclosure (integrated GPU) when the test host itself is Windows (ship laptop); macOS/Linux hosts do not.
      assert.equal(card.all().filter(x => x.tag === 'details').length, 5 + (process.platform === 'win32' ? 1 : 0));
      assert.ok(card.all().some(x => x.textContent === ' chrome://settings/system'));
      assert.equal(toc.children[0].href, '#tang-toc-do-hoa');
    }
  } finally { globalThis.document = previous; }
});
